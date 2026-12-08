// ============================================================
// Admin Service — client-side queries for SaaS Admin pages
// ============================================================
// Platform admins can read all workspaces, subscriptions, payments,
// and profiles directly via RLS (is_platform_admin() policies).
// This replaces Edge Function calls that may not be deployed.
// ============================================================

import { formatDistanceToNowStrict } from 'date-fns';
import { supabase } from '@/lib/supabaseClient';
import { trackSaving } from '@/lib/savingTracker';
import { invokeEdgeFunction } from '@/lib/edgeFunction';

// ---------- Dashboard Stats ----------
// Every rupee received, newest first: SUCCESS Razorpay payments, dated by when they were confirmed.
export function revenueEntries(payments) {
  return (payments || [])
    .filter((p) => p.status === 'SUCCESS')
    .map((p) => ({ ...p, created_at: p.verified_at || p.created_at }))
    .sort((x, y) => String(y.created_at || '').localeCompare(String(x.created_at || '')));
}

export async function fetchAdminDashboardStats() {
  const [
    { data: workspacesRaw },
    { data: usersRaw },
    { data: subs },
    { data: plans },
    { data: payments },
    { data: liveIds, error: liveErr },
  ] = await Promise.all([
    supabase.from('workspaces').select('*').order('created_at', { ascending: false }).limit(1000),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(2000),
    supabase.from('workspace_subscriptions').select('*').order('created_at', { ascending: false }).limit(2000),
    supabase.from('plans').select('*').order('sort_order', { ascending: true }).limit(50),
    supabase.from('subscription_payments').select('*').order('created_at', { ascending: false }).limit(500),
    supabase.rpc('admin_live_user_ids'), // in parallel with the rest (it used to wait for them)
  ]);

  let workspaces = workspacesRaw;
  let users = usersRaw;
  // Leave out users deleted in Supabase Auth (and their workspaces). Needs migration 0041; without it nothing is hidden.
  if (!liveErr && Array.isArray(liveIds)) {
    const live = new Set(liveIds.map((x) => (typeof x === 'object' ? Object.values(x)[0] : x)));
    workspaces = (workspaces || []).filter((w) => live.has(w.owner_user_id));
    users = (users || []).filter((u) => live.has(u.id));
  }

  const planMap = {};
  for (const p of plans || []) planMap[p.id] = p.code;

  const now = new Date();
  let freeCount = 0, proCount = 0, activePro = 0, expiredPro = 0, suspendedWs = 0;

  const subByWs = {};
  for (const s of subs || []) {
    if (s.status === 'ACTIVE' && !subByWs[s.workspace_id]) subByWs[s.workspace_id] = s;
  }

  const wsOwnerMap = {};
  for (const ws of workspaces || []) {
    const sub = subByWs[ws.id];
    let planCode = 'FREE', expiresAt = null;
    if (sub) { planCode = planMap[sub.plan_id] || 'FREE'; expiresAt = sub.expires_at; }
    const isExpired = expiresAt && new Date(expiresAt + 'T00:00:00') < now;
    if (planCode === 'PRO') { proCount++; if (isExpired) expiredPro++; else activePro++; }
    else freeCount++;
    if (ws.plan_status === 'suspended') suspendedWs++;
    wsOwnerMap[ws.id] = { planCode, isExpired, owner_id: ws.owner_user_id };
  }

  // Money received = online (Razorpay) payments only. Pro assigned by an admin is always a gift (₹0), never revenue.
  const successPayments = revenueEntries(payments);
  const totalRevenue = successPayments.reduce((s, p) => s + (p.amount || 0), 0);

  // Revenue by month (last 6)
  const revenueMonths = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    revenueMonths.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-IN', { month: 'short' }),
      amount: 0,
      payments: 0, // successful Pro payments that month
    });
  }
  for (const p of successPayments) {
    const cd = p.created_at ? new Date(p.created_at) : null;
    if (!cd) continue;
    const key = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
    const m = revenueMonths.find((x) => x.key === key);
    if (m) { m.amount += p.amount || 0; m.payments += 1; }
  }

  // Workspace growth by month (last 6)
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-IN', { month: 'short' }),
      count: 0,
    });
  }
  for (const ws of workspaces || []) {
    const cd = ws.created_at ? new Date(ws.created_at) : null;
    if (!cd) continue;
    const key = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
    const m = months.find((x) => x.key === key);
    if (m) m.count++;
  }

  // Category distribution
  const categoryDist = {};
  for (const ws of workspaces || []) {
    const cat = ws.business_category || 'OTHER';
    categoryDist[cat] = (categoryDist[cat] || 0) + 1;
  }

  // Recent workspaces (top 8)
  const ownerIdSet = new Set((workspaces || []).slice(0, 8).map((w) => w.owner_user_id));
  const ownerUsers = (users || []).filter((u) => ownerIdSet.has(u.id));
  const ownerEmailMap = {};
  for (const u of ownerUsers) ownerEmailMap[u.id] = u.email;

  const recentWorkspaces = (workspaces || []).slice(0, 8).map((ws) => ({
    id: ws.id,
    name: ws.name,
    business_category: ws.business_category || 'OTHER',
    plan: wsOwnerMap[ws.id]?.planCode || 'FREE',
    plan_status: ws.plan_status || 'active',
    created_date: ws.created_at,
    owner_email: ownerEmailMap[ws.owner_user_id] || '—',
  }));

  const recentPayments = successPayments.slice(0, 5).map((p) => ({
    id: p.id,
    amount: p.amount,
    currency: p.currency || 'INR',
    status: p.status,
    gateway: p.gateway,
    created_date: p.created_at,
    workspace_id: p.workspace_id,
  }));

  const conversionRate = (workspaces || []).length > 0
    ? Math.round((proCount / (workspaces || []).length) * 100)
    : 0;

  const arpu = activePro > 0 ? Math.round(totalRevenue / activePro) : 0;

  return {
    total_workspaces: (workspaces || []).length,
    free_workspaces: freeCount,
    pro_workspaces: proCount,
    active_pro: activePro,
    expired_pro: expiredPro,
    suspended_workspaces: suspendedWs,
    total_users: (users || []).length,
    total_revenue: totalRevenue,
    arpu,
    conversion_rate: conversionRate,
    monthly_growth: months,
    monthly_revenue: revenueMonths,
    category_distribution: categoryDist,
    recent_workspaces: recentWorkspaces,
    recent_payments: recentPayments,
    payment_count: successPayments.length,
  };
}

