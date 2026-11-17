"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { LogoutButton, PrivacySettings, SecuritySettings, useMe } from "@/features/auth";
import {
  EditProfileDialog,
  TravelProfileForm,
  useProfile,
  useTravelProfile,
} from "@/features/profile";
import { useIsClient } from "@/shared/lib/hooks";
import { useScrollSpy } from "@/shared/lib/scrollSpy";
import { toast } from "@/shared/lib/toast";
import { DocIcon, GlobeIcon, LockIcon, UsersIcon } from "@/shared/ui/icons";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import styles from "./settings.module.css";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: <UsersIcon size={15} /> },
  { id: "documents", label: "Travel documents", icon: <DocIcon size={15} /> },
  { id: "security", label: "Login & security", icon: <LockIcon size={15} /> },
  { id: "privacy", label: "Privacy", icon: <GlobeIcon size={15} /> },
];
const SECTION_IDS = SECTIONS.map((s) => s.id);

function Section({
  id,
  title,
  text,
  children,
}: {
  id: string;
  title: string;
  text?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.sectionHead}>
        <h2 id={`${id}-title`} className={styles.h2}>
          {title}
        </h2>
        {text ? <p className={styles.sectionText}>{text}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Board Settings, with the parts that are real: account, documents, security, privacy. */
export function SettingsPage() {
  // the header may load the account before this part hydrates: wait, so both renders match
  const hydrated = useIsClient();
  const meQuery = useMe();
  const profile = useProfile("me");
  const photo = profile.data?.avatar_url;
  const [editing, setEditing] = useState(false);
  const me = { data: hydrated ? meQuery.data : undefined };
  const travel = useTravelProfile(!!me.data);
  const spy = useScrollSpy(SECTION_IDS);

  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.h1}>Settings</h1>
        <p className={styles.lead}>Manage your profile, travel documents and account.</p>
      </div>

      <div className={styles.layout}>
        <nav className={styles.menu} aria-label="Settings sections">
          <SlidingIndicator variant="pill" />
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className={styles.menuItem}
              aria-current={hydrated && spy.active === s.id ? "location" : undefined}
              onClick={(e) => {
                e.preventDefault();
                spy.go(s.id);
              }}
            >
              {s.icon}
              {s.label}
            </a>
          ))}
          <LogoutButton style={undefined} />
        </nav>

        <div className={styles.sections}>
          <Section id="profile" title="Profile">
            {me.data ? (
              <div className={styles.profileRow}>
                <span className={styles.avatar} aria-hidden="true">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a small photo from our API
                    <img src={`/api${photo}`} alt="" />
                  ) : (
                    me.data.name.charAt(0).toUpperCase()
                  )}
                </span>
                <dl className={styles.facts}>
                  <div>
                    <dt>Full name</dt>
                    <dd>{me.data.name}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{me.data.email}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className={styles.button}
                  disabled={!profile.data}
                  onClick={() => setEditing(true)}
                >
                  Edit public profile
                </button>
                {profile.data ? (
                  <EditProfileDialog
                    open={editing}
                    profile={profile.data}
                    onClose={() => setEditing(false)}
                  />
                ) : null}
              </div>
            ) : (
              <SkeletonGroup label="Loading profile…">
                <Bone width="60%" height={14} />
              </SkeletonGroup>
            )}
          </Section>

          <div id="documents" className={styles.anchor}>
            {!me.data || travel.isPending ? (
              <SkeletonGroup label="Loading travel documents…">
                <div className={styles.section}>
                  <Bone width={200} height={16} />
                  <Bone height={40} shape="box" />
                  <Bone height={40} shape="box" />
                </div>
              </SkeletonGroup>
            ) : (
              <TravelProfileForm
                // remount when the saved documents change, so the form starts from them
                key={travel.dataUpdatedAt}
                variant="settings"
                initial={travel.data}
                onSaved={() => toast("Travel documents saved")}
              />
            )}
          </div>

          <Section id="security" title="Login & security">
            <SecuritySettings />
          </Section>

          <Section
            id="privacy"
            title="Privacy"
            text={
              <>
                Choose who sees each trip when you create or edit it.{" "}
                <Link href="/u/me" className={styles.link}>
                  See your public profile
                </Link>
              </>
            }
          >
            <PrivacySettings
              cookieAction={
                <button type="button" data-cookie="customize" className={styles.button}>
                  Manage
                </button>
              }
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
