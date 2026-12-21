import { AlertTriangle, Laptop, Smartphone, Wifi } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { FaqList } from "@/components/sections/HomeSections";
import { JsonLd } from "@/components/ui/JsonLd";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { CodeBlock, Reveal } from "@/components/ui/primitives";
import { faqs, requirements, setupSteps, troubleshooting, type SetupStep } from "@/content/content";
import { breadcrumbSchema, howToSchema } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Setup guide: connect a Samsung Galaxy or Android phone to your Mac",
  description:
    "Step-by-step guide to set up DexBridge: install the Mac and Android apps, turn on USB debugging on your Samsung Galaxy, pair once and connect over Wi-Fi in about 10 minutes.",
  alternates: { canonical: "/setup" },
  openGraph: { url: "/setup" },
};

const platformBadge: Record<SetupStep["platform"], { label: string; icon: typeof Laptop; className: string }> = {
  mac: { label: "Mac", icon: Laptop, className: "text-violet-light border-violet-light/30 bg-violet/10" },
  phone: { label: "Phone", icon: Smartphone, className: "text-cyan border-cyan/30 bg-cyan/10" },
  both: { label: "Mac + Phone", icon: Wifi, className: "text-ink border-hairline bg-white/5" },
};

const setupFaqs = faqs.filter((f) =>
  ["Why does DexBridge need USB debugging?", "What do I need to do after restarting my phone?", "Does DexBridge work with non-Samsung Android phones?"].includes(f.q),
);

export default function SetupPage() {
  return (
    <>
      <JsonLd data={[howToSchema(), breadcrumbSchema([{ name: "Setup guide", path: "/setup" }])]} />
      <PageHeader
        crumb="Setup"
        eyebrow="Setup guide · about 10 minutes"
        title="Connect your Galaxy to your Mac"
        description="Install DexBridge on your Mac and phone, turn on USB debugging, pair them once with a cable, and from then on just tap Connect whenever you're on the same Wi-Fi."
      />

      <div className="relative z-10 mx-auto max-w-4xl px-5 pb-24 sm:px-8">
        <section aria-labelledby="requirements-title" className="grid gap-4 sm:grid-cols-2">
          <h2 id="requirements-title" className="sr-only">
            Requirements
          </h2>
          {(["mac", "android"] as const).map((p) => (
            <div key={p} className="card p-6">
              <p className="mono-label flex items-center gap-2">
                {p === "mac" ? <Laptop className="h-3.5 w-3.5 text-violet-light" /> : <Smartphone className="h-3.5 w-3.5 text-cyan" />}
                {p === "mac" ? "On your Mac" : "On your phone"}
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted">
                {requirements[p].map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-white/40" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="steps-title" className="mt-20">
          <h2 id="steps-title" className="heading-gradient text-3xl font-bold tracking-tightest sm:text-4xl">
            Step by step
          </h2>
          <ol className="relative mt-10 space-y-6 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-px sm:before:left-[19px] before:bg-gradient-to-b before:from-violet-light/50 before:via-hairline before:to-cyan/40">
            {setupSteps.map((step, i) => {
              const badge = platformBadge[step.platform];
              const Icon = badge.icon;
              return (
                <li key={step.id} id={step.id} className="relative scroll-mt-28 pl-11 sm:pl-14">
                  <span className="absolute left-0 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface font-mono text-xs text-ink sm:h-10 sm:w-10 sm:text-sm">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Reveal>
                    <article className="card p-5 sm:p-7">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-semibold tracking-tightest sm:text-xl">{step.title}</h3>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${badge.className}`}>
                          <Icon className="h-3 w-3" /> {badge.label}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">{step.text}</p>
                      {step.commands && (
                        <div className="mt-5">
                          <CodeBlock commands={step.commands} label="Terminal" />
                        </div>
                      )}
                    </article>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </section>

        <section id="developer-options" aria-labelledby="devopts-title" className="mt-20 scroll-mt-28">
          <div className="card border-amber-400/20 p-6 sm:p-8">
            <h2 id="devopts-title" className="flex items-center gap-2.5 text-xl font-semibold tracking-tightest">
              <AlertTriangle className="h-5 w-5 text-amber-300" /> Turning Developer options off
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
              Switching Developer options off also turns USB debugging off, so DexBridge can&apos;t show your phone or
              send files until you turn it back on. When you do, plug your phone in once and repeat the pairing step
              above.
            </p>
          </div>
        </section>

        <section id="troubleshooting" aria-labelledby="troubleshooting-title" className="mt-20 scroll-mt-28">
          <h2 id="troubleshooting-title" className="heading-gradient text-3xl font-bold tracking-tightest sm:text-4xl">
            Troubleshooting
          </h2>
          <dl className="mt-8 grid gap-4">
            {troubleshooting.map((t) => (
              <div key={t.problem} className="card p-6">
                <dt className="font-semibold text-ink">{t.problem}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted">{t.fix}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="setup-faq-title" className="mt-20">
          <h2 id="setup-faq-title" className="heading-gradient text-3xl font-bold tracking-tightest sm:text-4xl">
            Common questions
          </h2>
          <div className="mt-8">
            <FaqList items={setupFaqs} />
          </div>
        </section>

        <div className="mt-16 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <MagneticButton href="/download" variant="primary">
            Download DexBridge
          </MagneticButton>
          <MagneticButton href="/#how-it-works" variant="glass">
            How it works
          </MagneticButton>
        </div>
      </div>
    </>
  );
}
