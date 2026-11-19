import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import type { Likes } from "./recap";

export type Activity = Schemas["ActivityOut"];

export const feedKey = ["feed"] as const;

/** The home feed: journal days and trips shared by the people you follow, newest first. */
export const useFeed = () =>
  useQuery({
    queryKey: feedKey,
    queryFn: ({ signal }) => api<Activity[]>("/feed", { signal }),
  });

/** Every line of the feed about this trip gets the trip's likes. */
const withLikes = (feed: Activity[] | undefined, tripId: string, likes: Likes) =>
  feed?.map((a) => (a.trip.id === tripId ? { ...a, likes } : a));

/** Like / unlike a trip from the feed, shown straight away (and put back if it fails). */
export function useFeedLike() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, liked }: { tripId: string; liked: boolean }) =>
      api<Likes>(`/trips/${encodeURIComponent(tripId)}/like`, {
        method: liked ? "PUT" : "DELETE",
      }),
    onMutate: async ({ tripId, liked }) => {
      await qc.cancelQueries({ queryKey: feedKey });
      const before = qc.getQueryData<Activity[]>(feedKey);
      const now = before?.find((a) => a.trip.id === tripId)?.likes;
      if (now) {
        const count = Math.max(0, now.count + (liked ? 1 : -1));
        qc.setQueryData(feedKey, withLikes(before, tripId, { ...now, liked_by_me: liked, count }));
      }
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(feedKey, ctx.before);
    },
    onSuccess: (likes, { tripId }) => {
      qc.setQueryData<Activity[]>(feedKey, (feed) => withLikes(feed, tripId, likes));
      // the recap page shows the same likes
      void qc.invalidateQueries({ queryKey: ["public-trip"] });
    },
  });
}
