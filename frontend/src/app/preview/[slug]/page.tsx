import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prototypeScreens } from "@/widgets/prototype";

/** States and dialogs that don't have their own route yet (docs/PLAN.md "state"/"component"). */
const previewable = prototypeScreens.filter((s) => s.route === null);

export function generateStaticParams() {
  // production builds none of them (see below); one placeholder keeps the route valid
  if (process.env.NODE_ENV === "production") return [{ slug: "none" }];
  return previewable.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/preview/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: previewable.find((s) => s.slug === slug)?.title ?? "Preview" };
}

export default async function PreviewPage({ params }: PageProps<"/preview/[slug]">) {
  if (process.env.NODE_ENV === "production") notFound(); // development only, like /preview
  const { slug } = await params;
  const screen = previewable.find((s) => s.slug === slug);
  if (!screen) notFound();
  return <screen.Component />;
}
