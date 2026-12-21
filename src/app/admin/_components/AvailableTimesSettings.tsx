"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_HOURS, generateSlots, validHours,
  type TimeCity, type Hours,
} from "@/lib/available-times";

export default function AvailableTimesSettings() {
  const [city,setCity] = useState<TimeCity>("kochi");
  const [hours,setHours] = useState<Record<TimeCity,Hours>>({
    kochi: DEFAULT_HOURS,
    kozhikode: DEFAULT_HOURS,
  });
  const [busy,setBusy] = useState(true);
  const [ready,setReady] = useState(false);
  const [message,setMessage] = useState("");

  useEffect(() => {
    fetch("/api/available-times", { cache: "no-store" })
      .then(async r => {
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        setHours(data.hours);
        setReady(true);
      })
      .catch(e => setMessage(e.message))
      .finally(() => setBusy(false));
  }, []);

  const current = hours[city];

  function change(field: "start" | "end", value: string) {
    setMessage("");
    setHours(prev => ({
      ...prev,
      [city]: { ...prev[city], [field]: value },
    }));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/available-times", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, hours: current }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setHours(prev => ({ ...prev, [city]: data.hours[city] }));
      setMessage("Available times saved.");
    } catch(e) {
      setMessage(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="available-times-settings">
      <h2>Available times</h2>
      <p>Set when customers can collect or receive orders.</p>

      <nav className="available-times-cities">
        {(["kochi","kozhikode"] as const).map(c => (
          <button key={c} disabled={busy}
            aria-pressed={city === c}
            onClick={() => { setCity(c); setMessage(""); }}>
            {c === "kochi" ? "Kochi" : "Kozhikode"}
          </button>
        ))}
      </nav>

      <div className="available-times-fields">
        <label>
          <span>Available from</span>
          <input type="time" value={current.start}
            disabled={busy || !ready}
            onChange={e => change("start",e.target.value)} />
        </label>
        <label>
          <span>Available until</span>
          <input type="time" value={current.end}
            disabled={busy || !ready}
            onChange={e => change("end",e.target.value)} />
        </label>
      </div>

      <h3>Customer time slots</h3>
      <div className="available-times-preview">
        {generateSlots(current).map(slot => (
          <span key={slot}>{slot}</span>
        ))}
      </div>

      {!validHours(current) &&
        <p role="alert">Closing time must be after opening time.</p>}

      <button className="available-times-save"
        disabled={busy || !ready || !validHours(current)}
        onClick={save}>
        {busy ? "Please wait…" : "Save available times"}
      </button>

      {message && <p role="status">{message}</p>}

      <p className="available-times-note">
        Existing orders retain their times.
        Trivandrum does not require time selection.
      </p>
    </section>
  );
}
