"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { useIsClient } from "@/shared/lib/hooks";
import { smoothly, useViewTransitionName } from "@/shared/lib/viewTransition";
import { toast } from "@/shared/lib/toast";
import { AlertIcon, Bone, MapIcon, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import {
  useFollow,
  usePeople,
  useProfile,
  useRemoveFollower,
  type PeopleKind,
  type Person,
  type ProfileRef,
} from "../api/people";
import { Avatar, FollowButton, formatCount } from "./PeopleParts";
import { ArrowLeftIcon, MoreIcon, SearchIcon } from "./peopleIcons";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import styles from "./people.module.css";

/** Board Followers: `/u/[username]/followers` (and `?tab=following`), search, Show more. */
export function PeopleView({ profileRef }: { profileRef: ProfileRef }) {
  const owner = useProfile(profileRef);
  // the top bar may load the same profile before this part hydrates: wait, so both renders match
  const hydrated = useIsClient();
  const params = useSearchParams();
  const fromUrl: PeopleKind = params.get("tab") === "following" ? "following" : "followers";
  // the list switches at once (smoothly); the address follows. Back/forward update it too.
  const [kind, setKind] = useState<PeopleKind>(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (seenUrl !== fromUrl) {
    setSeenUrl(fromUrl);
    setKind(fromUrl);
  }
  const router = useRouter();
  const panelVt = useViewTransitionName("panel");
  // a search belongs to one list: switching lists starts without it
  const q = kind === fromUrl ? (params.get("q")?.trim() ?? "") : "";
  const base = profileRef === "me" ? "/u/me" : `/u/${profileRef}`;

  if (owner.isError) {
    const missing = owner.error instanceof ApiError && owner.error.status === 404;
    return (
      <StatusScreen
        framed
        tone={missing ? "accent" : "danger"}
        icon={missing ? <MapIcon /> : <AlertIcon />}
        title={missing ? "We couldn't find this traveller" : "We couldn't load this list"}
        actions={[{ label: "Go to my profile", href: "/u/me", primary: true }]}
      >
        {missing ? "The username may have changed." : owner.error.message}
      </StatusScreen>
    );
  }

  const profile = hydrated ? owner.data : undefined;
  const mine = profile?.relation.is_me ?? profileRef === "me";

  return (
    <div className={styles.page}>
      <Link href={base} className={styles.back}>
        <ArrowLeftIcon /> Back to profile
      </Link>
      <h1 className={styles.title}>{profile ? profile.name : <Bone width={240} height={24} />}</h1>

      <div className={styles.listBar}>
        <nav className={styles.tabs} aria-label="Followers and following">
          <SlidingIndicator variant="underline" />
          {(["followers", "following"] as const).map((k) => (
            <Link
              key={k}
              href={k === "followers" ? `${base}/followers` : `${base}/followers?tab=following`}
              className={styles.tab}
              aria-current={kind === k ? "page" : undefined}
              scroll={false}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab
                e.preventDefault();
                if (k === kind) return;
                smoothly(() => setKind(k));
                router.push(
                  k === "followers" ? `${base}/followers` : `${base}/followers?tab=following`,
                  {
                    scroll: false,
                  },
                );
              }}
            >
              {k === "followers" ? "Followers" : "Following"}
              {profile ? ` ${formatCount(profile.stats[k])}` : ""}
            </Link>
          ))}
        </nav>
        <SearchBox key={kind} kind={kind} initial={q} />
      </div>

      <div {...panelVt}>
        <PeopleList username={profile?.username} kind={kind} q={q} mine={mine} />
      </div>
    </div>
  );
}

/** Typing filters the list (debounced); the query lives in the URL so it survives reloads. */
function SearchBox({ kind, initial }: { kind: PeopleKind; initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);

  useEffect(() => {
    const next = value.trim();
    if (next === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => {
      const p = new URLSearchParams(params);
      if (next) p.set("q", next);
      else p.delete("q");
      router.replace(`${pathname}?${p}`, { scroll: false });
    }, 250);
    return () => clearTimeout(timer);
  }, [value, params, pathname, router]);

  return (
    <label className={styles.search}>
      <SearchIcon size={15} />
      <span className="sr-only">Search {kind}</span>
      <input
        type="search"
        value={value}
        placeholder={`Search ${kind}`}
        onChange={(e) => setValue(e.target.value)}
      />
    </label>
  );
}

