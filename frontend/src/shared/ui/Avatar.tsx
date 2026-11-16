import styles from "./avatar.module.css";

const BACKGROUNDS = [
  "var(--accent-soft)",
  "var(--status-free-bg)",
  "var(--status-evisa-bg)",
  "var(--status-arrival-bg)",
  "var(--status-required-bg)",
];

/** A stable colour per key (a username), so the same person always looks the same. */
function backgroundFor(key: string) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return BACKGROUNDS[h % BACKGROUNDS.length];
}

/**
 * A person's profile photo, or their initial in a tinted circle (decorative: their name is
 * always next to it). `photo` is the API path of the photo, e.g. "/people/lena/avatar?v=…".
 */
export function Avatar({
  name,
  username,
  size = 40,
  photo,
}: {
  name: string;
  username: string;
  size?: number;
  photo?: string | null;
}) {
  return (
    <span
      aria-hidden="true"
      className={styles.avatar}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.4),
        background: backgroundFor(username),
      }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small photo from our API
        <img src={`/api${photo}`} alt="" loading="lazy" />
      ) : (
        name.trim().charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
