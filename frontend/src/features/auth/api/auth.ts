import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, type Schemas } from "@/shared/api/client";
import { writeStored } from "@/shared/lib/hooks";

export type User = Schemas["UserOut"];
export type Onboarding = User["onboarding"];

export const meKey = ["auth", "me"] as const;

/** The logged-in user, or null when nobody is logged in (or the session expired). */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async () => {
      try {
        return await api<User>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
}

/** Mutations that log someone in or change who they are update the cached user directly. */
function useUserMutation<TBody>(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) => api<User>(path, { body }),
    onSuccess: (user) => {
      qc.setQueryData(meKey, user);
      rememberUser(user);
    },
  });
}

export const useRegister = () => useUserMutation<Schemas["RegisterIn"]>("/auth/register");
export const useLogin = () => useUserMutation<Schemas["LoginIn"]>("/auth/login");
export const useVerifyEmail = () => useUserMutation<Schemas["VerifyEmailIn"]>("/auth/verify-email");
export const useResetPassword = () =>
  useUserMutation<Schemas["ResetPasswordIn"]>("/auth/reset-password");

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      // logging out on purpose: don't leave this person's name and email on a shared device
      forgetLastUser();
      qc.setQueryData(meKey, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    },
  });
}

/* ---------------- account settings ---------------- */

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["AccountUpdateIn"]) =>
      api<User>("/auth/me", { method: "PATCH", body }),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: (body: Schemas["ChangePasswordIn"]) => api<void>("/auth/password", { body }),
  });

/** What deleting the account takes with it (the Delete account dialog). */
export const useAccountSummary = (enabled: boolean) =>
  useQuery({
    queryKey: ["account", "summary"],
    queryFn: () => api<Schemas["AccountSummaryOut"]>("/account/summary"),
    enabled,
    staleTime: 0,
  });

/** A zip of everything in the account (the browser downloads it; the session cookie goes along). */
export const ACCOUNT_EXPORT_URL = "/api/account/export";

/** Deletes the account; the cache is cleared like a logout. */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["DeleteAccountIn"]) =>
      api<void>("/account", { method: "DELETE", body }),
    onSuccess: () => {
      forgetLastUser();
      qc.setQueryData(meKey, null);
    },
  });
}

/** Seconds until another verification code can be sent. */
export function useResendStatus(enabled: boolean) {
  return useQuery({
    queryKey: ["auth", "resend"],
    queryFn: () => api<Schemas["ResendOut"]>("/auth/verify-email/resend"),
    enabled,
    staleTime: 0,
  });
}

export const useResendCode = () =>
  useMutation({
    mutationFn: () => api<Schemas["ResendOut"]>("/auth/verify-email/resend", { method: "POST" }),
  });

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (body: Schemas["ForgotPasswordIn"]) =>
      api<Schemas["ResendOut"]>("/auth/forgot-password", { body }),
  });

/** Checks a reset link before showing the form; error = expired or already used. */
export function useResetInfo(token: string | null) {
  return useQuery({
    queryKey: ["auth", "reset", token],
    queryFn: () =>
      api<Schemas["ResetInfoOut"]>(`/auth/reset-password/${encodeURIComponent(token!)}`),
    enabled: !!token,
  });
}

/* ---------------- who was last logged in (for "Your session has expired") ---------------- */

export const LAST_USER_KEY = "wf_last_user";

export interface LastUser {
  name: string;
  email: string;
}

function rememberUser(user: User) {
  writeStored("local", LAST_USER_KEY, JSON.stringify({ name: user.name, email: user.email }));
}

export function parseLastUser(raw: string | null): LastUser | null {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<LastUser>) : null;
    return value?.name && value.email ? { name: value.name, email: value.email } : null;
  } catch {
    return null;
  }
}

export function forgetLastUser() {
  writeStored("local", LAST_USER_KEY, null);
}
