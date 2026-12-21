"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Kanban,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Sparkles,
  UserCheck,
  Webhook,
  Workflow,
  Zap,
} from "lucide-react";
import { AutomationTrace } from "@/components/funnel/automation-trace";
import {
  CRM_STAGES,
  type CrmLead,
  type CrmStageId,
} from "@/lib/solvale-data";

type CrmSubTab = "pipeline" | "conversations" | "automations";

interface CrmDashboardProps {
  leads: CrmLead[];
  selectedLeadId: string;
  onSelectLead: (leadId: string) => void;
  onAdvanceStage: (leadId: string) => void;
  onSimulateAdLead: () => void;
  onSendQuickReply: (leadId: string, text: string) => void;
  onOpenCustomerFunnel: () => void;
  simulationToast: string | null;
}

const STAGE_ORDER: CrmStageId[] = [
  "new-lead",
  "ai-qualified",
  "survey-booked",
  "proposal-sent",
];

const QUICK_REPLIES = [
  {
    label: "Yes, send tomorrow's slots",
    aiResponse:
      "Awesome—I've held 10:30 AM and 1:30 PM CT tomorrow for a 15-min LiDAR shade walkthrough. I also moved your file to Priority Review.",
  },
  {
    label: "Does this include battery backup?",
    aiResponse:
      "Yes! Every quote pairs your array with a cobalt-free 15–30 kWh LFP basalt stack with automatic sub-20 ms blackout cutover included.",
  },
  {
    label: "Can we review cash vs. financing?",
    aiResponse:
      "Of course—our proposal breaks down cash, 0% dealer-fee financing, and the illustrative 30% federal credit side by side with zero hidden markups.",
  },
] as const;

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function CrmDashboard({
  leads,
  selectedLeadId,
  onSelectLead,
  onAdvanceStage,
  onSimulateAdLead,
  onSendQuickReply,
  onOpenCustomerFunnel,
  simulationToast,
}: CrmDashboardProps) {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [subTab, setSubTab] = useState<CrmSubTab>("pipeline");

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selectedLeadId) ?? leads[0],
    [leads, selectedLeadId]
  );

  // Live computed KPIs
  const totalPipelineUsd = useMemo(
    () => leads.reduce((sum, l) => sum + l.dealValueUsd, 0),
    [leads]
  );
  const qualifiedCount = useMemo(
    () => leads.filter((l) => l.tier === "Hot" || l.score >= 70).length,
    [leads]
  );
  const bookedCount = useMemo(
    () =>
      leads.filter(
        (l) => l.stage === "survey-booked" || l.stage === "proposal-sent"
      ).length,
    [leads]
  );

  const nextStageIdx = selectedLead
    ? STAGE_ORDER.indexOf(selectedLead.stage) + 1
    : -1;
  const nextStageMeta =
    nextStageIdx > 0 && nextStageIdx < STAGE_ORDER.length
      ? CRM_STAGES.find((s) => s.id === STAGE_ORDER[nextStageIdx])
      : null;

  const firstName = selectedLead
    ? selectedLead.fullName.trim().split(/\s+/)[0] || "there"
    : "there";

  return (
    <div className="space-y-6">
      {/* Top CRM Command Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/12 bg-obsidian-elevated p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.15em] text-mint">
            <span
              className="h-2 w-2 rounded-[2px] bg-mint motion-safe:animate-pulse"
              aria-hidden="true"
            />
            Solvale Solar · GHL Command Center (Simulated)
          </div>
          <h2 className="mt-1.5 text-xl font-semibold tracking-[-0.025em] text-white sm:text-2xl">
            Live CRM Pipeline &amp; Automation Hub
          </h2>
          <p className="mt-1 text-xs text-white/60">
            This is what the business owner sees after a prospect completes your
            ad funnel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSimulateAdLead}
            className="inline-flex items-center gap-2 rounded-[4px] bg-mint px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-obsidian transition-colors hover:bg-mint-hover"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
            Simulate Incoming Ad Lead
          </button>
          <button
            type="button"
            onClick={onOpenCustomerFunnel}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 bg-obsidian px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-white/85 transition-colors hover:border-white/35 hover:text-white"
          >
            Open Customer Funnel
          </button>
        </div>
      </div>

      {/* Live Toast Feedback */}
      <AnimatePresence>
        {simulationToast && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 rounded-xl border border-mint/45 bg-forest px-4 py-3 text-xs font-medium text-white shadow-[0_14px_34px_-16px_rgba(1,240,145,0.4)]"
          >
            <Zap className="h-4 w-4 shrink-0 text-mint" aria-hidden="true" />
            <span>{simulationToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4-Card Live KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-white/12 bg-obsidian-elevated p-4 sm:p-5">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
            Active Pipeline
          </span>
          <span className="mt-1.5 block font-mono text-2xl font-semibold tracking-[-0.02em] text-white tabular-nums sm:text-3xl">
            {formatUsd(totalPipelineUsd)}
          </span>
          <span className="mt-1 block text-xs text-white/50">
            {leads.length} open opportunities
          </span>
        </div>

        <div className="rounded-xl border border-mint/25 bg-forest/55 p-4 sm:p-5">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-white/70">
            Avg. Speed-to-Lead
          </span>
          <span className="mt-1.5 block font-mono text-2xl font-semibold tracking-[-0.02em] text-mint tabular-nums sm:text-3xl">
            38 sec
          </span>
          <span className="mt-1 block text-xs text-white/70">
            AI SMS concierge SLA
          </span>
        </div>

        <div className="rounded-xl border border-white/12 bg-obsidian-elevated p-4 sm:p-5">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
            Hot / Qualified Leads
          </span>
          <span className="mt-1.5 block font-mono text-2xl font-semibold tracking-[-0.02em] text-white tabular-nums sm:text-3xl">
            {qualifiedCount}
            <span className="ml-1.5 text-sm font-medium text-mint">
              ({Math.round((qualifiedCount / Math.max(1, leads.length)) * 100)}%)
            </span>
          </span>
          <span className="mt-1 block text-xs text-white/50">
            Score 70+ auto-routed
          </span>
        </div>

        <div className="rounded-xl border border-white/12 bg-obsidian-elevated p-4 sm:p-5">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
            Site Surveys Booked
          </span>
          <span className="mt-1.5 block font-mono text-2xl font-semibold tracking-[-0.02em] text-white tabular-nums sm:text-3xl">
            {bookedCount}
          </span>
          <span className="mt-1 block text-xs text-white/50">
            Survey + Proposal stages
          </span>
        </div>
      </div>

      {/* CRM Sub-Tab Switcher */}
      <div
        role="tablist"
        aria-label="CRM dashboard sections"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-white/12 bg-obsidian-elevated p-1"
      >
        {(
          [
            { id: "pipeline", label: "Opportunities", icon: Kanban },
            { id: "conversations", label: "Conversations", icon: MessageSquare },
            { id: "automations", label: "Automations", icon: Workflow },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                active ? "text-obsidian" : "text-white/70 hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="crm-subtab-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-mint"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-Tab Views */}
      <AnimatePresence mode="wait">
        {subTab === "pipeline" && (
          <motion.div
            key="pipeline"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-6"
          >
            {/* 4-Column Kanban Pipeline */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {CRM_STAGES.map((stage) => {
                const stageLeads = leads.filter((l) => l.stage === stage.id);
                const stageTotal = stageLeads.reduce(
                  (sum, l) => sum + l.dealValueUsd,
                  0
                );

                return (
                  <div
                    key={stage.id}
                    className="flex flex-col rounded-2xl border border-white/12 bg-obsidian-elevated/80 p-3.5"
                  >
                    <div className="mb-3 flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-[2px] ${stage.accentClass}`}
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-semibold text-white">
                            {stage.label}
                          </h3>
                          <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/80 tabular-nums">
                            {stageLeads.length}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-white/50">
                          {stage.description}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-mint tabular-nums">
                        {formatUsd(stageTotal)}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5">
                      {stageLeads.length === 0 ? (
                        <div className="flex min-h-[110px] items-center justify-center rounded-xl border border-dashed border-white/12 px-3 text-center text-xs text-white/40">
                          No deals in this stage
                        </div>
                      ) : (
                        stageLeads.map((lead) => {
                          const isSelected = selectedLead?.id === lead.id;
                          return (
                            <motion.button
                              key={lead.id}
                              type="button"
                              layout={!prefersReducedMotion}
                              onClick={() => onSelectLead(lead.id)}
                              className={`flex w-full cursor-pointer flex-col rounded-xl border p-3.5 text-left transition-all ${
                                isSelected
                                  ? "border-mint bg-forest/45 shadow-[0_12px_30px_-14px_rgba(1,240,145,0.35)]"
                                  : "border-white/10 bg-obsidian hover:border-white/25"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] tabular-nums ${
                                    lead.tier === "Hot"
                                      ? "bg-mint text-obsidian"
                                      : "bg-white/12 text-white/85"
                                  }`}
                                >
                                  {lead.score} · {lead.tier}
                                </span>
                                <span className="font-mono text-xs font-semibold text-white tabular-nums">
                                  {formatUsd(lead.dealValueUsd)}
                                </span>
                              </div>

                              <p className="mt-2.5 text-sm font-semibold leading-snug text-white">
                                {lead.fullName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-white/60">
                                {lead.recommendedSystem} · ZIP {lead.zipCode}
                              </p>

                              {lead.isUserSubmitted && (
                                <span className="mt-2 inline-flex self-start rounded-[3px] bg-mint/20 px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-mint">
                                  Live Submission
                                </span>
                              )}

                              <div className="mt-3 flex flex-wrap gap-1">
                                {lead.tags.slice(0, 2).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-[4px] border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[9.5px] text-white/65"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>

                              <div className="mt-2.5 flex items-center justify-between border-t border-white/8 pt-2 font-mono text-[10px] text-white/45">
                                <span>{lead.source}</span>
                                <span>{lead.createdLabel}</span>
                              </div>
                            </motion.button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Lead Inspector Panel */}
            {selectedLead && (
              <div className="rounded-2xl border border-mint/30 bg-obsidian-elevated p-5 sm:p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-mint px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-obsidian tabular-nums">
                        Score {selectedLead.score} / 100 · {selectedLead.tier}
                      </span>
                      <span className="rounded-full border border-white/15 bg-obsidian px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/80">
                        {selectedLead.slaLabel}
                      </span>
                      {selectedLead.isUserSubmitted && (
                        <span className="rounded-full border border-mint/40 bg-forest px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-mint">
                          Your Funnel Lead
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
                        {selectedLead.fullName}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/65">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                          {selectedLead.email}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <Phone className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                          {selectedLead.phone}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                          ZIP {selectedLead.zipCode}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                          Rep: {selectedLead.assignedRep}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedLead.scoring.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-obsidian px-2.5 py-1 text-[11px] text-white/80"
                        >
                          <Sparkles className="h-3 w-3 text-mint" aria-hidden="true" />
                          {reason}
                        </span>
                      ))}
                    </div>

                    {selectedLead.bookedSlot && (
                      <div className="inline-flex items-center gap-2 rounded-lg border border-mint/30 bg-forest/50 px-3 py-1.5 text-xs text-white">
                        <Calendar className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                        Booked call: <span className="font-semibold text-mint">{selectedLead.bookedSlot}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    {nextStageMeta ? (
                      <button
                        type="button"
                        onClick={() => onAdvanceStage(selectedLead.id)}
                        className="inline-flex items-center gap-2 rounded-[4px] bg-mint px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-obsidian transition-colors hover:bg-mint-hover"
                      >
                        <span>Advance to {nextStageMeta.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-mint/40 bg-forest/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-mint">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Proposal Active
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setSubTab("conversations")}
                      className="inline-flex items-center gap-2 rounded-[4px] border border-white/15 bg-obsidian px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-white/85 transition-colors hover:border-mint/50 hover:text-mint"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Open SMS Thread
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {subTab === "conversations" && (
          <motion.div
            key="conversations"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid overflow-hidden rounded-2xl border border-white/12 bg-obsidian-elevated lg:grid-cols-12"
          >
            {/* Thread List */}
            <div className="border-b border-white/12 lg:col-span-4 lg:border-b-0 lg:border-r">
              <div className="border-b border-white/10 px-4 py-3.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-mint">
                  2-Way SMS Inbox ({leads.length})
                </p>
              </div>
              <div className="max-h-[460px] divide-y divide-white/8 overflow-y-auto">
                {leads.map((lead) => {
                  const isActive = lead.id === selectedLead?.id;
                  const lastMsg = lead.messages[lead.messages.length - 1];
                  return (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => onSelectLead(lead.id)}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        isActive ? "bg-forest/45" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          lead.isUserSubmitted || isActive
                            ? "bg-mint"
                            : "bg-white/25"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {lead.fullName}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-white/45">
                            {lead.createdLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-white/60">
                          {lastMsg?.text ?? "No messages yet"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active SMS Thread Window */}
            {selectedLead && (
              <div className="flex flex-col lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-5 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {selectedLead.fullName}
                    </p>
                    <p className="font-mono text-[11px] text-white/55 tabular-nums">
                      {selectedLead.phone} · {selectedLead.recommendedSystem}
                    </p>
                  </div>
                  <span className="rounded-full border border-mint/35 bg-forest/50 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-mint">
                    AI Concierge Active
                  </span>
                </div>

                <div className="flex-1 space-y-3 bg-obsidian/60 p-5 sm:min-h-[300px]">
                  {selectedLead.messages.map((msg) => {
                    if (msg.sender === "system") {
                      return (
                        <div
                          key={msg.id}
                          className="mx-auto max-w-lg rounded-lg border border-white/10 bg-obsidian-elevated px-3.5 py-2 text-center font-mono text-[10.5px] text-white/60"
                        >
                          {msg.text}
                        </div>
                      );
                    }
                    const isLead = msg.sender === "lead";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isLead ? "items-start" : "items-end"
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed sm:max-w-[75%] ${
                            isLead
                              ? "rounded-tl-sm border border-white/12 bg-obsidian-elevated text-white"
                              : "rounded-tr-sm border border-mint/30 bg-forest text-white"
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="mt-1 px-1 font-mono text-[10px] text-white/40">
                          {msg.author} · {msg.timestamp}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Quick-Reply Simulation Chips */}
                <div className="border-t border-white/12 bg-obsidian-elevated p-4 sm:p-5">
                  <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
                    <Send className="h-3 w-3 text-mint" aria-hidden="true" />
                    Simulate Homeowner Reply (Triggers Live AI Response)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_REPLIES.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() =>
                          onSendQuickReply(selectedLead.id, chip.label)
                        }
                        className="rounded-full border border-white/15 bg-obsidian px-3.5 py-1.5 text-xs font-medium text-white/85 transition-colors hover:border-mint hover:text-mint"
                      >
                        &ldquo;{chip.label}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {subTab === "automations" && selectedLead && (
          <motion.div
            key="automations"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-6"
          >
            {/* 5-Node Visual Automation Workflow Canvas */}
            <div className="rounded-2xl border border-white/12 bg-obsidian-elevated p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-mint">
                    Active Workflow · Selected Lead
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-white">
                    {selectedLead.fullName} — Automated Routing Graph
                  </h3>
                </div>
                <span className="rounded-full border border-mint/35 bg-forest/50 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-mint">
                  All 5 Nodes Executed
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-5">
                {[
                  {
                    step: "01",
                    title: "Funnel Webhook",
                    detail: "POST event received",
                    icon: Webhook,
                  },
                  {
                    step: "02",
                    title: "AI Lead Scoring",
                    detail: `${selectedLead.score}/100 · ${selectedLead.tier}`,
                    icon: Sparkles,
                  },
                  {
                    step: "03",
                    title: "GHL Pipeline Upsert",
                    detail: selectedLead.stage.replace("-", " "),
                    icon: Kanban,
                  },
                  {
                    step: "04",
                    title: "Slack #hot-leads",
                    detail: `Assigned ${selectedLead.assignedRep.split(" ")[0]}`,
                    icon: Zap,
                  },
                  {
                    step: "05",
                    title: "Twilio <60s SMS",
                    detail: selectedLead.sms.timing,
                    icon: MessageSquare,
                  },
                ].map((node, idx) => {
                  const Icon = node.icon;
                  return (
                    <div
                      key={node.step}
                      className="relative flex flex-col justify-between rounded-xl border border-mint/30 bg-obsidian p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-mint text-obsidian">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[10px] text-mint">
                          {node.step}
                        </span>
                      </div>
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-white">
                          {node.title}
                        </p>
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-white/60">
                          {node.detail}
                        </p>
                      </div>
                      {idx < 4 && (
                        <ChevronRight
                          aria-hidden="true"
                          className="absolute -right-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border border-mint/40 bg-obsidian text-mint md:block"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Replayable Automation Trace & JSON Inspector */}
            <AutomationTrace
              payload={selectedLead.payload}
              sms={selectedLead.sms}
              scoring={selectedLead.scoring}
              firstName={firstName}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function getQuickReplyAiResponse(userText: string): string {
  const match = QUICK_REPLIES.find((r) => r.label === userText);
  return (
    match?.aiResponse ??
    "Got it—I logged your reply in GoHighLevel and notified your assigned solar designer for follow-up."
  );
}
