import { Faq, Features, FinalCta, Hero, HowItWorks, Stats } from "@/widgets/landing";

/** Landing page (#welcome) — design/boards/Landing.dc.html. */
export default function LandingPage() {
  return (
    <>
      <Hero />
      <Stats />
      <Features />
      <HowItWorks />
      <Faq />
      <FinalCta />
    </>
  );
}
