import Link from "next/link";
import { LoginOrLogout, StartLink } from "@/features/auth";
import { routes } from "@/shared/config/routes";
import { Container, Logo } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { StickyHeader } from "./StickyHeader";
import styles from "./public-header.module.css";

const navLinks = [
  { href: routes.visaCheck, label: "Visa check", strong: true },
  { href: `${routes.home}#features`, label: "Features" },
  { href: routes.about, label: "About" },
  { href: routes.help, label: "Help" },
];

const sessionLink = cn("rounded-md px-3.5 py-2.5 text-[13px] font-semibold text-ink", styles.login);

/** Top bar of the public site (landing, help, legal pages). */
export function PublicHeader() {
  return (
    <StickyHeader>
      <Container className={cn("min-h-[76px] items-center gap-6", styles.bar)}>
        <Link href={routes.home} aria-label="Wayfar home" className="justify-self-start rounded-md">
          <Logo size={32} />
        </Link>
        <nav aria-label="Main" className={cn("flex justify-center", styles.nav)}>
          <ul
            className={cn(
              "m-0 flex list-none gap-1 rounded-full border border-border-public p-1 text-[13px] font-medium",
              styles.navGroup,
            )}
          >
            {navLinks.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className={cn(
                    "block rounded-full px-3.5 py-2 hover:text-ink",
                    link.strong ? "text-ink" : "text-text",
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 justify-self-end">
          <LoginOrLogout className={cn("cursor-pointer", sessionLink)}>
            <Link href={routes.login} className={sessionLink}>
              Log in
            </Link>
          </LoginOrLogout>
          <StartLink size="sm">Get started</StartLink>
        </div>
      </Container>
    </StickyHeader>
  );
}
