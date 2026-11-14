"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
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
  /** The pin can be clicked: it opens a card like a place on the map (see `card`). */
  selectable?: boolean;
}

/** What the page can ask the map once it is ready. */
export interface MapApi {
  /**
   * Places of these map classes (e.g. ["cafe"]) around what is on screen, nearest to the
   * middle first, from the map data already loaded. Empty when zoomed out too far.
   */
  nearby: (classes: string[], limit?: number) => (MapSpot & { distance: number })[];
}

/** What a place's card says and offers, instead of the single "pick" button. */
export interface MapCard {
  note?: string;
  actions: { label: string; tone?: "primary" | "secondary" | "danger"; run: () => void }[];
}

export interface MapArea {
  lat: number;
  lng: number;
  /** west, south, east, north */
  bbox?: readonly [number, number, number, number] | null;
}

/**
 * A place the traveller clicked on the map: one the map shows (a sight, a supermarket…), or
 * any spot ("dropped": no name, the caller looks up the address).
 */
export interface MapSpot {
  name: string;
  lat: number;
  lng: number;
  /** The map data's class, e.g. "museum", "supermarket"; "pin" for a dropped pin. */
  kind: string;
  group: "sight" | "food" | "shop" | "transport" | "stay" | "other";
  dropped?: boolean;
}

/** What the filter chips show or hide. */
export type MapFilter = "sights" | "food" | "shops" | "stays" | "transport" | "services";
const FILTERS: { id: MapFilter; label: string }[] = [
  { id: "sights", label: "Sights" },
  { id: "food", label: "Food" },
  { id: "shops", label: "Shops" },
  { id: "stays", label: "Hotels" },
  { id: "transport", label: "Transport" },
  { id: "services", label: "Services" },
];

const KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const STYLE = (key: string) => `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`;
const ROUTE = "wf-route";
const ARROWS = "wf-route-arrows";
const CASING = "wf-route-casing";
/** The page's own places (`places`): dots from street level, names closer in. */
const PLACES = "wf-places";
const PLACES_LABEL = "wf-places-label";
const FILTER_OF: Record<MapSpot["group"], MapFilter> = {
  sight: "sights",
  food: "food",
  shop: "shops",
  stay: "stays",
  transport: "transport",
  other: "services",
};
/** The map area on screen (degrees) and how far in it is zoomed. */
export interface MapView {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
}
/**
 * The places the map can show, by layer: the style's own (with icons, from street level) and
 * ours, the big sights from city level, before the style's icons appear.
 */
const OUR_SIGHTS = "wf-sights";
const LAYER_GROUPS: Record<string, MapFilter> = {
  [OUR_SIGHTS]: "sights",
  [`${OUR_SIGHTS}-label`]: "sights",
  Tourism: "sights",
  Culture: "sights",
  Park: "sights",
  Food: "food",
  Shopping: "shops",
  Transport: "transport",
  Station: "transport",
  Public: "services",
  Sport: "services",
  Education: "services",
  Healthcare: "services",
};

/** Whether a map can be shown at all (a key is configured). */
export const mapsEnabled = !!KEY;

