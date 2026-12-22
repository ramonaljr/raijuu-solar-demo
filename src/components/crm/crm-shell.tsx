"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  Archive,
  Boxes,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  FileText,
  LayoutGrid,
  Kanban,
  Layers,
  ListTodo,
  MessageSquare,
  Plug,
  Plus,
  Search,
  Settings as SettingsIcon,
  Tag,
  Users,
  Zap,
} from "lucide-react";
import { CommandMenu, type Command } from "./command-menu";
import { Dashboards } from "./dashboards";
import { DealPanel, NewPanel, RecordPanel } from "./panels";
import { Settings } from "./settings-view";
import { dealSource, newRecord, objectSource, titleOf } from "./sources";
import {
  COMPANIES,
  addDeal,
  addRecord,
  companyStart,
  findCompany,
  formatValue,
  moveDeal,
  newDeal,
} from "./store";
import { Tasks } from "./tasks-view";
import { PillButton, needsReply } from "./ui";
import { useCrm } from "./use-crm";
import {
  Automations,
  Calendar,
  Connections,
  Contacts,
  Inbox,
  Overview,
  Pipeline,
  Records,
  type CrmView,
  type ViewProps,
} from "./views";
import {
  cap,
  themeVars,
  type CrmConfig,
  type CrmProps,
  type FieldValues,
} from "./types";

const FRAME =
  "mx-[calc(50%-min(740px,50vw-0.75rem))] rounded-[calc(var(--c-r)*1.25)] bg-[var(--c-bg)] p-3 text-left font-sans text-[var(--c-ink)] sm:p-4";

type NavItem = { id: CrmView; label: string; icon: typeof Users };

const BEFORE: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "dashboards", label: "Dashboards", icon: ChartColumn },
  { id: "pipeline", label: "Pipeline", icon: Kanban },
];
const AFTER: NavItem[] = [
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "inbox", label: "Inbox", icon: MessageSquare },
  { id: "contacts", label: "Contacts", icon: Users },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "automations", label: "Automations", icon: Zap },
  { id: "connections", label: "Connections", icon: Plug },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

const OBJECT_ICONS = [FileText, Layers, Boxes, Archive, Tag];

const SCREENS: Record<
  Exclude<CrmView, `object:${string}`>,
  (props: ViewProps) => React.ReactNode
> = {
  overview: Overview,
  dashboards: Dashboards,
  pipeline: Pipeline,
  contacts: Contacts,
  tasks: Tasks,
  inbox: Inbox,
  calendar: Calendar,
  automations: Automations,
  connections: Connections,
  settings: Settings,
};

type Panel =
  | { type: "deal" }
  | { type: "record"; id: string }
  | { type: "new"; scope: string; values: FieldValues };

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches("input, textarea, select, [contenteditable]");

