import { expect, it } from "vitest";
import {
  aiPrice,
  toPrice,
  verifiedPrice,
  resetPrice,
  priceConfidence,
  priceSchema,
  selectedFare,
} from "./prices.js";
import { parseOptions } from "./optionsSchema.js";
import { normalizeFares } from "../server/journeys/fares.js";
import { validateTripInput } from "./tripInput.js";
import { computeCostBreakdown } from "../src/lib/costs.js";
import { demoOptions } from "../server/demoOptions.js";
const timestamp = "2026-11-12T10:20:30.000Z";
const trip = {
  originCity: "Delhi",
  destination: "Guwahati",
  days: 3,
  currency: "INR",
};
it("defaults numeric and sourceless saved prices to AI estimates", () => {
  expect(toPrice(12)).toEqual({ amount: 12, source: "ai-estimate" });
  expect(toPrice({ amount: 0 })).toEqual(aiPrice(0));
  const raw = demoOptions(trip);
  raw.stayOptions[0].pricePerRoomPerNight = 125;
  expect(parseOptions(raw).data.stayOptions[0].pricePerRoomPerNight).toEqual(
    aiPrice(125),
  );
});
it("records a verified zero and resets to the retained AI amount without mutation", () => {
  const estimate = aiPrice(100),
    verified = verifiedPrice(0, timestamp);
  expect(verified).toEqual({
    amount: 0,
    source: "user-verified",
    verifiedAt: timestamp,
  });
  expect(resetPrice(estimate)).toEqual(aiPrice(100));
  expect(estimate).toEqual(aiPrice(100));
  expect(selectedFare({ basic: estimate }, "basic", verified)).toEqual(
    verified,
  );
  expect(selectedFare({ basic: estimate }, "basic", undefined)).toEqual(
    estimate,
  );
});
it.each([
  -1,
  NaN,
  Infinity,
  1e10,
  "20",
  { amount: 10, source: "live" },
  { amount: 10, source: "user-verified", verifiedAt: "yesterday" },
])("rejects invalid sourced price %j", (value) =>
  expect(priceSchema.safeParse(value).success).toBe(false),
);
it("counts missing slots and legacy numbers as unverified, including verified zero", () => {
  expect(priceConfidence([])).toEqual({ verified: 0, total: 0 });
  expect(
    priceConfidence([
      aiPrice(4),
      verifiedPrice(0, timestamp),
      null,
      20,
      verifiedPrice(8),
    ]),
  ).toEqual({ verified: 2, total: 5 });
});
it("keeps totals numeric for mixed sources and preserves legacy cost inputs", () => {
  const route = {
    legs: [
      { id: "rail", mode: "train", from: { name: "A" }, to: { name: "B" } },
      { id: "cab", mode: "cab", from: { name: "B" }, to: { name: "C" } },
    ],
  };
  const result = computeCostBreakdown({
    travelers: { adults: 2, children: 3 },
    days: 3,
    rooms: 2,
    selections: {
      stayOptions: { pricePerRoomPerNight: verifiedPrice(200, timestamp) },
      localTransportOptions: { pricePerDay: aiPrice(10), pricing: "perPerson" },
      foodOptions: { dailyPerPerson: 30 },
    },
    journey: {
      route,
      tier: "basic",
      roundTrip: false,
      fares: {
        rail: { basic: aiPrice(40), pricing: "perPerson" },
        cab: { basic: aiPrice(100), pricing: "perVehicle" },
      },
      edits: { "cab:basic": verifiedPrice(120, timestamp) },
    },
  });
  expect(result).toMatchObject({
    travel: 440,
    stay: 800,
    local: 150,
    food: 450,
    total: 1840,
  });
});
it("forces model-supplied verified claims back to AI estimates", () => {
  const fake = verifiedPrice(25, timestamp);
  const raw = demoOptions(trip);
  raw.stayOptions[0].pricePerRoomPerNight = fake;
  expect(
    parseOptions(raw, { aiGenerated: true }).data.stayOptions[0]
      .pricePerRoomPerNight,
  ).toEqual(aiPrice(25));
  expect(
    normalizeFares(
      {
        fares: {
          x: { basic: fake, standard: 30, premium: 40, pricing: "perPerson" },
        },
      },
      ["x"],
    ).x.basic,
  ).toEqual(aiPrice(25));
  expect(() =>
    normalizeFares(
      {
        fares: {
          x: {
            basic: verifiedPrice(0),
            standard: 30,
            premium: 40,
            pricing: "perPerson",
          },
        },
      },
      ["x"],
    ),
  ).toThrow();
});
it("accepts sourced user selections but rejects coercion and malformed metadata at the API boundary", () => {
  const raw = demoOptions(trip);
  const selections = Object.fromEntries(
    ["stayOptions", "localTransportOptions", "foodOptions"].map((k) => [
      k,
      raw[k][0],
    ]),
  );
  selections.stayOptions.pricePerRoomPerNight = verifiedPrice(0, timestamp);
  expect(validateTripInput({ ...trip, selections }).valid).toBe(true);
  selections.stayOptions.pricePerRoomPerNight = "10";
  expect(validateTripInput({ ...trip, selections }).valid).toBe(false);
});
