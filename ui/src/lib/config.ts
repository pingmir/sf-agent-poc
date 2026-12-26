// Phase 1 has no live Salesforce, LLM or auth path, so Demo Mode is the default.
// Set NEXT_PUBLIC_DEMO_MODE=false only once a live data layer exists.
export const isDemoMode: boolean = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
