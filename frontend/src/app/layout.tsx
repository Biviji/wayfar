import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { OfflineBanner } from "@/shared/ui/states";
import { PrototypeChrome, PrototypeRuntime } from "@/widgets/prototype";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Wayfar – Travel planning that starts with your passport",
    template: "%s · Wayfar",
  },
  description:
    "See which visas and documents you need for any country, then keep the itinerary, bookings and travel companions in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body>
        <Providers>
          {children}
          <OfflineBanner />
          <PrototypeChrome />
          <Suspense fallback={null}>
            <PrototypeRuntime />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
