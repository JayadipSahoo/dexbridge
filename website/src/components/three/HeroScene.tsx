"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState } from "react";
import { useClampedDpr, useInViewport } from "@/lib/hooks";
import { Orb } from "./Orb";

/** Full-bleed hero canvas. Stops rendering entirely while the hero is off-screen or the tab is hidden. */
export default function HeroScene() {
  const container = useRef<HTMLDivElement>(null);
  const active = useInViewport(container, "0px");
  const maxDpr = useClampedDpr();
  const [dpr, setDpr] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => setDpr(maxDpr), [maxDpr]);

  return (
    <div
      ref={container}
      aria-hidden
      className="absolute inset-0 transition-opacity duration-1000 ease-out"
      style={{ opacity: ready ? 1 : 0 }}
    >
      <Canvas
        dpr={dpr}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 0, 6], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => setReady(true)}
      >
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
          onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.5))}
        />
        <Suspense fallback={null}>
          <Orb scrollDepth reportFps tilt={1} scale={0.8} />
        </Suspense>
      </Canvas>
    </div>
  );
}
