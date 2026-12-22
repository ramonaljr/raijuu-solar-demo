"use client";

import { CrmShell } from "@/components/crm/crm-shell";
import { day } from "@/components/crm/store";
import type { CrmConfig, CrmProps } from "@/components/crm/types";
import {
  CRM_SIMULATED_AD_LEADS,
  CRM_STAGES,
  buildSmsPreview,
  buildWebhookPayload,
  scoreSolarLead,
  type CrmLead,
} from "@/lib/solvale-data";

const ODDS = [0.1, 0.35, 0.65, 0.85];

const PROPERTY = {
  residential: "Home",
  commercial: "Business",
  "new-construction": "New build",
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
  fields: [
    {
      id: "property",
      label: "Property",
      type: "choice",
      options: ["Home", "Business", "New build"],
    },
    { id: "zip", label: "ZIP", type: "text" },
    { id: "bill", label: "Monthly power bill", type: "money" },
    { id: "savings", label: "Yearly savings", type: "money" },
    { id: "roof", label: "Roof age in years", type: "number" },
    { id: "utility", label: "Utility company", type: "text" },
    { id: "battery", label: "Wants a battery", type: "yesno" },
  ],
  objects: [
    {
      id: "installs",
      label: "Installs",
      single: "Install",
      fields: [
        { id: "name", label: "Job", type: "text" },
        {
          id: "status",
          label: "Status",
          type: "choice",
          options: ["Survey", "Design", "Permits", "Installing", "Switched on"],
        },
        { id: "size", label: "Size in kW", type: "number" },
        { id: "panels", label: "Panels", type: "number" },
        { id: "price", label: "Price", type: "money" },
        {
          id: "crew",
          label: "Crew",
          type: "choice",
          options: ["Crew A", "Crew B"],
        },
        { id: "date", label: "Install date", type: "date" },
      ],
    },
    {
      id: "permits",
      label: "Permits",
      single: "Permit",
      fields: [
        { id: "name", label: "Permit", type: "text" },
        {
          id: "status",
          label: "Status",
          type: "choice",
          options: ["To file", "Filed", "Approved", "Rejected"],
        },
        { id: "office", label: "Office", type: "text" },
        { id: "filed", label: "Filed on", type: "date" },
        { id: "due", label: "Answer due", type: "date" },
      ],
    },
  ],
  records: () => [
    {
      object: "installs",
      person: "Brent Foster",
      values: {
        name: "9.6 kW roof system",
        status: "Design",
        size: 9.6,
        panels: 24,
        price: 35900,
        crew: "Crew A",
        date: day(24),
      },
    },
    {
      object: "installs",
      person: "Tara Kim",
      values: {
        name: "11.2 kW with two batteries",
        status: "Survey",
        size: 11.2,
        panels: 28,
        price: 44600,
        crew: "Crew B",
      },
    },
    {
      object: "installs",
      person: "Grant & Sofia Brooks",
      values: {
        name: "New build, wired early",
        status: "Permits",
        size: 13.2,
        panels: 33,
        price: 52500,
        crew: "Crew A",
        date: day(38),
      },
    },
    {
      object: "permits",
      person: "Grant & Sofia Brooks",
      values: {
        name: "Building permit",
        status: "Filed",
        office: "City of Austin",
        filed: day(-5),
        due: day(9),
      },
    },
    {
      object: "permits",
      person: "Brent Foster",
      values: {
        name: "Electrical permit",
        status: "To file",
        office: "Travis County",
        due: day(14),
      },
    },
    {
      object: "permits",
      person: "Tara Kim",
      values: {
        name: "Utility connection",
        status: "To file",
        office: "Austin Energy",
        due: day(20),
      },
    },
  ],
  companies: {
    fields: [
      { id: "sites", label: "Sites", type: "number" },
      { id: "roof", label: "Roof type", type: "text" },
    ],
    records: () => [
      {
        name: "Apex Dental",
        values: {
          status: "Active",
          industry: "Healthcare",
          sites: 2,
          roof: "Flat membrane",
        },
      },
      {
        name: "Loom Studio",
        values: {
          status: "Prospect",
          industry: "Design",
          sites: 1,
          roof: "Metal",
        },
      },
      {
        name: "Brooks Custom Homes",
        people: ["Grant & Sofia Brooks"],
        values: {
          status: "Partner",
          industry: "Home builder",
          sites: 6,
          roof: "Shingle",
        },
      },
      {
        name: "Mesa Ridge HOA",
        values: {
          status: "Prospect",
          industry: "Homeowners association",
          sites: 48,
          roof: "Tile",
        },
      },
    ],
  },
  rules: [
    {
      when: { type: "created" },
      if: { field: "property", op: "is", value: "Business" },
      steps: [{ type: "owner", owner: "Priya Nair" }],
    },
    {
      when: { type: "created" },
      if: { field: "bill", op: "more", value: "400" },
      steps: [
        {
          type: "task",
          title: "Call {name} about the {interest}",
          days: 0,
        },
      ],
    },
    {
      when: { type: "stage", stage: "survey-booked" },
      steps: [{ type: "task", title: "Pull roof photos for {name}", days: 1 }],
    },
    {
      when: { type: "stage", stage: "proposal-sent" },
      steps: [
        {
          type: "message",
          text: "Hi {name}, your solar proposal is ready. Reply here with any questions.",
        },
        { type: "wait", amount: 2, unit: "days" },
        {
          type: "check",
          filter: { field: "stage", op: "is", value: "proposal-sent" },
        },
        { type: "task", title: "Call {name} about the proposal", days: 0 },
      ],
    },
  ],
  toDeal: (lead) => ({
    id: lead.id,
    name: lead.fullName,
    // Business leads carry their company in brackets, e.g. "(Apex Dental)"
    company: lead.fullName.match(/\(([^)]+)\)$/)?.[1],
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
    values: {
      property: PROPERTY[lead.propertyType],
      zip: lead.zipCode,
      bill: lead.monthlyBillUsd,
      savings: lead.annualSavingsUsd,
    },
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
