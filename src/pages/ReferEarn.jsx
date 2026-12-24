import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift, Copy, Check, Share2, UserPlus, Crown, CalendarPlus, Loader2 } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import { useToast } from "@/components/ui/use-toast";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useT } from "@/hooks/useT";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDate } from "@/lib/dates";
import { openWhatsApp } from "@/lib/openWhatsApp";
import { friendlyError } from "@/lib/friendlyError";
import { fetchMyReferrals, inviteLink, REFERRAL_DAYS } from "@/lib/referral";

// Refer & earn: the owner's invite link, how it works, and who joined through it.
// A business that signs up with the link gets 15 days of Pro free; when it pays for Pro, this business gets 15 days.
export default function ReferEarn() {
  const t = useT();
  usePageTitle("Refer & Earn");
  const { workspace, role } = useWorkspace();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const isOwner = role === "owner";

  const { data, isLoading, error } = useQuery({
    queryKey: ["referrals", workspace?.id],
    queryFn: () => fetchMyReferrals(workspace.id),
    enabled: !!workspace?.id && isOwner,
    staleTime: 60_000,
  });

  const link = data?.code ? inviteLink(data.code) : "";
  const message = `I run my business on Kramasha: quotations, payments, team and clients in one app. Join with my link and get ${REFERRAL_DAYS} days of Pro free: ${link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ title: t("Couldn't copy"), description: link });
    }
  };
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "Kramasha", text: message }); return; } catch (e) { if (e?.name === "AbortError") return; }
    }
    openWhatsApp(`https://wa.me/?text=${encodeURIComponent(message)}`);
  };

  const steps = [
    { icon: Share2, title: t("Share your link"), text: t("Send it to photographers, planners and other business owners you know.") },
    { icon: UserPlus, title: t("They get {n} days of Pro").replace("{n}", REFERRAL_DAYS), text: t("Free, as soon as they sign up and set up their business.") },
    { icon: Crown, title: t("You get {n} days of Pro").replace("{n}", REFERRAL_DAYS), text: t("When they upgrade to Pro, {n} days are added to your plan.").replace("{n}", REFERRAL_DAYS) },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader title={t("Refer & Earn")} subtitle={t("Invite other businesses. You both get free Pro days.")} />
      {/* Phones: one column (link, figures, how it works, invites). Wide screens: link, figures and invites on the
          left, "How it works" beside them; the wrappers only become boxes on wide screens. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
      <div className="contents lg:flex lg:flex-col lg:gap-5 lg:min-w-0">

      {/* The link card */}
      <section className="rounded-[15px] border border-warning/30 bg-gradient-to-br from-warning/10 via-card to-card p-5 sm:p-6 shadow-card">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-warning/15 text-warning flex items-center justify-center shrink-0"><Gift className="w-5 h-5" /></div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">{t("Give {n} days, get {n} days").replace(/\{n\}/g, REFERRAL_DAYS)}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">{t("Your friends get {n} days of Pro free. You get {n} days for every friend who upgrades.").replace(/\{n\}/g, REFERRAL_DAYS)}</p>
          </div>
        </div>

        {data?.paused ? (
          <p className="mt-4 text-sm text-muted-foreground">{t("Refer & Earn is paused right now. Businesses that already joined with your link still count: you get your days when they upgrade.")}</p>
        ) : !isOwner ? (
          <p className="mt-4 text-sm text-muted-foreground">{t("Only the business owner can share the invite link.")}</p>
        ) : isLoading ? (
          <div className="mt-5 h-11 rounded-xl bg-muted animate-pulse" />
        ) : error ? (
          <p className="mt-4 text-sm text-destructive">{t(friendlyError(error))}</p>
        ) : data && !data.ready ? (
          // Invites open once the business really uses Kramasha, so throw-away accounts can't hand out free Pro.
          <div className="mt-5">
            <p className="text-sm font-medium text-foreground">{t("Your invite link opens once you've set up your business:")}</p>
            <ul className="mt-2.5 space-y-2">
              {(data.checklist || []).map((c) => (
                <li key={c.key} className="flex items-center gap-2.5 text-sm">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${c.done ? "bg-success text-success-foreground" : "border-2 border-border"}`}>
                    {c.done && <Check className="w-3 h-3" />}
                  </span>
                  <span className={c.done ? "text-muted-foreground line-through" : "text-foreground"}>{t(c.label)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-border bg-background pl-3.5 pr-1.5 py-1.5">
              <span className="flex-1 min-w-0 truncate text-sm text-foreground font-mono" title={link}>{link.replace("https://", "")}</span>
              <Button size="sm" variant="outline" onClick={copy} className="shrink-0">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? t("Copied") : t("Copy")}
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button onClick={share}><Share2 className="w-4 h-4" />{t("Share invite")}</Button>
              <span className="text-xs text-muted-foreground">{t("Your code")}: <strong className="font-mono text-foreground tracking-wider">{data?.code}</strong></span>
            </div>
          </>
        )}
      </section>

      {isOwner && data && (
        // One card with three figures side by side, so the labels fit on a phone.
        <div className="grid grid-cols-3 divide-x divide-border rounded-[15px] border border-border bg-card py-4 shadow-card">
          {[[t("Joined"), data.stats.joined, UserPlus, "text-primary"], [t("Upgraded"), data.stats.upgraded, Crown, "text-warning"], [t("Days earned"), data.stats.days_earned, CalendarPlus, "text-success"]].map(([label, value, Icon, tone]) => (
            <div key={label} className="px-2 text-center">
              <Icon className={`w-4 h-4 mx-auto mb-1 ${tone}`} />
              <div className="text-2xl font-bold font-heading tabular-nums text-foreground">{value}</div>
              <div className="text-[11px] sm:text-xs text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
      )}

      {isOwner && data?.stats && (
        <p className="-mt-2 text-xs text-muted-foreground px-1">
          {data.stats.rewards >= data.stats.max_rewards
            ? t("You've earned the most rewards ({max}). Thank You ✨ Your link still gives new businesses {n} days of Pro.").replace("{max}", data.stats.max_rewards).replace("{n}", REFERRAL_DAYS)
            : t("{used} of {max} rewards earned").replace("{used}", data.stats.rewards).replace("{max}", data.stats.max_rewards)}
        </p>
      )}


      {/* Who joined */}
      {isOwner && data && (
        <section className="order-5 lg:order-none rounded-[15px] border border-border bg-card p-5 shadow-card">
          <h2 className="text-sm font-semibold text-foreground mb-3">{t("Your invites")}</h2>
          {data.referrals.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No one has joined with your link yet. Share it with someone who'd find Kramasha useful.")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.referrals.map((r) => (
                <li key={r.id} className="py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-muted text-foreground font-semibold flex items-center justify-center shrink-0">{String(r.referred_name || "?").charAt(0).toUpperCase()}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{r.referred_name || t("A business")}</div>
                    <div className="text-xs text-muted-foreground">{t("Joined")} {formatDate(String(r.created_at).slice(0, 10))}</div>
                  </div>
                  {r.status === "rewarded" ? (
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-success/10 text-success whitespace-nowrap">+{REFERRAL_DAYS} {t("days")}</span>
                      <span className="text-[10px] text-warning font-medium">{t("Thank You")} ✨</span>
                    </div>
                  ) : r.status === "capped" ? (
                    <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-warning/10 text-warning whitespace-nowrap">{t("Thank You")} ✨</span>
                  ) : <span className="text-[11px] font-medium px-2 py-1 rounded-full bg-muted text-muted-foreground whitespace-nowrap">{t("On free Pro")}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {isOwner && isLoading && <div className="order-5 lg:order-none flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>}
      </div>
      <div className="contents lg:block lg:sticky lg:top-20 lg:min-w-0">
      {/* How it works */}
      <section className="order-4 lg:order-none rounded-[15px] border border-border bg-card p-5 shadow-card">
        <h2 className="text-sm font-semibold text-foreground mb-4">{t("How it works")}</h2>
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className="relative w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                <s.icon className="w-4 h-4 text-foreground" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-foreground text-background text-[10px] font-bold flex items-center justify-center">{i + 1}</span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">{s.title}</div>
                <div className="text-xs text-muted-foreground leading-relaxed">{s.text}</div>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[11px] text-muted-foreground leading-relaxed">
          {t("For new businesses only, one invite each, and a few per device. Your link opens once you have a booking, a client and a team member. Your {n} days come with their first Pro payment and are added after your current plan ends, for up to 10 rewards.").replace("{n}", REFERRAL_DAYS)}
        </p>
      </section>
      </div>
      </div>
    </div>
  );
}
