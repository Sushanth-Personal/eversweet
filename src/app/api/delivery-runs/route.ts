import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function response(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function bearer(req: Request) {
  return req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
}

function clean(value: unknown, max = 2000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

type Stop = {
  id: string;
  number: number;
  name: string;
  phone: string;
  address: string;
  map: string;
  fulfillment: string;
  completed: boolean;
};

async function readRun(req: Request) {
  const token = bearer(req);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;

  const { data, error } = await supabaseAdmin()
    .from("delivery_runs")
    .select("stops, revision, expires_at")
    .eq("token_hash", hash(token))
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!Array.isArray(body.stops) ||
        body.stops.length < 1 ||
        body.stops.length > 200) {
      return response({ error: "Invalid order selection." }, 400);
    }

    const stops: Stop[] = body.stops.map((o: Record<string, unknown>) => ({
      id: clean(o.id, 100),
      number: Number(o.number),
      name: clean(o.name, 250),
      phone: clean(o.phone, 100),
      address: clean(o.address),
      map: clean(o.map),
      fulfillment: o.fulfillment === "Pickup" ? "Pickup" : "Delivery",
      completed: false,
    }));

    if (stops.some(o => !o.id || !Number.isInteger(o.number) || o.number < 1) ||
        new Set(stops.map(o => o.id)).size !== stops.length) {
      return response({ error: "Invalid customer information." }, 400);
    }

    const token = randomBytes(32).toString("hex");
    const { error } = await supabaseAdmin()
      .from("delivery_runs")
      .insert({ token_hash: hash(token), stops });

    if (error) throw error;
    return response({ token }, 201);
  } catch {
    return response({ error: "Could not create delivery run." }, 500);
  }
}

export async function GET(req: Request) {
  try {
    const run = await readRun(req);
    return run
      ? response(run)
      : response({ error: "Delivery link is invalid or expired." }, 404);
  } catch {
    return response({ error: "Could not load delivery run." }, 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const run = await readRun(req);
    if (!run) return response({ error: "Delivery link expired." }, 404);

    const body = await req.json();
    const stops = run.stops as Stop[];

    if (body.revision !== run.revision) {
      return response({ error: "Route changed. Refresh and try again." }, 409);
    }

    if (!Array.isArray(body.ids) ||
        !Array.isArray(body.completed) ||
        body.ids.length !== stops.length ||
        new Set(body.ids).size !== stops.length ||
        body.ids.some((id: string) => !stops.some(s => s.id === id)) ||
        body.completed.some((id: string) => !stops.some(s => s.id === id))) {
      return response({ error: "Invalid route." }, 400);
    }

    const completed = new Set(body.completed);
    const next = body.ids.map((id: string) => ({
      ...stops.find(s => s.id === id)!,
      completed: completed.has(id),
    }));

    const { data, error } = await supabaseAdmin()
      .from("delivery_runs")
      .update({ stops: next, revision: run.revision + 1 })
      .eq("token_hash", hash(bearer(req)))
      .eq("revision", run.revision)
      .gt("expires_at", new Date().toISOString())
      .select("stops, revision")
      .maybeSingle();

    if (error) throw error;
    if (!data) return response({ error: "Route changed. Refresh and try again." }, 409);
    return response(data);
  } catch {
    return response({ error: "Could not save delivery progress." }, 500);
  }
}
