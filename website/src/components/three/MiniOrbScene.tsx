"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { useClampedDpr, useInViewport } from "@/lib/hooks";
import { Orb } from "./Orb";

/** Live preview of the hero orb inside the speed-control bento card. */
export default function MiniOrbScene() {
  const container = useRef<HTMLDivElement>(null);
  const active = useInViewport(container);
  const dpr = useClampedDpr();

  return (
    <div ref={container} aria-hidden className="absolute inset-0">
      <Canvas
        dpr={dpr}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 0, 5.2], fov: 38 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <Orb scale={1.35} tilt={0.6} />
        </Suspense>
      </Canvas>
    </div>
  );
}
