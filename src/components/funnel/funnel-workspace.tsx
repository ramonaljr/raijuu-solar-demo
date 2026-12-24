"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LayoutDashboard, ListChecks } from "lucide-react";
import {
  FunnelFlow,
  type SubmissionSnapshot,
} from "@/components/funnel/funnel-flow";
import { CrmDashboard } from "@/components/funnel/crm-dashboard";
import { ingestLiveLead } from "@/components/crm/adapters";
import { CRM_INITIAL_LEADS, type CrmLead } from "@/lib/solvale-data";

type WorkspaceView = "funnel" | "crm";

export function FunnelWorkspace() {
  const searchParams = useSearchParams();
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  const [activeView, setActiveView] = useState<WorkspaceView>("funnel");
  const [leads, setLeads] = useState<CrmLead[]>(CRM_INITIAL_LEADS);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(
    CRM_INITIAL_LEADS[0].id,
  );
  const [userLeadId, setUserLeadId] = useState<string | null>(null);
  const [unreadCrmCount, setUnreadCrmCount] = useState<number>(0);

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
          author: "CRM",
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
    const company = newLead.fullName.match(/\(([^)]+)\)$/)?.[1];
    void ingestLiveLead(
      {
        id: newLead.id,
        name: newLead.fullName,
        ...(company ? { company } : {}),
        email: newLead.email,
        phone: newLead.phone,
        title: newLead.recommendedSystem,
        value: newLead.dealValueUsd,
        score: newLead.score,
        stage: newLead.stage,
        owner: newLead.assignedRep,
        source: newLead.source,
        age: newLead.createdLabel,
        tags: newLead.tags,
        ...(newLead.bookedSlot ? { slot: newLead.bookedSlot } : {}),
        live: true,
      },
      "/solar-demo",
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
              author: "Calendar",
              text: `15-min LiDAR design call booked for ${slotLabel}. Stage auto-moved to Survey Booked.`,
              timestamp: "Just now",
            },
          ],
        };
      }),
    );
    setUnreadCrmCount((c) => c + 1);
  }

  return (
    <div className="space-y-8">
      {/* Perspective Switcher: Customer Funnel vs. CRM Dashboard */}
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
            <span className="relative z-10">CRM Dashboard</span>
            {unreadCrmCount > 0 && activeView !== "crm" && (
              <span className="relative z-10 rounded-full bg-mint px-2 py-0.5 font-mono text-[12px] font-bold text-obsidian tabular-nums">
                +{unreadCrmCount} New
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Workspace */}
      <AnimatePresence mode="wait">
        {activeView === "funnel" ? (
          <motion.div
            key="view-funnel"
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }
            }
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
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }
            }
            transition={{ duration: 0.24 }}
            className="mx-auto max-w-7xl"
          >
            <CrmDashboard
              leads={leads}
              focusedLeadId={selectedLeadId}
              onOpenFunnel={() => openView("funnel")}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
