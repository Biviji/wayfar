import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { api, upload, type Schemas } from "@/shared/api/client";

export type Profile = Schemas["ProfileOut"];
export type Person = Schemas["PersonOut"];
export type PeopleKind = "followers" | "following";

/** "me" is the logged-in traveller; anything else is a username. */
export type ProfileRef = "me" | (string & {});

export const peopleKeys = {
  all: ["people"] as const,
  profile: (ref: ProfileRef) => ["people", "profile", ref] as const,
  list: (username: string, kind: PeopleKind, q: string) =>
    ["people", "list", username, kind, q] as const,
};

const path = (ref: ProfileRef) => `/people/${ref === "me" ? "me" : encodeURIComponent(ref)}`;

export const useProfile = (ref: ProfileRef) =>
  useQuery({
    queryKey: peopleKeys.profile(ref),
    queryFn: () => api<Profile>(path(ref)),
  });

/** A profile answer is stored under both its username and, for your own, "me". */
function storeProfile(qc: QueryClient, profile: Profile) {
  qc.setQueryData(peopleKeys.profile(profile.username), profile);
  if (profile.relation.is_me) qc.setQueryData(peopleKeys.profile("me"), profile);
}

export function useFollow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ username, follow }: { username: string; follow: boolean }) =>
      api<Profile>(`/people/${encodeURIComponent(username)}/follow`, {
        method: follow ? "PUT" : "DELETE",
      }),
    onSuccess: (profile) => {
      storeProfile(qc, profile);
      // counts and buttons elsewhere (your own profile, lists) change too
      void qc.invalidateQueries({ queryKey: ["people", "list"] });
      void qc.invalidateQueries({ queryKey: peopleKeys.profile("me") });
      // following can show trips (and so countries) shared with followers
      void qc.invalidateQueries({ queryKey: ["people", "countries", profile.username] });
    },
  });
}

export function useRemoveFollower() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) =>
      api<void>(`/people/me/followers/${encodeURIComponent(username)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: peopleKeys.all }),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ProfileUpdateIn"]) =>
      api<Profile>("/people/me", { method: "PATCH", body }),
    onSuccess: (profile) => {
      storeProfile(qc, profile);
      void qc.invalidateQueries({ queryKey: peopleKeys.all });
      void qc.invalidateQueries({ queryKey: ["auth", "me"] }); // the name in the header
    },
  });
}

export const usePeople = (username: string | undefined, kind: PeopleKind, q: string) =>
  useInfiniteQuery({
    queryKey: peopleKeys.list(username ?? "", kind, q),
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ offset: String(pageParam) });
      if (q) params.set("q", q);
      return api<Schemas["PeoplePage"]>(
        `/people/${encodeURIComponent(username!)}/${kind}?${params}`,
        { signal },
      );
    },
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_offset ?? undefined,
    enabled: !!username,
  });

/** Travellers by name or @username (2+ characters). */
export const useSearchPeople = (q: string) =>
  useQuery({
    queryKey: ["people", "search", q],
    queryFn: ({ signal }) => api<Person[]>(`/people/search?q=${encodeURIComponent(q)}`, { signal }),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  });

export type ProfileCountries = Schemas["ProfileCountriesOut"];
export type CountryVisit = Schemas["CountryVisitOut"];

/** A profile's Countries tab: from the trips this viewer may see. */
export const useProfileCountries = (username: string) =>
  useQuery({
    queryKey: ["people", "countries", username],
    queryFn: () => api<ProfileCountries>(`/people/${encodeURIComponent(username)}/countries`),
  });

/** Your profile photo: everywhere your avatar shows, it changes once saved. */
function useAvatarDone() {
  const qc = useQueryClient();
  return (profile: Profile) => {
    storeProfile(qc, profile);
    // lists, comments and trip pages that show you
    void qc.invalidateQueries({ queryKey: peopleKeys.all });
    void qc.invalidateQueries({ queryKey: ["public-trip"] });
    void qc.invalidateQueries({ queryKey: ["trip"] });
  };
}

export function useSetAvatar() {
  const done = useAvatarDone();
  return useMutation({
    mutationFn: ({ file, onProgress }: { file: File; onProgress?: (p: number) => void }) => {
      const form = new FormData();
      form.append("file", file);
      return upload<Profile>("/people/me/avatar", form, onProgress, undefined, "PUT");
    },
    onSuccess: done,
  });
}

export function useRemoveAvatar() {
  const done = useAvatarDone();
  return useMutation({
    mutationFn: () => api<Profile>("/people/me/avatar", { method: "DELETE" }),
    onSuccess: done,
  });
}
