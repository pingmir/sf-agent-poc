import { defaultDeps } from "@/lib/handlers/deps";
import { handleSearch } from "@/lib/handlers/search";

export const dynamic = "force-dynamic";


export async function POST(req: Request) {
  return handleSearch(req, defaultDeps());
}
