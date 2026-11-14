"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  MapGeoJSONFeature,
  Marker,
  Popup,
} from "maplibre-gl";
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
  /** Shown beside the pin, e.g. "Ichiran Ramen". */
  name?: string;
  icon?: ReactNode;
}

export interface MapArea {
  lat: number;
  lng: number;
  /** west, south, east, north */
  bbox?: readonly [number, number, number, number] | null;
}

/** A place shown by the map itself (a sight, a restaurant…) that the traveller clicked. */
export interface MapSpot {
  name: string;
  lat: number;
  lng: number;
  /** The map data's class, e.g. "museum", "restaurant". */
  kind: string;
  group: "sight" | "food" | "shop";
}

const KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const STYLE = (key: string) => `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`;
const ROUTE = "wf-route";
const ARROWS = "wf-route-arrows";
// sights from city level; food and shops once zoomed into a neighbourhood
const SPOT_LAYERS = [
  "wf-sights",
  "wf-sights-label",
  "wf-minor",
  "wf-minor-label",
  "wf-food",
  "wf-food-label",
];

/** Whether a map can be shown at all (a key is configured). */
export const mapsEnabled = !!KEY;

// OpenMapTiles "poi" classes worth visiting, by group. Big sights show from city level;
// temples, parks and galleries (there are thousands in a city) only close in.
const SIGHTS = [
  "attraction",
  "museum",
  "castle",
  "monument",
  "zoo",
  "aquarium",
  "theme_park",
  "viewpoint",
  "archeological_site",
];
const MINOR_SIGHTS = ["place_of_worship", "park", "garden", "art_gallery", "gallery", "ruins"];
const FOOD = ["restaurant", "fast_food", "cafe", "bar", "ice_cream", "food_court", "pub"];
const SHOPS = ["mall", "department_store", "gift", "marketplace"];

const NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name:en"],
  ["get", "name:latin"],
  ["get", "name"],
];

const token = (name: string, el: Element) =>
  getComputedStyle(el).getPropertyValue(name).trim() || "#000";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A gently curved leg from a to b (a quadratic curve bowed to one side), as [lng, lat]s. */
function leg(a: MapPin, b: MapPin): [number, number][] {
  const k = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180); // shrink longitude to match
  const ax = a.lng * k;
  const bx = b.lng * k;
  const dx = bx - ax;
  const dy = b.lat - a.lat;
  const cx = (ax + bx) / 2 - dy * 0.2;
  const cy = (a.lat + b.lat) / 2 + dx * 0.2;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t ** 2 * bx;
    const y = (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * cy + t ** 2 * b.lat;
    pts.push([x / k, y]);
  }
  return pts;
}

/** A small chevron for the middle of each leg, pointing along it. */
function arrowImage(color: string) {
  const size = 36;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(12, 8);
  g.lineTo(24, 18);
  g.lineTo(12, 28);
  g.stroke();
  return g.getImageData(0, 0, size, size);
}

function groupOf(kind: string): MapSpot["group"] {
  if (FOOD.includes(kind)) return "food";
  if (SHOPS.includes(kind)) return "shop";
  return "sight";
}

/**
 * An interactive map (MapLibre, MapTiler tiles): numbered pins with their names, joined in
 * order by curved arrows, over a map that shows sights (and restaurants when zoomed in).
 * Clicking a sight offers `pickLabel` (e.g. "Add to Thu, 24 Dec"), which calls `onPick`.
 * The library loads only when a map is on screen.
 */
