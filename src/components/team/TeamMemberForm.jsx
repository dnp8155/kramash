import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import Toggle from "@/components/common/Toggle";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TEAM_MEMBER_STATUS, RATE_TYPES } from "@/constants/teamConfig";
import { loadRoles as loadAllRoles, loadTeamMembers } from "@/lib/teamService";
import { createTeamMember } from "@/lib/clientEdgeFunctions";
import { Crown, Lock, Plus } from "lucide-react";
import TeamRoleForm from "@/components/team/TeamRoleForm";
import { isValidIndianMobile, isValidEmail, sanitizePhoneInput, PHONE_HINT, sanitizeEmailInput } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateRelated, upsertOptimistic } from "@/lib/queryInvalidation";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { toast } from "@/components/ui/use-toast";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { CURRENCY_SYMBOLS } from "@/constants/financeConfig";
import { useT } from "@/hooks/useT";
import { usePlan } from "@/hooks/usePlan";
import { freshCapReached } from "@/lib/planGuard";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import PhoneInput, { PhoneFlag } from "@/components/common/PhoneInput";
import RemovePersonButton from "@/components/common/RemovePersonButton";

// Master Team Member form — identity + role + contact + status + notes only.
// Rate and Member Type are NOT collected here:
//  - Rate is derived from the selected Role's configuration in Preferences.
//  - Member Type is event-specific (selected at Event assignment time).
// "This is me" marks the member as the workspace owner's own roster entry (SELF).
const empty = {
  name: "", phone: "", email: "",
  role_id: "", profession: "",
  default_rate: "", rate_type: "Per Event",
  is_self: false,
  color: "",
  status: "active", notes: ""
};

