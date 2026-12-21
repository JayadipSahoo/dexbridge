"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Color, MathUtils, Vector2 } from "three";
import { useClampedDpr, useInViewport } from "@/lib/hooks";
import { flowFragmentShader, flowVertexShader } from "./shaders";

function FlowPlane({ progress, pointer }: { progress: MotionValue<number>; pointer: RefObject<{ x: number; y: number }> }) {
  const { size } = useThree();
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uResolution: { value: new Vector2(1, 1) },
      uPointer: { value: new Vector2(0.5, 0.5) },
      uViolet: { value: new Color("#7C3AED") },
      uCyan: { value: new Color("#22D3EE") },
    }),
    [],
  );

  useEffect(() => {
    uniforms.uResolution.value.set(size.width, size.height);
  }, [size, uniforms]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30);
    uniforms.uTime.value += dt;
    uniforms.uProgress.value = MathUtils.damp(uniforms.uProgress.value, progress.get(), 4, dt);
    const target = pointer.current ?? { x: 0.5, y: 0.5 };
    uniforms.uPointer.value.x = MathUtils.damp(uniforms.uPointer.value.x, target.x, 5, dt);
    uniforms.uPointer.value.y = MathUtils.damp(uniforms.uPointer.value.y, target.y, 5, dt);
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={flowVertexShader}
        fragmentShader={flowFragmentShader}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

/** Scroll-reactive GLSL flow field used in the deep-dive section. */
export default function FlowShaderScene({ progress }: { progress: MotionValue<number> }) {
  const container = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0.5, y: 0.5 });
  const active = useInViewport(container);
  const dpr = useClampedDpr();

  return (
    <div
      ref={container}
      aria-hidden
      className="absolute inset-0"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointer.current = { x: (e.clientX - rect.left) / rect.width, y: 1 - (e.clientY - rect.top) / rect.height };
      }}
      onPointerLeave={() => (pointer.current = { x: 0.5, y: 0.5 })}
    >
      <Canvas dpr={Math.min(dpr, 1.5)} frameloop={active ? "always" : "never"} gl={{ antialias: false, alpha: false }}>
        <FlowPlane progress={progress} pointer={pointer} />
      </Canvas>
    </div>
  );
}
