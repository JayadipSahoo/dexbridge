import { Laptop, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadCards } from "@/components/sections/DownloadCards";
import { JsonLd } from "@/components/ui/JsonLd";
import { getReleases } from "@/lib/releases";
import { breadcrumbSchema, softwareSchemas } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Download DexBridge for Mac and Android",
  description:
    "Download DexBridge free for Apple Silicon Macs (macOS 13+) and Samsung Galaxy / Android 10+ phones. No account, no cloud, no tracking.",
  alternates: { canonical: "/download" },
  openGraph: { url: "/download" },
};

export default function DownloadPage() {
  const releases = getReleases();

  return (
    <>
      <JsonLd data={[...softwareSchemas(releases), breadcrumbSchema([{ name: "Download", path: "/download" }])]} />
      <PageHeader
        crumb="Download"
        eyebrow="Free · No account"
        title="Download DexBridge"
        description="Install the app on your Mac and on your Samsung Galaxy or Android phone. Both are free and work only on your own Wi-Fi."
      />

      <div className="relative z-10 mx-auto max-w-5xl px-5 pb-24 sm:px-8">
        <DownloadCards mac={releases.mac} android={releases.android} />

        <div className="mt-16 grid gap-4 md:grid-cols-2">
          <section aria-labelledby="mac-first-launch" className="card p-6 sm:p-8">
            <h2 id="mac-first-launch" className="flex items-center gap-2 text-lg font-semibold tracking-tightest">
              <Laptop className="h-4 w-4 text-violet-light" /> Opening it on your Mac
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Unzip the download and drag DexBridge into Applications. Because it isn&apos;t from the App Store, macOS
              may block the first launch. Go to System Settings → Privacy &amp; Security and click{" "}
              <span className="text-ink">Open Anyway</span>.
            </p>
          </section>

          <section aria-labelledby="android-install" className="card p-6 sm:p-8">
            <h2 id="android-install" className="flex items-center gap-2 text-lg font-semibold tracking-tightest">
              <Smartphone className="h-4 w-4 text-cyan" /> Installing on your phone
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Download the file on your phone and open it. If your phone asks, allow your browser or My Files to{" "}
              <span className="text-ink">install apps</span>, then tap Install.
            </p>
          </section>
        </div>

        <p className="mt-10 text-center text-sm text-muted">
          Next: connect them in about 10 minutes with the{" "}
          <Link href="/setup" className="text-ink underline decoration-violet-light/60 underline-offset-4 hover:decoration-violet-light">
            setup guide
          </Link>
          .
        </p>
      </div>
    </>
  );
}
