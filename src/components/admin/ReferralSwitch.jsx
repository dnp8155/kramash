import { useState } from "react";
import { Gift } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { askConfirm } from "@/lib/confirmDialog";
import { useReferralsEnabled, useSetPlatformSetting } from "@/lib/platformSettings";

// Admin → Plans & Pricing: turns Refer & Earn on or off for everyone, without a release.
// Off: the menu item, the Your Plan card and the sign-up banner disappear and new invites are refused. Businesses that
// already joined with a link still earn their inviter's 15 days when they pay (that was already promised).
export default function ReferralSwitch() {
  const on = useReferralsEnabled();
  const setSetting = useSetPlatformSetting();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const flip = async (next) => {
    if (!next && !(await askConfirm("New invites will stop working and Refer & Earn disappears from the app. Businesses that already joined still earn their inviter's 15 days when they pay.", { title: "Pause Refer & Earn?", confirmLabel: "Pause" }))) return;
    setBusy(true);
    try {
      await setSetting("referrals_enabled", next);
      toast({ title: next ? "Refer & Earn is on" : "Refer & Earn is paused" });
    } catch (e) {
      toast({ title: "Couldn't change it", description: e?.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <div className="bg-card border border-border rounded-[15px] shadow-card p-4 sm:p-5 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-warning/10 text-warning flex items-center justify-center shrink-0"><Gift className="w-5 h-5" /></div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-foreground">Refer & Earn</div>
        <div className="text-xs text-muted-foreground leading-snug">
          {on ? "On: new businesses get 15 days of Pro with an invite link; inviters get 15 days when they pay." : "Paused: no new invites. Businesses that already joined still earn their inviter's days."}
        </div>
      </div>
      <Switch checked={on} disabled={busy} onCheckedChange={flip} aria-label="Refer & Earn" />
    </div>
  );
}
