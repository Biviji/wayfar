"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import { IS_DEMO } from "@/shared/config/demo";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Dropdown } from "@/shared/ui/Dropdown";
import { SecondaryButton } from "@/shared/ui/form";
import {
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  LinkIcon,
  LogOutIcon,
  MailIcon,
  PencilIcon,
  ShareIcon,
  TrashIcon,
} from "@/shared/ui/icons";
import { Skeleton } from "@/shared/ui/states";
import {
  useCancelInvite,
  useInvite,
  useRemoveCompanion,
  useSetRole,
  useTripPeople,
  type CompanionRole,
  type PendingInvite,
  type PersonWithAccess,
} from "../api/companions";
import type { Trip } from "../api/trips";
import styles from "./share.module.css";

const ROLES: Record<CompanionRole, { label: string; hint: string; icon: ReactNode }> = {
  editor: {
    label: "Can edit",
    hint: "Add and change plans and bookings.",
    icon: <PencilIcon size={14} />,
  },
  viewer: {
    label: "Can view",
    hint: "See the itinerary and bookings. Can't change anything.",
    icon: <EyeIcon size={14} />,
  },
};

const LINK_TEXT: Record<Trip["visibility"], { title: string; hint: string }> = {
  private: {
    title: "Only people with access can open it",
    hint: "Invite companions above. Documents stay private.",
  },
  followers: {
    title: "Your followers can view it on your profile",
    hint: "Itinerary only. Documents and bookings stay private.",
  },
  public: {
    title: "Anyone with the link can view",
    hint: "Itinerary only. Documents and bookings stay private.",
  },
};

const initial = (text: string) => text.trim().charAt(0).toUpperCase() || "?";

/**
 * board Share + ShareRoles: invite companions by email, the people with access and their
 * roles, and the trip's link. The owner manages; companions see who's on the trip and can
 * leave it.
 */
export function ShareTripDialog({
  open,
  onClose,
  trip,
  shareUrl,
  onOpenSettings,
}: {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  /** The trip's address on your profile (once your username is known). */
  shareUrl: string | null;
  /** Opens Trip settings (who can see it), for the owner. */
  onOpenSettings?: () => void;
}) {
  const people = useTripPeople(trip.id, open);
  const owner = trip.role === "owner";
  const router = useRouter();
  const leave = useRemoveCompanion(trip.id);
  const me = people.data?.people.find((p) => p.is_you);

  // a private trip has no public address: its own address works for everyone on it
  const link =
    trip.visibility === "private" || !shareUrl
      ? typeof window !== "undefined"
        ? `${window.location.origin}/trips/${trip.id}`
        : null
      : shareUrl;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Share ${trip.title}`}
      subtitle={
        owner
          ? "Invite companions to view or edit the plan"
          : `${trip.owner_name ?? "The owner"}'s trip`
      }
      icon={
        <span className={styles.badge}>
          <ShareIcon size={18} />
        </span>
      }
      width={560}
      footer={
        <>
          {!owner && me ? (
            <SecondaryButton
              disabled={leave.isPending}
              onClick={() =>
                leave.mutate(
                  { userId: me.user_id, leaving: true },
                  {
                    onSuccess: () => {
                      toast(`You left ${trip.title}`, { afterNavigation: true });
                      router.replace("/trips");
                    },
                    onError: (e) => toast(e.message),
                  },
                )
              }
            >
              <LogOutIcon size={14} /> {leave.isPending ? "Leaving…" : "Leave trip"}
            </SecondaryButton>
          ) : null}
          <button type="button" className={styles.primary} onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {owner ? <InviteForm tripId={trip.id} /> : null}

      <section className={styles.people} aria-labelledby={`${trip.id}-people`}>
        <h3 id={`${trip.id}-people`} className={styles.label}>
          People with access
        </h3>
        {people.isPending ? (
          <div className={styles.loading} aria-label="Loading people with access…" role="status">
            <Skeleton h={44} />
            <Skeleton h={44} />
          </div>
        ) : people.isError ? (
          <p className={styles.error} role="alert">
            {people.error.message}{" "}
            <button type="button" className={styles.retry} onClick={() => void people.refetch()}>
              Try again
            </button>
          </p>
        ) : (
          <ul className={styles.list}>
            {people.data.people.map((p) => (
              <PersonRow key={p.user_id} tripId={trip.id} person={p} manage={owner} />
            ))}
            {people.data.invites.map((i) => (
              <InviteRow key={i.id} tripId={trip.id} invite={i} />
            ))}
          </ul>
        )}
        {owner && people.data && people.data.people.length === 1 && !people.data.invites.length ? (
          <p className={styles.empty}>
            No companions yet. Invite people by email: they get a link to join.
          </p>
        ) : null}
      </section>

      {link ? (
        <LinkBox
          text={LINK_TEXT[trip.visibility]}
          link={link}
          onChange={owner ? onOpenSettings : undefined}
        />
      ) : null}
    </Dialog>
  );
}

