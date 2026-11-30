"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CloseIcon, PlusIcon } from "@/shared/ui/icons";
import styles from "./trips.module.css";

export const COMPANIONS_MAX = 19; // the API allows 20 people and invites, you included
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "ann.lee@x.com" → "Ann.lee": the chip shows the name part, the full address on hover. */
export const chipName = (email: string) => {
  const local = email.split("@")[0] ?? email;
  return local.charAt(0).toUpperCase() + local.slice(1);
};

/**
 * Board Main, "Companions": you, the people you'll invite (× removes one), and "+ Add", which
 * opens an email box (Enter adds, Esc closes). The invites go out once the trip is saved.
 */
export function CompanionsField({
  you,
  ownEmail,
  value,
  onChange,
}: {
  you?: string;
  ownEmail?: string;
  value: string[];
  onChange: (emails: string[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const errorId = `${id}-error`;

  const close = (focusAdd: boolean) => {
    setAdding(false);
    setDraft("");
    setError(null);
    if (focusAdd) requestAnimationFrame(() => addButton.current?.focus());
  };

  /** Adds the typed address; true when the box can close. */
  const add = (): boolean => {
    const email = draft.trim().toLowerCase();
    if (!email) return true;
    if (!EMAIL.test(email)) {
      setError("Enter a full email address, like name@example.com");
      return false;
    }
    if (ownEmail && email === ownEmail.toLowerCase()) {
      setError("That's you: you're already on the trip");
      return false;
    }
    if (value.includes(email)) {
      setError("They're already on the list");
      return false;
    }
    if (value.length >= COMPANIONS_MAX) {
      setError(`You can invite up to ${COMPANIONS_MAX} people here. Add more later from Share.`);
      return false;
    }
    onChange([...value, email]);
    setDraft("");
    setError(null);
    return true;
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault(); // not the form's submit
      add();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.label} style={{ marginBottom: 8 }}>
        Companions
      </legend>
      <ul className={styles.chips} aria-label="Travelling on this trip">
        <li className={styles.chip}>
          <span className={styles.chipAvatar} aria-hidden="true">
            {(you?.trim()[0] ?? "Y").toUpperCase()}
          </span>
          <span className={styles.chipName}>You</span>
        </li>
        {value.map((email) => (
          <li key={email} className={styles.chip} title={email} data-removable="">
            <span className={styles.chipAvatar} aria-hidden="true">
              {email[0]?.toUpperCase()}
            </span>
            <span className={styles.chipName}>{chipName(email)}</span>
            <button
              type="button"
              className={styles.chipRemove}
              aria-label={`Remove ${email}`}
              onClick={() => onChange(value.filter((e) => e !== email))}
            >
              <CloseIcon size={10} strokeWidth={2.6} />
            </button>
          </li>
        ))}
        {!adding ? (
          <li>
            <button
              ref={addButton}
              type="button"
              className={styles.chipAdd}
              onClick={() => {
                setAdding(true);
                requestAnimationFrame(() => input.current?.focus());
              }}
            >
              <PlusIcon size={12} strokeWidth={2.4} /> Add
            </button>
          </li>
        ) : null}
      </ul>
      {adding ? (
        <div className={styles.companionAdd}>
          <input
            ref={input}
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="off"
            className={styles.companionInput}
            placeholder="Their email address"
            aria-label="Companion's email address"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : `${id}-hint`}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={onKey}
          />
          <button
            type="button"
            className={styles.secondary}
            onClick={() => {
              if (add()) requestAnimationFrame(() => input.current?.focus());
            }}
          >
            Add
          </button>
          <button type="button" className={styles.companionDone} onClick={() => close(true)}>
            Done
          </button>
        </div>
      ) : null}
      {error ? (
        <span id={errorId} className={styles.fieldError} role="alert">
          {error}
        </span>
      ) : (
        <span id={`${id}-hint`} className={styles.muted}>
          {value.length
            ? "They'll get an email invite when you save the trip, and can edit its plan."
            : "Invite people by email. They never see your passport or documents."}
        </span>
      )}
    </fieldset>
  );
}
