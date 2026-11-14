"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import styles from "./mapView.module.css";

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  /** Shown in the pin, e.g. its number in the day's order. */
  label: string;
  /** Accessible name, e.g. "1. Visit Senso-ji, 10:00". */
  title: string;
}

export interface MapArea {
  lat: number;
  lng: number;
  /** west, south, east, north */
  bbox?: readonly [number, number, number, number] | null;
}

const KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const STYLE = (key: string) => `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`;
const ROUTE = "wf-route";

/** Whether a map can be shown at all (a key is configured). */
export const mapsEnabled = !!KEY;

const token = (name: string, el: Element) =>
  getComputedStyle(el).getPropertyValue(name).trim() || "currentColor";

/**
 * An interactive map (MapLibre, MapTiler tiles) with numbered pins joined in order by a line.
 * The library loads only when a map is on screen. With pins it frames them; without, it shows
 * `area` (e.g. the trip's country).
 */
export function MapView({
  pins,
  area,
  route = true,
  label,
  className,
}: {
  pins: MapPin[];
  area?: MapArea | null;
  /** Join the pins with a line, in order. */
  route?: boolean;
  /** Accessible name of the map. */
  label: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  /** Puts the pins (or the area) in view; kept for when the box changes size. */
  const frame = useRef<(animate: boolean) => void>(() => {});
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // create the map once
  useEffect(() => {
    if (!KEY || !box.current) return;
    let gone = false;
    void import("maplibre-gl")
      .then((m) => {
        if (gone || !box.current) return;
        lib.current = m;
        // the bundler serves the worker as its own file; tell MapLibre where it is
        m.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const instance = new m.Map({
          container: box.current,
          style: STYLE(KEY),
          center: [0, 20],
          zoom: 1,
          attributionControl: { compact: true },
          cooperativeGestures: true, // page scroll stays page scroll; ctrl/two fingers to zoom
          fadeDuration: reduced ? 0 : 300,
        });
        instance.addControl(new m.NavigationControl({ showCompass: false }), "top-right");
        instance.on("load", () => !gone && setReady(true));
        instance.on("error", (e) => {
          // a bad key or no network: say so instead of a blank box
          if (!gone && !instance.loaded() && e.error?.message) setFailed(true);
        });
        map.current = instance;
        // the card can change size after the map is made (layout, page transitions):
        // follow it, and keep the pins in view
        const watch = new ResizeObserver(() => {
          instance.resize();
          frame.current(false);
        });
        watch.observe(box.current);
        instance.once("remove", () => watch.disconnect());
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // redraw only when the pins or the area really change, not on every new array
  const pinsKey = JSON.stringify(pins);
  const areaKey = JSON.stringify(area ?? null);

  // pins, the line between them, and the view
  useEffect(() => {
    const pins = JSON.parse(pinsKey) as MapPin[];
    const area = JSON.parse(areaKey) as MapArea | null;
    const m = map.current;
    const L = lib.current;
    if (!ready || !m || !L || !box.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    for (const mk of markers.current) mk.remove();
    markers.current = pins.map((p) => {
      const el = document.createElement("div");
      el.className = styles.pin;
      el.textContent = p.label;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", p.title);
      el.title = p.title;
      return new L.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
    });

    const line = {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: route && pins.length > 1 ? pins.map((p) => [p.lng, p.lat]) : [],
      },
    };
    const source = m.getSource(ROUTE) as import("maplibre-gl").GeoJSONSource | undefined;
    if (source) source.setData(line);
    else {
      m.addSource(ROUTE, { type: "geojson", data: line });
      m.addLayer({
        id: ROUTE,
        type: "line",
        source: ROUTE,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": token("--accent", box.current),
          "line-width": 3,
          "line-dasharray": [2, 1.5],
        },
      });
    }

    frame.current = (animate: boolean) => {
      if (pins.length === 1) {
        m.easeTo({ center: [pins[0].lng, pins[0].lat], zoom: 14, animate });
      } else if (pins.length > 1) {
        const b = new L.LngLatBounds();
        for (const p of pins) b.extend([p.lng, p.lat]);
        // room for the zoom buttons (right) and the credits (bottom)
        m.fitBounds(b, {
          padding: { top: 40, right: 64, bottom: 56, left: 40 },
          maxZoom: 15,
          animate,
        });
      } else if (area?.bbox) {
        const [w, s, e, n] = area.bbox;
        m.fitBounds(
          [
            [w, s],
            [e, n],
          ],
          { padding: 16, animate },
        );
      } else if (area) {
        m.easeTo({ center: [area.lng, area.lat], zoom: 4, animate });
      }
    };
    m.resize();
    frame.current(!reduced);
  }, [ready, pinsKey, areaKey, route]);

  if (!KEY) return null;
  return (
    <div className={`${styles.wrap} ${className ?? ""}`}>
      <div ref={box} className={styles.map} role="region" aria-label={label} />
      {failed ? (
        <p className={styles.failed}>The map couldn&apos;t load. Check your connection.</p>
      ) : null}
    </div>
  );
}