function InviteForm({ tripId }: { tripId: string }) {
  const invite = useInvite(tripId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CompanionRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter a full email address, like name@example.com");
      return;
    }
    setError(null);
    invite.mutate(
      { email: value, role },
      {
        onSuccess: (people) => {
          setEmail("");
          if (people.invite_link) void copyInviteLink(people.invite_link, value.toLowerCase());
          else toast(`Invite sent to ${value.toLowerCase()}`);
        },
        onError: (err) =>
          setError(
            err instanceof ApiError
              ? (err.fieldErrors.email ?? err.message)
              : "We couldn't send it",
          ),
      },
    );
  };

  return (
    <form className={styles.invite} onSubmit={submit} noValidate>
      <div className={styles.inviteRow}>
        <label className={styles.emailBox} data-invalid={error ? "" : undefined}>
          <MailIcon size={15} className={styles.emailIcon} />
          <span className="sr-only">Email address</span>
          <input
            id={inputId}
            type="email"
            autoComplete="off"
            placeholder="Add people by email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={!!error}
            aria-describedby={error ? `${inputId}-error` : undefined}
            data-autofocus
          />
        </label>
        <RoleMenu
          role={role}
          onChange={setRole}
          label="Role for the invite"
          className={styles.roleField}
        />
        <button type="submit" className={styles.primary} disabled={invite.isPending}>
          {invite.isPending ? "Sending…" : "Invite"}
        </button>
      </div>
      {error ? (
        <p id={`${inputId}-error`} className={styles.fieldError} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function Row({
  avatar,
  name,
  detail,
  children,
}: {
  avatar: ReactNode;
  name: string;
  detail: string | null;
  children: ReactNode;
}) {
  return (
    <li className={styles.row}>
      {avatar}
      <div className={styles.who}>
        <span className={styles.name}>{name}</span>
        {detail ? <span className={styles.detail}>{detail}</span> : null}
      </div>
      {children}
    </li>
  );
}

function PersonRow({
  tripId,
  person,
  manage,
}: {
  tripId: string;
  person: PersonWithAccess;
  manage: boolean;
}) {
  const setRole = useSetRole(tripId);
  const remove = useRemoveCompanion(tripId);
  const name = person.is_you ? `${person.name} (you)` : person.name;
  const avatar = (
    <span className={styles.avatar} aria-hidden="true">
      {initial(person.name)}
    </span>
  );
  if (person.role === "owner") {
    return (
      <Row avatar={avatar} name={name} detail={person.email}>
        <span className={styles.roleText}>Owner</span>
      </Row>
    );
  }
  const role = person.role;
  return (
    <Row avatar={avatar} name={name} detail={person.email}>
      {manage ? (
        <RoleMenu
          role={role}
          label={`Role for ${person.name}`}
          busy={setRole.isPending || remove.isPending}
          onChange={(r) =>
            setRole.mutate(
              { kind: "person", id: person.user_id, role: r },
              {
                onSuccess: () => toast(`${person.name} ${ROLES[r].label.toLowerCase()} now`),
                onError: (e) => toast(e.message),
              },
            )
          }
          remove={{
            label: "Remove from trip",
            onRemove: () =>
              remove.mutate(
                { userId: person.user_id },
                {
                  onSuccess: () => toast(`${person.name} was removed from the trip`),
                  onError: (e) => toast(e.message),
                },
              ),
          }}
        />
      ) : (
        <span className={styles.roleText}>{ROLES[role].label}</span>
      )}
    </Row>
  );
}

/** The live demo sends no email: the owner gets the invite link to send themselves. */
async function copyInviteLink(link: string, email: string) {
  try {
    await navigator.clipboard.writeText(link);
    toast(`This demo sends no email: the invite link for ${email} is copied. Send it to them.`);
  } catch {
    toast(`This demo sends no email. Use "Copy link" next to ${email}.`);
  }
}

function InviteRow({ tripId, invite }: { tripId: string; invite: PendingInvite }) {
  const setRole = useSetRole(tripId);
  const cancel = useCancelInvite(tripId);
  // a fresh link (the old one stops working): links are kept only as hashes
  const relink = useInvite(tripId);
  return (
    <Row
      avatar={
        <span className={styles.avatar} data-pending="" aria-hidden="true">
          <MailIcon size={13} />
        </span>
      }
      name={invite.email}
      detail={IS_DEMO ? "Invited · waiting to join" : "Invite sent · waiting to join"}
    >
      {IS_DEMO ? (
        <button
          type="button"
          className={styles.linkButton}
          aria-label={`Copy invite link for ${invite.email}`}
          disabled={relink.isPending}
          onClick={() =>
            relink.mutate(
              { email: invite.email, role: invite.role },
              {
                onSuccess: (people) => {
                  if (people.invite_link) void copyInviteLink(people.invite_link, invite.email);
                },
                onError: (e) => toast(e.message),
              },
            )
          }
        >
          Copy link
        </button>
      ) : null}
      <RoleMenu
        role={invite.role}
        label={`Role for ${invite.email}`}
        busy={setRole.isPending || cancel.isPending}
        onChange={(r) =>
          setRole.mutate(
            { kind: "invite", id: invite.id, role: r },
            { onError: (e) => toast(e.message) },
          )
        }
        remove={{
          label: "Cancel invite",
          onRemove: () =>
            cancel.mutate(invite.id, {
              onSuccess: () => toast("Invite cancelled. Its link no longer works."),
              onError: (e) => toast(e.message),
            }),
        }}
      />
    </Row>
  );
}

/** board ShareRoles: "Can edit ▾" opens the roles with what each allows, then Remove. */
function RoleMenu({
  role,
  onChange,
  label,
  remove,
  busy = false,
  className,
}: {
  role: CompanionRole;
  onChange: (role: CompanionRole) => void;
  label: string;
  remove?: { label: string; onRemove: () => void };
  busy?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };
  const choose = (r: CompanionRole) => {
    close(true);
    if (r !== role) onChange(r);
  };
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className ?? styles.roleButton}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${label}: ${ROLES[role].label}`}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
      >
        {ROLES[role].label} <ChevronDownIcon size={12} strokeWidth={2.2} />
      </button>
      <Dropdown
        open={open}
        onClose={close}
        anchors={[buttonRef]}
        label={label}
        id={menuId}
        width={290}
      >
        <div role="menu" aria-label={label} className={styles.menu}>
          {(Object.keys(ROLES) as CompanionRole[]).map((r, i) => (
            <button
              key={r}
              type="button"
              role="menuitemradio"
              aria-checked={r === role}
              className={styles.menuItem}
              onClick={() => choose(r)}
              data-autofocus={i === 0 ? "" : undefined}
            >
              <span className={styles.menuIcon}>{ROLES[r].icon}</span>
              <span className={styles.menuText}>
                <strong>{ROLES[r].label}</strong>
                <span>{ROLES[r].hint}</span>
              </span>
              {r === role ? <CheckIcon size={14} className={styles.menuCheck} /> : null}
            </button>
          ))}
          {remove ? (
            <>
              <hr className={styles.menuDivider} />
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                data-danger=""
                onClick={() => {
                  close(true);
                  remove.onRemove();
                }}
              >
                <span className={styles.menuIcon}>
                  <TrashIcon size={14} />
                </span>
                <span className={styles.menuText}>
                  <strong>{remove.label}</strong>
                </span>
              </button>
            </>
          ) : null}
        </div>
      </Dropdown>
    </>
  );
}

function LinkBox({
  text,
  link,
  onChange,
}: {
  text: { title: string; hint: string };
  link: string;
  onChange?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast("Link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("We couldn't copy it. Select the link and copy it yourself.");
    }
  };
  const head = (
    <>
      <span className={styles.linkIcon} aria-hidden="true">
        <LinkIcon size={15} />
      </span>
      <span className={styles.linkText}>
        <strong>{text.title}</strong>
        <span>{text.hint}</span>
      </span>
    </>
  );
  return (
    <div className={styles.linkBox}>
      {onChange ? (
        <button
          type="button"
          className={styles.linkHead}
          onClick={onChange}
          aria-label={`${text.title}. Change who can see this trip`}
        >
          {head}
          <ChevronDownIcon size={13} className={styles.linkChevron} />
        </button>
      ) : (
        <div className={styles.linkHead}>{head}</div>
      )}
      <div className={styles.linkRow}>
        <input
          className={styles.linkField}
          value={link.replace(/^https?:\/\//, "")}
          readOnly
          aria-label="Trip link"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button type="button" className={styles.copy} onClick={() => void copy()}>
          {copied ? <CheckIcon size={13} /> : <LinkIcon size={13} />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
