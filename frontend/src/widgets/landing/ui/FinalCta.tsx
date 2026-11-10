import Image from "next/image";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { ArrowRightIcon, ButtonLink } from "@/shared/ui";
import ctaImage from "../assets/cta-fuji-lake.jpg";
import styles from "./landing.module.css";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="px-[max(16px,2vw)] pb-12">
      <div
        data-reveal="scale"
        className={cn(
          "relative isolate mx-auto max-w-[1240px] overflow-hidden rounded-4xl px-6 py-28 text-center",
          styles.ctaPanel,
        )}
      >
        <Image
          src={ctaImage}
          alt=""
          fill
          sizes="(max-width: 1240px) 100vw, 1240px"
          placeholder="blur"
          className="-z-20 object-cover object-[center_55%]"
        />
        <div aria-hidden="true" className={cn("absolute inset-0 -z-10", styles.ctaVeil)} />
        <div className="relative flex flex-col items-center gap-[22px]">
          <h2
            id="cta-title"
            className="m-0 max-w-[720px] text-[clamp(34px,4.6vw,60px)] leading-[1.12] font-bold tracking-[-0.02em] text-heading-2"
          >
            Your next trip, without the paperwork panic
          </h2>
          <p className="m-0 max-w-[480px] text-[17px] leading-relaxed text-text">
            Create a free account in under a minute.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <ButtonLink href={routes.register} pill size="lg">
              Get started free <ArrowRightIcon size={15} />
            </ButtonLink>
            <ButtonLink
              href={routes.visaCheck}
              pill
              size="lg"
              variant="secondary"
              className="px-[22px]"
            >
              Try the visa check
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
