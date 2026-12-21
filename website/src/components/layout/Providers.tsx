"use client";

import { MotionConfig } from "framer-motion";
import { ReactLenis } from "lenis/react";
import { useEffect, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { useOrbStore } from "@/lib/store";
import { MagneticCursor } from "./MagneticCursor";

/** Publishes page scroll progress (0 → 1) for the 3D scenes. Works with and without Lenis. */
function ScrollProgress() {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      useOrbStore.getState().setScroll(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      {reducedMotion === false && (
        <ReactLenis root options={{ lerp: 0.1, smoothWheel: true, anchors: { offset: -80 } }} />
      )}
      <ScrollProgress />
      <MagneticCursor />
      {children}
    </MotionConfig>
  );
}
