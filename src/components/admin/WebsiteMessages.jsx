import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, ChevronDown, Mail, Phone } from "lucide-react";
import Collapse from "@/components/common/Collapse";
import { fetchContactMessages, updateContactMessage } from "@/lib/adminService";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

// Admin → Support tickets: messages people sent from the public Contact page (anyone, signed in or not).
// Reply by email (the button opens your mail app), then mark it Replied or Closed.
const TOPIC_LABEL = { general: "Question", account: "Account", billing: "Plans & payments", bug: "Bug", idea: "Idea", data: "Data request", partnership: "Partnership" };
const STATUS_STYLE = { new: "bg-primary/10 text-primary", replied: "bg-success/10 text-success", closed: "bg-muted text-muted-foreground", spam: "bg-warning/10 text-warning" };

export default function WebsiteMessages() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const { data = [], isLoading, error } = useQuery({ queryKey: ["admin", "contact-messages"], queryFn: fetchContactMessages, staleTime: 30_000 });
  const fresh = data.filter((m) => m.status === "new");
  const list = showAll ? data : fresh;

  const setStatus = async (m, status) => {
    try {
      await updateContactMessage(m.id, { status });
      qc.invalidateQueries({ queryKey: ["admin", "contact-messages"] });
      qc.invalidateQueries({ queryKey: ["admin-attention"] }); // the blue dot on SaaS Admin
    } catch (e) {
      const old = /check constraint|violates/i.test(e?.message || "");
      toast({ title: "Couldn't update", description: old ? "Run the latest database update (0084) to mark messages as spam." : e.message, variant: "destructive" });
    }
  };

  return (
    <section className="bg-card border border-border rounded-[15px]">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Globe className="w-4 h-4 text-primary" /> Website messages
          <span className="text-xs font-medium text-muted-foreground">({fresh.length} new)</span>
        </span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <Collapse open={open}>
        <div className="px-4 pb-4 space-y-3">
          <p className="text-xs text-muted-foreground">From the Contact page on the website. Reply by email, then mark it done. Junk? Mark it Spam: it leaves the new list and the blue dot.</p>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {error && <p className="text-sm text-destructive">{error.message}</p>}
          {!isLoading && list.length === 0 && <p className="text-sm text-muted-foreground">{showAll ? "No messages yet." : "No new messages."}</p>}
          {list.map((m) => (
            <article key={m.id} className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{m.name}</span>
                <span className="text-xs text-muted-foreground">· {TOPIC_LABEL[m.topic] || m.topic}</span>
                <span className={cn("ml-auto text-[11px] font-medium px-2 py-0.5 rounded-full capitalize", STATUS_STYLE[m.status])}>{m.status}</span>
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap break-words">{m.message}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: your message to Kramasha")}`} className="inline-flex items-center gap-1 text-primary hover:underline"><Mail className="w-3.5 h-3.5" />{m.email}</a>
                {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 hover:underline"><Phone className="w-3.5 h-3.5" />{m.phone}</a>}
                <span>{new Date(m.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {m.status !== "replied" && <button type="button" onClick={() => setStatus(m, "replied")} className="text-xs font-medium px-3 py-1.5 rounded-full border border-border hover:bg-muted">Mark replied</button>}
                {m.status !== "closed" && <button type="button" onClick={() => setStatus(m, "closed")} className="text-xs font-medium px-3 py-1.5 rounded-full border border-border hover:bg-muted">Close</button>}
                {m.status !== "new" && <button type="button" onClick={() => setStatus(m, "new")} className="text-xs font-medium px-3 py-1.5 rounded-full border border-border hover:bg-muted">{m.status === "spam" ? "Not spam" : "Mark new"}</button>}
                {m.status !== "spam" && <button type="button" onClick={() => setStatus(m, "spam")} className="text-xs font-medium px-3 py-1.5 rounded-full border border-warning/40 text-warning hover:bg-warning/5">Spam</button>}
              </div>
            </article>
          ))}
          {data.length > fresh.length && (
            <button type="button" onClick={() => setShowAll((s) => !s)} className="text-xs font-medium text-primary hover:underline py-1">
              {showAll ? "Show new only" : `Show all (${data.length})`}
            </button>
          )}
        </div>
      </Collapse>
    </section>
  );
}
