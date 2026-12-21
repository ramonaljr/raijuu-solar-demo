"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LayoutDashboard, ListChecks } from "lucide-react";
import {
  FunnelFlow,
  type SubmissionSnapshot,
} from "@/components/funnel/funnel-flow";
import {
  CrmDashboard,
  getQuickReplyAiResponse,
} from "@/components/funnel/crm-dashboard";
import {
  CRM_INITIAL_LEADS,
  CRM_SIMULATED_AD_LEADS,
  CRM_STAGES,
  buildSmsPreview,
  buildWebhookPayload,
  scoreSolarLead,
  type CrmLead,
  type CrmStageId,
} from "@/lib/solvale-data";

type WorkspaceView = "funnel" | "crm";

const STAGE_ORDER: CrmStageId[] = [
  "new-lead",
  "ai-qualified",
  "survey-booked",
  "proposal-sent",
];

export function FunnelWorkspace() {
  const searchParams = useSearchParams();
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  const [activeView, setActiveView] = useState<WorkspaceView>("funnel");
  const [leads, setLeads] = useState<CrmLead[]>(CRM_INITIAL_LEADS);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(
    CRM_INITIAL_LEADS[0].id
  );
  const [userLeadId, setUserLeadId] = useState<string | null>(null);
  const [unreadCrmCount, setUnreadCrmCount] = useState<number>(0);
  const [simIndex, setSimIndex] = useState<number>(0);
  const [simulationToast, setSimulationToast] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (searchParams.get("view") === "crm") {
      setActiveView("crm");
    }
  }, [searchParams]);

  function openView(next: WorkspaceView) {
    setActiveView(next);
    if (next === "crm") {
      setUnreadCrmCount(0);
    }
  }

  function handleLeadSubmitted(snapshot: SubmissionSnapshot) {
    const id = `lead-live-${Date.now()}`;
    const firstName =
      snapshot.answers.fullName.trim().split(/\s+/)[0] || "Homeowner";
    const dealValueUsd = snapshot.estimate.estimatedGrossCostUsd;

    const newLead: CrmLead = {
      id,
      fullName: snapshot.answers.fullName.trim() || "Live Funnel Lead",
      email: snapshot.answers.email.trim() || "lead@example.com",
      phone: snapshot.answers.phone.trim() || "(512) 555-0148",
      zipCode: snapshot.answers.zipCode.trim() || "78746",
      propertyType: snapshot.answers.propertyType,
      stage: "ai-qualified",
      dealValueUsd,
      monthlyBillUsd: snapshot.estimate.monthlyBillUsd,
      score: snapshot.scoring.score,
      tier: snapshot.scoring.tier,
      recommendedSystem: snapshot.scoring.recommendedSystem,
      annualSavingsUsd: snapshot.estimate.estimatedAnnualSavingsUsd,
      source: "Live Funnel Demo",
      assignedRep:
        snapshot.answers.propertyType === "commercial"
          ? "Priya Nair"
          : "Jordan Vance",
      slaLabel:
        snapshot.scoring.slaMinutes <= 2
          ? "2m SLA"
          : `${snapshot.scoring.slaMinutes}m SLA`,
      tags: ["live-submission", snapshot.scoring.tier.toLowerCase()],
      createdLabel: "Just now",
      isUserSubmitted: true,
      messages: [
        {
          id: `${id}-sys`,
          sender: "system",
          author: "GHL Workflow",
          text: `New funnel lead ${firstName} captured · AI scored ${snapshot.scoring.score}/100 (${snapshot.scoring.tier}) · Routed to ${snapshot.scoring.routingQueue}.`,
          timestamp: "Just now",
        },
        {
          id: `${id}-ai`,
          sender: "ai",
          author: "Maya · Solvale AI",
          text: snapshot.sms.body,
          timestamp: snapshot.sms.timing,
        },
      ],
      payload: snapshot.payload,
      sms: snapshot.sms,
      scoring: snapshot.scoring,
    };

    setLeads((prev) => [newLead, ...prev]);
    setSelectedLeadId(id);
    setUserLeadId(id);
    setUnreadCrmCount((c) => c + 1);
    setSimulationToast(
      `Synced ${newLead.fullName} ($${dealValueUsd.toLocaleString("en-US")}) into AI Qualified pipeline.`
    );
  }

  function handleSlotBooked(slotLabel: string) {
    if (!userLeadId) return;
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== userLeadId) return lead;
        return {
          ...lead,
          stage: "survey-booked",
          bookedSlot: slotLabel,
          messages: [
            ...lead.messages,
            {
              id: `${lead.id}-book-${Date.now()}`,
              sender: "system",
              author: "Calendar Sync",
              text: `15-min LiDAR design call booked for ${slotLabel}. Stage auto-moved to Survey Booked.`,
              timestamp: "Just now",
            },
          ],
        };
      })
    );
    setUnreadCrmCount((c) => c + 1);
  }

  function handleAdvanceStage(leadId: string) {
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        const idx = STAGE_ORDER.indexOf(lead.stage);
        if (idx < 0 || idx >= STAGE_ORDER.length - 1) return lead;
        const nextStage = STAGE_ORDER[idx + 1];
        const nextLabel =
          CRM_STAGES.find((s) => s.id === nextStage)?.label ?? nextStage;
        return {
          ...lead,
          stage: nextStage,
          messages: [
            ...lead.messages,
            {
              id: `${lead.id}-stage-${Date.now()}`,
              sender: "system",
              author: "Pipeline Automation",
              text: `Opportunity moved manually to "${nextLabel}".`,
              timestamp: "Just now",
            },
          ],
        };
      })
    );
  }

  function handleSimulateAdLead() {
    const preset = CRM_SIMULATED_AD_LEADS[simIndex % CRM_SIMULATED_AD_LEADS.length];
    setSimIndex((n) => n + 1);

    const id = `lead-sim-${Date.now()}`;
    const scoring = scoreSolarLead(preset.answers);
    const payload = buildWebhookPayload(preset.answers, scoring);
    const sms = buildSmsPreview(preset.answers, scoring);

    const incomingLead: CrmLead = {
      id,
      fullName: preset.answers.fullName,
      email: preset.answers.email,
      phone: preset.answers.phone,
      zipCode: preset.answers.zipCode,
      propertyType: preset.answers.propertyType,
      stage: "new-lead",
      dealValueUsd: preset.dealValueUsd,
      monthlyBillUsd: preset.monthlyBillUsd,
      score: scoring.score,
      tier: scoring.tier,
      recommendedSystem: scoring.recommendedSystem,
      annualSavingsUsd: scoring.estimatedAnnualSavingsUsd,
      source: preset.source,
      assignedRep: preset.assignedRep,
      slaLabel: scoring.slaMinutes <= 2 ? "2m SLA" : `${scoring.slaMinutes}m SLA`,
      tags: preset.tags,
      createdLabel: "Just now",
      messages: [
        {
          id: `${id}-sys`,
          sender: "system",
          author: "GHL Webhook",
          text: `Incoming ${preset.source} lead captured · Scoring via AI...`,
          timestamp: "Just now",
        },
        {
          id: `${id}-ai`,
          sender: "ai",
          author: "Maya · Solvale AI",
          text: sms.body,
          timestamp: sms.timing,
        },
      ],
      payload,
      sms,
      scoring,
    };

    setLeads((prev) => [incomingLead, ...prev]);
    setSelectedLeadId(id);
    setSimulationToast(
      `Incoming ${preset.source} lead: ${preset.answers.fullName} → Scoring via AI...`
    );

    const promote = () => {
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === id
            ? {
                ...lead,
                stage: "ai-qualified",
                messages: lead.messages.map((m) =>
                  m.id === `${id}-sys`
                    ? {
                        ...m,
                        text: `AI scored ${scoring.score}/100 (${scoring.tier}) · Auto-promoted to AI Qualified & SMS dispatched in 38s.`,
                      }
                    : m
                ),
              }
            : lead
        )
      );
      setSimulationToast(
        `${preset.answers.fullName} scored ${scoring.score}/100 (${scoring.tier}) → moved to AI Qualified & SMS sent!`
      );
    };

    if (prefersReducedMotion) {
      promote();
    } else {
      window.setTimeout(promote, 1200);
    }
  }

  function handleSendQuickReply(leadId: string, userText: string) {
    const aiText = getQuickReplyAiResponse(userText);
    const ts = Date.now();

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        const firstName = lead.fullName.trim().split(/\s+/)[0] || "Lead";
        return {
          ...lead,
          messages: [
            ...lead.messages,
            {
              id: `${leadId}-u-${ts}`,
              sender: "lead",
              author: firstName,
              text: userText,
              timestamp: "Just now",
            },
          ],
        };
      })
    );

    const appendAi = () => {
      setLeads((prev) =>
        prev.map((lead) => {
          if (lead.id !== leadId) return lead;
          return {
            ...lead,
            messages: [
              ...lead.messages,
              {
                id: `${leadId}-a-${ts}`,
                sender: "ai",
                author: "Maya · Solvale AI",
                text: aiText,
                timestamp: "Auto-reply · 1s",
              },
            ],
          };
        })
      );
    };

    if (prefersReducedMotion) {
      appendAi();
    } else {
      window.setTimeout(appendAi, 750);
    }
  }

  return (
    <div className="space-y-8">
      {/* Perspective Switcher: Customer Funnel vs. GHL CRM Dashboard */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div
          role="tablist"
          aria-label="Switch between customer funnel and CRM dashboard"
          className="inline-flex rounded-xl border border-white/15 bg-obsidian-elevated p-1.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.65)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "funnel"}
            onClick={() => openView("funnel")}
            className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:px-5 sm:text-sm ${
              activeView === "funnel"
                ? "text-obsidian"
                : "text-white/75 hover:text-white"
            }`}
          >
            {activeView === "funnel" && (
              <motion.span
                layoutId="workspace-view-pill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-mint"
              />
            )}
            <ListChecks className="relative z-10 h-4 w-4" aria-hidden="true" />
            <span className="relative z-10">Customer Funnel</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "crm"}
            onClick={() => openView("crm")}
            className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:px-5 sm:text-sm ${
              activeView === "crm"
                ? "text-obsidian"
                : "text-white/75 hover:text-white"
            }`}
          >
            {activeView === "crm" && (
              <motion.span
                layoutId="workspace-view-pill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-mint"
              />
            )}
            <LayoutDashboard
              className="relative z-10 h-4 w-4"
              aria-hidden="true"
            />
            <span className="relative z-10">GHL CRM Dashboard</span>
            {unreadCrmCount > 0 && activeView !== "crm" && (
              <span className="relative z-10 rounded-full bg-mint px-2 py-0.5 font-mono text-[10px] font-bold text-obsidian tabular-nums">
                +{unreadCrmCount} New
              </span>
            )}
          </button>
        </div>

        <p className="max-w-xl text-xs text-white/60 sm:text-[13px]">
          <span className="font-semibold text-white/85">Customer Funnel</span> =
          what ad clicks see to qualify &amp; book.{" "}
          <span className="font-semibold text-mint">GHL CRM Dashboard</span> =
          where every lead lands for pipeline tracking, 2-way SMS &amp;
          automation.
        </p>
      </div>

      {/* Active Workspace */}
      <AnimatePresence mode="wait">
        {activeView === "funnel" ? (
          <motion.div
            key="view-funnel"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.24 }}
            className="mx-auto max-w-5xl"
          >
            <FunnelFlow
              onLeadSubmitted={handleLeadSubmitted}
              onSlotBooked={handleSlotBooked}
              onOpenCrm={() => openView("crm")}
            />
          </motion.div>
        ) : (
          <motion.div
            key="view-crm"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.24 }}
            className="mx-auto max-w-7xl"
          >
            <CrmDashboard
              leads={leads}
              selectedLeadId={selectedLeadId}
              onSelectLead={setSelectedLeadId}
              onAdvanceStage={handleAdvanceStage}
              onSimulateAdLead={handleSimulateAdLead}
              onSendQuickReply={handleSendQuickReply}
              onOpenCustomerFunnel={() => openView("funnel")}
              simulationToast={simulationToast}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
