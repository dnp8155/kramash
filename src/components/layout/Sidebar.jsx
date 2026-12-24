import { useState, useEffect, useRef } from "react";
import Collapse from "@/components/common/Collapse";
import { NavLink, Link, useLocation } from "react-router-dom";
import { navGroups, aboutLegalNav, profileNav } from "@/constants/navigation";
import { useShowOutsideWorkNav } from "@/lib/outsideWork";
import { useReferralsEnabled } from "@/lib/platformSettings";
import { useUpdateDot, useAdminDot, DOT_CLASS } from "@/hooks/useAttentionDots";
import { useAuth } from "@/lib/AuthContext";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useT } from "@/hooks/useT";
import { Settings, X, LogOut, Crown, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import WorkspaceLogo from "@/components/common/WorkspaceLogo";
import WorkspaceSwitcher from "@/components/layout/WorkspaceSwitcher";
import { useWorkspace } from "@/lib/WorkspaceContext";
import Button from "@/components/common/Button";
import LogoutConfirmDialog from "@/components/common/LogoutConfirmDialog";

export default function Sidebar({ mobile = false, onClose, collapsed = false, onToggleCollapse }) {
  const { user } = useAuth();
  const term = useBusinessTerminology();
  const t = useT();
  const { workspace } = useWorkspace();
  const [showLogout, setShowLogout] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const navRef = useRef(null);
  const { pathname } = useLocation();
  const showOutside = useShowOutsideWorkNav();
  const referralsOn = useReferralsEnabled();
  const updateDot = useUpdateDot();
  const adminDot = useAdminDot();
  const shown = (item) => (!item.onlyWithOutsideWork || showOutside) && (!item.onlyWithReferrals || referralsOn);

  // Keep the active page's link in view when the list is longer than the window, after
  // navigating or toggling collapse (the collapsed and expanded navs are separate elements,
  // so each starts scrolled to the top).
  useEffect(() => {
    // Scrolls only the nav list. scrollIntoView would also scroll the page shell around it.
    const nav = navRef.current;
    const el = nav?.querySelector('[aria-current="page"]');
    if (!nav || !el) return;
    const n = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < n.top) nav.scrollTop -= n.top - r.top;
    else if (r.bottom > n.bottom) nav.scrollTop += r.bottom - n.bottom;
  }, [pathname, collapsed]);

  const navLabel = (item) => t(item.path === "/events" ? term.workItemPlural : item.label);

  const itemClass = ({ isActive }) =>
    cn(
      "relative flex items-center rounded-lg text-sm transition-all",
      collapsed ? "justify-center px-0 py-2 mx-auto w-10" : "gap-3 px-3 py-2",
      isActive
        ? "bg-primary/10 text-primary font-semibold shadow-sm pastel:bg-primary pastel:text-primary-foreground"
        : "text-muted-foreground font-medium hover:bg-muted hover:text-foreground"
    );

  // Preload component code chunk as soon as user hovers or touches link
  const preloadRouteChunk = (path) => {
    switch (path) {
      case "/dashboard": import("@/pages/Dashboard"); break;
      case "/events": import("@/pages/Events"); break;
      case "/clients": import("@/pages/Clients"); break;
      case "/team": import("@/pages/Team"); break;
      case "/financial": import("@/pages/Financial"); break;
      case "/leads": import("@/pages/Leads"); break;
      case "/quotation": import("@/pages/Quotation"); break;
      case "/invoices": import("@/pages/Invoices"); break;
      case "/outside-work": import("@/pages/OutsideWork"); break;
      case "/my-profile": import("@/pages/MyProfile"); break;
      case "/preferences": import("@/pages/Preferences"); break;
      default: break;
    }
  };

  const renderItem = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        data-tour={`nav${item.path.replace(/\//g, "-")}`}
        className={itemClass}
        title={collapsed ? navLabel(item) : undefined}
        onMouseEnter={() => preloadRouteChunk(item.path)}
        onTouchStart={() => preloadRouteChunk(item.path)}
      >
        {({ isActive }) => (
          <>
            {isActive && !collapsed && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary pastel:hidden" />
            )}
            <span className="relative shrink-0">
              <Icon className="w-4 h-4 shrink-0" />
              {collapsed && item.path === "/app-updates" && updateDot && <span className={`absolute -top-1 -right-1 ${DOT_CLASS}`} aria-label="Update available" />}
            </span>
            {!collapsed && <span>{navLabel(item)}</span>}
            {!collapsed && item.path === "/app-updates" && updateDot && <span className={`ml-auto ${DOT_CLASS}`} aria-label="Update available" />}
          </>
        )}
      </NavLink>
    );
  };

  if (collapsed) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-card text-foreground border-r border-border w-16">
        <WorkspaceSwitcher mobile={mobile} collapsed onToggleCollapse={onToggleCollapse} />
        <div className="h-px bg-border" />
        <nav ref={navRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-2 py-3 space-y-1 flex flex-col items-center">
          {[renderItem(profileNav), ...navGroups.flatMap((group) => group.items.filter(shown).map((item) => renderItem(item)))]}
        </nav>
        <div className="shrink-0 max-h-[35vh] overflow-y-auto scrollbar-thin px-2 py-2 space-y-1 flex flex-col items-center">
          {user?.role === "admin" && (
            <NavLink to="/admin" className="relative w-10 h-10 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title={t("SaaS Admin")}>
              <Settings className="w-3.5 h-3.5" />
              {adminDot && <span className={`absolute top-2 right-2 ${DOT_CLASS}`} aria-label="New messages" />}
            </NavLink>
          )}
          {aboutLegalNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.path} to={item.path} className="w-10 h-10 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title={t(item.label)}>
                <Icon className="w-3.5 h-3.5" />
              </NavLink>
            );
          })}
        </div>
        <div className="h-px bg-border" />
        <div className="shrink-0 flex flex-col items-center gap-2 px-2 py-3">
          <Link to="/preferences" className="rounded-lg hover:bg-muted/50 transition-colors p-1 -m-1" title={t("Profile")}>
            <WorkspaceLogo size={36} />
          </Link>
          <Link to="/plan" className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title={t("Plans")}>
            <Crown className="w-3.5 h-3.5 text-warning" />
          </Link>
          <button
            onClick={() => setShowLogout(true)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors"
            aria-label={t("Log out")}
            title={t("Log out")}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <LogoutConfirmDialog open={showLogout} onOpenChange={setShowLogout} />
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-card text-foreground border-r border-border">
      <WorkspaceSwitcher mobile={mobile} onClose={onClose} onToggleCollapse={onToggleCollapse} />
      {mobile && (
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full border border-border bg-card flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          aria-label={t("Close")}
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="h-px bg-border" />

      <nav ref={navRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-3 py-3 space-y-3">
        <div className="space-y-1">{renderItem(profileNav)}</div>
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t(group.label)}
            </div>
            {group.items.filter(shown).map((item) => renderItem(item))}
          </div>
        ))}
      </nav>

      <div className="shrink-0 max-h-[40vh] overflow-y-auto scrollbar-thin px-3 pt-2 pb-2.5 space-y-1">
        {user?.role === "admin" && (
          <NavLink
            to="/admin"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            {t("SaaS Admin")}
            {adminDot && <span className={`ml-auto ${DOT_CLASS}`} aria-label="New messages" />}
          </NavLink>
        )}
        <div>
          <button
            type="button"
            onClick={() => setAboutOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-expanded={aboutOpen}
          >
            <span>{t("About & Legal")}</span>
            <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", !aboutOpen && "rotate-180")} />
          </button>
          <Collapse open={aboutOpen}>
            <div className="space-y-1 mt-1">
              {aboutLegalNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t(item.label)}
                  </NavLink>
                );
              })}
            </div>
          </Collapse>
        </div>
      </div>

      <div className="h-px bg-border" />

      <div className="shrink-0 px-3 pt-3.5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-3">
        <Link to="/preferences" className="flex items-center gap-3 rounded-lg hover:bg-muted/50 transition-colors -mx-1 px-1 py-1">
          <WorkspaceLogo size={36} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold truncate">{workspace?.name || t("Business")}</div>
            <div className="text-xs text-muted-foreground truncate">{user?.email || "—"}</div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild className="flex-1">
            <Link to="/plan">
              <Crown className="w-3.5 h-3.5 text-warning" /> {t("Plan")}
            </Link>
          </Button>
          <Button variant="reset" size="sm" onClick={() => setShowLogout(true)} className="flex-1">
            <LogOut className="w-3.5 h-3.5" />{t("Log out")}
          </Button>
        </div>
      </div>
      <LogoutConfirmDialog open={showLogout} onOpenChange={setShowLogout} />
    </div>
  );
}
