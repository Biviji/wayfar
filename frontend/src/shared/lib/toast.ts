/** Event the toast UI (PrototypeRuntime) listens for. */
export const TOAST_EVENT = "wayfar:toast";

export interface ToastDetail {
  message: string;
  /** Show it after the next page navigation instead of right away. */
  afterNavigation?: boolean;
}

/** Show a short confirmation message at the bottom of the screen. */
export function toast(message: string, options: { afterNavigation?: boolean } = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { message, ...options } }),
  );
}
