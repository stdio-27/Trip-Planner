// @vitest-environment node
import { expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { readLlmConfig, providerSpecs } from "./llm/config.js";
import { readServerConfig, supportedMockModes } from "./config.js";
import { composeApp } from "./composition.js";

it.each(["off", "typo", "DEMO", " demo", " "])("rejects unsupported MOCK %j without echoing it", mockMode => {
  expect(() => readLlmConfig({}, { mockMode })).toThrow("MOCK must be unset");
});
it("allows only known keyless modes and validates provider lists even in demo", () => {
  for (const MOCK of supportedMockModes) expect(() => readLlmConfig({ MOCK })).not.toThrow();
  for (const LLM_PROVIDERS of ["", ",gemini", "gemini,", "gemini,,groq", "gemini,gemini", "unknown"]) {
    expect(() => readLlmConfig({ MOCK: "demo", LLM_PROVIDERS })).toThrow();
  }
  expect(() => composeApp({ env: { MOCK: "demo", MOCK_STAGE: "secret-invalid" } })).toThrow("MOCK_STAGE must be unset or plan");
});
it("requires every selected live key and explicit non-Gemini model", () => {
  expect(() => readLlmConfig({})).toThrow("GEMINI_API_KEY is required");
  for (const name of ["gemini", ...Object.keys(providerSpecs)]) {
    const prefix = name.toUpperCase();
    expect(() => readLlmConfig({ LLM_PROVIDERS: name })).toThrow(`${prefix}_API_KEY is required`);
    expect(() => readLlmConfig({ LLM_PROVIDERS: name, [`${prefix}_API_KEY`]: " " })).toThrow(`${prefix}_API_KEY is required`);
    expect(() => readLlmConfig({ LLM_PROVIDERS: name, [`${prefix}_API_KEY`]: "test", [`${prefix}_MODEL`]: " " })).toThrow(`${prefix}_MODEL is required`);
  }
  expect(readLlmConfig({ GEMINI_API_KEY: "test" }).providers[0].model).toBe("gemini-flash-lite-latest");
});
it("validates ports and NODE_ENV without exposing their values", () => {
  expect(readServerConfig({ PORT: "10000", NODE_ENV: "production" })).toEqual({ port: 10000, nodeEnv: "production" });
  for (const PORT of ["", "0", "-1", "65536", "secret", "12.5"]) expect(() => readServerConfig({ PORT })).toThrow("PORT must be an integer");
  expect(() => readServerConfig({ NODE_ENV: "secret" })).toThrow("NODE_ENV must be");
});
it.each([
  [{ MOCK: "off" }, "MOCK must be unset"],
  [{ MOCK: "demo", LLM_TOTAL_BUDGET_MS: "45000" }, "LLM_TOTAL_BUDGET_MS must be an integer"],
  [{ LLM_PROVIDERS: "unknown" }, "Unknown LLM provider"],
  [{}, "GEMINI_API_KEY is required"],
  [{ LLM_PROVIDERS: "groq", GROQ_API_KEY: "private-test-value" }, "GROQ_MODEL is required"],
])("fails the real process before listening for invalid startup config", (change, message) => {
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: "production", DOTENV_CONFIG_PATH: "artifacts/nonexistent-env", ...change };
  const result = spawnSync(process.execPath, ["server/index.js"], { env, encoding: "utf8", timeout: 10000 });
  expect(result.status).toBe(1);
  expect(result.stdout).not.toContain("listening");
  expect(result.stderr).toContain(message);
  expect(result.stderr).not.toContain("private-test-value");
});
