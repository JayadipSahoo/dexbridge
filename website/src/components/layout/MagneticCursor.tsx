"use client";

import { useEffect, useRef } from "react";
import { useFinePointer, usePrefersReducedMotion } from "@/lib/hooks";

const INTERACTIVE = "a, button, [role='switch'], [data-magnetic], label, summary";

/**
 * Lightweight cursor: a dot that tracks the pointer exactly and a soft ring that trails it,
 * snapping to interactive elements. Disabled on touch devices and with reduced motion.
 */
export function MagneticCursor() {
  const finePointer = useFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  const enabled = finePointer === true && reducedMotion === false;
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add("has-custom-cursor");

    const pos = { x: -100, y: -100 };
    const ringPos = { x: -100, y: -100, w: 36, h: 36, r: 18 };
    let target: HTMLElement | null = null;
    let pressed = false;
    let visible = false;
    let frame = 0;

    const onMove = (e: PointerEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!visible) {
        visible = true;
        ringPos.x = pos.x;
        ringPos.y = pos.y;
        dot.current?.style.setProperty("opacity", "1");
        ring.current?.style.setProperty("opacity", "1");
      }
      const hit = (e.target as Element | null)?.closest?.(INTERACTIVE) as HTMLElement | null;
      target = hit && !hit.closest("[data-cursor-ignore]") ? hit : null;
    };
    const onDown = () => (pressed = true);
    const onUp = () => (pressed = false);
    const onLeave = () => {
      visible = false;
      dot.current?.style.setProperty("opacity", "0");
      ring.current?.style.setProperty("opacity", "0");
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      let tx = pos.x;
      let ty = pos.y;
      let tw = 36;
      let th = 36;
      let tr = 18;
      if (target) {
        const rect = target.getBoundingClientRect();
        // Pull towards the element centre but keep some of the pointer offset (magnetic, not locked).
        tx = rect.left + rect.width / 2 + (pos.x - (rect.left + rect.width / 2)) * 0.15;
        ty = rect.top + rect.height / 2 + (pos.y - (rect.top + rect.height / 2)) * 0.15;
        tw = Math.min(rect.width + 14, 320);
        th = Math.min(rect.height + 14, 120);
        tr = Math.min(parseFloat(getComputedStyle(target).borderRadius) || 12, th / 2) + 6;
      }
      const ease = target ? 0.22 : 0.16;
      ringPos.x += (tx - ringPos.x) * ease;
      ringPos.y += (ty - ringPos.y) * ease;
      ringPos.w += (tw - ringPos.w) * 0.2;
      ringPos.h += (th - ringPos.h) * 0.2;
      ringPos.r += (tr - ringPos.r) * 0.2;

      const squash = pressed ? 0.85 : 1;
      if (ring.current) {
        ring.current.style.transform = `translate3d(${ringPos.x - ringPos.w / 2}px, ${ringPos.y - ringPos.h / 2}px, 0) scale(${squash}, ${pressed ? 0.8 : 1})`;
        ring.current.style.width = `${ringPos.w}px`;
        ring.current.style.height = `${ringPos.h}px`;
        ring.current.style.borderRadius = `${ringPos.r}px`;
        ring.current.style.borderColor = target ? "rgba(168, 85, 247, 0.7)" : "rgba(248, 250, 252, 0.35)";
      }
      if (dot.current) {
        dot.current.style.transform = `translate3d(${pos.x - 3}px, ${pos.y - 3}px, 0) scale(${target ? 0 : pressed ? 1.8 : 1})`;
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("pointerleave", onLeave);
    frame = requestAnimationFrame(tick);

    return () => {
      root.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[70] border opacity-0 transition-[opacity,border-color] duration-300"
        style={{
          mixBlendMode: "screen",
          boxShadow: "0 0 24px rgba(124, 58, 237, 0.35), inset 0 0 12px rgba(34, 211, 238, 0.12)",
          willChange: "transform, width, height",
        }}
      />
      <div
        ref={dot}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[71] h-1.5 w-1.5 rounded-full bg-white opacity-0 transition-opacity duration-300"
        style={{ mixBlendMode: "screen", willChange: "transform" }}
      />
    </>
  );
}
