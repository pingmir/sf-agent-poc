import { defaultDeps } from "@/lib/handlers/deps";
import { handleReason } from "@/lib/handlers/reason";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  return handleReason(req, defaultDeps());
}
