"use client";

import { CrmShell } from "@/components/crm/crm-shell";
import { addNote, day } from "@/components/crm/store";
import {
  formatMoney,
  type CrmConfig,
  type CrmDeal,
  type CrmProps,
  type CrmState,
  type StageKind,
} from "@/components/crm/types";
import {
  CRM_SIMULATED_AD_LEADS,
  CRM_STAGES,
  buildSmsPreview,
  buildWebhookPayload,
  scoreSolarLead,
  type CrmLead,
  type CrmStageId,
} from "@/lib/solvale-data";

const STAGE_META: Record<CrmStageId, { odds: number; kind: StageKind }> = {
  "new-lead": { odds: 0.1, kind: "open" },
  "ai-qualified": { odds: 0.35, kind: "open" },
  "survey-booked": { odds: 0.65, kind: "open" },
  "proposal-sent": { odds: 0.85, kind: "open" },
  "contract-signed": { odds: 1, kind: "won" },
  lost: { odds: 0, kind: "lost" },
};

const PROPERTY = {
  residential: "Home",
  commercial: "Business",
  "new-construction": "New build",
} as const;

const slotAt = (offsetDays: number, hour: number, minute = 0) =>
  `${day(offsetDays)}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

function monthlyLoanPayment(principal: number, annualRate = 0.0599, years = 25) {
  if (principal <= 0) return 0;
  const r = annualRate / 12;
  const n = years * 12;
  return Math.round((principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
}

function buildSolarProposalNote(deal: CrmDeal, state: CrmState): string {
  const cur = state.settings?.currency ?? "USD";
  const bill = Number(deal.values.bill ?? 340);
  const property = String(deal.values.property ?? "Home");
  const isCommercial = property === "Business";
  const wantsBattery =
    Boolean(deal.values.battery) || /battery|storage/i.test(deal.title);
  const grossCost = Number(deal.value ?? 0);
  const costPerWatt = isCommercial ? 2.35 : 2.85;
  const estKw =
    grossCost > 0
      ? Number(Math.max(4, grossCost / (costPerWatt * 1000)).toFixed(1))
      : Number(Math.max(5.2, (bill / 0.24) * 12 / 1450).toFixed(1));
  const panels = Math.max(10, Math.round((estKw * 1000) / 400));
  const itcCredit = Math.round(grossCost * 0.3);
  const netCost = Math.max(0, grossCost - itcCredit);
  const loanMonthly = monthlyLoanPayment(netCost);
  const batteryText = wantsBattery
    ? "15 kWh LFP basalt battery included"
    : "Optional 15 kWh battery add-on (+$11,500 before ITC)";
  const delta = bill - loanMonthly;
  const deltaLabel =
    delta >= 0
      ? `Est. ${formatMoney(delta, cur)}/mo lower than current bill`
      : `${formatMoney(Math.abs(delta), cur)}/mo vs current bill (full backup + hedge)`;

  return [
    `Solar Proposal Summary — ${deal.name}`,
    `• System size: ${estKw} kW (${panels} × 400W panels)`,
    `• Storage: ${batteryText}`,
    `• Gross system price: ${formatMoney(grossCost, cur)}`,
    `• Federal ITC (30% credit): -${formatMoney(itcCredit, cur)}`,
    `• Net cost after ITC: ${formatMoney(netCost, cur)}`,
    `• Financing: ${String(deal.values.financing ?? "Solar Loan")} (${String(deal.values.loanStatus ?? "Pending")})`,
    `• Est. 25-yr loan (5.99% APR): ${formatMoney(loanMonthly, cur)}/mo vs ${formatMoney(bill, cur)}/mo bill (${deltaLabel})`,
  ].join("\n");
}

const LEAD_DEFAULTS: Record<
  string,
  { financing: string; loanStatus: string; roof: number; utility: string; battery: boolean; ptoDate?: string }
> = {
  "lead-elena-morales": {
    financing: "Solar Loan",
    loanStatus: "Pending",
    roof: 6,
    utility: "Austin Energy",
    battery: true,
  },
  "lead-veridian-clinic": {
    financing: "Cash",
    loanStatus: "Not needed",
    roof: 9,
    utility: "Pedernales Electric",
    battery: true,
  },
  "lead-lucas-nguyen": {
    financing: "Solar Loan",
    loanStatus: "Pending",
    roof: 11,
    utility: "Austin Energy",
    battery: false,
  },
  "lead-tara-kim": {
    financing: "Solar Loan",
    loanStatus: "Approved",
    roof: 4,
    utility: "Austin Energy",
    battery: true,
  },
  "lead-oakwood-build": {
    financing: "Cash",
    loanStatus: "Not needed",
    roof: 0,
    utility: "Pedernales Electric",
    battery: true,
    ptoDate: day(65),
  },
  "lead-brent-foster": {
    financing: "Lease / PPA",
    loanStatus: "Approved",
    roof: 5,
    utility: "Austin Energy",
    battery: true,
  },
};

const CONFIG: CrmConfig<CrmLead> = {
  brand: "Solvale",
  basePath: "/solar-demo",
  greetingName: "Jordan",
  person: "homeowner",
  people: "homeowners",
  valueLabel: "System price",
  monthly: [
    182000, 214000, 243000, 296000, 318000, 372000, 401000, 388000, 352000,
    291000, 246000, 198000,
  ],
  monthlyTarget: 300000,
  stages: CRM_STAGES.map((s) => ({
    id: s.id,
    label: s.label,
    odds: STAGE_META[s.id].odds,
    kind: STAGE_META[s.id].kind,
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
      reply: () =>
        "Yes, there are survey slots on Thursday. Reply with morning or afternoon and we will hold one.",
    },
    {
      text: "Do you handle the permits?",
      reply: () =>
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
    {
      id: "financing",
      label: "Financing",
      type: "choice",
      options: ["Cash", "Solar Loan", "Lease / PPA"],
    },
    {
      id: "loanStatus",
      label: "Loan status",
      type: "choice",
      options: ["Not needed", "Pending", "Approved", "Declined"],
    },
    {
      id: "itcCredit",
      label: "ITC 30% Credit",
      type: "formula",
      formula: (row, state, deal) => {
        const value = Number(deal?.value ?? row.value ?? 0);
        return formatMoney(Math.round(value * 0.3), state.settings?.currency ?? "USD");
      },
    },
    {
      id: "netCost",
      label: "Net Cost",
      type: "formula",
      formula: (row, state, deal) => {
        const value = Number(deal?.value ?? row.value ?? 0);
        return formatMoney(Math.round(value * 0.7), state.settings?.currency ?? "USD");
      },
    },
    { id: "ptoDate", label: "PTO Date", type: "date" },
  ],
  objects: [
    {
      id: "surveys",
      label: "Site Surveys",
      single: "Site Survey",
      fields: [
        { id: "name", label: "Survey", type: "text" },
        {
          id: "status",
          label: "Status",
          type: "choice",
          options: ["Scheduled", "In progress", "Complete", "Rescheduled"],
        },
        {
          id: "roofType",
          label: "Roof type",
          type: "choice",
          options: ["Shingle", "Tile", "Metal", "Flat TPO"],
        },
        { id: "shadePct", label: "Shade %", type: "percent" },
        { id: "date", label: "Survey date", type: "date" },
        { id: "notes", label: "Notes", type: "text" },
      ],
    },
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
          options: ["Crew A", "Crew B", "Survey Team"],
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
        {
          id: "install",
          label: "Install",
          type: "relation",
          targetObject: "installs",
        },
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
        install: "rec-2",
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
        install: "rec-0",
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
        install: "rec-1",
      },
    },
    {
      object: "surveys",
      person: "Tara Kim",
      values: {
        name: "LiDAR roof & breaker check",
        status: "Scheduled",
        roofType: "Shingle",
        shadePct: 8,
        date: day(1),
        notes: "Confirm 200A main panel clearance for dual batteries.",
      },
    },
    {
      object: "surveys",
      person: "Grant & Sofia Brooks",
      values: {
        name: "Pre-wire framing walkthrough",
        status: "Scheduled",
        roofType: "Metal",
        shadePct: 3,
        date: day(3),
        notes: "Coordinate concealed attic conduit path with builder.",
      },
    },
    {
      object: "surveys",
      person: "Elena Morales",
      values: {
        name: "Drone irradiance & shade scan",
        status: "Complete",
        roofType: "Tile",
        shadePct: 6,
        date: day(-2),
        notes: "South-west plane unshaded; minor oak limb on east edge.",
      },
    },
  ],
  calendarResource: {
    label: "Crew",
    field: "crew",
    objectId: "installs",
    options: ["Crew A", "Crew B", "Survey Team"],
  },
  events: [
    {
      title: "LiDAR Site Survey — Tara Kim",
      start: slotAt(1, 13, 30),
      end: slotAt(1, 15, 0),
      resource: "Survey Team",
      status: "confirmed",
      notes: "Dual-battery wall placement & 200A panel audit.",
    },
    {
      title: "Pre-Wire Survey — Grant & Sofia Brooks",
      start: slotAt(3, 10, 0),
      end: slotAt(3, 11, 30),
      resource: "Survey Team",
      status: "confirmed",
      notes: "Builder walkthrough on metal standing-seam roof.",
    },
    {
      title: "Racking & Panel Prep — Brent Foster",
      start: slotAt(2, 8, 30),
      end: slotAt(2, 12, 0),
      resource: "Crew A",
      status: "tentative",
      notes: "Pending electrical permit sign-off from Travis County.",
    },
    {
      title: "Battery Wall Rough-In — Derek Alvarez",
      start: slotAt(4, 9, 0),
      end: slotAt(4, 13, 0),
      resource: "Crew B",
      status: "confirmed",
      notes: "Zero-penetration flat TPO commercial roof staging.",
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
  dealActions: [
    {
      id: "build-solar-proposal",
      label: "Build Solar Proposal",
      icon: "file-text",
      run: (deal, state) => {
        const proposalText = buildSolarProposalNote(deal, state);
        return {
          state: addNote(state, deal.id, proposalText),
          sheet: { title: "Solar Proposal", content: proposalText },
        };
      },
    },
  ],
  templates: [
    {
      name: "Survey Confirmation",
      channel: "sms",
      body: "Hi {name}, your Solvale site survey is confirmed. Our Survey Team will check roof measurements, shading, and your main panel. Reply here if you need to adjust the time.",
    },
    {
      name: "Proposal Ready",
      channel: "email",
      body: "Hi {name}, your custom Solvale CAD proposal for {interest} ({value}) is ready to review, including the 30% federal ITC breakdown and battery options. Reply with any questions and we will walk through it together.",
    },
    {
      name: "Permit Update",
      channel: "email",
      body: "Hi {name}, quick update on your solar project: our permitting team has submitted your plans and is tracking city and utility approvals. We will share the next milestone as soon as it clears.",
    },
    {
      name: "PTO Switched On",
      channel: "sms",
      body: "Congrats {name}! Your utility granted Permission to Operate and your Solvale system is officially switched on. Check your monitoring app anytime or reply here if you need a hand.",
    },
  ],
  savedViews: [
    {
      scope: "deals",
      name: "High Bill > $300",
      mode: "table",
      filters: [{ field: "bill", op: "more", value: "300" }],
      filterLogic: "and",
      sort: { field: "bill", desc: true },
      hidden: [],
    },
    {
      scope: "deals",
      name: "Commercial Leads",
      mode: "table",
      filters: [{ field: "property", op: "is", value: "Business" }],
      filterLogic: "and",
      sort: { field: "value", desc: true },
      hidden: [],
    },
    {
      scope: "permits",
      name: "Pending Permits",
      mode: "table",
      filters: [],
      filterLogic: "and",
      filterGroups: [
        {
          id: "pending-permit-status",
          logic: "or",
          filters: [
            { field: "status", op: "is", value: "To file" },
            { field: "status", op: "is", value: "Filed" },
          ],
        },
      ],
      sort: { field: "due", desc: false },
      hidden: [],
    },
  ],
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
          channel: "email",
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
    {
      when: { type: "stage", stage: "contract-signed" },
      steps: [
        {
          type: "createRecord",
          object: "installs",
          values: {
            name: "{interest} — {name}",
            status: "Design",
            crew: "Crew A",
          },
        },
        {
          type: "createRecord",
          object: "permits",
          values: {
            name: "Building permit — {name}",
            status: "To file",
            office: "City of Austin",
            filed: day(0),
            due: day(14),
          },
        },
        {
          type: "createRecord",
          object: "permits",
          values: {
            name: "Utility PTO — {name}",
            status: "To file",
            office: "Austin Energy",
            filed: day(0),
            due: day(30),
          },
        },
      ],
    },
    {
      when: { type: "dateDue", scope: "permits", dateField: "due", offsetDays: 1 },
      if: { field: "status", op: "isNot", value: "Approved" },
      steps: [
        {
          type: "task",
          title: "Follow up overdue permit for {name}",
          days: 0,
        },
      ],
    },
  ],
  toDeal: (lead) => {
    const extra = LEAD_DEFAULTS[lead.id];
    return {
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
      ...(lead.tags?.length ? { tags: lead.tags } : {}),
      values: {
        property: PROPERTY[lead.propertyType],
        zip: lead.zipCode,
        bill: lead.monthlyBillUsd,
        savings: lead.annualSavingsUsd,
        ...(extra
          ? {
              financing: extra.financing,
              loanStatus: extra.loanStatus,
              roof: extra.roof,
              utility: extra.utility,
              battery: extra.battery,
              ...(extra.ptoDate ? { ptoDate: extra.ptoDate } : {}),
            }
          : {
              financing: lead.propertyType === "commercial" ? "Cash" : "Solar Loan",
              loanStatus: lead.propertyType === "commercial" ? "Not needed" : "Pending",
              battery: /battery|storage/i.test(lead.recommendedSystem),
            }),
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
    };
  },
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
  onFunnelLead: (lead, deal) => {
    const ext = lead as CrmLead & {
      bookedSlotStart?: string;
      bookedSlotEnd?: string;
      bookedResource?: string;
      utm?: Record<string, string>;
    };
    const isCommercial = lead.propertyType === "commercial";
    const roofCond = lead.payload?.qualification?.roof_condition;
    const storageGoal = lead.payload?.qualification?.storage_goal;
    const wantsBattery = storageGoal
      ? storageGoal !== "bill-offset-only"
      : /battery|storage/i.test(lead.recommendedSystem);

    const preservedUtm: Record<string, string> = {};
    for (const key of [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
      "gclid",
      "fbclid",
      "msclkid",
      "ref",
      "referrer",
    ]) {
      const existing = deal.values?.[key];
      if (typeof existing === "string" && existing) {
        preservedUtm[key] = existing;
      }
    }

    const values: Record<string, string | number | boolean> = {
      ...preservedUtm,
      ...(ext.utm ?? {}),
      property: PROPERTY[lead.propertyType] ?? "Home",
      zip: lead.zipCode,
      bill: lead.monthlyBillUsd,
      savings: lead.annualSavingsUsd,
      battery: wantsBattery,
    };
    if (!deal.values?.financing) {
      values.financing = isCommercial ? "Cash" : "Solar Loan";
    }

    const roofType =
      roofCond === "flat-commercial" ? "Flat TPO" : "Shingle";
    const shadePct = roofCond === "partial-shade" ? 18 : 6;

    const fallbackStart = `${day(1)}T10:00:00.000Z`;
    const fallbackEnd = `${day(1)}T10:30:00.000Z`;
    const hasBooking = Boolean(lead.bookedSlot || ext.bookedSlotStart);
    const startIso = ext.bookedSlotStart || fallbackStart;
    const endIso = ext.bookedSlotEnd || fallbackEnd;
    const surveyDate = startIso.slice(0, 10);

    const records = [
      {
        object: "surveys",
        values: {
          name: `${lead.fullName} — Roof Survey`,
          status: hasBooking ? "Scheduled" : "Rescheduled",
          roofType,
          shadePct,
          date: surveyDate,
          notes: hasBooking
            ? `LiDAR design call booked (${lead.bookedSlot ?? startIso}). ${lead.recommendedSystem}.`
            : `Intake captured via funnel (${lead.recommendedSystem}). Awaiting slot confirmation.`,
        },
      },
    ];

    const event = hasBooking
      ? {
          title: `LiDAR Design Call · ${lead.fullName}`,
          start: startIso,
          end: endIso,
          resource: ext.bookedResource || "Jordan Vance",
          status: "confirmed" as const,
          notes: `${lead.recommendedSystem} · Est. ${formatMoney(lead.annualSavingsUsd, "USD")}/yr savings · ZIP ${lead.zipCode}`,
        }
      : undefined;

    return {
      values,
      ...(event ? { event } : {}),
      records,
    };
  },
};

export function CrmDashboard(props: CrmProps<CrmLead>) {
  return <CrmShell config={CONFIG} {...props} />;
}

/** Shared with the form, so both sides show the same steps and colours */
export const CRM_LOOK = {
  steps: CONFIG.steps,
  theme: CONFIG.theme,
  storageKey: `crm:${CONFIG.brand}`,
  basePath: CONFIG.basePath,
};
