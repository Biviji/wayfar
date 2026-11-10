"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  addDays,
  formatDayLong,
  formatMonth,
  monthGrid,
  todayIso,
  type IsoDate,
} from "@/shared/lib/dates";
import styles from "./dateSelect.module.css";

interface DateSelectProps {
  id: string;
  /** "YYYY-MM-DD" or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  min?: IsoDate;
  max?: IsoDate;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Calendar opens on this month when nothing is chosen (default: today, kept within min/max). */
  openTo?: IsoDate;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** "15 Aug 2030" */
const formatShort = (iso: IsoDate) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const ym = (iso: IsoDate) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 });
const clamp = (d: IsoDate, min?: IsoDate, max?: IsoDate) =>
  min && d < min ? min : max && d > max ? max : d;

/**
 * A field that looks like an input and drops down a Wayfar calendar (replaces the browser's
 * own date picker). Put it inside <Field>; it fills the field's box.
 */
export const DateSelect = forwardRef<HTMLButtonElement, DateSelectProps>(function DateSelect(
  {
    id,
    value,
    onChange,
    onBlur,
    min,
    max,
    placeholder = "Choose a date",
    invalid,
    describedBy,
    openTo,
  },
  ref,
) {
  const [open, setOpen] = useState(false);
  // open towards the left when there is no room on the right (right-hand fields, phones)
  const [alignRight, setAlignRight] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popupId = useId();

  function close(returnFocus: boolean) {
    setOpen(false);
    onBlur?.();
    if (returnFocus) buttonRef.current?.focus();
  }

  // click outside closes
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, onBlur]);

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <button
        ref={(el) => {
          buttonRef.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        id={id}
        type="button"
        className={styles.field}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onClick={() => {
          if (open) return close(false);
          const box = wrapRef.current?.parentElement?.getBoundingClientRect();
          setAlignRight(!!box && box.left + 300 > window.innerWidth - 16);
          setOpen(true);
        }}
      >
        <span className={value ? styles.value : styles.placeholder}>
          {value ? formatShort(value) : placeholder}
        </span>
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : undefined }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <Calendar
          id={popupId}
          alignRight={alignRight}
          value={value || null}
          min={min}
          max={max}
          openTo={openTo}
          onPick={(d) => {
            onChange(d ?? "");
            close(true);
          }}
          onCancel={() => close(true)}
        />
      ) : null}
    </div>
  );
});

