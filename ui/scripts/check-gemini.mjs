// Checks which Gemini models your API key can use and times one tiny call. Never prints the key.
// Run:  pnpm check:gemini      (reads .env.local via Node's --env-file; nothing is sent except the test prompt)
const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
const model = (process.env.GEMINI_MODEL || "gemini-flash-latest").trim();
const base = "https://generativelanguage.googleapis.com/v1beta";

if (!key) {
  console.error("GOOGLE_GENERATIVE_AI_API_KEY is not set (check ui/.env.local).");
  process.exit(1);
}

async function call(path, init) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${base}${path}`, { ...init, headers: { "x-goog-api-key": key, "content-type": "application/json" }, signal: AbortSignal.timeout(30000) });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { res, json, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    return { error: e instanceof Error ? e.name : "Error", ms: Math.round(performance.now() - t0) };
  }
}

const list = await call("/models?pageSize=200");
if (list.error) {
  console.log(`Model list: ${list.error} after ${list.ms} ms`);
} else if (!list.res.ok) {
  console.log(`Model list: HTTP ${list.res.status} ${list.json?.error?.status ?? ""} ${String(list.json?.error?.message ?? "").slice(0, 200)}`);
} else {
  const names = (list.json.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter((n) => n.startsWith("gemini"));
  console.log(`Models your key can call with generateContent (${names.length}):`);
  for (const n of names) console.log(`  ${n}`);
}

console.log(`\nTest call on "${model}" (set GEMINI_MODEL to change):`);
const t = await call(`/models/${encodeURIComponent(model)}:generateContent`, {
  method: "POST",
  body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with the single word: ok" }] }], generationConfig: { maxOutputTokens: 16 } }),
});
if (t.error) console.log(`  ${t.error} after ${t.ms} ms`);
else if (t.res.ok) console.log(`  OK in ${t.ms} ms: ${JSON.stringify(t.json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "").slice(0, 60)}`);
else {
  const e = t.json?.error;
  console.log(`  HTTP ${t.res.status} ${e?.status ?? ""} in ${t.ms} ms: ${String(e?.message ?? "").slice(0, 300)}`);
  const retry = (e?.details ?? []).find((d) => d?.retryDelay)?.retryDelay;
  if (retry) console.log(`  Google asks to retry after ${retry}`);
}
