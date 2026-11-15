// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import fs from "node:fs";
import { convertRewrites, getTransformedRoutes } from "@vercel/routing-utils";
const config = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const servers = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  for (const server of servers.splice(0)) {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
});
it("compiles API rewrites without injecting query parameters or letting them hit the SPA", () => {
  const routes = convertRewrites(config.rewrites);
  for (const pathname of ["/api", "/api/health", "/api/geo/states", "/api/missing"]) {
    expect(routes.find(route => new RegExp(route.src).test(pathname))?.dest).toBe("/api/index");
  }
  expect(routes.find(route => new RegExp(route.src).test("/trip/nested"))?.dest).toBe("/index.html");
  expect(routes.find(route => new RegExp(route.src).test("/docs/DATA_SOURCES.md"))?.dest).toBe("/api/index");
  expect(routes.every(route => !route.dest.includes("?"))).toBe(true);
  expect(getTransformedRoutes({ rewrites: config.rewrites, headers: config.headers }).error).toBeNull();
});
it("exports an Express handler without listening and preserves original API paths and strict queries", async () => {
  vi.stubEnv("MOCK", "demo"); vi.stubEnv("NODE_ENV", "production");
  const { default: app } = await import("../api/index.js");
  expect(typeof app).toBe("function");
  const server = app.listen(0, "127.0.0.1"); servers.push(server);
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  expect(await (await fetch(base + "/api/health")).json()).toEqual({ ok: true, mode: "demo", providers: ["gemini"] });
  expect((await fetch(base + "/api/geo/states")).status).toBe(200);
  expect((await fetch(base + "/api/missing")).status).toBe(404);
  expect((await fetch(base + "/api/health?unexpected=1")).status).toBe(400);
});
