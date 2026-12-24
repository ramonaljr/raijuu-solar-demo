import { handleCrmGet, handleCrmPost } from "@/lib/crm-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleCrmGet(req);
}

export async function POST(req: Request) {
  return handleCrmPost(req);
}
