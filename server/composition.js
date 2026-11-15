import "dotenv/config";
import { readLlmConfig } from "./llm/config.js";
import { createOpenAICompatibleClient } from "./llm/openAICompatible.js";
import { createFallbackClient, unavailable } from "./llm/fallback.js";
import { setTimeout as delay } from "node:timers/promises";
import { loadData } from "./data/index.js";
import { buildJourneys } from "./journeys/engine.js";
import { demoFares, estimateFares, parseFareText } from "./journeys/fares.js";
import { createOpenMeteoProvider } from "./geo/provider.js";
import { createGeminiPlanner } from "./llm/geminiPlanner.js";
import { createDemoPlanner } from "./llm/demoPlanner.js";
import { createPlanningService } from "./services/planning.js";
import { createJourneyService } from "./services/journeys.js";
import { demoFareModes, serverMode } from "./config.js";

export function composePlaces({
  provider = createOpenMeteoProvider(),
  mockMode = "",
  now = Date.now,
  timeoutMs = 5000,
  getData = loadData,
} = {}) {
  let selected = provider;
  if (mockMode === "geo-down") {
    selected = {
      search: async () => {
        throw Error("Mock geocoder outage");
      },
    };
  } else if (mockMode === "geo-slow") {
    selected = {
      search: async () => {
        await delay(timeoutMs + 100, undefined, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        return [];
      },
    };
  } else if (mockMode === "geo-empty") {
    selected = { search: async () => [] };
  }
  return { provider: selected, getData, now };
}

export function composeJourneys({
  mockMode = "",
  getData = loadData,
  client = undefined,
} = {}) {
  let estimate;
  if (demoFareModes.has(mockMode)) {
    estimate = async ({ legs }) => demoFares(legs);
  } else if (mockMode === "fares-bad-json") {
    estimate = async ({ legs }) =>
      parseFareText(
        "{",
        legs.map((leg) => leg.id),
      );
  } else if (mockMode === "fares-fail") {
    estimate = async () => {
      throw Error("Mock fare failure");
    };
  } else {
    estimate = (input) => estimateFares({ ...input, client });
  }
  const buildRoutes =
    mockMode === "journeys-empty"
      ? () => []
      : (input) => buildJourneys(input, getData());
  return createJourneyService({
    getData,
    buildRoutes,
    fareProvider: { estimate },
  });
}

export function composeApp(options = {}) {
  const env = options.env ?? process.env;
  const mockMode = options.mockMode ?? env.MOCK;
  const mockStage = options.mockStage ?? env.MOCK_STAGE;
  if (mockStage !== undefined && mockStage !== "" && mockStage !== "plan") {
    throw Error("MOCK_STAGE must be unset or plan.");
  }
  const getData = options.getData ?? loadData;
  const config = readLlmConfig(env, { mockMode, apiKey: options.apiKey });
  /** @type {Array<{name: string, generate: Function}>} */
  let clients = config.providers.map(provider => provider.name === "gemini"
    ? createGeminiPlanner({ ...provider, fetchImpl: options.fetch, timeoutMs: config.timeoutMs })
    : provider.baseUrl ? createOpenAICompatibleClient({ ...provider, fetchImpl: options.fetch, timeoutMs: config.timeoutMs })
    : { name: "mock-provider", generate: async () => unavailable() });
  if (["llm-primary-down", "llm-all-down"].includes(mockMode)) {
    const success = createDemoPlanner("demo");
    const names = config.providers.length > 1 ? config.providers.map(p => p.name) : [config.providers[0].name, "mock-secondary"];
    clients = names.map((name, index) => ({ name, generate: (...args) =>
      mockMode === "llm-all-down" || index === 0
        ? Promise.resolve({ ...unavailable(), failure: "retryable" })
        : success.generate(args[0], args[1]) }));
  }
  const live = createFallbackClient(clients, { timeoutMs: config.timeoutMs, budgetMs: config.totalBudgetMs });
  const demo = createDemoPlanner(mockMode, mockStage);
  const planner = {
    generate: async (trip, isOptions) =>
      (await demo.generate(trip, isOptions)) ?? live.generate(trip, isOptions),
  };
  return {
    mode: serverMode(mockMode),
    providers: config.providers.map(provider => provider.name),
    plan: createPlanningService({ getData, planner }),
    places: composePlaces({ provider: options.geoProvider, mockMode, getData }),
    getJourneys: composeJourneys({
      mockMode,
      client: live,
      getData,
    }),
  };
}
