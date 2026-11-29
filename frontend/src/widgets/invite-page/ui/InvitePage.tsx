"use client";

import { useRouter } from "next/navigation";
import { nextStepPath, rememberAfterSignup, useLogout, useMe } from "@/features/auth";
import { AcceptInviteCard, type InviteViewer } from "@/features/trips";
import { AuthLayout } from "@/widgets/auth-layout";

const ASIDE = {
  title: "Plan together, travel together.",
  text: "Everyone sees the same itinerary and bookings, and each person gets visa checks for their own passport.",
};

/**
 * board AcceptInvite: an invite link, open to everyone. Logged out it leads through sign-up
 * (or log in) and back; logged in it joins the trip.
 */
export function InvitePage({ token }: { token: string }) {
  const me = useMe();
  const logout = useLogout();
  const router = useRouter();
  const here = `/invite/${encodeURIComponent(token)}`;
  const user = me.data;
  const viewer: InviteViewer = me.isPending
    ? undefined
    : user
      ? {
          email: user.email,
          signupDone: user.onboarding === "done",
          signupStepPath: nextStepPath(user.onboarding),
        }
      : null;

  const switchAccount = () =>
    logout.mutate(undefined, {
      onSettled: () => router.push(`/login?next=${encodeURIComponent(here)}`),
    });

  return (
    <AuthLayout
      slug="accept-invite"
      label="Trip invite"
      aside={ASIDE}
      topBar={
        user ? (
          <>
            <span>Not you?</span>
            <button
              type="button"
              onClick={switchAccount}
              disabled={logout.isPending}
              style={{
                padding: 0,
                border: 0,
                background: "none",
                font: "inherit",
                fontWeight: 600,
                color: "var(--text)",
                cursor: "pointer",
              }}
            >
              Switch account
            </button>
          </>
        ) : null
      }
    >
      <AcceptInviteCard
        token={token}
        viewer={viewer}
        onRememberInvite={() => rememberAfterSignup(here)}
        onSwitchAccount={switchAccount}
      />
    </AuthLayout>
  );
}
