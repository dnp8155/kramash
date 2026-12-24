import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Toaster } from "@/components/ui/toaster"
import ConfirmHost from "@/components/common/ConfirmHost"
import ReasonHost from "@/components/common/ReasonHost"
import SavingIndicator from '@/components/common/SavingIndicator';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useOnlineStatus } from '@/hooks/usePWA';
import { loadOfflineQueue, flushOfflineQueue, unloadOfflineQueue } from '@/lib/offlineQueue';
import { restoreQueryCache, restoreStaleCopy, noteOnline, startQueryCacheSaving } from '@/lib/queryPersistence'
import { queryClientInstance } from '@/lib/query-client'
import { SESSION_RECOVERED_EVENT } from '@/lib/sessionKeeper'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { useToast } from "@/components/ui/use-toast";
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import { useToday, consumeSilentDayChange } from '@/hooks/useToday';
import ProtectedRoute from '@/components/ProtectedRoute';
import WorkspaceRoute from '@/components/auth/WorkspaceRoute';
import AppLoadingScreen from '@/components/common/AppLoadingScreen';
import LoadingState from '@/components/common/LoadingState';
import AdminRoute from '@/components/admin/AdminRoute';
import ClientRoute from '@/components/auth/ClientRoute';
import TeamMemberRoute from '@/components/auth/TeamMemberRoute';
import MorePageSkeleton from '@/components/more/MorePageSkeleton';
// Resilient lazy import wrapper that retries once on network / dev-server bundle changes
const lazyRetry = (importFn) =>
  lazy(async () => {
    try {
      return await importFn();
    } catch {
      return await importFn();
    }
  });

// The signed-in app shell (sidebar, assistant, What's New…) and the admin shell are their own chunks, so client/team
// portals and public links never download them. For app pages they start loading at once, in parallel with the auth check.
const PUBLIC_PREFIXES = ["/q/", "/portal/", "/track/", "/review/", "/job-sheet/", "/invoice/", "/client-login", "/client-portal", "/team-login", "/team-portal", "/p/", "/embed", "/inquiry",
  // The public website pages (no app shell needed there either).
  "/about", "/faq", "/changelog", "/pricing", "/contact", "/terms", "/privacy", "/refund-policy"];
const loadAppLayout = () => import('@/components/layout/AppLayout');
const loadAdminLayout = () => import('@/components/admin/AdminLayout');
const AppLayout = lazyRetry(loadAppLayout);
const AdminLayout = lazyRetry(loadAdminLayout);
if (typeof window !== "undefined") {
  const p = window.location.pathname;
  if (p.startsWith("/admin")) loadAdminLayout().catch(() => {});
  else if (!PUBLIC_PREFIXES.some((x) => p.startsWith(x))) {
    // "/" is the landing page for visitors, but the installed app (start_url "/") and signed-in users go straight
    // on to the app from there, so preload it when a sign-in is stored or the app runs installed.
    let signedIn = false;
    try { signedIn = Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)); } catch { /* storage blocked */ }
    const installed = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (p !== "/" || signedIn || installed) loadAppLayout().catch(() => {});
  }
}

const Dashboard = lazyRetry(() => import('@/pages/Dashboard'));
const Events = lazyRetry(() => import('@/pages/Events'));
const Clients = lazyRetry(() => import('@/pages/Clients'));
const Team = lazyRetry(() => import('@/pages/Team'));
const Financial = lazyRetry(() => import('@/pages/Financial'));
const Leads = lazyRetry(() => import('@/pages/Leads'));
const Quotation = lazyRetry(() => import('@/pages/Quotation'));
const Invoices = lazyRetry(() => import('@/pages/Invoices'));

