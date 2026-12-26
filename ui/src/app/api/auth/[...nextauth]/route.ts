import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/config";
import { DEMO_SESSION, authInstance } from "@/lib/auth";

// Demo Mode never touches Salesforce: only a fixed session is served, everything else is 404.
export async function GET(req: Request) {
  if (isDemoMode) {
    return new URL(req.url).pathname.endsWith("/session")
      ? NextResponse.json(DEMO_SESSION)
      : NextResponse.json({ error: "Demo Mode: sign-in is disabled." }, { status: 404 });
  }
  return authInstance().handlers.GET(req as never);
}

export async function POST(req: Request) {
  if (isDemoMode) return NextResponse.json({ error: "Demo Mode: sign-in is disabled." }, { status: 404 });
  return authInstance().handlers.POST(req as never);
}
