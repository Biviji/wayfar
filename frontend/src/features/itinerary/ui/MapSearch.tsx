"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import {
  ArrowLeftIcon,
  BagIcon,
  BedIcon,
  BowlIcon,
  CloseIcon,
  CoffeeIcon,
  MuseumIcon,
  PillIcon,
  PinIcon,
  SearchIcon,
  TrainIcon,
  TreeIcon,
} from "@/shared/ui/icons";
import type { MapApi, MapSpot } from "@/shared/ui/MapView";
import { usePlaceSearch, type FoundPlace } from "../api/places";
import styles from "./itinerary.module.css";

/** What kind of activity a search result makes ("hotel" → a stay, "ramen" → food…). */
export function groupOfKind(kind: string | null | undefined): MapSpot["group"] {
  const k = (kind ?? "").toLowerCase();
  if (/hotel|hostel|guest|motel|lodging|apartment|camp/.test(k)) return "stay";
  if (/restaurant|cafe|café|bar|pub|fast food|food|ramen|noodle|bakery|ice cream/.test(k))
    return "food";
  if (/station|railway|airport|aerodrome|bus|ferry|transit|subway|tram/.test(k)) return "transport";
  if (/shop|store|supermarket|mall|market|convenience|grocery|boutique|pharmacy|chemist/.test(k))
    return "shop";
  return "sight";
}

/**
 * Kinds of places to suggest when the search is empty (like Google Maps' chips): the map
 * data's classes for each, and a word for the name search.
 */
interface Kind {
  id: string;
  label: string;
  /** "Cafés near here" */
  plural: string;
  icon: ReactNode;
  classes: string[];
  word: string;
}
const KINDS: Kind[] = [
  {
    id: "food",
    label: "Restaurants",
    plural: "Restaurants",
    icon: <BowlIcon size={15} />,
    classes: ["restaurant", "fast_food", "food_court"],
    word: "restaurant",
  },
  {
    id: "cafe",
    label: "Cafés",
    plural: "Cafés",
    icon: <CoffeeIcon size={15} />,
    classes: ["cafe", "bakery", "ice_cream"],
    word: "cafe",
  },
  {
    id: "hotel",
    label: "Hotels",
    plural: "Hotels",
    icon: <BedIcon size={15} />,
    classes: ["hotel", "hostel", "guest_house", "motel", "lodging"],
    word: "hotel",
  },
  {
    id: "sight",
    label: "Sights",
    plural: "Sights",
    icon: <PinIcon size={15} />,
    classes: ["attraction", "viewpoint", "monument", "castle", "archeological_site", "ruins"],
    word: "attraction",
  },
  {
    id: "museum",
    label: "Museums",
    plural: "Museums",
    icon: <MuseumIcon size={15} />,
    classes: ["museum", "art_gallery", "gallery"],
    word: "museum",
  },
  {
    id: "grocery",
    label: "Groceries",
    plural: "Supermarkets and groceries",
    icon: <BagIcon size={15} />,
    classes: ["supermarket", "grocery", "convenience"],
    word: "supermarket",
  },
  {
    id: "pharmacy",
    label: "Pharmacies",
    plural: "Pharmacies",
    icon: <PillIcon size={15} />,
    classes: ["pharmacy", "chemist"],
    word: "pharmacy",
  },
  {
    id: "station",
    label: "Stations",
    plural: "Stations",
    icon: <TrainIcon size={15} />,
    classes: ["railway", "bus"],
    word: "station",
  },
  {
    id: "park",
    label: "Parks",
    plural: "Parks",
    icon: <TreeIcon size={15} />,
    classes: ["park", "garden"],
    word: "park",
  },
];

interface Option {
  key: string;
  name: string;
  detail: string;
  spot: MapSpot;
  distance?: number;
}

const fromSearch = (p: FoundPlace): Option => ({
  key: p.id,
  name: p.name,
  detail: [p.kind, p.address].filter(Boolean).join(" · "),
  spot: {
    name: p.name,
    lat: p.lat,
    lng: p.lng,
    kind: p.kind ?? "place",
    group: p.group ?? groupOfKind(p.kind),
  },
});

