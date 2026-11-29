"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import {
  CalendarIcon,
  EyeIcon,
  MailIcon,
  PencilIcon,
  PinIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/shared/ui/icons";
import { Skeleton } from "@/shared/ui/states";
import {
  useAcceptInvite,
  useDeclineInvite,
  useInviteInfo,
  type InviteInfo,
} from "../api/companions";
import { coverPhoto, formatRange, plural } from "../model/format";
import styles from "./invite.module.css";

/** Who is looking at the invite: unknown yet, logged out, or logged in. */
export type InviteViewer =
  undefined | null | { email: string; signupDone: boolean; signupStepPath: string };

const CAN = {
  editor: {
    title: "You'll be able to edit",
    text: "Add and change plans and bookings.",
    icon: <PencilIcon size={15} />,
  },
  viewer: {
    title: "You'll be able to view",
    text: "See the itinerary and bookings.",
    icon: <EyeIcon size={15} />,
  },
} as const;

/**
 * board AcceptInvite: who invited you to which trip, what you'll be able to do, then
 * Accept and join / Decline. Logged out, Accept goes through sign-up and comes back here.
 */
export function AcceptInviteCard({
  token,
  viewer,
  onRememberInvite,
  onSwitchAccount,
}: {
  token: string;
  viewer: InviteViewer;
  /** Remember this invite, so finishing sign-up comes back to it. */
  onRememberInvite: () => void;
  onSwitchAccount: () => void;
}) {
  const info = useInviteInfo(token);
  const accept = useAcceptInvite(token);
  const decline = useDeclineInvite(token);
  const router = useRouter();
  const [declined, setDeclined] = useState(false);
  const here = `/invite/${encodeURIComponent(token)}`;

  if (info.isPending) {
    return (
      <div className={styles.card} aria-busy="true" aria-label="Loading the invite…">
        <Skeleton w={260} h={44} r={999} />
        <Skeleton h={190} r={10} />
        <Skeleton h={56} r={8} />
        <Skeleton h={44} r={999} />
      </div>
    );
  }
  if (info.isError || declined) {
    const gone = declined || (info.error instanceof ApiError && info.error.status === 404);
    return (
      <div className={styles.card}>
        <span className={styles.stateIcon} aria-hidden="true">
          <MailIcon size={20} />
        </span>
        <h1 className={styles.stateTitle}>
          {declined
            ? "Invite declined"
            : gone
              ? "This invite no longer works"
              : "We couldn't open this invite"}
        </h1>
        <p className={styles.stateText}>
          {declined
            ? "You won't join this trip. The person who invited you can send a new invite."
            : gone
              ? "It has expired, was cancelled, or was already used. Ask for a new invite."
              : info.error?.message}
        </p>
        <div className={styles.buttons}>
          {!gone ? (
            <button type="button" className={styles.primary} onClick={() => void info.refetch()}>
              Try again
            </button>
          ) : null}
          <Link href={viewer ? "/trips" : "/"} className={styles.secondary}>
            {viewer ? "Go to my trips" : "Go to Wayfar"}
          </Link>
        </div>
      </div>
    );
  }

  const invite = info.data;
  const otherAccount = !!viewer && viewer.email !== invite.email;

  const join = () => {
    if (viewer === undefined) return;
    if (viewer === null) {
      onRememberInvite();
      router.push(`/register?email=${encodeURIComponent(invite.email)}`);
      return;
    }
    if (!viewer.signupDone) {
      onRememberInvite();
      router.push(viewer.signupStepPath);
      return;
    }
    accept.mutate(undefined, {
      onSuccess: ({ trip_id }) => {
        toast(`You joined ${invite.trip_title}`, { afterNavigation: true });
        router.replace(`/trips/${trip_id}`);
      },
      onError: (e) => toast(e.message),
    });
  };

  return (
    <div className={styles.card}>
      <InviteHeader invite={invite} />
      <TripSummary invite={invite} />

      <div className={styles.can}>
        <span className={styles.canIcon}>{CAN[invite.role].icon}</span>
        <div className={styles.canText}>
          <strong>{CAN[invite.role].title}</strong>
          <span>{CAN[invite.role].text}</span>
        </div>
      </div>

      <p className={styles.visa}>
        <ShieldCheckIcon size={14} />
        <span>
          After you join, we&apos;ll check {invite.destination_name}&apos;s visa rules for{" "}
          <strong>your own passport</strong>. Your documents stay private.
        </span>
      </p>

      {otherAccount ? (
        <p className={styles.other} role="status">
          This invite was sent to <strong>{invite.email}</strong>, but you&apos;re logged in as{" "}
          <strong>{viewer.email}</strong>.{" "}
          <button type="button" className={styles.inlineLink} onClick={onSwitchAccount}>
            Log in with {invite.email}
          </button>
        </p>
      ) : null}

      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.primary}
          onClick={join}
          disabled={viewer === undefined || otherAccount || accept.isPending}
        >
          {accept.isPending ? "Joining…" : "Accept and join"}
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={decline.isPending || accept.isPending}
          onClick={() =>
            decline.mutate(undefined, {
              onSuccess: () => setDeclined(true),
              onError: (e) => toast(e.message),
            })
          }
        >
          {decline.isPending ? "Declining…" : "Decline"}
        </button>
      </div>

      {viewer === null ? (
        <p className={styles.login}>
          Already on Wayfar?{" "}
          <Link href={`/login?next=${encodeURIComponent(here)}`}>Log in to accept</Link>
        </p>
      ) : null}
    </div>
  );
}

function InviteHeader({ invite }: { invite: InviteInfo }) {
  return (
    <div className={styles.head}>
      <span className={styles.avatar} aria-hidden="true">
        {invite.inviter_name.trim().charAt(0).toUpperCase()}
      </span>
      <div className={styles.headText}>
        <span>
          <strong>{invite.inviter_name}</strong> invited you to
        </span>
        <h1>{invite.trip_title}</h1>
      </div>
    </div>
  );
}

function TripSummary({ invite }: { invite: InviteInfo }) {
  const photo = coverPhoto(invite.destination);
  const people = [...invite.people, "you"];
  const names =
    people.length > 1
      ? `${people.slice(0, -1).join(", ")} and ${people[people.length - 1]}`
      : people[0];
  return (
    <div className={styles.trip}>
      {photo ? (
        <div
          className={styles.photo}
          role="img"
          aria-label={`Photo of ${invite.destination_name}`}
          style={{ backgroundImage: `url(${photo.src})`, backgroundPosition: photo.focus }}
        />
      ) : null}
      <ul className={styles.facts}>
        <li>
          <CalendarIcon size={14} />
          {invite.start_date && invite.end_date
            ? `${formatRange(invite.start_date, invite.end_date)} · ${plural(invite.days ?? 0, "day")}`
            : "Dates not set yet"}
        </li>
        <li>
          <PinIcon size={14} />
          {invite.destination_name}
        </li>
        <li>
          <UsersIcon size={14} />
          {names}
        </li>
      </ul>
    </div>
  );
}
