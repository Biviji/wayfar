"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import {
  addDays,
  daysInclusive,
  formatDay,
  formatDayLong,
  formatDayShort,
  formatMonth,
  monthGrid,
  todayIso,
  type IsoDate,
} from "@/shared/lib/dates";
import { Dropdown } from "./Dropdown";
import { SecondaryButton, SubmitButton } from "./form";
import styles from "./dateRange.module.css";

export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

interface DateRangePickerProps {
  open: boolean;
  /** `returnFocus`: Esc was pressed, focus goes back to the field. */
  onClose: (returnFocus: boolean) => void;
  onApply: (range: DateRange | null) => void;
  value: DateRange | null;
  /** The field box(es) the calendar drops down from. */
  anchors: RefObject<HTMLElement | null>[];
  /** Accessible name of the calendar. */
  title?: string;
  /** Earliest selectable day (default: today). */
  minDate?: IsoDate;
  /** Extra line under the summary for a complete range (e.g. passport validity). */
  note?: (range: DateRange) => ReactNode;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/**
 * Board DatePicker as a dropdown under the date fields: two months (one on phones),
 * depart/return boxes, day + night count, Apply.
 */
export function DateRangePicker(props: DateRangePickerProps) {
  const { open, onClose, title = "Travel dates", anchors } = props;
  return (
    <Dropdown
      open={open}
      onClose={onClose}
      anchors={anchors}
      label={title}
      width={620}
      maxHeight={600}
    >
      <div className={styles.dropBody}>
        <PickerBody {...props} />
      </div>
    </Dropdown>
  );
}

function PickerBody({ onClose, onApply, value, minDate, note }: DateRangePickerProps) {
  const min = minDate ?? todayIso();
  const [start, setStart] = useState<IsoDate | null>(value?.start ?? null);
  const [end, setEnd] = useState<IsoDate | null>(value?.end ?? null);
  const [editing, setEditing] = useState<"start" | "end">(value ? "start" : "start");
  const anchor = start ?? min;
  const [view, setView] = useState(() => ({
    y: Number(anchor.slice(0, 4)),
    m: Number(anchor.slice(5, 7)) - 1,
  }));
  const gridRef = useRef<HTMLDivElement>(null);
  // the day under the pointer while choosing the return date: previews the trip
  const [hover, setHover] = useState<IsoDate | null>(null);
  const today = todayIso();

  const next = view.m === 11 ? { y: view.y + 1, m: 0 } : { y: view.y, m: view.m + 1 };
  const minMonth = { y: Number(min.slice(0, 4)), m: Number(min.slice(5, 7)) - 1 };
  const canGoBack = view.y > minMonth.y || (view.y === minMonth.y && view.m > minMonth.m);

  function shift(delta: number) {
    setView((v) => {
      const total = v.y * 12 + v.m + delta;
      return { y: Math.floor(total / 12), m: total % 12 };
    });
  }

  function pick(day: IsoDate) {
    if (editing === "start" || !start || (start && end)) {
      setStart(day);
      setEnd(null);
      setEditing("end");
    } else if (day < start) {
      setStart(day);
    } else {
      setEnd(day);
      setEditing("start");
    }
  }

  function focusDay(day: IsoDate) {
    const y = Number(day.slice(0, 4));
    const m = Number(day.slice(5, 7)) - 1;
    const shown = [view, next].some((v) => v.y === y && v.m === m);
    if (!shown) setView({ y, m });
    requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`)?.focus(),
    );
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>, day: IsoDate) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const target = addDays(day, moves[e.key]);
    if (target >= min) focusDay(target);
  }

  const complete = start && end ? { start, end } : null;
  const previewEnd = !end && start && hover && hover > start ? hover : null;
  const rangeEnd = end ?? previewEnd;
  const shown = start && rangeEnd ? { start, end: rangeEnd } : null;
  const days = shown ? daysInclusive(shown.start, shown.end) : 0;

  const month = (y: number, m: number, side: "left" | "right") => (
    <div className={side === "right" ? styles.secondMonth : undefined}>
      <div className={styles.monthTitle}>{formatMonth(y, m)}</div>
      <div
        role="grid"
        aria-label={formatMonth(y, m)}
        className={styles.grid}
        onMouseLeave={() => setHover(null)}
      >
        <div role="row" className={styles.row}>
          {WEEKDAYS.map((d) => (
            <span key={d} role="columnheader" className={styles.weekday}>
              {d}
            </span>
          ))}
        </div>
        {monthGrid(y, m).map((week, wi) => (
          <div role="row" key={wi} className={styles.row}>
            {week.map((day, di) => {
              if (!day) return <span key={di} role="gridcell" className={styles.empty} />;
              const disabled = day < min;
              const isEdge = day === start || day === end;
              const range =
                start && rangeEnd && start !== rangeEnd && day >= start && day <= rangeEnd
                  ? day === start
                    ? "start"
                    : day === rangeEnd
                      ? "end"
                      : "mid"
                  : undefined;
              return (
                <span
                  key={day}
                  role="gridcell"
                  className={styles.cell}
                  data-range={range}
                  data-preview={(range && previewEnd) || undefined}
                  data-row-start={di === 0 || day.endsWith("-01") || undefined}
                  data-row-end={di === 6 || addDays(day, 1).endsWith("-01") || undefined}
                >
                  <button
                    type="button"
                    data-day={day}
                    className={styles.day}
                    data-selected={isEdge || undefined}
                    data-preview-end={day === previewEnd || undefined}
                    data-today={day === today || undefined}
                    onMouseEnter={() => setHover(day)}
                    onFocus={() => setHover(day)}
                    disabled={disabled}
                    aria-pressed={isEdge}
                    aria-label={`${formatDayLong(day)}${day === start ? ", departure" : day === end ? ", return" : ""}`}
                    tabIndex={
                      day ===
                      (start ??
                        (min >= `${y}-${String(m + 1).padStart(2, "0")}-01`
                          ? min
                          : `${y}-${String(m + 1).padStart(2, "0")}-01`))
                        ? 0
                        : -1
                    }
                    onClick={() => pick(day)}
                    onKeyDown={(e) => onKey(e, day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <div className={styles.ends}>
        <button
          type="button"
          className={styles.end}
          data-editing={editing === "start" || undefined}
          data-autofocus
          onClick={() => setEditing("start")}
        >
          <span className={styles.endLabel}>Depart</span>
          <span className={styles.endValue} data-placeholder={!start || undefined}>
            {start ? formatDay(start) : "Choose a date"}
          </span>
        </button>
        <button
          type="button"
          className={styles.end}
          data-editing={editing === "end" || undefined}
          onClick={() => start && setEditing("end")}
        >
          <span className={styles.endLabel}>Return</span>
          <span className={styles.endValue} data-placeholder={!end || undefined}>
            {end ? formatDay(end) : "Choose a date"}
          </span>
        </button>
      </div>

      <div className={styles.months} ref={gridRef}>
        <button
          type="button"
          className={styles.nav}
          style={{ left: 0 }}
          aria-label="Previous month"
          disabled={!canGoBack}
          onClick={() => shift(-1)}
        >
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.nav}
          style={{ right: 0 }}
          aria-label="Next month"
          onClick={() => shift(1)}
        >
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
        <div key={`${view.y}-${view.m}`} className={styles.monthPair}>
          {month(view.y, view.m, "left")}
          {month(next.y, next.m, "right")}
        </div>
      </div>

      <div className={styles.footer}>
        <div aria-live="polite" className={styles.summary} data-empty={!complete || undefined}>
          {shown ? (
            <>
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0 }}
              >
                <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>
                <strong>
                  {formatDayShort(shown.start)} → {formatDayShort(shown.end)} · {days} day
                  {days === 1 ? "" : "s"}, {days - 1} night{days - 1 === 1 ? "" : "s"}
                </strong>
                {complete ? <> {note?.(complete)}</> : " · click to set the return date"}
              </span>
            </>
          ) : (
            <span>
              <strong>{start ? "Step 2 of 2:" : "Step 1 of 2:"}</strong>{" "}
              {start ? "now choose the day you come back." : "choose the day you leave."}
            </span>
          )}
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.clearDates}
            disabled={!start}
            onClick={() => {
              setStart(null);
              setEnd(null);
              setEditing("start");
            }}
          >
            Clear dates
          </button>
          <SecondaryButton onClick={() => onClose(true)}>Cancel</SecondaryButton>
          <SubmitButton
            type="button"
            style={{ width: "auto", padding: "0 24px" }}
            disabled={!complete && !!start}
            onClick={() => onApply(complete)}
          >
            Apply
          </SubmitButton>
        </div>
      </div>
    </>
  );
}
