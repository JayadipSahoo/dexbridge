"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, Download, Laptop, Smartphone } from "lucide-react";
import dynamic from "next/dynamic";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { useOrbStore } from "@/lib/store";

const HeroScene = dynamic(() => import("@/components/three/HeroScene"), { ssr: false });

const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const reducedMotion = usePrefersReducedMotion();
  const fps = useOrbStore((s) => s.fps);

  return (
    <section aria-labelledby="hero-title" className="relative -mt-16 flex min-h-[100svh] items-center overflow-hidden pt-16">
      {/* Masked rather than faded to a solid colour so the hero blends into the page vignette without a seam. */}
      <div aria-hidden className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_65%,transparent)]">
        {/* Static gradient: the reduced-motion fallback and the backdrop while WebGL hydrates. */}
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgba(124,58,237,0.28),transparent_70%),radial-gradient(40%_35%_at_62%_58%,rgba(34,211,238,0.14),transparent_70%)]" />
        {reducedMotion === false && <HeroScene />}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_42%_at_50%_50%,rgba(11,11,15,0.78),transparent_80%)] sm:bg-[radial-gradient(48%_38%_at_50%_50%,rgba(11,11,15,0.72),transparent_85%)]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-5 text-center sm:px-8">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          className="glass inline-flex items-center gap-2 rounded-full !bg-black/55 px-3.5 py-1.5 font-mono text-[11px] tracking-[0.12em] text-slate-300"
        >
          <span className="relative flex h-2 w-2">
            {!reducedMotion && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan opacity-60" />}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan" />
          </span>
          {reducedMotion ? "STATIC MODE • REDUCED MOTION" : (
            <>
              INTERACTIVE WEBGL • <span className="tabular-nums text-ink">{fps}</span> FPS
            </>
          )}
        </motion.p>

        <motion.h1
          id="hero-title"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.08, ease }}
          className="heading-gradient mt-7 text-[2.6rem] font-extrabold leading-[1.02] tracking-tightest sm:text-6xl md:text-7xl lg:text-[5.4rem]"
        >
          The missing Apple ecosystem
          <br className="hidden sm:block" /> for your Galaxy.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.18, ease }}
          className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 [text-shadow:0_2px_18px_rgba(0,0,0,0.9)] sm:text-lg"
        >
          Samsung DeX in a Mac window, iPhone-style mirroring, drag-and-drop files and clipboard sync.
          <br className="hidden md:block" /> It connects on its own over Wi-Fi. No cloud, no account, no tracking.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.28, ease }}
          className="mt-10 flex flex-col items-center gap-3 sm:flex-row"
        >
          <MagneticButton href="/download" variant="primary" className="!px-7 !py-3.5 text-[15px]">
            <Download className="h-4 w-4" /> Download free
          </MagneticButton>
          <MagneticButton href="/setup" variant="glass" className="!px-7 !py-3.5 text-[15px]">
            How to set up <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        </motion.div>

        <motion.ul
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
        >
          <li className="flex items-center gap-2">
            <Laptop className="h-3.5 w-3.5 text-violet-light" /> macOS 13+ · Apple Silicon
          </li>
          <li className="flex items-center gap-2">
            <Smartphone className="h-3.5 w-3.5 text-cyan" /> Android 10+ · One UI 8
          </li>
        </motion.ul>
      </div>

      <a
        href="#summary"
        className="absolute bottom-8 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-muted transition hover:text-ink sm:flex"
      >
        SCROLL <ArrowDown className="h-3 w-3" />
      </a>
    </section>
  );
}
