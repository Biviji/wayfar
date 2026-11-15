"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { Avatar } from "@/shared/ui/Avatar";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CommentIcon,
  CopyIcon,
  HeartIcon,
  ImageIcon,
  LockIcon,
  MapIcon as RouteIcon,
  PinIcon,
  ShareIcon,
} from "@/shared/ui/icons";
import { MapView, type MapPin } from "@/shared/ui/MapView";
import { PlaceTag } from "@/shared/ui/PlaceTag";
import { AlertIcon, MapIcon, Skeleton, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import {
  photoSrc,
  useCopyTrip,
  useLike,
  usePublishRecap,
  useRecap,
  type Recap,
  type RecapDay,
} from "../api/recap";
import { dayRanges, likedLine, routeSummary, tripRange } from "../model/recap";
import { Comments } from "./Comments";
import { Lightbox } from "./Lightbox";
import styles from "./recap.module.css";

type Person = Recap["owner"];

const STATUS: Record<Recap["trip"]["state"], string> = {
  past: "Completed",
  ongoing: "Travelling now",
  upcoming: "Upcoming",
  draft: "Draft",
};
const AUDIENCE: Record<Recap["trip"]["visibility"], string> = {
  public: "Everyone on Wayfar can see it.",
  followers: "Your followers can see it.",
  private:
    "The trip is private, so only you can see this page. Change who can see it in Edit trip.",
};
const posted = (iso: string) =>
  new Date(iso)
    .toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    .replace("Sept", "Sep");

/**
 * wayfar trip-pages TravellerTrip: someone's trip as a recap: the route and places from their
 * plan, the journal they published (photos, day by day), likes and comments. The owner sees a
 * preview, with Publish.
 */
export function RecapView({
  username,
  tripId,
  coverFor,
  follow,
  me,
}: {
  username: string;
  tripId: string;
  /** The destination's cover photo. */
  coverFor: (code: string) => { src: string; focus?: string } | null;
  /** The Follow button for the trip's author. */
  follow: (owner: Person) => ReactNode;
  /** You (for your avatar by the comment box). */
  me: { name: string; username: string } | null;
}) {
  const recap = useRecap(username, tripId);

  if (recap.isPending) {
    return (
      <div className={styles.page}>
        <SkeletonGroup
          label="Loading the trip…"
          style={{ display: "flex", flexDirection: "column", gap: 20 }}
        >
          <Skeleton w={110} h={12} />
          <Skeleton h={372} r={14} />
          <Skeleton w="min(360px, 70%)" h={40} />
          <Skeleton h={460} r={14} />
        </SkeletonGroup>
      </div>
    );
  }
  if (recap.isError) {
    const missing = recap.error instanceof ApiError && recap.error.status === 404;
    return (
      <StatusScreen
        framed
        tone={missing ? "accent" : "danger"}
        icon={missing ? <MapIcon /> : <AlertIcon />}
        eyebrow={missing ? "Error 404" : undefined}
        title={missing ? "We couldn't find this trip" : "We couldn't load this trip"}
        actions={[
          { label: `Back to @${username}`, href: `/u/${username}`, primary: true },
          ...(missing ? [] : [{ label: "Try again", onClick: () => void recap.refetch() }]),
        ]}
      >
        {missing
          ? "It may be private, shared only with followers, or deleted."
          : recap.error.message}
      </StatusScreen>
    );
  }

  const r = recap.data;
  const t = r.trip;
  return (
    <div className={styles.page}>
      <Link href={`/u/${r.owner.username}`} className={styles.back}>
        <ArrowLeftIcon size={14} /> @{r.owner.username}
      </Link>
      {t.is_mine ? <OwnerBar recap={r} /> : null}
      <Hero recap={r} cover={coverFor(t.destination)} />
      <div className={styles.author}>
        <Avatar name={r.owner.name} username={r.owner.username} size={40} />
        <div className={styles.authorText}>
          <Link href={`/u/${r.owner.username}`} className={styles.authorName}>
            {r.owner.name}
          </Link>
          <span className={styles.muted}>
            {[
              `@${r.owner.username}`,
              r.owner.location,
              t.published_at ? `posted ${posted(t.published_at)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <div className={styles.authorAction}>{follow(r.owner)}</div>
      </div>
      <RouteAndPlaces recap={r} />
      {r.photos.length ? <Photos photos={r.photos} /> : null}
      <DayByDay recap={r} />
      <Reactions recap={r} username={username} />
      <Comments username={username} tripId={t.id} total={r.comments} me={me} />
    </div>
  );
}

function OwnerBar({ recap }: { recap: Recap }) {
  const publish = usePublishRecap(recap.trip.id);
  const t = recap.trip;
  const run = (on: boolean) =>
    publish.mutate(on, {
      onSuccess: () => toast(on ? "Journal published" : "Journal unpublished"),
      onError: (e) => toast(e.message),
    });
  return (
    <div className={styles.ownerBar} data-published={recap.published || undefined}>
      <span className={styles.ownerIcon}>
        {recap.published ? <CheckIcon size={16} /> : <LockIcon size={15} />}
      </span>
      <p>
        {recap.published ? (
          <>
            <strong>Your journal is published.</strong> {AUDIENCE[t.visibility]}
          </>
        ) : (
          <>
            <strong>Preview.</strong> Others see your route and places; your journal&apos;s notes
            and photos show here once you publish it.
          </>
        )}
      </p>
      <button
        type="button"
        className={recap.published ? styles.secondary : styles.primary}
        disabled={publish.isPending}
        onClick={() => run(!recap.published)}
      >
        {recap.published ? "Unpublish" : "Publish journal"}
      </button>
    </div>
  );
}

function Hero({ recap, cover }: { recap: Recap; cover: { src: string; focus?: string } | null }) {
  const t = recap.trip;
  const s = recap.stats;
  const stats = [
    {
      icon: <PinIcon size={17} />,
      value: `${s.places} ${s.places === 1 ? "place" : "places"}`,
      label: `${s.stops} ${s.stops === 1 ? "stop" : "stops"}`,
    },
    {
      icon: <RouteIcon size={17} />,
      value: `${s.distance_km.toLocaleString("en-GB")} km`,
      label: "Travelled",
    },
    {
      icon: <CalendarIcon size={17} />,
      value: s.days ? `${s.days} ${s.days === 1 ? "day" : "days"}` : "No dates",
      label: "Length",
    },
    {
      icon: <ImageIcon size={17} />,
      value: `${s.photos} ${s.photos === 1 ? "photo" : "photos"}`,
      label: "Shared",
    },
  ];
  return (
    <section className={styles.hero} aria-label="Trip">
      <div className={styles.cover} data-photo={cover ? "" : undefined}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local, already sized cover
          <img src={cover.src} alt="" style={{ objectPosition: cover.focus }} />
        ) : null}
        <div className={styles.coverText}>
          <div className={styles.chips}>
            <span className={styles.countryChip}>
              <CountryFlag code={t.destination} width={18} />
              {t.destination_name}
            </span>
            <span className={styles.statusChip}>
              {t.state === "past" ? <CheckIcon size={12} strokeWidth={2.4} /> : null}
              {STATUS[t.state]}
            </span>
          </div>
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.meta}>
            {t.start_date && t.end_date ? tripRange(t.start_date, t.end_date) : "No dates yet"}
            {" · "}
            {recap.owner.name.split(" ")[0]}
          </p>
        </div>
      </div>
      <ul className={styles.stats}>
        {stats.map((x) => (
          <li key={x.label}>
            <span className={styles.statIcon}>{x.icon}</span>
            <span>
              <strong>{x.value}</strong>
              <span className={styles.muted}>{x.label}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RouteAndPlaces({ recap }: { recap: Recap }) {
  const { stops, route } = recap;
  const pins: MapPin[] = stops.map((s) => ({
    id: String(s.order),
    lat: s.lat,
    lng: s.lng,
    label: String(s.order),
    title: `${s.order}. ${s.name}`,
    name: s.name,
  }));
  return (
    <div className={styles.routeRow}>
      <section className={styles.card} aria-labelledby="recap-route">
        <header className={styles.cardHead}>
          <h2 id="recap-route">Route</h2>
          {route.length > 1 ? (
            <span className={styles.muted}>{routeSummary(stops, route)}</span>
          ) : null}
        </header>
        {stops.length ? (
          <div className={styles.map}>
            <MapView
              pins={pins}
              route
              label={`Map of the route: ${stops.map((s) => s.name).join(", ")} (listed under Places visited)`}
            />
          </div>
        ) : (
          <p className={styles.empty}>No places on the map for this trip yet.</p>
        )}
      </section>
      <section className={styles.card} aria-labelledby="recap-places">
        <header className={styles.cardHead}>
          <h2 id="recap-places">Places visited</h2>
        </header>
        {stops.length ? (
          <ol className={styles.places}>
            {stops.map((s) => (
              <li key={s.order}>
                <span className={styles.num}>{s.order}</span>
                <span className={styles.placeThumb}>
                  {s.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a journal photo from our API
                    <img src={photoSrc(s.photo_url)} alt="" loading="lazy" />
                  ) : (
                    <PinIcon size={16} />
                  )}
                </span>
                <span className={styles.placeText}>
                  <strong>{s.name}</strong>
                  {s.note ? <span className={styles.muted}>{s.note}</span> : null}
                </span>
                <span className={styles.placeDays}>{dayRanges(s.days)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>The places from the trip&apos;s plan show here.</p>
        )}
      </section>
    </div>
  );
}

function Photos({ photos }: { photos: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = photos.slice(0, 5);
  const more = photos.length - shown.length;
  return (
    <section className={styles.section} aria-labelledby="recap-photos">
      <header className={styles.sectionHead}>
        <h2 id="recap-photos">Photos</h2>
        <button type="button" className={styles.link} onClick={() => setOpen(0)}>
          See all {photos.length}
        </button>
      </header>
      <div className={styles.mosaic} data-count={shown.length}>
        {shown.map((p, i) => (
          <button
            key={p}
            type="button"
            className={styles.tile}
            onClick={() => setOpen(i)}
            aria-label={
              i === shown.length - 1 && more > 0
                ? `Photo ${i + 1}, and ${more} more`
                : `Photo ${i + 1} of ${photos.length}`
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- journal photos from our API */}
            <img src={photoSrc(p)} alt="" loading="lazy" />
            {i === shown.length - 1 && more > 0 ? (
              <span className={styles.moreOverlay}>+{more}</span>
            ) : null}
          </button>
        ))}
      </div>
      {open !== null ? (
        <Lightbox photos={photos.map(photoSrc)} start={open} onClose={() => setOpen(null)} />
      ) : null}
    </section>
  );
}

function DayByDay({ recap }: { recap: Recap }) {
  const [all, setAll] = useState(false);
  const days = recap.days;
  const shown = all ? days : days.slice(0, 3);
  const first = recap.owner.name.split(" ")[0];
  return (
    <section className={styles.card} aria-labelledby="recap-days">
      <header className={styles.cardHead}>
        <h2 id="recap-days">Day by day</h2>
      </header>
      {days.length ? (
        <ol className={styles.days}>
          {shown.map((d) => (
            <DayRow key={d.day} day={d} />
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>
          {recap.trip.is_mine
            ? "Nothing in the journal yet. Add notes and photos in the trip's Journal tab."
            : recap.published
              ? `${first} hasn't written about any day yet.`
              : `${first} hasn't published a journal for this trip yet.`}
        </p>
      )}
      {days.length > shown.length ? (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          Show all {days.length} days <ChevronRightIcon size={14} />
        </button>
      ) : null}
    </section>
  );
}

