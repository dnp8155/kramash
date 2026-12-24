import { withCors } from "../_shared/cors.ts";
// generateNotifications — Scan workspace data + generate in-app notifications.
import { supabaseAdmin, getUserFromRequest } from "../_shared/supabaseClient.ts";
import { resolvePlanContext, verifyWorkspaceMembership, pushAllowedFor } from "../_shared/planEngine.ts";
import { formatDatesByPref, moneyText } from "../_shared/helpers.ts";
import { sendPushToUser } from "../_shared/sendPush.ts";
import { loadPlaces, placeOn, placeSummary } from "../_shared/eventPlace.ts";
import { dueNow, reminderText } from "../_shared/eventDayReminder.ts";
import { expiryReminderStage, expiryReminderText, EXPIRY_REMINDER_DAYS } from "../_shared/billingRules.ts";
import { sendExpiryEmail, EXPIRY_EMAIL_STAGES } from "../_shared/billingEmail.ts";

// The cron job (every 30 minutes, set in the Supabase dashboard) is not a signed-in user. It authenticates with the service role key
// or the CRON_SECRET header, and is the only caller allowed to scan every workspace.
function isCronRequest(req: Request) {
  const bearer = (req.headers.get("Authorization") || "").replace("Bearer ", "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const cronSecret = Deno.env.get("CRON_SECRET") || "";
  if (serviceKey && bearer === serviceKey) return true;
  return !!cronSecret && req.headers.get("x-cron-secret") === cronSecret;
}

Deno.serve(withCors(async (req) => {
  try {
    const isCron = isCronRequest(req);
    const user = isCron ? null : await getUserFromRequest(req);
    if (!isCron && !user) return Response.json({ error: "Authentication required" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const workspaceId = body?.workspace_id;

    let workspacesToScan: string[] = [];
    if (isCron) {
      const { data: allWs } = await supabaseAdmin.from("workspaces").select("id");
      workspacesToScan = (allWs || []).map(w => w.id);
    } else {
      // A signed-in user (app open) can only scan a workspace they belong to.
      if (!workspaceId) return Response.json({ error: "workspace_id required" }, { status: 400 });
      if (!(await verifyWorkspaceMembership(user.id, workspaceId))) return Response.json({ error: "Not a member of this workspace" }, { status: 403 });
      workspacesToScan = [workspaceId];
    }

    let created = 0, skipped = 0, pushed = 0, pushFailed = 0, failedWorkspaces = 0;
    const now = new Date();
    const addDaysISO = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().split("T")[0];
    // "Today" and the time of day are judged in EACH workspace’s own timezone (Preferences → Profile & Workspace),
    // falling back to India time if none is saved. A workspace in Dubai gets its reminders by Dubai time, not IST.
    const clockIn = (tz: string | null | undefined) => {
      const read = (zone: string) => {
        const o: Record<string, string> = {};
        for (const p of new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(now)) o[p.type] = p.value;
        return { todayISO: `${o.year}-${o.month}-${o.day}`, nowMinutes: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
      };
      try { return read(tz || "Asia/Kolkata"); } catch { return read("Asia/Kolkata"); }
    };
    // The cron may run late or skip a run, so a reminder still goes out within this many minutes after the
    // chosen time. (Each reminder is created once, so a late run can never double up.)
    const CATCH_UP_MINUTES = 180;

    // One workspace’s scan. Errors stay inside it, so bad data in one workspace never stops the others.
    const scanOne = async (currentWsId: string) => {
     // One workspace with bad data must never stop the reminders of every workspace after it in the list.
     try {

      const planCtx = await resolvePlanContext(currentWsId);
      const pushAllowed = pushAllowedFor(planCtx);

      // Where a tapped push opens — the same place the bell opens (src/lib/notificationLinks.js).
      const urlFor = (t: string, id?: string) =>
        t === "event" ? `/events/${id}` : t === "leads" ? `/leads?lead=${encodeURIComponent(id || "")}` : t === "quotation" ? `/quotation/${id}` :
        t === "milestone" ? `/financial` : t === "subscription" ? `/plan` : t === "outside_work" ? `/outside-work` : `/dashboard`;

      // Push goes out only for users who left Push on AND workspace has Pro plan. Pushes are queued and sent once
      // every reminder of this workspace is saved, so each one carries the same final unread count for the app icon
      // badge (sending as we go would give the first push a lower number than the last, and pushes can arrive out of order).
      const pushQueue: Array<() => Promise<void>> = [];
      const pushIfEnabled = (prefs: any, userId: string, title: string, message: string, entityType: string, entityId: string, url?: string) => {
        if (!pushAllowed || prefs.push === false) return;
        pushQueue.push(async () => {
          try {
            const r = await sendPushToUser(userId, title, message, {
              entity_type: entityType,
              entity_id: entityId,
              url: url || urlFor(entityType, entityId)
            // The tag carries the day: a phone silently swaps a new notification into an old one with the same tag
            // (no banner, no sound), so yesterday's "Event tomorrow" still in the tray would swallow today's reminder.
            }, `${entityType}:${entityId}:${todayISO}`, currentWsId);
            pushed += r.sent;
            pushFailed += r.failed;
            if (r.failed > 0 || r.sent === 0) console.warn("push not delivered", JSON.stringify({ workspace: currentWsId, user: userId, ...r }));
          } catch (e) { pushFailed++; console.error("push error", currentWsId, userId, e?.message || e); }
        });
      };

      // Saves a reminder once. The database rejects a second row with the same dedupe_key (migration 0054), so if
      // the cron and an app-open scan run together only one of them gets true here, and only that one pushes.
      // A reminder the owner cleared is kept (dismissed, migration 0076), so it still counts as made and never comes back.
      // created_by_id: this admin-client insert has no signed-in user for the trigger to fill it in.
      const saveReminder = async (row: Record<string, unknown>, dedupeKey: string) => {
        const full = { ...row, created_by_id: row.user_id };
        const { data, error } = await supabaseAdmin.from("notifications")
          .upsert({ ...full, dedupe_key: dedupeKey }, { onConflict: "workspace_id,user_id,dedupe_key", ignoreDuplicates: true })
          .select("id");
        if (!error) return (data || []).length > 0;
        // Migration 0054 not run yet: plain insert, the in-memory keys below still protect a single run.
        const { error: plainError } = await supabaseAdmin.from("notifications").insert(full);
        return !plainError;
      };

      const { data: members } = await supabaseAdmin.from("workspace_members").select("*").eq("workspace_id", currentWsId).eq("status", "active");
      if (!members || members.length === 0) return;

      const { data: workspace } = await supabaseAdmin.from("workspaces").select("*").eq("id", currentWsId).single();
      const { todayISO, nowMinutes } = clockIn(workspace?.timezone);
      const tomorrowISO = addDaysISO(todayISO, 1);
      // Notifications are for the workspace owner only — nothing about the workspace goes to other members.
      const recipients = (members || []).filter((m) => m.user_id === workspace?.owner_user_id || m.role === "owner");
      const category = workspace?.business_category || "OTHER";
      const isProjectCategory = category === "ARCHITECTURE" || category === "OTHER";
      const workSingular = workspace?.custom_work_label_singular?.trim() || (isProjectCategory ? "Project" : "Event");
      const reminderTomorrow = isProjectCategory ? `${workSingular} starts tomorrow` : `${workSingular} tomorrow`;
      const reminderComing = isProjectCategory ? `${workSingular} coming up` : `${workSingular} coming up`;
      const reminderVerb = isProjectCategory ? "starts on" : "is scheduled for";

      const { data: existingNotifs } = await supabaseAdmin.from("notifications").select("*").eq("workspace_id", currentWsId).order("created_at", { ascending: false }).limit(1000);
      const existingKeys = new Set((existingNotifs || []).map((n) => `${n.user_id}:${n.type}:${n.related_entity_id}`));

      const { data: events } = await supabaseAdmin.from("events").select("*").eq("workspace_id", currentWsId).eq("status", "upcoming").order("start_date", { ascending: true }).limit(200);

      const memberNames: Record<string, string> = {};
      const memberPrefs: Record<string, any> = {};
      

      for (const m of recipients) {
        const { data: u } = await supabaseAdmin.from("profiles").select("full_name, notification_preferences").eq("id", m.user_id).single();
        if (u?.full_name) memberNames[m.user_id] = u.full_name;
        
        const prefs = u?.notification_preferences || { in_app: true, push: true, events: true, quotations: true, invoices: true, reminder_days: "3", reminder_time: "10:00" };

        // Preferences → Notifications → "Time of day", e.g. "09:30" — read on the workspace’s own clock.
        const [ph, pm] = String(prefs.reminder_time || "10:00").split(":");
        const prefMinutes = (parseInt(ph, 10) || 0) * 60 + (parseInt(pm, 10) || 0);

        // Nothing is created before the chosen time. The cron sends from that time until the catch-up window ends.
        // A signed-in scan (app opened) only fills in what is already due, so opening the app early in the day
        // never produces reminders ahead of the chosen time.
        const pastTime = nowMinutes >= prefMinutes;
        const withinWindow = nowMinutes < prefMinutes + CATCH_UP_MINUTES;
        if (!pastTime || (isCron && !withinWindow)) {
          prefs.skip_this_run = true;
        }

        memberPrefs[m.user_id] = prefs;
      }

      // Settled events (owner closed their dues) get no event or payment reminders.
      const { data: settledRows } = await supabaseAdmin.from("events").select("id").eq("workspace_id", currentWsId).eq("settled", true).limit(1000);
      const settledIds = new Set((settledRows || []).map((r: any) => r.id));

      const placesByEvent = await loadPlaces(currentWsId, events || []);
      for (const ev of events || []) {
        if (settledIds.has(ev.id)) continue;
        const evDates = (ev.event_dates && ev.event_dates.length > 0) ? ev.event_dates : (ev.start_date ? [ev.start_date] : []);
        if (evDates.length === 0) continue;
        const firstDate = evDates.slice().sort()[0];
        
        for (const m of recipients) {
          const prefs = memberPrefs[m.user_id];
          if (prefs.events === false || prefs.in_app === false || prefs.skip_this_run) { skipped++; continue; }
          
          const reminderDays = parseInt(prefs.reminder_days || "3", 10);
          const thresholdDate = addDaysISO(todayISO, reminderDays);
          
          // If event is coming up within the user's preferred reminder window (and is in the future)
          if (firstDate >= todayISO && firstDate <= thresholdDate) {
            const key = `${m.user_id}:event_reminder:${ev.id}`;
            if (existingKeys.has(key)) { skipped++; continue; }
            
            const isTomorrow = firstDate <= tomorrowISO;
            const evTitle = isTomorrow ? reminderTomorrow : reminderComing;
            const place = placeSummary(placesByEvent[ev.id], evDates);
            const evMessage = `"${ev.title}" ${reminderVerb} ${formatDatesByPref(evDates, workspace?.date_format)}${place ? ` at ${place}` : ""}.`;
            existingKeys.add(key);
            const saved = await saveReminder({
              workspace_id: currentWsId, user_id: m.user_id, type: "event_reminder",
              title: evTitle, message: evMessage,
              related_entity_type: "event", related_entity_id: ev.id, related_dates: evDates, read: false
            }, `event_reminder:${ev.id}`);
            if (!saved) { skipped++; continue; }
            pushIfEnabled(prefs, m.user_id, evTitle, evMessage, "event", ev.id);
            created++;
          }
        }
      }

      // Event-day reminder (Preferences → Notifications): one reminder per event per day, either at a set time of
      // day or a set time before the event starts. A day can carry its own time (Day plan); otherwise the event's
      // time is used. Saved as "general" so the app-open cleanup of event_reminder rows never touches it.
      const { data: todayDays } = await supabaseAdmin.from("event_day_assignments")
        .select("event_id, start_time, end_time").eq("workspace_id", currentWsId).eq("date", todayISO).limit(500);
      const dayTimeByEvent = new Map((todayDays || []).filter((d) => d.start_time).map((d) => [d.event_id, d]));
      // Events already under way count too: the Events page moves an event to "in-progress" once its first day arrives,
      // and day 2, 3 … of a multi-day event must still get their reminder.
      const { data: runningEvents } = await supabaseAdmin.from("events").select("*")
        .eq("workspace_id", currentWsId).in("status", ["upcoming", "in-progress"])
        .lte("start_date", todayISO).or(`end_date.is.null,end_date.gte.${todayISO}`).limit(200);
      const runningPlaces = await loadPlaces(currentWsId, runningEvents || []);
      for (const ev of runningEvents || []) {
        if (settledIds.has(ev.id)) continue;
        const evDates = (ev.event_dates && ev.event_dates.length > 0) ? ev.event_dates : (ev.start_date ? [ev.start_date] : []);
        if (!evDates.includes(todayISO)) continue;
        const when = dayTimeByEvent.get(ev.id) || ev;
        const startAt = when.start_time ? String(when.start_time).slice(0, 5) : "";
        const endAt = when.end_time ? String(when.end_time).slice(0, 5) : "";
        for (const m of recipients) {
          const prefs = memberPrefs[m.user_id];
          const { due, beforeStart } = dueNow(prefs, startAt, nowMinutes, isCron, CATCH_UP_MINUTES);
          if (!due) { skipped++; continue; }
          const { title, message } = reminderText({ ...ev, venue: placeOn(runningPlaces[ev.id], todayISO) }, startAt, endAt, beforeStart);
          const saved = await saveReminder({
            workspace_id: currentWsId, user_id: m.user_id, type: "general",
            title, message,
            related_entity_type: "event", related_entity_id: ev.id, related_dates: [todayISO], read: false
          }, `event_day:${ev.id}:${todayISO}`);
          if (!saved) { skipped++; continue; }
          pushIfEnabled(prefs, m.user_id, title, message, "event", ev.id);
          created++;
        }
      }

      // Lead follow-ups: open leads whose follow-up date is today or already past. One reminder per lead per
      // follow-up date, so moving the date later reminds again.
      const { data: dueLeads } = await supabaseAdmin.from("leads")
        .select("*")
        .eq("workspace_id", currentWsId)
        .not("next_followup_date", "is", null)
        .lte("next_followup_date", todayISO)
        .not("status", "in", "(won,lost)")
        .limit(200);
      const leadKeys = new Set((existingNotifs || [])
        .filter((n) => n.related_entity_type === "leads")
        .map((n) => `${n.user_id}:${n.related_entity_id}:${(n.related_dates || [])[0] || ""}`));
      // Leads marked spam get no reminders (checked here, so it also works before the is_spam column exists).
      for (const lead of (dueLeads || []).filter((l: { is_spam?: boolean }) => !l.is_spam)) {
        for (const m of recipients) {
          const prefs = memberPrefs[m.user_id];
          if (prefs.leads === false || prefs.in_app === false || prefs.skip_this_run) { skipped++; continue; }
          const key = `${m.user_id}:${lead.id}:${lead.next_followup_date}`;
          if (leadKeys.has(key)) { skipped++; continue; }
          const overdue = lead.next_followup_date < todayISO;
          const title = `Follow up with ${lead.name}`;
          const message = `${lead.event_type ? `${lead.event_type} lead · ` : ""}Follow-up ${overdue ? `was due on ${formatDatesByPref([lead.next_followup_date], workspace?.date_format)}` : "is due today"}.`;
          leadKeys.add(key);
          const saved = await saveReminder({
            workspace_id: currentWsId, user_id: m.user_id, type: "general",
            title, message,
            related_entity_type: "leads", related_entity_id: lead.id, related_dates: [lead.next_followup_date], read: false
          }, `lead_followup:${lead.id}:${lead.next_followup_date}`);
          if (!saved) { skipped++; continue; }
          pushIfEnabled(prefs, m.user_id, title, message, "leads", lead.id);
          created++;
        }
      }

      // Payment Milestone Reminders
      const { data: milestones } = await supabaseAdmin.from("payment_milestones")
        .select("id, name, due_date, due_amount, paid_amount, event_id")
        .eq("workspace_id", currentWsId)
        .neq("status", "paid")
        .not("due_date", "is", null)
        .limit(100);

      for (const ms of milestones || []) {
        if (ms.event_id && settledIds.has(ms.event_id)) continue;
        const msDate = ms.due_date;
        const pending = (Number(ms.due_amount) || 0) - (Number(ms.paid_amount) || 0);
        if (pending <= 0) continue;
        for (const m of recipients) {
          const prefs = memberPrefs[m.user_id];
          // Preferences → Notifications → Categories → "Payments & invoices".
          if (prefs.invoices === false || prefs.in_app === false || prefs.skip_this_run) { skipped++; continue; }
          
          const reminderDays = parseInt(prefs.reminder_days || "3", 10);
          const thresholdDate = addDaysISO(todayISO, reminderDays);

          // Reminder for upcoming or overdue milestones
          if (msDate <= thresholdDate) {
            const key = `${m.user_id}:payment_due:${ms.id}`;
            if (existingKeys.has(key)) { skipped++; continue; }
            
            const isOverdue = msDate < todayISO;
            const isToday = msDate === todayISO;
            const title = isOverdue ? "Payment Overdue" : (isToday ? "Payment Due Today" : "Payment Coming Up");
            const msg = `Milestone "${ms.name}": ${moneyText(pending, workspace?.currency)} ${isOverdue ? 'overdue since' : 'due on'} ${formatDatesByPref([msDate], workspace?.date_format)}.`;

            existingKeys.add(key);
            const saved = await saveReminder({
              workspace_id: currentWsId, user_id: m.user_id, type: "payment_due",
              title,
              message: msg,
              related_entity_type: "milestone", related_entity_id: ms.id, related_dates: [msDate], read: false
            }, `payment_due:${ms.id}`);
            if (!saved) { skipped++; continue; }
            // A milestone belongs to an event: open that event's Milestones tab (or Financial when it has none).
            pushIfEnabled(prefs, m.user_id, title, msg, "milestone", ms.id, ms.event_id ? `/events/${ms.event_id}?tab=Milestones` : undefined);
            created++;
          }
        }
      }

      // Admin accounts are Pro without a subscription ("Admin account · Pro included"): no expiry reminders for them.
      if (!planCtx.isAdminAccount && planCtx.subscription && planCtx.subscription.status === "ACTIVE" && planCtx.expiresAt) {
        const expiry = planCtx.expiresAt;
        if (planCtx.isExpired) {
          for (const m of recipients) {
            const prefs = memberPrefs[m.user_id];
            if (prefs.billing === false || prefs.in_app === false || prefs.skip_this_run) { skipped++; continue; }
            
            const key = `${m.user_id}:subscription_expired:${planCtx.subscription.id}`;
            if (existingKeys.has(key)) { skipped++; continue; }
            const isLaunch = planCtx.subscription.source === "PROMOTIONAL";
            const title = isLaunch ? "Your free launch month has ended" : "Pro plan expired";
            const message = isLaunch
              ? `Your free launch month ended on ${formatDatesByPref([expiry], workspace?.date_format)}. Free plan limits now apply. Request renewal in Your Plan to continue with Pro.`
              : `Your Kramasha Pro plan expired on ${formatDatesByPref([expiry], workspace?.date_format)}. Free plan limits now apply. Renew to restore Pro features.`;
            existingKeys.add(key);
            const saved = await saveReminder({
              workspace_id: currentWsId, user_id: m.user_id, type: "subscription_expired",
              title,
              message,
              related_entity_type: "subscription", related_entity_id: planCtx.subscription.id, read: false
            }, `subscription_expired:${planCtx.subscription.id}`);
            if (!saved) { skipped++; continue; }
            pushIfEnabled(prefs, m.user_id, title, message, "subscription", planCtx.subscription.id);
            // Email once: only when this run saved the NEW reminder row (the row is the dedupe).
            if (m.user_id === workspace?.owner_user_id) await sendExpiryEmail({ workspaceId: currentWsId, expiresAt: String(expiry), daysLeft: 0, isLaunch, expired: true });
            created++;
          }
        } else if (expiry <= addDaysISO(todayISO, EXPIRY_REMINDER_DAYS)) {
          for (const m of recipients) {
            const prefs = memberPrefs[m.user_id];
            if (prefs.billing === false || prefs.in_app === false || prefs.skip_this_run) { skipped++; continue; }
            
            // 0 = the last day (Pro is valid until the end of it). Stages: 15, 10, 7, 3, 1 day left and the last day, each once.
            const daysLeft = Math.round((Date.parse(String(expiry).slice(0, 10) + "T00:00:00Z") - Date.parse(todayISO + "T00:00:00Z")) / 86400000);
            const stage = expiryReminderStage(daysLeft);
            if (!stage) { skipped++; continue; }
            // The free launch month is only a month: its reminders start at 10 days, not halfway through.
            if (stage === "15d" && planCtx.subscription.source === "PROMOTIONAL") { skipped++; continue; }
            // Referral Pro is only 15 days: its reminders start at 7 days left.
            if ((stage === "15d" || stage === "10d") && planCtx.subscription.source === "REFERRAL") { skipped++; continue; }
            const key = `${m.user_id}:subscription_expiring:${planCtx.subscription.id}:${stage}`;
            if (existingKeys.has(key)) { skipped++; continue; }

            const isLaunch = planCtx.subscription.source === "PROMOTIONAL";
            const { title, message } = expiryReminderText(daysLeft, formatDatesByPref([expiry], workspace?.date_format), isLaunch);
            existingKeys.add(key);
            const saved = await saveReminder({
              workspace_id: currentWsId, user_id: m.user_id, type: "subscription_expiring",
              title,
              message,
              related_entity_type: "subscription", related_entity_id: planCtx.subscription.id, read: false
            }, `subscription_expiring:${planCtx.subscription.id}:${stage}`);
            if (!saved) { skipped++; continue; }
            pushIfEnabled(prefs, m.user_id, title, message, "subscription", planCtx.subscription.id);
            // Email at 7 days, 1 day and the last day only (the bell gets every stage); once per stage, as above.
            if (EXPIRY_EMAIL_STAGES.has(stage) && m.user_id === workspace?.owner_user_id) {
              await sendExpiryEmail({ workspaceId: currentWsId, expiresAt: String(expiry), daysLeft, isLaunch, expired: false });
            }
            created++;
          }
        }
      }

      // Every reminder of this workspace is saved: send the pushes, each with the same final unread count.
      for (const send of pushQueue) await send();
     } catch (wsErr) {
       failedWorkspaces++;
       console.error("generateNotifications: workspace failed", currentWsId, wsErr?.message || wsErr);
     }
    };

    // Workspaces are scanned a few at a time. One after another, a run with many workspaces could reach the
    // function’s time limit before the last ones, and those owners would only get reminders when they open the app.
    const startedAt = Date.now();
    let scanned = 0;
    const runScan = async () => {
      const queue = [...workspacesToScan];
      const worker = async () => {
        for (let id = queue.shift(); id; id = queue.shift()) { await scanOne(id); scanned++; }
      };
      await Promise.all(Array.from({ length: Math.min(8, queue.length) }, worker));
    };

    const summary = () => ({ ok: true, workspaces: workspacesToScan.length, scanned, ms: Date.now() - startedAt, created, skipped, pushed, pushFailed, failedWorkspaces });

    // ---- "Work from others" (migration 0079) ----
    // A team member who accepted a business's bookings in their own Kramasha app gets a reminder the day before each
    // run of booked days, in THEIR OWN workspace: the bell for everyone (free), a push only if their own workspace has
    // Pro and they left push on. Same time-of-day rule as their other reminders. Before 0079 is applied the lookup
    // fails and this simply does nothing.
    const daysBetween = (a: string, b: string) => {
      const out: string[] = [];
      if (!a) return out;
      const end = b && b >= a ? b : a;
      for (let d = a; d <= end && out.length < 366; d = addDaysISO(d, 1)) out.push(d);
      return out;
    };
    let outsideCreated = 0;
    const scanOutsideWork = async (onlyUserId: string | null) => {
      try {
        let q = supabaseAdmin.from("team_members")
          .select("id, workspace_id, member_app_user_id, email")
          .eq("member_app_sharing", true).eq("member_app_status", "accepted").eq("status", "active")
          .not("member_app_user_id", "is", null).limit(5000);
        if (onlyUserId) q = q.eq("member_app_user_id", onlyUserId);
        const { data: links, error } = await q;
        if (error || !links || links.length === 0) return;
        const byUser = new Map<string, any[]>();
        for (const l of links) byUser.set(l.member_app_user_id, [...(byUser.get(l.member_app_user_id) || []), l]);

        for (const [userId, userLinks] of byUser) {
          try {
            const { data: own } = await supabaseAdmin.from("workspaces").select("id, timezone").eq("owner_user_id", userId).order("created_at", { ascending: true }).limit(1);
            const home = own?.[0];
            if (!home) continue;
            // Same rules as get_my_outside_work (0079): the account's verified email must still match the email on the
            // business's Team page, and someone who is now a member of that business's workspace is not reminded here.
            let myEmail = "";
            try {
              const { data: au } = await supabaseAdmin.auth.admin.getUserById(userId);
              if (au?.user?.email_confirmed_at) myEmail = String(au.user.email || "").trim().toLowerCase();
            } catch { /* unknown: skip this person this run */ }
            if (!myEmail) continue;
            const { data: myMemberships } = await supabaseAdmin.from("workspace_members").select("workspace_id").eq("user_id", userId).eq("status", "active");
            const insideWs = new Set((myMemberships || []).map((m: any) => m.workspace_id));
            const { data: prof } = await supabaseAdmin.from("profiles").select("notification_preferences").eq("id", userId).maybeSingle();
            const prefs = prof?.notification_preferences || {};
            if (prefs.in_app === false || prefs.events === false) continue;
            const { todayISO, nowMinutes } = clockIn(home.timezone);
            const [ph, pm] = String(prefs.reminder_time || "10:00").split(":");
            const prefMinutes = (parseInt(ph, 10) || 0) * 60 + (parseInt(pm, 10) || 0);
            if (nowMinutes < prefMinutes || (isCron && nowMinutes >= prefMinutes + CATCH_UP_MINUTES)) continue;
            const tomorrowISO = addDaysISO(todayISO, 1);
            let pushOk = false;
            if (prefs.push !== false) {
              try { pushOk = pushAllowedFor(await resolvePlanContext(home.id)); } catch { pushOk = false; }
            }

            for (const link of userLinks) {
              if (insideWs.has(link.workspace_id)) continue;
              if (String(link.email || "").trim().toLowerCase() !== myEmail) continue;
              const [{ data: biz }, { data: team }, { data: svc }] = await Promise.all([
                supabaseAdmin.from("workspaces").select("name, plan_status").eq("id", link.workspace_id).maybeSingle(),
                supabaseAdmin.from("event_team_assignments").select("event_id, working_dates, booking_start_date, booking_end_date, role_name_snapshot, assignment_status").eq("team_member_id", link.id).neq("assignment_status", "removed").limit(500),
                supabaseAdmin.from("event_service_assignments").select("event_id, service_name_snapshot, assignment_status").eq("provider_id", link.id).neq("assignment_status", "removed").limit(500),
              ]);
              const eventIds = [...new Set([...(team || []), ...(svc || [])].map((a: any) => a.event_id).filter(Boolean))];
              if (eventIds.length === 0) continue;
              const { data: evs } = await supabaseAdmin.from("events").select("id, title, start_date, end_date, event_dates, venue, status").in("id", eventIds).in("status", ["upcoming", "in-progress"]);
              for (const ev of evs || []) {
                // The member's own days (same rule as the Team Portal): their booked days, else the event's first day
                // for a service-only booking.
                const days = new Set<string>();
                const roles: string[] = [];
                for (const a of (team || []).filter((x: any) => x.event_id === ev.id)) {
                  const wd = Array.isArray(a.working_dates) && a.working_dates.length ? a.working_dates : daysBetween(a.booking_start_date || ev.start_date, a.booking_end_date || ev.end_date || a.booking_start_date || ev.start_date);
                  wd.forEach((d: string) => days.add(String(d).slice(0, 10)));
                  if (a.role_name_snapshot) roles.push(a.role_name_snapshot);
                }
                const svcRows = (svc || []).filter((x: any) => x.event_id === ev.id);
                svcRows.forEach((a: any) => a.service_name_snapshot && roles.push(a.service_name_snapshot));
                if (days.size === 0 && svcRows.length && ev.start_date) days.add(String(ev.start_date).slice(0, 10));
                // Remind the day before each run of booked days (not every day of a 3-day booking).
                if (!days.has(tomorrowISO) || days.has(todayISO)) continue;
                const bizName = biz?.name || "a business";
                const title = `Tomorrow: ${ev.title || "Booking"}`;
                const message = `You're booked for ${bizName}${roles.length ? ` as ${[...new Set(roles)].join(", ")}` : ""}${ev.venue ? ` at ${ev.venue}` : ""}.`;
                const row = { workspace_id: home.id, user_id: userId, type: "general", title, message, related_entity_type: "outside_work", related_entity_id: ev.id, related_dates: [tomorrowISO], read: false, created_by_id: userId };
                const { data: ins, error: insErr } = await supabaseAdmin.from("notifications")
                  .upsert({ ...row, dedupe_key: `outside:${link.id}:${ev.id}:${tomorrowISO}` }, { onConflict: "workspace_id,user_id,dedupe_key", ignoreDuplicates: true })
                  .select("id");
                if (insErr || !ins || ins.length === 0) continue; // already reminded
                outsideCreated++;
                if (pushOk) {
                  try {
                    const r = await sendPushToUser(userId, title, message, { entity_type: "outside_work", entity_id: ev.id, url: "/outside-work" }, `outside:${ev.id}:${todayISO}`, home.id);
                    pushed += r.sent; pushFailed += r.failed;
                  } catch (e) { pushFailed++; console.error("outside-work push error", userId, e?.message || e); }
                }
              }
            }
          } catch (e) { console.error("outside-work reminders failed for a user", userId, e?.message || e); }
        }
      } catch (e) { console.error("outside-work reminders skipped", e?.message || e); }
    };

    if (isCron) {
      // Housekeeping: read notices older than 90 days that are not reminders (no dedupe_key: "Lead created",
      // "Payment recorded"…) are deleted, so the table doesn't grow for ever. Reminder rows stay: they are what stops
      // a reminder from being made twice. Best effort; never holds up the reminders.
      try {
        const cutoff = new Date(Date.now() - 90 * 86400000).toISOString();
        const { error: tidyErr } = await supabaseAdmin.from("notifications").delete()
          .eq("read", true).is("dedupe_key", null).lt("created_at", cutoff);
        if (tidyErr) console.warn("notification tidy-up skipped", tidyErr.message);
      } catch (e) { console.warn("notification tidy-up failed", e?.message || e); }

      // The scan finishes BEFORE the cron gets its answer. Answering first (202) and scanning only in the background
      // was tried in 1.2.0.0 and no cron reminder was created after it (last one 12 Nov 09:00, the app-open scan
      // filled them in later). waitUntil is still registered as a safety net in case the cron's HTTP call times out
      // and disconnects before the scan is done.
      const base = Deno.env.get("SUPABASE_URL") || Deno.env.get("VITE_SUPABASE_URL") || "";
      const scan = runScan()
        .then(() => scanOutsideWork(null))
        .then(() => console.log("generateNotifications cron run", JSON.stringify({ ...summary(), outsideCreated })))
        .catch((e) => console.error("generateNotifications cron run failed", e?.message || e));
      // The cron run also drives automatic client messages (migration 0056). Started on the side so a slow or
      // failing send can never hold up or break the reminders.
      const kick = fetch(`${base}/functions/v1/runMessageAutomation`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""}` },
        body: "{}",
      }).catch((e) => console.error("runMessageAutomation kick failed", e));
      const job = Promise.all([scan, kick]);
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      try { rt?.waitUntil?.(job); } catch { /* not available: the await below still runs the whole scan */ }
      // Only the reminders are waited for; the automatic-messages kick carries on under waitUntil.
      await scan;
      return Response.json(summary());
    }

    await runScan();
    // App opened: also fill in this person's "Work from others" reminders that are already due.
    if (user?.id) await scanOutsideWork(user.id);
    return Response.json({ ...summary(), outsideCreated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}));