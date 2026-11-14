import { SkeletonGroup, Skeleton } from "@/shared/ui/states";
import styles from "./skeletons.module.css";

/** wayfar-states TripsLoading: the real title, everything else shimmering. */
export function TripsSkeleton() {
  return (
    <SkeletonGroup label="Loading your trips…" style={{ display: "flex", flexDirection: "column" }}>
      <div className={styles.tripsHead}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <h1 className={styles.title}>My trips</h1>
          <Skeleton w="min(320px, 70vw)" h={10} />
        </div>
        <Skeleton w={150} h={40} r={999} />
      </div>
      <div className={styles.tabs}>
        <Skeleton w={90} h={10} />
        <Skeleton w={60} h={10} />
        <Skeleton w={60} h={10} />
      </div>
      <div className={styles.tripGrid}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={styles.card}>
            <Skeleton h={150} r={0} />
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
              <Skeleton w="55%" h={14} />
              <Skeleton w="72%" h={8} />
              <Skeleton w="40%" h={8} />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <Skeleton w={70} h={20} r={999} />
                <Skeleton w={90} h={20} r={999} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

const PILLS = [80, 120, 130, 100, 150];

/** wayfar-states StateSkeleton: the visa requirements page while its data loads. */
export function VisaCheckSkeleton() {
  return (
    <SkeletonGroup
      label="Loading visa requirements…"
      style={{ display: "flex", flexDirection: "column", gap: 20 }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Skeleton w="min(320px, 80vw)" h={34} r={8} />
        <Skeleton w="min(460px, 90vw)" h={12} />
      </div>
      <div className={`${styles.card} ${styles.search}`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
            <Skeleton w="60%" h={10} />
            <Skeleton h={48} r={10} />
          </div>
        ))}
      </div>
      <div className={`${styles.card} ${styles.explore}`}>
        <div className={styles.exploreHead}>
          <Skeleton w="min(240px, 50%)" h={22} />
          {/* the one thing a screen reader can't see, said by the group's label */}
          <span className={styles.loadingNote}>
            <span className={styles.spinner} />
            Loading destinations…
          </span>
        </div>
        <div className={styles.pills}>
          {PILLS.map((w) => (
            <Skeleton key={w} w={w} h={40} r={999} />
          ))}
        </div>
        <div className={styles.rows}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={styles.row}>
              <Skeleton w={32} h={24} r={4} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                <Skeleton w={`${46 + (i % 3) * 6}%`} h={12} />
                <Skeleton w="38%" h={10} />
              </div>
              <Skeleton w={120} h={28} r={999} />
            </div>
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}
