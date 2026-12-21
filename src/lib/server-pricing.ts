import { supabaseAdmin } from "./supabase";
import {
  EMPTY_PRICING,
  calculatePlanPrice,
  type Pricing,
} from "./pricing";

export async function readPricing(): Promise<Pricing> {
  const { data, error } = await supabaseAdmin()
    .from("pricing_settings")
    .select("regular_rate,premium_rate,box_rates")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") {
      return EMPTY_PRICING;
    }
    throw Error("Could not load pricing settings.");
  }

  if (!data) return EMPTY_PRICING;

  return {
    regular: data.regular_rate == null ? null : Number(data.regular_rate),
    premium: data.premium_rate == null ? null : Number(data.premium_rate),
    boxes: data.box_rates || {},
  };
}

export async function quotePlan(
  plan: { box_size_id: string; flavours: Record<string, number> }[],
) {
  const db = supabaseAdmin();

  const [pricing, { data: boxes, error: boxError },
    { data: products, error: productError }] = await Promise.all([
    readPricing(),
    db.from("box_sizes").select("id,count"),
    db.from("products").select("id,is_premium,price"),
  ]);

  if (boxError || productError) {
    throw Error("Could not calculate order pricing.");
  }

  return calculatePlanPrice(pricing, plan, boxes || [], products || []);
}
