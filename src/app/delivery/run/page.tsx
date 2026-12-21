"use client";

import { useEffect, useRef, useState } from "react";
import { DraggableStopList } from "../../tvm-delivery/DraggableStopList";
import "./route.css";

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

function mapsHref(stop: Stop) {
  if (stop.map) {
    try {
      const url = new URL(stop.map);
      const host = url.hostname.toLowerCase();
      if (url.protocol === "https:" &&
          (host === "maps.app.goo.gl" ||
           host === "goo.gl" ||
           host === "google.com" ||
           host === "www.google.com" ||
           host === "maps.google.com")) {
        return url.href;
      }
    } catch {}
  }
  return stop.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.address)}`
    : "";
}

export default function DeliveryRunPage() {
  const [token, setToken] = useState("");
  const [stops, setStops] = useState<Stop[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"list" | "single" | "reorder">("list");
  const [activeId, setActiveId] = useState("");

  async function load(key: string) {
    try {
      setLoading(true);
      setError("");
      const r = await fetch("/api/delivery-runs", {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setStops(data.stops);
      setRevision(data.revision);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load route.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const key = window.location.hash.slice(1);
    setToken(key);
    if (key) void load(key);
    else {
      setError("No delivery link was provided.");
      setLoading(false);
    }
  }, []);

  async function save(next: Stop[]) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/delivery-runs", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          revision,
          ids: next.map(s => s.id),
          completed: next.filter(s => s.completed).map(s => s.id),
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setStops(data.stops);
      setRevision(data.revision);
      return true;
    } catch (e) {
      setStops(previous => [...previous]);
      setError(e instanceof Error ? e.message : "Could not save changes.");
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const pending = stops.filter(s => !s.completed);
  const completed = stops.length - pending.length;
  const current = stops.find(s => s.id === activeId) || pending[0];

  function openStop(stop: Stop) {
    setActiveId(stop.id);
    setMode("single");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggle(stop: Stop) {
    if (busy) return;
    const next = stops.map(s =>
      s.id === stop.id ? { ...s, completed: !s.completed } : s
    );

    if (await save(next)) {
      if (mode === "single" && !stop.completed) {
        const following = next.find(s => !s.completed);
        setActiveId(following?.id || "");
      }
    }
  }

  function content(stop: Stop, index: number) {
    const map = mapsHref(stop);
    const phone = stop.phone.replace(/[^\d+]/g, "");

    return (
      <>
        <div className="er-customer-header">
          <span className="er-stop-number">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="er-customer-identity">
            <small>Customer #{stop.number}</small>
            <h2>{stop.name || "Unnamed customer"}</h2>
          </div>
          <span className={`er-badge ${stop.completed ? "done" : stop.fulfillment.toLowerCase()}`}>
            {stop.completed ? "Delivered" : stop.fulfillment}
          </span>
        </div>

        <div className="er-customer-details">
          <div className="er-info-row">
            <span className="er-info-icon" aria-hidden="true">☎</span>
            <div className="er-field">
              <small>Phone number</small>
              <strong>{stop.phone || "Not provided"}</strong>
            </div>
          </div>

          <div className="er-info-row">
            <span className="er-info-icon" aria-hidden="true">⌖</span>
            <div className="er-field">
              <small>{stop.fulfillment === "Pickup" ? "Pickup address" : "Delivery address"}</small>
              <p>{stop.address || "Not provided"}</p>

              {map ? (
                <a
                  className="er-map-link"
                  href={map}
                  target="_blank"
                  rel="noreferrer"
                >
                  {stop.map ? map : "Search address in Google Maps ↗"}
                </a>
              ) : <small>Map location not provided</small>}
            </div>
          </div>
        </div>

        <div className="er-actions er-contact-actions">
          {phone ? (
            <a className="er-call" href={`tel:${phone}`}>☎ Call customer</a>
          ) : <button disabled>Phone unavailable</button>}

          {map ? (
            <a className="er-navigate" href={map} target="_blank" rel="noreferrer">
              ↗ Navigate
            </a>
          ) : <button disabled>Map unavailable</button>}
        </div>

        {mode === "list" && (
          <button className="er-secondary" onClick={() => openStop(stop)}>
            Open customer →
          </button>
        )}

        <button
          className={`er-complete ${stop.completed ? "undo" : ""}`}
          disabled={busy}
          onClick={() => toggle(stop)}
        >
          {stop.completed ? "Undo completion" : "✓ Mark delivered"}
        </button>
      </>
    );
  }

  return (
    <main className="er-delivery">
      <header className="er-header">
        <div>
          <small>EVERSWEET</small>
          <h1>Delivery route</h1>
        </div>
        <button disabled={busy || loading || !token} onClick={() => load(token)}>
          ↻ Refresh
        </button>
      </header>

      {error && <p className="er-error" role="alert">{error}</p>}

      {loading ? <p className="er-empty">Loading delivery route…</p> : (
        <>
          <section className="er-stats">
            <div><strong>{stops.length}</strong><span>Total orders</span></div>
            <div><strong>{pending.length}</strong><span>Pending</span></div>
            <div><strong>{completed}</strong><span>Delivered</span></div>
          </section>

          <progress
            aria-label="Delivery progress"
            max={stops.length || 1}
            value={completed}
          />

          {stops.length > 0 && (
            <nav className="er-tabs">
              <button
                aria-pressed={mode === "list"}
                onClick={() => setMode("list")}
              >All customers</button>
              <button
                aria-pressed={mode === "single"}
                onClick={() => { setActiveId(pending[0]?.id || ""); setMode("single"); }}
              >One at a time</button>
              <button
                aria-pressed={mode === "reorder"}
                onClick={() => setMode("reorder")}
              >Reorder route</button>
            </nav>
          )}

          {mode === "list" ? (
            <>
              {stops.map((stop, index) => (
                <article
                  key={stop.id}
                  className={`er-card ${stop.completed ? "completed" : ""}`}
                >
                  {content(stop, index)}
                </article>
              ))}

              {!!pending.length && (
                <button className="er-complete" onClick={() => openStop(pending[0])}>
                  Start delivery route →
                </button>
              )}
            </>
          ) : mode === "reorder" ? (
            <section className="er-reorder-screen">
              <div className="er-route-heading">
                <h2>Reorder route</h2>
                <small>Drag customers into your preferred sequence.</small>
              </div>

              <DraggableStopList
                items={stops}
                getId={stop => stop.id}
                onReorder={next => { if (!busy) void save(next); }}
                renderItem={(stop, index, handle, dragging) => (
                  <div className={`er-compact-stop ${dragging ? "dragging" : ""} ${stop.completed ? "completed" : ""}`}>
                    <button
                      className="er-compact-handle"
                      disabled={busy}
                      {...handle}
                      aria-label={`Drag customer ${stop.number}`}
                    >⠿</button>

                    <strong>#{stop.number}</strong>
                    <span>{stop.address || "Address not provided"}</span>

                    <div className="er-compact-arrows">
                      <button
                        aria-label="Move up"
                        disabled={busy || index === 0}
                        onClick={() => {
                          const next = [...stops];
                          [next[index - 1], next[index]] = [next[index], next[index - 1]];
                          void save(next);
                        }}
                      >↑</button>
                      <button
                        aria-label="Move down"
                        disabled={busy || index === stops.length - 1}
                        onClick={() => {
                          const next = [...stops];
                          [next[index + 1], next[index]] = [next[index], next[index + 1]];
                          void save(next);
                        }}
                      >↓</button>
                    </div>
                  </div>
                )}
              />

              <button
                className="er-complete"
                disabled={busy}
                onClick={() => setMode("list")}
              >
                {busy ? "Saving…" : "Done"}
              </button>
            </section>
          ) : current ? (
            <>
              <article className="er-card">
                {content(current, stops.findIndex(s => s.id === current.id))}
              </article>

              <div className="er-actions">
                <button
                  disabled={stops.findIndex(s => s.id === current.id) <= 0}
                  onClick={() => setActiveId(stops[stops.findIndex(s => s.id === current.id) - 1].id)}
                >← Previous</button>

                <button
                  disabled={stops.findIndex(s => s.id === current.id) >= stops.length - 1}
                  onClick={() => setActiveId(stops[stops.findIndex(s => s.id === current.id) + 1].id)}
                >Next →</button>
              </div>
            </>
          ) : stops.length > 0 ? (
            <section className="er-empty">
              <h2>✓ All orders delivered</h2>
              <button onClick={() => setMode("list")}>Review all customers</button>
            </section>
          ) : (
            <p className="er-empty">No assigned orders.</p>
          )}
        </>
      )}
    </main>
  );
}
