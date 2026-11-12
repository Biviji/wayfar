"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Dropdown } from "./Dropdown";
import { ClockIcon } from "./icons";
import styles from "./picker.module.css";

interface TimeSelectProps {
  id: string;
  /** "HH:MM" (24-hour) or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Minutes between the suggested times (default 5). */
  step?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));

/** "930", "9:30", "09.30", "9" → "09:30" / "09:00"; anything else → null. */
export function parseTime(text: string): string | null {
  const t = text.trim();
  const m = /^(\d{1,2})(?:[:.h ]?(\d{2}))?$/.exec(t);
  if (!m) return null;
  let [h, min] = [Number(m[1]), Number(m[2] ?? 0)];
  // "930" reads as 9:30, not 93
  if (!m[2] && t.length >= 3) [h, min] = [Number(t.slice(0, -2)), Number(t.slice(-2))];
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
}

/**
 * A time field: type it ("14:30", "930") or pick it from a Wayfar hours | minutes list
 * (replaces the browser's own time popup). Put it inside <Field>; it fills the field's box.
 */
export const TimeSelect = forwardRef<HTMLInputElement, TimeSelectProps>(function TimeSelect(
  { id, value, onChange, onBlur, placeholder = "--:--", invalid, describedBy, step = 5 },
  ref,
) {
  const [open, setOpen] = useState(false);
  // what's typed but not a full time yet; null shows `value`
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const box = useRef<HTMLElement | null>(null);
  // stable, so the box is already set when the dropdown places itself
  const setBox = useCallback((el: HTMLDivElement | null) => {
    box.current = el?.parentElement ?? null;
  }, []);
  const panelId = useId();

  function commit() {
    if (draft === null) return;
    const t = draft.trim() === "" ? "" : parseTime(draft);
    if (t !== null && t !== value) onChange(t);
    setDraft(null);
  }

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) input.current?.focus();
    else onBlur?.();
  }

  return (
    <div className={styles.wrap} ref={setBox}>
      <input
        ref={(el) => {
          input.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        id={id}
        type="text"
        role="combobox"
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        placeholder={placeholder}
        className={`${styles.field} ${styles.timeInput}`}
        style={{ cursor: "text" }}
        value={draft ?? value}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onChange={(e) => {
          const text = e.target.value.replace(/[^\d:.]/g, "");
          setDraft(text);
          // a full time counts straight away (no need to leave the field)
          if (/^\d{1,2}[:.]\d{2}$/.test(text)) {
            const t = parseTime(text);
            if (t) onChange(t);
          }
        }}
        onBlur={(e) => {
          commit();
          const to = e.relatedTarget as Node | null;
          if (to && box.current?.contains(to)) return; // into the time list
          if (open && to) setOpen(false); // tabbed away
          if (!open || to) onBlur?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            // close only the list, not a dialog around it
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "Enter") {
            if (draft !== null) {
              e.preventDefault();
              commit();
            }
          } else if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            commit();
            setOpen(true);
          }
        }}
      />
      <button
        type="button"
        className={styles.clock}
        aria-label={open ? "Close the time list" : "Choose a time"}
        data-open={open || undefined}
        tabIndex={-1}
        onClick={() => {
          commit();
          if (open) close(true);
          else setOpen(true);
        }}
      >
        <ClockIcon size={16} />
      </button>
      <Dropdown
        open={open}
        onClose={close}
        anchors={[box]}
        label="Choose a time"
        id={panelId}
        minWidth={200}
        maxHeight={320}
      >
        <TimePanel
          value={draft !== null ? (parseTime(draft) ?? value) : value}
          step={step}
          onChange={onChange}
          onDone={() => close(true)}
        />
      </Dropdown>
    </div>
  );
});

/** The chosen option of a column, or its first one. */
const chosen = (list: HTMLElement | null) =>
  list?.querySelector<HTMLElement>('[aria-selected="true"]') ??
  list?.querySelector<HTMLElement>("[data-value]");

function TimePanel({
  value,
  step,
  onChange,
  onDone,
}: {
  value: string;
  step: number;
  onChange: (v: string) => void;
  onDone: () => void;
}) {
  const [h, m] = value ? value.split(":") : ["", ""];
  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_, i) => pad(i * step));
  // a time typed off the step (e.g. 14:41) still shows as chosen
  if (m && !minutes.includes(m)) {
    minutes.push(m);
    minutes.sort();
  }
  const hours = useRef<HTMLDivElement>(null);
  const mins = useRef<HTMLDivElement>(null);

  // centre the chosen values; focus the hour (or the minute after an hour is picked)
  useEffect(() => {
    for (const list of [hours.current, mins.current]) {
      const el = list?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (list && el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
    }
    const first = hours.current?.querySelector<HTMLElement>(
      value ? '[aria-selected="true"]' : '[data-value="09"]',
    );
    first?.focus({ preventScroll: true });
    if (!value) {
      const list = hours.current;
      if (list && first) list.scrollTop = first.offsetTop - 8;
    }
    // only when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.timePanel}>
      <div className={styles.columns}>
        <Column
          title="Hour"
          listRef={hours}
          items={HOURS}
          selected={h}
          other={mins}
          onPick={(hour) => {
            onChange(`${hour}:${m || "00"}`);
            // on to the minutes
            chosen(mins.current)?.focus({ preventScroll: true });
          }}
        />
        <Column
          title="Min"
          listRef={mins}
          items={minutes}
          selected={m}
          other={hours}
          onPick={(minute) => {
            onChange(`${h || "12"}:${minute}`);
            onDone();
          }}
        />
      </div>
      <div className={styles.footer}>
        <button
          type="button"
          className={styles.link}
          disabled={!value}
          onClick={() => {
            onChange("");
            onDone();
          }}
        >
          Clear
        </button>
        <button type="button" className={styles.link} onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}

function Column({
  title,
  listRef,
  items,
  selected,
  other,
  onPick,
}: {
  title: string;
  listRef: RefObject<HTMLDivElement | null>;
  items: string[];
  selected: string;
  /** The other column: ← / → move there. */
  other: RefObject<HTMLDivElement | null>;
  onPick: (v: string) => void;
}) {
  const labelId = useId();
  const tabStop = items.includes(selected) ? selected : items[0];

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const go = (j: number) => {
      const el = listRef.current?.querySelectorAll<HTMLElement>("[data-value]")[j];
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest" });
    };
    if (e.key === "ArrowDown") go(Math.min(i + 1, items.length - 1));
    else if (e.key === "ArrowUp") go(Math.max(i - 1, 0));
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
      chosen(other.current)?.focus({ preventScroll: true });
    else return;
    e.preventDefault();
  }

  return (
    <div className={styles.column}>
      <div id={labelId} className={styles.columnHead}>
        {title}
      </div>
      <div ref={listRef} role="listbox" aria-labelledby={labelId} className={styles.scroller}>
        {items.map((v, i) => (
          <button
            key={v}
            type="button"
            role="option"
            data-value={v}
            aria-selected={v === selected}
            tabIndex={v === tabStop ? 0 : -1}
            className={styles.option}
            onClick={() => onPick(v)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
