import { defaultDeps } from "@/lib/handlers/deps";
import { handleFiles } from "@/lib/handlers/files";

export const dynamic = "force-dynamic";


export async function POST(req: Request) {
  return handleFiles(req, defaultDeps());
}
