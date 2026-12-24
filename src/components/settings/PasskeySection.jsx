import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import Button from "@/components/common/Button";
import StatusChip from "@/components/common/StatusChip";
import { isWebAuthnSupported, isPlatformAuthenticatorAvailable, createCredential } from "@/lib/webauthnService";
import { Fingerprint, Loader2, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { deviceName, rememberDevicePasskey, forgetDevicePasskey, getDevicePasskeyIds, isOnThisDevice } from "@/lib/devicePasskeys";
import { askConfirm } from "@/lib/confirmDialog";

function getUserField(user, field, defaultValue) {
  if (user && user[field] !== undefined && user[field] !== null) return user[field];
  if (user?.data && user.data[field] !== undefined && user.data[field] !== null) return user.data[field];
  return defaultValue;
}

// "Added 16 Dec 2026" in the workspace's date format, using the day on this device (not UTC).
function addedOn(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `Added ${formatDate(local)}`;
}

// Where the passkey was created ("iPhone · Safari"). Older passkeys were all saved as "This Device", which read
// wrongly on every other device, so that (and "Security key"-style generic names) shows nothing.
function madeOn(label) {
  const l = String(label || "").trim();
  if (!l || /^this device$/i.test(l) || /^passkey$/i.test(l)) return "";
  return l;
}

export default function PasskeySection() {
  const localIds = getDevicePasskeyIds();
  const { user, checkUserAuth } = useAuth();
  const { toast } = useToast();
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [supported, setSupported] = useState(false);
  const [platformAvailable, setPlatformAvailable] = useState(false);

  const loadCredentials = useCallback(async () => {
    if (!user) return;
    try {
      const list = await base44.entities.UserAuthCredential.filter({ user_id: user.id });
      setCredentials(list || []);
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => {
    setSupported(isWebAuthnSupported());
    isPlatformAuthenticatorAvailable().then(setPlatformAvailable);
    loadCredentials();
  }, [loadCredentials]);

  const handleRegister = async () => {
    setLoading(true);
    try {
      const challengeRes = await base44.functions.invoke("generateWebAuthnRegistrationChallenge", {});
      if (challengeRes.error) throw new Error(challengeRes.error);

      const credential = await createCredential({
        challenge: challengeRes.challenge,
        rp: challengeRes.rp,
        user: challengeRes.user,
        pubKeyCredParams: challengeRes.pubKeyCredParams,
        authenticatorSelection: challengeRes.authenticatorSelection,
        timeout: challengeRes.timeout,
        excludeCredentials: challengeRes.excludeCredentials,
        attestation: challengeRes.attestation || "none",
      });

      const deviceLabel = platformAvailable ? deviceName() : "Security key";
      const verifyRes = await base44.functions.invoke("verifyWebAuthnRegistration", {
        credential,
        challengeToken: challengeRes.challengeToken,
        deviceLabel,
      });
      if (verifyRes.error) throw new Error(verifyRes.error);
      // Remember it lives here, so the lock screen on this device goes straight to it.
      if (isOnThisDevice(credential, { creating: platformAvailable })) rememberDevicePasskey(credential.rawId);

      // A registered passkey is a valid unlock method on its own (AppLockScreen
      // supports passkey-only, no password) — so registering one must actually
      // turn App Lock on, or it would sit there doing nothing.
      if (!getUserField(user, "app_lock_enabled", false)) {
        await base44.auth.updateMe({ app_lock_enabled: true });
      }
      await checkUserAuth();
      toast({ title: "Passkey registered", description: "You can now use this passkey to unlock the app." });
      loadCredentials();
    } catch (err) {
      toast({ title: "Registration failed", description: err?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (cred) => {
    if (!await askConfirm(`Remove "${cred.device_label || "this passkey"}"?`)) return;
    try {
      await base44.entities.UserAuthCredential.delete(cred.id);
      forgetDevicePasskey(cred.credential_id);
      if (credentials.length === 1) {
        const hasPwd = !!getUserField(user, "app_lock_password_hash", "");
        if (!hasPwd) {
          await base44.auth.updateMe({ app_lock_enabled: false });
          await checkUserAuth();
        }
      }
      toast({ title: "Passkey removed" });
      loadCredentials();
    } catch (err) {
      toast({ title: "Failed to remove", description: err?.message, variant: "destructive" });
    }
  };

  if (!supported) {
    return (
      <div className="bg-card border border-border rounded-[15px] p-5">
        <h3 className="text-sm font-semibold flex items-center gap-1.5">
          <Fingerprint className="w-4 h-4 text-primary" /> Passkey
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Passkeys aren't supported on this device. Use password-based App Lock instead.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-[15px] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Fingerprint className={`w-4 h-4 ${credentials.length > 0 ? "text-success" : "text-primary"}`} /> Passkey
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Use biometrics or a security key to unlock the app.
          </p>
        </div>
        {credentials.length > 0 && (
          <span className="shrink-0">
            <StatusChip on>{credentials.length === 1 ? "1 passkey" : `${credentials.length} passkeys`}</StatusChip>
          </span>
        )}
      </div>

      {credentials.length > 0 && (
        <div className="space-y-2">
          {credentials.map((cred) => (
            <div key={cred.id} className="flex items-center justify-between gap-2 p-3 rounded-lg bg-success/[0.06] border border-success/25">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-success/15 flex items-center justify-center shrink-0">
                  <Fingerprint className="w-4 h-4 text-success" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-foreground truncate flex items-center gap-1.5">
                    Passkey
                    <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" aria-label="Active" />
                    {/* Has worked on the device you're looking at. A synced passkey (iCloud Keychain / Google) shows
                        this on every device it's been used on, so it isn't "only this device". */}
                    {localIds.includes(cred.credential_id) && (
                      <span className="text-[10px] font-medium text-success bg-success/10 rounded-full px-1.5 py-px shrink-0">Works here</span>
                    )}
                  </div>
                  <div className="text-xs text-success/90 leading-snug">
                    {addedOn(cred.created_date || cred.created_at)}
                    {madeOn(cred.device_label) && ` on ${madeOn(cred.device_label)}`}
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => handleRemove(cred)} className="text-destructive hover:text-destructive">
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Passkeys sync through iCloud Keychain / Google Password Manager. */}
      <p className="text-xs text-muted-foreground">Works on all your devices with the same Apple or Google account.</p>

      <Button variant="outline" size="sm" disabled={loading} onClick={handleRegister} className="w-full">
        {loading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Registering…</> : <><Plus className="w-3.5 h-3.5" /> Register Passkey</>}
      </Button>
    </div>
  );
}