"use client";

import { useEffect, useId, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { CloseIcon, SearchIcon } from "@/shared/ui/icons";
import type { MapSpot } from "@/shared/ui/MapView";
import { usePlaceSearch, type FoundPlace } from "../api/places";
import styles from "./itinerary.module.css";

/** What kind of activity a search result makes ("hotel" → a stay, "ramen" → food…). */
export function groupOfKind(kind: string | null | undefined): MapSpot["group"] {
  const k = (kind ?? "").toLowerCase();
  if (/hotel|hostel|guest|motel|lodging|apartment|camp/.test(k)) return "stay";
  if (/restaurant|cafe|café|bar|pub|fast food|food|ramen|noodle|bakery|ice cream/.test(k))
    return "food";
  if (/station|railway|airport|aerodrome|bus|ferry|transit|subway|tram/.test(k)) return "transport";
  if (/shop|store|supermarket|mall|market|convenience|grocery|boutique/.test(k)) return "shop";
  return "sight";
}

const toSpot = (p: FoundPlace): MapSpot => ({
  name: p.name,
  lat: p.lat,
  lng: p.lng,
  kind: p.kind ?? "place",
  group: groupOfKind(p.kind),
});

/**
 * A search box over the map: places near what is on screen (in the trip's country).
 * Choosing one flies the map there and opens its card.
 */
export function MapSearch({
  country,
  near,
  onChoose,
}: {
  country?: string;
  near: { lat: number; lng: number } | null;
  onChoose: (spot: MapSpot) => void;
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [settled, setSettled] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const t = setTimeout(() => setSettled(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const search = usePlaceSearch(settled, country, near);
  const results = open && settled.trim().length >= 2 ? (search.data ?? []) : [];
  const problem =
    search.error instanceof ApiError
      ? search.error.message
      : open && search.isSuccess && settled.trim().length >= 2 && results.length === 0
        ? "Nothing found here. Try another name, or move the map."
        : null;
  const showList = open && (results.length > 0 || !!problem);

  const choose = (p: FoundPlace) => {
    setText(p.name);
    setOpen(false);
    setActive(-1);
    onChoose(toSpot(p));
  };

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
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          placeholder="Search hotels, sights, cafés…"
          autoComplete="off"
          maxLength={120}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => text.trim().length >= 2 && setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && results.length) {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % results.length);
            } else if (e.key === "ArrowUp" && results.length) {
              e.preventDefault();
              setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
            } else if (e.key === "Enter" && results.length) {
              e.preventDefault();
              choose(results[Math.max(0, active)]);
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
            onClick={() => {
              setText("");
              setSettled("");
              setOpen(false);
            }}
          >
            <CloseIcon size={12} />
          </button>
        ) : null}
      </div>
      {showList ? (
        problem ? (
          <p className={styles.mapSearchNote}>{problem}</p>
        ) : (
          <ul id={listId} role="listbox" aria-label="Places found" className={styles.mapSearchList}>
            {results.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={styles.mapSearchOption}
                // keep focus in the box until the click lands
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(p)}
                onPointerMove={() => setActive(i)}
              >
                <strong>{p.name}</strong>
                <span>
                  {p.kind ? `${p.kind} · ` : ""}
                  {p.address}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
