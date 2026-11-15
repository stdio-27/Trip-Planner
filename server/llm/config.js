import { validateMockMode } from "../config.js";
import { browserDeadlineMs, DEFAULT_LLM_TOTAL_BUDGET_MS } from "../../shared/timeBudgets.js";

export const providerSpecs = {
  groq: { baseUrl: "https://api.groq.com/openai/v1", tokenParameter: "max_completion_tokens" },
  mistral: { baseUrl: "https://api.mistral.ai/v1", tokenParameter: "max_tokens" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", tokenParameter: "max_tokens" },
  cerebras: { baseUrl: "https://api.cerebras.ai/v1", tokenParameter: "max_completion_tokens" },
};

export function readLlmConfig(env = process.env, { mockMode = env.MOCK, apiKey = undefined } = {}) {
  validateMockMode(mockMode);
  const names = (env.LLM_PROVIDERS ?? "gemini").split(",").map(name => name.trim().toLowerCase());
  if (names.some(name => !name) || new Set(names).size !== names.length) {
    throw Error("LLM_PROVIDERS must be a nonempty list of distinct supported providers.");
  }
  const timeoutMs = Number(env.LLM_PROVIDER_TIMEOUT_MS ?? 12000);
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 28000)
    throw Error("LLM_PROVIDER_TIMEOUT_MS must be an integer from 1 to 28000.");
  const totalBudgetMs = Number(env.LLM_TOTAL_BUDGET_MS ?? DEFAULT_LLM_TOTAL_BUDGET_MS);
  if (!/^\d+$/.test(String(env.LLM_TOTAL_BUDGET_MS ?? DEFAULT_LLM_TOTAL_BUDGET_MS)) ||
      !Number.isInteger(totalBudgetMs) || totalBudgetMs <= 0 ||
      ["/api/plan", "/api/journeys", "/api/journeys/fares"].some(endpoint => totalBudgetMs >= browserDeadlineMs(endpoint))) {
    throw Error("LLM_TOTAL_BUDGET_MS must be an integer from 1 to 44999, strictly below the 45000 ms plan/journeys browser deadline.");
  }
  const providers = names.map(name => {
    if (name !== "gemini" && !providerSpecs[name]) {
      throw Error("Unknown LLM provider in LLM_PROVIDERS. Supported: gemini, groq, mistral, openrouter, cerebras.");
    }
    const prefix = name.toUpperCase();
    const key = name === "gemini" ? apiKey ?? env.GEMINI_API_KEY : env[`${prefix}_API_KEY`];
    if (!key?.trim() && !mockMode) throw Error(`${prefix}_API_KEY is required by LLM_PROVIDERS.`);
    const model = (env[`${prefix}_MODEL`] ?? (name === "gemini" ? "gemini-flash-lite-latest" : "")).trim();
    if (!model && !mockMode) throw Error(`${prefix}_MODEL is required by LLM_PROVIDERS.`);
    return { name, apiKey: key, model, ...providerSpecs[name] };
  });
  return { providers, timeoutMs, totalBudgetMs };
}
