import { MapIcon } from "@/shared/ui/icons";
import styles from "./itinerary.module.css";

export interface RouteStop {
  key: string;
  title: string;
  time: string;
}

const W = 320;
const H = 210;

/** Where stop `i` of `n` sits: left to right, gently up and down. */
function point(i: number, n: number) {
  const x = n === 1 ? W / 2 : 46 + (i * (W - 92)) / (n - 1);
  // high, low, high…: labels go above the high pins and below the low ones
  const wave = [0.36, 0.64, 0.3, 0.7, 0.38, 0.62, 0.32, 0.68];
  const y = n === 1 ? H / 2 : H * wave[i % wave.length];
  return { x, y };
}

/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function curve(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }
  return d;
}

const short = (s: string, max = 15) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/**
 * Board Plan's route card: the day's stops in order. Places have no coordinates yet, so this
 * is a schematic (order only, not distances) and says so.
 */
export function RouteMap({ stops, dayLabel }: { stops: RouteStop[]; dayLabel: string }) {
  const pts = stops.map((_, i) => point(i, stops.length));
  const labels = stops.length <= 5;
  return (
    <section className={`${styles.card} ${styles.mapCard}`} aria-labelledby="route-title">
      <h2 id="route-title" className="sr-only">
        Route for {dayLabel}
      </h2>
      <div className={styles.map}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="route-desc">
          <desc id="route-desc">
            {stops.length
              ? `Stops in order: ${stops.map((s, i) => `${i + 1}. ${s.title}`).join(", ")}`
              : "No stops yet"}
          </desc>
          {/* a quiet street grid and a river, for the look of a map */}
          <g className={styles.mapGrid}>
            {Array.from({ length: 9 }, (_, i) => (
              <line key={`v${i}`} x1={i * 40} y1={0} x2={i * 40 + 18} y2={H} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h${i}`} x1={0} y1={i * 40 + 10} x2={W} y2={i * 40 - 6} />
            ))}
          </g>
          <path
            className={styles.mapRiver}
            d={`M${W * 0.62},0 C${W * 0.55},70 ${W},120 ${W * 0.8},${H}`}
          />
          {pts.length > 1 ? <path className={styles.mapRoute} d={curve(pts)} /> : null}
          {pts.map((p, i) => (
            <g key={stops[i].key} transform={`translate(${p.x} ${p.y})`}>
              <circle className={styles.mapPinHalo} r={13} />
              <circle className={styles.mapPin} r={9.5} />
              <text className={styles.mapPinNum} y={4} textAnchor="middle">
                {i + 1}
              </text>
              {labels ? (
                <text
                  className={styles.mapLabel}
                  // keep the label inside the card at both ends
                  x={p.x < 60 ? -10 : p.x > W - 60 ? 10 : 0}
                  y={p.y < H / 2 ? -19 : 27}
                  textAnchor={p.x < 60 ? "start" : p.x > W - 60 ? "end" : "middle"}
                >
                  {short(stops[i].title)}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
        {stops.length === 0 ? (
          <p className={styles.mapEmpty}>
            <MapIcon size={18} />
            Add an activity with a place to see the day&apos;s route.
          </p>
        ) : null}
      </div>
      <p className={styles.mapCaption}>
        {stops.length
          ? `${stops.length} ${stops.length === 1 ? "stop" : "stops"} on ${dayLabel} · order only, not to scale`
          : `Route for ${dayLabel}`}
      </p>
    </section>
  );
}
