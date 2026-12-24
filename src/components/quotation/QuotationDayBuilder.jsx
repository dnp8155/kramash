import { useMemo, useState } from "react";
import QuotationDayCard from "@/components/quotation/QuotationDayCard";
import { AlertTriangle } from "lucide-react";
import { includedDates, isIncludeItem } from "@/lib/quotationCalc";
import { hhmm } from "@/lib/daySchedule";
import { useT } from "@/hooks/useT";

export default function QuotationDayBuilder({
  items, setItems, startDate, endDate, excludedDates,
  teamMembers, roles, services, currency, readOnly, workspace, itemErrors = {}, mode = "day_wise"
}) {
  const t = useT();
  const incDates = useMemo(
    () => includedDates(startDate, endDate, excludedDates),
    [startDate, endDate, excludedDates]
  );

  // Includes / Deliverables live in their own section, not in the day cards or General.
  const indexedItems = useMemo(() => items.map((it, idx) => ({ ...it, _idx: idx })).filter((it) => !isIncludeItem(it)), [items]);

  const itemsByDay = useMemo(() => {
    const map = {};
    for (const it of indexedItems) {
      const key = it.day_date || "uncategorized";
      if (!map[key]) map[key] = [];
      map[key].push(it);
    }
    return map;
  }, [indexedItems]);

  const [phaseTitles, setPhaseTitles] = useState({});

  // A day's function title (e.g. "Haldi"): what was typed here, else the first title found on that day's items,
  // so an item without one (a duplicated or newly dated line) never blanks or changes it.
  const getPhaseTitle = (date) => {
    if (date in phaseTitles) return phaseTitles[date];
    const dayItems = itemsByDay[date] || [];
    return dayItems.find((it) => it.phase_title)?.phase_title || "";
  };


  const updatePhaseTitle = (date, title) => {
    setPhaseTitles((prev) => ({ ...prev, [date]: title }));
    setItems((prev) => prev.map((it) =>
      !isIncludeItem(it) && (it.day_date || "uncategorized") === date ? { ...it, phase_title: title } : it
    ));
  };

  // A day's start/end time lives on every line of that day (like the phase title). Business-only: clients never see it.
  const getDayTime = (date) => {
    const first = (itemsByDay[date] || [])[0];
    return { start: hhmm(first?.day_start_time), end: hhmm(first?.day_end_time) };
  };
  const dayTimeFields = (date) => {
    const t0 = getDayTime(date);
    return { day_start_time: t0.start || null, day_end_time: t0.end || null };
  };
  const updateDayTime = (date, field, value) => {
    setItems((prev) => prev.map((it) =>
      !isIncludeItem(it) && (it.day_date || "uncategorized") === date
        ? { ...it, [field]: value || null, ...(field === "day_start_time" && !value ? { day_end_time: null } : {}) }
        : it
    ));
  };

  // Team lines are booked by ROLE; choosing the person is optional (availability on those dates may not be known yet).
  const addTeamMember = (dayDate, roleId, memberId, newName = "") => {
    const member = memberId ? teamMembers.find((m) => m.id === memberId) : null;
    const role = roles.find((r) => r.id === (roleId || member?.role_id));
    if (!member && !role) return;
    const phaseTitle = getPhaseTitle(dayDate);
    const roleName = role?.name || member?.profession || "";
    setItems((prev) => [...prev, {
      item_type: "team",
      reference_id: member ? member.id : (role?.id || ""),
      team_member_id: member ? member.id : null,
      team_member_name_snapshot: member ? member.name : newName,
      member_type: "",
      day_date: dayDate === "uncategorized" ? "" : dayDate,
      phase_title: phaseTitle || "",
      ...dayTimeFields(dayDate),
      name: member ? member.name : (newName || roleName),
      description: roleName,
      quantity: 1, days: 1,
      unit_rate: role?.default_rate || member?.default_rate || 0,
      rate_type: role?.rate_type || "Per Event",
      gst_rate: 0, sac_code: ""
    }]);
  };

  // Pick the person for a line that was booked by role only.
  const assignMember = (idx, memberId) => {
    const member = teamMembers.find((m) => m.id === memberId);
    setItems((prev) => prev.map((it, i) => (i !== idx ? it : member
      ? { ...it, reference_id: member.id, team_member_id: member.id, team_member_name_snapshot: member.name, name: member.name }
      : { ...it, reference_id: roles.find((r) => r.name === it.description)?.id || "", team_member_id: null, team_member_name_snapshot: "", name: it.description || it.name })));
  };

  const addService = (dayDate, serviceId) => {
    const s = services.find((x) => x.id === serviceId);
    if (!s) return;
    const phaseTitle = getPhaseTitle(dayDate);
    setItems((prev) => [...prev, {
      item_type: "service",
      reference_id: s.id,
      day_date: dayDate === "uncategorized" ? "" : dayDate,
      phase_title: phaseTitle || "",
      ...dayTimeFields(dayDate),
      name: s.name,
      description: s.description || "",
      quantity: 1, days: 1,
      unit_rate: s.default_rate || 0,
      rate_type: s.rate_type || "Fixed",
      gst_rate: s.gst_rate || 0,
      sac_code: s.sac_code || "",
      is_addon: false
    }]);
  };

  // A custom line is added as a team member, a service, or a plain item — so the PDF lists it under the right heading.
  //  team:    "role" is what the PDF shows (like every team line); "name" is the person, optional.
  //  service: listed with the services.
  const addCustom = (dayDate, spec = {}) => {
    const phaseTitle = getPhaseTitle(dayDate);
    const base = {
      day_date: dayDate === "uncategorized" ? "" : dayDate,
      phase_title: phaseTitle || "",
      ...dayTimeFields(dayDate),
      quantity: 1, days: 1, unit_rate: 0, rate_type: "Fixed", gst_rate: 0, sac_code: ""
    };
    const name = String(spec.name || "").trim();
    const role = String(spec.role || "").trim();
    let item;
    if (spec.kind === "team") {
      item = { ...base, item_type: "team", reference_id: "", team_member_id: null, team_member_name_snapshot: name, member_type: "", name: name || role, description: role || name };
    } else if (spec.kind === "service") {
      item = { ...base, item_type: "service", reference_id: "", name, description: "", is_addon: false };
    } else {
      item = { ...base, item_type: "custom", name, description: "" };
    }
    setItems((prev) => [...prev, item]);
  };

  const updateItem = (idx, field, value) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const duplicateDay = (sourceDate, targetDates) => {
    const sourceItems = items.filter((it) => !isIncludeItem(it) && (it.day_date || "uncategorized") === sourceDate);
    if (sourceItems.length === 0) return;
    const newItems = [];
    for (const target of targetDates) {
      // A target day that already has a title (e.g. "Sangeet") keeps it; the copied lines take it on, so the
      // day never ends up with two titles. An untitled day takes the source day's title.
      const keep = target === "uncategorized" ? "" : getPhaseTitle(target);
      for (const it of sourceItems) {
        newItems.push({ ...it, day_date: target === "uncategorized" ? "" : target, ...(keep ? { phase_title: keep } : {}) });
      }
    }
    setItems((prev) => [...prev, ...newItems]);
  };

  // Every item must be visible somewhere, because every item is counted in the totals.
  //  - General ("regular") mode: one list with all items.
  //  - Day-wise mode: items on an included date sit in that day's card; anything else (no date,
  //    or a date that was excluded / is outside the range) goes to the "Other items" card.
  const incSet = useMemo(() => new Set(incDates), [incDates]);
  const uncategorizedItems = mode === "day_wise"
    ? indexedItems.filter((it) => !it.day_date || !incSet.has(it.day_date))
    : indexedItems;
  const orphanCount = mode === "day_wise" ? uncategorizedItems.filter((it) => it.day_date).length : 0;
  const noDates = incDates.length === 0;

  return (
    <div className="space-y-3">
      {noDates && indexedItems.length === 0 && (
        <div className="text-center py-4">
          <p className="text-sm font-medium text-muted-foreground">{t("No dates configured yet.")}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("Set a start and end date above to build day-wise structure, or add custom items below.")}
          </p>
        </div>
      )}

      {mode === "day_wise" && incDates.map((date) => (
        <QuotationDayCard
          key={date}
          date={date}
          phaseTitle={getPhaseTitle(date)}
          items={itemsByDay[date] || []}
          dayTime={getDayTime(date)}
          onUpdateDayTime={updateDayTime}
          onUpdatePhaseTitle={updatePhaseTitle}
          onAddTeam={addTeamMember}
          onAddService={addService}
          onAddCustom={addCustom}
          onAssignMember={assignMember}
          onUpdateItem={updateItem}
          onRemoveItem={removeItem}
          onDuplicate={duplicateDay}
          teamMembers={teamMembers}
          roles={roles}
          services={services}
          currency={currency}
          readOnly={readOnly}
          workspace={workspace}
          includedDates={incDates}
          itemErrors={itemErrors}
        />
      ))}

      {orphanCount > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <span>
            {orphanCount} {t("item(s) belong to dates that are no longer in this quotation. They are still included in the total — keep them (they show under \"Other items\" below) or remove them.")}
          </span>
        </div>
      )}

      {(mode !== "day_wise" || uncategorizedItems.length > 0 || noDates) && (
        <QuotationDayCard
          date="uncategorized"
          isUncategorized
          phaseTitle={getPhaseTitle("uncategorized")}
          items={uncategorizedItems}
          onUpdatePhaseTitle={updatePhaseTitle}
          onAddTeam={addTeamMember}
          onAddService={addService}
          onAddCustom={addCustom}
          onAssignMember={assignMember}
          onUpdateItem={updateItem}
          onRemoveItem={removeItem}
          onDuplicate={duplicateDay}
          teamMembers={teamMembers}
          roles={roles}
          services={services}
          currency={currency}
          readOnly={readOnly}
          workspace={workspace}
          includedDates={incDates}
          itemErrors={itemErrors}
        />
      )}
    </div>
  );
}