// Route-level pages that remain lazy-loaded for less frequent screens
const Login = lazyRetry(() => import('@/pages/Login'));
const Register = lazyRetry(() => import('@/pages/Register'));
const ForgotPassword = lazyRetry(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazyRetry(() => import('@/pages/ResetPassword'));
const OAuthConsent = lazyRetry(() => import('@/pages/OAuthConsent'));
const PhoneLogin = lazyRetry(() => import('@/pages/PhoneLogin'));
const Onboarding = lazyRetry(() => import('@/pages/Onboarding'));
const Landing = lazyRetry(() => import('@/pages/Landing'));
const InstallRedirect = lazyRetry(() => import('@/pages/InstallRedirect'));

const EventDetails = lazyRetry(() => import('@/pages/EventDetails'));
const EventEditor = lazyRetry(() => import('@/pages/EventEditor'));
const ClientDetails = lazyRetry(() => import('@/pages/ClientDetails'));
const TeamMemberDetails = lazyRetry(() => import('@/pages/TeamMemberDetails'));
const RateEstimator = lazyRetry(() => import('@/pages/RateEstimator'));
const QuotationEditor = lazyRetry(() => import('@/pages/QuotationEditor'));
const InvoiceEditor = lazyRetry(() => import('@/pages/InvoiceEditor'));
const SignPdf = lazyRetry(() => import('@/pages/SignPdf'));
const StoragePage = lazyRetry(() => import('@/pages/Storage'));
const MyProfile = lazyRetry(() => import('@/pages/MyProfile'));
const Preferences = lazyRetry(() => import('@/pages/Preferences'));
const AppUpdates = lazyRetry(() => import('@/pages/AppUpdates'));
const YourPlan = lazyRetry(() => import('@/pages/YourPlan'));
const ReferEarn = lazyRetry(() => import('@/pages/ReferEarn'));
const Help = lazyRetry(() => import('@/pages/Help'));
const More = lazyRetry(() => import('@/pages/More'));
const DataTools = lazyRetry(() => import('@/pages/DataTools'));
const DataFiles = lazyRetry(() => import('@/pages/DataFiles'));
const OutsideWork = lazyRetry(() => import('@/pages/OutsideWork'));
const TermsOfService = lazyRetry(() => import('@/pages/TermsOfService'));
const RefundPolicy = lazyRetry(() => import('@/pages/RefundPolicy'));
const PrivacyPolicy = lazyRetry(() => import('@/pages/PrivacyPolicy'));
const FAQ = lazyRetry(() => import('@/pages/FAQ'));
const Changelog = lazyRetry(() => import('@/pages/Changelog'));
const About = lazyRetry(() => import('@/pages/About'));
const PricingPage = lazyRetry(() => import('@/pages/PricingPage'));
const Contact = lazyRetry(() => import('@/pages/Contact'));
const AdminDashboard = lazyRetry(() => import('@/pages/admin/AdminDashboard'));
const AdminWorkspaces = lazyRetry(() => import('@/pages/admin/AdminWorkspaces'));
const AdminWorkspaceDetails = lazyRetry(() => import('@/pages/admin/AdminWorkspaceDetails'));
const AdminPlans = lazyRetry(() => import('@/pages/admin/AdminPlans'));
const AdminTickets = lazyRetry(() => import('@/pages/admin/AdminTickets'));
const ClientQuotationView = lazyRetry(() => import('@/pages/ClientQuotationView'));
const ClientProjectPortal = lazyRetry(() => import('@/pages/ClientProjectPortal'));
const EventTracking = lazyRetry(() => import('@/pages/EventTracking'));
const JobSheet = lazyRetry(() => import('@/pages/JobSheet'));
const PublicJobSheet = lazyRetry(() => import('@/pages/PublicJobSheet'));
const PublicInvoice = lazyRetry(() => import('@/pages/PublicInvoice'));
const ClientPasswordLogin = lazyRetry(() => import('@/pages/ClientPasswordLogin'));
const ClientPortal = lazyRetry(() => import('@/pages/ClientPortal'));
const PublicProfile = lazyRetry(() => import('@/pages/PublicProfile'));
const EmbedInquiry = lazyRetry(() => import('@/pages/EmbedInquiry'));
const InquiryPage = lazyRetry(() => import('@/pages/InquiryPage'));
const ClientReviewPage = lazyRetry(() => import('@/pages/ClientReviewPage'));
const TeamMemberPasswordLogin = lazyRetry(() => import('@/pages/TeamMemberPasswordLogin'));
const TeamMemberPortal = lazyRetry(() => import('@/pages/TeamMemberPortal'));
const Unauthorized = lazyRetry(() => import('@/pages/Unauthorized'));

// Lightweight fallback for in-app route transitions (navigating to a page whose
// lazy chunk hasn't loaded yet) — the full branded AppLoadingScreen is reserved
// for actual first-load moments (auth check, workspace fetch) so it doesn't
// flash on every ordinary navigation.
const RouteLoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <LoadingState label="Loading" />
  </div>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  // Midnight in the workspace's timezone: re-render every page (Today / In Progress sections, reminders, dots,
  // portal labels…) and quietly refetch what's on screen, so nothing needs a reload. Forms and scroll stay as they are.
  const today = useToday();
  const firstDay = useRef(today);
  useEffect(() => {
    if (firstDay.current === today) return;
    firstDay.current = today;
    if (consumeSilentDayChange()) return; // start-up timezone sync, not a real midnight
    queryClientInstance.invalidateQueries();
  }, [today]);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return <AppLoadingScreen />;
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    // For 'auth_required' — don't auto-redirect; let public routes (landing, login, etc.)
    // render normally. ProtectedRoute/WorkspaceRoute will redirect to /login when needed.
  }

  // Render the main app
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
    <Routes>
      {/* Public auth routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/oauth-consent" element={<OAuthConsent />} />
      <Route path="/phone-login" element={<PhoneLogin />} />

      {/* Public landing page */}
      <Route path="/" element={<Landing />} />
      <Route path="/install" element={<InstallRedirect />} />

      {/* Public client-facing quotation view + online signing (URL 2) */}
      <Route path="/q/:token" element={<ClientQuotationView />} />

      {/* Public client-facing project portal (URL 1) */}
      <Route path="/portal/:token" element={<ClientProjectPortal />} />

      {/* Public client-facing event tracking page */}
      <Route path="/track/:token" element={<EventTracking />} />

      {/* Public: a client's own review link (for clients without the Client Portal) */}
      <Route path="/review/:token" element={<ClientReviewPage />} />

      {/* Public crew-facing job sheet */}
      <Route path="/job-sheet/:token" element={<PublicJobSheet />} />

      {/* Public client-facing invoice */}
      <Route path="/invoice/:token" element={<PublicInvoice />} />

      {/* Client Portal — password-only login + authenticated dashboard for client-role users */}
      <Route path="/client-login" element={<ClientPasswordLogin />} />
      <Route path="/client-login/:token" element={<ClientPasswordLogin />} />
      <Route element={<ClientRoute />}>
        <Route path="/client-portal" element={<ClientPortal />} />
      </Route>

      {/* Team Member Portal — password-only login + authenticated dashboard for team_member-role users */}
      <Route path="/team-login/:token" element={<TeamMemberPasswordLogin />} />
      <Route element={<TeamMemberRoute />}>
        <Route path="/team-portal" element={<TeamMemberPortal />} />
      </Route>

      {/* Public business profile page */}
      <Route path="/p/:slug" element={<PublicProfile />} />
      {/* The inquiry form on its own page, a link anyone can send or post */}
      <Route path="/p/:slug/inquiry" element={<InquiryPage />} />
      {/* The inquiry form alone, for a business to embed on its own website */}
      <Route path="/embed/inquiry/:slug" element={<EmbedInquiry />} />

      {/* Public legal pages */}
      <Route path="/terms" element={<TermsOfService />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/refund-policy" element={<RefundPolicy />} />
      <Route path="/faq" element={<FAQ />} />
      <Route path="/changelog" element={<Changelog />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Authenticated but no workspace yet → onboarding */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/onboarding" element={<Onboarding />} />
      </Route>

      {/* Authenticated + workspace → application */}
      <Route element={<WorkspaceRoute unauthenticatedElement={<Navigate to="/login" replace />} noWorkspaceElement={<Navigate to="/onboarding" replace />} />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/new" element={<EventEditor />} />
          <Route path="/events/:id" element={<EventDetails />} />
          <Route path="/events/:id/job-sheet" element={<JobSheet />} />
          {/* The old stand-alone Calendar page was removed (not in the menu); /calendar opens Team → Availability Calendar. */}
          <Route path="/calendar" element={<Navigate to="/team?tab=calendar" replace />} />
          <Route path="/outside-work" element={<OutsideWork />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetails />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/team" element={<Team />} />
          <Route path="/team/:id" element={<TeamMemberDetails />} />
          <Route path="/financial" element={<Financial />} />
          <Route path="/rate-estimator" element={<RateEstimator />} />
          <Route path="/quotation" element={<Quotation />} />
          <Route path="/quotation/new" element={<QuotationEditor />} />
          <Route path="/quotation/:id" element={<QuotationEditor />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/new" element={<InvoiceEditor />} />
          <Route path="/invoices/:id" element={<InvoiceEditor />} />
          <Route path="/sign-pdf" element={<SignPdf />} />
          <Route path="/storage" element={<StoragePage />} />
          <Route path="/my-profile" element={<MyProfile />} />
          <Route path="/preferences" element={<Preferences />} />
          <Route path="/app-updates" element={<AppUpdates />} />
          <Route path="/plan" element={<YourPlan />} />
          <Route path="/refer" element={<ReferEarn />} />
          <Route path="/help" element={<Help />} />
          {/* More gets its own skeleton (same layout as the page) instead of the plain spinner while it loads. */}
          <Route path="/more" element={<Suspense fallback={<MorePageSkeleton />}><More /></Suspense>} />
          <Route path="/data-files" element={<DataFiles />} />
        </Route>
      </Route>

      {/* SaaS Admin — platform-level, separate from workspace app */}
      <Route element={<AdminRoute />}>
        {/* The raw database backup/restore tool: it can write any table, so it is for platform admins only. */}
        <Route path="/data-tools" element={<DataTools />} />
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/workspaces" element={<AdminWorkspaces />} />
          <Route path="/admin/workspaces/:id" element={<AdminWorkspaceDetails />} />
          <Route path="/admin/plans" element={<AdminPlans />} />
          <Route path="/admin/tickets" element={<AdminTickets />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </Suspense>
  );
};


// When the session was refreshed after the tab/device was away, anything loaded with the dead token may be
// empty — reload every active query so pages show the real data.
function SessionRecoveryRefetch() {
  useEffect(() => {
    const refetch = () => queryClientInstance.invalidateQueries();
    window.addEventListener(SESSION_RECOVERED_EVENT, refetch);
    return () => window.removeEventListener(SESSION_RECOVERED_EVENT, refetch);
  }, []);
  return null;
}

// Before the app draws a signed-in screen, load the copy of last visit's lists saved on this device (quick, and
// never blocks for long), then keep saving as data changes. See lib/queryPersistence.js.
function QueryCacheGate({ children }) {
  const { user, authChecked } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id || null;
  const [restoredFor, setRestoredFor] = useState(null);
  const lastUser = useRef(null);

  useEffect(() => {
    if (!authChecked || !userId) return undefined;
    let alive = true;
    let stopSaving = () => {};
    if (lastUser.current && lastUser.current !== userId) queryClient.clear(); // another person signed in
    lastUser.current = userId;
    restoreQueryCache(queryClient, userId).then(() => {
      if (!alive) return;
      stopSaving = startQueryCacheSaving(queryClient, userId);
      setRestoredFor(userId);
    });
    return () => { alive = false; stopSaving(); };
  }, [authChecked, userId, queryClient]);

  // No internet and the saved copy is from before an update (or over a day old): show it anyway, instead of
  // pages saying there is nothing to show. The offline banner tells the person what they are looking at.
  const online = useOnlineStatus();
  useEffect(() => {
    noteOnline(online);
    if (!online && restoredFor === userId && userId) restoreStaleCopy(queryClient);
  }, [online, restoredFor, userId, queryClient]);

  // Things saved without internet (a lead, a lead note, an expense) are loaded for this person and sent as soon as there
  // is a connection: at start-up, and each time the connection comes back. See offlineQueue.js.
  useEffect(() => {
    if (!userId) { unloadOfflineQueue(); return; }
    if (restoredFor !== userId) return;
    let alive = true;
    loadOfflineQueue(userId).then(() => { if (alive && online) flushOfflineQueue(queryClient); });
    return () => { alive = false; };
  }, [userId, restoredFor, online, queryClient]);

  if (authChecked && userId && restoredFor !== userId) return <AppLoadingScreen />;
  return children;
}

function App() {
  const { toast } = useToast();

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <SessionRecoveryRefetch />
        <Router>
          <ScrollToTop />
          <QueryCacheGate>
            <AuthenticatedApp />
          </QueryCacheGate>
        </Router>
        <Toaster />
        <ConfirmHost />
        <ReasonHost />
        <SavingIndicator />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App