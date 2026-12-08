import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import Button from "@/components/common/Button";
import { useAuth } from "@/lib/AuthContext";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { resetTour } from "@/lib/appTour";
import { useAccessibilityPrefs, setAccessibilityPref, TEXT_SIZES, LOGO_TARGETS } from "@/lib/accessibilityPrefs";

const Beta = () => (
  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-warning/15 text-warning">Beta</span>
);

// Saved on this device only, so a larger text size on a phone doesn't change the desktop.
export default function AccessibilitySection() {
  const { textSize, logoTarget } = useAccessibilityPrefs();
  const { user } = useAuth();
  const { role } = useWorkspace();
  const navigate = useNavigate();
  // Replays the welcome tour on the Dashboard and the first-time tips on each page.
  const showMeAround = () => { resetTour(user?.id); navigate("/dashboard"); };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-card border border-border rounded-[15px] p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">Text size <Beta /></h3>
        <p className="text-xs text-muted-foreground">Make text smaller or larger across the app. Some small labels may not change yet. Saved on this device only.</p>
        <SegmentedTabs items={TEXT_SIZES} value={textSize} onChange={(v) => setAccessibilityPref({ textSize: v })} layoutId="a11y-text-size" />
      </div>

      <div className="bg-card border border-border rounded-[15px] p-4 space-y-3">
        <h3 className="text-sm font-semibold">Logo tap</h3>
        <p className="text-xs text-muted-foreground">Choose where tapping the logo at the top takes you. Saved on this device only.</p>
        <SegmentedTabs items={LOGO_TARGETS} value={logoTarget} onChange={(v) => setAccessibilityPref({ logoTarget: v })} layoutId="a11y-logo-tap" />
      </div>

      {role === "owner" && (
        <div className="bg-card border border-border rounded-[15px] p-4 space-y-3">
          <h3 className="text-sm font-semibold">Guided tour</h3>
          <p className="text-xs text-muted-foreground">A one-minute look around the app, plus a quick tip on each page the first time you open it.</p>
          <Button size="sm" variant="outline" onClick={showMeAround}><Compass className="w-3.5 h-3.5" /> Show me around</Button>
        </div>
      )}
    </div>
  );
}
