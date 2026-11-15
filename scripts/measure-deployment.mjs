// Keyless measurements only. No real provider requests are sent.
import fs from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createApp } from "../server/app.js";
import { browserDeadlineMs, DEFAULT_LLM_TOTAL_BUDGET_MS, SLOW_MOCK_DELAY_MS } from "../shared/timeBudgets.js";

const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
  NODE_ENV: "production", MOCK: "demo", DOTENV_CONFIG_PATH: "artifacts/no-env-file" };
const cold = [];
for (let i = 0; i < 5; i++) {
  const source = `const t=performance.now(); const {loadData}=await import('./server/data/index.js'); const imported=performance.now(); const before=process.memoryUsage().rss; loadData(); console.log(JSON.stringify({importMs:imported-t,loadMs:performance.now()-imported,rssIncreaseBytes:process.memoryUsage().rss-before,rssBytes:process.memoryUsage().rss}));`;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", source], { env, encoding: "utf8", timeout: 15000 });
  if (result.status !== 0) throw Error("Cold dataset measurement failed.");
  cold.push(JSON.parse(result.stdout.trim()));
}
console.log("Fresh-process dataset loads measured (5 samples).");
const t = performance.now();
const entry = spawnSync(process.execPath, ["--input-type=module", "-e", "const t=performance.now();await import('./api/index.js');console.log(JSON.stringify({entryImportMs:performance.now()-t,rssBytes:process.memoryUsage().rss}));"], { env, encoding: "utf8", timeout: 15000 });
if (entry.status !== 0) throw Error("Cold function entry measurement failed.");
const functionCold = { ...JSON.parse(entry.stdout.trim()), processElapsedMs: performance.now() - t };
const requests = [];
for (const mode of ["demo", "demo", "demo", "slow", "injected-live-outage"]) {
  const app = mode === "injected-live-outage"
    ? createApp({ mockMode: "", env: { LLM_PROVIDERS: "groq,gemini,mistral", GROQ_API_KEY: "measurement-placeholder", GROQ_MODEL: "mock", GEMINI_API_KEY: "measurement-placeholder", MISTRAL_API_KEY: "measurement-placeholder", MISTRAL_MODEL: "mock" }, fetch: () => new Promise(() => {}) })
    : createApp({ mockMode: mode, env: {} });
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try {
    const started = performance.now();
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/plan`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originCity: "Delhi", destination: "Kyoto", days: 14, currency: "JPY" }),
      signal: AbortSignal.timeout(60000),
    });
    const body = await response.json();
    const sample = { mode, ms: performance.now() - started, status: response.status, days: body.days?.length ?? null };
    if (sample.status !== (mode === "injected-live-outage" ? 502 : 200) || (sample.status === 200 && sample.days !== 14)) throw Error("Unexpected measurement response.");
    requests.push(sample); console.log(JSON.stringify(sample));
  } finally {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
}
const report = { measuredAt: new Date().toISOString(), node: process.version, platform: process.platform,
  totalBudgetMs: DEFAULT_LLM_TOTAL_BUDGET_MS, providerTimeoutMs: 12000,
  browserPlanDeadlineMs: browserDeadlineMs("/api/plan"), slowMockDelayMs: SLOW_MOCK_DELAY_MS,
  cold, functionCold, requests, slowestMs: Math.max(...requests.map(row => row.ms)) };
await fs.mkdir("artifacts/deployment-validation", { recursive: true });
await fs.writeFile("artifacts/deployment-validation/timings.json", JSON.stringify(report, null, 2) + "\n");
console.log("Saved artifacts/deployment-validation/timings.json");
