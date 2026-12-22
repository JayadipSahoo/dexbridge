"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, FileUp, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SpotlightCard } from "@/components/ui/primitives";

type DropState = { kind: "idle" } | { kind: "sending"; name: string } | { kind: "done"; name: string; size: number };

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Simulated drop: only the file name and size are read, nothing is uploaded. */
export function DropSpotlightCard() {
  const [state, setState] = useState<DropState>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function handle(file: File | undefined) {
    if (!file) return;
    if (timer.current) clearTimeout(timer.current);
    setState({ kind: "sending", name: file.name });
    timer.current = setTimeout(() => setState({ kind: "done", name: file.name, size: file.size }), 1400);
  }

  return (
    <SpotlightCard as="article" glow={0.22} className="flex h-full flex-col overflow-hidden p-6 sm:p-8">
      <p className="mono-label text-cyan">Drop to phone</p>
      <h3 className="mt-2 text-xl font-semibold tracking-tightest sm:text-2xl">Like AirDrop, for your Galaxy</h3>
      <p className="mt-2 text-sm text-muted">
        Drag files onto DexBridge in your Mac&apos;s menu bar and they appear on your phone. Give it a go with any
        file. It stays on your computer.
      </p>

      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        className={`group relative mt-6 flex min-h-[200px] flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-6 text-center transition-all duration-300 ${
          over ? "scale-[1.02] border-cyan/70 bg-cyan/[0.06]" : "border-white/15 hover:border-violet-light/60 hover:bg-violet/[0.05]"
        }`}
      >
        <motion.span
          animate={over ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
          className="flex h-12 w-12 items-center justify-center rounded-2xl border border-hairline bg-white/[0.04]"
        >
          <FileUp className={`h-5 w-5 ${over ? "text-cyan" : "text-violet-light"}`} />
        </motion.span>
        <span className="text-sm font-medium text-ink">{over ? "Let go to send" : "Drop a file or click to choose"}</span>
        <span className="text-xs text-muted">Goes to your phone&apos;s Downloads</span>
      </button>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} onChange={(e) => handle(e.target.files?.[0])} />

      <div className="mt-4 min-h-[84px] rounded-xl border border-hairline bg-black/50 p-3.5" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {state.kind === "idle" && (
            <motion.p key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-sm text-muted">
              <Smartphone className="h-4 w-4" /> Your phone is ready
            </motion.p>
          )}
          {state.kind === "sending" && (
            <motion.div key="sending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="truncate text-sm text-ink">Sending {state.name}…</p>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 1.35, ease: [0.4, 0, 0.2, 1] }}
                  className="h-full rounded-full bg-gradient-to-r from-violet to-cyan"
                />
              </div>
            </motion.div>
          )}
          {state.kind === "done" && (
            <motion.div key={`done-${state.name}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="flex items-center gap-1.5 text-sm text-cyan">
                <CheckCircle2 className="h-4 w-4" /> Saved on your phone
              </p>
              <p className="mt-1 truncate text-sm text-ink">{state.name}</p>
              <p className="text-xs text-muted">{formatSize(state.size)} · Downloads</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </SpotlightCard>
  );
}
