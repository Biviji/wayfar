"use client";

import { toast } from "@/shared/lib/toast";
export { Avatar } from "@/shared/ui/Avatar";
import { useFollow, type Profile, type Person } from "../api/people";
import styles from "./people.module.css";

/**
 * Follow / Follow back / Following. Pressing "Following" unfollows.
 * Hidden on your own profile and your own row.
 */
export function FollowButton({
  person,
  large,
}: {
  person: Pick<Profile | Person, "username" | "name" | "relation">;
  large?: boolean;
}) {
  const follow = useFollow();
  if (person.relation.is_me) return null;
  const { following, follows_you } = person.relation;

  return (
    <button
      type="button"
      className={`${following ? styles.following : styles.follow} ${large ? styles.large : ""}`}
      aria-pressed={following}
      aria-label={following ? `Following ${person.name}. Unfollow` : undefined}
      disabled={follow.isPending}
      onClick={() =>
        follow.mutate(
          { username: person.username, follow: !following },
          { onError: (e) => toast(e.message) },
        )
      }
    >
      {following ? "Following" : follows_you ? "Follow back" : "Follow"}
    </button>
  );
}

export async function shareProfile(username: string, name: string) {
  const url = `${window.location.origin}/u/${username}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: `${name} on Wayfar`, url });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Profile link copied");
  } catch {
    toast(url);
  }
}

export const formatCount = (n: number) => n.toLocaleString("en-GB");
