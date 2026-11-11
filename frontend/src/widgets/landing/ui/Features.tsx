import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  BellIcon,
  CalendarIcon,
  ClockIcon,
  Container,
  Flag,
  PlaneIcon,
  ShieldCheckIcon,
  UsersIcon,
  WifiOffIcon,
  type FlagCode,
  type PillTone,
  Pill,
} from "@/shared/ui";
import { SectionHeading } from "./SectionHeading";
import styles from "./landing.module.css";

const delay = (d: number) => ({ "--d": `${d}s` }) as CSSProperties;

const visaExamples: { code: FlagCode; country: string; label: string; tone: PillTone }[] = [
  { code: "GE", country: "Georgia", label: "Visa-free · 1 year", tone: "success" },
  { code: "ID", country: "Indonesia", label: "On arrival · 30 days", tone: "info" },
  { code: "IN", country: "India", label: "e-Visa", tone: "violet" },
  { code: "FR", country: "France", label: "Visa required", tone: "danger" },
];

const days = [
  { weekday: "Thu", date: "12 Mar" },
  { weekday: "Fri", date: "13 Mar" },
  { weekday: "Sat", date: "14 Mar" },
  { weekday: "Sun", date: "15 Mar" },
];

function CardText({
  icon,
  title,
  children,
  dark,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2.5 p-7">
      {icon}
      <h3
        className={cn(
          "m-0 text-[22px] font-semibold tracking-[-0.01em]",
          dark ? "text-on-night" : "text-ink",
        )}
      >
        {title}
      </h3>
      <p className={cn("m-0 text-sm leading-relaxed", dark ? "text-on-night-muted" : "text-text")}>
        {children}
      </p>
    </div>
  );
}

function VisaCard() {
  return (
    <article data-reveal className={cn(styles.card, styles.wide)} style={delay(0)}>
      <span aria-hidden="true" className={styles.dots} />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowBlue)}
        style={{ right: -80, top: -120 }}
      />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowGreen)}
        style={{ left: -120, bottom: -160 }}
      />
      <div className="flex flex-col gap-2.5 px-7 pt-7">
        <div className="flex items-start justify-between gap-3">
          <span className={cn(styles.iconTile, "bg-free-bg text-free")}>
            <ShieldCheckIcon size={20} />
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full border border-border-public px-2.5 py-[5px] text-xs font-semibold text-free",
              styles.glass,
            )}
          >
            <span className={styles.ping} aria-hidden="true" />
            Checking for your passport
          </span>
        </div>
        <h3 className="m-0 text-2xl font-semibold tracking-[-0.01em] text-ink">
          Visa rules for your passport
        </h3>
        <p className="m-0 max-w-[460px] text-sm leading-relaxed text-text">
          Pick a destination and see if you go visa-free, get a visa on arrival, apply for an e-Visa
          or need an embassy visa, with the dates that matter.
        </p>
      </div>
      <div className="relative mx-7 mt-6 mb-7 overflow-hidden rounded-xl">
        <span aria-hidden="true" className={styles.scan} />
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2 p-0">
          {visaExamples.map((row, i) => (
            <li
              key={row.code}
              className={cn(
                "relative z-[1] flex items-center gap-3 rounded-xl border border-divider px-3.5 py-[11px]",
                styles.rowGlass,
              )}
            >
              <Flag code={row.code} width={26} />
              <span className="grow text-sm font-semibold text-ink">{row.country}</span>
              <span className={styles.pillPop} style={{ animationDelay: `${i * 1.2}s` }}>
                <Pill tone={row.tone}>{row.label}</Pill>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function DeadlinesCard() {
  return (
    <article data-reveal className={cn(styles.card, styles.dark)} style={delay(0.09)}>
      <span aria-hidden="true" className={styles.beam} />
      <span aria-hidden="true" className={styles.lines} />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowAmber)}
        style={{ right: -120, top: -100 }}
      />
      <CardText
        dark
        title="Deadlines you won't miss"
        icon={
          <span className={cn(styles.iconTile, styles.ring, styles.nightIcon, "text-night-amber")}>
            <BellIcon size={20} />
          </span>
        }
      >
        Reminders for visa applications, passport expiry and check-in.
      </CardText>
      <div className="mt-auto flex flex-col gap-2 px-7 pb-7">
        <div
          className={cn("flex flex-col gap-2.5 rounded-xl px-3.5 py-3 text-xs", styles.nightRow)}
        >
          <div className="flex items-center gap-2.5">
            <ClockIcon size={15} className="text-night-amber" />
            <span className="grow">
              <span className="font-bold">Japan visa</span> · apply by 10 Feb
            </span>
            <span className="text-xs font-semibold text-night-amber">12 days</span>
          </div>
          <div className={cn("h-[3px] overflow-hidden rounded-full", styles.countdownTrack)}>
            <div className={styles.countdown} />
          </div>
        </div>
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-xs",
            styles.nightRow,
          )}
        >
          <PlaneIcon size={15} className="text-night-blue" />
          <span>
            <span className="font-bold">MH 88</span> · check-in opens tomorrow
          </span>
        </div>
      </div>
    </article>
  );
}

