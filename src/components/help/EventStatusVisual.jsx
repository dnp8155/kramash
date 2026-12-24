import { Link } from "react-router-dom";
import { EventStatusPill } from "@/components/common/StatusBadge";
import SettledBadge from "@/components/common/SettledBadge";
import { paymentDotInfo } from "@/components/common/PaymentDot";

// Shown inside the "Event Dots & Status Tags" accordion in Help: the real dots and tags (with their icons), as they look
// on the Events list, inside an event, on team and service rows, and on the Team calendar.
const DOTS = [
  { info: paymentDotInfo(0, 1), name: "Red", text: "nothing received or paid yet" },
  { info: paymentDotInfo(1, 2), name: "Orange", text: "part received or paid. On an event, also while a team member or service is still unpaid" },
  { info: paymentDotInfo(1, 1), name: "Green", text: "paid in full" },
  { info: paymentDotInfo(2, 1), name: "Blue", text: "more than agreed" },
];

const CALENDAR = [
  { cls: "bg-[#27ae60]", name: "Available" },
  { cls: "bg-[#e74c3c]", name: "Booked" },
  { cls: "bg-[#f39c12]", name: "More than one booking" },
  { cls: "bg-[#6b7280]", name: "Blocked / on leave" },
];

const Title = ({ children }) => <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{children}</p>;
const Dot = ({ cls }) => <span className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${cls}`} aria-hidden="true" />;

export default function EventStatusVisual() {
  return (
    <div className="mt-5 grid gap-6 sm:grid-cols-2">
      <div>
        <Title>Payment dots</Title>
        <ul className="space-y-2">
          {DOTS.map((d) => (
            <li key={d.name} className="flex items-start gap-2.5 text-sm">
              <Dot cls={d.info.className} />
              <span><span className="font-medium text-foreground">{d.name}</span><span className="text-muted-foreground"> · {d.text}</span></span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground mt-3">The same colors show on the event, on every team member and service row, and on a team member's card.</p>
      </div>

      <div>
        <Title>On a team or service row</Title>
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2.5"><Dot cls={paymentDotInfo(4000, 10000).className} /><span><span className="font-medium text-foreground">Ravi · Photographer</span><span className="text-muted-foreground"> · paid ₹4,000 of ₹10,000</span></span></li>
          <li className="flex items-start gap-2.5"><Dot cls={paymentDotInfo(1, 1).className} /><span><span className="font-medium text-foreground">You (owner)</span><span className="text-muted-foreground"> · follows the client's payment, as your share is never paid out</span></span></li>
        </ul>
      </div>

      <div>
        <Title>Status tags</Title>
        <ul className="space-y-2">
          <li className="flex items-center gap-2.5 text-sm"><EventStatusPill status="upcoming" /><span className="text-muted-foreground">Before the first date</span></li>
          <li className="flex items-center gap-2.5 text-sm"><EventStatusPill status="in-progress" /><span className="text-muted-foreground">From the first date</span></li>
          <li className="flex items-center gap-2.5 text-sm"><EventStatusPill status="completed" /><span className="text-muted-foreground">Finished and nothing owed</span></li>
          <li className="flex items-center gap-2.5 text-sm"><EventStatusPill status="cancelled" /><span className="text-muted-foreground">Set by you</span></li>
          <li className="flex items-center gap-2.5 text-sm"><SettledBadge event={{ settled: true }} /><span className="text-muted-foreground">Small balance closed by you</span></li>
        </ul>
      </div>

      <div>
        <Title>Team calendar dots</Title>
        <ul className="space-y-2">
          {CALENDAR.map((c) => (
            <li key={c.name} className="flex items-start gap-2.5 text-sm"><Dot cls={c.cls} /><span className="text-muted-foreground">{c.name}</span></li>
          ))}
        </ul>
      </div>
      <p className="sm:col-span-2 text-xs text-muted-foreground border-t border-border pt-3">
        You can turn the status dots on or off any time in{" "}
        <Link to="/preferences?section=appearance" className="font-semibold text-primary underline underline-offset-2">Preferences → Appearance → Show status dots</Link>
        {" "}(a Pro setting). It only hides the dots; the tags stay.
      </p>
    </div>
  );
}
