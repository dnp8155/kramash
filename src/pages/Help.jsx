import { useState, useEffect, useRef } from "react";
import Collapse from "@/components/common/Collapse";
import { useLocation, Link } from "react-router-dom";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useT } from "@/hooks/useT";
import { useToast } from "@/components/ui/use-toast";
import Card from "@/components/common/Card";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import EmptyState from "@/components/common/EmptyState";
import { TicketListSkeleton } from "@/components/common/Skeletons";
import PageHeader from "@/components/common/PageHeader";
import FeatureGuide from "@/components/help/FeatureGuide";
import FaqAnswer from "@/components/landing/FaqAnswer";
import { faqContent } from "@/constants/faqContent";
import {
  HelpCircle, LifeBuoy, MessageSquare, Mail, Clock, CheckCircle2, AlertCircle,
  Plus, ChevronDown, Send, Bug, Lightbulb, CreditCard, UserCircle, BookOpen
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

// The few questions people ask most from inside the app; everything else is on the full FAQ page.
const MAIN_FAQS = [
  "How do I upgrade and pay?",
  "What happens when my Pro period ends?",
  "Can I export my data?",
  "Can visitors send me an inquiry from my profile?",
  "What reports does Kramasha have?",
  "How do I delete or archive a client, team member, service or role?",
].map((q) => faqContent.find((f) => f.q === q)).filter(Boolean);
const SUSPENDED_FAQS = ["Why is my workspace suspended?", "What can I still do while my workspace is suspended?"]
  .map((q) => faqContent.find((f) => f.q === q)).filter(Boolean);

const HELP_TABS = [
  { id: "help-center", label: "Help Center", icon: BookOpen },
  { id: "contact", label: "Contact Us", icon: Send },
  { id: "tickets", label: "My Tickets", icon: MessageSquare },
  { id: "faq", label: "FAQs", icon: HelpCircle },
];

const categoryConfig = {
  bug: { label: "Bug Report", icon: Bug, color: "text-destructive" },
  feature_request: { label: "Feature Request", icon: Lightbulb, color: "text-warning" },
  billing: { label: "Billing Issue", icon: CreditCard, color: "text-primary" },
  account: { label: "Account Issue", icon: UserCircle, color: "text-primary" },
  general: { label: "General Question", icon: HelpCircle, color: "text-muted-foreground" }
};

const statusConfig = {
  open: { label: "Open", color: "bg-blue-100 text-blue-700" },
  in_progress: { label: "In Progress", color: "bg-amber-100 text-amber-700" },
  resolved: { label: "Resolved", color: "bg-green-100 text-green-700" },
  closed: { label: "Closed", color: "bg-gray-100 text-gray-600" }
};

const priorityConfig = {
  low: { label: "Low", color: "text-muted-foreground" },
  medium: { label: "Medium", color: "text-primary" },
  high: { label: "High", color: "text-warning" },
  urgent: { label: "Urgent", color: "text-destructive" }
};

const prefetchFaqPage = () => { import("@/pages/FAQ").catch(() => {}); };

export default function Help() {
  usePageTitle("Help");
  const t = useT();
  const { toast } = useToast();
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  // /help?tab=tickets (from a "We replied to your support ticket" notification) opens My Tickets directly.
  const [activeTab, setActiveTab] = useState(() => {
    try { return new URLSearchParams(window.location.search).get("tab") === "tickets" ? "tickets" : "help-center"; } catch { return "help-center"; }
  });
  // /help?guide=event-status opens Help Center on that accordion (used by the offline banner's info link and old links).
  const guideId = new URLSearchParams(window.location.search).get("guide") || null;
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const location = useLocation();
  const formRef = useRef(null);
  const subjectRef = useRef(null);
  const [form, setForm] = useState({ subject: "", message: "", category: "general", priority: "medium" });

  // Also when Help is already open and a ticket notification is tapped.
  useEffect(() => { if (new URLSearchParams(location.search).get("tab") === "tickets") setActiveTab("tickets"); }, [location.search]);
  useEffect(() => { if (activeTab === "tickets") loadTickets(); }, [activeTab]);
  useEffect(() => { if (activeTab === "faq") prefetchFaqPage(); }, [activeTab]);

  // The mobile round button ("Search") asks for the Help Center search box; open that tab first if needed.
  useEffect(() => {
    const onFocusSearch = () => {
      setActiveTab("help-center");
      setTimeout(() => document.querySelector("input[data-page-search]")?.focus(), 50);
    };
    window.addEventListener("help:focus-search", onFocusSearch);
    return () => window.removeEventListener("help:focus-search", onFocusSearch);
  }, []);

  const focusForm = () => { setActiveTab("contact"); setTimeout(() => { formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); subjectRef.current?.focus(); }, 50); };

  const isSuspended = workspace?.plan_status === "suspended";
  const faqs = isSuspended ? [...SUSPENDED_FAQS, ...MAIN_FAQS] : MAIN_FAQS;
  // A suspended workspace asking for a review: the ticket form, ready as an account issue.
  const askForReview = () => {
    setForm((f) => ({ ...f, subject: "Please review my suspended workspace", category: "account", priority: "high" }));
    focusForm();
  };
  useEffect(() => {
    if (location.state?.suspended && isSuspended) askForReview();
  }, [location.state, isSuspended]);

  // "Share feedback" from Your Plan opens the ticket form with a feedback subject ready.
  useEffect(() => {
    if (!location.state?.feedback) return;
    setForm((f) => ({ ...f, subject: "Launch feedback & review", category: "general" }));
    focusForm();
  }, [location.state]);

  const loadTickets = async () => {
    if (!workspace?.id) return;
    setLoadingTickets(true);
    try { const data = await base44.entities.SupportTicket.filter({ workspace_id: workspace.id }, "-created_date", 50); setTickets(data); }
    catch (err) { console.error("Failed to load tickets:", err); }
    finally { setLoadingTickets(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) { toast({ title: "Please fill in subject and message", variant: "destructive" }); return; }
    if (!workspace?.id || !user?.id) { toast({ title: "Workspace or user not loaded", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      await base44.entities.SupportTicket.create({ workspace_id: workspace.id, user_id: user.id, user_name: user.full_name || "", user_email: user.email || "", subject: form.subject.trim(), message: form.message.trim(), category: form.category, priority: form.priority, status: "open" });
      toast({ title: "Support ticket submitted. We'll get back to you soon." });
      setForm({ subject: "", message: "", category: "general", priority: "medium" });
      setActiveTab("tickets");
      loadTickets();
    } catch (err) { console.error("Failed to submit ticket:", err); toast({ title: "Failed to submit ticket. Please try again.", variant: "destructive" }); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <PageHeader title={t("Help & Support")} subtitle={t("Browse guides, get answers, or reach out to our team")} icon={LifeBuoy} />

      {isSuspended && (
        <Card className="p-5 border-destructive/30 bg-destructive/5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0"><AlertCircle className="w-5 h-5 text-destructive" /></div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground">{t("Your workspace is suspended")}</h3>
              <p className="text-xs text-muted-foreground mt-1">{t("Your data is safe. You can view and export everything, but not make changes until our team reviews it. Tell us what happened and we'll get back to you, usually within 24–48 hours.")}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <Button size="sm" onClick={askForReview}><Send className="w-3.5 h-3.5" /> {t("Ask us to review it")}</Button>
                <Button size="sm" variant="outline" onClick={() => { setActiveTab("faq"); setOpenFaq(0); }}>{t("Why is it suspended?")}</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><MessageSquare className="w-5 h-5 text-primary" /></div>
          <div><h3 className="text-sm font-semibold text-foreground">Submit a Ticket</h3><p className="text-xs text-muted-foreground mt-1">Report a bug, ask a question or suggest a feature — our reply will appear under My Tickets.</p><Button size="sm" variant="outline" className="mt-3" onClick={focusForm}><Plus className="w-3.5 h-3.5" /> New Ticket</Button></div>
        </Card>
        <Card className="p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center shrink-0"><Mail className="w-5 h-5 text-success" /></div>
          <div><h3 className="text-sm font-semibold text-foreground">Email Us</h3><p className="text-xs text-muted-foreground mt-1">For urgent issues, email directly.</p><a href="mailto:contact@kramasha.com" className="text-xs text-primary font-medium mt-3 inline-block hover:underline">contact@kramasha.com</a></div>
        </Card>
        <Card className="p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center shrink-0"><Clock className="w-5 h-5 text-warning" /></div>
          <div><h3 className="text-sm font-semibold text-foreground">Response Time</h3><p className="text-xs text-muted-foreground mt-1">24-48 hours</p></div>
        </Card>
      </div>

      <SegmentedTabs items={HELP_TABS.map((x) => ({ value: x.id, label: t(x.label), icon: x.icon }))} value={activeTab} onChange={setActiveTab} layoutId="help-tab-indicator" scroll />

      {activeTab === "help-center" && <FeatureGuide openId={guideId} />}

      {activeTab === "contact" && (
        <Card ref={formRef} className="p-6 max-w-2xl scroll-mt-4">
          <h3 className="text-base font-semibold text-foreground mb-1">Submit a Support Ticket</h3>
          <p className="text-sm text-muted-foreground mb-5">Bug, question, feedback or a feature you'd love to see — tell us below and our team will reply here.</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5"><label className="text-sm font-medium text-foreground">Category</label><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full">{Object.entries(categoryConfig).map(([key, cfg]) => (<option key={key} value={key}>{cfg.label}</option>))}</Select></div>
              <div className="space-y-1.5"><label className="text-sm font-medium text-foreground">Priority</label><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full">{Object.entries(priorityConfig).map(([key, cfg]) => (<option key={key} value={key}>{cfg.label}</option>))}</Select></div>
            </div>
            <div className="space-y-1.5"><label className="text-sm font-medium text-foreground">Subject</label><Input ref={subjectRef} type="text" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Brief summary of your issue" className="w-full" maxLength={120} /></div>
            <div className="space-y-1.5"><label className="text-sm font-medium text-foreground">Message</label><textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Describe your issue in detail. Include steps to reproduce if it's a bug." rows={5} className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none" maxLength={2000} /><p className="text-xs text-muted-foreground text-right">{form.message.length}/2000</p></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setForm({ subject: "", message: "", category: "general", priority: "medium" })}>Clear</Button><Button type="submit" disabled={submitting}><Send className="w-3.5 h-3.5" />{submitting ? "Submitting..." : "Submit Ticket"}</Button></div>
          </form>
        </Card>
      )}

      {activeTab === "tickets" && (
        <div className="space-y-3">
          {loadingTickets ? <TicketListSkeleton count={3} /> : tickets.length === 0 ? (
            <Card className="p-0"><EmptyState title="No tickets yet" description="When you submit a support ticket, it will appear here with its status." action={<Button size="sm" onClick={() => setActiveTab("contact")}><Plus className="w-3.5 h-3.5" /> Submit First Ticket</Button>} /></Card>
          ) : (
            tickets.map((ticket) => {
              const cat = categoryConfig[ticket.category] || categoryConfig.general;
              const status = statusConfig[ticket.status] || statusConfig.open;
              const priority = priorityConfig[ticket.priority] || priorityConfig.medium;
              const CatIcon = cat.icon;
              return (
                <Card key={ticket.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0"><CatIcon className={`w-4 h-4 ${cat.color}`} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2"><h4 className="text-sm font-semibold text-foreground truncate">{ticket.subject}</h4><span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${status.color}`}>{status.label}</span></div>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{ticket.message}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground"><span className={priority.color}>{priority.label} priority</span><span>•</span><span>{cat.label}</span><span>•</span><span>{new Date(ticket.created_date).toLocaleDateString()}</span></div>
                      {ticket.admin_response && (<div className="mt-3 p-3 rounded-md bg-success/5 border border-success/20"><div className="flex items-center gap-1.5 mb-1"><CheckCircle2 className="w-3.5 h-3.5 text-success" /><span className="text-xs font-semibold text-success">Response from Support</span></div><p className="text-xs text-foreground">{ticket.admin_response}</p></div>)}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {activeTab === "faq" && (
        <div className="space-y-2 max-w-3xl">
          {faqs.map((faq, idx) => (
            <Card key={faq.slug} className="overflow-hidden">
              <button onClick={() => setOpenFaq(openFaq === idx ? null : idx)} aria-expanded={openFaq === idx} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-muted/50 transition-colors">
                <span className="text-sm font-medium text-foreground">{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-300 ${openFaq === idx ? "rotate-180" : ""}`} />
              </button>
              <Collapse open={openFaq === idx}><div className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed"><FaqAnswer text={faq.a} linkClassName="font-medium text-primary hover:underline" /></div></Collapse>
            </Card>
          ))}
          {/* The FAQ page code is fetched as soon as the button is in reach, so opening it shows no loading screen. */}
          <Link to="/faq" className="block" onMouseEnter={prefetchFaqPage} onTouchStart={prefetchFaqPage}>
            <Button variant="outline" className="w-full sm:w-auto"><HelpCircle className="w-4 h-4" /> {t("See all FAQs")}</Button>
          </Link>
        </div>
      )}

      <Card className="p-4 bg-muted/30">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">For account or billing issues that need immediate attention, email us directly at <a href="mailto:contact@kramasha.com" className="text-primary font-medium hover:underline">contact@kramasha.com</a>. Include your workspace name and registered email for faster resolution.</p>
        </div>
      </Card>
    </div>
  );
}