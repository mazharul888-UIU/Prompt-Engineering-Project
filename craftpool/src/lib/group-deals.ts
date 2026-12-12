import { z } from "zod";

export const groupDealTiersSchema = z.array(z.object({
  buyers: z.number().int().min(2).max(10000),
  discountPercent: z.number().int().min(1).max(90),
})).min(1).max(10).superRefine((tiers, context) => {
  for (let index = 1; index < tiers.length; index++) {
    if (tiers[index].buyers <= tiers[index - 1].buyers) context.addIssue({ code: "custom", path: [index, "buyers"], message: "Buyer thresholds must increase." });
    if (tiers[index].discountPercent <= tiers[index - 1].discountPercent) context.addIssue({ code: "custom", path: [index, "discountPercent"], message: "Discounts must increase at each tier." });
  }
});

export type GroupDealTier = z.infer<typeof groupDealTiersSchema>[number];

export function readGroupDealTiers(value: unknown): GroupDealTier[] {
  const parsed = groupDealTiersSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function discountForParticipants(tiers: GroupDealTier[], participantCount: number) {
  return tiers.filter((tier) => participantCount >= tier.buyers).at(-1)?.discountPercent ?? 0;
}

export function dealPriceInCents(basePrice: number, discountPercent: number) {
  return Math.round(Math.round(basePrice * 100) * (100 - discountPercent) / 100);
}

export function parseTierInput(value: string) {
  const parsed = value.split(",").map((pair) => {
    const [buyers, discountPercent, ...extra] = pair.trim().split(":");
    if (extra.length || !/^\d+$/.test(buyers ?? "") || !/^\d+$/.test(discountPercent ?? "")) return null;
    return { buyers: Number(buyers), discountPercent: Number(discountPercent) };
  });
  if (parsed.some((tier) => tier === null)) return null;
  const result = groupDealTiersSchema.safeParse(parsed);
  return result.success ? result.data : null;
}
