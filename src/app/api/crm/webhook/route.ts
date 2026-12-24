import { handleWebhookPost } from "@/lib/crm-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleWebhookPost(req);
}