export function CrmShell<L extends { id: string }>({
  config,
  leads,
  focusedLeadId,
  onOpenFunnel,
}: CrmProps<L> & { config: CrmConfig<L> }) {
  const [view, setView] = useState<CrmView>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(
    focusedLeadId ?? leads[0]?.id ?? null,
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<{ text: string; undo?: boolean }>();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const samples = useRef(0);
  const timers = useRef<number[]>([]);

  const notify = (text: string) => setNotice({ text });
  const crm = useCrm(
    config,
    leads,
    () =>
      notify(
        "This browser could not save the change. It lasts until you leave.",
      ),
    (names) =>
      notify(
        names.length === 1
          ? `A waiting automation carried on for ${names[0]}`
          : `Waiting automations carried on for ${names.length} ${config.people}`,
      ),
  );
  const { state } = crm;

  const undo = () => {
    if (crm.undo()) notify("Undone");
  };
  const keys = useRef({ undo });
  keys.current = { undo };

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (panel && !el.open) el.showModal();
    if (!panel && el.open) el.close();
    if (panel) el.scrollTop = 0;
    if (panel?.type === "new")
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [panel]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(
      () => setNotice(undefined),
      notice.undo ? 8000 : 5000,
    );
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key === "k") {
        e.preventDefault();
        setPanel(null);
        setSearching((on) => !on);
      } else if (e.key === "z" && !isTyping(e.target)) {
        e.preventDefault();
        keys.current.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!state)
    return (
      <div
        data-crm
        aria-busy="true"
        style={themeVars(config.theme)}
        className={`${FRAME} min-h-[720px]`}
      />
    );

  const { deals } = state;
  const selected = deals.find((d) => d.id === selectedId) ?? deals[0] ?? null;
  const waiting = deals.filter(needsReply).length;
  const objects = state.objects
    .filter((o) => o.id !== COMPANIES)
    .map((o, i): NavItem => ({
      id: `object:${o.id}`,
      label: o.label,
      icon: OBJECT_ICONS[i % OBJECT_ICONS.length],
    }));
  const nav = [
    ...BEFORE,
    ...objects,
    ...AFTER.flatMap((v) =>
      v.id === "contacts"
        ? [
            v,
            {
              id: `object:${COMPANIES}`,
              label: "Companies",
              icon: Building2,
            } as NavItem,
          ]
        : v,
    ),
  ];
  const top = [...BEFORE, ...objects.slice(0, 2), ...AFTER.slice(0, 2)];
  const object = state.objects.find((o) => view === `object:${o.id}`);
  const record =
    panel?.type === "record" && state.records.find((r) => r.id === panel.id);

  const change: ViewProps["change"] = (fn, text) => {
    if (crm.change(fn) && text) setNotice({ text, undo: true });
  };

  function openDeal(id: string) {
    setSelectedId(id);
    setPanel({ type: "deal" });
  }

  function addSample() {
    const n = samples.current++;
    const deal = config.toDeal(config.sample(n, `sample-${Date.now()}-${n}`));
    const [first, second] = state?.stages ?? [];
    change((s) =>
      addDeal(s, { ...deal, stage: first.id, createdAt: Date.now() }),
    );
    setSelectedId(deal.id);
    notify(`${deal.name} just came in`);
    if (!second) return;
    timers.current.push(
      window.setTimeout(() => {
        // Leave it alone if someone already moved or deleted the card
        const moved = crm.change(
          (s) =>
            s.deals.find((d) => d.id === deal.id)?.stage === first.id
              ? moveDeal(s, deal.id, second.id)
              : s,
          { undoable: false },
        );
        if (moved)
          notify(`${deal.name} was scored and moved to ${second.label}`);
      }, 1600),
    );
  }

  const shared: ViewProps = {
    config,
    state,
    deals,
    selected,
    select: setSelectedId,
    openDeal,
    openRecord: (id) => setPanel({ type: "record", id }),
    openNew: (scope, values = {}) => setPanel({ type: "new", scope, values }),
    go: setView,
    change,
    notify,
    files: crm.files,
    addSample,
    reset: () => {
      void crm.reset().then(() => {
        setView("overview");
        setNotice({ text: "Sample data is back", undo: true });
      });
    },
  };
  const close = () => setPanel(null);

  function newPanel(scope: string, values: FieldValues) {
    if (!state) return null;
    const target = state.objects.find((o) => o.id === scope);
    const source = target
      ? objectSource(state, config, target)
      : dealSource(state, config);
    return (
      <NewPanel
        key={scope}
        single={source.single}
        // A form sets the source and the time. By hand, they are rarely known yet.
        fields={source.fields.filter(
          (f) =>
            !f.computed &&
            (target || !["slot", "source", "score"].includes(f.id)),
        )}
        start={
          target?.id === COMPANIES
            ? { ...companyStart(target), ...values }
            : target
              ? values
              : { stage: state.stages[0].id, ...values }
        }
        close={close}
        onCreate={(all) => {
          const same =
            target?.id === COMPANIES &&
            findCompany(state, all[target.fields[0].id]);
          if (same) {
            notify(`You already have ${same.values.name}`);
            setPanel({ type: "record", id: same.id });
          } else if (target) {
            const made = newRecord(target.id, all);
            change((s) => addRecord(s, made), `Added ${source.single}`);
            setPanel({ type: "record", id: made.id });
          } else {
            const made = newDeal(state, all);
            change((s) => addDeal(s, made), `Added ${made.name}`);
            openDeal(made.id);
          }
        }}
      />
    );
  }

  const commands: Command[] = [
    ...nav.map((v) => ({
      id: v.id,
      label: v.label,
      kind: "Screen",
      run: () => setView(v.id),
    })),
    {
      id: "new-deal",
      label: `Add ${config.person}`,
      kind: "Action",
      run: () => shared.openNew("deals"),
    },
    ...state.objects.map((o) => ({
      id: `new-${o.id}`,
      label: `Add ${o.single.toLowerCase()}`,
      kind: "Action",
      run: () => shared.openNew(o.id),
    })),
    ...deals.map((d) => ({
      id: d.id,
      label: d.name,
      kind: cap(config.person),
      text: [d.title, d.company, d.email, d.phone].filter(Boolean).join(" "),
      run: () => openDeal(d.id),
    })),
    ...state.objects.flatMap((o) => {
      const source = objectSource(state, config, o);
      return source.rows.map((r) => ({
        id: r.id,
        label: titleOf(source, r),
        kind: o.single,
        text: source.fields
          .map((f) => formatValue(f, source.get(r, f.id)))
          .join(" "),
        run: () => shared.openRecord(r.id),
      }));
    }),
  ];

  // A deleted record type leaves no screen to show
  const known = object || !view.startsWith("object:");
  const Screen = SCREENS[(known ? view : "overview") as keyof typeof SCREENS];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const noticeBar = (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.text}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-4 rounded-[var(--c-p)] bg-[var(--c-a)] px-5 py-3 text-[14px] font-medium text-[var(--c-a-ink)] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.5)]"
          >
            {notice.text}
            {notice.undo && (
              <button
                type="button"
                onClick={undo}
                className="pointer-events-auto -my-2 min-h-9 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-current"
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div data-crm style={themeVars(config.theme)} className={FRAME}>
        <div className="flex items-center justify-between gap-3">
          <p className="shrink-0 pl-1 text-[17px] font-semibold tracking-[-0.02em]">
            {config.brand}
          </p>
          <nav
            aria-label="CRM"
            className="hidden min-w-0 items-center gap-0.5 lg:flex"
          >
            {top.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-current={view === v.id ? "page" : undefined}
                onClick={() => setView(v.id)}
                className={`${v.id === "dashboards" ? "max-xl:hidden" : ""} relative min-h-10 min-w-0 truncate whitespace-nowrap rounded-[var(--c-p)] px-3 text-[14px] font-medium transition-colors xl:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] ${view === v.id ? "text-[var(--c-dark-ink)]" : "hover:bg-[var(--c-card)]"}`}
              >
                {view === v.id && (
                  <motion.span
                    layoutId="crm-nav"
                    className="absolute inset-0 rounded-[var(--c-p)] bg-[var(--c-dark)]"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="relative">{v.label}</span>
                {v.id === "inbox" && waiting > 0 && (
                  <span className="relative ml-1.5 rounded-full bg-[var(--c-a)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--c-a-ink)]">
                    {waiting}
                    <span className="sr-only"> waiting for a reply</span>
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-[var(--c-p)] bg-[var(--c-card)] px-3 py-1.5 text-[12px] font-medium lg:hidden xl:inline">
              Sample data
            </span>
            <PillButton
              aria-label="Search the CRM"
              aria-keyshortcuts="Meta+K Control+K"
              onClick={() => setSearching(true)}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="max-sm:hidden">Search</span>
              <kbd className="font-sans text-[12px] font-normal text-[var(--c-muted)] max-sm:hidden">
                ⌘K
              </kbd>
            </PillButton>
          </div>
        </div>

        <label className="mt-3 block lg:hidden">
          <span className="sr-only">CRM screen</span>
          <select
            value={view}
            onChange={(e) => setView(e.target.value as CrmView)}
            className="min-h-11 w-full rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] px-4 text-[16px] font-semibold"
          >
            {nav.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 flex gap-4">
          <div className="hidden w-14 shrink-0 lg:block">
            <div className="sticky top-20 flex max-h-[calc(100dvh-6rem)] flex-col items-center gap-1 overflow-y-auto rounded-[max(var(--c-r),var(--c-p))] bg-[var(--c-dark)] py-3 text-[var(--c-dark-ink)]">
              <RailButton
                label={`Add ${config.person}`}
                onClick={() => shared.openNew("deals")}
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </RailButton>
              {nav.map((v) => (
                <RailButton
                  key={v.id}
                  label={v.label}
                  active={view === v.id}
                  onClick={() => setView(v.id)}
                >
                  <v.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </RailButton>
              ))}
              <RailButton label="Open the form" onClick={onOpenFunnel}>
                <ClipboardList
                  className="h-[18px] w-[18px]"
                  aria-hidden="true"
                />
              </RailButton>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              className="min-w-0 flex-1"
              initial={{ opacity: 0, y: 22 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
              }}
              exit={{
                opacity: 0,
                y: -14,
                transition: { duration: 0.18, ease: "easeIn" },
              }}
            >
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-[family-name:var(--c-head)] text-[clamp(1.75rem,3.2vw,2.5rem)] leading-tight tracking-[-0.02em]">
                    {view === "overview"
                      ? `${greeting}, ${config.greetingName}`
                      : nav.find((v) => v.id === view)?.label}
                  </h1>
                  {view === "overview" && (
                    <p className="mt-1 text-[14px] text-[var(--c-muted)]">
                      Here is where your {config.people} stand today.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <PillButton onClick={onOpenFunnel}>
                    Fill in the form
                  </PillButton>
                  <PillButton onClick={addSample}>Sample lead</PillButton>
                  <PillButton
                    solid
                    onClick={() => shared.openNew(object?.id ?? "deals")}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add {object?.single.toLowerCase() ?? config.person}
                  </PillButton>
                </div>
              </div>
              {object ? (
                <Records {...shared} object={object} />
              ) : (
                <Screen {...shared} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {!panel && noticeBar}

        <dialog
          ref={dialog}
          aria-labelledby="crm-panel-title"
          onClose={close}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          className="crm-panel fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[460px] overflow-y-auto overscroll-contain bg-[var(--c-card)] p-0 text-[var(--c-ink)] backdrop:bg-black/45"
        >
          {/* An open panel covers the page, so it shows the notices itself */}
          {panel && noticeBar}
          {panel?.type === "deal" && selected && (
            <DealPanel
              key={selected.id}
              {...shared}
              deal={selected}
              close={close}
              openInbox={() => {
                close();
                setView("inbox");
              }}
            />
          )}
          {record && <RecordPanel {...shared} record={record} close={close} />}
          {panel?.type === "new" && newPanel(panel.scope, panel.values)}
        </dialog>
        <CommandMenu
          open={searching}
          close={() => setSearching(false)}
          commands={commands}
        />
      </div>
    </MotionConfig>
  );
}

function RailButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${active ? "bg-[var(--c-a)] text-[var(--c-a-ink)]" : "hover:bg-white/15"}`}
    >
      {children}
    </button>
  );
}
