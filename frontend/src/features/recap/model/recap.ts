import type { Likes, RecapStop } from "../api/recap";

/** [1, 2, 6] → "Day 1–2, 6"; [3] → "Day 3". */
export function dayRanges(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}–${sorted[j]}` : `${sorted[i]}`);
    i = j;
  }
  return parts.length ? `Day ${parts.join(", ")}` : "";
}

/** "Tbilisi → Kazbegi → Tbilisi": the stops in travel order, at most `max` of them. */
export function routeSummary(stops: RecapStop[], route: number[], max = 5): string {
  const names = route.map((i) => stops[i]?.name).filter((n): n is string => !!n);
  if (names.length <= max) return names.join(" → ");
  return [...names.slice(0, max - 1), "…", names[names.length - 1]].join(" → ");
}

/** "Liked by you, Mei Ling and 212 others"; empty when nobody has. */
export function likedLine(likes: Likes): string {
  const who = [...(likes.liked_by_me ? ["you"] : []), ...likes.names];
  if (!likes.count || !who.length) {
    return likes.count ? `${likes.count} ${likes.count === 1 ? "like" : "likes"}` : "";
  }
  const others = Math.max(0, likes.count - who.length);
  if (!others) return `Liked by ${who.length === 2 ? `${who[0]} and ${who[1]}` : who[0]}`;
  return `Liked by ${who.join(", ")} and ${others} ${others === 1 ? "other" : "others"}`;
}

/** "just now", "5 min ago", "3 hours ago", "2 days ago", then the date. */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  const h = Math.floor(s / 3600);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} ${d === 1 ? "day" : "days"} ago`;
  return `${num(iso.slice(0, 10))} ${mon(iso.slice(0, 10))}`;
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const num = (iso: string) => String(Number(iso.slice(8, 10)));
const mon = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

/** "12 – 21 Sep 2026", "28 Sep – 3 Oct 2026", "28 Dec 2026 – 3 Jan 2027". */
export function tripRange(start: string, end: string): string {
  const [ys, ms] = [start.slice(0, 4), start.slice(5, 7)];
  const [ye, me] = [end.slice(0, 4), end.slice(5, 7)];
  const last = `${num(end)} ${mon(end)} ${ye}`;
  if (ys !== ye) return `${num(start)} ${mon(start)} ${ys} – ${last}`;
  if (ms !== me) return `${num(start)} ${mon(start)} – ${last}`;
  return `${num(start)} – ${last}`;
}
