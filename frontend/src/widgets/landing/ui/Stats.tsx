import type { CSSProperties } from "react";
import { visaDataset } from "@/features/visa";
import { cn } from "@/shared/lib/cn";
import { Container } from "@/shared/ui";

const stats = [
  { value: String(visaDataset.passportCount), label: "passports covered by the visa check" },
  { value: "4", label: "visa outcomes explained in plain words" },
  { value: "1", label: "place for trips, bookings and documents" },
  { value: "0", label: "internet needed once a trip is saved" },
];

export function Stats() {
  return (
    <section className="pb-24" aria-label="Wayfar in numbers">
      <Container>
        <dl className="m-0 flex flex-wrap gap-y-4 border-t border-border-public pt-8">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              data-reveal
              style={{ "--d": `${i * 0.08}s` } as CSSProperties}
              className={cn(
                "flex flex-[1_1_200px] flex-col-reverse gap-1.5 px-6 py-2",
                i > 0 && "border-l border-border-public",
              )}
            >
              <dt className="text-[13px] leading-normal text-muted">{stat.label}</dt>
              <dd className="m-0 text-4xl font-bold tracking-[-0.02em] text-heading-2">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
