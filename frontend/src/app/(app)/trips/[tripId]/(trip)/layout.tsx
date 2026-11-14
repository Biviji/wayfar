import { Suspense } from "react";
import { TripPageShell } from "@/widgets/trip-page";

/**
 * wayfar trip-pages: the trip header and the Schedule · Documents · Journal tabs, rendered
 * once for the three tabs so switching between them keeps the header.
 */
export default function TripLayout({ children, params }: LayoutProps<"/trips/[tripId]">) {
  return (
    <Suspense>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({
  params,
  children,
}: Pick<LayoutProps<"/trips/[tripId]">, "params" | "children">) {
  const { tripId } = await params;
  return <TripPageShell tripId={tripId}>{children}</TripPageShell>;
}
