import { Clock, Download, Laptop, Smartphone } from "lucide-react";
import Link from "next/link";
import { requirements } from "@/content/content";
import { downloadPath, formatBytes, type Artifact } from "@/lib/releases";

type Platform = "mac" | "android";

const meta: Record<Platform, { title: string; subtitle: string; icon: typeof Laptop; accent: string }> = {
  mac: {
    title: "DexBridge for Mac",
    subtitle: "Lives in your menu bar",
    icon: Laptop,
    accent: "text-violet-light",
  },
  android: {
    title: "DexBridge for Android",
    subtitle: "Samsung Galaxy & Android 10+",
    icon: Smartphone,
    accent: "text-cyan",
  },
};

function DownloadCard({ platform, artifact }: { platform: Platform; artifact: Artifact | null }) {
  const m = meta[platform];
  const Icon = m.icon;

  return (
    <article id={platform} className="card flex scroll-mt-28 flex-col p-6 sm:p-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-hairline bg-white/[0.04]">
          <Icon className={`h-5 w-5 ${m.accent}`} />
        </span>
        <div>
          <h3 className="text-lg font-semibold tracking-tightest">{m.title}</h3>
          <p className="text-sm text-muted">{m.subtitle}</p>
        </div>
      </div>

      <ul className="mt-6 space-y-2 text-sm text-muted">
        {requirements[platform].map((r) => (
          <li key={r} className="flex gap-2">
            <span className={`mt-2 h-1 w-1 shrink-0 rounded-full ${platform === "mac" ? "bg-violet-light" : "bg-cyan"}`} />
            {r}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8">
        {artifact ? (
          <>
            <a
              href={downloadPath(artifact)}
              download
              data-magnetic
              className={`flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition ${
                platform === "mac"
                  ? "bg-gradient-to-b from-violet-light to-violet text-white shadow-[0_8px_32px_-8px_rgba(124,58,237,0.7)] hover:brightness-110"
                  : "bg-ink text-obsidian hover:bg-white"
              }`}
            >
              <Download className="h-4 w-4" /> {platform === "mac" ? "Download for Mac" : "Download for Android"}
            </a>
            <p className="mt-3 text-center text-xs text-muted">
              Version {artifact.version} · {formatBytes(artifact.bytes)} · Free
            </p>
          </>
        ) : (
          <p className="flex items-center justify-center gap-2 rounded-full border border-hairline px-6 py-3.5 text-sm text-muted">
            <Clock className="h-4 w-4" /> Coming soon
          </p>
        )}
      </div>
    </article>
  );
}

export function DownloadCards({ mac, android }: { mac: Artifact | null; android: Artifact | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <DownloadCard platform="mac" artifact={mac} />
      <DownloadCard platform="android" artifact={android} />
      <p className="text-center text-sm text-muted md:col-span-2">
        New here? Follow the{" "}
        <Link href="/setup" className="text-ink underline decoration-violet-light/60 underline-offset-4 hover:decoration-violet-light">
          10-minute setup guide
        </Link>
        .
      </p>
    </div>
  );
}