const BIG_SIGHTS = [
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
const STAYS = [
  "hotel",
  "hostel",
  "guest_house",
  "motel",
  "lodging",
  "apartment",
  "chalet",
  "campsite",
  "camp_site",
  "caravan_site",
];

/** What kind of activity a place on the map makes. */
function groupOf(layer: string, kind: string): MapSpot["group"] {
  const filter = LAYER_GROUPS[layer];
  if (STAYS.includes(kind)) return "stay";
  if (filter === "food") return "food";
  if (filter === "shops") return "shop";
  if (filter === "transport") return "transport";
  if (filter === "services") return "other";
  return "sight";
}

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

/** The legs between pins in order: along `paths` where given, else gentle curves. */
function routeLegs(pins: MapPin[], paths: ([number, number][] | null)[] | undefined) {
  return {
    type: "FeatureCollection" as const,
    features: pins.slice(1).map((b, i) => {
      const path = paths?.[i];
      return {
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "LineString" as const,
          coordinates: path && path.length > 1 ? path : leg(pins[i], b),
        },
      };
    }),
  };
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
  paths,
  label,
  className,
  onPick,
  pickLabel = "Add",
  filters = false,
  overlay,
  focus,
  onCenter,
  card,
  onReady,
  places,
  onView,
}: {
  pins: MapPin[];
  area?: MapArea | null;
  /** Join the pins with a line, in order. */
  route?: boolean;
  /**
   * The way each leg goes, e.g. along the roads: [lng, lat]s from pin i to pin i + 1. A leg
   * without one (null, or no `paths` yet) is drawn as a gentle curve.
   */
  paths?: ([number, number][] | null)[];
  /** Accessible name of the map. */
  label: string;
  className?: string;
  onPick?: (spot: MapSpot) => void;
  pickLabel?: string;
  /** Show chips to hide kinds of places (sights, food, shops…). */
  filters?: boolean;
  /** Shown over the top of the map, above the filter chips (e.g. a place search). */
  overlay?: ReactNode;
  /** Fly to this place and open its card (e.g. a search result). Change `key` to repeat. */
  focus?: (MapSpot & { key: string; pinId?: string }) | null;
  /** The map's centre after each move, e.g. to search near what is on screen. */
  onCenter?: (center: { lat: number; lng: number }) => void;
  /**
   * A card of its own for a place (e.g. "Chosen for this activity" with Remove), or null for
   * the usual one. A selectable pin's spot has `pinId`.
   */
  card?: (spot: MapSpot & { pinId?: string }) => MapCard | null;
  /** Called once the map has loaded, with ways to ask it things (see MapApi). */
  onReady?: (api: MapApi) => void;
  /** More places to show as dots (e.g. from our own places data), clickable like the map's. */
  places?: MapSpot[];
  /** What is on screen, once loaded and after each move (e.g. to load `places` for it). */
  onView?: (view: MapView) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const popup = useRef<Popup | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  /** Puts the pins (or the area) in view; kept for when the box changes size. */
  const frame = useRef<(animate: boolean) => void>(() => {});
  const pick = useRef({ onPick, pickLabel, onCenter, card, onReady, onView });
  /** Opens a place's card (set once the map exists). */
  const showSpot = useRef<(spot: MapSpot, at: [number, number], y: number) => void>(() => {});
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<MapFilter>>(new Set());
  // the pins' bodies are React, rendered into the markers' elements
  const [bodies, setBodies] = useState<{ el: HTMLElement; pin: MapPin }[]>([]);

  useEffect(() => {
    pick.current = { onPick, pickLabel, onCenter, card, onReady, onView };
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
          // the mouse wheel zooms the map (the page scrolls when the pointer is off the map)
          cooperativeGestures: false,
          fadeDuration: reducedMotion() ? 0 : 300,
        });
        instance.addControl(new m.NavigationControl({ showCompass: false }), "bottom-right");
        instance.on("load", () => {
          if (gone) return;
          readable(instance);
          addSpots(instance, el);
          addPlaces(instance, el);
          pick.current.onView?.(viewOf(instance));
          pick.current.onReady?.({ nearby: (classes, limit) => nearby(instance, classes, limit) });
          setReady(true);
        });
        instance.on("error", (e) => {
          if (process.env.NODE_ENV !== "production") console.warn("Map:", e.error?.message);
          // a bad key or no network: say so instead of a blank box
          if (!gone && !instance.loaded() && e.error?.message) setFailed(true);
        });

        // a place clicked: its name and a button to add it. Anywhere else: a dropped pin.
        const show = (spot: MapSpot & { pinId?: string }, at: [number, number], y: number) => {
          const custom = pick.current.card?.(spot) ?? null;
          const body = document.createElement("div");
          body.className = styles.popup;
          const title = document.createElement("strong");
          title.textContent = spot.dropped ? "Dropped pin" : spot.name;
          const what = document.createElement("span");
          what.textContent =
            custom?.note ??
            (spot.dropped ? "We'll look up the address" : spot.kind.replace(/_/g, " "));
          body.append(title, what);
          const actions: MapCard["actions"] = custom
            ? custom.actions
            : [{ label: pick.current.pickLabel, run: () => pick.current.onPick?.(spot) }];
          const row = document.createElement("div");
          row.className = styles.popupActions;
          for (const a of actions) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = styles.popupButton;
            button.dataset.tone = a.tone ?? "primary";
            button.textContent = a.label;
            button.addEventListener("click", () => {
              popup.current?.remove();
              a.run();
            });
            row.append(button);
          }
          if (actions.length) body.append(row);
          popup.current?.remove();
          popup.current = new m.Popup({
            closeButton: true,
            offset: 10,
            maxWidth: "240px",
            // near the top, open below the point (the filter chips are up there)
            anchor: y < 140 ? "top" : undefined,
          })
            .setLngLat(at)
            .setDOMContent(body)
            .addTo(instance);
        };
        showSpot.current = show;
        const placesAt = (point: [number, number]) =>
          instance.queryRenderedFeatures(point, {
            layers: [PLACES, PLACES_LABEL, ...Object.keys(LAYER_GROUPS)].filter((id) =>
              instance.getLayer(id),
            ),
          });
        instance.on("click", (e) => {
          if (!pick.current.onPick) return;
          const f = placesAt([e.point.x, e.point.y]).find((x) => x.geometry.type === "Point");
          const props = (f?.properties ?? {}) as Record<string, string | undefined>;
          const name = props["name:en"] ?? props["name:latin"] ?? props.name;
          if (f && f.geometry.type === "Point" && name) {
            const at = f.geometry.coordinates as [number, number];
            const ours = f.layer.id === PLACES || f.layer.id === PLACES_LABEL;
            const kind = props.class ?? props.kind ?? "attraction";
            const group = ours ? (props.group as MapSpot["group"]) : groupOf(f.layer.id, kind);
            show({ name, lat: at[1], lng: at[0], kind, group }, at, e.point.y);
          } else {
            const at: [number, number] = [e.lngLat.lng, e.lngLat.lat];
            show(
              { name: "", lat: at[1], lng: at[0], kind: "pin", group: "other", dropped: true },
              at,
              e.point.y,
            );
          }
        });
        instance.on("mousemove", (e) => {
          if (!pick.current.onPick) return;
          const over = placesAt([e.point.x, e.point.y]).length > 0;
          instance.getCanvas().style.cursor = over ? "pointer" : "";
        });

        map.current = instance;
        // pin names that would cover another pin or name are hidden (the number stays)
        // and again whenever the map moves or settles (at most once a frame): the pins can be
        // drawn mid-move, and a move that ends before them leaves stale names hidden
        let queued = 0;
        const recheck = () => {
          if (queued) return;
          queued = requestAnimationFrame(() => {
            queued = 0;
            declutter(el);
          });
        };
        instance.on("move", recheck);
        instance.on("idle", recheck);
        instance.on("moveend", () => {
          declutter(el);
          const c = instance.getCenter();
          pick.current.onCenter?.({ lat: c.lat, lng: c.lng });
          pick.current.onView?.(viewOf(instance));
        });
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
  const hasTop = !!overlay || filters;
  const selectableKey = pins
    .filter((p) => p.selectable)
    .map((p) => p.id)
    .join();
  const latestPaths = useRef(paths);
  useEffect(() => {
    latestPins.current = pins;
    latestPaths.current = paths;
  });

  // the roads came (or changed): redraw the legs only
  useEffect(() => {
    const m = map.current;
    const source = m?.getSource(ROUTE) as GeoJSONSource | undefined;
    if (!ready || !source) return;
    source.setData(routeLegs(route ? latestPins.current : [], paths));
  }, [ready, paths, route]);

  // pins, the curved route between them, and the view
  useEffect(() => {
    void pinsKey;
    void selectableKey;
    const pins = latestPins.current;
    const area = JSON.parse(areaKey) as MapArea | null;
    const m = map.current;
    const L = lib.current;
    if (!ready || !m || !L || !box.current) return;

    for (const mk of markers.current) mk.remove();
    const made = pins.map((pin) => {
      const el = document.createElement("div");
      el.className = styles.marker;
      if (pin.selectable) {
        // a pin that opens its card; the click stays off the map (no dropped pin under it)
        el.dataset.selectable = "";
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const spot = {
            name: pin.name ?? pin.title,
            lat: pin.lat,
            lng: pin.lng,
            kind: "planned",
            group: "other" as const,
            pinId: pin.id,
          };
          showSpot.current(spot, [pin.lng, pin.lat], 999);
        });
      }
      // the number's centre sits on the place; the name runs to the right
      const marker = new L.Marker({ element: el, anchor: "left", offset: [-14, 0] })
        .setLngLat([pin.lng, pin.lat])
        .addTo(m);
      return { el, pin, marker };
    });
    markers.current = made.map((x) => x.marker);
    setBodies(made.map(({ el, pin }) => ({ el, pin })));

    const legs = routeLegs(route ? pins : [], latestPaths.current);
    const source = m.getSource(ROUTE) as GeoJSONSource | undefined;
    if (source) source.setData(legs);
    else {
      const accent = token("--accent", box.current);
      m.addImage("wf-arrow", arrowImage(accent), { pixelRatio: 2 });
      m.addSource(ROUTE, { type: "geojson", data: legs });
      // a white edge under the line keeps it clear over roads of the same colour
      m.addLayer({
        id: CASING,
        type: "line",
        source: ROUTE,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": token("--surface", box.current), "line-width": 6 },
      });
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
          // more room on top under the search box and filter chips
          padding: { top: hasTop ? 120 : 48, right: 130, bottom: 48, left: 40 },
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
  }, [ready, pinsKey, selectableKey, areaKey, route, hasTop]);

  // a place to show (a search result): fly there and open its card
  const focusKey = focus?.key;
  const latestFocus = useRef(focus);
  useEffect(() => {
    latestFocus.current = focus;
  });
  useEffect(() => {
    const spot = latestFocus.current;
    const m = map.current;
    if (!ready || !m || !spot || !focusKey) return;
    const at: [number, number] = [spot.lng, spot.lat];
    m.flyTo({ center: at, zoom: Math.max(m.getZoom(), 16), animate: !reducedMotion() });
    m.once("moveend", () => showSpot.current(spot, at, 999));
  }, [ready, focusKey]);

  // the filter chips: hide the layers of the kinds switched off
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    for (const [id, group] of Object.entries(LAYER_GROUPS)) {
      if (m.getLayer(id))
        m.setLayoutProperty(id, "visibility", hidden.has(group) ? "none" : "visible");
    }
    // our places: by each place's own kind
    const shown: ExpressionSpecification = [
      "!",
      ["in", ["get", "filter"], ["literal", [...hidden]]],
    ];
    for (const id of [PLACES, PLACES_LABEL]) if (m.getLayer(id)) m.setFilter(id, shown);
  }, [ready, hidden]);

  // the page's places (e.g. what our data has in this part of the map)
  useEffect(() => {
    const source = map.current?.getSource(PLACES) as GeoJSONSource | undefined;
    if (!ready || !source) return;
    source.setData({
      type: "FeatureCollection",
      features: (places ?? []).map((p) => ({
        type: "Feature",
        properties: { name: p.name, kind: p.kind, group: p.group, filter: FILTER_OF[p.group] },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      })),
    });
  }, [ready, places]);

  // once the pins' names are on screen, hide the ones that overlap
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const frameId = requestAnimationFrame(() => declutter(el));
    return () => cancelAnimationFrame(frameId);
  }, [bodies]);

  if (!KEY) return null;
  return (
    <div className={`${styles.wrap} ${className ?? ""}`}>
      <div ref={box} className={styles.map} role="region" aria-label={label} />
      {overlay || filters ? (
        <div className={styles.top}>
          {overlay}
          {filters ? (
            <div className={styles.filters} role="group" aria-label="Show on the map">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={styles.filter}
                  aria-pressed={!hidden.has(f.id)}
                  onClick={() =>
                    setHidden((h) => {
                      const next = new Set(h);
                      if (next.has(f.id)) next.delete(f.id);
                      else next.add(f.id);
                      return next;
                    })
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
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

/** Named places of these classes in the loaded map data, nearest to the middle first. */
function nearby(m: MapLibreMap, classes: string[], limit = 8) {
  const source = Object.entries(m.getStyle().sources).find(([, s]) => s.type === "vector")?.[0];
  if (!source) return [];
  const c = m.getCenter();
  const k = Math.cos((c.lat * Math.PI) / 180);
  const seen = new Set<string>();
  const found: (MapSpot & { distance: number })[] = [];
  for (const f of m.querySourceFeatures(source, {
    sourceLayer: "poi",
    filter: ["all", ["has", "name"], ["match", ["get", "class"], classes, true, false]],
  })) {
    if (f.geometry.type !== "Point") continue;
    const props = f.properties as Record<string, string | undefined>;
    const name = props["name:en"] ?? props["name:latin"] ?? props.name;
    if (!name) continue;
    const [lng, lat] = f.geometry.coordinates;
    // the same place comes once from each tile it sits on
    const key = `${name}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const kind = props.class ?? classes[0];
    const distance = Math.hypot((lat - c.lat) * 111_000, (lng - c.lng) * 111_000 * k);
    found.push({ name, lat, lng, kind, group: groupOf("", kind), distance });
  }
  return found.sort((a, b) => a.distance - b.distance).slice(0, limit);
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

/** The map's own icons start at street level; ours show the big sights from city level. */
function viewOf(m: MapLibreMap): MapView {
  const b = m.getBounds();
  return {
    west: b.getWest(),
    south: b.getSouth(),
    east: b.getEast(),
    north: b.getNorth(),
    zoom: m.getZoom(),
  };
}

/** The layers for the page's own places: a dot in the kind's colour, the name under it. */
function addPlaces(m: MapLibreMap, el: Element) {
  const surface = token("--surface", el);
  const colour: ExpressionSpecification = [
    "match",
    ["get", "group"],
    "sight",
    token("--cat-sightseeing", el),
    "food",
    token("--cat-food", el),
    "shop",
    token("--cat-shopping", el),
    "stay",
    token("--cat-stay", el),
    "transport",
    token("--cat-transport", el),
    token("--cat-other", el),
  ];
  m.addSource(PLACES, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addLayer({
    id: PLACES,
    type: "circle",
    source: PLACES,
    minzoom: 13,
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 3, 16, 5],
      "circle-color": colour,
      "circle-stroke-color": surface,
      "circle-stroke-width": 1.5,
    },
  });
  m.addLayer({
    id: PLACES_LABEL,
    type: "symbol",
    source: PLACES,
    minzoom: 15,
    layout: {
      "text-field": ["get", "name"],
      "text-size": 11,
      "text-offset": [0, 0.7],
      "text-anchor": "top",
      "text-max-width": 8,
      "text-optional": true,
    },
    paint: { "text-color": colour, "text-halo-color": surface, "text-halo-width": 1.5 },
  });
}

function addSpots(m: MapLibreMap, el: Element) {
  const style = m.getStyle();
  const source = Object.entries(style.sources).find(([, s]) => s.type === "vector")?.[0];
  if (!source) return;
  const green = token("--cat-sightseeing", el);
  const surface = token("--surface", el);
  const filter: ExpressionSpecification = [
    "all",
    ["has", "name"],
    ["match", ["get", "class"], BIG_SIGHTS, true, false],
  ];
  m.addLayer({
    id: OUR_SIGHTS,
    type: "circle",
    source,
    "source-layer": "poi",
    minzoom: 11,
    maxzoom: 14,
    filter,
    paint: {
      "circle-radius": 4,
      "circle-color": green,
      "circle-stroke-color": surface,
      "circle-stroke-width": 1.5,
    },
  });
  m.addLayer({
    id: `${OUR_SIGHTS}-label`,
    type: "symbol",
    source,
    "source-layer": "poi",
    minzoom: 12,
    maxzoom: 14,
    filter,
    layout: {
      "text-field": NAME,
      "text-size": 11,
      "text-offset": [0, 0.8],
      "text-anchor": "top",
      "text-max-width": 8,
      "text-optional": true,
    },
    paint: { "text-color": green, "text-halo-color": surface, "text-halo-width": 1.5 },
  });
}
