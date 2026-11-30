"use client";

import { useSearchParams } from "next/navigation";
import { TripForm } from "./TripForm";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * /trips/new — `?to=JP&depart=…&return=…` (from the visa check) pre-fills the form. `you` is
 * the logged-in traveller (the "You" companion chip).
 */
export function NewTripView({ you }: { you?: { name: string; email: string } }) {
  const params = useSearchParams();
  const to = params.get("to")?.toUpperCase() ?? "";
  const start = params.get("depart") ?? "";
  const end = params.get("return") ?? "";
  const dated = ISO_DATE.test(start) && ISO_DATE.test(end) && end >= start;
  return (
    <TripForm
      you={you}
      initial={{
        destination: /^[A-Z]{2}$/.test(to) ? to : null,
        start: dated ? start : null,
        end: dated ? end : null,
      }}
    />
  );
}
