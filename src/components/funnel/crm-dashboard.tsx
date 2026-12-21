"use client";

import { CrmShell } from "@/components/crm/crm-shell";
import type { CrmConfig, CrmProps, MessageRole } from "@/components/crm/types";
import {
  CRM_SIMULATED_AD_LEADS,
  CRM_STAGES,
  buildSmsPreview,
  buildWebhookPayload,
  scoreSolarLead,
  type CrmLead,
  type CrmStageId,
} from "@/lib/solvale-data";

const newId = (id: string) =>
  `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const ODDS = [0.1, 0.35, 0.65, 0.85];

const SENDER = {
  in: "lead",
  out: "ai",
  auto: "ai",
  system: "system",
} as const;

const CONFIG: CrmConfig<CrmLead> = {
  brand: "Solvale",
  greetingName: "Jordan",
  person: "homeowner",
  people: "homeowners",
  valueLabel: "System price",
  monthly: [
    182000, 214000, 243000, 296000, 318000, 372000, 401000, 388000, 352000,
    291000, 246000, 198000,
  ],
  monthlyTarget: 300000,
  stages: CRM_STAGES.map((s, i) => ({
    id: s.id,
    label: s.label,
    odds: ODDS[i],
  })),
  theme: {
    bg: "#ececec",
    card: "#ffffff",
    ink: "#050505",
    muted: "#525b56",
    line: "#dedede",
    a: ["#143a2b", "#ffffff"],
    b: ["#01f091", "#050505"],
    dark: ["#050505", "#ffffff"],
    hi: ["#d6f9e9", "#050505"],
    chart: "#008751",
    radius: 10,
    pill: 8,
    headingFont: "var(--font-sans)",
  },
  steps: [
    {
      title: "The form is finished",
      detail:
        "The homeowner answers questions about the roof, the power bill and timing.",
    },
    {
      title: "The lead gets a score",
      detail:
        "Roof ownership, bill size and timing decide who should be called first.",
    },
    {
      title: "A contact and a deal are created",
      detail: "The system size and price range are saved on the deal.",
    },
    {
      title: "A text goes out",
      detail: "It confirms the request and offers a time for a design call.",
    },
    {
      title: "The survey is booked",
      detail: "The slot lands on the calendar and the card moves along.",
    },
  ],
  asks: [
    {
      text: "How much does a battery add?",
      reply: (d) =>
        `It depends on what you want to keep running, ${d.name.split(" ")[0]}. Your request says ${d.title}. A designer can price it with and without a battery on the call.`,
    },
    {
      text: "Can someone come on Thursday?",
      reply: (d) =>
        "Yes, there are survey slots on Thursday. Reply with morning or afternoon and we will hold one.",
    },
    {
      text: "Do you handle the permits?",
      reply: (d) =>
        "Yes. We prepare the city permit and the utility paperwork, and send you copies.",
    },
  ],
  toDeal: (lead) => ({
    id: lead.id,
    name: lead.fullName,
    email: lead.email,
    phone: lead.phone,
    title: lead.recommendedSystem,
    value: lead.dealValueUsd,
    score: lead.score,
    stage: lead.stage,
    owner: lead.assignedRep,
    source: lead.source,
    age: lead.createdLabel,
    slot: lead.bookedSlot,
    live: lead.isUserSubmitted,
    fields: [
      { label: "Property", value: lead.propertyType },
      { label: "ZIP", value: lead.zipCode },
      { label: "Power bill", value: `$${lead.monthlyBillUsd} a month` },
      {
        label: "Estimated savings",
        value: `$${lead.annualSavingsUsd.toLocaleString("en-US")} a year`,
      },
    ],
    messages: lead.messages.map((m) => ({
      id: m.id,
      role:
        m.sender === "lead"
          ? "in"
          : m.sender === "ai"
            ? m.author === "You"
              ? "out"
              : "auto"
            : "system",
      text: m.text,
      time: m.timestamp,
    })),
  }),
  move: (lead, stage) => ({ ...lead, stage: stage as CrmStageId }),
  addMessage: (lead, role: MessageRole, text) => ({
    ...lead,
    messages: [
      ...lead.messages,
      {
        id: newId(lead.id),
        sender: SENDER[role],
        author:
          role === "out" ? "You" : role === "in" ? lead.fullName : "Solvale",
        text,
        timestamp: "Just now",
      },
    ],
  }),
  sample: (n, id) => {
    const preset = CRM_SIMULATED_AD_LEADS[n % CRM_SIMULATED_AD_LEADS.length];
    const scoring = scoreSolarLead(preset.answers);
    const sms = buildSmsPreview(preset.answers, scoring);
    return {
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
      slaLabel: `${scoring.slaMinutes}m`,
      tags: preset.tags,
      createdLabel: "Just now",
      messages: [
        {
          id: `${id}-sms`,
          sender: "ai",
          author: "Solvale",
          text: sms.body,
          timestamp: "Just now",
        },
      ],
      payload: buildWebhookPayload(preset.answers, scoring),
      sms,
      scoring,
    };
  },
};

export function CrmDashboard(props: CrmProps<CrmLead>) {
  return <CrmShell config={CONFIG} {...props} />;
}

/** Shared with the form, so both sides show the same steps and colours */
export const CRM_LOOK = { steps: CONFIG.steps, theme: CONFIG.theme };
