import { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motionVariants";
import { useSearchParams, useLocation, useNavigate } from "react-router-dom";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import TeamRoleForm from "@/components/team/TeamRoleForm";
import ServiceForm from "@/components/services/ServiceForm";
import { useToast } from "@/components/ui/use-toast";
import { loadRoles } from "@/lib/teamService";
import { loadAllServices } from "@/lib/quotationService";
import { Briefcase, Tags, Palette, Shield, CreditCard, LogOut, FileText, UserCircle, ArrowLeftRight, Trash2, Bell, ALargeSmall, Plug } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { usePlan } from "@/hooks/usePlan";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePageSearchQuery } from "@/lib/pageSearch";
import { fuzzyRank, normalize } from "@/lib/fuzzySearch";
import PreferencesSections from "@/components/preferences/PreferencesSections";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import TabTransition from "@/components/common/TabTransition";

const NAV_GROUPS = [
  {
    key: "general",
    label: "General",
    items: [
      { key: "profile", label: "Profile & Workspace", icon: UserCircle },
      { key: "appearance", label: "Appearance", icon: Palette },
    ],
  },
  {
    key: "business",
    label: "Business",
    items: [
      { key: "business-setup", label: "Business Setup", icon: Briefcase },
      { key: "types-display", label: "Types & Display", icon: Tags },
      { key: "connections", label: "Connections", icon: Plug },
    ],
  },
  {
    key: "quotation",
    label: "Quotation",
    items: [
      { key: "quotation", label: "Quotation", icon: FileText },
    ],
  },
  {
    key: "app",
    label: "App",
    items: [
      { key: "accessibility", label: "Accessibility", icon: ALargeSmall },
      { key: "data-export", label: "Import & Export", icon: ArrowLeftRight },
    ],
  },
  {
    key: "account",
    label: "Account",
    items: [
      { key: "security", label: "Security", icon: Shield },
      { key: "notifications", label: "Notifications", icon: Bell },
      { key: "billing", label: "Billing & Plan", icon: CreditCard },
      { key: "data-deletion", label: "Data Deletion", icon: Trash2 },
      { key: "session", label: "Session", icon: LogOut },
    ],
  },
];

// Extra words each section answers to when searching preferences on mobile (besides its title), so
// "theme", "password" or "invoice logo" find the right section.
const PREF_KEYWORDS = {
  profile: "profile workspace business name logo address city phone email gstin gst currency number format owner",
  appearance: "appearance theme dark light pastel color colour palette accent menu labels navigation display look",
  "business-setup": "business setup team roles services rates prices provider category",
  "types-display": "types display team member types event work types language show team services notes description cards invoice logo status dots colors",
  quotation: "quotation terms conditions payment method instructions bank details social links footer packages milestones template pdf logo watermark defaults",
  connections: "connections connect gmail email whatsapp google send messages clients channel templates template reminder subject",
  accessibility: "accessibility text size font larger smaller bigger zoom logo tap home dashboard events shortcut tour guide show me around help tips",
  "data-export": "import export data json csv excel download upload backup restore move migrate file events clients team payments range financial year",
  security: "security password passkey biometric lock app lock pin sign in login",
  notifications: "notifications reminders push alerts email whatsapp sound",
  billing: "billing plan subscription pro free upgrade payment invoice",
  "data-deletion": "data deletion delete remove erase account workspace wipe",
  session: "session log out logout sign out device",
};


const GROUP_OF_ITEM = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.key, g.key])));
const DESKTOP_QUERY = "(min-width: 1024px)";

// Nearest ancestor that actually scrolls (the app shell's <main>, not this page's own).
function scrollParent(el) {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if (oy === "auto" || oy === "scroll") return n;
  }
  return document.scrollingElement;
}

