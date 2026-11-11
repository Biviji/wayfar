"use client";

import Link from "next/link";
import { useState } from "react";
import { useIsClient, useStoredString, writeStored } from "@/shared/lib/hooks";
import { toast } from "@/shared/lib/toast";
import { CloseIcon } from "@/shared/ui/icons";
import { EyeIcon } from "./peopleIcons";
import styles from "./people.module.css";

const key = (username: string) => `wayfar:profile-notice-hidden:${username}`;

/**
 * "This is how other travellers see your profile" on your own profile. Useful the first
 * time, noise after that: it can be closed, and stays closed for this account in this browser.
 */
export function OwnerNotice({ username }: { username: string }) {
  const hydrated = useIsClient();
  const hidden = useStoredString("local", key(username)) === "1";
  const [closing, setClosing] = useState(false);

  // wait for the browser: the server can't know whether it was closed
  if (!hydrated || hidden) return null;

  const close = () => {
    setClosing(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(
      () => {
        writeStored("local", key(username), "1");
        toast("Tip hidden. Privacy options are always in Settings.");
      },
      reduced ? 0 : 280,
    );
  };

  return (
    <div className={styles.noticeWrap} data-closing={closing || undefined}>
      <div className={styles.noticeInner}>
        <p className={styles.notice} role="note">
          <EyeIcon size={15} />
          <span>
            This is how other travellers see your profile. Your passport, visas and documents are
            never shown.
          </span>
          <Link href="/settings#privacy">Privacy settings</Link>
          <button
            type="button"
            className={styles.noticeClose}
            aria-label="Hide this tip"
            title="Hide this tip"
            onClick={close}
          >
            <CloseIcon size={14} />
          </button>
        </p>
      </div>
    </div>
  );
}
