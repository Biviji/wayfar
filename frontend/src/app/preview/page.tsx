import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prototypeScreens, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "All screens" };

const hrefFor = (route: string | null, slug: string) =>
  route
    ? route.replace(/\[(\w+)\]/g, (_, k: keyof typeof SAMPLE_PARAMS) => SAMPLE_PARAMS[k])
    : `/preview/${slug}`;

/** Index of every ported prototype screen, grouped like the prototype's navigator. */
export default function ScreensIndex() {
  // development only: the prototype's screens hold made-up people and trips
  if (process.env.NODE_ENV === "production") notFound();
  const groups = new Map<string, typeof prototypeScreens>();
  for (const s of prototypeScreens) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);

  return (
    <main className="mx-auto max-w-[960px] px-4 py-10">
      <h1 className="m-0 text-[28px] font-bold tracking-[-0.02em] text-heading">All screens</h1>
      <p className="mt-2 mb-8 text-sm text-muted">
        {prototypeScreens.length + 1} screens ported from the prototype.{" "}
        <Link href="/" className="font-semibold text-accent">
          Landing page
        </Link>
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        {[...groups].map(([group, screens]) => (
          <section key={group} className="rounded-xl border border-border bg-surface p-4">
            <h2 className="m-0 mb-2 text-xs font-semibold tracking-[0.04em] text-muted uppercase">
              {group}
            </h2>
            <ul className="m-0 list-none p-0">
              {screens.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={hrefFor(s.route, s.slug)}
                    className="flex justify-between gap-3 rounded-md px-2 py-1.5 text-[13px] text-ink hover:bg-accent-soft"
                  >
                    <span>{s.title}</span>
                    <span className="text-muted">{hrefFor(s.route, s.slug)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
