// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createGeminiPlanner } from "./geminiPlanner.js";
import { createOpenAICompatibleClient } from "./openAICompatible.js";
import { providerSpecs, readLlmConfig } from "./config.js";
import { createFallbackClient } from "./fallback.js";
import { composeApp } from "../composition.js";
import { demoOptions } from "../demoOptions.js";
const trip = { destination: "Delhi", originCity: "Jaipur", days: 2, currency: "INR" };
const plan = days => ({ title: "Trip", currency: "INR", days: Array.from({length: days}, (_, i) => ({ label: `Day ${i+1}`, stops: [{ title: "Visit", category: "sight", estCost: 0 }] })), packingList: [] });
const logger = { info: vi.fn(), warn: vi.fn() };
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const ok = { status: 200, body: plan(2) };
const fail = failure => ({ status: 502, body: { error: "failed" }, failure });
function stub(name, result) { return { name, generate: vi.fn().mockResolvedValue(result) }; }
it("keeps order, skips retryable failures and stops after success", async () => {
  const clients = [stub("groq", fail("retryable")), stub("gemini", ok), stub("mistral", ok)];
  expect(await createFallbackClient(clients, {logger}).generate(trip)).toEqual(ok);
  expect(clients.map(c => c.generate.mock.calls.length)).toEqual([1,1,0]);
});
it.each(["terminal", undefined])("does not fall through a %s failure", async failure => {
  const clients = [stub("groq", fail(failure)), stub("gemini", ok)];
  expect((await createFallbackClient(clients, {logger}).generate(trip)).status).toBe(502);
  expect(clients[1].generate).not.toHaveBeenCalled();
});
it("skips authentication failures with a safe configuration warning", async () => {
  const clients = [stub("groq", fail("configuration")), stub("gemini", ok)];
  await createFallbackClient(clients, {logger}).generate(trip);
  expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining("check server key"), {provider: "groq"});
});
it("all failures return the friendly contract without internal metadata", async () => {
  expect(await createFallbackClient([stub("groq", fail("retryable")), stub("gemini", fail("configuration"))], {logger}).generate(trip)).toEqual({status:502,body:{error:"Trip plan generation failed."}});
});
it("bounds whole provider attempts, aborts slow work and shares the total budget", async () => {
  vi.useFakeTimers();
  const signals = [];
  const slow = name => ({name, generate: (_t,_o,{signal}) => { signals.push(signal); return new Promise(() => {}); }});
  const clients = [slow("groq"),slow("gemini"),slow("mistral"),stub("cerebras",ok)];
  const pending = createFallbackClient(clients,{timeoutMs:12000,budgetMs:28000,logger}).generate(trip);
  await vi.advanceTimersByTimeAsync(28000);
  expect((await pending).status).toBe(502);
  expect(signals).toHaveLength(3);
  expect(signals.every(s => s.aborted)).toBe(true);
  expect(clients[3].generate).not.toHaveBeenCalled();
});
it("validates startup configuration without exposing invalid values", () => {
  expect(readLlmConfig({GEMINI_API_KEY:"secret"}).providers.map(p=>p.name)).toEqual(["gemini"]);
  expect(() => readLlmConfig({LLM_PROVIDERS:"secret-unknown"})).toThrow("Unknown LLM provider");
  expect(() => readLlmConfig({LLM_PROVIDERS:"groq"})).toThrow("GROQ_API_KEY");
  expect(() => readLlmConfig({LLM_PROVIDERS:"groq",GROQ_API_KEY:"secret"})).toThrow("GROQ_MODEL");
  expect(() => readLlmConfig({MOCK:"demo",LLM_PROVIDERS:"unknown"})).toThrow("Unknown LLM provider");
  expect(() => readLlmConfig({MOCK:"demo",LLM_PROVIDER_TIMEOUT_MS:"NaN"})).toThrow("LLM_PROVIDER_TIMEOUT_MS");
  expect(readLlmConfig({LLM_PROVIDERS:"groq,gemini",GROQ_API_KEY:"a",GROQ_MODEL:"model",GEMINI_API_KEY:"b"}).providers.map(p=>p.name)).toEqual(["groq","gemini"]);
});
it.each(["llm-primary-down", "llm-all-down"])("runs %s keylessly through composition", async mockMode => {
  const app = composeApp({mockMode,env:{LLM_PROVIDERS:"groq,gemini"}});
  const result = await app.plan({originCity:"Jaipur",destination:"Delhi",days:2,currency:"INR"}, false);
  expect(result.status).toBe(mockMode === "llm-primary-down" ? 200 : 502);
});
for (const name of ["gemini", ...Object.keys(providerSpecs)]) describe(`${name} HTTP contract`, () => {
  function client(fetchImpl) {
    return name === "gemini" ? createGeminiPlanner({apiKey:"private-key",model:"test-model",fetchImpl})
      : createOpenAICompatibleClient({name,...providerSpecs[name],apiKey:"private-key",model:"test-model",fetchImpl});
  }
  function envelope(value) { const text = typeof value === "string" ? value : JSON.stringify(value); return name === "gemini" ? {candidates:[{content:{parts:[{text}]}}]} : {choices:[{message:{content:text}}]}; }
  it("validates response shape, JSON mode and bounded output tokens", async () => {
    const fetchImpl = vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      const prompt = name === "gemini" ? body.contents[0].parts[0].text : body.messages[0].content;
      expect(prompt).toContain("JSON only");
      expect(name === "gemini" ? body.generationConfig.responseMimeType : body.response_format.type).toBe(name === "gemini" ? "application/json" : "json_object");
      expect(name === "gemini" ? body.generationConfig.maxOutputTokens : body[providerSpecs[name].tokenParameter]).toBe(16384);
      if(name !== "gemini") {
        expect(String(_url)).toBe(`${providerSpecs[name].baseUrl}/chat/completions`);
        expect(body[providerSpecs[name].tokenParameter === "max_tokens" ? "max_completion_tokens" : "max_tokens"]).toBeUndefined();
      }
      return new Response(JSON.stringify(envelope(plan(2))));
    });
    expect((await client(fetchImpl).generate(trip,false)).body).toEqual(plan(2));
  });
  it("retries malformed JSON once and corrects exact day counts", async () => {
    for(const first of ["{", plan(1)]) {
      const fetchImpl = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(envelope(first)))).mockResolvedValueOnce(new Response(JSON.stringify(envelope(plan(2)))));
      expect((await client(fetchImpl).generate(trip,false)).status).toBe(200);
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    }
  });
  it("validates options and rejects invalid shape without outage fallback", async () => {
    const options = demoOptions(trip);
    expect((await client(async()=>new Response(JSON.stringify(envelope(options)))).generate(trip,true)).status).toBe(200);
    expect((await client(async()=>new Response(JSON.stringify(envelope({garbage:true})))).generate(trip,false)).failure).not.toBe("retryable");
  });
  it.each([400,401,403,404,429,503])("classifies HTTP %s without leaking secrets", async status => {
    const spy = vi.spyOn(console,"error").mockImplementation(()=>{});
    const result = await client(async()=>new Response("private-key secret-upstream",{status})).generate(trip,false);
    expect(result.failure).toBe([401,403].includes(status) ? "configuration" : status === 429 || status >= 500 ? "retryable" : "terminal");
    expect(JSON.stringify([result,spy.mock.calls])).not.toContain("private-key");
    expect(JSON.stringify([result,spy.mock.calls])).not.toContain("secret-upstream");
  });
  it("classifies empty body, network and timeout as retryable", async () => {
    for (const fetchImpl of [async()=>new Response(""),async()=>new Response(JSON.stringify(envelope(""))),async()=>{throw new TypeError("private-key");},async()=>{throw new DOMException("private-key","TimeoutError");}]) {
      const result = await client(fetchImpl).generate(trip,false);
      expect(result.failure).toBe("retryable");
      expect(JSON.stringify(result)).not.toContain("private-key");
    }
  });
  it("treats malformed envelopes and oversized bodies as terminal", async () => {
    for (const raw of ["{", JSON.stringify({ candidates: [{ content: { parts: {} } }], choices: [{ message: { content: { malformed: true } } }] }), "x".repeat(1_000_001)]) {
      const result = await client(async()=>new Response(raw)).generate(trip,false);
      expect(result.status).toBe(502);
      expect(result.failure).not.toBe("retryable");
    }
  });
  it("keeps the smaller fare token limit and validates fare output", async () => {
    const fetchImpl = vi.fn(async(_url,init)=>{
      const body = JSON.parse(init.body);
      expect(name === "gemini" ? body.generationConfig.maxOutputTokens : body[providerSpecs[name].tokenParameter]).toBe(4096);
      return new Response(JSON.stringify(envelope({fares:{leg:1}})));
    });
    const result = await client(fetchImpl).generate({},false,{prompt:"JSON only. Estimate fares",maxTokens:4096,validate:value=>{if(value.fares.leg!==1) throw Error(); return value.fares;}});
    expect(result.body).toEqual({leg:1});
  });
});
