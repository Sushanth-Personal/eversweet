export type TimeCity = "kochi" | "kozhikode";
export type Hours = { start: string; end: string };

export const DEFAULT_HOURS: Hours = {
  start: "11:00",
  end: "19:00",
};

export function validHours(h: Hours) {
  const pattern = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  return !!h && pattern.test(h.start) &&
    pattern.test(h.end) && h.start < h.end;
}

export function generateSlots(h: Hours) {
  if (!validHours(h)) return [];
  const minutes = (t: string) => {
    const [a,b] = t.split(":").map(Number);
    return a * 60 + b;
  };
  const clock = (n: number) => {
    const hour = Math.floor(n / 60);
    const minute = n % 60;
    return {
      time: `${hour % 12 || 12}${minute ? ":" + String(minute).padStart(2,"0") : ""}`,
      period: hour < 12 ? "AM" : "PM",
    };
  };
  const result: string[] = [];
  const end = minutes(h.end);
  for (let i = minutes(h.start); i < end; i += 120) {
    const a = clock(i);
    const b = clock(Math.min(i + 120, end));
    result.push(a.period === b.period
      ? `${a.time}–${b.time} ${b.period}`
      : `${a.time} ${a.period}–${b.time} ${b.period}`);
  }
  return result;
}
