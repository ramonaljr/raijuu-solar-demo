"use client";

import { useRef, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Plus,
  Printer,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { FieldInput, FieldList } from "./fields";
import { FileList } from "./file-list";
import {
  COMPANIES,
  addNote,
  addTask,
  ago,
  companies,
  companyKey,
  dealFields,
  findCompany,
  formatValue,
  moveDeal,
  removeDeals,
  removeNote,
  removeRecords,
  setDealValue,
  stageKind,
} from "./store";
import { PERSON, dealSource, objectSource, titleOf } from "./sources";
import { TaskRow } from "./tasks-view";
import { Avatar, PillButton, inputClass } from "./ui";
import {
  cap,
  formatMoney,
  type CrmDeal,
  type CrmState,
  type CurrencyCode,
  type DealActionDef,
  type FieldDef,
  type FieldValues,
  type ObjectRecord,
  type RecordActionDef,
} from "./types";
import type { ViewProps } from "./views";

const LOST_REASONS = [
  "Price / Budget",
  "Went with competitor",
  "Timing / Delayed",
  "No response",
  "Not a fit",
];

const COMPANY_IDS_FIELD: FieldDef = {
  id: "companyIds",
  label: "Companies",
  type: "relation",
  targetObject: COMPANIES,
  multi: true,
};

type ActionSheetPayload = { title?: string; content: string };
type ActionReturn = CrmState | { state: CrmState; sheet?: ActionSheetPayload };

function normalizeActionResult(res: ActionReturn): {
  state: CrmState;
  sheet?: ActionSheetPayload;
} {
  if (
    res &&
    typeof res === "object" &&
    "state" in res &&
    res.state &&
    typeof res.state === "object"
  ) {
    return { state: res.state, sheet: res.sheet };
  }
  return { state: res as CrmState };
}

type PanelProps = Pick<
  ViewProps,
  | "config"
  | "state"
  | "change"
  | "notify"
  | "files"
  | "openDeal"
  | "openRecord"
  | "openNew"
  | "userRole"
> & { close: () => void };

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PanelHead({
  title,
  note,
  avatar,
  close,
}: {
  title: string;
  note?: string;
  avatar?: boolean;
  close: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {avatar && <Avatar name={title} size={52} />}
        <div className="min-w-0">
          <h2
            id="crm-panel-title"
            className="break-words font-[family-name:var(--c-head)] text-[1.5rem] leading-tight"
          >
            {title}
          </h2>
          {note && <p className="text-[13px] text-[var(--c-muted)]">{note}</p>}
        </div>
      </div>
      <PillButton onClick={close}>Close</PillButton>
    </div>
  );
}

/** Clean printable / copyable output sheet for industry actions (e.g. BEO, Solar Proposal, Prep Sheet). */
export function ActionOutputModal({
  title,
  content,
  onClose,
  notify,
}: {
  title: string;
  content: string;
  onClose: () => void;
  notify: (text: string) => void;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      notify("Copied to clipboard");
    } catch {
      notify("Could not copy automatically");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-[600px] flex-col rounded-[var(--c-r)] bg-[var(--c-card)] text-[var(--c-ink)] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--c-line)] px-5 py-4">
          <h3 className="text-[16px] font-semibold">{title}</h3>
          <button
            type="button"
            aria-label="Close sheet"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--c-bg)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words bg-[var(--c-bg)] p-5 font-mono text-[13px] leading-relaxed">
          {content}
        </pre>
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--c-line)] px-5 py-3">
          <PillButton onClick={() => void copy()}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copy
          </PillButton>
          <PillButton onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </PillButton>
          <PillButton solid onClick={onClose}>
            Done
          </PillButton>
        </div>
      </div>
    </div>
  );
}

