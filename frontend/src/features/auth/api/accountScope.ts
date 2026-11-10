"use client";

import { hashKey, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { meKey, type User } from "./auth";

/** Who the cache belongs to: a user id, null for a guest, undefined before /auth/me answers. */
type Account = string | null | undefined;

const CHANNEL = "wayfar:account";
const ME_HASH = hashKey(meKey);

const accountOf = (data: User | null | undefined): Account =>
  data === undefined ? undefined : (data?.id ?? null);

/**
 * Drops everything cached for the previous account: queries showing on screen refetch as the
 * new one, the rest is emptied. Only /auth/me itself is kept (it already holds the new user).
 */
export function forgetAccountData(qc: QueryClient) {
  qc.getMutationCache().clear();
  void qc.resetQueries({ predicate: (q) => q.queryHash !== ME_HASH });
}

/**
 * Keeps one account's data from showing up for another. Mount once, inside the
 * QueryClientProvider. Whenever the logged-in account changes (log in, log out, session
 * expired, another account in another tab) the cache is cleared; other tabs of this site are
 * told to check who is logged in now, since they share the session cookie.
 */
export function AccountScope() {
  const qc = useQueryClient();

  useEffect(() => {
    let current: Account = accountOf(qc.getQueryData<User | null>(meKey));
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);

    const unsubscribe = qc.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.query.queryHash !== ME_HASH) return;
      const next = accountOf(event.query.state.data as User | null | undefined);
      if (next === undefined || next === current) return;
      const switched = current !== undefined;
      current = next;
      if (switched) {
        forgetAccountData(qc);
        channel?.postMessage({ account: next });
      }
    });

    if (channel) {
      channel.onmessage = (e: MessageEvent<{ account: string | null }>) => {
        // another tab logged in or out: ask the server who this tab belongs to now
        if (e.data?.account !== current) void qc.invalidateQueries({ queryKey: meKey });
      };
    }
    return () => {
      unsubscribe();
      channel?.close();
    };
  }, [qc]);

  return null;
}
