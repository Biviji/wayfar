import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { tripKeys } from "./trips";

export type TripPeople = Schemas["TripPeopleOut"];
export type PersonWithAccess = Schemas["PersonWithAccessOut"];
export type PendingInvite = Schemas["PendingInviteOut"];
export type CompanionRole = Schemas["RoleIn"]["role"];
export type InviteInfo = Schemas["InviteInfoOut"];

const peopleKey = (tripId: string) => ["trips", "people", tripId] as const;
const trip = (id: string) => `/trips/${encodeURIComponent(id)}`;

/** Everyone with access to the trip; the owner also gets the invites not answered yet. */
export const useTripPeople = (tripId: string, enabled = true) =>
  useQuery({
    queryKey: peopleKey(tripId),
    queryFn: () => api<TripPeople>(`${trip(tripId)}/people`),
    enabled,
  });

/** Each change answers with the new list; the trip's companion count changes too. */
function usePeopleChanged(tripId: string) {
  const qc = useQueryClient();
  return (people?: TripPeople) => {
    if (people) qc.setQueryData(peopleKey(tripId), people);
    else void qc.invalidateQueries({ queryKey: peopleKey(tripId) });
    void qc.invalidateQueries({ queryKey: tripKeys.one(tripId) });
  };
}

export function useInvite(tripId: string) {
  const changed = usePeopleChanged(tripId);
  return useMutation({
    mutationFn: (body: { email: string; role: CompanionRole }) =>
      api<TripPeople>(`${trip(tripId)}/invites`, { body }),
    onSuccess: changed,
  });
}

/** A new role for a companion (`kind: "person"`) or for an open invite. */
export function useSetRole(tripId: string) {
  const changed = usePeopleChanged(tripId);
  return useMutation({
    mutationFn: ({
      kind,
      id,
      role,
    }: {
      kind: "person" | "invite";
      id: string;
      role: CompanionRole;
    }) =>
      api<TripPeople>(
        `${trip(tripId)}/${kind === "person" ? "people" : "invites"}/${encodeURIComponent(id)}`,
        { method: "PATCH", body: { role } },
      ),
    onSuccess: changed,
  });
}

export function useCancelInvite(tripId: string) {
  const changed = usePeopleChanged(tripId);
  return useMutation({
    mutationFn: (inviteId: string) =>
      api<TripPeople>(`${trip(tripId)}/invites/${encodeURIComponent(inviteId)}`, {
        method: "DELETE",
      }),
    onSuccess: changed,
  });
}

/** The owner removes a companion, or you remove yourself (leaving the trip). */
export function useRemoveCompanion(tripId: string) {
  const changed = usePeopleChanged(tripId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId }: { userId: string; leaving?: boolean }) =>
      api<void>(`${trip(tripId)}/people/${encodeURIComponent(userId)}`, { method: "DELETE" }),
    onSuccess: (_, { leaving }) => {
      if (leaving) {
        qc.removeQueries({ queryKey: tripKeys.one(tripId) });
        qc.removeQueries({ queryKey: peopleKey(tripId) });
        void qc.invalidateQueries({ queryKey: tripKeys.list });
        return;
      }
      changed();
    },
  });
}

// ---------------- an invite link ----------------

const inviteUrl = (token: string) => `/invites/${encodeURIComponent(token)}`;

/** What the invite link shows; works before logging in. */
export const useInviteInfo = (token: string) =>
  useQuery({
    queryKey: ["invites", token],
    queryFn: () => api<InviteInfo>(inviteUrl(token)),
    retry: false,
  });

export function useAcceptInvite(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Schemas["JoinedOut"]>(`${inviteUrl(token)}/accept`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: tripKeys.list }),
  });
}

export function useDeclineInvite(token: string) {
  return useMutation({
    mutationFn: () => api<void>(`${inviteUrl(token)}/decline`, { method: "POST" }),
  });
}

/**
 * The invites picked on the create form, sent once the trip exists. Each is its own request,
 * so one bad address doesn't stop the others; answers the addresses that failed.
 */
export async function inviteAll(tripId: string, emails: string[]): Promise<string[]> {
  const results = await Promise.allSettled(
    emails.map((email) =>
      api<TripPeople>(`${trip(tripId)}/invites`, { body: { email, role: "editor" } }),
    ),
  );
  return emails.filter((_, i) => results[i]?.status === "rejected");
}
