import styles from "./motion.module.css";

/*
 * The wayfar-states illustrations (design/illustrations/*.svg) as components, so the moving
 * parts keep their animation classes and every colour comes from the tokens. 320×220, decorative.
 */

const PLANE =
  "M-22 0c0-3 3-5 7-5h22l14-14h7l-7 14h11l5-6h5l-3 11 3 11h-5l-5-6H21l7 14h-7L7 5h-22c-4 0-7-2-7-5z";
const CLOUD = "M0 18a12 12 0 0 1 12-12 16 16 0 0 1 30-2 12 12 0 0 1 14 14z";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 320 220"
      width="320"
      height="220"
      aria-hidden="true"
      focusable="false"
      className={styles.art}
    >
      <ellipse cx="160" cy="118" rx="132" ry="92" fill="var(--accent-soft)" />
      <ellipse cx="160" cy="206" rx="96" ry="8" fill="var(--illu-shadow)" opacity="0.6" />
      {children}
    </svg>
  );
}

const Cloud = ({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d={CLOUD} fill="var(--surface)" />
  </g>
);

/** 404: a dashed flight path from the plane to a map pin with a question mark. */
export function WrongTurnArt() {
  return (
    <Frame>
      <Cloud x={40} y={40} scale={1.1} />
      <Cloud x={230} y={28} scale={0.9} />
      <Cloud x={250} y={150} scale={0.7} />
      <path
        className={styles.dash}
        d="M58 168 C 90 80, 170 60, 206 104 S 250 150, 236 96"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="6 8"
      />
      <g className={styles.bob}>
        <g transform="translate(64 156) rotate(-52) scale(-0.9 0.9)">
          <path d={PLANE} fill="var(--accent)" />
        </g>
      </g>
      <g transform="translate(236 70)">
        <path
          d="M0 -34c-15 0-26 11-26 25 0 19 26 41 26 41s26-22 26-41c0-14-11-25-26-25z"
          fill="var(--surface)"
          stroke="var(--accent)"
          strokeWidth="3"
        />
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontSize="28"
          fontWeight="700"
          fill="var(--accent)"
        >
          ?
        </text>
      </g>
    </Frame>
  );
}

/** 500: a plane flying past a storm cloud with lightning and rain. */
export function StormArt() {
  return (
    <Frame>
      <g transform="translate(92 34)">
        <path
          d="M0 62a30 30 0 0 1 30-30 42 42 0 0 1 80-8 30 30 0 0 1 34 30 26 26 0 0 1-2 52H22A26 26 0 0 1 0 62z"
          fill="var(--illu-storm)"
        />
        <path d="M62 82 48 112h16l-10 30 30-40H66l10-20z" fill="var(--illu-bolt)" />
        <path
          d="M28 120l-6 14M104 118l-6 14M126 112l-6 14"
          stroke="var(--illu-rain)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g className={styles.bob}>
        <g transform="translate(70 160) rotate(-18) scale(-0.95 0.95)">
          <path d={PLANE} fill="var(--accent)" />
        </g>
      </g>
      <Cloud x={236} y={150} scale={0.8} />
      <Cloud x={30} y={58} scale={0.8} />
    </Frame>
  );
}

/** Offline: a plane and a badge with the Wi-Fi signal crossed out. */
export function NoSignalArt() {
  return (
    <Frame>
      <Cloud x={48} y={54} />
      <Cloud x={226} y={140} scale={0.9} />
      <g className={styles.bob}>
        <g transform="translate(150 128) rotate(-10) scale(-1.6 1.6)">
          <path d={PLANE} fill="var(--accent)" />
        </g>
      </g>
      <g transform="translate(222 62)">
        <circle r="30" fill="var(--surface)" stroke="var(--avatar-blue)" strokeWidth="2" />
        <path
          d="M-15 -2a22 22 0 0 1 30 0M-9 5a13 13 0 0 1 18 0"
          stroke="var(--text-faint)"
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
        />
        <circle cy="12" r="3" fill="var(--text-faint)" />
        <path
          d="M-17 -17 17 17"
          stroke="var(--illu-alert)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>
    </Frame>
  );
}
