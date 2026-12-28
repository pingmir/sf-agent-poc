import { defaultDeps } from "@/lib/handlers/deps";
import { handlePlan } from "@/lib/handlers/plan";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  return handlePlan(req, defaultDeps());
}
