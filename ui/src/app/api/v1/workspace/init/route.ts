import { defaultDeps } from "@/lib/handlers/deps";
import { handleInit } from "@/lib/handlers/init";

export const dynamic = "force-dynamic";
export const maxDuration = 60;


export async function GET(req: Request) {
  return handleInit(req, defaultDeps());
}
