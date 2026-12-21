"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "glass" | "pill";

const styles: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-violet-light to-violet text-white shadow-[0_0_0_1px_rgba(168,85,247,0.5),0_8px_32px_-6px_rgba(124,58,237,0.65)] hover:shadow-[0_0_0_1px_rgba(168,85,247,0.8),0_10px_44px_-4px_rgba(124,58,237,0.85)]",
  glass: "glass text-ink hover:bg-white/[0.07]",
  pill: "bg-ink text-obsidian hover:bg-white",
};

type Props = {
  href: string;
  children: ReactNode;
  variant?: Variant;
  className?: string;
  strength?: number;
} & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">;

/** Link styled as a button that leans gently towards the cursor. */
export function MagneticButton({ href, children, variant = "primary", className = "", strength = 0.25, ...rest }: Props) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 });

  return (
    <motion.span
      style={{ x: sx, y: sy }}
      className="inline-flex"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (rect.left + rect.width / 2)) * strength);
        y.set((e.clientY - (rect.top + rect.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <Link
        href={href}
        data-magnetic
        className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold tracking-tight transition-[background,box-shadow,color] duration-300 active:scale-[0.97] ${styles[variant]} ${className}`}
        {...rest}
      >
        {children}
      </Link>
    </motion.span>
  );
}
