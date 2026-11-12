import { z } from "zod";

export const priceAmountSchema = z.number().finite().min(0).max(1e9);
const record = z
  .strictObject({
    amount: priceAmountSchema,
    source: z.enum(["ai-estimate", "user-verified"]).default("ai-estimate"),
    verifiedAt: z.iso.datetime({ offset: true }).optional(),
  })
  .transform(({ amount, source, verifiedAt }) => ({
    amount,
    source,
    ...(source === "user-verified" && verifiedAt ? { verifiedAt } : {}),
  }));
export const priceSchema = z.union([
  priceAmountSchema.transform((amount) => ({
    amount,
    source: /** @type {const} */ ("ai-estimate"),
  })),
  record,
]);
/** @typedef {import("zod").output<typeof priceSchema>} Price */
export const toPrice = (value) => priceSchema.parse(value);
export const aiPrice = (value) => ({
  amount: toPrice(value).amount,
  source: /** @type {const} */ ("ai-estimate"),
});
export const verifiedPrice = (amount, verifiedAt = undefined) =>
  priceSchema.parse({
    amount,
    source: "user-verified",
    ...(verifiedAt ? { verifiedAt } : {}),
  });
export const resetPrice = aiPrice;
export function priceAmount(value) {
  const result = priceSchema.safeParse(value);
  return result.success ? result.data.amount : 0;
}
/** Resolve a selected fare without changing the retained AI baseline. Legacy edits stay estimates. */
export function selectedFare(fare, tier, edit) {
  const value =
    edit != null && edit !== ""
      ? typeof edit === "string"
        ? Number(edit)
        : edit
      : fare?.[tier];
  const result = priceSchema.safeParse(value);
  return result.success ? result.data : null;
}
/** Count required selected-price slots, including missing prices as unverified. */
export function priceConfidence(items) {
  return {
    verified: items.filter((item) => {
      const result = priceSchema.safeParse(item);
      return result.success && result.data.source === "user-verified";
    }).length,
    total: items.length,
  };
}
