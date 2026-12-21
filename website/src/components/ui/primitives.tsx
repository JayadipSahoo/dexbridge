"use client";

import { motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  align = "center",
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  id?: string;
  align?: "center" | "left";
}) {
  return (
    <Reveal className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <p className="mono-label mb-4 text-violet-light">{eyebrow}</p>
      <h2 id={id} className="heading-gradient text-3xl font-bold tracking-tightest sm:text-5xl">
        {title}
      </h2>
      {description && <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">{description}</p>}
    </Reveal>
  );
}

/** Card whose border and inner glow follow the pointer (rive.app-style spotlight). */
export function SpotlightCard({
  children,
  className = "",
  glow = 0.1,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  glow?: number;
  as?: "div" | "article" | "li";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const onMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
    el.style.setProperty("--spot", "1");
  }, []);
  const onLeave = useCallback(() => ref.current?.style.setProperty("--spot", "0"), []);

  return (
    <Tag
      ref={ref as never}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`card spotlight ${className}`}
      style={{ ["--glow-strength" as string]: glow }}
    >
      {children}
    </Tag>
  );
}

export function CodeBlock({ commands, label }: { commands: string[]; label?: string }) {
  const [copied, setCopied] = useState(false);
  const text = commands.join("\n");

  return (
    <div className="group relative overflow-hidden rounded-xl border border-hairline bg-black/50">
      {label && <div className="mono-label border-b border-hairline px-4 py-2">{label}</div>}
      <pre className="overflow-x-auto whitespace-pre-wrap px-4 py-3 pr-12 font-mono text-[12.5px] leading-6 text-ink sm:whitespace-pre sm:pr-14 sm:text-[13px]" data-lenis-prevent>
        {commands.map((c) => (
          <div key={c} className="pl-4 -indent-4 [overflow-wrap:anywhere] sm:pl-0 sm:indent-0">
            <span className="select-none text-violet-light">$ </span>
            {c}
          </div>
        ))}
      </pre>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
        className="absolute right-2 top-2 rounded-lg border border-hairline bg-surface/80 p-2 text-muted transition hover:text-ink"
        aria-label={copied ? "Copied" : "Copy commands"}
      >
        {copied ? <Check className="h-4 w-4 text-cyan" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}
