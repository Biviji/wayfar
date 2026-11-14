"use client";

import { useCallback, useEffect, useId, useRef, useState, type Ref, type RefCallback } from "react";
import { ApiError } from "@/shared/api/client";
import { Dropdown } from "@/shared/ui/Dropdown";
import { inputClassName } from "@/shared/ui/form";
import { PinIcon } from "@/shared/ui/icons";
import pickerStyles from "@/shared/ui/picker.module.css";
import { usePlaceSearch, type FoundPlace } from "../api/places";
import styles from "./itinerary.module.css";

export interface PickedPin {
  lat: number;
  lng: number;
  placeId: string | null;
}

/** Wait until typing pauses, so each key press isn't a search. */
function useSettled(value: string, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * The Place field: type freely, or pick a suggestion to pin the place on the map.
 * Typing after a pick removes the pin (the text no longer matches it).
 */
export function PlaceSearch({
  id,
  ref,
  value,
  pin,
  country,
  near,
  invalid,
  describedBy,
  onText,
  onPick,
  onBlur,
}: {
  id: string;
  ref?: Ref<HTMLInputElement>;
  value: string;
  pin: PickedPin | null;
  /** Only suggest places in this country (the trip's destination). */
  country?: string;
  /** Prefer places near here (e.g. the day's other stops). */
  near?: { lat: number; lng: number } | null;
  invalid?: boolean;
  describedBy?: string;
  onText: (text: string) => void;
  onPick: (place: FoundPlace) => void;
  onBlur?: () => void;
}) {
  const listId = useId();
  const [box, setBoxState] = useState<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLInputElement | null>(null);
  // the field is the dropdown's anchor, and the form's ref too
  const setBox: RefCallback<HTMLInputElement> = useCallback(
    (el: HTMLInputElement | null) => {
      boxRef.current = el;
      setBoxState(el);
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const query = useSettled(open ? value : "");
  const search = usePlaceSearch(query, country, near);
  const results = open && query.trim().length >= 2 ? (search.data ?? []) : [];
  const off =
    search.error instanceof ApiError && [502, 503, 429].includes(search.error.status)
      ? search.error.message
      : null;
  const showPanel = open && !!box && (results.length > 0 || !!off);

  const pick = (p: FoundPlace) => {
    onPick(p);
    setOpen(false);
    setActive(-1);
  };

  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <>
      <input
        id={id}
        ref={setBox}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={inputClassName}
        placeholder="Search a place, e.g. Senso-ji"
        autoComplete="off"
        maxLength={200}
        value={value}
        onChange={(e) => {
          onText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => value.trim().length >= 2 && !pin && setOpen(true)}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && results.length) {
            e.preventDefault();
            setOpen(true);
            setActive((a) => (a + 1) % results.length);
          } else if (e.key === "ArrowUp" && results.length) {
            e.preventDefault();
            setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
          } else if (e.key === "Enter" && showPanel && active >= 0 && results[active]) {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape" && showPanel) {
            // close the suggestions, not the dialog around them
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      <Dropdown
        open={showPanel}
        onClose={() => setOpen(false)}
        anchors={[boxRef]}
        label="Place suggestions"
        minWidth={340}
        maxHeight={320}
      >
        {off ? (
          <p className={styles.placeOff}>{off}</p>
        ) : (
          <ul id={listId} role="listbox" aria-label="Places" className={pickerStyles.list}>
            {results.map((p, i) => (
              <li
                key={p.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                className={`${pickerStyles.option} ${styles.placeOption}`}
                // keep focus in the field
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                onPointerMove={() => setActive(i)}
              >
                <span className={styles.placeIcon} aria-hidden="true">
                  <PinIcon size={14} />
                </span>
                <span className={styles.placeText}>
                  <strong>{p.name}</strong>
                  <span>{p.address}</span>
                </span>
                {p.kind ? <span className={pickerStyles.optionHint}>{p.kind}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Dropdown>
    </>
  );
}
