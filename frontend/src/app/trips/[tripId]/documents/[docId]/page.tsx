import type { Metadata } from "next";
import { DocumentPreviewScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Document preview" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ tripId: SAMPLE_PARAMS.tripId, docId: SAMPLE_PARAMS.docId }];
}

export default function Page() {
  return <DocumentPreviewScreen />;
}
