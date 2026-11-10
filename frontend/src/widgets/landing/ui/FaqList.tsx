"use client";

import { useId, useState, type CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";
import { PlusIcon } from "@/shared/ui";

export interface FaqItem {
  question: string;
  answer: string;
}

/** Accordion: one answer open at a time, the first open by default (as in the design). */
export function FaqList({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="min-w-0 flex-[2_1_480px] border-t border-border-public">
      {items.map((item, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-panel-${i}`;
        const buttonId = `${baseId}-button-${i}`;
        return (
          <div
            key={item.question}
            data-reveal
            style={{ "--d": `${i * 0.07}s` } as CSSProperties}
            className="border-b border-border-public"
          >
            <h3 className="m-0">
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent py-[22px] text-left text-[17px] font-semibold text-ink"
              >
                {item.question}
                {/* "+" rotated 45° is the "×" from the design, so the icon turns as it opens. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 motion-reduce:transition-none",
                    isOpen
                      ? "border-accent bg-accent text-white"
                      : "border-border-strong bg-transparent text-ink",
                  )}
                >
                  <PlusIcon
                    size={14}
                    className={cn(
                      "transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
                      isOpen && "rotate-45",
                    )}
                  />
                </span>
              </button>
            </h3>
            {/* Height animates via grid rows 0fr → 1fr; inert keeps the closed answer out of tab order. */}
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!isOpen}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-[400ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p className="m-0 max-w-[620px] pb-[22px] text-[15px] leading-relaxed text-text">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
