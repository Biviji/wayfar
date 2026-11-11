import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  BedIcon,
  CheckIcon,
  ClockIcon,
  Flag,
  HeartIcon,
  LogoMark,
  MapIcon,
  Pill,
  PinIcon,
  PlaneIcon,
  ShieldCheckIcon,
  type FlagCode,
  type PillTone,
} from "@/shared/ui";
import styles from "./landing.module.css";

const seq = (i: number) => ({ "--i": i }) as CSSProperties;

const sideNav = [
  { label: "Trip Plan", icon: <PlaneIcon size={13} /> },
  { label: "My Trips", icon: <MapIcon size={13} /> },
  { label: "Visa check", icon: <ShieldCheckIcon size={13} />, active: true },
  { label: "Saved", icon: <HeartIcon size={13} /> },
];

const dayItems: { time: string; title: string; icon: ReactNode; tone: string }[] = [
  {
    time: "08:30",
    title: "Land at Istanbul (IST)",
    icon: <PlaneIcon size={12} strokeWidth={2.2} />,
    tone: "bg-accent-soft text-accent",
  },
  {
    time: "11:00",
    title: "Check in · Galata",
    icon: <BedIcon size={12} strokeWidth={2.2} />,
    tone: "bg-evisa-bg text-evisa",
  },
  {
    time: "15:00",
    title: "Hagia Sophia",
    icon: <PinIcon size={12} strokeWidth={2.2} />,
    tone: "bg-free-bg text-free",
  },
];

const passportResults: { code: FlagCode; country: string; label: string; tone: PillTone }[] = [
  { code: "GE", country: "Georgia", label: "Visa-free", tone: "success" },
  { code: "ID", country: "Indonesia", label: "On arrival", tone: "info" },
  { code: "IN", country: "India", label: "e-Visa", tone: "violet" },
];

/**
 * Illustration of the app in the hero. It is a picture of the product, not live data,
 * so it is exposed to assistive tech as one image with a description.
 */