function DayRow({ day }: { day: RecapDay }) {
  return (
    <li className={styles.day}>
      <span className={styles.dayBadge} aria-hidden="true">
        <span>Day</span>
        <strong>{day.number}</strong>
      </span>
      <div className={styles.dayBody}>
        <h3>
          <span className="sr-only">Day {day.number}: </span>
          {day.title || `Day ${day.number}`}
        </h3>
        {day.note ? <p className={styles.note}>{day.note}</p> : null}
        {day.photos.length ? (
          <div className={styles.thumbs}>
            {day.photos.slice(0, 3).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element -- journal photos from our API
              <img key={p} src={photoSrc(p)} alt="" loading="lazy" />
            ))}
          </div>
        ) : null}
        {day.places.length ? (
          <div className={styles.tags}>
            {day.places.map((p) => (
              <PlaceTag key={p}>{p}</PlaceTag>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function Reactions({ recap, username }: { recap: Recap; username: string }) {
  const router = useRouter();
  const like = useLike(username, recap.trip.id);
  const copy = useCopyTrip(recap.trip.id);
  const { likes } = recap;
  const mine = recap.trip.is_mine;

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: recap.trip.title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast(url);
    }
  };

  return (
    <div className={styles.reactions}>
      <p className={styles.muted}>{likedLine(likes)}</p>
      <div className={styles.reactionButtons}>
        <button
          type="button"
          className={styles.likeButton}
          aria-pressed={likes.liked_by_me}
          aria-label={`${likes.liked_by_me ? "Unlike" : "Like"} this trip, ${likes.count} ${likes.count === 1 ? "like" : "likes"}`}
          disabled={mine}
          title={mine ? "You can't like your own trip" : undefined}
          onClick={() => like.mutate(!likes.liked_by_me, { onError: (e) => toast(e.message) })}
        >
          <HeartIcon size={16} fill={likes.liked_by_me ? "currentColor" : "none"} />
          {likes.count}
        </button>
        <a
          href="#comments"
          className={styles.countButton}
          aria-label={`${recap.comments} ${recap.comments === 1 ? "comment" : "comments"}`}
        >
          <CommentIcon size={16} />
          {recap.comments}
        </a>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Share this trip"
          onClick={() => void share()}
        >
          <ShareIcon size={16} />
        </button>
        {!mine ? (
          <button
            type="button"
            className={styles.primary}
            disabled={copy.isPending}
            onClick={() =>
              copy.mutate(undefined, {
                onSuccess: (trip) => {
                  toast("Trip copied. Choose your dates");
                  router.push(`/trips/${trip.id}/edit`);
                },
                onError: (e) => toast(e.message),
              })
            }
          >
            <CopyIcon size={16} />
            {copy.isPending ? "Copying…" : "Copy this trip"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
