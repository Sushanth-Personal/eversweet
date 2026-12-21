export type Rate = number | null;

export type BoxRates = {
  regular: Rate;
  premium: Rate;
};

export type Pricing = {
  regular: Rate;
  premium: Rate;
  boxes: Record<string, BoxRates>;
};

export const EMPTY_PRICING: Pricing = {
  regular: null,
  premium: null,
  boxes: {},
};

export function validRate(value: unknown): value is Rate {
  return value === null ||
    (typeof value === "number" &&
     Number.isFinite(value) &&
     value >= 0 &&
     value <= 1000000);
}

export function effectiveBoxRate(
  pricing: Pricing,
  count: number,
  category: "regular" | "premium",
): Rate {
  const custom = pricing.boxes[String(count)]?.[category];
  if (custom != null) return custom;

  const rate = pricing[category];
  return rate == null ? null : rate * count;
}

export function calculatePlanPrice(
  pricing: Pricing,
  plan: { box_size_id: string; flavours: Record<string, number> }[],
  boxes: { id: string; count: number }[],
  products: { id: string; is_premium?: boolean | null; price?: number | null }[],
): number | null {
  if (!plan.length) return null;

  let totalPaise = 0;

  for (const box of plan) {
    const size = boxes.find(b => b.id === box.box_size_id);
    if (!size || size.count <= 0) return null;

    let regular = 0;
    let premium = 0;
    let regularLegacy = 0;
    let premiumLegacy = 0;
    let regularMissing = false;
    let premiumMissing = false;

    for (const [id, quantity] of Object.entries(box.flavours || {})) {
      if (!Number.isSafeInteger(quantity) || quantity < 0) return null;
      if (!quantity) continue;

      const product = products.find(p => p.id === id);
      if (!product) return null;

      const price = Number(product.price);
      const valid = product.price != null && Number.isFinite(price) && price > 0;
      if (product.is_premium) {
        premium += quantity;
        if (valid) premiumLegacy += price * quantity;
        else premiumMissing = true;
      } else {
        regular += quantity;
        if (valid) regularLegacy += price * quantity;
        else regularMissing = true;
      }
    }

    if (regular + premium !== size.count) return null;

    const r = effectiveBoxRate(pricing, size.count, "regular");
    const p = effectiveBoxRate(pricing, size.count, "premium");

    if (regular && r === null && regularMissing) return null;
    if (premium && p === null && premiumMissing) return null;

    const regularTotal = r === null
      ? regularLegacy : regular * r / size.count;
    const premiumTotal = p === null
      ? premiumLegacy : premium * p / size.count;

    totalPaise += Math.round(100 * (regularTotal + premiumTotal));
  }

  return totalPaise / 100;
}
