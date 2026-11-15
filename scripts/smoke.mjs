import path from "node:path";
import { fileURLToPath } from "node:url";
import { keyLike } from "./secret-patterns.mjs";

export async function smoke(baseUrl) {
  if (!baseUrl) throw Error("Set BASE_URL to the production origin.");
  const base = new URL(baseUrl);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw Error("BASE_URL must be an HTTP(S) origin without credentials.");
  let checks = 0;
  const check = (condition, message) => { if (!condition) throw Error(message); checks++; };
  const get = (pathname, init = {}) => fetch(new URL(pathname, base), { ...init, signal: AbortSignal.timeout(90000) });
  const health = await get("/api/health");
  check(health.status === 200, "Health failed.");
  const metadata = await health.json();
  const providers = ["gemini", "groq", "mistral", "openrouter", "cerebras"];
  check(metadata.ok === true && ["live", "demo"].includes(metadata.mode), "Health mode is invalid.");
  check(Array.isArray(metadata.providers) && metadata.providers.length > 0 && metadata.providers.every(value => providers.includes(value)), "Health providers are invalid.");
  check(Object.keys(metadata).sort().join(",") === "mode,ok,providers" && !keyLike(JSON.stringify(metadata)), "Health exposes unexpected data.");
  check(!!health.headers.get("ratelimit-limit") && !!health.headers.get("ratelimit-remaining") && !!health.headers.get("ratelimit-reset"), "Standard rate-limit headers missing.");
  check(!health.headers.has("x-powered-by"), "x-powered-by is exposed.");
  const page = await get("/"); const html = await page.text();
  check(page.status === 200 && page.headers.get("content-type")?.includes("text/html") && /<!doctype html>/i.test(html), "index.html not served.");
  check(/\bno-cache\b/.test(page.headers.get("cache-control") ?? ""), "HTML must be no-cache.");
  const explicit = await get("/index.html");
  check(explicit.status === 200 && /\bno-cache\b/.test(explicit.headers.get("cache-control") ?? ""), "Explicit index.html must be no-cache.");
  const match = html.match(/<script\b[^>]*\bsrc=["']([^"']+\.js)["']/i);
  check(!!match, "Main JS bundle not referenced.");
  const assetUrl = new URL(match[1], base);
  check(assetUrl.origin === base.origin, "Unexpected external main bundle.");
  const bundle = await get(assetUrl.pathname, { headers: { "Accept-Encoding": "gzip" } });
  const js = await bundle.text();
  check(bundle.status === 200 && /(?:javascript|ecmascript)/i.test(bundle.headers.get("content-type") ?? ""), "Main bundle failed.");
  check(!keyLike(js), "Key-like value found in main bundle (value redacted).");
  check(bundle.headers.get("content-encoding") === "gzip", "Main JS is not gzipped.");
  check(/\bimmutable\b/.test(bundle.headers.get("cache-control") ?? "") && /max-age=31536000/.test(bundle.headers.get("cache-control") ?? ""), "Hashed bundle must be immutable for one year.");
  const unknown = await get("/api/__smoke_unknown");
  check(unknown.status === 404 && unknown.headers.get("content-type")?.includes("application/json"), "Unknown API route must return JSON 404.");
  check((await unknown.json()).error === "API route not found.", "Unexpected API 404 body.");
  const states = await get("/api/geo/states", { headers: { "Accept-Encoding": "gzip" } });
  check(states.status === 200 && Array.isArray((await states.json()).states), "Keyless states API failed.");
  check(states.headers.get("content-encoding") === "gzip", "Large API response is not gzipped.");
  check(states.headers.get("cache-control")?.includes("no-store"), "API must be no-store.");
  const query = await get("/api/health?__smoke_unknown=1");
  check(query.status === 400 && (await query.json()).code === "INVALID_QUERY", "Unknown query parameter was not rejected.");
  console.log(`PASS smoke: ${checks} checks (${metadata.mode}; providers: ${metadata.providers.join(", ")}).`);
  return { checks, mode: metadata.mode, providers: metadata.providers };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await smoke(process.env.BASE_URL); }
  catch (error) { console.error("FAIL smoke: " + error.message); process.exitCode = 1; }
}