function ItineraryCard() {
  return (
    <article data-reveal className={styles.card} style={delay(0.18)}>
      <span aria-hidden="true" className={styles.lines} />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowBlueSoft)}
        style={{ left: -140, bottom: -180 }}
      />
      <CardText
        title="Day-by-day itinerary"
        icon={
          <span className={cn(styles.iconTile, "bg-accent-soft text-accent")}>
            <CalendarIcon size={20} />
          </span>
        }
      >
        Flights, stays and places on one timeline and one map.
      </CardText>
      <div className="mt-auto flex flex-col gap-3.5 px-7 pb-7" aria-hidden="true">
        <div className="relative">
          <svg viewBox="0 0 220 96" width="100%" height="96" className="block overflow-visible">
            <path
              d="M14 70 C 70 20, 140 90, 206 26"
              fill="none"
              strokeWidth="2"
              className={styles.routeBase}
            />
            <path
              className={styles.route}
              d="M14 70 C 70 20, 140 90, 206 26"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
            />
            <circle
              cx="14"
              cy="70"
              r="5"
              fill="var(--surface)"
              stroke="var(--accent)"
              strokeWidth="2.5"
            />
            <circle cx="206" cy="26" r="6" fill="var(--accent)" />
          </svg>
          <span
            className={cn(
              "absolute top-0 left-0 -mt-[11px] -ml-[11px] flex size-[22px] items-center justify-center rounded-full bg-surface text-accent",
              styles.plane,
            )}
          >
            <PlaneIcon size={12} strokeWidth={2.2} />
          </span>
        </div>
        <div className="relative flex gap-1.5">
          <span className={styles.dayHi} />
          {days.map((day) => (
            <span
              key={day.date}
              className="relative z-[1] flex-1 rounded-[10px] py-2 text-center text-xs text-text"
            >
              <span className="block opacity-80">{day.weekday}</span>
              <span className="font-bold text-ink">{day.date}</span>
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}

function Cursor({
  name,
  color,
  className,
  style,
}: {
  name: string;
  color: string;
  className: string;
  style: CSSProperties;
}) {
  return (
    <span className={cn(styles.cursor, className)} style={style}>
      <svg width="14" height="16" viewBox="0 0 14 16">
        <path
          d="M1 1l11 6.5-4.6 1.2L5 14z"
          fill={color}
          stroke="var(--surface)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="mt-2.5 rounded-sm px-[7px] py-0.5 text-xs font-semibold whitespace-nowrap text-white"
        style={{ background: color }}
      >
        {name}
      </span>
    </span>
  );
}

function CompanionsCard() {
  return (
    <article data-reveal className={styles.card} style={delay(0.27)}>
      <span aria-hidden="true" className={styles.dots} />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowViolet)}
        style={{ right: -120, top: -140 }}
      />
      <CardText
        title="Plan with companions"
        icon={
          <span className={cn(styles.iconTile, "bg-evisa-bg text-evisa")}>
            <UsersIcon size={20} />
          </span>
        }
      >
        Invite friends to edit or view. Each person gets visa checks for their own passport.
      </CardText>
      <div className="relative mt-auto min-h-[120px] px-7 pb-7" aria-hidden="true">
        <div
          className={cn(
            "flex flex-col gap-2 rounded-xl border border-divider px-3.5 py-3",
            styles.cardGlass,
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink">Day 2 · Fri, 13 Mar</span>
            <div className="flex">
              {[
                { letter: "V", bg: "var(--avatar-blue)" },
                { letter: "A", bg: "var(--avatar-amber)" },
                { letter: "D", bg: "var(--avatar-green)" },
              ].map((a, i) => (
                <span
                  key={a.letter}
                  className="flex size-6 items-center justify-center rounded-full border border-border-strong text-xs font-semibold text-ink"
                  style={{ background: a.bg, marginLeft: i === 0 ? 0 : -6 }}
                >
                  {a.letter}
                </span>
              ))}
            </div>
          </div>
          <span className="text-xs text-text">
            teamLab Planets, 10:00
            <span className={styles.caret} />
          </span>
        </div>
        <Cursor
          name="Ann"
          color="var(--cursor-rose)"
          className={styles.cursorA}
          style={{ left: 40, top: 52 }}
        />
        <Cursor
          name="Dima"
          color="var(--cursor-green)"
          className={styles.cursorB}
          style={{ right: 40, top: 4 }}
        />
      </div>
    </article>
  );
}

function OfflineCard() {
  return (
    <article data-reveal className={styles.card} style={delay(0.36)}>
      <span aria-hidden="true" className={styles.dots} />
      <span
        aria-hidden="true"
        className={cn(styles.glow, styles.glowPeach)}
        style={{ left: -80, top: -140 }}
      />
      <CardText
        title="Works offline"
        icon={
          <span className={cn(styles.iconTile, "bg-required-bg text-required")}>
            <WifiOffIcon size={20} />
          </span>
        }
      >
        Tickets, bookings and your passport copy stay on your phone, even with no signal.
      </CardText>
      <div className="mt-auto px-7 pb-7" aria-hidden="true">
        <div
          className={cn(
            "flex flex-col gap-2.5 rounded-xl border px-3.5 py-3",
            styles.cardGlass,
            styles.syncBorder,
          )}
        >
          <div className="flex items-center gap-2.5 text-xs text-ink">
            <span className="inline-flex h-3 items-end gap-0.5">
              <span className={cn("h-1 w-[3px] rounded-[1px]", styles.signal)} />
              <span className={cn("h-2 w-[3px] rounded-[1px]", styles.signal)} />
              <span className={cn("h-3 w-[3px] rounded-[1px]", styles.signal)} />
            </span>
            <span className="grow">
              <span className="font-bold">Saving Japan Trip</span> for offline
            </span>
            <span className="text-xs font-semibold text-free">11 files</span>
          </div>
          <div className={cn("h-1.5 overflow-hidden rounded-full", styles.syncTrack)}>
            <div className={styles.sync} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 pb-28">
      <Container className="flex flex-col gap-10">
        <div data-reveal className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-[620px]">
            <SectionHeading
              id="features-title"
              eyebrow="Everything in one place"
              title="No more notes, screenshots and five different apps"
            />
          </div>
          <p className="m-0 max-w-[380px] text-[15px] leading-relaxed text-text">
            Wayfar keeps every part of the trip together, from the first visa check to the last
            boarding pass.
          </p>
        </div>
        <div
          className={cn(
            "grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-4 max-[360px]:grid-cols-1",
            styles.featuresGrid,
          )}
        >
          <VisaCard />
          <DeadlinesCard />
          <ItineraryCard />
          <CompanionsCard />
          <OfflineCard />
        </div>
      </Container>
    </section>
  );
}
