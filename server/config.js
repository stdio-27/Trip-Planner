export const demoFareModes = new Set([
  "demo",
  "llm-primary-down",
  "llm-all-down",
  "jitter",
  "slow",
  "bad-json",
  "bad-shape",
  "empty",
  "fail",
  "wrong-days",
  "options-bad-shape",
  "options-empty",
  "geo-down",
  "geo-slow",
  "geo-empty",
]);

export const supportedMockModes = new Set([
  ...demoFareModes, "fares-bad-json", "fares-fail", "journeys-empty",
]);

export function validateMockMode(mockMode) {
  if (mockMode !== undefined && mockMode !== "" && !supportedMockModes.has(mockMode)) {
    throw Error("MOCK must be unset for live mode or one of: " + [...supportedMockModes].join(", ") + ".");
  }
  return mockMode;
}

export function readServerConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV ?? "development";
  if (!["production", "development", "test"].includes(nodeEnv)) {
    throw Error("NODE_ENV must be production, development, or test.");
  }
  const port = env.PORT === undefined ? 8787 : Number(env.PORT);
  if (!/^\d+$/.test(String(env.PORT ?? 8787)) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw Error("PORT must be an integer from 1 to 65535.");
  }
  return { port, nodeEnv };
}

export function serverMode(mockMode) {
  return demoFareModes.has(mockMode) ||
    ["fares-bad-json", "fares-fail", "journeys-empty"].includes(mockMode)
    ? "demo"
    : "live";
}
export function startupWarning({ apiKey, mockMode }) {
  return !apiKey && serverMode(mockMode) === "live"
    ? "GEMINI_API_KEY is empty. Set a server key for live generation or use MOCK=demo."
    : null;
}