function buildDealSheetText(
  deal: CrmDeal,
  actionLabel: string,
  state: CrmState,
  config: ViewProps["config"],
): string {
  const cur = state.settings?.currency ?? "USD";
  const dSrc = dealSource(state, config);
  const stage = state.stages.find((s) => s.id === deal.stage)?.label ?? deal.stage;
  const lines = [
    `${config.brand.toUpperCase()} — ${actionLabel.toUpperCase()}`,
    `Generated: ${new Date().toLocaleString("en-US")}`,
    "",
    `Name: ${deal.name}`,
    `Title: ${deal.title}`,
    `Stage: ${stage}`,
    `${config.valueLabel}: ${formatMoney(deal.value, cur)}`,
    deal.company ? `Company: ${deal.company}` : "",
    deal.email ? `Email: ${deal.email}` : "",
    deal.phone ? `Phone: ${deal.phone}` : "",
    deal.owner ? `Owner: ${deal.owner}` : "",
    deal.slot ? `Scheduled: ${deal.slot}` : "",
    "",
    "--- Details ---",
    ...dealFields(state, config)
      .filter((f) => !["name", "title", "stage", "value", "company", "email", "phone", "owner", "slot"].includes(f.id))
      .map((f) => {
        const val = formatValue(f, dSrc.get(deal, f.id), state, cur);
        return val ? `${f.label}: ${val}` : "";
      }),
    "",
    ...(deal.notes?.length
      ? ["--- Recent Notes ---", ...deal.notes.slice(0, 5).map((n) => `• ${n.text}`)]
      : []),
  ];
  return lines.filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n");
}

function buildRecordSheetText(
  record: ObjectRecord,
  actionLabel: string,
  state: CrmState,
  config: ViewProps["config"],
): string {
  const cur = state.settings?.currency ?? "USD";
  const obj = state.objects.find((o) => o.id === record.object);
  const src = obj ? objectSource(state, config, obj) : null;
  const title = src ? titleOf(src, record, state) : record.id;
  const lines = [
    `${config.brand.toUpperCase()} — ${actionLabel.toUpperCase()}`,
    `Generated: ${new Date().toLocaleString("en-US")}`,
    `${obj?.single ?? "Record"}: ${title}`,
    "",
    "--- Fields ---",
    ...(src?.fields ?? []).map((f) => {
      const val = formatValue(f, src!.get(record, f.id), state, cur);
      return val ? `${f.label}: ${val}` : "";
    }),
  ];
  return lines.filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n");
}

