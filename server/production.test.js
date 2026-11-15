// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { createApp } from "./app.js";
const servers = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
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
