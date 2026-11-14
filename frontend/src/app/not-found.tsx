import type { Metadata } from "next";
import { NotFoundState, PublicStatePage } from "@/widgets/error-pages";

export const metadata: Metadata = { title: "Page not found" };

/** wayfar-states State404: any unknown address, or notFound() from a page. */
export default function NotFound() {
  return (
    <PublicStatePage>
      <NotFoundState />
    </PublicStatePage>
  );
}
