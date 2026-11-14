import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AppLoader } from "@/shared/ui/states";
import { AppShell } from "@/widgets/app-shell";
import { NotFoundState, PublicStatePage } from "@/widgets/error-pages";
import { TripsSkeleton, VisaCheckSkeleton } from "@/widgets/page-skeletons";
import { OfflinePreview, ServerErrorPreview } from "./ServerErrorPreview";

export const metadata: Metadata = { title: "Loading and error states" };

const STATES = ["loading", "trips", "visa", "404", "500", "offline"] as const;

/** Development only: every loading and error state on demand (/dev/states?show=500). */
export default function DevStatesPage({ searchParams }: PageProps<"/dev/states">) {
  if (process.env.NODE_ENV === "production") notFound();
  // the address is read inside a boundary (cacheComponents)
  return (
    <Suspense fallback={null}>
      <State searchParams={searchParams} />
    </Suspense>
  );
}

async function State({ searchParams }: Pick<PageProps<"/dev/states">, "searchParams">) {
  const show = (await searchParams).show;
  switch (show) {
    case "loading":
      return <AppLoader />;
    case "trips":
      return (
        <AppShell active="trips">
          <TripsSkeleton />
        </AppShell>
      );
    case "visa":
      return (
        <AppShell active="visa-check">
          <VisaCheckSkeleton />
        </AppShell>
      );
    case "404":
      return (
        <PublicStatePage>
          <NotFoundState />
        </PublicStatePage>
      );
    case "500":
      return <ServerErrorPreview />;
    case "offline":
      return (
        <AppShell active="trips">
          <OfflinePreview />
        </AppShell>
      );
    default:
      return (
        <ul style={{ padding: 32, fontSize: 15, lineHeight: 2 }}>
          {STATES.map((s) => (
            <li key={s}>
              <Link href={`/dev/states?show=${s}`}>{s}</Link>
            </li>
          ))}
        </ul>
      );
  }
}