export default function Preferences() {
  const location = useLocation();
  const { workspaceId, workspace, setWorkspace } = useWorkspace();
  const { toast } = useToast();
  const { selectFY } = useFinancialYear();
  const { plan, usage, canCreate } = usePlan();
  const isPro = plan?.planCode === "PRO";
  usePageTitle("Preferences");
  // The event-dots and working-offline guides used to be sections here. They are accordion guides in Help & Support now,
  // so old links (?group=guide, ?section=event-status, ?section=offline-guide) go straight to the right accordion.
  const redirectNavigate = useNavigate();
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const s = p.get("section");
    const target = s === "offline-guide" ? "offline-mode" : (s === "event-status" || p.get("group") === "guide") ? "event-status" : null;
    if (target) redirectNavigate(`/help?guide=${target}`, { replace: true });
  }, [redirectNavigate]);
  const [showPlanLimit, setShowPlanLimit] = useState(false);
  const [searchParams] = useSearchParams();
  const [activeGroup, setActiveGroup] = useState(() => {
    // A link to one section (?section=...) opens that section's group straight away.
    const s = searchParams.get("section");
    if (GROUP_OF_ITEM[s]) return GROUP_OF_ITEM[s];
    const g = searchParams.get("group");
    return NAV_GROUPS.some((x) => x.key === g) ? g : "general";
  });
  const [toggles, setToggles] = useState(() => {
    try {
      const raw = workspace?.display_preferences;
      const prefs = !raw ? null : typeof raw === "object" ? raw : JSON.parse(raw);
      return {
        showProgressIndicators: true,
        showMemberTypeColors: true,
        showStatusDots: true,
        showTeam: true,
        showServices: true,
        showAddressOnCards: false,
        showServicesOnCards: false,
        showLogo: false,
        ...(prefs || {}),
      };
    } catch {
      return { showProgressIndicators: true, showMemberTypeColors: true, showStatusDots: true, showTeam: true, showServices: true, showAddressOnCards: false, showServicesOnCards: false, showLogo: false };
    }
  });
  // Team Roles (real backend)
  const [roles, setRoles] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [editingRole, setEditingRole] = useState(null);

  // Services (real backend)
  const [serviceList, setServiceList] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const loadRolesList = useCallback(async () => {
    if (!workspaceId) return;
    setLoadingRoles(true);
    try {
      setRoles(await loadRoles(workspaceId));
    } catch {
      // Keep previous list on re-fetch error — don't wipe to empty
    } finally {
      setLoadingRoles(false);
    }
  }, [workspaceId]);

  useEffect(() => { loadRolesList(); }, [loadRolesList]);

  const loadServicesList = useCallback(async () => {
    if (!workspaceId) return;
    setLoadingServices(true);
    try {
      setServiceList(await loadAllServices(workspaceId));
    } catch {
      // Keep previous list on re-fetch error — don't wipe to empty
    } finally {
      setLoadingServices(false);
    }
  }, [workspaceId]);

  useEffect(() => { loadServicesList(); }, [loadServicesList]);

  // Optimistic update on save — immediately show the saved record, then re-fetch for consistency
  const onRoleSaved = (saved, opts) => {
    if (saved) {
      setRoles((prev) => {
        const idx = prev.findIndex((r) => r.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
    }
    if (opts?.optimistic) return; // the write is still on its way; refetching now would bring back the old rate
    loadRolesList();
  };

  const onServiceSaved = (saved, opts) => {
    if (saved) {
      setServiceList((prev) => {
        const idx = prev.findIndex((s) => s.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
    }
    // The optimistic call fires before the write finishes — refetching now would return stale data.
    if (!opts?.optimistic) loadServicesList();
  };

  // Background save failed: undo the optimistic change, then resync with the server.
  const onServiceSaveFailed = ({ id, previous }) => {
    setServiceList((prev) => (previous ? prev.map((s) => (s.id === id ? previous : s)) : prev.filter((s) => s.id !== id)));
    loadServicesList();
  };

  const openAddService = () => {
    const check = canCreate("max_services");
    if (!check.allowed) {
      setShowPlanLimit(true);
      return;
    }
    setEditingService(null);
    setShowServiceForm(true);
  };
  const openEditService = (s) => { setEditingService(s); setShowServiceForm(true); };
  const toggleServiceStatus = async (s) => {
    const newStatus = s.status === "active" ? "inactive" : "active";
    setServiceList((prev) => prev.map((x) => x.id === s.id ? { ...x, status: newStatus } : x));
    try {
      await base44.entities.Service.update(s.id, { status: newStatus });
      loadServicesList();
    } catch (e) {
      setServiceList((prev) => prev.map((x) => x.id === s.id ? { ...x, status: s.status } : x));
      toast({ title: "Failed to update service", description: e?.message, variant: "destructive" });
    }
  };
  const openAddRole = () => { setEditingRole(null); setShowRoleForm(true); };
  const openEditRole = (r) => { setEditingRole(r); setShowRoleForm(true); };
  const toggleRoleStatus = async (r) => {
    const newStatus = r.status === "active" ? "inactive" : "active";
    setRoles((prev) => prev.map((x) => x.id === r.id ? { ...x, status: newStatus } : x));
    try {
      await base44.entities.TeamRole.update(r.id, { status: newStatus });
      loadRolesList();
    } catch (e) {
      setRoles((prev) => prev.map((x) => x.id === r.id ? { ...x, status: r.status } : x));
      toast({ title: "Failed to update role", description: e?.message, variant: "destructive" });
    }
  };


  const setT = (key) => async (v) => {
    const next = { ...toggles, [key]: v };
    const before = toggles;
    setToggles(next);
    // useDisplayPreferences() reads the shared workspace everywhere, so it changes at once too.
    const prevPrefs = workspace.display_preferences;
    setWorkspace((w) => ({ ...w, display_preferences: JSON.stringify(next) }));
    try {
      await base44.entities.Workspace.update(workspace.id, { display_preferences: JSON.stringify(next) });
    } catch (e) {
      setToggles(before);
      setWorkspace((w) => ({ ...w, display_preferences: prevPrefs }));
      toast({ title: "Failed to save preference", description: e?.message, variant: "destructive" });
    }
  };

  // Desktop sidebar: the page shows one group's sections; clicking an item scrolls to it (switching group
  // first if it lives in another one) and highlights just that item. Mobile uses the group tabs above.
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const [activeItem, setActiveItem] = useState(() => {
    const s = searchParams.get("section");
    if (GROUP_OF_ITEM[s]) return s;
    const g = searchParams.get("group");
    return (NAV_GROUPS.find((x) => x.key === g) || NAV_GROUPS[0]).items[0].key;
  });
  const contentRef = useRef(null);
  const sidebarRef = useRef(null);
  const spyLockUntil = useRef(0);

  // The sidebar scrolls on its own when the window is short: keep the highlighted item inside it.
  // Adjust its scrollTop directly — scrollIntoView could also scroll the page behind it.
  useEffect(() => {
    const box = sidebarRef.current;
    const el = box?.querySelector(`[data-nav-item="${activeItem}"]`);
    if (!box || !el) return;
    // Measure on screen (the box is a sticky, scrolling container) so the active item is never left cut off.
    const boxR = box.getBoundingClientRect();
    const elR = el.getBoundingClientRect();
    const pad = 12;
    let next = box.scrollTop;
    if (elR.top < boxR.top + pad) next += elR.top - boxR.top - pad;
    else if (elR.bottom > boxR.bottom - pad) next += elR.bottom - boxR.bottom + pad;
    if (next !== box.scrollTop) box.scrollTo({ top: Math.max(0, next), behavior: "smooth" });
  }, [activeItem, isDesktop]);

  const [pendingScroll, setPendingScroll] = useState(null);

  const scrollToItem = (key) => {
    const el = contentRef.current?.querySelector(`[data-pref-section="${key}"]`);
    if (!el) return;
    spyLockUntil.current = Date.now() + 900; // don't let scroll-spy fight the smooth scroll
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToItem = (key) => {
    setActiveItem(key);
    if (GROUP_OF_ITEM[key] !== activeGroup) {
      setActiveGroup(GROUP_OF_ITEM[key]);
      setPendingScroll(key); // scroll once the new group's sections are on the page
    } else {
      scrollToItem(key);
    }
  };

  useEffect(() => {
    if (!pendingScroll) return undefined;
    const t = setTimeout(() => { scrollToItem(pendingScroll); setPendingScroll(null); }, 120);
    return () => clearTimeout(t);
  }, [pendingScroll]);

  // A link such as /preferences?section=profile jumps to that section, also when it is tapped from inside this page
  // (location.key changes on every tap, so the same link works again after scrolling away).
  const sectionParam = searchParams.get("section");
  useEffect(() => {
    if (!sectionParam || !GROUP_OF_ITEM[sectionParam]) return;
    goToItem(sectionParam);
  }, [sectionParam, location.key]);

  // Mobile group tabs: keep the sidebar highlight on that group's first section.
  // Start the new group at the top (it used to open at the old scroll spot, and a shorter group clamped the scroll and
  // jumped). Instant, and lastY reset first, so the hide-on-scroll menu doesn't read this as the person scrolling.
  const onGroupTab = (g) => {
    const main = document.querySelector("main");
    if (main && main.scrollTop > 0) { lastY.current = 0; main.scrollTo({ top: 0, behavior: "instant" }); }
    setMenuHidden(false);
    setActiveGroup(g);
    setActiveItem(NAV_GROUPS.find((x) => x.key === g).items[0].key);
  };

  // Scroll-spy: highlight the section currently at the top of the viewport.
  useEffect(() => {
    if (!isDesktop || !contentRef.current) return undefined;
    const scroller = scrollParent(contentRef.current);
    const target = scroller === document.scrollingElement ? window : scroller;
    const onScroll = () => {
      if (Date.now() < spyLockUntil.current) return;
      const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
      let current = null;
      for (const el of contentRef.current.querySelectorAll("[data-pref-section]")) {
        if (el.getBoundingClientRect().top - top <= 120) current = el.dataset.prefSection;
        else break;
      }
      if (current) setActiveItem(current);
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [isDesktop, activeGroup]);

  const activeGroupConfig = NAV_GROUPS.find((g) => g.key === activeGroup) || NAV_GROUPS[0];

  // Mobile: the header search box (see GlobalSearch) filters the sections across all groups. It is
  // only ever filled on phones, so on desktop `searching` stays false.
  const searchText = usePageSearchQuery();
  const searching = searchText.trim().length > 0;
  const nq = normalize(searchText);
  const searchResults = searching
    ? NAV_GROUPS.flatMap((g) => g.items).filter((item) =>
        fuzzyRank([item.label], searchText, (x) => x).length > 0 || normalize(`${item.label} ${PREF_KEYWORDS[item.key] || ""}`).includes(nq))
    : [];
  const visibleItems = searching ? searchResults : activeGroupConfig.items;

  const sectionProps = {
    workspace,
    workspaceId,
    toggles,
    setT,
    isPro,
    roles,
    loadingRoles,
    serviceList,
    loadingServices,
    selectFY,
    onOpenAddRole: openAddRole,
    onOpenEditRole: openEditRole,
    onToggleRoleStatus: toggleRoleStatus,
    onOpenAddService: openAddService,
    onOpenEditService: openEditService,
    onToggleServiceStatus: toggleServiceStatus,
  };

  // Mobile: the section menu hangs from the top bar (rendered into TopHeader's slot), so it is attached to it and cannot
  // bounce away. It slides up behind the top bar on scroll down and comes back on scroll up. The page reserves its height
  // (the spacer below), so nothing moves when it hides.
  const [menuSlot, setMenuSlot] = useState(() => (typeof document !== "undefined" ? document.getElementById("top-header-extra") : null));
  useEffect(() => { setMenuSlot(document.getElementById("top-header-extra")); }, []);
  const [menuHidden, setMenuHidden] = useState(false);
  const reduceMotion = useReducedMotion();
  const [menuHeight, setMenuHeight] = useState(0);
  const menuRef = useRef(null);
  const showMenu = !isDesktop && !searching && !!menuSlot;
  useLayoutEffect(() => {
    if (!showMenu) { setMenuHeight(0); return undefined; }
    const el = menuRef.current;
    if (!el) return undefined;
    const measure = () => setMenuHeight(el.offsetHeight);
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [showMenu]);
  // While the menu is showing the top bar drops its bottom line, so the two read as one bar.
  useEffect(() => {
    document.documentElement.classList.toggle("prefs-menu-docked", showMenu && !menuHidden);
    return () => document.documentElement.classList.remove("prefs-menu-docked");
  }, [showMenu, menuHidden]);
  const lastY = useRef(0);
  useEffect(() => {
    const scroller = document.querySelector("main");
    if (!scroller) return undefined;
    const onScroll = () => {
      const y = scroller.scrollTop;
      const delta = y - lastY.current;
      if (y < 40 || delta < -8) setMenuHidden(false);
      else if (delta > 8) setMenuHidden(true);
      lastY.current = y;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="p-4 sm:p-6 flex flex-col lg:flex-row gap-6">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0">
        <div ref={sidebarRef} className="sticky top-6 space-y-1 max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain scrollbar-thin pr-1">
          {NAV_GROUPS.map((group) => (
            <div key={group.key} className="space-y-1">
              <div className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeItem === item.key;
                return (
                  <button
                    key={item.key}
                    data-nav-item={item.key}
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => goToItem(item.key)}
                    className={cn(
                      "relative w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-left transition-colors",
                      isActive ? "text-primary-foreground" : "text-foreground hover:bg-muted"
                    )}
                  >
                    {isActive && (
                      <div className="absolute inset-0 bg-primary rounded-lg" />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10" />
                    <span className="truncate relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile: section menu, shown in the top bar */}
      {showMenu && (
        <>
          {/* Keeps the menu's space in the page, so content starts below it and nothing shifts when it slides away. */}
          <div aria-hidden="true" className="lg:hidden -mt-4 sm:-mt-6 shrink-0" style={{ height: menuHeight }} />
          {createPortal(
            // The clip box stops the menu sliding over the top bar; its bottom padding leaves room for the menu's shadow.
            <div className="absolute inset-x-0 top-[calc(100%-1px)] overflow-hidden pb-2 pointer-events-none">
              <motion.div
                ref={menuRef}
                // Slid away, the menu drops its shadow: it used to peek out under the top bar, which has its own shadow
                // back by then, so two shadows showed.
                className={cn(
                  "pointer-events-auto px-3 sm:px-6 pt-2 pb-2 border-b border-border bg-background bg-[linear-gradient(hsl(var(--card)/0.8),hsl(var(--card)/0.8))] transition-shadow duration-300",
                  menuHidden ? "shadow-none" : "shadow-sm"
                )}
                initial={false}
                animate={{ y: menuHidden ? "-100%" : "0%" }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: "easeOut" }}
              >
                <SegmentedTabs items={NAV_GROUPS.map((g) => ({ value: g.key, label: g.label }))} value={activeGroup} onChange={onGroupTab} layoutId="prefs-mobile-indicator" scroll />
              </motion.div>
            </div>,
            menuSlot
          )}
        </>
      )}

      {/* Main content */}
      <main ref={contentRef} className="flex-1 min-w-0 space-y-8">
        <div>
          <h1 className="text-xl font-bold text-foreground">Preferences</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your workspace, business, and app settings — each section saves independently.</p>
        </div>
        <TabTransition tabKey={searching ? "search" : activeGroup} className="space-y-10">
          {searching && visibleItems.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">No preferences match “{searchText.trim()}”.</p>
          )}
          {visibleItems.map((item) => (
            <div key={item.key} data-pref-section={item.key} className="scroll-mt-6">
              <PreferencesSections sectionKey={item.key} {...sectionProps} />
            </div>
          ))}
          {/* Desktop: lets the last sections of a group scroll up to the top like the others. */}
          {!searching && activeGroupConfig.items.length > 1 && <div aria-hidden className="hidden lg:block h-[50vh]" />}
        </TabTransition>
      </main>

      <TeamRoleForm
        open={showRoleForm}
        onClose={() => setShowRoleForm(false)}
        onSaved={onRoleSaved}
        onRemoved={() => loadRolesList()}
        onOptimisticRemove={(action, patch) => {
          const target = editingRole;
          if (!target) return undefined;
          setRoles((prev) => (action === "deleted" ? prev.filter((x) => x.id !== target.id) : prev.map((x) => (x.id === target.id ? { ...x, ...patch } : x))));
          // Undo only this one record, so other changes made meanwhile are kept.
          return () => setRoles((prev) => (prev.some((x) => x.id === target.id) ? prev.map((x) => (x.id === target.id ? target : x)) : [...prev, target]));
        }}
        role={editingRole}
        workspaceId={workspaceId}
      />

      <ServiceForm
        open={showServiceForm}
        onClose={() => setShowServiceForm(false)}
        onSaved={onServiceSaved}
        onSaveFailed={onServiceSaveFailed}
        onRemoved={() => loadServicesList()}
        onOptimisticRemove={(action, patch) => {
          const target = editingService;
          if (!target) return undefined;
          setServiceList((prev) => (action === "deleted" ? prev.filter((x) => x.id !== target.id) : prev.map((x) => (x.id === target.id ? { ...x, ...patch } : x))));
          // Undo only this one record, so other changes made meanwhile are kept.
          return () => setServiceList((prev) => (prev.some((x) => x.id === target.id) ? prev.map((x) => (x.id === target.id ? target : x)) : [...prev, target]));
        }}
        service={editingService}
        workspaceId={workspaceId}
        gstEnabled={!!workspace?.gst_enabled}
        allowAddMore={false}
      />

      <PlanLimitDialog
        open={showPlanLimit}
        onClose={() => setShowPlanLimit(false)}
        resource="services"
        currentUsage={usage?.services || 0}
        limit={plan?.limits?.max_services || 0}
      />
    </div>
  );
}