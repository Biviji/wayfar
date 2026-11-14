"use client";

import { useState } from "react";
import { Dialog } from "@/shared/ui/Dialog";
import {
  MapView,
  mapsEnabled,
  type MapArea,
  type MapCard,
  type MapSpot,
} from "@/shared/ui/MapView";
import { metresBetween } from "../model/plan";
import { ExpandIcon, MapIcon } from "@/shared/ui/icons";
import type { Category } from "../api/itinerary";
import { CategoryIcon } from "./CategoryIcon";
import { SearchableMap } from "./SearchableMap";
import styles from "./itinerary.module.css";

export interface RouteStop {
  key: string;
  title: string;
  time: string;
  /** Its number in the day's plan (1 = the day's first activity), also on its pin. */
  n: number;
  /** The place as typed or picked (null: no place yet). */
  place?: string | null;
  category?: Category;
  /** Set when the place was picked from the search. */
  lat?: number | null;
  lng?: number | null;
}

const W = 320;
const H = 210;

/** Where stop `i` of `n` sits: left to right, gently up and down. */
function point(i: number, n: number) {
  const x = n === 1 ? W / 2 : 46 + (i * (W - 92)) / (n - 1);
  // high, low, high…: labels go above the high pins and below the low ones
  const wave = [0.36, 0.64, 0.3, 0.7, 0.38, 0.62, 0.32, 0.68];
  const y = n === 1 ? H / 2 : H * wave[i % wave.length];
  return { x, y };
}

/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function curve(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }
  return d;
}

const short = (s: string, max = 15) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What the map shows of the day, so a missing number makes sense: "2 of 3 activities on the
 * map · Not on the map: Arrive (no place yet)."
 */
function caption(stops: RouteStop[], pinned: number, dayLabel: string) {
  if (stops.length === 0) return `Nothing planned on ${dayLabel} yet.`;
  const off = stops.filter((s) => s.lat == null || s.lng == null);
  const head =
    pinned === 0
      ? "None of the day's activities is on the map yet"
      : off.length > 0
        ? `${pinned} of ${plural(stops.length, "activity", "activities")} on the map`
        : stops.length === 1
          ? "The activity is on the map"
          : stops.length === 2
            ? "Both activities on the map"
            : `All ${stops.length} activities on the map`;
  if (off.length === 0) return `${head}.`;
  const names = off.slice(0, 2).map((s) => s.title);
  const more = off.length > 2 ? ` and ${off.length - 2} more` : "";
  return `${head} · Not on the map: ${names.join(", ")}${more} (no pinned place).`;
}

/**
 * Board Plan's route card: the day's stops in order on a real map. Places picked from the
 * search are pins joined by a line; places typed by hand are counted but can't be shown.
 * Without a map key it falls back to the schematic.
 */
