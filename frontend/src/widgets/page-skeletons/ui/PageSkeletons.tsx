import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { AppShell } from "@/widgets/app-shell";

const card = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  overflow: "hidden",
} as const;

/** Board TripsLoading: title, tabs and three trip cards while My trips loads. */
export function TripsSkeleton() {
  return (
    <AppShell slug="trips-loading" label="My trips" active="trips">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1
            style={{
              margin: 0,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "var(--heading-2)",
            }}
          >
            My trips
          </h1>
          <Bone width={320} height={10} />
        </div>
        <Bone width={150} height={40} />
      </div>
      <SkeletonGroup label="Loading your trips…">
        <div
          style={{
            display: "flex",
            gap: 28,
            paddingBottom: 14,
            borderBottom: "1px solid var(--border)",
          }}
        >
          <Bone width={86} height={10} />
          <Bone width={58} height={10} />
          <Bone width={58} height={10} />
        </div>
        <div
          style={{
            marginTop: 20,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(240px, 276px))",
            gap: 16,
          }}
        >
          {[0, 1, 2].map((i) => (
            <div key={i} style={card}>
              <Bone height={150} shape="block" />
              <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                <Bone width="55%" height={14} />
                <Bone width="75%" height={8} />
                <Bone width="40%" height={8} />
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <Bone width={70} height={20} />
                  <Bone width={90} height={20} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </SkeletonGroup>
    </AppShell>
  );
}

/** Visa check while the page is prepared: hero text, search card and destination cards. */
export function VisaCheckSkeleton() {
  return (
    <AppShell slug="visa-check-loading" label="Visa check" active="visa-check">
      <SkeletonGroup
        label="Loading visa check…"
        style={{ display: "flex", flexDirection: "column", gap: 20 }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 8 }}>
          <Bone width={150} height={26} />
          <Bone width={260} height={36} shape="box" />
          <Bone width={420} height={12} />
          <Bone width={520} height={10} />
        </div>
        <div style={{ ...card, padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
          <Bone width={300} height={40} shape="box" />
          <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
            <Bone height={40} shape="box" style={{ flex: "1 1 0" }} />
            <Bone width={40} height={40} />
            <Bone height={40} shape="box" style={{ flex: "1.6 1 0" }} />
            <Bone width={200} height={40} />
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} style={card}>
              <Bone height={78} shape="block" />
              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                <Bone width="70%" height={12} />
                <Bone width={70} height={18} />
              </div>
            </div>
          ))}
        </div>
      </SkeletonGroup>
    </AppShell>
  );
}
