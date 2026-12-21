"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  CalendarDays,
  ClipboardList,
  LayoutGrid,
  Kanban,
  MessageSquare,
  Plug,
  Plus,
  Users,
  Zap,
} from "lucide-react";
import { PillButton, needsReply } from "./ui";
import {
  Automations,
  Calendar,
  Connections,
  Contacts,
  DealPanel,
  Inbox,
  Overview,
  Pipeline,
  type CrmView,
  type ViewProps,
} from "./views";
import {
  themeVars,
  type CrmConfig,
  type CrmProps,
  type MessageRole,
} from "./types";

const VIEWS: { id: CrmView; label: string; icon: typeof Users }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "pipeline", label: "Pipeline", icon: Kanban },
  { id: "contacts", label: "Contacts", icon: Users },
  { id: "inbox", label: "Inbox", icon: MessageSquare },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "automations", label: "Automations", icon: Zap },
  { id: "connections", label: "Connections", icon: Plug },
];

const SCREENS: Record<CrmView, (props: ViewProps) => React.ReactNode> = {
  overview: Overview,
  pipeline: Pipeline,
  contacts: Contacts,
  inbox: Inbox,
  calendar: Calendar,
  automations: Automations,
  connections: Connections,
};

export function CrmShell<L extends { id: string }>({
  config,
  leads,
  setLeads,
  focusedLeadId,
  onOpenFunnel,
}: CrmProps<L> & { config: CrmConfig<L> }) {
  const [view, setView] = useState<CrmView>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(
    focusedLeadId ?? leads[0]?.id ?? null,
  );
  const [panel, setPanel] = useState(false);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement | null>(null);
  const samples = useRef(0);
  const timers = useRef<number[]>([]);

  const deals = useMemo(() => leads.map(config.toDeal), [leads, config]);
  const selected = deals.find((d) => d.id === selectedId) ?? deals[0] ?? null;
  const waiting = deals.filter(needsReply).length;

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
  }, [panel]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const update = (id: string, change: (lead: L) => L) =>
    setLeads((prev) => prev.map((l) => (l.id === id ? change(l) : l)));

  function move(id: string, stage: string) {
    update(id, (l) =>
      config.toDeal(l).stage === stage ? l : config.move(l, stage),
    );
  }

  function say(id: string, role: MessageRole, text: string) {
    update(id, (l) => config.addMessage(l, role, text));
  }

  function addSample() {
    const n = samples.current++;
    const id = `sample-${Date.now()}-${n}`;
    const lead = config.sample(n, id);
    const [first, second] = config.stages;
    const name = config.toDeal(lead).name;
    setLeads((prev) => [lead, ...prev]);
    setSelectedId(id);
    setNotice(`${name} just came in`);
    timers.current.push(
      window.setTimeout(() => {
        // Leave it alone if someone already moved the card
        update(id, (l) =>
          config.toDeal(l).stage === first.id ? config.move(l, second.id) : l,
        );
        setNotice(`${name} was scored and moved to ${second.label}`);
      }, 1600),
    );
  }

  const Screen = SCREENS[view];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-crm
        style={themeVars(config.theme)}
        className="mx-[calc(50%-min(740px,50vw-0.75rem))] rounded-[calc(var(--c-r)*1.25)] bg-[var(--c-bg)] p-3 text-left font-sans text-[var(--c-ink)] sm:p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="shrink-0 pl-1 text-[17px] font-semibold tracking-[-0.02em]">
            {config.brand}
          </p>
          <nav aria-label="CRM" className="hidden items-center gap-1 lg:flex">
            {VIEWS.slice(0, 5).map((v) => (
              <button
                key={v.id}
                type="button"
                aria-current={view === v.id ? "page" : undefined}
                onClick={() => setView(v.id)}
                className={`relative min-h-10 rounded-[var(--c-p)] px-4 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] ${view === v.id ? "text-[var(--c-dark-ink)]" : "hover:bg-[var(--c-card)]"}`}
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
          <span className="shrink-0 rounded-[var(--c-p)] bg-[var(--c-card)] px-3 py-1.5 text-[12px] font-medium">
            Sample data
          </span>
        </div>

        <label className="mt-3 block lg:hidden">
          <span className="sr-only">CRM screen</span>
          <select
            value={view}
            onChange={(e) => setView(e.target.value as CrmView)}
            className="min-h-11 w-full rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] px-4 text-[16px] font-semibold"
          >
            {VIEWS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 flex gap-4">
          <div className="hidden w-14 shrink-0 lg:block">
            <div className="sticky top-20 flex flex-col items-center gap-2 rounded-[max(var(--c-r),var(--c-p))] bg-[var(--c-dark)] py-3 text-[var(--c-dark-ink)]">
              <RailButton label="Add a sample lead" onClick={addSample}>
                <Plus className="h-5 w-5" aria-hidden="true" />
              </RailButton>
              {VIEWS.map((v) => (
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
                      : VIEWS.find((v) => v.id === view)?.label}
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
                  <PillButton solid onClick={addSample}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Sample lead
                  </PillButton>
                </div>
              </div>
              <Screen
                config={config}
                deals={deals}
                selected={selected}
                select={setSelectedId}
                openDeal={(id) => {
                  setSelectedId(id);
                  setPanel(true);
                }}
                go={setView}
                move={move}
                say={say}
                addSample={addSample}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4"
        >
          <AnimatePresence mode="wait">
            {notice && (
              <motion.p
                key={notice}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[var(--c-p)] bg-[var(--c-a)] px-5 py-3 text-[14px] font-medium text-[var(--c-a-ink)] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.5)]"
              >
                {notice}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <dialog
          ref={dialog}
          aria-labelledby="crm-deal-title"
          onClose={() => setPanel(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPanel(false);
          }}
          className="crm-panel fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[460px] overflow-y-auto overscroll-contain bg-[var(--c-card)] p-0 text-[var(--c-ink)] backdrop:bg-black/45"
        >
          {selected && (
            <DealPanel
              deal={selected}
              config={config}
              move={move}
              close={() => setPanel(false)}
              openInbox={() => {
                setPanel(false);
                setView("inbox");
              }}
            />
          )}
        </dialog>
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
