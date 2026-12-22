"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ClipboardCopy, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { SpotlightCard } from "@/components/ui/primitives";

type Mode = "dex" | "mirror";
type Display = "standard" | "sharp" | "flexible";

const DISPLAYS: { id: Display; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "sharp", label: "Sharp" },
  { id: "flexible", label: "Flexible" },
];

const spring = { type: "spring", stiffness: 420, damping: 32 } as const;

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <label htmlFor={id} className="text-sm text-ink">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative flex h-7 w-12 shrink-0 items-center rounded-full border px-0.5 transition-colors duration-300 ${
          checked ? "justify-end border-violet-light/60 bg-violet/80" : "justify-start border-hairline bg-white/[0.06]"
        }`}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 520, damping: 32, mass: 0.7 }}
          className={`block h-5.5 w-5.5 rounded-full ${checked ? "bg-white shadow-[0_0_12px_rgba(168,85,247,0.8)]" : "bg-muted"}`}
        />
      </button>
    </div>
  );
}

function Preview({ connected, mode, display, clipboard, hidden }: { connected: boolean; mode: Mode; display: Display; clipboard: boolean; hidden: boolean }) {
  const dexSize = display === "flexible" ? { width: "92%", height: "68%" } : display === "sharp" ? { width: "84%", height: "62%" } : { width: "74%", height: "56%" };
  const size = mode === "dex" ? dexSize : { width: "30%", height: "80%" };

  return (
    <div className="relative flex h-[200px] items-center justify-center sm:h-[220px]">
      <AnimatePresence>
        {connected ? (
          <motion.div
            key="screen"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: hidden ? 0.45 : 1, scale: 1, ...size }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={spring}
            className={`relative overflow-hidden rounded-xl border bg-gradient-to-br from-violet/40 via-surface-2 to-cyan/20 ${
              hidden ? "border-dashed border-violet-light/60" : "border-white/15"
            }`}
          >
            {mode === "dex" ? (
              <>
                <div className="absolute left-3 top-3 grid grid-cols-3 gap-1.5">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className="h-3 w-3 rounded-[4px] bg-white/25" />
                  ))}
                </div>
                <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1 rounded-md bg-black/40 px-2 py-1">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} className="h-1.5 w-1.5 rounded-full bg-white/50" />
                  ))}
                </div>
              </>
            ) : (
              <span className="absolute left-1/2 top-1.5 h-1.5 w-6 -translate-x-1/2 rounded-full bg-black/60" />
            )}
            {hidden && (
              <span className="absolute inset-0 flex items-center justify-center">
                <EyeOff className="h-5 w-5 text-violet-light" />
              </span>
            )}
          </motion.div>
        ) : (
          <motion.p
            key="waiting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="px-6 text-center text-sm text-muted"
          >
            Waiting for you to tap Connect on your phone
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {connected && clipboard && (
          <motion.span
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full border border-cyan/30 bg-cyan/10 px-2 py-0.5 text-[10px] text-cyan"
          >
            <ClipboardCopy className="h-3 w-3" /> Clipboard shared
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

export function StateToggleCard() {
  const [connected, setConnected] = useState(true);
  const [mode, setMode] = useState<Mode>("dex");
  const [display, setDisplay] = useState<Display>("sharp");
  const [clipboard, setClipboard] = useState(true);
  const [hidden, setHidden] = useState(false);

  const displayLabel = DISPLAYS.find((d) => d.id === display)?.label ?? "";
  const rows: [string, string][] = connected
    ? [
        ["phone", "Samsung phone"],
        ["mode", mode === "dex" ? `DeX Desktop · ${displayLabel}` : "Screen Mirror"],
        ["clipboard", clipboard ? "shared both ways" : "off"],
        ["screen share", hidden ? "hidden" : "visible"],
      ]
    : [["status", "ready when you are"]];

  return (
    <SpotlightCard as="article" className="flex h-full flex-col overflow-hidden p-6 sm:p-8">
      <p className="mono-label text-cyan">Try it</p>
      <h3 className="mt-2 text-xl font-semibold tracking-tightest sm:text-2xl">Your phone, your way</h3>
      <p className="mt-2 max-w-md text-sm text-muted">
        Pick a mode and flip the switches to see how your phone shows up on your Mac.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="divide-y divide-hairline">
          <Switch label="Connected" checked={connected} onChange={setConnected} />
          <div className="py-3">
            <p className="mb-2 text-sm text-ink">Mode</p>
            <div className="relative grid grid-cols-2 rounded-full border border-hairline bg-white/[0.03] p-1" role="radiogroup" aria-label="Mode">
              {(["dex", "mirror"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`relative z-10 rounded-full py-1.5 text-xs font-semibold transition-colors ${mode === m ? "text-white" : "text-muted hover:text-ink"}`}
                >
                  {mode === m && (
                    <motion.span
                      layoutId="mode-pill"
                      transition={{ type: "spring", stiffness: 480, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-full bg-gradient-to-b from-violet-light to-violet"
                    />
                  )}
                  {m === "dex" ? "DeX Desktop" : "Screen Mirror"}
                </button>
              ))}
            </div>
          </div>
          <div className={`py-3 transition-opacity ${mode === "dex" ? "opacity-100" : "pointer-events-none opacity-40"}`}>
            <p className="mb-2 text-sm text-ink">Window</p>
            <div className="flex flex-wrap gap-1.5">
              {DISPLAYS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={display === d.id}
                  onClick={() => setDisplay(d.id)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    display === d.id ? "border-cyan/60 bg-cyan/10 text-cyan" : "border-hairline text-muted hover:text-ink"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <Switch label="Share clipboard" checked={clipboard} onChange={setClipboard} />
          <Switch label="Hide from screen share" checked={hidden} onChange={setHidden} />
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-hairline bg-black/60" aria-live="polite">
          <div className="flex items-center gap-1.5 border-b border-hairline px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="ml-2 text-[11px] text-muted">Your Mac</span>
          </div>
          <Preview connected={connected} mode={mode} display={display} clipboard={clipboard} hidden={hidden} />
          <dl className="mt-auto space-y-1 border-t border-hairline px-4 py-3 font-mono text-[11px]">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted">{k}</dt>
                <dd className="truncate text-right text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </SpotlightCard>
  );
}
