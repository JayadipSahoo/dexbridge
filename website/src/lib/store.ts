import { create } from "zustand";

type OrbState = {
  /** Distortion speed multiplier driven by the bento speed slider. */
  speed: number;
  /** Noise frequency of the orb surface (higher = shorter wavelength). */
  wavelength: number;
  /** Page scroll progress 0 → 1. */
  scroll: number;
  /** Measured render rate of the hero canvas. */
  fps: number;
  setSpeed: (speed: number) => void;
  setWavelength: (wavelength: number) => void;
  setScroll: (scroll: number) => void;
  setFps: (fps: number) => void;
};

export const ORB_DEFAULTS = { speed: 0.45, wavelength: 1.3 } as const;

export const useOrbStore = create<OrbState>((set) => ({
  ...ORB_DEFAULTS,
  scroll: 0,
  fps: 60,
  setSpeed: (speed) => set({ speed }),
  setWavelength: (wavelength) => set({ wavelength }),
  setScroll: (scroll) => set({ scroll }),
  setFps: (fps) => set({ fps }),
}));
