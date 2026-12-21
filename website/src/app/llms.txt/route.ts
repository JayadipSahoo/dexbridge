import { ecosystemMap, faqs, requirements, setupSteps, troubleshooting } from "@/content/content";
import { getReleases } from "@/lib/releases";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const dynamic = "force-static";

/** llms.txt (https://llmstxt.org): a plain-markdown brief for AI assistants and answer engines. */
export function GET() {
  const releases = getReleases();
  const artifactLine = (label: string, a: typeof releases.mac) =>
    a
      ? `- [${label}](${a.url ?? absoluteUrl(`/downloads/${a.file}`)}): version ${a.version}, ${a.minimumOS} or later`
      : `- ${label}: coming soon`;

  const body = `# ${siteConfig.name}

> ${siteConfig.description}

DexBridge is a free pair of apps (Mac menu bar app + Android companion) that gives Samsung Galaxy and Android phones the Mac integration iPhone owners get through Apple Continuity. Everything stays on your own Wi-Fi network: no cloud, no account, no analytics, no tracking.

## Key facts

- Price: free
- Mac: ${requirements.mac.join("; ")}
- Phone: ${requirements.android.join("; ")}
- Not supported: phone calls and SMS on the Mac

## Features compared with Apple Continuity

${ecosystemMap.map((f) => `- **${f.title}** (iPhone equivalent: ${f.apple}): ${f.summary}`).join("\n")}

## Setup steps

${setupSteps
  .map((s, i) => `${i + 1}. **${s.title}.** ${s.text}${s.commands ? ` Commands: ${s.commands.map((c) => `\`${c}\``).join(", ")}` : ""}`)
  .join("\n")}

## Troubleshooting

${troubleshooting.map((t) => `- **${t.problem}:** ${t.fix}`).join("\n")}

## FAQ

${faqs.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## Downloads

${artifactLine("DexBridge for Mac", releases.mac)}
${artifactLine("DexBridge for Android", releases.android)}

## Pages

- [Home](${absoluteUrl("/")}): overview, interactive demo, feature comparison, FAQ
- [Setup guide](${absoluteUrl("/setup")}): step-by-step installation for Mac and Samsung / Android
- [Download](${absoluteUrl("/download")}): free Mac and Android apps
- [Privacy](${absoluteUrl("/privacy")}): no cloud, no tracking
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
