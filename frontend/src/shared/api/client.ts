import type { components } from "./schema";

export type Schemas = components["schemas"];

/** An error response from the API (RFC 7807 style, with per-field messages). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Machine-readable reason, e.g. "bad_credentials", "session_expired". */
    readonly type: string,
    message: string,
    /** Field name → message, ready to show under the input. */
    readonly fieldErrors: Record<string, string> = {},
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NETWORK_MESSAGE = "We couldn't reach Wayfar. Check your connection and try again.";

/**
 * Calls the backend through the same-site `/api` proxy so the httpOnly session cookie is sent.
 * Throws ApiError for any non-2xx response or network failure.
 */
export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "include",
      signal: init.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "network_error", NETWORK_MESSAGE);
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const body = (data ?? {}) as {
      type?: string;
      detail?: string;
      errors?: Record<string, string>;
    };
    const retry = Number(res.headers.get("Retry-After"));
    throw new ApiError(
      res.status,
      body.type ?? "http_error",
      body.detail ??
        (res.status >= 500 ? "Something went wrong on our side. Try again." : NETWORK_MESSAGE),
      body.errors ?? {},
      Number.isFinite(retry) && retry > 0 ? retry : undefined,
    );
  }
  return data as T;
}

/**
 * Sends a file (multipart form) through the same `/api` proxy, reporting how much has gone
 * (0–1) so a progress bar can follow. Fails with ApiError like `api()`.
 */
export function upload<T>(
  path: string,
  form: FormData,
  onProgress?: (done: number) => void,
  signal?: AbortSignal,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api${path}`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      const data = xhr.response as Record<string, unknown> | null;
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve(data as T);
        return;
      }
      const body = (data ?? {}) as {
        type?: string;
        detail?: string;
        errors?: Record<string, string>;
      };
      reject(
        new ApiError(
          xhr.status,
          body.type ?? "http_error",
          body.detail ??
            (xhr.status >= 500 ? "Something went wrong on our side. Try again." : NETWORK_MESSAGE),
          body.errors ?? {},
        ),
      );
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error", NETWORK_MESSAGE));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}
