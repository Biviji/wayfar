"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LogoutButton,
  meKey,
  nextStepPath,
  takeAfterSignup,
  useMe,
  type User,
} from "@/features/auth";
import { TravelProfileForm } from "@/features/profile";
import { toast } from "@/shared/lib/toast";

/** Step 3 of sign-up: only for logged-in people with a verified email and no profile yet. */
export function TravelProfileStep() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const user = me.data;
  // Once saved we navigate ourselves; the guard below must not race us to /trips.
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (me.isPending || saved) return;
    if (!user) router.replace("/login?next=/register/travel-profile");
    else if (user.onboarding !== "travel_profile") router.replace(nextStepPath(user.onboarding));
  }, [me.isPending, user, saved, router]);

  if (!saved && (!user || user.onboarding !== "travel_profile")) {
    return <div aria-busy="true" style={{ minHeight: 600 }} />;
  }

  return (
    <TravelProfileForm
      onSaved={() => {
        setSaved(true);
        qc.setQueryData<User | null>(meKey, (u) => (u ? { ...u, onboarding: "done" } : u));
        toast(`Welcome to Wayfar, ${user?.name.split(" ")[0] ?? "traveller"}!`, {
          afterNavigation: true,
        });
        router.push(takeAfterSignup() ?? "/trips/new");
      }}
    />
  );
}

/** Top-right of the last sign-up steps: who is signing up, and a way out. */
export function SignedInAs() {
  const user = useMe().data;
  if (!user) return null;
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          border: "1px solid var(--control-border)",
          background: "#EEF2F7",
          fontSize: 12,
          fontWeight: 600,
          color: "var(--ink)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {user.name.charAt(0).toUpperCase()}
      </span>
      <span>
        <span className="sr-only">Signed in as </span>
        {user.email}
      </span>
      <LogoutButton
        style={{
          border: 0,
          padding: "8px 4px",
          background: "none",
          font: "inherit",
          fontWeight: 600,
          color: "var(--text)",
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      />
    </>
  );
}
