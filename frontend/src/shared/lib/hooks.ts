"use client";

import { useSyncExternalStore } from "react";

/* ---------------- current time, ticking once a second ---------------- */

const tickers = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribeToClock(onTick: () => void) {
  tickers.add(onTick);
  timer ??= setInterval(() => tickers.forEach((t) => t()), 1000);
  return () => {
    tickers.delete(onTick);
    if (tickers.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Current time in whole seconds since the epoch; 0 during server rendering. */
export function useNowSeconds(): number {
  return useSyncExternalStore(
    subscribeToClock,
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
}

/** Seconds left until `deadline` (epoch ms), counting down live. 0 when passed or unknown. */
export function useSecondsUntil(deadline: number | null | undefined): number {
  const now = useNowSeconds();
  if (!deadline || now === 0) return 0;
  return Math.max(0, Math.ceil(deadline / 1000 - now));
}

/* ---------------- browser storage ---------------- */

const STORAGE_EVENT = "wayfar:storage";

type Area = "local" | "session";
const area = (a: Area) => (a === "local" ? window.localStorage : window.sessionStorage);

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}

/** Reads a raw storage value and re-renders when it changes. null on the server or if blocked. */
export function useStoredString(which: Area, key: string): string | null {
  return useSyncExternalStore(
    subscribeToStorage,
    () => {
      try {
        return area(which).getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
}

/** Writes (or removes, with null) a storage value and notifies useStoredString readers. */
export function writeStored(which: Area, key: string, value: string | null) {
  try {
    if (value === null) area(which).removeItem(key);
    else area(which).setItem(key, value);
  } catch {
    /* storage blocked: nothing to remember */
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

/** True once running in the browser (false during server render and hydration). */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
