import { DropSpotlightCard } from "@/components/bento/DropSpotlightCard";
import { SpeedControlCard } from "@/components/bento/SpeedControlCard";
import { StateToggleCard } from "@/components/bento/StateToggleCard";
import { Reveal, SectionHeading } from "@/components/ui/primitives";

export function FeatureBento() {
  return (
    <section id="features" aria-labelledby="features-title" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <SectionHeading
        id="features-title"
        eyebrow="Try it"
        title="Don't read about it. Play with it."
        description="Every card below is interactive. Tap, drag and drop to get a feel for DexBridge before you install it."
      />
      <div className="mt-14 grid gap-4 lg:grid-cols-3">
        <Reveal className="lg:col-span-2">
          <StateToggleCard />
        </Reveal>
        <Reveal delay={0.08} className="lg:row-span-2">
          <DropSpotlightCard />
        </Reveal>
        <Reveal delay={0.12} className="lg:col-span-2">
          <SpeedControlCard />
        </Reveal>
      </div>
    </section>
  );
}
