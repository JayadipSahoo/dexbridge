"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, MathUtils, type Mesh, type ShaderMaterial } from "three";
import { useOrbStore } from "@/lib/store";
import { orbFragmentShader, orbVertexShader } from "./shaders";

type OrbProps = {
  /** Overall size relative to the viewport. */
  scale?: number;
  /** How strongly the cursor tilts the orb. */
  tilt?: number;
  /** Whether scroll progress pushes the camera back (hero only). */
  scrollDepth?: boolean;
  /** Report the measured frame rate to the store (one canvas only). */
  reportFps?: boolean;
};

const { damp } = MathUtils;

export function Orb({ scale = 1, tilt = 1, scrollDepth = false, reportFps = false }: OrbProps) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const pointer = useRef({ x: 0, y: 0, prevX: 0, prevY: 0, velocity: 0 });
  const fpsSample = useRef({ frames: 0, elapsed: 0 });
  const { camera, viewport } = useThree();

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFrequency: { value: useOrbStore.getState().wavelength },
      uAmplitude: { value: 0.11 },
      uVelocity: { value: 0 },
      uGlow: { value: 1 },
      uViolet: { value: new Color("#7C3AED") },
      uCyan: { value: new Color("#22D3EE") },
    }),
    [],
  );

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30);
    const { speed, wavelength, scroll, setFps } = useOrbStore.getState();
    const p = pointer.current;

    // Cursor velocity in normalized units per second, damped so fast flicks never look erratic.
    const instant = Math.min(Math.hypot(p.x - p.prevX, p.y - p.prevY) / Math.max(dt, 1e-3) / 6, 1);
    p.prevX = p.x;
    p.prevY = p.y;
    p.velocity = damp(p.velocity, instant, instant > p.velocity ? 6 : 1.8, dt);

    uniforms.uTime.value += dt * speed;
    uniforms.uVelocity.value = p.velocity;
    uniforms.uFrequency.value = damp(uniforms.uFrequency.value, wavelength, 4, dt);
    uniforms.uGlow.value = damp(uniforms.uGlow.value, 0.85 + scroll * 1.1 + p.velocity * 0.4, 3, dt);

    if (mesh.current) {
      const m = mesh.current;
      m.rotation.x = damp(m.rotation.x, p.y * 0.35 * tilt + scroll * Math.PI * 0.9, 2.5, dt);
      m.rotation.y = damp(m.rotation.y, p.x * 0.5 * tilt + scroll * Math.PI * 1.6, 2.5, dt);
      m.rotation.z += dt * 0.04 * speed;
      const responsive = Math.min(1, viewport.width / 6.5) * scale;
      m.scale.setScalar(damp(m.scale.x, responsive, 4, dt));
    }

    if (scrollDepth) {
      camera.position.z = damp(camera.position.z, 6 + scroll * 4, 2.5, dt);
    }

    if (reportFps) {
      const s = fpsSample.current;
      s.frames += 1;
      s.elapsed += rawDelta;
      if (s.elapsed >= 0.5) {
        setFps(Math.min(120, Math.round(s.frames / s.elapsed)));
        s.frames = 0;
        s.elapsed = 0;
      }
    }
  });

  return (
    <mesh ref={mesh}>
      <torusKnotGeometry args={[1, 0.34, 220, 32]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={orbVertexShader}
        fragmentShader={orbFragmentShader}
      />
    </mesh>
  );
}