// allowAddMore={false} hides "Save & add more" for a caller that wants one save at a time (the service entry's "add as team member").
// initialName fills the name of a NEW member (e.g. a name typed on a service entry).
export default function TeamMemberForm({ open, onClose, onSaved, onRemoved, member = null, workspaceId, allowAddMore = true, initialName = "" }) {
  const t = useT();
  const { plan } = usePlan();
  // Plan cap for NEW members, checked on every save (not just when the form opens), so "Save & add more" can't run past it.
  const capSession = useRef({ base: null, added: 0 });
  const [capInfo, setCapInfo] = useState(null);
  const isPro = plan?.planCode === "PRO";
  const { workspace } = useWorkspace();
  const currencySymbol = CURRENCY_SYMBOLS[workspace?.currency || "INR"] || "₹";
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [roles, setRoles] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const { saving, start, stop } = useSubmitGuard();
  const [removing, setRemoving] = useState(false); // Delete / Archive in progress: Save waits
  const [error, setError] = useState("");
  const [roleFormOpen, setRoleFormOpen] = useState(false);
  const [existingSelf, setExistingSelf] = useState(null); // the workspace's current self member (if any)

  // Fill the form once per open (or when a different member is opened). A refetch that returns a new
  // object for the same member must not wipe what's being typed.
  const loadedKey = useRef(null);
  useEffect(() => {
    const key = open ? (member?.id ?? "new") : null;
    if (key === loadedKey.current) return;
    loadedKey.current = key;
    if (open) {
      setError("");
      capSession.current = { base: null, added: 0 };
      const base = member ? { ...empty, ...member } : { ...empty, name: initialName || "" };
      setForm(base);
      loadRoles();
      loadExistingSelf();
    }
     
  }, [open, member]);

  const loadExistingSelf = async () => {
    if (!workspaceId) { setExistingSelf(null); return; }
    try {
      const list = await loadTeamMembers(workspaceId);
      const self = list.find((m) => m.is_self === true && m.id !== member?.id);
      setExistingSelf(self || null);
    } catch {
      setExistingSelf(null);
    }
  };

  // Self is locked when:
  //  - this member already has is_self (can't unset), OR
  //  - another member in the workspace already has is_self (can't set a second)
  const selfLocked = !!member?.is_self || !!existingSelf;

  const loadRoles = async () => {
    if (!workspaceId) return;
    setLoadingRoles(true);
    try {
      const list = await loadAllRoles(workspaceId);
      setRoles(list);
    } catch {
      setRoles([]);
    } finally {
      setLoadingRoles(false);
    }
  };

  // Selectable roles: active ones, plus the member's currently assigned role
  // even if it's since been deactivated — otherwise the Select has no matching
  // option for it and silently falls back to blank ("Select a role") despite
  // the member still having that role.
  const selectableRoles = roles.filter((r) => r.status === "active" || r.id === form.role_id);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Selecting a Role caches the role_id and profession (name snapshot).
  // Also fetches the Role's configured Default Rate and Rate Type and populates
  // them onto the member — but only when the role has a non-zero default_rate,
  // so an existing manually-set rate is never wiped by a rate-less role.
  const onRoleChange = (roleId) => {
    const role = roles.find((r) => r.id === roleId);
    if (role) {
      const roleRate = Number(role.default_rate) || 0;
      setForm((f) => ({
        ...f,
        role_id: role.id,
        profession: role.name,
        rate_type: role.rate_type || f.rate_type || "Per Event",
        default_rate: roleRate > 0 ? String(roleRate) : (f.default_rate || "")
      }));
    } else {
      setForm((f) => ({ ...f, role_id: "", profession: "" }));
    }
  };

  // After creating a role inline, refresh the list and select the new role.
  const onRoleCreated = async (saved) => {
    await loadRoles();
    if (saved?.id) {
      const roleRate = Number(saved.default_rate) || 0;
      setForm((f) => ({
        ...f,
        role_id: saved.id,
        profession: saved.name,
        rate_type: saved.rate_type || f.rate_type || "Per Event",
        default_rate: roleRate > 0 ? String(roleRate) : (f.default_rate || "")
      }));
    }
  };

  const validate = () => {
    if (!form.name.trim()) return t("Name is required.");
    if (!form.role_id) return t("Please select a Role / Profession.");
    if (form.phone && !isValidIndianMobile(form.phone)) return t(PHONE_HINT);
    if (form.email && !isValidEmail(form.email)) return t("Enter a valid email address.");
    return "";
  };

  // `another` (new members only): keep the dialog open with a fresh form, so several can be added in a row.
  const handleSubmit = async (e, another = false) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    if (!start()) return;
    setError("");
    try {
      const payload = {
        workspace_id: workspaceId,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        role_id: form.role_id || null,
        profession: form.profession.trim(),
        default_rate: Number(form.default_rate) || 0,
        rate_type: form.rate_type || "Per Event",
        is_self: !!form.is_self,
        color: form.color || "",
        status: form.status,
        notes: form.notes.trim()
      };
      const patchTeamCache = (record) => upsertOptimistic(queryClient, ["team", workspaceId], record,
        (d) => d?.members, (d, list) => ({ ...d, members: list }));
      if (member?.id) {
        // Edits save in the background: show the change and close right away, undo it if the save fails.
        // (Adding a member still waits for the server, so plan-limit errors stay visible in the dialog.)
        if (!assertOnline()) return;
        patchTeamCache({ ...member, ...payload });
        onClose?.();
        base44.entities.TeamMember.update(member.id, payload)
          .then((saved) => {
            patchTeamCache(saved);
            invalidateRelated(queryClient, "TeamMember");
            onSaved?.(saved);
          })
          .catch((err) => {
            patchTeamCache(member);
            toast({ title: t("Couldn't save team member changes"), description: err?.message || t("Please try again."), variant: "destructive" });
          });
        return;
      }
      const reached = await freshCapReached(plan, "max_team_members", workspaceId, capSession.current);
      if (reached) { setCapInfo(reached); return; }
      const saved = await createTeamMember(payload);
      capSession.current.added += 1;
      upsertOptimistic(queryClient, ["team", workspaceId], saved,
        (d) => d?.members, (d, list) => ({ ...d, members: list }));
      invalidateRelated(queryClient, "TeamMember");
      onSaved?.(saved);
      if (another) {
        setForm(empty);
        setError("");
        toast({ title: `${saved?.name || payload.name} ${t("added")}`, description: t("Add the next one.") });
      } else {
        onClose?.();
      }
    } catch (err) {
      const data = err?.data || err;
      if (data?.error === "PLAN_LIMIT_REACHED") {
        setError(isPro
          ? `${t("Your plan's team limit has been reached")} (${data.current}/${data.limit}). ${t("Contact support if you need a higher limit.")}`
          : `${t("Your Free Plan team limit has been reached")} (${data.current}/${data.limit}). ${t("Upgrade to Pro to add more team members.")}`);
      } else if (data?.error === "Self is already assigned to another member in this workspace.") {
        setError(t(data.error));
      } else if (data?.error === "This workspace is suspended. Please contact support.") {
        setError(t(data.error));
      } else {
        setError(err?.message || t("Failed to save team member. Please try again."));
      }
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{member ? t("Edit Team Member") : t("Add Team Member")}</AppDialogTitle>
          <AppDialogDescription>
            {member ? t("Update team member details.") : t("Add a person to your workspace team roster.")}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
          <div className="space-y-1.5">
            <Label>{t("Name")} <span className="text-destructive">*</span></Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder={t("Enter team member name")} />
            {existingSelf && !member?.is_self && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <span className="font-semibold text-foreground">{existingSelf.name}</span>{" "}
                  {t("is the workspace owner and is tagged with")}{" "}
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-primary text-primary-foreground align-middle">
                    <Crown className="w-2.5 h-2.5" /> {t("Self")}
                  </span>
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("Mobile Number (optional)")}<PhoneFlag value={form.phone} /></Label>
            <PhoneInput value={form.phone} onChange={(e) => set("phone", sanitizePhoneInput(e.target.value))} placeholder={t("Mobile number")} inputMode="tel" />
          </div>

          <div className="space-y-1.5">
            <Label>{t("Email (optional)")}</Label>
            <Input type="email" value={form.email} onChange={(e) => set("email", sanitizeEmailInput(e.target.value))} inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={t("Email address")} />
          </div>

          <div className="space-y-1.5">
            <Label>{t("Role / Profession")} <span className="text-destructive">*</span></Label>
            <Select value={form.role_id} onChange={(e) => onRoleChange(e.target.value)} className="w-full">
              <option value="" disabled>{loadingRoles ? t("Loading roles…") : t("Select a role")}</option>
              {selectableRoles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}{r.status !== "active" ? ` (${t("Inactive")})` : ""}</option>
              ))}
            </Select>
            {roles.length === 0 && !loadingRoles && (
              <p className="text-xs text-muted-foreground">{t("No roles yet. Add a role to continue.")}</p>
            )}
            <button type="button" onClick={() => setRoleFormOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <Plus className="w-3.5 h-3.5" />{t("Add role")}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("Default Rate")} ({currencySymbol})</Label>
              <Input
                type="number" inputMode="decimal"
                min="0"
                step="0.01"
                value={form.default_rate}
                onChange={(e) => set("default_rate", e.target.value)}
                placeholder="0"
              />
              {(() => {
                const role = roles.find((r) => r.id === form.role_id);
                return role && Number(role.default_rate) > 0
                  ? <p className="text-[11px] text-muted-foreground">{t("From")} "{role.name}" {t("role")}</p>
                  : null;
              })()}
            </div>
            <div className="space-y-1.5">
              <Label>{t("Rate Type")}</Label>
              <Select value={form.rate_type} onChange={(e) => set("rate_type", e.target.value)} className="w-full">
                {RATE_TYPES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
              </Select>
            </div>
          </div>

          {existingSelf && !member?.is_self ? null : (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-primary shrink-0" />
                <div>
                  <Label className={cn("cursor-pointer", selfLocked && "cursor-not-allowed opacity-70")}>
                    {t("This is me (workspace owner)")}
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {member?.is_self
                      ? t("Self cannot be removed once set.")
                      : existingSelf
                        ? `${t("Self is already assigned to")} ${existingSelf.name}.`
                        : t("Marks this member as you. Self members cannot be paid as external team — their rate is treated as owner share.")}
                  </p>
                </div>
              </div>
              {selfLocked ? (
                <div className="flex items-center gap-1.5 text-muted-foreground" title={member?.is_self ? t("Locked — cannot remove Self") : t("Locked — already assigned")}>
                  <Lock className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">{form.is_self ? t("On") : t("Off")}</span>
                </div>
              ) : (
                <Toggle checked={!!form.is_self} onChange={(v) => set("is_self", v)} label={t("Self")} />
              )}
            </div>
          </div>
          )}

          <div className="space-y-1.5">
            <Label>{t("Status")}</Label>
            <Select value={form.status} onChange={(e) => set("status", e.target.value)} className="w-full">
              <option value="active">{t(TEAM_MEMBER_STATUS.active.label)}</option>
              <option value="inactive">{t(TEAM_MEMBER_STATUS.inactive.label)}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>{t("Notes (optional)")}</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t("Add notes")} rows={2} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            {member?.id && open && !member.is_self && (
              <RemovePersonButton kind="team" record={member} workspaceId={workspaceId} disabled={saving} onBusyChange={setRemoving}
                onDone={(action) => { onClose?.(); onRemoved?.(action); }} />
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>{t("Cancel")}</Button>
            {!member && allowAddMore && <Button type="button" variant="outline" onClick={(e) => handleSubmit(e, true)} disabled={saving || !form.role_id}>{t("Save & add more")}</Button>}
            <Button type="submit" disabled={saving || removing || !form.role_id}>
              {saving ? t("Saving…") : member ? t("Save Changes") : t("Add to Roster")}
            </Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
      <PlanLimitDialog open={!!capInfo} onClose={() => setCapInfo(null)} resource="team members" currentUsage={capInfo?.current || 0} limit={capInfo?.limit || 0} />
      <TeamRoleForm
        open={roleFormOpen}
        onClose={() => setRoleFormOpen(false)}
        onSaved={onRoleCreated}
        workspaceId={workspaceId}
      />
    </AppDialog>
  );
}