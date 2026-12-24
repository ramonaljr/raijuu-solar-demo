import {
  handleAuthDelete,
  handleAuthGet,
  handleAuthPost,
} from "@/lib/crm-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAuthGet(req);
}

export async function POST(req: Request) {
  return handleAuthPost(req);
}

export async function DELETE(req: Request) {
  return handleAuthDelete(req);
}
