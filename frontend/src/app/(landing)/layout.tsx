import { PublicFooter } from "@/widgets/public-footer";
import { PublicHeader } from "@/widgets/public-header";
import { RevealOnScroll } from "@/shared/ui";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen overflow-x-clip bg-bg-public text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <PublicHeader />
      <main id="main">{children}</main>
      <PublicFooter />
      <RevealOnScroll />
    </div>
  );
}
