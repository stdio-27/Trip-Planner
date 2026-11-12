import { z } from "zod";
import { priceSchema, aiPrice } from "./prices.js";
import { TIERS, STAY_TYPES, LOCAL_PRICINGS } from "./choices.js";
const price = z
  .unknown()
  .default(0)
  .transform((v) => {
    const n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) && n >= 0 && n <= 1e9 ? n : 0;
  });
const sourcedPrice = z
  .unknown()
  .default(0)
  .transform((value, ctx) => {
    if (value !== null && typeof value === "object") {
      const parsed = priceSchema.safeParse(value);
      if (parsed.success) return parsed.data;
      ctx.addIssue({
        code: "custom",
        message: "Invalid price source or amount.",
      });
      return z.NEVER;
    }
    return aiPrice(price.parse(value));
  });
const text = z.string().trim().max(1000);
const base = { label: text.min(1), notes: text.default("") };
export const optionSchemas = {
  stayOptions: z.object({
    ...base,
    tier: z.enum(TIERS).catch("mid"),
    type: z.enum(STAY_TYPES).catch("other"),
    area: text.default(""),
    pricePerRoomPerNight: sourcedPrice,
  }),
  localTransportOptions: z.object({
    ...base,
    pricing: z.enum(LOCAL_PRICINGS).catch("perPerson"),
    pricePerDay: sourcedPrice,
  }),
  foodOptions: z.object({
    ...base,
    tier: z.enum(TIERS).catch("mid"),
    dailyPerPerson: price,
  }),
};
const hub = z.object({
  name: text.default(""),
  code: text.default(""),
  distanceKmToCity: price.optional(),
});
const schema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  assumptions: z.array(text).max(30).default([]),
  origin: z.object({ city: text, nearestAirport: hub, nearestStation: hub }),
  destination: z.object({
    city: text,
    arrivalAirport: hub,
    arrivalStation: hub,
  }),
  ...Object.fromEntries(
    Object.keys(optionSchemas).map((k) => [
      k,
      z.array(z.unknown()).max(20).default([]),
    ]),
  ),
});
export const groups = Object.keys(optionSchemas);
export const priceFields = {
  stayOptions: ["pricePerRoomPerNight"],
  localTransportOptions: ["pricePerDay"],
  foodOptions: ["dailyPerPerson"],
};
export function parseOptions(raw, { aiGenerated = false } = {}) {
  const result = schema.safeParse(raw);
  if (!result.success) return result;
  const data = result.data;
  for (const key of groups) {
    data[key] = data[key].flatMap((value) => {
      const item = optionSchemas[key].safeParse(value);
      if (!item.success) return [];
      if (aiGenerated && key !== "foodOptions")
        for (const field of priceFields[key])
          item.data[field] = aiPrice(item.data[field]);
      return [{ ...item.data, id: crypto.randomUUID() }];
    });
    if (!data[key].length)
      data[key] = [
        {
          ...optionSchemas[key].parse({
            label: "Custom",
            notes: "Enter your own estimate.",
            tier: "mid",
            type: "other",
            area: "",
            pricing: "perPerson",
          }),
          id: crypto.randomUUID(),
        },
      ];
  }
  return { success: true, data };
}
