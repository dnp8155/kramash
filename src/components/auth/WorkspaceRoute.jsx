import { useEffect, useState } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { WorkspaceProvider, useWorkspace } from "@/lib/WorkspaceContext";
import UserNotRegisteredError from "@/components/UserNotRegisteredError";
import AppLoadingScreen from "@/components/common/AppLoadingScreen";

function WorkspaceGate({ noWorkspaceElement }) {
  const { workspace, loading, error, refresh } = useWorkspace();
  if (loading) {
    return <AppLoadingScreen />;
  }
  if (error) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 px-4">
        <div className="text-center">
          <p className="text-sm font-medium text-foreground">Couldn't load your workspace</p>
          <p className="text-xs text-muted-foreground mt-1">Check your connection and try again.</p>
        </div>
        <button
          onClick={refresh}
          className="h-9 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary-hover transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }
  if (!workspace) return <NoWorkspace element={noWorkspaceElement} />;
  return <Outlet />;
}

// No workspace: usually a new account (onboarding next). But if the account itself was deleted (an admin deleting
// it on request), the phone may still hold a sign-in for a while; onboarding would then fail. So ask the server
// first: an account that no longer exists is signed out and sent to the login / sign-up page.
function NoWorkspace({ element }) {
  const [state, setState] = useState("checking");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        const status = error?.status;
        // Only "this user doesn't exist" means deleted. A revoked or expired sign-in (e.g. signed out
        // everywhere) is also refused, but that account is fine: just sign in again.
        const deleted = !data?.user && !!error && (error.code === "user_not_found" || status === 404 || /user.*(not found|does not exist)/i.test(error.message || ""));
        const signedOut = !deleted && !data?.user && !!error && (status === 401 || status === 403);
        if (cancelled) return;
        if (deleted || signedOut) {
          const to = `${window.location.origin}${deleted ? "/login?reason=deleted" : "/login"}`;
          // The app's normal sign-out (clears the saved workspace copy and cached data too).
          try { await base44.auth.logout(to); } catch {
            try { await supabase.auth.signOut({ scope: "local" }); } catch { /* already signed out */ }
            window.location.replace(to);
          }
          return;
        }
      } catch { /* offline or a hiccup: carry on as before */ }
      if (!cancelled) setState("ok");
    })();
    return () => { cancelled = true; };
  }, []);
  if (state === "checking") return <AppLoadingScreen />;
  return element;
}

export default function WorkspaceRoute({ unauthenticatedElement, noWorkspaceElement }) {
  const { isAuthenticated, isLoadingAuth, authChecked, authError, user } = useAuth();

  if (isLoadingAuth || !authChecked) return <AppLoadingScreen />;

  if (authError) {
    if (authError.type === "user_not_registered") return <UserNotRegisteredError />;
    return <Navigate to="/login?reason=expired" replace />;
  }

  if (!isAuthenticated) return unauthenticatedElement;

  if (user?.role === "client") {
    return <Navigate to="/client-portal" replace />;
  }

  return (
    <WorkspaceProvider>
      <WorkspaceGate noWorkspaceElement={noWorkspaceElement} />
    </WorkspaceProvider>
  );
}