/** "Café" → "cafe": kinds compared without case or accents. */
const plain = (t: string | null | undefined) =>
  (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const distanceText = (m: number) =>
  m < 950 ? `${Math.round(m / 50) * 50 || 50} m` : `${(m / 1000).toFixed(1)} km`;

/**
 * A search box over the map. Empty, it suggests kinds of places (Cafés, Hotels…); a kind
 * lists those nearest the middle of the map. Typing searches places by name nearby (in the
 * trip's country). Choosing one flies the map there and opens its card.
 */
export function MapSearch({
  country,
  near,
  nearby,
  onChoose,
}: {
  country?: string;
  near: { lat: number; lng: number } | null;
  /** The map's own places of a kind around the view (see MapApi). */
  nearby?: MapApi["nearby"];
  onChoose: (spot: MapSpot) => void;
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [settled, setSettled] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const t = setTimeout(() => setSettled(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  // a kind: the map's own places of it nearby, then name matches from the search
  const typed = kind ? "" : settled.trim();
  const search = usePlaceSearch(kind ? kind.word : typed, country, near);
  const local = useMemo(() => {
    // the map's middle (near) moved: "nearest" changed, so ask the map again
    if (!kind || !nearby || !open || !near) return [];
    return nearby(kind.classes, 10);
  }, [kind, nearby, open, near]);

  let options: Option[] = [];
  if (kind) {
    const seen = new Set(local.map((s) => s.name.toLowerCase()));
    const fromMap = local.map((s) => ({
      key: `map-${s.name}-${s.lat}`,
      name: s.name,
      detail: `${s.kind.replace(/_/g, " ")}`,
      spot: { ...s, group: groupOfKind(s.kind) },
      distance: s.distance,
    }));
    // name matches of the same kind fill up the list (they can be further away)
    const words = kind.classes.map((c) => c.replace(/_/g, " "));
    const fromNames = (search.data ?? [])
      .filter((p) => words.some((w) => plain(p.kind).includes(w)))
      .filter((p) => !seen.has(p.name.toLowerCase()))
      .map(fromSearch);
    options = [...fromMap, ...fromNames].slice(0, 15);
  } else if (typed.length >= 2) {
    options = (search.data ?? []).map(fromSearch);
  }

  // empty box: the kinds to choose from
  const showKinds = open && !kind && text.trim().length === 0;
  const loading = search.isFetching && options.length === 0;
  const problem =
    search.error instanceof ApiError
      ? search.error.message
      : (kind || typed.length >= 2) && !loading && search.isFetched && options.length === 0
        ? kind
          ? `No ${kind.plural.toLowerCase()} found here. Zoom in, or move the map.`
          : "Nothing found here. Try another name, or move the map."
        : null;
  const showList = open && (showKinds || !!kind || typed.length >= 2);
  const count = showKinds ? KINDS.length : options.length;

  const choose = (o: Option) => {
    setText(o.name);
    setKind(null);
    setOpen(false);
    setActive(-1);
    onChoose(o.spot);
  };
  const pickKind = (k: Kind) => {
    setKind(k);
    setText(k.plural);
    setActive(-1);
  };
  const reset = () => {
    setText("");
    setSettled("");
    setKind(null);
    setActive(-1);
  };
  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <div className={styles.mapSearch}>
      <div className={styles.mapSearchBox}>
        <SearchIcon size={15} />
        <input
          role="combobox"
          aria-label="Search places on the map"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          placeholder="Search hotels, sights, cafés…"
          autoComplete="off"
          maxLength={120}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setKind(null);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && count) {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % count);
            } else if (e.key === "ArrowUp" && count) {
              e.preventDefault();
              setActive((a) => (a <= 0 ? count - 1 : a - 1));
            } else if (e.key === "Enter" && showList && count) {
              e.preventDefault();
              if (showKinds) pickKind(KINDS[Math.max(0, active)]);
              else choose(options[Math.max(0, active)]);
            } else if (e.key === "Escape" && showList) {
              // close the list, not the dialog around the map
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
        />
        {text ? (
          <button
            type="button"
            className={styles.mapSearchClear}
            aria-label="Clear the search"
            // keep focus in the box, so the suggestions show again
            onPointerDown={(e) => e.preventDefault()}
            onClick={reset}
          >
            <CloseIcon size={12} />
          </button>
        ) : null}
      </div>
      {showList ? (
        <div
          className={styles.mapSearchList}
          // clicks inside keep focus in the box
          onPointerDown={(e) => e.preventDefault()}
        >
          {showKinds ? (
            <>
              <p className={styles.mapSearchHead}>Find nearby</p>
              <ul
                id={listId}
                role="listbox"
                aria-label="Kinds of places"
                className={styles.mapSearchCats}
              >
                {KINDS.map((k, i) => (
                  <li
                    key={k.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className={`${styles.mapSearchOption} ${styles.mapSearchCat}`}
                    onClick={() => pickKind(k)}
                    onPointerMove={() => setActive(i)}
                  >
                    {k.icon}
                    {k.label}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              {kind ? (
                <button type="button" className={styles.mapSearchBack} onClick={reset}>
                  <ArrowLeftIcon size={12} /> All kinds
                </button>
              ) : null}
              {kind && options.length ? (
                <p className={styles.mapSearchHead}>{kind.plural} near the middle of the map</p>
              ) : null}
              {problem ? (
                <p className={styles.mapSearchNote}>{problem}</p>
              ) : loading ? (
                <p className={styles.mapSearchNote}>Searching…</p>
              ) : (
                <ul id={listId} role="listbox" aria-label="Places found">
                  {options.map((o, i) => (
                    <li
                      key={o.key}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === active}
                      className={styles.mapSearchOption}
                      onClick={() => choose(o)}
                      onPointerMove={() => setActive(i)}
                    >
                      <strong>{o.name}</strong>
                      <span>
                        {o.distance !== undefined ? `${distanceText(o.distance)} · ` : ""}
                        {o.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
