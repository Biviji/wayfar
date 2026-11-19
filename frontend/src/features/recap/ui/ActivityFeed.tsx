"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/shared/ui/Avatar";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { CommentIcon, HeartIcon, PinIcon, SearchIcon, UsersIcon } from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { useFeed, useFeedLike, type Activity } from "../api/feed";
import { photoSrc } from "../api/recap";
import { activityVerb, photoGrid } from "../model/feed";
import { ago, tripRange } from "../model/recap";
import { Lightbox } from "./Lightbox";
import styles from "./feed.module.css";

type Cover = { src: string; focus?: string } | null;

/**
 * The home feed (the logo's page once logged in), like a sports app's: what the travellers
 * you follow share from their trips — journal days with their photos and notes, and the
 * trips themselves — newest first, with likes and comments. `cover` gives a trip's cover
 * photo (the trips feature, composed by the page).
 */
export function ActivityFeed({ cover }: { cover?: (trip: Activity["trip"]) => Cover }) {
  const feed = useFeed();

  const head = (
    <header className={styles.head}>
      <h1 className={styles.h1}>Feed</h1>
      <p className={styles.lead}>
        Photos, notes and trips shared by the travellers you follow, and your own journal.
      </p>
    </header>
  );
  const side = (
    <aside className={styles.side} aria-label="Find travellers">
      <section className={styles.card}>
        <h2 className={styles.sideTitle}>Follow more travellers</h2>
        <p className={styles.sideText}>
          Their journal days and trips show up here as soon as they share them.
        </p>
        <Link href="/search" className={styles.secondary}>
          <SearchIcon size={14} /> Find travellers
        </Link>
      </section>
    </aside>
  );

  let body;
  if (feed.isPending) {
    body = (
      <SkeletonGroup label="Loading the feed…">
        <div className={styles.list}>
          {[0, 1].map((i) => (
            <div key={i} className={styles.card}>
              <Bone width="50%" height={12} />
              <Bone width="100%" height={220} shape="block" />
            </div>
          ))}
        </div>
      </SkeletonGroup>
    );
  } else if (feed.isError) {
    body = (
      <StatusScreen
        framed
        headingLevel={2}
        tone="danger"
        icon={<AlertIcon />}
        title="We couldn't load the feed"
        actions={[{ label: "Try again", onClick: () => void feed.refetch(), primary: true }]}
      >
        {feed.error.message}
      </StatusScreen>
    );
  } else if (feed.data.length === 0) {
    body = (
      <section className={`${styles.card} ${styles.empty}`}>
        <span className={styles.emptyIcon}>
          <UsersIcon size={26} />
        </span>
        <h2 className={styles.emptyTitle}>Nothing here yet</h2>
        <p className={styles.emptyText}>
          Follow other travellers to see their journal photos, notes and trips here. Your own
          journal shows up once you publish a trip&apos;s recap.
        </p>
        <Link href="/search" className={styles.primary}>
          <SearchIcon size={15} /> Find travellers
        </Link>
      </section>
    );
  } else {
    body = (
      <ol className={styles.list} aria-label="Latest from travellers you follow">
        {feed.data.map((a) => (
          <li key={a.id}>
            <ActivityCard activity={a} cover={cover?.(a.trip) ?? null} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className={styles.page}>
      {head}
      <div className={styles.layout}>
        <div className={styles.main}>{body}</div>
        {side}
      </div>
    </div>
  );
}

function ActivityCard({ activity: a, cover }: { activity: Activity; cover: Cover }) {
  const [open, setOpen] = useState<number | null>(null);
  const like = useFeedLike();
  const me = a.owner.relation.is_me;
  const who = me ? "You" : a.owner.name;
  const tripHref = `/u/${encodeURIComponent(a.owner.username)}/trips/${encodeURIComponent(a.trip.id)}`;
  const { shown, more } = photoGrid(a.photos);
  const dates =
    a.trip.start_date && a.trip.end_date ? tripRange(a.trip.start_date, a.trip.end_date) : null;

  return (
    <article className={styles.card} aria-labelledby={`act-${a.id}`}>
      <header className={styles.cardHead}>
        <Link href={`/u/${encodeURIComponent(a.owner.username)}`} tabIndex={-1}>
          <Avatar
            name={a.owner.name}
            username={a.owner.username}
            photo={a.owner.avatar_url}
            size={40}
          />
        </Link>
        <div className={styles.headLines}>
          <p id={`act-${a.id}`} className={styles.what}>
            <Link href={`/u/${encodeURIComponent(a.owner.username)}`} className={styles.who}>
              {who}
            </Link>{" "}
            {activityVerb(a)}
            {a.kind === "journal" ? (
              <>
                {" "}
                <Link href={tripHref} className={styles.who}>
                  {a.trip.title}
                </Link>
              </>
            ) : null}
          </p>
          <p className={styles.when}>
            <time dateTime={a.at}>{ago(a.at)}</time>
            <span aria-hidden="true">·</span>
            <CountryFlag code={a.trip.destination} width={16} />
            {a.trip.destination_name}
          </p>
        </div>
      </header>

      {a.kind === "journal" ? (
        <>
          {a.title || a.note ? (
            <div className={styles.entry}>
              {a.title ? <h3 className={styles.entryTitle}>{a.title}</h3> : null}
              {a.note ? <p className={styles.note}>{a.note}</p> : null}
            </div>
          ) : null}
          {shown.length > 0 ? (
            <div className={styles.photos} data-count={Math.min(shown.length, 4)}>
              {shown.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={styles.photo}
                  onClick={() => setOpen(i)}
                  aria-label={`Open photo ${i + 1} of ${a.photos.length}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a journal photo from our API */}
                  <img src={photoSrc(src)} alt="" loading="lazy" draggable={false} />
                  {more > 0 && i === shown.length - 1 ? (
                    <span className={styles.more}>+{more}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
          {a.places.length > 0 ? (
            <ul className={styles.places} aria-label="Places">
              {a.places.map((p) => (
                <li key={p} className={styles.place}>
                  <PinIcon size={13} /> {p}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <Link href={tripHref} className={styles.trip}>
          <span className={styles.tripCover}>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element -- a cover photo
              <img
                src={cover.src}
                alt=""
                loading="lazy"
                style={cover.focus ? { objectPosition: cover.focus } : undefined}
              />
            ) : (
              <CountryFlag code={a.trip.destination} width={48} />
            )}
          </span>
          <span className={styles.tripText}>
            <strong>{a.trip.title}</strong>
            <span>
              {[dates, a.trip.days ? `${a.trip.days} days` : null, a.trip.destination_name]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
        </Link>
      )}

      <footer className={styles.actions}>
        <button
          type="button"
          className={styles.likeButton}
          aria-pressed={a.likes.liked_by_me}
          aria-label={`${a.likes.liked_by_me ? "Unlike" : "Like"} ${a.trip.title}`}
          disabled={me}
          title={me ? "Your trip" : undefined}
          onClick={() => like.mutate({ tripId: a.trip.id, liked: !a.likes.liked_by_me })}
        >
          <HeartIcon size={15} /> {a.likes.count}
        </button>
        <Link
          href={`${tripHref}#comments`}
          className={styles.countButton}
          aria-label={`${a.comments} comments on ${a.trip.title}`}
        >
          <CommentIcon size={15} /> {a.comments}
        </Link>
        <Link href={tripHref} className={styles.viewTrip}>
          View trip
        </Link>
      </footer>

      {open !== null ? (
        <Lightbox photos={a.photos.map(photoSrc)} start={open} onClose={() => setOpen(null)} />
      ) : null}
    </article>
  );
}
