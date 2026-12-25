export interface DemoChatAction {
  label: string;
  /** Route relative to the demo `basePath`, e.g. `"/funnel"`. */
  href: string;
}

export interface DemoChatSuggestion {
  prompt: string;
  reply: string;
  followUps?: string[];
  action?: DemoChatAction;
}

export interface DemoChatIntent {
  id: string;
  /** Keywords or short phrases scored against user messages. */
  keywords: string[];
  reply: string;
  followUps?: string[];
  action?: DemoChatAction;
}

export interface DemoChatbotConfig {
  /** Demo brand name, e.g. "Solvale". */
  brand: string;
  /** Base path matching `next.config.ts`, e.g. "/solar-demo". */
  basePath?: string;
  /** Assistant persona name, e.g. "Maya". */
  assistantName: string;
  /** Small role tag beside the assistant name. Defaults to "AI". */
  roleLabel?: string;
  /** Compact launcher label shown beside the icon on desktop. */
  launcherLabel: string;
  /** Editorial headline shown before the visitor sends a message. */
  headline: string;
  /** Concise opening greeting shown below the headline. */
  greeting: string;
  /** Input placeholder text. */
  placeholder?: string;
  /** Brand accent color (hex) used for suggestion dots, emblem, focus ring, and thinking indicator. */
  accent: string;
  /** Launcher pill background fill (hex). Defaults to "#111318". */
  launcherBg?: string;
  /** Default handoff CTA linking to the interactive funnel. */
  funnelCta: DemoChatAction;
  /** 3 curated starter prompts shown on the untouched panel. */
  suggestions: DemoChatSuggestion[];
  /** Weighted keyword intents for free-text demo questions. */
  intents: DemoChatIntent[];
  /** Friendly response when no keyword intent matches. */
  fallbackReply: string;
  /** Hide on `/basic` brochure routes so Basic stays a clean contrast to Premium. Defaults to true. */
  hideOnBasic?: boolean;
}
