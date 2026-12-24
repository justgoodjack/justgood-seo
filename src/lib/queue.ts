// When things go live. Only approved articles hold a place in the queue. Pure functions.
const add = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const weekday = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();
export const DEFAULT_DAYS = [1, 3, 5];
export const cleanDays = (d: unknown): number[] => { const x = Array.isArray(d) ? [...new Set(d.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : []; return x.length ? x : DEFAULT_DAYS; };

/** The next publishing day after today that no other article holds. */
export function nextSlot(today: string, days: number[], taken: string[]): string {
  const t = new Set(taken), ok = cleanDays(days);
  for (let i = 1; i < 400; i++) { const d = add(today, i); if (ok.includes(weekday(d)) && !t.has(d)) return d; }
  return add(today, 1);
}
/** Keep the date the author chose if it is free and still ahead. Otherwise take the next open place. */
export const placeInQueue = (wanted: string | null | undefined, today: string, days: number[], taken: string[]) => (wanted && wanted > today && !taken.includes(wanted) ? wanted : nextSlot(today, days, taken));

export interface Runway { approved: number; until: string | null; missed: string[]; next: string | null }
/** How long the approved articles last, and the first publishing days with nothing to post. */
export function runway(today: string, days: number[], approvedDates: string[]): Runway {
  const ok = cleanDays(days), have = approvedDates.filter((d) => d >= today).sort(), set = new Set(have);
  const slots: string[] = []; for (let i = 1; i <= 21; i++) { const d = add(today, i); if (ok.includes(weekday(d))) slots.push(d); }
  const firstGap = slots.findIndex((d) => !set.has(d));
  return { approved: have.length, next: have[0] ?? null, until: firstGap === -1 ? slots[slots.length - 1] : firstGap === 0 ? null : slots[firstGap - 1], missed: slots.filter((d) => !set.has(d)).slice(0, 4) };
}
