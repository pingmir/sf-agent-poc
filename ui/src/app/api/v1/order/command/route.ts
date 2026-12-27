import { defaultDeps } from "@/lib/handlers/deps";
import { handleOrderCommand } from "@/lib/handlers/order-command";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleOrderCommand(req, defaultDeps());
}
