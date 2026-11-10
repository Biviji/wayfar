import Link from "next/link";
import { routes } from "@/shared/config/routes";
import { ArrowRightIcon, Container } from "@/shared/ui";
import { FaqList, type FaqItem } from "./FaqList";
import { SectionHeading } from "./SectionHeading";

const faqs: FaqItem[] = [
  {
    question: "Is the visa information accurate?",
    answer:
      "We use an open dataset of visa rules, dated on every result, and link to official sources. Rules change, so always confirm with the embassy before you book.",
  },
  {
    question: "Is Wayfar free?",
    answer:
      "Yes. Planning trips and checking visas is free, and you don't need a credit card to sign up.",
  },
  {
    question: "Who can see my passport details?",
    answer:
      "Only you. Your passport is used to check entry rules for your trips. Companions you invite see their own visa results, not your passport details.",
  },
  {
    question: "Can I use it with a group?",
    answer:
      "Yes. Invite companions to a trip as editors or viewers. Each person gets visa checks for their own passport.",
  },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="pb-28">
      <Container className="flex flex-wrap gap-10">
        <div data-reveal className="flex flex-[1_1_300px] flex-col gap-3.5">
          <SectionHeading
            id="faq-title"
            eyebrow="Questions"
            title="Good to know before you start"
          />
          <Link
            href={routes.help}
            className="mt-2 inline-flex items-center gap-2 self-start text-sm font-semibold text-ink"
          >
            Visit the help centre <ArrowRightIcon size={14} />
          </Link>
        </div>
        <FaqList items={faqs} />
      </Container>
    </section>
  );
}
