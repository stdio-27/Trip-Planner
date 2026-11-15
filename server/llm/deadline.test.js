// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { createFallbackClient } from "./fallback.js";
import { readLlmConfig } from "./config.js";
import { composeApp } from "../composition.js";
import { createApp } from "../app.js";
import { createDemoPlanner } from "./demoPlanner.js";
import { browserDeadlineMs, SLOW_MOCK_DELAY_MS } from "../../shared/timeBudgets.js";
import fs from "node:fs";

const trip = { originCity: "Delhi", destination: "Kyoto", days: 14, currency: "JPY" };
const logger = { info() {}, warn() {} };
const servers = [];
afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const server of servers.splice(0)) {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
});
const fakeTime = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });

it("shares one aggregate signal and aborts all attempts without starting another after expiry", async () => {
  fakeTime();
  const contexts = [];
  const clients = ["one", "two", "three", "never"].map(name => ({ name, generate: vi.fn((_t, _o, context) => {
    contexts.push(context); return new Promise(() => {});
  }) }));
  const result = createFallbackClient(clients, { timeoutMs: 40, budgetMs: 100, logger }).generate(trip);
  await vi.advanceTimersByTimeAsync(99);
  expect(contexts).toHaveLength(3);
  expect(contexts[2].signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect((await result).status).toBe(502);
  expect(new Set(contexts.map(context => context.deadlineSignal)).size).toBe(1);
  expect(contexts.every(context => context.signal.aborted && context.deadlineSignal.aborted)).toBe(true);
  expect(clients[3].generate).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(clients[3].generate).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("a slow first provider leaves the remaining budget for a successful second", async () => {
  fakeTime();
  let firstSignal;
  const second = vi.fn((_t, _o, { signal }) => new Promise(resolve => setTimeout(() => {
    expect(signal.aborted).toBe(false); resolve({ status: 200, body: { ok: true } });
  }, 10)));
  const result = createFallbackClient([
    { name: "slow", generate: (_t, _o, { signal }) => { firstSignal = signal; return new Promise(() => {}); } },
    { name: "second", generate: second },
  ], { timeoutMs: 60, budgetMs: 100, logger }).generate(trip);
  await vi.advanceTimersByTimeAsync(70);
  expect(await result).toEqual({ status: 200, body: { ok: true } });
  expect(firstSignal.aborted).toBe(true);
  expect(second).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("rejects a late success even when the event loop has not delivered the deadline timer", async () => {
  fakeTime();
  const never = vi.fn();
  const result = await createFallbackClient([
    { name: "late", generate: async () => {
      vi.spyOn(performance, "now").mockReturnValue(101);
      return { status: 200, body: { late: true } };
    } }, { name: "never", generate: never },
  ], { timeoutMs: 200, budgetMs: 100, logger }).generate(trip);
  expect(result.status).toBe(502);
  expect(never).not.toHaveBeenCalled();
});

it("bounds a three-provider outage over real HTTP with real short timers", async () => {
  // Three 80ms attempts must finish inside the 500ms aggregate budget; no
  // fake clock or generous above-budget tolerance hides serial timeout drift.
  const signals = [];
  const dependencies = composeApp({ mockMode: "", env: {
    LLM_TOTAL_BUDGET_MS: "500", LLM_PROVIDER_TIMEOUT_MS: "80", LLM_PROVIDERS: "groq,gemini,mistral",
    GROQ_API_KEY: "test", GROQ_MODEL: "test", GEMINI_API_KEY: "test", MISTRAL_API_KEY: "test", MISTRAL_MODEL: "test",
  }, fetch: (_url, { signal }) => { signals.push(signal); return new Promise(() => {}); } });
  const server = createApp({ dependencies }).listen(0, "127.0.0.1"); servers.push(server);
  await new Promise(resolve => server.once("listening", resolve));
  const start = performance.now();
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/plan`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(trip),
  });
  expect(await response.json()).toEqual({ error: "Trip plan generation failed." });
  expect(performance.now() - start).toBeLessThan(500);
  expect(response.status).toBe(502);
  expect(signals).toHaveLength(3);
  expect(signals.every(signal => signal.aborted)).toBe(true);
});

it.each(["gemini", "groq"])("cancels %s response-body reads at the aggregate deadline", async name => {
  fakeTime();
  const cancel = vi.fn();
  const dependencies = composeApp({ mockMode: "", env: { LLM_PROVIDERS: name, GEMINI_API_KEY: "test", GROQ_API_KEY: "test", GROQ_MODEL: "test", LLM_TOTAL_BUDGET_MS: "100" },
    fetch: async () => new Response(new ReadableStream({ cancel })) });
  const result = dependencies.plan(trip, false);
  await vi.advanceTimersByTimeAsync(100);
  expect((await result).status).toBe(502);
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("keeps options below its unchanged browser deadline even with a larger configured budget", async () => {
  fakeTime();
  const generate = vi.fn(() => new Promise(() => {}));
  const result = createFallbackClient([{ name: "slow", generate }], { timeoutMs: 40_000, budgetMs: 40_000, logger }).generate(trip, true);
  await vi.advanceTimersByTimeAsync(28_000);
  expect((await result).status).toBe(502);
  expect(browserDeadlineMs("/api/options")).toBe(30_000);
});

it("validates the total budget and keeps it below every affected browser and Vercel deadline", () => {
  for (const LLM_TOTAL_BUDGET_MS of ["0", "-1", "", "1.5", "NaN", "Infinity", "45000", "50000", " 100 ", "1e3"]) {
    expect(() => readLlmConfig({ MOCK: "demo", LLM_TOTAL_BUDGET_MS })).toThrow("LLM_TOTAL_BUDGET_MS");
  }
  for (const value of [undefined, "1", "40000", "44999"]) {
    const config = readLlmConfig({ MOCK: "demo", ...(value === undefined ? {} : { LLM_TOTAL_BUDGET_MS: value }) });
    for (const endpoint of ["/api/plan", "/api/journeys", "/api/journeys/fares", "/api/journeys/structure"]) {
      expect(config.totalBudgetMs).toBeLessThan(browserDeadlineMs(endpoint));
    }
    expect(config.totalBudgetMs).toBeLessThan(JSON.parse(fs.readFileSync(new URL("../../vercel.json", import.meta.url))).functions["api/index.js"].maxDuration * 1000);
  }
  expect(readLlmConfig({ MOCK: "demo" }).totalBudgetMs).toBe(40_000);
});

it("keeps the slow plan and options mock beyond their browser deadlines", async () => {
  fakeTime();
  for (const isOptions of [false, true]) {
    let complete = false;
    const request = createDemoPlanner("slow").generate(trip, isOptions).then(value => { complete = true; return value; });
    await vi.advanceTimersByTimeAsync(browserDeadlineMs(isOptions ? "/api/options" : "/api/plan"));
    expect(complete).toBe(false);
    await vi.advanceTimersByTimeAsync(SLOW_MOCK_DELAY_MS - browserDeadlineMs(isOptions ? "/api/options" : "/api/plan"));
    expect((await request).status).toBe(200);
  }
});
