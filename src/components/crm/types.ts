import type { CSSProperties, Dispatch, SetStateAction } from "react";

/** in = the customer, out = your team, auto = automatic reply, system = log line */
export type MessageRole = "in" | "out" | "auto" | "system";

export interface CrmDealMessage {
  id: string;
  role: MessageRole;
  text: string;
  time: string;
}

/** One lead in the shape every CRM screen reads. */
export interface CrmDeal {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  /** What they want, e.g. "Balayage & Gloss" */
  title: string;
  value: number;
  score: number;
  stage: string;
  owner: string;
  source: string;
  age: string;
  /** Booked time, as text */
  slot?: string;
  live?: boolean;
  fields: { label: string; value: string }[];
  messages: CrmDealMessage[];
}

export interface CrmStageConfig {
  id: string;
  label: string;
  /** Chance of closing, 0 to 1. Used for the weighted total. */
  odds: number;
}

export interface CrmTheme {
  bg: string;
  card: string;
  ink: string;
  muted: string;
  line: string;
  /** Four tile colours, each with the text colour that reads on it */
  a: [string, string];
  b: [string, string];
  dark: [string, string];
  hi: [string, string];
  /** Chart line, dark enough to read on a card */
  chart: string;
  radius: number;
  pill: number;
  headingFont: string;
}

export interface CrmConfig<L extends { id: string }> {
  brand: string;
  greetingName: string;
  /** e.g. "patient", "client" */
  person: string;
  people: string;
  /** e.g. "Case value" */
  valueLabel: string;
  stages: CrmStageConfig[];
  theme: CrmTheme;
  /** Sample monthly totals, oldest first, 12 values */
  monthly: number[];
  monthlyTarget: number;
  steps: { title: string; detail: string }[];
  /** Things a customer might text, with the automatic answer */
  asks: { text: string; reply: (deal: CrmDeal) => string }[];
  toDeal: (lead: L) => CrmDeal;
  move: (lead: L, stage: string) => L;
  addMessage: (lead: L, role: MessageRole, text: string) => L;
  /** Builds the nth sample lead, in the first stage */
  sample: (n: number, id: string) => L;
}

export interface CrmProps<L extends { id: string }> {
  leads: L[];
  setLeads: Dispatch<SetStateAction<L[]>>;
  focusedLeadId?: string | null;
  onOpenFunnel: () => void;
}

export function themeVars(t: CrmTheme): CSSProperties {
  return {
    "--c-bg": t.bg,
    "--c-card": t.card,
    "--c-ink": t.ink,
    "--c-muted": t.muted,
    "--c-line": t.line,
    "--c-a": t.a[0],
    "--c-a-ink": t.a[1],
    "--c-b": t.b[0],
    "--c-b-ink": t.b[1],
    "--c-dark": t.dark[0],
    "--c-dark-ink": t.dark[1],
    "--c-hi": t.hi[0],
    "--c-hi-ink": t.hi[1],
    "--c-chart": t.chart,
    "--c-r": `${t.radius}px`,
    "--c-p": `${t.pill}px`,
    "--c-head": t.headingFont,
  } as CSSProperties;
}

export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export const usdShort = (n: number) =>
  n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(1)}M`
    : n >= 10_000
      ? `$${Math.round(n / 1000)}k`
      : usd(n);
