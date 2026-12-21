import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { Reveal, SectionHeading } from "@/components/ui/primitives";
import { faqs } from "@/content/content";
import type { Releases } from "@/lib/releases";
import { DownloadCards } from "./DownloadCards";

export function DownloadSection({ releases }: { releases: Releases }) {
  return (
    <section id="download" aria-labelledby="download-title" className="relative z-10 mx-auto max-w-5xl scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <SectionHeading
        id="download-title"
        eyebrow="Download"
        title="Two apps. One bridge."
        description="Install DexBridge on your Mac and on your phone. Both are free and work entirely on your own Wi-Fi."
      />
      <Reveal className="mt-14">
        <DownloadCards mac={releases.mac} android={releases.android} />
      </Reveal>
    </section>
  );
}

const quickSteps = [
  {
    n: "01",
    title: "Set up the Mac",
    body: "Install DexBridge and two free helper tools. The guide gives you the exact lines to paste.",
  },
  {
    n: "02",
    title: "Pair your phone",
    body: "Turn on USB debugging, plug in once and tap Allow. After that, no cable needed.",
  },
  {
    n: "03",
    title: "Tap and go",
    body: "Install the phone app. Whenever you're on the same Wi-Fi as your Mac, tap Connect.",
  },
];

export function QuickStart() {
  return (
    <section aria-labelledby="quickstart-title" className="relative z-10 mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <SectionHeading
        id="quickstart-title"
        eyebrow="Setup in 10 minutes"
        title="Three steps to Continuity on Galaxy"
        description="You do the setup once. After that your phone offers to connect whenever it sees your Mac."
      />
      <ol className="mt-14 grid gap-4 md:grid-cols-3">
        {quickSteps.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.06}>
            <li className="card h-full list-none p-6 sm:p-8">
              <span className="font-mono text-sm text-violet-light">{s.n}</span>
              <h3 className="mt-4 text-xl font-semibold tracking-tightest">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </li>
          </Reveal>
        ))}
      </ol>
      <div className="mt-8 flex justify-center">
        <Link href="/setup" className="inline-flex items-center gap-2 text-sm font-medium text-ink transition hover:text-violet-light">
          Read the full setup guide <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

export function FaqList({ items = faqs }: { items?: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-hairline overflow-hidden rounded-3xl border border-hairline bg-surface">
      {items.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-5 text-left text-base font-medium text-ink transition-colors hover:bg-white/[0.02] [&::-webkit-details-marker]:hidden">
            <h3>{f.q}</h3>
            <Plus className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-45" />
          </summary>
          <p className="px-6 pb-6 text-sm leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="relative z-10 mx-auto max-w-3xl scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered" />
      <Reveal className="mt-12">
        <FaqList />
      </Reveal>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="relative z-10 mx-auto max-w-7xl px-5 pb-28 sm:px-8">
      <Reveal>
        <div className="card relative overflow-hidden px-6 py-16 text-center sm:px-12 sm:py-24">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_100%,rgba(124,58,237,0.35),transparent_70%),radial-gradient(30%_50%_at_80%_100%,rgba(34,211,238,0.18),transparent_70%)]"
          />
          <div className="relative">
            <h2 id="cta-title" className="heading-gradient text-3xl font-bold tracking-tightest sm:text-5xl">
              Your Galaxy deserves a Mac that gets it.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted">Free. Local. Private. Set up in about ten minutes.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <MagneticButton href="/download" variant="primary" className="!px-7 !py-3.5">
                Download DexBridge
              </MagneticButton>
              <MagneticButton href="/setup" variant="glass" className="!px-7 !py-3.5">
                Setup guide
              </MagneticButton>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