export function RouteMap({
  stops,
  dayLabel,
  area,
  onPick,
  country,
  onEditStop,
  onRemovePlace,
}: {
  stops: RouteStop[];
  dayLabel: string;
  /** Where to look when nothing is pinned (the trip's country). */
  area?: MapArea | null;
  /** A sight clicked on the map, to add to the day. */
  onPick?: (spot: MapSpot) => void;
  /** The trip's country: the expanded map's search looks there. */
  country?: string;
  /** A stop's card on the map: open the activity. */
  onEditStop?: (id: string) => void;
  /** A stop's card on the map: take its place off (the activity stays). */
  onRemovePlace?: (id: string) => void;
}) {
  const [big, setBig] = useState(false);
  if (!mapsEnabled) return <RouteSketch stops={stops.filter((s) => s.place)} dayLabel={dayLabel} />;
  const pinned = stops.filter(
    (s): s is RouteStop & { lat: number; lng: number } => s.lat != null && s.lng != null,
  );
  const pins = pinned.map((s) => ({
    id: s.key,
    lat: s.lat,
    lng: s.lng,
    label: String(s.n),
    title: `${s.n}. ${s.title}${s.time ? `, ${s.time}` : ""}`,
    name: s.title,
    icon: s.category ? <CategoryIcon category={s.category} size={13} bare /> : undefined,
    selectable: true,
  }));
  // a stop of the day: its pin, or the same place clicked on the map
  const stopAt = (spot: MapSpot & { pinId?: string }) =>
    spot.pinId
      ? pinned.find((s) => s.key === spot.pinId)
      : spot.dropped
        ? undefined
        : pinned.find((s) => s.place === spot.name || metresBetween(s, spot) < 40);
  const stopCard = (closeBig: boolean) => (spot: MapSpot & { pinId?: string }) => {
    const s = stopAt(spot);
    if (!s) return null;
    const actions: MapCard["actions"] = [];
    if (onEditStop)
      actions.push({
        label: "Edit",
        run: () => {
          if (closeBig) setBig(false);
          onEditStop(s.key);
        },
      });
    if (onRemovePlace)
      actions.push({ label: "Remove from map", tone: "danger", run: () => onRemovePlace(s.key) });
    return {
      note: `Stop ${s.n} of the day${s.time ? ` · ${s.time}` : " · any time"}`,
      actions,
    };
  };
  const pickLabel = `Add to ${dayLabel}`;
  // the expanded map is used instead of the small one, so picking from it closes it
  const pickBig = onPick
    ? (spot: MapSpot) => {
        setBig(false);
        onPick(spot);
      }
    : undefined;
  return (
    <section className={`${styles.card} ${styles.mapCard}`} aria-labelledby="route-title">
      <h2 id="route-title" className="sr-only">
        Route for {dayLabel}
      </h2>
      <div className={styles.liveMap}>
        <MapView
          pins={pins}
          area={area}
          label={`Map of ${dayLabel}`}
          onPick={onPick}
          pickLabel={pickLabel}
          card={stopCard(false)}
        />
        <button
          type="button"
          className={styles.mapExpand}
          aria-label="Expand the map"
          title="Expand the map"
          onClick={() => setBig(true)}
        >
          <ExpandIcon size={16} />
        </button>
      </div>
      <p className={styles.mapCaption}>
        {caption(stops, pinned.length, dayLabel)}{" "}
        {onPick
          ? "Click a place on the map, or anywhere to drop a pin, to add it."
          : "Pick a place from the search when adding an activity."}
      </p>
      <Dialog
        open={big}
        onClose={() => setBig(false)}
        title={`Route for ${dayLabel}`}
        subtitle={pinned.length ? plural(pinned.length, "stop", "stops") : undefined}
        width={1100}
      >
        {big ? (
          <div className={styles.bigLayout}>
            <ol className={styles.bigStops} aria-label={`Plan for ${dayLabel}`}>
              {stops.length === 0 ? (
                <li className={styles.bigEmpty}>
                  Nothing planned yet. Click a place on the map, or anywhere to drop a pin.
                </li>
              ) : null}
              {stops.map((s) => {
                const off = s.lat == null || s.lng == null;
                return (
                  <li key={s.key} className={styles.bigStop}>
                    <span className={styles.bigNum} data-off={off || undefined}>
                      {s.n}
                    </span>
                    <span className={styles.bigText}>
                      <strong>{s.title}</strong>
                      <span>
                        {s.time || "Any time"}
                        {off ? " · not on the map" : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className={styles.bigMap}>
              <SearchableMap
                country={country}
                pins={pins}
                area={area}
                label={`Large map of ${dayLabel}`}
                onPick={pickBig}
                pickLabel={pickLabel}
                card={stopCard(true)}
                filters
              />
            </div>
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}

/** Without a map: the day's stops in order, a schematic (order only, not distances). */
function RouteSketch({ stops, dayLabel }: { stops: RouteStop[]; dayLabel: string }) {
  const pts = stops.map((_, i) => point(i, stops.length));
  const labels = stops.length <= 5;
  return (
    <section className={`${styles.card} ${styles.mapCard}`} aria-labelledby="route-title">
      <h2 id="route-title" className="sr-only">
        Route for {dayLabel}
      </h2>
      <div className={styles.map}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="route-desc">
          <desc id="route-desc">
            {stops.length
              ? `Stops in order: ${stops.map((s, i) => `${i + 1}. ${s.title}`).join(", ")}`
              : "No stops yet"}
          </desc>
          {/* a quiet street grid and a river, for the look of a map */}
          <g className={styles.mapGrid}>
            {Array.from({ length: 9 }, (_, i) => (
              <line key={`v${i}`} x1={i * 40} y1={0} x2={i * 40 + 18} y2={H} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h${i}`} x1={0} y1={i * 40 + 10} x2={W} y2={i * 40 - 6} />
            ))}
          </g>
          <path
            className={styles.mapRiver}
            d={`M${W * 0.62},0 C${W * 0.55},70 ${W},120 ${W * 0.8},${H}`}
          />
          {pts.length > 1 ? <path className={styles.mapRoute} d={curve(pts)} /> : null}
          {pts.map((p, i) => (
            <g key={stops[i].key} transform={`translate(${p.x} ${p.y})`}>
              <circle className={styles.mapPinHalo} r={13} />
              <circle className={styles.mapPin} r={9.5} />
              <text className={styles.mapPinNum} y={4} textAnchor="middle">
                {i + 1}
              </text>
              {labels ? (
                <text
                  className={styles.mapLabel}
                  // keep the label inside the card at both ends
                  x={p.x < 60 ? -10 : p.x > W - 60 ? 10 : 0}
                  y={p.y < H / 2 ? -19 : 27}
                  textAnchor={p.x < 60 ? "start" : p.x > W - 60 ? "end" : "middle"}
                >
                  {short(stops[i].title)}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
        {stops.length === 0 ? (
          <p className={styles.mapEmpty}>
            <MapIcon size={18} />
            Add an activity with a place to see the day&apos;s route.
          </p>
        ) : null}
      </div>
      <p className={styles.mapCaption}>
        {stops.length
          ? `${stops.length} ${stops.length === 1 ? "stop" : "stops"} on ${dayLabel} · order only, not to scale`
          : `Route for ${dayLabel}`}
      </p>
    </section>
  );
}
