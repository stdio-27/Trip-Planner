// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { createApp } from "./app.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const temporaryDirectories = [];
const servers = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  for (const directory of temporaryDirectories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});
async function serve(app) {
  const server = app.listen(0, "127.0.0.1"); servers.push(server);
  await new Promise(resolve => server.once("listening", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}
it("trusts exactly one proxy only in production and limits separate forwarded clients independently", async () => {
  const app = createApp({ env: { NODE_ENV: "production", MOCK: "demo" } });
  expect(app.get("trust proxy")).toBe(1);
  const base = await serve(app);
  const get = (ip) => fetch(base + "/api/geo/states", { headers: { "X-Forwarded-For": ip } });
  for (let i = 0; i < 30; i++) expect((await get("198.51.100.1")).status).toBe(200);
  expect((await get("198.51.100.1")).status).toBe(429);
  expect((await get("198.51.100.2")).status).toBe(200);
  expect(createApp({ env: { NODE_ENV: "development", MOCK: "demo" } }).get("trust proxy")).toBe(false);
});
it("uses the nearest forwarded IP rather than a client-supplied earlier hop", async () => {
  const base = await serve(createApp({ env: { NODE_ENV: "production", MOCK: "demo" } }));
  for (let i = 0; i < 30; i++) {
    expect((await fetch(base + "/api/geo/states", { headers: { "X-Forwarded-For": `198.51.100.${i + 1}, 203.0.113.1` } })).status).toBe(200);
  }
  expect((await fetch(base + "/api/geo/states", { headers: { "X-Forwarded-For": "198.51.100.99, 203.0.113.1" } })).status).toBe(429);
});

it("serves production static files and SPA links with distinct cache policies, never swallowing APIs", async () => {
  const distPath = fs.mkdtempSync(path.join(os.tmpdir(), "trip-static-"));
  temporaryDirectories.push(distPath);
  fs.mkdirSync(path.join(distPath, "assets"));
  fs.mkdirSync(path.join(distPath, "api"));
  const html = '<!doctype html><title>Fixture</title>';
  fs.writeFileSync(path.join(distPath, "index.html"), html);
  fs.writeFileSync(path.join(distPath, "assets/main-12345678.js"), 'console.log("bundle");'.repeat(200));
  fs.writeFileSync(path.join(distPath, "api/health"), "must never shadow the API");
  const base = await serve(createApp({ distPath, env: { NODE_ENV: "production", MOCK: "demo" } }));
  for (const route of ["/", "/index.html", "/trips/nested"]) {
    const response = await fetch(base + route);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(response.headers.has("x-powered-by")).toBe(false);
    expect(await response.text()).toBe(html);
  }
  const bundle = await fetch(base + "/assets/main-12345678.js", { headers: { "Accept-Encoding": "gzip" } });
  expect(bundle.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(bundle.headers.get("content-encoding")).toBe("gzip");
  expect((await bundle.text()).length).toBeGreaterThan(1024);
  const health = await fetch(base + "/api/health");
  expect(await health.json()).toEqual({ ok: true, mode: "demo", providers: ["gemini"] });
  for (const route of ["/api", "/api/missing", "/api/nested/path"]) {
    for (const method of ["GET", "POST", "HEAD"]) {
      const response = await fetch(base + route, { method });
      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toContain("application/json");
      expect(response.headers.get("cache-control")).toBe("no-store");
      if (method !== "HEAD") expect(await response.json()).toEqual({ error: "API route not found." });
    }
  }
});

it("compresses large API responses consistently and honors identity negotiation", async () => {
  const base = await serve(createApp({ env: { NODE_ENV: "production", MOCK: "demo" } }));
  for (const encoding of ["gzip", "identity"]) {
    const response = await fetch(base + "/api/geo/states", { headers: { "Accept-Encoding": encoding } });
    expect(response.headers.get("content-encoding")).toBe(encoding === "gzip" ? "gzip" : null);
    expect(response.headers.get("vary")).toContain("Accept-Encoding");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).states.length).toBeGreaterThan(0);
  }
});