// ---------- Workspace List ----------
// "email,google" -> "Email + Google" for the admin lists.
const PROVIDER_LABELS = { email: "Email", google: "Google", phone: "Phone" };
export function formatSignInMethods(methods) {
  const list = String(methods || "").split(",").map((m) => m.trim()).filter(Boolean);
  if (list.length === 0) return "—";
  return list.map((m) => PROVIDER_LABELS[m] || m.charAt(0).toUpperCase() + m.slice(1)).join(" + ");
}

// "3 hours ago" for the admin lists, or a dash when it was never recorded.
export function formatLastSeen(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : `${formatDistanceToNowStrict(d)} ago`;
}

// Storage as a short human string: 0 B, 12 MB, 1.4 GB.
export function formatStorage(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 GB';
  const gb = n / 1073741824;
  if (gb >= 0.1) return `${gb >= 10 ? Math.round(gb) : Math.round(gb * 100) / 100} GB`;
  const mb = n / 1048576;
  return mb >= 1 ? `${Math.round(mb)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

// Workspaces whose owner still exists, with real usage. The list comes from the admin_workspace_overview() database
// function (migration 0041), which also drops workspaces of users deleted in Supabase Auth.
export async function fetchAdminWorkspaces(search = '') {
  const { data, error } = await supabase.rpc('admin_workspace_overview');
  if (error) {
    throw new Error(/admin_workspace_overview/i.test(error.message || '')
      ? 'The workspace list needs the 0041 database update (admin_workspace_overview). Ask your developer to run it.'
      : error.message);
  }

  const searchLower = (search || '').toLowerCase();
  const rows = [];
  for (const r of data || []) {
    const ownerName = r.owner_name || '—';
    const ownerEmail = r.owner_email || '—';
    if (searchLower && !`${r.name} ${ownerName} ${ownerEmail}`.toLowerCase().includes(searchLower)) continue;
    rows.push({
      id: r.id,
      name: r.name,
      owner_name: ownerName,
      owner_email: ownerEmail,
      created_date: r.created_at,
      plan_type: r.plan_code,
      plan_status: r.plan_status,
      expires_at: r.expires_at,
      subscription_status: r.subscription_status,
      storage_used_bytes: Number(r.storage_used_bytes) || 0,
      storage_allowance_gb: Number(r.storage_allowance_gb) || 0,
      usage: { events: Number(r.events_count) || 0, team_members: Number(r.team_members_count) || 0, services: Number(r.services_count) || 0, leads: Number(r.leads_count) || 0 },
      last_active_at: r.last_active_at || null, // needs migration 0057; empty until the owner opens the app after it
      last_sign_in_at: r.last_sign_in_at || null,
      sign_in_methods: r.sign_in_methods || "", // e.g. "email,google"
    });
  }
  return { workspaces: rows, total: rows.length };
}

// ---------- Support tickets ----------
// Bug reports, feature requests and feedback sent from Help & Support. Platform admins can read all of them
// (RLS: st_read) and answer them (st_update).
export async function fetchAdminTickets() {
  const { data: tickets, error } = await supabase
    .from('support_tickets').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  const ids = [...new Set((tickets || []).map((t) => t.workspace_id).filter(Boolean))];
  let names = {};
  if (ids.length) {
    const { data: ws } = await supabase.from('workspaces').select('id, name').in('id', ids);
    names = Object.fromEntries((ws || []).map((w) => [w.id, w.name]));
  }
  return (tickets || []).map((t) => ({ ...t, workspace_name: names[t.workspace_id] || '' }));
}

// Saves the status / reply and tells the user (an in-app notification) when something they can see changed.
export async function updateAdminTicket(ticket, { status, admin_response }) {
  const reply = (admin_response ?? '').trim();
  const { error } = await trackSaving(() => supabase
    .from('support_tickets')
    .update({ status, admin_response: reply || null })
    .eq('id', ticket.id));
  if (error) throw new Error(error.message);

  const replyChanged = reply && reply !== (ticket.admin_response || '').trim();
  const statusChanged = status !== ticket.status;
  if (replyChanged || statusChanged) {
    const statusText = { open: 'reopened', in_progress: 'being worked on', resolved: 'resolved', closed: 'closed' }[status] || status;
    await supabase.from('notifications').insert({
      workspace_id: ticket.workspace_id,
      user_id: ticket.user_id,
      type: 'general',
      title: replyChanged ? 'We replied to your support ticket' : `Your support ticket is ${statusText}`,
      message: replyChanged ? reply.slice(0, 200) : `“${ticket.subject}” is ${statusText}.`,
      related_entity_type: 'support_ticket',
      related_entity_id: String(ticket.id),
    }).then(() => {}, () => {}); // the reply itself is saved; a missed notification is not worth failing the save
  }
}

// Permanently delete a workspace and cascade purge all data & auth user from Supabase
export async function deleteAdminWorkspaceAndUser(workspaceId, purgeOwnerUser = true) {
  const { data, error } = await supabase.functions.invoke("adminDeleteUserOrWorkspace", {
    body: { workspace_id: workspaceId, purge_owner_user: purgeOwnerUser },
  });
  if (error) throw new Error(error.message || "Failed to delete workspace");
  if (data?.error) throw new Error(data.error);
  return data;
}

// How many free launch months have been handed out so far (admin only: RLS lets platform admins read all subscriptions).
export async function fetchLaunchGrantCount() {
  const { count, error } = await supabase
    .from('workspace_subscriptions').select('id', { count: 'exact', head: true }).eq('source', 'PROMOTIONAL');
  if (error) throw new Error(error.message);
  return count || 0;
}

// ---------- Upgrade requests ----------
// "Request Upgrade" taps from the Your Plan page. Platform admins can read and update all of them
// (RLS: ur_read, ur_update).
export async function fetchAdminUpgradeRequests() {
  const { data: reqs, error } = await supabase
    .from('upgrade_requests').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  const wsIds = [...new Set((reqs || []).map((r) => r.workspace_id).filter(Boolean))];
  const priceIds = [...new Set((reqs || []).map((r) => r.requested_pricing_id).filter(Boolean))];
  const [wsRes, priceRes, subRes, planRes] = await Promise.all([
    wsIds.length ? supabase.from('workspaces').select('id, name, email, phone').in('id', wsIds) : { data: [] },
    priceIds.length ? supabase.from('plan_pricings').select('id, billing_cycle, price, duration_months').in('id', priceIds) : { data: [] },
    wsIds.length ? supabase.from('workspace_subscriptions').select('workspace_id, plan_id, status, expires_at').eq('status', 'ACTIVE').in('workspace_id', wsIds) : { data: [] },
    supabase.from('plans').select('id, code'),
  ]);
  // A workspace that already has a live Pro plan has nothing left to request: Active, and not past its end date.
  const proPlanIds = new Set((planRes.data || []).filter((p) => p.code === 'PRO').map((p) => p.id));
  const today = new Date().toISOString().slice(0, 10);
  const proWorkspaces = new Set((subRes.data || [])
    .filter((s) => proPlanIds.has(s.plan_id) && (!s.expires_at || String(s.expires_at).slice(0, 10) >= today))
    .map((s) => s.workspace_id));
  const wsMap = Object.fromEntries((wsRes.data || []).map((w) => [w.id, w]));
  const priceMap = Object.fromEntries((priceRes.data || []).map((p) => [p.id, p]));
  return (reqs || []).map((r) => ({
    ...r,
    workspace: wsMap[r.workspace_id] || null,
    pricing: priceMap[r.requested_pricing_id] || null,
    already_pro: proWorkspaces.has(r.workspace_id),
  }));
}

// status: 'APPROVED' | 'REJECTED'. With workspaceId, every pending request of that workspace is closed
// (used after Pro is assigned from the workspace page).
export async function reviewAdminUpgradeRequests({ id, workspaceId, status }) {
  const { data: { user } } = await supabase.auth.getUser();
  let q = supabase.from('upgrade_requests')
    .update({ status, reviewed_at: new Date().toISOString(), reviewed_by: user?.id || null });
  q = id ? q.eq('id', id) : q.eq('workspace_id', workspaceId).eq('status', 'PENDING');
  const { error } = await trackSaving(() => q);
  if (error) throw new Error(error.message);
}

// Permanently removes an upgrade request from the admin list (RLS: ur_delete, platform admins only).
export async function deleteAdminUpgradeRequest(id) {
  const { error } = await trackSaving(() => supabase.from('upgrade_requests').delete().eq('id', id));
  if (error) throw new Error(error.message);
}

// ---------- Workspace billing (Subscription History: who, and the receipt) ----------
// Full subscription rows + their online payments + the names of the admins who assigned Pro.
// Platform admins can read all three tables (RLS is_platform_admin).
export async function fetchAdminWorkspaceBilling(workspaceId) {
  const [{ data: subs }, { data: payments }, { data: ws }] = await Promise.all([
    supabase.from('workspace_subscriptions').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(50),
    supabase.from('subscription_payments').select('*').eq('workspace_id', workspaceId).eq('status', 'SUCCESS').limit(100),
    supabase.from('workspaces').select('*').eq('id', workspaceId).maybeSingle(),
  ]);
  const ids = [...new Set((subs || []).map((s) => s.updated_by).filter((x) => x && /^[0-9a-f-]{36}$/i.test(x)))];
  let names = {};
  if (ids.length) {
    const { data: people } = await supabase.from('profiles').select('id, full_name, email').in('id', ids);
    names = Object.fromEntries((people || []).map((p) => [p.id, p.full_name || p.email || 'Admin']));
  }
  const paymentBySub = {};
  for (const p of payments || []) if (p.subscription_id) paymentBySub[p.subscription_id] = p;
  const bySub = {};
  for (const s of subs || []) {
    let by = '—';
    if (s.source === 'PAYMENT_GATEWAY') by = 'Owner · paid online';
    else if (s.source === 'ONBOARDING') by = 'Signup';
    else if (s.source === 'ADMIN' || s.source === 'PROMOTIONAL') by = names[s.updated_by] || 'Admin';
    // Only an online payment has a receipt; Pro assigned by an admin is a gift.
    const receipt = s.source === 'PAYMENT_GATEWAY' ? paymentBySub[s.id] || null : null;
    bySub[s.id] = { sub: s, by, receipt };
  }
  // The full Billed-to block for the receipt (address + GSTIN, like the owner's own copy).
  if (ws) bySub.__workspace = { name: ws.name, email: ws.email, phone: ws.phone, address: ws.address, city: ws.city, state: ws.state, gstin: ws.gstin };
  return bySub;
}

// ---------- Workspace details (cached, shared by the list and the workspace page) ----------
// The page used to wait for three requests one after another. Now: the details are cached per workspace and can be
// started from the list (pointer/finger on a row), the workspace list and prices are shared caches.
export const adminWorkspaceDetailsKey = (id) => ['admin', 'workspace', id];

export async function fetchAdminWorkspaceDetails(id) {
  const res = await invokeEdgeFunction('adminGetWorkspaceDetails', { workspace_id: id });
  return res?.data || res;
}

export function prefetchAdminWorkspaceDetails(qc, id) {
  if (!id) return;
  qc.prefetchQuery({ queryKey: adminWorkspaceDetailsKey(id), queryFn: () => fetchAdminWorkspaceDetails(id), staleTime: 30 * 1000 });
}

// Messages from the public Contact page (contact_messages; admins only).
export async function fetchContactMessages() {
  const { data, error } = await supabase
    .from('contact_messages').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateContactMessage(id, updates) {
  const { error } = await supabase
    .from('contact_messages').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}