export function HeroMockup() {
  return (
    // the vignette wrapper reaches past the floating cards, so they fade out with the window
    <div className={styles.vignette}>
      <div
        role="img"
        aria-label="Wayfar app preview: a visa-free result for Turkey, a trip map and a day plan"
        className={cn("relative mx-auto w-full max-w-[1040px]", styles.mockEnter)}
      >
        <div className={cn("rounded-3xl p-2.5", styles.frame)}>
          <div
            className={cn(
              "overflow-hidden rounded-xl border border-border bg-surface",
              styles.noise,
            )}
          >
            {/* window bar */}
            <div
              className={cn(
                "flex h-[34px] items-center gap-1.5 border-b border-border-public px-3",
                styles.windowBar,
              )}
            >
              <span className={cn("size-[9px] rounded-full", styles.dotRed)} />
              <span className={cn("size-[9px] rounded-full", styles.dotAmber)} />
              <span className={cn("size-[9px] rounded-full", styles.dotGreen)} />
              <span className="mx-auto rounded-sm bg-divider px-3.5 py-[3px] text-xs text-muted">
                wayfar.app/visa/turkey
              </span>
            </div>

            <div className="flex min-h-[360px]">
              {/* sidebar */}
              <div
                className={cn(
                  "flex w-[150px] shrink-0 flex-col gap-[3px] border-r border-divider px-2.5 py-3.5",
                  styles.mockSide,
                )}
              >
                <span className="inline-flex items-center gap-[7px] px-[9px] pb-2.5 text-[13px] font-bold">
                  <LogoMark size={18} />
                  Wayfar
                </span>
                {sideNav.map((item, i) => (
                  <div
                    key={item.label}
                    className={cn(
                      "flex items-center gap-2 rounded-[7px] px-[9px] py-[7px] text-xs",
                      item.active ? "bg-accent-soft font-semibold text-accent" : "text-text",
                      styles.seq,
                    )}
                    style={seq(i)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              {/* main */}
              <div className="flex min-w-0 flex-auto flex-wrap content-start gap-3.5 bg-surface-sunken p-[18px]">
                <div className="flex basis-full items-center gap-2.5">
                  <Flag code="TR" width={30} />
                  <div className="flex flex-col gap-0.5 text-left">
                    <span className="text-[17px] font-bold text-ink">Turkey</span>
                    <span className="text-xs text-muted">Russian passport · 15-day trip</span>
                  </div>
                </div>

                <div
                  className={cn(
                    "flex min-w-0 flex-[1_1_260px] flex-col gap-2 rounded-xl p-3.5 text-left",
                    styles.noise,
                    styles.tileGreen,
                    styles.pop,
                  )}
                >
                  <span className="text-xs font-bold tracking-[0.08em] text-free">VISA-FREE</span>
                  <span className="text-base font-bold tracking-[-0.01em] text-ink">
                    Up to 60 days, no visa needed
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <span className={cn("rounded-sm px-2 py-1 text-xs", styles.chip)}>
                      60 days in any 180
                    </span>
                    <span className={cn("rounded-sm px-2 py-1 text-xs", styles.chip)}>No fee</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md bg-surface px-2.5 py-2 text-xs">
                    <CheckIcon size={12} strokeWidth={2.2} className="text-free" />
                    <span>
                      <span className="font-semibold">Your trip fits.</span> No visa needed.
                    </span>
                  </div>
                </div>

                <div
                  className={cn(
                    "h-[168px] min-w-0 flex-[1_1_200px] overflow-hidden rounded-xl border border-border-strong",
                    styles.noise,
                    styles.mapTile,
                  )}
                >
                  <svg
                    viewBox="0 0 200 150"
                    width="100%"
                    height="100%"
                    preserveAspectRatio="xMidYMid slice"
                    className="block"
                  >
                    <rect width="200" height="150" className={styles.mapLand} />
                    <path
                      d="M0 95 C40 80 60 110 100 92 S160 70 200 84 L200 150 L0 150 Z"
                      className={styles.mapWater}
                    />
                    <path
                      d="M-5 40 L205 52 M-5 70 L205 60 M60 -5 L72 155 M130 -5 L120 155"
                      stroke="var(--surface)"
                      strokeWidth="3"
                    />
                    <path
                      className={styles.drawPath}
                      pathLength={1}
                      d="M40 112 C70 90 90 70 118 64 S150 40 168 34"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="40"
                      cy="112"
                      r="5"
                      fill="var(--surface)"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="118"
                      cy="64"
                      r="5"
                      fill="var(--surface)"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                    />
                    <circle cx="168" cy="34" r="6" fill="var(--accent)" />
                  </svg>
                </div>

                <div className="flex basis-full flex-col gap-1.5 rounded-xl border border-divider bg-surface p-3 text-left">
                  <span className="text-xs font-bold text-ink">Day 1 · Fri, 8 May</span>
                  {dayItems.map((item, i) => (
                    <div
                      key={item.time}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md border border-divider px-2.5 py-2",
                        styles.seq,
                      )}
                      style={seq(i + 5)}
                    >
                      <span className="w-[38px] text-xs text-muted">{item.time}</span>
                      <span
                        className={cn(
                          "flex size-6 items-center justify-center rounded-sm",
                          item.tone,
                        )}
                      >
                        {item.icon}
                      </span>
                      <span className="text-xs font-semibold text-ink">{item.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* floating cards */}
        <div
          className={cn(
            "flex w-[220px] flex-col gap-2.5 rounded-xl p-3.5 text-left",
            styles.float,
            styles.floatLeft,
            styles.floatIn,
          )}
          style={{ "--d": "1.9s" } as CSSProperties}
        >
          <span className="text-xs font-semibold text-muted">Russian passport</span>
          {passportResults.map((row) => (
            <div key={row.code} className="flex items-center gap-2">
              <Flag code={row.code} width={20} />
              <span className="grow text-xs font-semibold text-ink">{row.country}</span>
              <Pill tone={row.tone}>{row.label}</Pill>
            </div>
          ))}
        </div>

        <div
          className={cn(
            "flex w-[250px] flex-col gap-2.5 rounded-xl p-3.5 text-left",
            styles.float,
            styles.floatRight,
            styles.floatIn,
          )}
          style={{ "--d": "1.6s" } as CSSProperties}
        >
          <div className="flex items-center gap-2.5">
            <Flag code="JP" width={24} />
            <span className="grow text-[13px] font-bold text-ink">Japan Trip</span>
            <Pill tone="danger">Visa</Pill>
          </div>
          <div className="flex items-center gap-2 rounded-[10px] bg-required-bg px-2.5 py-2 text-xs text-required">
            <ClockIcon size={13} />
            <span>
              <span className="font-bold">Apply by 10 Feb</span> · 12 days left
            </span>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-2.5 rounded-full py-2.5 pr-4 pl-2.5 text-white",
            styles.noise,
            styles.floatPill,
            styles.floatIn,
          )}
          style={{ "--d": "2.2s" } as CSSProperties}
        >
          <div className="flex">
            {[
              { letter: "V", bg: "var(--avatar-blue)" },
              { letter: "A", bg: "var(--avatar-amber)" },
              { letter: "D", bg: "var(--avatar-green)" },
            ].map((a, i) => (
              <span
                key={a.letter}
                className="flex size-7 items-center justify-center rounded-full border border-border-strong text-xs font-semibold text-ink"
                style={{ background: a.bg, marginLeft: i === 0 ? 0 : -8 }}
              >
                {a.letter}
              </span>
            ))}
          </div>
          <span className="text-xs font-semibold">3 travellers · visas checked for each</span>
        </div>
      </div>
    </div>
  );
}
