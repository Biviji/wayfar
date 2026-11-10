"use client";

import { useId, useState, type CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";
import { CloseIcon, PlusIcon } from "@/shared/ui";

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
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors",
                    isOpen ? "bg-accent text-white" : "border border-border-strong text-ink",
                  )}
                >
                  {isOpen ? <CloseIcon size={14} /> : <PlusIcon size={14} />}
                </span>
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!isOpen}>
              <p className="m-0 max-w-[620px] pb-[22px] text-[15px] leading-relaxed text-text">
                {item.answer}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
