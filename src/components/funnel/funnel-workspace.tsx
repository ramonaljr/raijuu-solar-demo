"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { LayoutDashboard, ListChecks } from "lucide-react";
import {
  FunnelFlow,
  type BookedSlotInfo,
  type SubmissionSnapshot,
} from "@/components/funnel/funnel-flow";
import { CRM_LOOK, CrmDashboard } from "@/components/funnel/crm-dashboard";
import { ingestLiveLead } from "@/components/crm/adapters";
import {
  EmbedModeBridge,
  attributionTags,
  attributionValues,
  captureUtmAttribution,
  formatAttributionSource,
  readUtmAttribution,
  useEmbedMode,
} from "@/components/crm/funnel";
import { CRM_INITIAL_LEADS, type CrmLead } from "@/lib/solvale-data";

type WorkspaceView = "funnel" | "crm";

type SolarWorkspaceLead = CrmLead & {
  bookedSlotStart?: string;
  bookedSlotEnd?: string;
  bookedResource?: string;
  utm?: Record<string, string>;
};

export function FunnelWorkspace() {
  const searchParams = useSearchParams();
  const embed = useEmbedMode();
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  const [activeView, setActiveView] = useState<WorkspaceView>("funnel");
  const [leads, setLeads] = useState<SolarWorkspaceLead[]>(CRM_INITIAL_LEADS);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(
    CRM_INITIAL_LEADS[0].id,
  );
  const [userLeadId, setUserLeadId] = useState<string | null>(null);
  const [unreadCrmCount, setUnreadCrmCount] = useState<number>(0);

  useEffect(() => {
    setMounted(true);
    captureUtmAttribution();
  }, []);

  useEffect(() => {
    if (!embed && searchParams.get("view") === "crm") {
      setActiveView("crm");
    }
  }, [searchParams, embed]);

  const effectiveView: WorkspaceView = embed ? "funnel" : activeView;
  const isFunnel = effectiveView === "funnel";

  function openView(next: WorkspaceView) {
    if (embed) return;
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
    const utm = readUtmAttribution();
    const utmValues = attributionValues(utm);
    const source = formatAttributionSource("Live Funnel Demo", utm);
    const tags = Array.from(
      new Set([
        "live-submission",
        snapshot.scoring.tier.toLowerCase(),
        ...attributionTags(utm),
      ]),
    );

    const newLead: SolarWorkspaceLead = {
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
      source,
      assignedRep:
        snapshot.answers.propertyType === "commercial"
          ? "Priya Nair"
          : "Jordan Vance",
      slaLabel:
        snapshot.scoring.slaMinutes <= 2
          ? "2m SLA"
          : `${snapshot.scoring.slaMinutes}m SLA`,
      tags,
      createdLabel: "Just now",
      isUserSubmitted: true,
      utm: utmValues,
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
    const propertyLabel =
      newLead.propertyType === "commercial"
        ? "Business"
        : newLead.propertyType === "new-construction"
          ? "New build"
          : "Home";
    const dealValues = {
      ...utmValues,
      property: propertyLabel,
      zip: newLead.zipCode,
      bill: newLead.monthlyBillUsd,
      savings: newLead.annualSavingsUsd,
      battery: snapshot.answers.storageGoal !== "bill-offset-only",
      financing: newLead.propertyType === "commercial" ? "Cash" : "Solar Loan",
    };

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
        values: dealValues,
        messages: newLead.messages.map((m) => ({
          id: m.id,
          role: m.sender === "ai" ? "out" : "in",
          text: m.text,
          time: m.timestamp,
        })),
        ...(newLead.bookedSlot ? { slot: newLead.bookedSlot } : {}),
        live: true,
      },
      CRM_LOOK.basePath,
    );
  }

  function handleSlotBooked(slotInput: string | BookedSlotInfo) {
    if (!userLeadId) return;
    const slotLabel =
      typeof slotInput === "string" ? slotInput : slotInput.label;
    const start =
      typeof slotInput === "string" ? undefined : slotInput.start;
    const end = typeof slotInput === "string" ? undefined : slotInput.end;
    const resource =
      typeof slotInput === "string" ? undefined : slotInput.resource;

    const existingLead = leads.find((l) => l.id === userLeadId);

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== userLeadId) return lead;
        return {
          ...lead,
          stage: "survey-booked",
          bookedSlot: slotLabel,
          ...(start ? { bookedSlotStart: start } : {}),
          ...(end ? { bookedSlotEnd: end } : {}),
          ...(resource ? { bookedResource: resource } : {}),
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

    if (existingLead) {
      const startIso = start ?? new Date(Date.now() + 86400000).toISOString();
      const endIso =
        end ?? new Date(new Date(startIso).getTime() + 30 * 60000).toISOString();
      const roofCond = existingLead.payload?.qualification?.roof_condition;
      const roofType =
        roofCond === "flat-commercial" ? "Flat TPO" : "Shingle";

      void ingestLiveLead(
        {
          id: existingLead.id,
          name: existingLead.fullName,
          stage: "survey-booked",
          slot: slotLabel,
          live: true,
        },
        CRM_LOOK.basePath,
        {
          update: true,
          event: {
            id: `evt-funnel-${existingLead.id}`,
            dealId: existingLead.id,
            title: `LiDAR Design Call · ${existingLead.fullName}`,
            start: startIso,
            end: endIso,
            resource: resource ?? existingLead.assignedRep,
            status: "confirmed",
            notes: `${existingLead.recommendedSystem} · ZIP ${existingLead.zipCode}`,
          },
          records: [
            {
              id: `rec-funnel-surveys-${existingLead.id}-0`,
              object: "surveys",
              dealId: existingLead.id,
              values: {
                name: `${existingLead.fullName} — Roof Survey`,
                status: "Scheduled",
                roofType,
                shadePct: roofCond === "partial-shade" ? 18 : 6,
                date: startIso.slice(0, 10),
                notes: `LiDAR design call booked (${slotLabel}).`,
              },
            },
          ],
        },
      );
    }
  }

  return (
    <div className="space-y-8">
      <EmbedModeBridge />

      {/* Perspective Switcher: Customer Funnel vs. CRM Dashboard */}
      {!embed && (
        <div className="flex flex-col items-center gap-3 text-center">
          <div
            role="tablist"
            aria-label="Switch between customer funnel and CRM dashboard"
            className="inline-flex rounded-xl border border-white/15 bg-obsidian-elevated p-1.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.65)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isFunnel}
              onClick={() => openView("funnel")}
              className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:px-5 sm:text-sm ${
                isFunnel ? "text-obsidian" : "text-white/75 hover:text-white"
              }`}
            >
              {isFunnel && (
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
              aria-selected={!isFunnel}
              onClick={() => openView("crm")}
              className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:px-5 sm:text-sm ${
                !isFunnel ? "text-obsidian" : "text-white/75 hover:text-white"
              }`}
            >
              {!isFunnel && (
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
              {unreadCrmCount > 0 && isFunnel && (
                <span className="relative z-10 rounded-full bg-mint px-2 py-0.5 font-mono text-[12px] font-bold text-obsidian tabular-nums">
                  +{unreadCrmCount} New
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Always-mounted Funnel view so switching tabs never wipes answers/confirmations */}
      <div className={isFunnel ? "mx-auto max-w-5xl" : "hidden"}>
        <FunnelFlow
          onLeadSubmitted={handleLeadSubmitted}
          onSlotBooked={handleSlotBooked}
          onOpenCrm={embed ? undefined : () => openView("crm")}
        />
      </div>

      {!isFunnel && !embed && (
        <motion.div
          key="view-crm"
          initial={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
          }
          animate={{ opacity: 1, y: 0 }}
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
    </div>
  );
}
