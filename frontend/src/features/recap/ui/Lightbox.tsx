"use client";

import { useState } from "react";
import { Dialog } from "@/shared/ui/Dialog";
import { ArrowLeftIcon, ArrowRightIcon, ImageIcon } from "@/shared/ui/icons";
import styles from "./recap.module.css";

/** All of a trip's photos, one at a time (arrow keys or buttons to move, Esc to close). */
export function Lightbox({
  photos,
  start,
  onClose,
}: {
  photos: string[];
  start: number;
  onClose: () => void;
}) {
  const [at, setAt] = useState(start);
  const go = (step: number) => setAt((i) => (i + step + photos.length) % photos.length);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Photos"
      subtitle={`${at + 1} of ${photos.length}`}
      icon={<ImageIcon size={18} />}
      width={1000}
    >
      <div
        className={styles.lightbox}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        data-autofocus=""
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- journal photos from our API */}
        <img src={photos[at]} alt={`Photo ${at + 1} of ${photos.length}`} />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              className={styles.prev}
              aria-label="Previous photo"
              onClick={() => go(-1)}
            >
              <ArrowLeftIcon size={18} />
            </button>
            <button
              type="button"
              className={styles.next}
              aria-label="Next photo"
              onClick={() => go(1)}
            >
              <ArrowRightIcon size={18} />
            </button>
          </>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <div className={styles.strip}>
          {photos.map((p, i) => (
            <button
              key={p}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-current={i === at || undefined}
              onClick={() => setAt(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- journal photos from our API */}
              <img src={p} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </Dialog>
  );
}
