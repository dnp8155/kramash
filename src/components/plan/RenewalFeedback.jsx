import { useState } from "react";
import { MessageSquareHeart, Loader2 } from "lucide-react";
import Button from "@/components/common/Button";
import ChipPicker from "@/components/common/ChipPicker";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { formatDate } from "@/lib/dates";
import { RENEWAL_REASONS, buildFeedbackTicket, markFeedbackHandled } from "@/lib/renewalFeedback";

// Your Plan, after Pro ended: one optional card asking why. Sent → a Help & Support ticket; Skip → never asked again
// for this period. See lib/renewalFeedback.js.
export default function RenewalFeedback({ subscription, onDone }) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const [reasons, setReasons] = useState([]);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const isLaunch = subscription?.source === "PROMOTIONAL";

  const done = (how) => { markFeedbackHandled(subscription.id, how); onDone?.(how); };

  const send = async () => {
    setSending(true);
    try {
      await base44.entities.SupportTicket.create(buildFeedbackTicket({ reasons, comment, subscription, workspace, user }));
      toast({ title: "Thank you!", description: "Your feedback reached us. You'll see any reply in Help & Support → My Tickets." });
      done("sent");
    } catch {
      toast({ title: "Couldn't send that", description: "Please try again in a moment.", variant: "destructive" });
      setSending(false);
    }
  };

  return (
    <div id="renewal-feedback" className="scroll-mt-20 bg-card border border-border rounded-[15px] p-5">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><MessageSquareHeart className="w-4 h-4 text-primary" /></div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground">{isLaunch ? "Your free Pro month has ended. Mind telling us why you didn't continue?" : "Your Pro ended. Mind telling us why you didn't renew?"}</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            Optional, and it takes a few seconds. It helps us make Kramasha better.{subscription?.expires_at ? ` Pro ended on ${formatDate(String(subscription.expires_at).slice(0, 10))}.` : ""}
          </div>
        </div>
      </div>
      {/* Same chips as the rest of the app (e.g. lead sources); several can be picked. */}
      <ChipPicker className="mt-4" size="sm" multiple options={RENEWAL_REASONS.map((r) => ({ value: r, label: r }))} value={reasons} onChange={setReasons} />
      {/* Same text box as Help & Support → new ticket. */}
      <div className="mt-3 space-y-1">
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3}
          placeholder="Anything else? What would have made you stay? (optional)"
          className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none" />
        <p className="text-xs text-muted-foreground text-right">{comment.length}/1000</p>
      </div>
      <div className="flex items-center justify-end gap-2 mt-2">
        <Button variant="outline" size="sm" onClick={() => done("skipped")} disabled={sending}>Skip</Button>
        <Button size="sm" onClick={send} disabled={sending || (!reasons.length && !comment.trim())}>
          {sending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending…</> : "Send feedback"}
        </Button>
      </div>
    </div>
  );
}
