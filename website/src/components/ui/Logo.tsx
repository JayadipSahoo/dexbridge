export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="dex-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A855F7" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#14141A" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="rgba(255,255,255,0.12)" />
      <path d="M6 10.5a1.5 1.5 0 0 1 1.5-1.5h10A1.5 1.5 0 0 1 19 10.5V18H6z" fill="none" stroke="url(#dex-logo)" strokeWidth="1.8" />
      <path d="M4.5 20.5h16" stroke="url(#dex-logo)" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="21.5" y="11" width="6.5" height="11.5" rx="1.8" fill="none" stroke="url(#dex-logo)" strokeWidth="1.8" />
      <path d="M17 14h7" stroke="#22D3EE" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1.6 2.2" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[15px] font-bold tracking-tightest text-ink">DexBridge</span>
    </span>
  );
}