function PeopleList({
  username,
  kind,
  q,
  mine,
}: {
  username: string | undefined;
  kind: PeopleKind;
  q: string;
  mine: boolean;
}) {
  const people = usePeople(username, kind, q);

  if (!username || people.isPending) {
    return (
      <SkeletonGroup label={`Loading ${kind}…`}>
        <div className={styles.card}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.row}>
              <Bone width={40} height={40} />
              <div className={styles.rowText} style={{ gap: 8 }}>
                <Bone width="30%" height={12} />
                <Bone width="45%" height={8} />
              </div>
              <Bone width={96} height={34} />
            </div>
          ))}
        </div>
      </SkeletonGroup>
    );
  }
  if (people.isError) {
    return (
      <StatusScreen
        framed
        headingLevel={2}
        tone="danger"
        icon={<AlertIcon />}
        title={`We couldn't load ${kind}`}
        actions={[{ label: "Try again", onClick: () => void people.refetch(), primary: true }]}
      >
        {people.error.message}
      </StatusScreen>
    );
  }

  const items = people.data.pages.flatMap((p) => p.items);
  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <h2 className={styles.emptyTitle}>
          {q
            ? `No ${kind} match “${q}”`
            : kind === "followers"
              ? "No followers yet"
              : mine
                ? "You're not following anyone yet"
                : "Not following anyone yet"}
        </h2>
        <p className={styles.emptyText}>
          {q
            ? "Check the spelling, or search by @username."
            : mine && kind === "followers"
              ? "Share your profile so other travellers can follow your trips."
              : "Travellers they follow will appear here."}
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className={`${styles.card} ${styles.list}`} aria-label={kind}>
        {items.map((p) => (
          <PersonRow key={p.username} person={p} canRemove={mine && kind === "followers"} />
        ))}
      </ul>
      <div className={styles.listFoot}>
        {people.hasNextPage ? (
          <button
            type="button"
            className={styles.more}
            disabled={people.isFetchingNextPage}
            onClick={() => void people.fetchNextPage()}
          >
            {people.isFetchingNextPage ? "Loading…" : "Show more"}
          </button>
        ) : null}
        {mine && kind === "followers" ? (
          <span>Use the ··· menu to remove a follower. They won&apos;t be notified.</span>
        ) : null}
      </div>
    </>
  );
}

function PersonRow({ person, canRemove }: { person: Person; canRemove: boolean }) {
  return (
    <li className={styles.row}>
      <Avatar name={person.name} username={person.username} size={40} photo={person.avatar_url} />
      <div className={styles.rowText}>
        <Link
          href={person.relation.is_me ? "/u/me" : `/u/${person.username}`}
          className={styles.rowName}
        >
          {person.name}
        </Link>
        <span className={styles.rowMeta}>
          @{person.username}
          {person.location ? ` · ${person.location}` : ""}
          {person.relation.is_me ? (
            <>
              {" · "}
              <strong>You</strong>
            </>
          ) : null}
        </span>
      </div>
      <FollowButton person={person} />
      {person.relation.is_me ? null : <RowMenu person={person} canRemove={canRemove} />}
    </li>
  );
}

/** The ··· menu: view profile, unfollow, remove follower. Esc or a click outside closes it. */
function RowMenu({ person, canRemove }: { person: Person; canRemove: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const remove = useRemoveFollower();
  const follow = useFollow();

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className={styles.menuWrap} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.rowMore}
        aria-label={`More options for ${person.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon size={16} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label={person.name}>
          <Link href={`/u/${person.username}`} role="menuitem" className={styles.menuItem}>
            View profile
          </Link>
          {person.relation.following ? (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                follow.mutate(
                  { username: person.username, follow: false },
                  { onError: (e) => toast(e.message) },
                );
                close();
              }}
            >
              Unfollow
            </button>
          ) : null}
          {canRemove && person.relation.follows_you ? (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              data-danger=""
              onClick={() => {
                remove.mutate(person.username, {
                  onSuccess: () => toast(`${person.name} was removed from your followers`),
                  onError: (e) => toast(e.message),
                });
                close();
              }}
            >
              Remove follower
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
