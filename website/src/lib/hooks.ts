"use client";

import { useEffect, useState, type RefObject } from "react";

function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** `null` until the first client render, so callers can avoid flashing the wrong variant. */
export function usePrefersReducedMotion(): boolean | null {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function useFinePointer(): boolean | null {
  return useMediaQuery("(hover: hover) and (pointer: fine)");
}

/** True while the element intersects the viewport (with a small margin) and the tab is visible. */
export function useInViewport(ref: RefObject<Element | null>, rootMargin = "100px"): boolean {
  const [intersecting, setIntersecting] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setIntersecting(entry.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return intersecting && visible;
}

/** Device pixel ratio clamped to 2 so Retina displays stay cool. */
export function useClampedDpr(): number {
  const [dpr, setDpr] = useState(1);
  useEffect(() => setDpr(Math.min(window.devicePixelRatio || 1, 2)), []);
  return dpr;
}
