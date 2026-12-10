"use client";

import type { ReactNode } from "react";
import { routes } from "@/shared/config/routes";
import { useIsClient } from "@/shared/lib/hooks";
import { toast } from "@/shared/lib/toast";
import { ArrowRightIcon, ButtonLink } from "@/shared/ui";
import { useLogout, useMe } from "../api/auth";
import { nextStepPath } from "../model/routing";

/** The signed-in user on a public page. The server renders these pages for guests. */
function useVisitor() {
  const me = useMe();
  const hydrated = useIsClient();
  return hydrated ? (me.data ?? null) : null;
}

/**
 * The main button of the public pages. Guests are invited to sign up (`children`); someone
 * who already has an account continues where they stopped, and the button says so.
 */
export function StartLink({ size, children }: { size: "sm" | "lg"; children: ReactNode }) {
  const user = useVisitor();
  const icon = <ArrowRightIcon size={size === "sm" ? 14 : 15} />;
  return (
    <ButtonLink href={user ? nextStepPath(user.onboarding) : routes.register} pill size={size}>
      {user ? (user.onboarding === "done" ? "My trips" : "Finish setup") : children} {icon}
    </ButtonLink>
  );
}

/** Next to it in the header: `children` (Log in) for guests, Log out for everyone else. */
export function LoginOrLogout({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const user = useVisitor();
  const logout = useLogout();
  if (!user) return children;
  return (
    <button
      type="button"
      className={className}
      disabled={logout.isPending}
      onClick={() => logout.mutate(undefined, { onSuccess: () => toast("You're logged out") })}
    >
      Log out
    </button>
  );
}
