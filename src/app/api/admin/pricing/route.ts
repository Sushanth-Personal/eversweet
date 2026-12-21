import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validRate, type Pricing } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = supabaseAdmin();

  const [settings, sizes] = await Promise.all([
    db.from("pricing_settings")
      .select("regular_rate,premium_rate,box_rates")
      .eq("id",true).maybeSingle(),
    db.from("box_sizes")
      .select("id,label,count,is_active")
      .order("count"),
  ]);

  if (settings.error || sizes.error) {
    return NextResponse.json(
      { error: "Pricing settings unavailable. Apply the pricing migration." },
      { status: 503 }
    );
  }

  const pricing: Pricing = {
    regular: settings.data?.regular_rate == null
      ? null : Number(settings.data.regular_rate),
    premium: settings.data?.premium_rate == null
      ? null : Number(settings.data.premium_rate),
    boxes: settings.data?.box_rates || {},
  };

  return NextResponse.json({
    pricing,
    sizes: sizes.data || [],
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);

  if (!body || !validRate(body.regular) ||
      !validRate(body.premium) ||
      !body.boxes ||
      typeof body.boxes !== "object" ||
      Array.isArray(body.boxes)) {
    return NextResponse.json(
      { error: "Enter valid prices." },
      { status: 400 }
    );
  }

  const db = supabaseAdmin();
  const { data: sizes, error: sizeError } = await db
    .from("box_sizes").select("count");

  if (sizeError) {
    return NextResponse.json(
      { error: "Could not load box sizes." },
      { status: 503 }
    );
  }

  const allowed = new Set((sizes || []).map(b => String(b.count)));

  for (const [count, raw] of Object.entries(body.boxes)) {
    const entry = raw as { regular: unknown; premium: unknown } | null;

    if (!allowed.has(count) ||
        !entry ||
        !validRate(entry.regular) ||
        !validRate(entry.premium)) {
      return NextResponse.json(
        { error: "Invalid custom box price." },
        { status: 400 }
      );
    }
  }

  const { error } = await db.rpc("save_pricing_settings", {
    p_regular: body.regular,
    p_premium: body.premium,
    p_box_rates: body.boxes,
  });

  if (error) {
    return NextResponse.json(
      { error: "Could not save pricing. Check the database migration." },
      { status: 500 }
    );
  }

  return GET();
}