export function StagePath({
  state,
  deal,
  change,
}: Pick<ViewProps, "state" | "change"> & { deal: CrmDeal }) {
  const [pendingLost, setPendingLost] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const at = state.stages.findIndex((s) => s.id === deal.stage);
  const currentStage = state.stages[at];
  const currentKind = stageKind(currentStage);

  function selectStage(stageId: string) {
    if (stageId === deal.stage) return;
    const target = state.stages.find((s) => s.id === stageId);
    if (stageKind(target) === "lost") {
      setReason(deal.lostReason ?? "");
      setPendingLost(stageId);
      return;
    }
    setPendingLost(null);
    change((now) => moveDeal(now, deal.id, stageId));
  }

  function confirmLost(withReason: string) {
    if (!pendingLost) return;
    const targetId = pendingLost;
    const trimmed = withReason.trim() || undefined;
    setPendingLost(null);
    setReason("");
    change(
      (now) => moveDeal(now, deal.id, targetId, undefined, { lostReason: trimmed }),
      trimmed ? `Marked lost (${trimmed})` : "Marked lost",
    );
  }

  return (
    <div className="space-y-2">
      {(currentKind === "won" || currentKind === "lost") && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.6)] px-3.5 py-2 text-[12px] font-semibold ${
            currentKind === "won"
              ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
              : "bg-rose-600/15 text-rose-800 dark:text-rose-200"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {currentKind === "won" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {currentKind === "won" ? "Closed Won" : "Closed Lost"}
            {currentKind === "lost" && deal.lostReason
              ? ` · ${deal.lostReason}`
              : ""}
          </span>
          {deal.closedAt && (
            <span className="font-normal opacity-80">
              {formatShortDate(deal.closedAt)}
            </span>
          )}
        </div>
      )}

      <div role="group" aria-label="Stage" className="flex flex-col gap-1.5">
        {state.stages.map((s, i) => {
          const kind = stageKind(s);
          const isCurrent = i === at;
          const isPast = currentKind !== "lost" && kind !== "lost" && i < at;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => selectStage(s.id)}
              className={`flex min-h-10 items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] px-3.5 text-left text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] ${
                isCurrent
                  ? kind === "won"
                    ? "bg-emerald-700 text-white"
                    : kind === "lost"
                      ? "bg-rose-700 text-white"
                      : "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                  : isPast
                    ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                    : kind === "won"
                      ? "border border-emerald-600/30 bg-[var(--c-bg)] text-[var(--c-ink)]"
                      : kind === "lost"
                        ? "border border-rose-600/30 bg-[var(--c-bg)] text-[var(--c-muted)]"
                        : "bg-[var(--c-bg)] text-[var(--c-ink)]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{s.label}</span>
                {kind === "won" && (
                  <span
                    className={`rounded-[var(--c-p)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      isCurrent
                        ? "bg-white/20 text-white"
                        : "bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
                    }`}
                  >
                    Won
                  </span>
                )}
                {kind === "lost" && (
                  <span
                    className={`rounded-[var(--c-p)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      isCurrent
                        ? "bg-white/20 text-white"
                        : "bg-rose-600/15 text-rose-800 dark:text-rose-200"
                    }`}
                  >
                    Lost
                  </span>
                )}
              </span>
              {isCurrent && kind === "won" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : isCurrent && kind === "lost" ? (
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (isCurrent || isPast) ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      {pendingLost && (
        <div className="rounded-[calc(var(--c-r)*0.7)] border border-rose-600/30 bg-[var(--c-bg)] p-3">
          <p className="text-[13px] font-semibold">Reason for losing?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LOST_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-[var(--c-p)] border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  reason === r
                    ? "border-transparent bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                    : "border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-ink)] hover:border-[var(--c-ink)]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Or type a custom reason"
            aria-label="Lost reason"
            className={`${inputClass} mt-2 !min-h-9 px-3 text-[13px]`}
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <PillButton solid onClick={() => confirmLost(reason)}>
              Mark lost
            </PillButton>
            <PillButton onClick={() => confirmLost("")}>Skip reason</PillButton>
            <PillButton onClick={() => setPendingLost(null)}>Cancel</PillButton>
          </div>
        </div>
      )}
    </div>
  );
}

/** Every field of a person except the stage, which has its own buttons */
export function DealFields({
  config,
  state,
  change,
  deal,
  onOpenRelation,
}: Pick<ViewProps, "config" | "state" | "change"> & {
  deal: CrmDeal;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
}) {
  const cur = state.settings?.currency ?? "USD";
  const dSrc = dealSource(state, config);
  return (
    <FieldList
      key={deal.id}
      fields={dSrc.fields.filter((f) => f.id !== "stage")}
      get={(id) => dSrc.get(deal, id)}
      state={state}
      currency={cur}
      onOpenRelation={onOpenRelation}
      onSave={(field, value) =>
        change((s) => setDealValue(s, deal.id, field, value))
      }
    />
  );
}

/* ------------------------------------------------------------------ Person */

const TABS = [
  "details",
  "records",
  "files",
  "tasks",
  "notes",
  "history",
] as const;

export function DealPanel({
  deal,
  config,
  state,
  change,
  notify,
  files,
  openRecord,
  openNew,
  openDeal,
  userRole = "admin",
  close,
  openInbox,
}: PanelProps & { deal: CrmDeal; openInbox: () => void }) {
  const isAdmin = userRole !== "staff";
  const [tab, setTab] = useState<(typeof TABS)[number]>("details");
  const [sheet, setSheet] = useState<{ title: string; content: string } | null>(
    null,
  );
  const cur = state.settings?.currency ?? "USD";
  const tasks = state.tasks.filter((t) => t.dealId === deal.id);
  const linked = state.records.filter((r) => r.dealId === deal.id);
  const notes = deal.notes ?? [];
  const primaryCompany = findCompany(state, deal.company);
  const extraCompanies = (deal.companyIds ?? [])
    .map((id) => state.records.find((r) => r.id === id))
    .filter(
      (r): r is ObjectRecord => Boolean(r) && r!.id !== primaryCompany?.id,
    );
  const linkedCompanies = [
    ...(primaryCompany ? [primaryCompany] : []),
    ...extraCompanies,
  ];
  const linkedIdSet = new Set(linkedCompanies.map((c) => c.id));
  const availableCompanies = companies(state).filter(
    (c) => !linkedIdSet.has(c.id),
  );
  const counts: Partial<Record<(typeof TABS)[number], number>> = {
    records: linked.length,
    files: state.files.filter((f) => f.owner === deal.id).length,
    tasks: tasks.filter((t) => !t.done).length,
    notes: notes.length,
  };

  const onOpenRelation = (targetObject: string | undefined, id: string) => {
    if (targetObject === "deals") openDeal(id);
    else openRecord(id);
  };

  const dealActions: DealActionDef[] = config.dealActions ?? [];

  function runDealAction(action: DealActionDef) {
    const result: { sheet: { title: string; content: string } | null } = {
      sheet: null,
    };
    change((s) => {
      const currentDeal = s.deals.find((d) => d.id === deal.id) ?? deal;
      const raw = action.run(currentDeal, s) as ActionReturn;
      const { state: nextState, sheet: explicitSheet } =
        normalizeActionResult(raw);
      const nextDeal =
        nextState.deals.find((d) => d.id === deal.id) ?? currentDeal;
      if (explicitSheet) {
        result.sheet = {
          title: explicitSheet.title ?? action.label,
          content: explicitSheet.content,
        };
      } else if (
        nextState === s ||
        /sheet|beo|proposal|summary|quote|prep|invoice|report|card|list|brief|receipt|itinerary/i.test(
          action.label,
        )
      ) {
        result.sheet = {
          title: action.label,
          content: buildDealSheetText(nextDeal, action.label, nextState, config),
        };
      }
      return nextState;
    }, `Ran ${action.label}`);
    if (result.sheet) {
      setSheet(result.sheet);
    }
  }

  function linkCompany(companyId: string) {
    if (!companyId) return;
    const nextIds = [...new Set([...(deal.companyIds ?? []), companyId])];
    change(
      (s) => setDealValue(s, deal.id, COMPANY_IDS_FIELD, nextIds),
      "Company linked",
    );
  }

  function unlinkCompany(companyId: string) {
    const nextIds = (deal.companyIds ?? []).filter((id) => id !== companyId);
    change(
      (s) =>
        setDealValue(
          s,
          deal.id,
          COMPANY_IDS_FIELD,
          nextIds.length ? nextIds : undefined,
        ),
      "Company unlinked",
    );
  }

  return (
    <div className="p-5 sm:p-6">
      <PanelHead avatar title={deal.name} note={deal.title} close={close} />
      {(linkedCompanies.length > 0 || availableCompanies.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {linkedCompanies.map((c) => {
            const isExtra = c.id !== primaryCompany?.id;
            return (
              <span
                key={c.id}
                className="inline-flex max-w-full items-center rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] text-[12px] font-semibold"
              >
                <button
                  type="button"
                  onClick={() => openRecord(c.id)}
                  className="inline-flex min-h-8 max-w-full items-center gap-1.5 px-3 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  <Building2
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{String(c.values.name)}</span>
                </button>
                {isExtra && (
                  <button
                    type="button"
                    aria-label={`Unlink ${String(c.values.name)}`}
                    title={`Unlink ${String(c.values.name)}`}
                    onClick={() => unlinkCompany(c.id)}
                    className="flex h-8 w-7 shrink-0 items-center justify-center rounded-r-[var(--c-p)] border-l border-[var(--c-line)] text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}
          {availableCompanies.length > 0 && (
            <select
              aria-label="Link company"
              value=""
              onChange={(e) => linkCompany(e.target.value)}
              className="min-h-8 max-w-[190px] cursor-pointer rounded-[var(--c-p)] border border-dashed border-[var(--c-line)] bg-transparent px-3 text-[12px] font-medium text-[var(--c-muted)] hover:border-[var(--c-ink)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
            >
              <option value="">+ Link company</option>
              {availableCompanies.map((c) => (
                <option key={c.id} value={c.id}>
                  {String(c.values.name ?? c.id)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-a)] p-4 text-[var(--c-a-ink)]">
          <p className="text-[12px]">{config.valueLabel}</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {formatMoney(deal.value, cur)}
          </p>
        </div>
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-hi)] p-4 text-[var(--c-hi-ink)]">
          <p className="text-[12px]">Lead score</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {deal.score}
          </p>
        </div>
      </div>

      {dealActions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {dealActions.map((a) => (
            <PillButton
              key={a.id}
              className="!min-h-9 !text-[12px]"
              onClick={() => runDealAction(a)}
            >
              {a.label}
            </PillButton>
          ))}
        </div>
      )}

      <div
        role="group"
        aria-label={`Sections for ${deal.name}`}
        className="mt-5 flex flex-wrap gap-1 rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-bg)] p-1"
      >
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-9 flex-1 rounded-[calc(var(--c-r)*0.55)] px-2.5 text-[13px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${tab === t ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
          >
            {t}
            {counts[t] ? ` ${counts[t]}` : ""}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "details" && (
          <>
            <StagePath state={state} change={change} deal={deal} />
            <h3 className="mb-1 mt-6 text-[14px] font-semibold">Details</h3>
            <DealFields
              config={config}
              state={state}
              change={change}
              deal={deal}
              onOpenRelation={onOpenRelation}
            />
          </>
        )}

        {tab === "records" && (
          <div className="space-y-5">
            {state.objects
              .filter((o) => o.id !== COMPANIES)
              .map((o) => {
                const source = objectSource(state, config, o);
                const rows = linked.filter((r) => r.object === o.id);
                return (
                  <section key={o.id}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-[14px] font-semibold">{o.label}</h3>
                      <PillButton
                        aria-label={`Add ${source.single} for ${deal.name}`}
                        onClick={() => openNew(o.id, { [PERSON]: deal.id })}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add
                      </PillButton>
                    </div>
                    <ul className="mt-2 space-y-2">
                      {rows.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => openRecord(r.id)}
                            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] px-3.5 py-2 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                          >
                            <span className="min-w-0 truncate font-medium">
                              {titleOf(source, r, state)}
                            </span>
                            {source.boardField && (
                              <span className="shrink-0 text-[12px] text-[var(--c-muted)]">
                                {formatValue(
                                  source.boardField,
                                  source.get(r, source.boardField.id),
                                  state,
                                  cur,
                                )}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!rows.length && (
                      <p className="mt-1 text-[13px] text-[var(--c-muted)]">
                        None yet.
                      </p>
                    )}
                  </section>
                );
              })}
          </div>
        )}

        {tab === "files" && (
          <FileList
            owner={deal.id}
            name={deal.name}
            state={state}
            change={change}
            notify={notify}
            files={files}
          />
        )}

        {tab === "tasks" && (
          <>
            <QuickAdd
              label={`Add a task for ${deal.name}`}
              placeholder="Add a task"
              onAdd={(title) =>
                change((s) => addTask(s, { title, dealId: deal.id }))
              }
            />
            <ul className="mt-3 divide-y divide-[var(--c-line)]">
              {tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  state={state}
                  change={change}
                  openDeal={openDeal}
                  hidePerson
                />
              ))}
            </ul>
          </>
        )}

        {tab === "notes" && (
          <>
            <QuickAdd
              label={`Add a note about ${deal.name}`}
              placeholder="Write a note"
              onAdd={(text) => change((s) => addNote(s, deal.id, text))}
            />
            <ul className="mt-3 space-y-2">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="flex items-start gap-2 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] p-3.5 text-[14px]"
                >
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                    {n.text}
                    <span className="mt-1 block text-[12px] text-[var(--c-muted)]">
                      {ago(n.at)}
                    </span>
                  </p>
                  <button
                    type="button"
                    aria-label="Delete this note"
                    onClick={() => change((s) => removeNote(s, deal.id, n.id))}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === "history" && (
          <ol className="space-y-4 border-l-2 border-[var(--c-line)] pl-4">
            {(deal.log ?? []).map((l) => (
              <li key={l.id} className="text-[14px]">
                {l.text}
                <span className="block text-[12px] text-[var(--c-muted)]">
                  {ago(l.at)}
                </span>
              </li>
            ))}
            <li className="text-[14px]">
              Source: {deal.source || "not known"}
              {!deal.createdAt && (
                <span className="block text-[12px] text-[var(--c-muted)]">
                  {deal.age}
                </span>
              )}
            </li>
          </ol>
        )}
      </div>

      <div className="mt-6 flex gap-2">
        <PillButton solid className="flex-1" onClick={openInbox}>
          <Mail className="h-4 w-4" aria-hidden="true" />
          Open messages
        </PillButton>
        {isAdmin && (
          <PillButton
            onClick={() => {
              close();
              change((s) => removeDeals(s, [deal.id]), `Deleted ${deal.name}`);
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </PillButton>
        )}
      </div>

      {sheet && (
        <ActionOutputModal
          title={sheet.title}
          content={sheet.content}
          onClose={() => setSheet(null)}
          notify={notify}
        />
      )}
    </div>
  );
}

export function QuickAdd({
  label,
  placeholder,
  onAdd,
}: {
  label: string;
  placeholder: string;
  onAdd: (text: string) => void;
}) {
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const text = String(new FormData(form).get("text") ?? "").trim();
        if (!text) return;
        onAdd(text);
        form.reset();
      }}
    >
      <input
        name="text"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={500}
        className={`${inputClass} px-4`}
      />
      <PillButton solid type="submit">
        Add
      </PillButton>
    </form>
  );
}

/* ----------------------------------------------------------- Other records */

/** Finds records across all custom objects that link back to `record.id` via relation fields. */
function findBacklinks(
  state: CrmState,
  record: ObjectRecord,
): { object: CrmState["objects"][number]; records: ObjectRecord[] }[] {
  const groups: { object: CrmState["objects"][number]; records: ObjectRecord[] }[] = [];
  for (const obj of state.objects) {
    const relFields = obj.fields.filter(
      (f) => f.type === "relation" && (!f.targetObject || f.targetObject === record.object),
    );
    const matches = state.records.filter((r) => {
      if (r.id === record.id || r.object !== obj.id) return false;
      for (const f of relFields) {
        const ref = r.relations?.[f.id] ?? r.values[f.id];
        if (Array.isArray(ref) && ref.includes(record.id)) return true;
        if (ref === record.id) return true;
      }
      // Also check any untyped relations entry pointing to this record id
      if (r.relations) {
        for (const v of Object.values(r.relations)) {
          if (Array.isArray(v) && v.includes(record.id)) return true;
          if (v === record.id) return true;
        }
      }
      return false;
    });
    if (matches.length) groups.push({ object: obj, records: matches });
  }
  return groups;
}

export function RecordPanel({
  record,
  config,
  state,
  change,
  notify,
  files,
  openDeal,
  openRecord,
  openNew,
  close,
}: PanelProps & { record: ObjectRecord }) {
  const [sheet, setSheet] = useState<{ title: string; content: string } | null>(
    null,
  );
  const object = state.objects.find((o) => o.id === record.object);
  if (!object) return null;
  const cur = state.settings?.currency ?? "USD";
  const source = objectSource(state, config, object);
  const person = state.deals.find((d) => d.id === record.dealId);
  const title = titleOf(source, record, state);
  const people =
    object.id === COMPANIES
      ? state.deals.filter(
          (d) =>
            companyKey(d.company) === companyKey(record.values.name) ||
            (d.companyIds ?? []).includes(record.id),
        )
      : [];
  const backlinks = findBacklinks(state, record);
  const recordActions: RecordActionDef[] = (config.recordActions ?? []).filter(
    (a) => a.objectId === object.id,
  );

  const onOpenRelation = (targetObject: string | undefined, id: string) => {
    if (targetObject === "deals") openDeal(id);
    else openRecord(id);
  };

  function runRecordAction(action: RecordActionDef) {
    const result: { sheet: { title: string; content: string } | null } = {
      sheet: null,
    };
    change((s) => {
      const currentRecord =
        s.records.find((r) => r.id === record.id) ?? record;
      const raw = action.run(currentRecord, s) as ActionReturn;
      const { state: nextState, sheet: explicitSheet } =
        normalizeActionResult(raw);
      const nextRecord =
        nextState.records.find((r) => r.id === record.id) ?? currentRecord;
      if (explicitSheet) {
        result.sheet = {
          title: explicitSheet.title ?? action.label,
          content: explicitSheet.content,
        };
      } else if (
        nextState === s ||
        /sheet|beo|proposal|summary|quote|prep|invoice|report|card|list|brief|receipt|itinerary/i.test(
          action.label,
        )
      ) {
        result.sheet = {
          title: action.label,
          content: buildRecordSheetText(
            nextRecord,
            action.label,
            nextState,
            config,
          ),
        };
      }
      return nextState;
    }, `Ran ${action.label}`);
    if (result.sheet) {
      setSheet(result.sheet);
    }
  }

  return (
    <div className="p-5 sm:p-6">
      <PanelHead title={title} note={object.single} close={close} />
      {recordActions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {recordActions.map((a) => (
            <PillButton
              key={a.id}
              className="!min-h-9 !text-[12px]"
              onClick={() => runRecordAction(a)}
            >
              {a.label}
            </PillButton>
          ))}
        </div>
      )}
      <div className="mt-5">
        <FieldList
          key={record.id}
          fields={source.fields}
          get={(id) => source.get(record, id)}
          state={state}
          currency={cur}
          onOpenRelation={onOpenRelation}
          onSave={(field, value) => {
            const why = source.refuse?.(record.id, field, value);
            if (why) {
              notify(why);
              return false;
            }
            change((s) => source.set(s, record.id, field, value));
          }}
        />
      </div>
      {object.id === COMPANIES && (
        <section className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold">{cap(config.people)}</h3>
            <PillButton
              aria-label={`Add ${config.person} at ${title}`}
              onClick={() => openNew("deals", { company: title })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </PillButton>
          </div>
          <ul className="mt-2 space-y-2">
            {people.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => openDeal(d.id)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] px-3.5 py-2 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  <Avatar name={d.name} size={30} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {d.name}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatMoney(d.value, cur)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!people.length && (
            <p className="mt-1 text-[13px] text-[var(--c-muted)]">None yet.</p>
          )}
        </section>
      )}
      {backlinks.map(({ object: relObj, records: relRows }) => {
        const relSource = objectSource(state, config, relObj);
        return (
          <section key={relObj.id} className="mt-6">
            <h3 className="text-[14px] font-semibold">
              Linked {relObj.label.toLowerCase()}
              <span className="ml-2 text-[12px] font-normal text-[var(--c-muted)]">
                {relRows.length}
              </span>
            </h3>
            <ul className="mt-2 space-y-2">
              {relRows.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => openRecord(r.id)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] px-3.5 py-2 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <span className="min-w-0 truncate font-medium">
                      {titleOf(relSource, r, state)}
                    </span>
                    {relSource.boardField && (
                      <span className="shrink-0 text-[12px] text-[var(--c-muted)]">
                        {formatValue(
                          relSource.boardField,
                          relSource.get(r, relSource.boardField.id),
                          state,
                          cur,
                        )}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <section className="mt-6">
        <h3 className="mb-2 text-[14px] font-semibold">Files</h3>
        <FileList
          key={record.id}
          owner={record.id}
          name={title}
          state={state}
          change={change}
          notify={notify}
          files={files}
        />
      </section>
      <div className="mt-6 flex gap-2">
        {person && (
          <PillButton
            solid
            className="min-w-0 flex-1"
            onClick={() => openDeal(person.id)}
          >
            <span className="truncate">Open {person.name}</span>
          </PillButton>
        )}
        <PillButton
          onClick={() => {
            close();
            change((s) => removeRecords(s, [record.id]), `Deleted ${title}`);
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </PillButton>
      </div>
      {sheet && (
        <ActionOutputModal
          title={sheet.title}
          content={sheet.content}
          onClose={() => setSheet(null)}
          notify={notify}
        />
      )}
    </div>
  );
}

/* --------------------------------------------------------------------- New */

export function NewPanel({
  single,
  fields,
  start,
  onCreate,
  close,
  state,
  currency,
  onOpenRelation,
}: {
  single: string;
  fields: FieldDef[];
  start: FieldValues;
  onCreate: (values: FieldValues) => void;
  close: () => void;
  state?: CrmState;
  currency?: CurrencyCode;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
}) {
  const [values, setValues] = useState(start);
  const [missing, setMissing] = useState(false);
  // Pressing Enter saves the last box and submits at once
  const latest = useRef(start);
  const [first] = fields;

  return (
    <form
      noValidate
      className="p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const all = latest.current;
        if (!all[first.id]) {
          setMissing(true);
          e.currentTarget
            .querySelector<HTMLElement>("[data-autofocus]")
            ?.focus();
          return;
        }
        onCreate(all);
      }}
    >
      <PanelHead title={`New ${single}`} close={close} />
      <div className="mt-5 space-y-4">
        {fields.map((f, i) => (
          <div key={f.id}>
            <p className="mb-1.5 text-[13px] font-medium">
              {f.label}
              {i === 0 && (
                <span className="font-normal text-[var(--c-muted)]">
                  {" "}
                  (needed)
                </span>
              )}
            </p>
            <FieldInput
              field={f}
              value={values[f.id]}
              autoFocus={i === 0}
              state={state}
              currency={currency}
              onOpenRelation={onOpenRelation}
              onSave={(v) => {
                latest.current = { ...latest.current, [f.id]: v };
                setValues(latest.current);
              }}
            />
            {i === 0 && missing && !values[f.id] && (
              <p role="alert" className="mt-1.5 text-[13px] font-medium">
                Add a {f.label.toLowerCase()} first.
              </p>
            )}
          </div>
        ))}
      </div>
      <PillButton solid type="submit" className="mt-6 w-full">
        Create {single}
      </PillButton>
    </form>
  );
}
