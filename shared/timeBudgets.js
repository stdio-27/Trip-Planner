export const DEFAULT_LLM_TOTAL_BUDGET_MS = 40_000;
export const OPTIONS_LLM_BUDGET_MS = 28_000;
export const SLOW_MOCK_DELAY_MS = 50_000;

export function browserDeadlineMs(endpoint) {
  return endpoint === "/api/plan" || endpoint === "/api/journeys" || endpoint.startsWith("/api/journeys/")
    ? 45_000 : 30_000;
}
