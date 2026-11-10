import { AppShell } from "@/widgets/app-shell";

/**
 * The app pages (trips, saved, settings, profiles, visa check…) share one sidebar and top bar.
 * Moving between them swaps only the content instead of rebuilding the whole frame.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
