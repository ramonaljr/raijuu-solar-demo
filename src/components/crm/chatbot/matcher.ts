import type { DemoChatAction, DemoChatbotConfig } from "./types";

export interface DemoChatReply {
  text: string;
  followUps?: string[];
  action?: DemoChatAction;
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Pure, deterministic reply resolver for the interactive demo chatbot.
 * 1) Exact (normalized) suggestion match
 * 2) Weighted keyword/phrase intent match (multi-word phrases score higher)
 * 3) Helpful fallback with suggested follow-ups and funnel handoff CTA
 */
export function resolveDemoReply(
  input: string,
  config: DemoChatbotConfig,
): DemoChatReply {
  const norm = normalize(input);
  const defaultFollowUps = config.suggestions
    .slice(0, 2)
    .map((s) => s.prompt);

  if (!norm) {
    return {
      text: config.fallbackReply,
      followUps: defaultFollowUps,
      action: config.funnelCta,
    };
  }

  // 1. Exact suggestion match
  for (const s of config.suggestions) {
    if (normalize(s.prompt) === norm) {
      return {
        text: s.reply,
        followUps: s.followUps,
        action: s.action ?? config.funnelCta,
      };
    }
  }

  // 2. Weighted keyword/phrase match across intents
  let bestScore = 0;
  let bestIntent: DemoChatbotConfig["intents"][number] | null = null;

  for (const intent of config.intents) {
    let score = 0;
    for (const rawKw of intent.keywords) {
      const kw = normalize(rawKw);
      if (!kw) continue;
      if (kw.includes(" ")) {
        if (norm.includes(kw)) {
          // Multi-word phrase carries stronger signal
          score += 3 + kw.split(" ").length;
        }
      } else {
        const re = new RegExp(`(?:^|\\s)${escapeRegExp(kw)}(?:$|\\s)`);
        if (re.test(norm)) {
          score += kw.length >= 5 ? 2 : 1.5;
        } else if (kw.length >= 4 && norm.includes(kw)) {
          score += 1;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  if (bestIntent && bestScore > 0) {
    return {
      text: bestIntent.reply,
      followUps: bestIntent.followUps,
      action: bestIntent.action ?? config.funnelCta,
    };
  }

  // 3. Fallback
  return {
    text: config.fallbackReply,
    followUps: defaultFollowUps,
    action: config.funnelCta,
  };
}
