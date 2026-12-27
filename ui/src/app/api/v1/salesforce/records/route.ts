import { defaultDeps } from "@/lib/handlers/deps";
import { handleRecords } from "@/lib/handlers/records";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRecords(req, defaultDeps());
}
