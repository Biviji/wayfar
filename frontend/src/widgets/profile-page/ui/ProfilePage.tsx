"use client";

import { ProfileView, type ProfileTripsSlot } from "@/features/profile";
import { ProfileTrips } from "@/features/trips";

const trips = (slot: ProfileTripsSlot) => <ProfileTrips {...slot} />;

/** A profile with its Trips tab: the profile and trips features composed together. */
export function ProfilePage({ profileRef }: { profileRef: string }) {
  return <ProfileView profileRef={profileRef} renderTrips={trips} />;
}
