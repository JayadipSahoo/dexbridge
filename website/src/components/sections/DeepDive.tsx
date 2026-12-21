"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { deepDiveStages } from "@/content/content";
import { usePrefersReducedMotion } from "@/lib/hooks";

const FlowShaderScene = dynamic(() => import("@/components/three/FlowShaderScene"), { ssr: false });

export function DeepDive() {
  const section = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const [stage, setStage] = useState(0);
  const barScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setStage(Math.min(deepDiveStages.length - 1, Math.floor(p * deepDiveStages.length)));
  });

  const current = deepDiveStages[stage];

  return (
    <section
      id="how-it-works"
      ref={section}
      aria-labelledby="deep-dive-title"
      className="relative z-10 h-[320vh] scroll-mt-16"
    >
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-6 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <p className="mono-label text-violet-light">How it works</p>
            <h2 id="deep-dive-title" className="heading-gradient mt-3 text-3xl font-bold tracking-tightest sm:text-5xl">
              Built for feel, not gimmicks.
            </h2>
            <p className="mt-4 hidden max-w-lg text-muted sm:block sm:text-lg">
              No cloud in the middle and no lag on top. DexBridge connects your phone and Mac directly over your own
              Wi-Fi, so everything feels instant and stays private.
            </p>

            <ol className="mt-6 space-y-1 sm:mt-8">
              {deepDiveStages.map((s, i) => (
                <li key={s.id}>
                  <div
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-300 ${
                      i === stage ? "bg-white/[0.04] text-ink" : "text-muted"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${
                        i === stage ? "bg-cyan shadow-[0_0_10px_#22D3EE]" : i < stage ? "bg-violet-light" : "bg-white/20"
                      }`}
                    />
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em]">{s.label}</span>
                    <span className="hidden text-sm sm:inline">{s.title}</span>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-5 h-px w-full max-w-sm overflow-hidden bg-white/10" aria-hidden>
              <motion.div style={{ scaleX: barScale }} className="h-full origin-left bg-gradient-to-r from-violet to-cyan" />
            </div>
          </div>

          <div className="card relative h-[42svh] overflow-hidden sm:h-[52svh] lg:h-[64svh]">
            {reducedMotion === false ? (
              <FlowShaderScene progress={scrollYProgress} />
            ) : (
              <div
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(60%_60%_at_40%_40%,rgba(124,58,237,0.35),transparent_70%),radial-gradient(50%_50%_at_70%_70%,rgba(34,211,238,0.2),transparent_70%)]"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <p className="mono-label text-cyan">{current.label}</p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tightest sm:text-3xl">{current.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">{current.body}</p>
                  <p className="mt-4 inline-block max-w-full truncate rounded-lg border border-hairline bg-black/60 px-3 py-2 font-mono text-[11px] text-ink/90">
                    {current.readout}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            <span className="mono-label absolute right-4 top-4 tabular-nums">
              stage {String(stage + 1).padStart(2, "0")}/{String(deepDiveStages.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