function Calendar({
  id,
  alignRight,
  value,
  min,
  max,
  openTo,
  onPick,
  onCancel,
}: {
  id: string;
  alignRight: boolean;
  value: IsoDate | null;
  min?: IsoDate;
  max?: IsoDate;
  openTo?: IsoDate;
  onPick: (d: IsoDate | null) => void;
  onCancel: () => void;
}) {
  const today = todayIso();
  const start = value ?? clamp(openTo ?? today, min, max);
  const [view, setView] = useState(() => ym(start));
  const [focusDay, setFocusDay] = useState<IsoDate>(start);
  const [mode, setMode] = useState<"days" | "years">("days");
  const gridRef = useRef<HTMLDivElement>(null);
  const yearsRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const inRange = (d: IsoDate) => !(min && d < min) && !(max && d > max);
  const minYm = min ? ym(min) : null;
  const maxYm = max ? ym(max) : null;
  const total = view.y * 12 + view.m;
  const canPrev = !minYm || total > minYm.y * 12 + minYm.m;
  const canNext = !maxYm || total < maxYm.y * 12 + maxYm.m;

  // move focus into the calendar when it opens and when the focused day changes
  useEffect(() => {
    if (mode === "days") {
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
    } else {
      const list = yearsRef.current;
      const el = list?.querySelector<HTMLButtonElement>("[data-current]");
      if (list && el) {
        // scroll only the year list, never the page
        list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
        el.focus({ preventScroll: true });
      }
    }
  }, [focusDay, view, mode]);

  function shiftMonth(delta: number) {
    const t = total + delta;
    const next = { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
    setView(next);
    // keep the same day number where possible
    const day = Math.min(
      Number(focusDay.slice(8, 10)),
      new Date(Date.UTC(next.y, next.m + 1, 0)).getUTCDate(),
    );
    const iso = `${next.y}-${String(next.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    setFocusDay(clamp(iso, min, max));
  }

  function moveTo(d: IsoDate) {
    const target = clamp(d, min, max);
    setFocusDay(target);
    setView(ym(target));
  }

  function onDayKey(e: KeyboardEvent<HTMLButtonElement>, day: IsoDate) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (e.key in moves) {
      e.preventDefault();
      moveTo(addDays(day, moves[e.key]));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      shiftMonth((e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1));
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (mode === "years") setMode("days");
      else onCancel();
    }
  }

  const firstYear = minYm?.y ?? 1900;
  const lastYear = maxYm?.y ?? ym(today).y + 20;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const todayAllowed = inRange(today);

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className={styles.popup}
      data-align={alignRight ? "right" : undefined}
      onKeyDown={onKeyDown}
    >
      <div className={styles.head}>
        <button
          type="button"
          id={titleId}
          className={styles.title}
          aria-label={`${formatMonth(view.y, view.m)}, choose a year`}
          aria-expanded={mode === "years"}
          onClick={() => setMode(mode === "days" ? "years" : "days")}
        >
          {formatMonth(view.y, view.m)}
          <Chevron up={mode === "years"} />
        </button>
        {mode === "days" ? (
          <div className={styles.navs}>
            <NavButton label="Previous month" disabled={!canPrev} onClick={() => shiftMonth(-1)}>
              <path d="m15 18-6-6 6-6" />
            </NavButton>
            <NavButton label="Next month" disabled={!canNext} onClick={() => shiftMonth(1)}>
              <path d="m9 6 6 6-6 6" />
            </NavButton>
          </div>
        ) : null}
      </div>

      {mode === "years" ? (
        <div ref={yearsRef} className={styles.years} role="listbox" aria-label="Years">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              role="option"
              aria-selected={y === view.y}
              data-current={y === view.y || undefined}
              className={styles.year}
              onClick={() => {
                const d = `${y}${focusDay.slice(4)}`;
                // 29 Feb in a non-leap year → 28 Feb
                const safe =
                  new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d
                    ? d
                    : `${y}${focusDay.slice(4, 8)}28`;
                moveTo(safe);
                setMode("days");
              }}
            >
              {y}
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={gridRef}
          role="grid"
          aria-label={formatMonth(view.y, view.m)}
          className={styles.grid}
        >
          <div role="row" className={styles.row}>
            {WEEKDAYS.map((d) => (
              <span key={d} role="columnheader" className={styles.weekday}>
                {d}
              </span>
            ))}
          </div>
          {monthGrid(view.y, view.m).map((week, i) => (
            <div role="row" key={i} className={styles.row}>
              {week.map((day, j) =>
                day ? (
                  <span role="gridcell" key={day} className={styles.cell}>
                    <button
                      type="button"
                      data-day={day}
                      className={styles.day}
                      data-selected={day === value || undefined}
                      data-today={day === today || undefined}
                      disabled={!inRange(day)}
                      tabIndex={day === focusDay ? 0 : -1}
                      aria-label={formatDayLong(day)}
                      aria-pressed={day === value}
                      onClick={() => onPick(day)}
                      onKeyDown={(e) => onDayKey(e, day)}
                    >
                      {Number(day.slice(8, 10))}
                    </button>
                  </span>
                ) : (
                  <span role="gridcell" key={`e${j}`} className={styles.cell} />
                ),
              )}
            </div>
          ))}
        </div>
      )}

      <div className={styles.footer}>
        <button type="button" className={styles.link} onClick={() => onPick(null)}>
          Clear
        </button>
        {todayAllowed ? (
          <button type="button" className={styles.link} onClick={() => onPick(today)}>
            Today
          </button>
        ) : null}
      </div>
    </div>
  );
}

function NavButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className={styles.nav}
      onClick={onClick}
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  );
}

const Chevron = ({ up }: { up: boolean }) => (
  <svg
    aria-hidden="true"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ transform: up ? "rotate(180deg)" : undefined }}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);
