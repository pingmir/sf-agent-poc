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

// Benchmark: GEMINI_MODELS="a,b,c" pnpm check:gemini  (each model, with and without reduced "thinking").
const models = (process.env.GEMINI_MODELS ?? "").split(",").map((m) => m.trim()).filter(Boolean);
if (models.length > 0) {
  const prompt =
    'Return JSON only: {"focus": "<one sentence>", "tasks": ["<three short sales tasks>"]} for a rep with 3 open deals worth $120K.';
  const variants = [
    ["default", {}],
    ["thinkingLevel=minimal", { thinkingConfig: { thinkingLevel: "minimal" } }],
    ["thinkingBudget=0", { thinkingConfig: { thinkingBudget: 0 } }],
  ];
  console.log(`\nBenchmark (realistic JSON reply, 512 output tokens). ms = time to full answer:`);
  for (const m of models) {
    for (const [label, extra] of variants) {
      const r = await call(`/models/${encodeURIComponent(m)}:generateContent`, {
        method: "POST",
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 512, responseMimeType: "application/json", ...extra },
        }),
      });
      const tag = `${m} [${label}]`.padEnd(52);
      if (r.error) console.log(`  ${tag} ${r.error} after ${r.ms} ms`);
      else if (r.res.ok) {
        const text = r.json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        const think = r.json?.usageMetadata?.thoughtsTokenCount;
        console.log(`  ${tag} OK ${String(r.ms).padStart(6)} ms  chars=${text.length}${think !== undefined ? `  thinkingTokens=${think}` : ""}`);
      } else {
        console.log(`  ${tag} HTTP ${r.res.status} ${r.json?.error?.status ?? ""}: ${String(r.json?.error?.message ?? "").slice(0, 90)}`);
      }
    }
  }
}
