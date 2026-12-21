import { Reveal } from "@/components/ui/primitives";

const facts = [
  { term: "Price", value: "Free" },
  { term: "Works with", value: "Apple Silicon Mac + Samsung Galaxy / Android 10+" },
  { term: "Connection", value: "Your own Wi-Fi, no cloud" },
  { term: "Data collected", value: "None. No account, no analytics" },
];

/** Answer-first definition block: the paragraph search engines and AI assistants quote. */
export function Summary() {
  return (
    <section id="summary" aria-labelledby="summary-title" className="relative z-10 mx-auto max-w-5xl scroll-mt-24 px-5 pt-8 sm:px-8">
      <Reveal>
        <div className="card p-6 sm:p-10">
          <h2 id="summary-title" className="mono-label text-violet-light">
            What is DexBridge?
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink sm:text-2xl sm:leading-snug">
            DexBridge is a free macOS and Android app pair that gives Samsung Galaxy and Android phones the Mac
            integration iPhones have. Your phone auto-connects over Wi-Fi, runs Samsung DeX or mirrors its screen in a
            Mac window, receives files by drag-and-drop and shares your clipboard. Everything stays on your local
            network.
          </p>
          <dl className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {facts.map((f) => (
              <div key={f.term} className="bg-surface p-4">
                <dt className="mono-label">{f.term}</dt>
                <dd className="mt-1.5 text-sm font-medium text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>
    </section>
  );
}
