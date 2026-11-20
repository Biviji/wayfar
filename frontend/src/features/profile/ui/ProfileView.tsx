"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import { useIsClient } from "@/shared/lib/hooks";
import { smoothly, useViewTransitionName } from "@/shared/lib/viewTransition";
import {
  AlertIcon,
  Bone,
  MapIcon,
  RefreshIcon,
  SkeletonGroup,
  StatusScreen,
} from "@/shared/ui/states";
import { usePeople, useProfile, type Profile, type ProfileRef } from "../api/people";
import { CountriesTab } from "./CountriesTab";
import { EditProfileDialog } from "./EditProfileDialog";
import { OwnerNotice } from "./OwnerNotice";
import { Avatar, FollowButton, formatCount, shareProfile } from "./PeopleParts";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  GlobeIcon,
  PencilIcon,
  RouteIcon,
  ShareIcon,
} from "./peopleIcons";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import styles from "./people.module.css";

const TABS = [
  { id: "trips", label: "Trips" },
  { id: "countries", label: "Countries" },
  { id: "lists", label: "Saved lists" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/**
 * Boards PublicProfile (`/u/me`, how others see you) and OtherProfile (`/u/[username]`).
 * Your own profile shows Edit / Share; someone else's shows Follow.
 */
export interface ProfileTripsSlot {
  username: string;
  isMine: boolean;
  firstName: string;
  /** Only the trips to this country (ISO-2), picked on the Countries tab; null: all trips. */
  country: string | null;
  /** Where "Show all trips" goes (the Trips tab without the country). */
  allHref: string;
}

export function ProfileView({
  profileRef,
  renderTrips,
}: {
  profileRef: ProfileRef;
  /** The Trips tab (trips live in another feature; the page composes them in). */
  renderTrips?: (slot: ProfileTripsSlot) => ReactNode;
}) {
  const query = useProfile(profileRef);
  const params = useSearchParams();
  const fromUrl: TabId = TABS.some((t) => t.id === params.get("tab"))
    ? (params.get("tab") as TabId)
    : "trips";
  // the tab switches at once (smoothly); the address follows. Back/forward update it too.
  const [tab, setTab] = useState<TabId>(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (seenUrl !== fromUrl) {
    setSeenUrl(fromUrl);
    setTab(fromUrl);
  }
  const router = useRouter();
  const panelVt = useViewTransitionName("panel");

  // the top bar may load the same profile before this part hydrates: show the skeleton the
  // server rendered until hydration, so both renders match
  const hydrated = useIsClient();
  if (!hydrated || query.isPending) return <ProfileSkeleton />;
  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <StatusScreen
        framed
        headingLevel={1}
        tone={missing ? "accent" : "danger"}
        icon={missing ? <MapIcon /> : <AlertIcon />}
        eyebrow={missing ? "Error 404" : undefined}
        title={missing ? "We couldn't find this traveller" : "We couldn't load this profile"}
        actions={
          missing
            ? [{ label: "Go to my profile", href: "/u/me", primary: true }]
            : [
                {
                  label: "Try again",
                  onClick: () => void query.refetch(),
                  primary: true,
                  icon: <RefreshIcon />,
                },
              ]
        }
      >
        {missing
          ? "The username may have changed, or the account was deleted."
          : query.error.message}
      </StatusScreen>
    );
  }

  const profile = query.data;
  const mine = profile.relation.is_me;
  const base = mine ? "/u/me" : `/u/${profile.username}`;

  return (
    <div className={styles.page}>
      {mine ? <OwnerNotice username={profile.username} /> : <BackButton />}

      <ProfileHeader profile={profile} />

      <nav className={styles.tabs} aria-label="Profile sections">
        <SlidingIndicator variant="underline" />
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "trips" ? base : `${base}?tab=${t.id}`}
            className={styles.tab}
            aria-current={tab === t.id ? "page" : undefined}
            scroll={false}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab
              e.preventDefault();
              if (t.id === tab) return;
              smoothly(() => setTab(t.id));
              router.push(t.id === "trips" ? base : `${base}?tab=${t.id}`, { scroll: false });
            }}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {mine && tab === "trips" ? (
        // above both columns, so the trip cards and the side cards start level
        <p className={styles.tabNote}>
          Only trips you made visible are shown to others. Private trips are shown here only to you;
          drafts stay in My Trips.
        </p>
      ) : null}
      <div className={styles.body}>
        <div {...panelVt}>
          {tab === "trips" && renderTrips ? (
            <div>
              {renderTrips({
                username: profile.username,
                isMine: mine,
                firstName: profile.name.split(" ")[0],
                country: params.get("country")?.toUpperCase() ?? null,
                allHref: base,
              })}
            </div>
          ) : tab === "countries" ? (
            <CountriesTab
              base={base}
              username={profile.username}
              firstName={profile.name.split(" ")[0]}
              isMine={mine}
            />
          ) : (
            <TabContent tab={tab} profile={profile} />
          )}
        </div>
        <aside className={styles.side} aria-label="More about this traveller">
          {mine ? <NewFollowers username={profile.username} /> : null}
          <section className={`${styles.card} ${styles.sideCard}`}>
            <button
              type="button"
              className={styles.sideAction}
              onClick={() => void shareProfile(profile.username, profile.name)}
            >
              <ShareIcon /> Share profile
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ProfileHeader({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false);
  const mine = profile.relation.is_me;
  const base = mine ? "/u/me" : `/u/${profile.username}`;
  const { stats, mutuals } = profile;

  return (
    <section className={`${styles.card} ${styles.header}`} aria-labelledby="profile-name">
      <div className={styles.identity}>
        <Avatar
          name={profile.name}
          username={profile.username}
          size={80}
          photo={profile.avatar_url}
        />
        <div className={styles.who}>
          <h1 id="profile-name" className={styles.name}>
            {profile.name}
          </h1>
          <span className={styles.meta}>
            @{profile.username}
            {profile.location ? ` · ${profile.location}` : ""}
            {profile.relation.follows_you ? (
              <>
                {" · "}
                <strong>Follows you</strong>
              </>
            ) : null}
          </span>
        </div>
        <div className={styles.actions}>
          {mine ? (
            // sharing is in the side column ("Share profile")
            <button
              type="button"
              className={`${styles.following} ${styles.large}`}
              onClick={() => setEditing(true)}
            >
              <PencilIcon /> Edit profile
            </button>
          ) : (
            <FollowButton person={profile} large />
          )}
        </div>
      </div>

      {profile.bio ? (
        <p className={styles.bio}>{profile.bio}</p>
      ) : mine ? (
        <p className={styles.bioEmpty}>
          Add a short bio so other travellers know what trips you like.
        </p>
      ) : null}

      <dl className={styles.stats}>
        <Stat label="Countries" value={stats.countries} href={`${base}?tab=countries`} />
        <Stat label="Trips" value={stats.trips} href={base} />
        <Stat label="Followers" value={stats.followers} href={`${base}/followers`} />
        <Stat label="Following" value={stats.following} href={`${base}/followers?tab=following`} />
      </dl>

      {mutuals.names.length ? (
        <p className={styles.mutuals} style={{ margin: 0 }}>
          {/* the faces repeat the names, so only the names are tab stops */}
          <span className={styles.mutualFaces} aria-hidden="true">
            {mutuals.names.map((n, i) => {
              const face = <Avatar name={n} username={n} size={24} photo={mutuals.avatars[i]} />;
              const handle = mutuals.usernames[i];
              return handle ? (
                <Link
                  key={handle}
                  href={`/u/${handle}`}
                  tabIndex={-1}
                  className={styles.mutualFace}
                >
                  {face}
                </Link>
              ) : (
                <span key={n}>{face}</span>
              );
            })}
          </span>
          <span>
            Followed by{" "}
            {mutuals.names.map((n, i) => {
              const handle = mutuals.usernames[i];
              return (
                <span key={handle ?? n}>
                  {i ? ", " : ""}
                  {handle ? (
                    <Link href={`/u/${handle}`} className={styles.mutualName}>
                      {n}
                    </Link>
                  ) : (
                    n
                  )}
                </span>
              );
            })}
            {mutuals.others ? ` and ${mutuals.others} others you know` : ""}
          </span>
        </p>
      ) : null}

      {mine ? (
        <EditProfileDialog open={editing} profile={profile} onClose={() => setEditing(false)} />
      ) : null}
    </section>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const content = (
    <>
      <dt>{label}</dt>
      <dd>{formatCount(value)}</dd>
    </>
  );
  return href ? (
    <Link href={href} className={styles.stat} aria-label={`${formatCount(value)} ${label}`}>
      {content}
    </Link>
  ) : (
    <div className={styles.stat}>{content}</div>
  );
}

/** Trips, countries and lists appear here once trips are built; for now honest empty states. */
function TabContent({ tab, profile }: { tab: TabId; profile: Profile }) {
  const mine = profile.relation.is_me;
  const first = profile.name.split(" ")[0];
  const content: Record<TabId, { icon: ReactNode; title: string; text: string; cta?: ReactNode }> =
    {
      trips: {
        icon: <RouteIcon size={20} />,
        title: mine ? "No trips to show yet" : `${first} hasn't shared any trips yet`,
        text: mine
          ? "Trips you make public or share with followers will appear here. Private trips stay visible only to you."
          : "Public trips and trips shared with followers will appear here.",
        cta: mine ? (
          <Link href="/trips" className={styles.link}>
            Go to my trips
          </Link>
        ) : null,
      },
      countries: {
        icon: <GlobeIcon size={20} />,
        title: "No countries yet",
        text: "Countries are added from finished trips, so the map fills up as you travel.",
      },
      lists: {
        icon: <BookmarkIcon size={20} />,
        title: "No saved lists shared yet",
        text: mine
          ? "Lists of places you save and share will appear here."
          : `Lists ${first} shares will appear here.`,
      },
    };
  const c = content[tab];
  return (
    <section className={styles.empty} aria-live="polite">
      <span className={styles.emptyIcon}>{c.icon}</span>
      <h2 className={styles.emptyTitle}>{c.title}</h2>
      <p className={styles.emptyText}>{c.text}</p>
      {c.cta}
    </section>
  );
}

/** Sidebar on your own profile: the three newest followers with Follow back. */
function NewFollowers({ username }: { username: string }) {
  const people = usePeople(username, "followers", "");
  const items = people.data?.pages[0]?.items.slice(0, 3) ?? [];
  return (
    <section className={`${styles.card} ${styles.sideCard}`} aria-labelledby="new-followers">
      <div className={styles.sideHead}>
        <h2 id="new-followers" className={styles.sideTitle}>
          New followers
        </h2>
        {items.length ? (
          <Link href="/u/me/followers" className={styles.link}>
            See all
          </Link>
        ) : null}
      </div>
      {people.isPending ? (
        <SkeletonGroup label="Loading followers…">
          <Bone width="80%" height={10} />
          <Bone width="60%" height={10} />
        </SkeletonGroup>
      ) : items.length === 0 ? (
        <p className={styles.sideEmpty}>When travellers follow you, they&apos;ll show up here.</p>
      ) : (
        items.map((p) => (
          <div key={p.username} className={styles.miniRow}>
            <Avatar name={p.name} username={p.username} size={32} photo={p.avatar_url} />
            <div className={styles.miniText}>
              <Link href={`/u/${p.username}`} className={styles.miniName}>
                {p.name}
              </Link>
              <span className={styles.miniMeta}>@{p.username}</span>
            </div>
            <FollowButton person={p} />
          </div>
        ))
      )}
    </section>
  );
}

function ProfileSkeleton() {
  return (
    <SkeletonGroup
      label="Loading profile…"
      style={{ display: "flex", flexDirection: "column", gap: 20 }}
    >
      <div className={`${styles.card} ${styles.header}`}>
        <div className={styles.identity}>
          <Bone width={80} height={80} />
          <div className={styles.who} style={{ gap: 10 }}>
            <Bone width={220} height={18} />
            <Bone width={160} height={10} />
          </div>
        </div>
        <Bone width="60%" height={10} />
        <div style={{ display: "flex", gap: 32 }}>
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} width={56} height={28} />
          ))}
        </div>
      </div>
      <Bone width={240} height={12} />
    </SkeletonGroup>
  );
}

/** Back to wherever the traveller came from (a followers list, a feed…), else your profile. */
function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className={styles.back}
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/u/me"))}
    >
      <ArrowLeftIcon /> Back
    </button>
  );
}