export function MapView({
  pins,
  area,
  route = true,
  label,
  className,
  onPick,
  pickLabel = "Add",
}: {
  pins: MapPin[];
  area?: MapArea | null;
  /** Join the pins with a line, in order. */
  route?: boolean;
  /** Accessible name of the map. */
  label: string;
  className?: string;
  onPick?: (spot: MapSpot) => void;
  pickLabel?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const popup = useRef<Popup | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  /** Puts the pins (or the area) in view; kept for when the box changes size. */
  const frame = useRef<(animate: boolean) => void>(() => {});
  const pick = useRef({ onPick, pickLabel });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // the pins' bodies are React, rendered into the markers' elements
  const [bodies, setBodies] = useState<{ el: HTMLElement; pin: MapPin }[]>([]);

  useEffect(() => {
    pick.current = { onPick, pickLabel };
  });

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
        const el = box.current;
        const instance = new m.Map({
          container: el,
          style: STYLE(KEY),
          center: [0, 20],
          zoom: 1,
          attributionControl: { compact: true },
          cooperativeGestures: true, // page scroll stays page scroll; ctrl/two fingers to zoom
          fadeDuration: reducedMotion() ? 0 : 300,
        });
        instance.addControl(new m.NavigationControl({ showCompass: false }), "bottom-right");
        instance.on("load", () => {
          if (gone) return;
          readable(instance);
          addSpots(instance, el);
          setReady(true);
        });
        instance.on("error", (e) => {
          if (process.env.NODE_ENV !== "production") console.warn("Map:", e.error?.message);
          // a bad key or no network: say so instead of a blank box
          if (!gone && !instance.loaded() && e.error?.message) setFailed(true);
        });

        // a sight clicked: its name, and a button to add it
        const spotClick = (f: MapGeoJSONFeature, at: [number, number]) => {
          const props = f.properties as Record<string, string | undefined>;
          const name = props["name:en"] ?? props["name:latin"] ?? props.name;
          if (!name) return;
          const kind = props.class ?? "attraction";
          const spot: MapSpot = { name, lat: at[1], lng: at[0], kind, group: groupOf(kind) };
          const body = document.createElement("div");
          body.className = styles.popup;
          const title = document.createElement("strong");
          title.textContent = name;
          const what = document.createElement("span");
          what.textContent = kind.replace(/_/g, " ");
          body.append(title, what);
          if (pick.current.onPick) {
            const add = document.createElement("button");
            add.type = "button";
            add.className = styles.popupButton;
            add.textContent = pick.current.pickLabel;
            add.addEventListener("click", () => {
              popup.current?.remove();
              pick.current.onPick?.(spot);
            });
            body.append(add);
          }
          popup.current?.remove();
          popup.current = new m.Popup({ closeButton: true, offset: 10, maxWidth: "240px" })
            .setLngLat(at)
            .setDOMContent(body)
            .addTo(instance);
        };
        for (const layer of SPOT_LAYERS) {
          instance.on("click", layer, (e) => {
            const f = e.features?.[0];
            if (f?.geometry.type === "Point")
              spotClick(f, f.geometry.coordinates as [number, number]);
          });
          instance.on("mouseenter", layer, () => {
            instance.getCanvas().style.cursor = "pointer";
          });
          instance.on("mouseleave", layer, () => {
            instance.getCanvas().style.cursor = "";
          });
        }

        map.current = instance;
        // pin names that would cover another pin or name are hidden (the number stays)
        instance.on("moveend", () => declutter(el));
        if (process.env.NODE_ENV !== "production") {
          // lets the browser tests find what's on the map
          (el as HTMLElement & { wfMap?: MapLibreMap }).wfMap = instance;
        }
        // the card can change size after the map is made (layout, a dialog opening):
        // follow it, and keep the pins in view
        const watch = new ResizeObserver(() => {
          instance.resize();
          frame.current(false);
        });
        watch.observe(el);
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
  const pinsKey = JSON.stringify(pins.map((p) => [p.id, p.lat, p.lng, p.label, p.title, p.name]));
  const areaKey = JSON.stringify(area ?? null);
  const latestPins = useRef(pins);
  useEffect(() => {
    latestPins.current = pins;
  });

  // pins, the curved route between them, and the view
  useEffect(() => {
    void pinsKey;
    const pins = latestPins.current;
    const area = JSON.parse(areaKey) as MapArea | null;
    const m = map.current;
    const L = lib.current;
    if (!ready || !m || !L || !box.current) return;

    for (const mk of markers.current) mk.remove();
    const made = pins.map((pin) => {
      const el = document.createElement("div");
      el.className = styles.marker;
      // the number's centre sits on the place; the name runs to the right
      const marker = new L.Marker({ element: el, anchor: "left", offset: [-14, 0] })
        .setLngLat([pin.lng, pin.lat])
        .addTo(m);
      return { el, pin, marker };
    });
    markers.current = made.map((x) => x.marker);
    setBodies(made.map(({ el, pin }) => ({ el, pin })));

    const legs = {
      type: "FeatureCollection" as const,
      features:
        route && pins.length > 1
          ? pins.slice(1).map((b, i) => ({
              type: "Feature" as const,
              properties: {},
              geometry: { type: "LineString" as const, coordinates: leg(pins[i], b) },
            }))
          : [],
    };
    const source = m.getSource(ROUTE) as GeoJSONSource | undefined;
    if (source) source.setData(legs);
    else {
      const accent = token("--accent", box.current);
      m.addImage("wf-arrow", arrowImage(accent), { pixelRatio: 2 });
      m.addSource(ROUTE, { type: "geojson", data: legs });
      m.addLayer({
        id: ROUTE,
        type: "line",
        source: ROUTE,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": accent, "line-width": 3 },
      });
      m.addLayer({
        id: ARROWS,
        type: "symbol",
        source: ROUTE,
        layout: {
          "symbol-placement": "line-center",
          "icon-image": "wf-arrow",
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }

    frame.current = (animate: boolean) => {
      if (pins.length === 1) {
        m.easeTo({ center: [pins[0].lng, pins[0].lat], zoom: 14, animate });
      } else if (pins.length > 1) {
        const b = new L.LngLatBounds();
        for (const p of pins) b.extend([p.lng, p.lat]);
        // room for the names right of the pins, the zoom buttons and the credits
        m.fitBounds(b, {
          padding: { top: 48, right: 130, bottom: 48, left: 40 },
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
    frame.current(!reducedMotion());
  }, [ready, pinsKey, areaKey, route]);

  // once the pins' names are on screen, hide the ones that overlap
  useEffect(() => {
    if (box.current) declutter(box.current);
  }, [bodies]);

  if (!KEY) return null;
  return (
    <div className={`${styles.wrap} ${className ?? ""}`}>
      <div ref={box} className={styles.map} role="region" aria-label={label} />
      {bodies.map(({ el, pin }) =>
        createPortal(
          <div className={styles.pinRow} role="img" aria-label={pin.title} title={pin.title}>
            <span className={styles.pin}>{pin.label}</span>
            {pin.name ? (
              <span className={styles.pinTag} aria-hidden="true">
                {pin.icon}
                <span>{pin.name}</span>
              </span>
            ) : null}
          </div>,
          el,
          pin.id,
        ),
      )}
      {failed ? (
        <p className={styles.failed}>The map couldn&apos;t load. Check your connection.</p>
      ) : null}
    </div>
  );
}

/** Hide the names of pins that would cover an earlier pin or name; numbers always show. */
function declutter(root: HTMLElement) {
  const container = root.parentElement ?? root;
  const rows = [...container.querySelectorAll<HTMLElement>(`.${styles.pinRow}`)];
  const taken: DOMRect[] = rows.map((r) => r.firstElementChild!.getBoundingClientRect());
  const hit = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  for (const row of rows) {
    const tag = row.querySelector<HTMLElement>(`.${styles.pinTag}`);
    if (!tag) continue;
    tag.style.visibility = "";
    const own = row.firstElementChild!.getBoundingClientRect();
    const box = tag.getBoundingClientRect();
    if (taken.some((t) => t !== own && hit(t, box) && !(t.x === own.x && t.y === own.y))) {
      tag.style.visibility = "hidden";
    } else taken.push(box);
  }
}

/** Labels in English where the map data has them (else the local name). */
function readable(m: MapLibreMap) {
  for (const layer of m.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    const field = m.getLayoutProperty(layer.id, "text-field");
    if (field && JSON.stringify(field).includes("name")) {
      m.setLayoutProperty(layer.id, "text-field", NAME);
    }
  }
}

/** The map's own POI icons only show close in; ours show sights from city level, clickable. */
function addSpots(m: MapLibreMap, el: Element) {
  const style = m.getStyle();
  const source = Object.entries(style.sources).find(([, s]) => s.type === "vector")?.[0];
  if (!source) return;
  // hide the style's own POIs, except transport (stations, airports): ours replace them
  for (const layer of style.layers) {
    if (
      "source-layer" in layer &&
      layer["source-layer"] === "poi" &&
      !/station|transit|airport|rail/i.test(layer.id)
    ) {
      m.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
  const color: ExpressionSpecification = [
    "match",
    ["get", "class"],
    FOOD,
    token("--cat-food", el),
    SHOPS,
    token("--cat-shopping", el),
    token("--cat-sightseeing", el),
  ];
  const surface = token("--surface", el);
  const layers = (id: string, classes: string[], minzoom: number) => {
    const filter: ExpressionSpecification = [
      "all",
      ["has", "name"],
      ["match", ["get", "class"], classes, true, false],
    ];
    m.addLayer({
      id,
      type: "circle",
      source,
      "source-layer": "poi",
      minzoom,
      filter,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 16, 6],
        "circle-color": color,
        "circle-stroke-color": surface,
        "circle-stroke-width": 1.5,
      },
    });
    m.addLayer({
      id: `${id}-label`,
      type: "symbol",
      source,
      "source-layer": "poi",
      minzoom: minzoom + 1,
      filter,
      layout: {
        "text-field": NAME,
        "text-size": 11,
        "text-offset": [0, 0.8],
        "text-anchor": "top",
        "text-max-width": 8,
        "text-optional": true,
      },
      paint: { "text-color": color, "text-halo-color": surface, "text-halo-width": 1.5 },
    });
  };
  layers("wf-sights", SIGHTS, 12);
  layers("wf-minor", MINOR_SIGHTS, 15);
  layers("wf-food", [...FOOD, ...SHOPS], 16);
}
