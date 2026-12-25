"use client";

import { usePathname } from "next/navigation";
import {
  DemoChatbot,
  type DemoChatbotConfig,
} from "@/components/crm/chatbot";

const FUNNEL = { label: "Get my solar estimate", href: "/funnel" };

const CONFIG: DemoChatbotConfig = {
  brand: "Solvale",
  basePath: "/solar-demo",
  assistantName: "Maya",
  roleLabel: "Solar AI",
  launcherLabel: "Ask Maya",
  headline: "Questions about going solar?",
  greeting:
    "I'm Maya, Solvale's solar guide. Ask about system costs, battery backup, EV chargers or booking a roof audit.",
  placeholder: "Ask about solar, batteries or pricing…",
  accent: "#008751",
  launcherBg: "#143a2b",
  funnelCta: FUNNEL,
  suggestions: [
    {
      prompt: "What does a home solar system cost?",
      reply:
        "Concept pricing runs about $2.85 per watt for homes and $2.35 per watt for commercial roofs. A typical 9.6 kW home array lands near $27,000 before storage, and a 15 kWh battery adds roughly $12,800. A site visit sets the final price.",
      followUps: ["Is there a tax credit?", "How do I book a roof audit?"],
      action: FUNNEL,
    },
    {
      prompt: "Do I need a battery?",
      reply:
        "Not required, but it's the best ROI pairing in Central Texas. A 15 kWh LFP stack covers evening peak rates and switches to whole-home backup in under 20 ms when the grid drops. Battery-paired homes offset about 91% of their bill on average.",
      followUps: ["What does a battery cost?", "Do you install EV chargers?"],
    },
    {
      prompt: "Book a free roof audit",
      reply:
        "Our LiDAR shade and roof audit is free. A NABCEP-certified designer maps your roof, reviews 12 months of bills and sends a written proposal. The quickest route is our 2-minute estimate, and a designer calls you back the same business day.",
      followUps: ["What are your hours?", "Where do you install?"],
      action: { label: "Start my free audit", href: "/funnel" },
    },
  ],
  intents: [
    {
      id: "pricing",
      keywords: ["price", "pricing", "cost", "how much", "quote", "estimate", "per watt", "payback", "afford", "financing", "finance", "roi"],
      reply:
        "Solvale concept pricing is about $2.85 per watt for homes and $2.35 per watt for commercial roofs. Most Central Texas homes spending $260–$450 a month size to a 9.6–11.2 kW array. Add a 15 kWh battery for about $12,800. The numbers assume no tax credit, and a site visit sets the final price.",
      followUps: ["Is there a tax credit?", "Do I need a battery?"],
      action: FUNNEL,
    },
    {
      id: "services",
      keywords: ["install", "installation", "services", "panels", "rooftop", "commercial", "business", "inverter", "warranty", "what do you do", "ev charger", "charger", "electric vehicle", "ev"],
      reply:
        "We design and install three things: rooftop and ground-mount solar (N-type matte-black panels, 25-year warranty), whole-home battery storage, and EV charger installs that can run on surplus rooftop sun. Commercial teams get ballasted racking with no roof penetrations and demand-charge shaving.",
      followUps: ["What does a home solar system cost?", "Do I need a battery?"],
    },
    {
      id: "booking",
      keywords: ["book", "schedule", "appointment", "consultation", "roof audit", "site visit", "audit", "available", "availability", "timeline", "how long", "get started", "sign up"],
      reply:
        "Booking takes about two minutes. Share your roof, monthly bill and timing, and a designer confirms a free LiDAR roof audit. Most installs go live 6–10 weeks after the audit, including permits and utility interconnection.",
      followUps: ["What are your hours?", "Can I talk to a person?"],
      action: { label: "Book my roof audit", href: "/funnel" },
    },
    {
      id: "location",
      keywords: ["location", "where", "service area", "area", "austin", "hill country", "central texas", "cedar park", "hours", "open", "office", "address"],
      reply:
        "We install across Austin, the Hill Country and Central Texas. Our team is available Mon–Sat, 8:00 AM–6:00 PM CT. Projects so far include Barton Creek, Cedar Park and the Pedernales area.",
      followUps: ["How do I book a roof audit?", "Can I talk to a person?"],
    },
    {
      id: "faq-battery-incentives",
      keywords: ["tax credit", "itc", "incentive", "rebate", "net metering", "battery", "batteries", "backup", "outage", "blackout", "storage", "powerwall", "grid", "utility", "export"],
      reply:
        "Good question. The federal home solar tax credit ended on December 31, 2025, so Solvale's estimates include no credit. The savings still come from bill offset, net-metering export credits and evening peak shaving. Our 15 kWh LFP battery backs up the whole home in under 20 ms and carries a 15-year warranty. Check current utility and local programs with your designer.",
      followUps: ["What does a home solar system cost?", "Book a free roof audit"],
    },
    {
      id: "human",
      keywords: ["human", "person", "agent", "representative", "call", "phone", "talk", "speak", "contact", "email", "support", "someone", "designer"],
      reply:
        "Happy to hand you to a person. Call (512) 555-0194 Mon–Sat, 8 AM–6 PM CT, or email hello@solvale-demo.example. Or share your details in the 2-minute estimate and a designer calls you back the same business day.",
      followUps: ["What are your hours?", "Book a free roof audit"],
      action: { label: "Request a callback", href: "/funnel" },
    },
  ],
  fallbackReply:
    "I can help with solar costs, battery backup, EV chargers, incentives, service area and booking a free roof audit. Try one of the questions below, or call (512) 555-0194 to talk with a designer.",
};

export function SiteChatbot() {
  const pathname = usePathname();
  return <DemoChatbot config={CONFIG} pathname={pathname} />;
}
