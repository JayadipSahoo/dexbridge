"use client";

import { RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { useId } from "react";
import { SpotlightCard } from "@/components/ui/primitives";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { ORB_DEFAULTS, useOrbStore } from "@/lib/store";

const MiniOrbScene = dynamic(() => import("@/components/three/MiniOrbScene"), { ssr: false });

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-ink">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-[11px] tabular-nums text-cyan">
          {Math.round(fill)}%
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="dex-range"
        style={{ ["--fill" as string]: `${fill}%` }}
      />
    </div>
  );
}

export function SpeedControlCard() {
  const speed = useOrbStore((s) => s.speed);
  const wavelength = useOrbStore((s) => s.wavelength);
  const setSpeed = useOrbStore((s) => s.setSpeed);
  const setWavelength = useOrbStore((s) => s.setWavelength);
  const reducedMotion = usePrefersReducedMotion();

  return (
    <SpotlightCard as="article" className="grid h-full overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="relative min-h-[260px] border-b border-hairline md:border-b-0 md:border-r">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(124,58,237,0.22),transparent_65%)]" />
        {reducedMotion === false ? (
          <MiniOrbScene />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-36 w-36 rounded-full bg-[conic-gradient(from_180deg,#7C3AED,#22D3EE,#A855F7,#7C3AED)] opacity-60 blur-2xl" />
          </div>
        )}
        <span className="mono-label absolute bottom-4 left-4 text-cyan">{reducedMotion ? "paused" : "live"}</span>
      </div>

      <div className="flex flex-col p-6 sm:p-8">
        <p className="mono-label text-cyan">Feel it</p>
        <h3 className="mt-2 text-xl font-semibold tracking-tightest sm:text-2xl">Instant, everywhere</h3>
        <p className="mt-2 text-sm text-muted">
          Drag the sliders and the orb responds the moment you move. DexBridge aims for the same feeling: your phone on
          your Mac, with no waiting.
        </p>
        <div className="mt-6 space-y-6">
          <Slider label="Speed" value={speed} min={0.05} max={1.6} step={0.01} onChange={setSpeed} />
          <Slider label="Ripples" value={wavelength} min={0.4} max={3} step={0.01} onChange={setWavelength} />
        </div>
        <button
          type="button"
          onClick={() => {
            setSpeed(ORB_DEFAULTS.speed);
            setWavelength(ORB_DEFAULTS.wavelength);
          }}
          className="mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-hairline px-3.5 py-1.5 font-mono text-[11px] text-muted transition hover:border-violet-light/50 hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
    </SpotlightCard>
  );
}
