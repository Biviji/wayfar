"use client";

import { FollowButton, useProfile } from "@/features/profile";
import { RecapView } from "@/features/recap";
import { coverPhoto } from "@/features/trips";

/**
 * Someone's trip (wayfar trip-pages TravellerTrip): the recap, with the cover photo from trips
 * and the Follow button from profiles (features don't import each other, so they meet here).
 */
export function PublicTripPage({ username, tripId }: { username: string; tripId: string }) {
  // the author's profile keeps Follow in step with the rest of the app
  const author = useProfile(username);
  const me = useProfile("me");
  return (
    <RecapView
      username={username}
      tripId={tripId}
      coverFor={coverPhoto}
      follow={(owner) => <FollowButton person={author.data ?? owner} />}
      me={
        me.data
          ? { name: me.data.name, username: me.data.username, photo: me.data.avatar_url }
          : null
      }
    />
  );
}
