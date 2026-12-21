import type { CrmDeal } from "@/components/crm/types";

/**
 * Maps a CRM deal to GoHighLevel's API v2 request bodies.
 *
 * Nothing here sends anything. To go live, call these from a server route so
 * the access token stays off the browser:
 *   1. POST https://services.leadconnectorhq.com/contacts/upsert
 *   2. POST https://services.leadconnectorhq.com/opportunities/
 * Both need the headers `Authorization: Bearer <token>` and
 * `Version: 2021-07-28`.
 */
export interface GhlTarget {
  locationId: string;
  pipelineId: string;
  /** Our stage id -> the GoHighLevel pipeline stage id */
  stageIds: Record<string, string>;
}

export interface GhlContactBody {
  locationId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  source: string;
  tags: string[];
}

export interface GhlOpportunityBody {
  locationId: string;
  pipelineId: string;
  pipelineStageId: string;
  contactId: string;
  name: string;
  status: "open" | "won" | "lost" | "abandoned";
  monetaryValue: number;
}

export function toGhlContact(deal: CrmDeal, target: GhlTarget): GhlContactBody {
  const [firstName = "", ...rest] = deal.name.trim().split(/\s+/);
  return {
    locationId: target.locationId,
    firstName,
    lastName: rest.join(" "),
    ...(deal.email ? { email: deal.email } : {}),
    ...(deal.phone ? { phone: deal.phone } : {}),
    ...(deal.company ? { companyName: deal.company } : {}),
    source: deal.source,
    tags: [`score-${deal.score}`, deal.stage],
  };
}

export function toGhlOpportunity(
  deal: CrmDeal,
  target: GhlTarget,
  contactId: string,
): GhlOpportunityBody {
  return {
    locationId: target.locationId,
    pipelineId: target.pipelineId,
    pipelineStageId: target.stageIds[deal.stage] ?? "",
    contactId,
    name: `${deal.name}: ${deal.title}`,
    status: "open",
    monetaryValue: deal.value,
  };
}
