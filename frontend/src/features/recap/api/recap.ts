import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type Recap = Schemas["RecapOut"];
export type RecapStop = Schemas["StopOut"];
export type RecapDay = Schemas["RecapDayOut"];
export type Likes = Schemas["LikesOut"];
export type Comment = Schemas["CommentOut"];
export type CommentsPage = Schemas["CommentsPage"];
type TripOut = Schemas["TripOut"];

export const recapKeys = {
  one: (username: string, tripId: string) => ["public-trip", username, tripId] as const,
  all: ["public-trip"] as const,
  comments: (tripId: string) => ["trip", tripId, "comments"] as const,
};

const enc = encodeURIComponent;

/** Someone's trip: the route, the places, the published journal, likes and comment count. */
export const useRecap = (username: string, tripId: string) =>
  useQuery({
    queryKey: recapKeys.one(username, tripId),
    queryFn: ({ signal }) =>
      api<Recap>(`/people/${enc(username)}/trips/${enc(tripId)}/recap`, { signal }),
  });

/** A journal photo's address for <img> (through the same-site proxy, with the session). */
export const photoSrc = (url: string) => `/api${url}`;

/** Like / unlike, shown straight away (and put back if it fails). */
export function useLike(username: string, tripId: string) {
  const qc = useQueryClient();
  const key = recapKeys.one(username, tripId);
  return useMutation({
    mutationFn: (liked: boolean) =>
      api<Likes>(`/trips/${enc(tripId)}/like`, { method: liked ? "PUT" : "DELETE" }),
    onMutate: async (liked) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Recap>(key);
      if (before) {
        const count = before.likes.count + (liked ? 1 : -1);
        qc.setQueryData<Recap>(key, {
          ...before,
          likes: { ...before.likes, liked_by_me: liked, count: Math.max(0, count) },
        });
      }
      return { before };
    },
    onError: (_e, _liked, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSuccess: (likes) => {
      const now = qc.getQueryData<Recap>(key);
      if (now) qc.setQueryData<Recap>(key, { ...now, likes });
    },
  });
}

/** The first few comments, or all of them (oldest first). */
export const useComments = (tripId: string, all: boolean) =>
  useQuery({
    queryKey: [...recapKeys.comments(tripId), all ? "all" : "first"],
    queryFn: ({ signal }) =>
      api<CommentsPage>(`/trips/${enc(tripId)}/comments?limit=${all ? 50 : 3}`, { signal }),
  });

export function useAddComment(username: string, tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      api<Comment>(`/trips/${enc(tripId)}/comments`, { method: "POST", body: { text } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: recapKeys.comments(tripId) });
      void qc.invalidateQueries({ queryKey: recapKeys.one(username, tripId) });
    },
  });
}

export function useDeleteComment(username: string, tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/trips/${enc(tripId)}/comments/${enc(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: recapKeys.comments(tripId) });
      void qc.invalidateQueries({ queryKey: recapKeys.one(username, tripId) });
    },
  });
}

/** A draft of yours with this trip's places (then you choose dates in the trip flow). */
export function useCopyTrip(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<TripOut>(`/trips/${enc(tripId)}/copy`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["trips"] }),
  });
}

/** Shares the journal as the trip's recap, or takes it back (the owner's own trip). */
export function usePublishRecap(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (publish: boolean) =>
      api<TripOut>(`/trips/${enc(tripId)}/recap`, { method: publish ? "PUT" : "DELETE" }),
    onSuccess: (trip) => {
      qc.setQueryData(["trips", "one", tripId], trip);
      void qc.invalidateQueries({ queryKey: ["trips", "list"] });
      void qc.invalidateQueries({ queryKey: recapKeys.all });
    },
  });
}
