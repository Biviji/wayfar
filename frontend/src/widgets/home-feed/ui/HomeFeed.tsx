"use client";

import { ActivityFeed } from "@/features/recap";
import { tripCover } from "@/features/trips";

/** The home feed (recap feature), with the trips feature's cover photos for shared trips. */
export function HomeFeed() {
  return <ActivityFeed cover={tripCover} />;
}
