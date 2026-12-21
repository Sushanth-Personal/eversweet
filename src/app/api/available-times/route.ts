import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { DEFAULT_HOURS, validHours } from "@/lib/available-times";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await supabaseAdmin()
    .from("available_times")
    .select("city,start_time,end_time");

  if (error) return NextResponse.json(
    { error: "Available times database migration required." },
    { status: 503 }
  );

  const hours = {
    kochi: { ...DEFAULT_HOURS },
    kozhikode: { ...DEFAULT_HOURS },
  };

  for (const row of data || []) {
    if (row.city === "kochi" || row.city === "kozhikode") {
      const h = {
        start: row.start_time.slice(0,5),
        end: row.end_time.slice(0,5),
      };
      if (validHours(h)) hours[row.city as keyof typeof hours] = h;
    }
  }

  return NextResponse.json({ hours }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);

  if (!body || !["kochi","kozhikode"].includes(body.city)
      || !validHours(body.hours)) {
    return NextResponse.json(
      { error: "Closing time must be after opening time." },
      { status: 400 }
    );
  }

  const { error } = await supabaseAdmin()
    .from("available_times")
    .upsert({
      city: body.city,
      start_time: body.hours.start,
      end_time: body.hours.end,
    }, { onConflict: "city" });

  if (error) return NextResponse.json(
    { error: "Could not save available times." },
    { status: 500 }
  );

  return GET();
}
