import Link from "next/link";
import { formatDatasetDate, visaDataset } from "@/features/visa";
import { routes } from "@/shared/config/routes";
import { Container, Logo } from "@/shared/ui";

const columns = [
  {
    title: "Product",
    links: [
      { href: routes.visaCheck, label: "Visa check" },
      { href: routes.trips, label: "Trips" },
      { href: routes.trips, label: "Offline mode" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: routes.about, label: "About" },
      { href: routes.help, label: "Help centre" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: routes.privacy, label: "Privacy" },
      { href: routes.terms, label: "Terms" },
      { href: routes.cookies, label: "Cookies" },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="pt-12 pb-8">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-wrap gap-8">
          <div className="flex flex-[2_1_260px] flex-col gap-3">
            <Logo size={30} textClassName="text-lg" />
            <p className="m-0 max-w-[280px] text-[13px] leading-relaxed text-muted">
              Visas, itineraries, companions and documents in one place.
            </p>
          </div>
          {columns.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="flex flex-[1_1_140px] flex-col gap-2.5"
            >
              <span className="text-xs font-semibold text-ink">{column.title}</span>
              {column.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-[13px] text-muted hover:text-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="flex flex-wrap justify-between gap-3 border-t border-border-public pt-5 text-xs text-muted">
          <span className="font-semibold text-ink">© 2026 Wayfar</span>
          <span>
            Visa data as of {formatDatasetDate(visaDataset.generated)} · always confirm with
            official sources
          </span>
        </div>
      </Container>
    </footer>
  );
}
