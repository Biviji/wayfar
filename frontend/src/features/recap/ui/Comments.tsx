"use client";

import { useState } from "react";
import { toast } from "@/shared/lib/toast";
import { Avatar } from "@/shared/ui/Avatar";
import { TrashIcon } from "@/shared/ui/icons";
import { useAddComment, useComments, useDeleteComment } from "../api/recap";
import { ago } from "../model/recap";
import styles from "./recap.module.css";

/** The comments under a trip: the first few, then all; anyone who can see the trip can write. */
export function Comments({
  username,
  tripId,
  total,
  me,
}: {
  username: string;
  tripId: string;
  total: number;
  /** You, for the avatar next to the comment box. */
  me: { name: string; username: string; photo?: string | null } | null;
}) {
  const [all, setAll] = useState(false);
  const [text, setText] = useState("");
  const list = useComments(tripId, all);
  const add = useAddComment(username, tripId);
  const remove = useDeleteComment(username, tripId);
  const items = list.data?.items ?? [];

  const submit = () => {
    const clean = text.trim();
    if (!clean) return;
    add.mutate(clean, {
      onSuccess: () => {
        setText("");
        setAll(true); // your comment is the newest, at the end
      },
      onError: (e) => toast(e.message),
    });
  };

  return (
    <section id="comments" className={styles.card} aria-labelledby="recap-comments">
      <header className={styles.cardHead}>
        <h2 id="recap-comments">
          Comments <span className={styles.count}>{total}</span>
        </h2>
      </header>
      {list.isError ? (
        <p className={styles.empty}>
          We couldn&apos;t load the comments.{" "}
          <button type="button" className={styles.link} onClick={() => void list.refetch()}>
            Try again
          </button>
        </p>
      ) : items.length ? (
        <ul className={styles.comments}>
          {items.map((c) => (
            <li key={c.id}>
              <Avatar
                name={c.author.name}
                username={c.author.username}
                size={32}
                photo={c.author.avatar_url}
              />
              <div className={styles.commentBody}>
                <p className={styles.commentHead}>
                  <a href={`/u/${c.author.username}`}>{c.author.name}</a>
                  <span className={styles.muted}> · {ago(c.created_at)}</span>
                </p>
                <p className={styles.commentText}>{c.text}</p>
              </div>
              {c.can_delete ? (
                <button
                  type="button"
                  className={styles.commentDelete}
                  aria-label={`Delete ${c.author.name}'s comment`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(c.id, { onError: (e) => toast(e.message) })}
                >
                  <TrashIcon size={14} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : list.isPending ? null : (
        <p className={styles.empty}>No comments yet. Ask a question or say what you liked.</p>
      )}
      <form
        className={styles.commentForm}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {me ? <Avatar name={me.name} username={me.username} size={32} photo={me.photo} /> : null}
        <label className="sr-only" htmlFor="new-comment">
          Add a comment
        </label>
        <input
          id="new-comment"
          value={text}
          maxLength={1000}
          placeholder="Add a comment…"
          onChange={(e) => setText(e.target.value)}
        />
        {text.trim() ? (
          <button type="submit" className={styles.primary} disabled={add.isPending}>
            {add.isPending ? "Posting…" : "Post"}
          </button>
        ) : null}
      </form>
      {!all && total > items.length ? (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          Show all {total} comments
        </button>
      ) : null}
    </section>
  );
}
