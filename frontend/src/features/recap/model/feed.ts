import type { Activity } from "../api/feed";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * What happened, after the person's name: "added 3 photos to Day 2 of", "wrote about Day 4
 * of", "is planning a trip". A journal line is followed by the trip's name.
 */
export function activityVerb(a: Activity): string {
  if (a.kind === "trip") {
    if (a.trip.state === "ongoing") return "is travelling now";
    if (a.trip.state === "past") return "finished a trip";
    return "is planning a trip";
  }
  const day = `Day ${a.day_number ?? 1} of`;
  if (a.photos.length > 0) return `added ${plural(a.photos.length, "photo")} to ${day}`;
  if (a.note) return `wrote about ${day}`;
  return `added ${plural(a.places.length, "place")} to ${day}`;
}

/** The photo grid: up to `max` shown, the rest as "+N" on the last one. */
export function photoGrid(photos: string[], max = 4) {
  const shown = photos.slice(0, max);
  return { shown, more: photos.length - shown.length };
}
