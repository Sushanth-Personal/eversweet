"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_HOURS, generateSlots,
  type Hours, type TimeCity,
} from "./available-times";

export function useAvailableTimes() {
  const [hours, setHours] = useState<Record<TimeCity, Hours>>({
    kochi: DEFAULT_HOURS,
    kozhikode: DEFAULT_HOURS,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/available-times", { cache: "no-store" })
      .then(r => {
        if (!r.ok) throw Error("Unavailable");
        return r.json();
      })
      .then(data => {
        if (active && data.hours) setHours(data.hours);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (city: string) =>
    generateSlots(hours[city as TimeCity] || DEFAULT_HOURS);
}
