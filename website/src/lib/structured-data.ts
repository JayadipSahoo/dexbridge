import { faqs, setupSteps } from "@/content/content";
import type { Artifact, Releases } from "@/lib/releases";
import { absoluteUrl, siteConfig } from "@/lib/site";

const orgId = absoluteUrl("/#organization");
const siteId = absoluteUrl("/#website");

export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": orgId,
    name: siteConfig.name,
    url: siteConfig.url,
    logo: absoluteUrl("/icon.svg"),
    description: siteConfig.shortDescription,
  };
}

export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": siteId,
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
    inLanguage: "en",
    publisher: { "@id": orgId },
  };
}

function softwareApp(platform: "mac" | "android", artifact: Artifact | null) {
  const isMac = platform === "mac";
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": absoluteUrl(`/download#${platform}`),
    name: isMac ? "DexBridge for Mac" : "DexBridge for Android",
    operatingSystem: isMac ? "macOS 13 or later" : "Android 10 or later",
    applicationCategory: "UtilitiesApplication",
    description: isMac
      ? "Menu bar app that mirrors Samsung Galaxy and Android phones, opens Samsung DeX in a Mac window, sends files and syncs the clipboard over local Wi-Fi."
      : "Companion app that discovers your Mac on Wi-Fi and starts DeX Mode or Screen Mirror in one tap.",
    url: absoluteUrl("/download"),
    ...(artifact && {
      softwareVersion: artifact.version,
      downloadUrl: artifact.url ?? absoluteUrl(`/downloads/${artifact.file}`),
      fileSize: `${Math.round(artifact.bytes / 1024)}KB`,
    }),
    processorRequirements: isMac ? "Apple Silicon (arm64)" : undefined,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": orgId },
  };
}

export function softwareSchemas(releases: Releases) {
  return [softwareApp("mac", releases.mac), softwareApp("android", releases.android)];
}

export function faqSchema(items = faqs) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function howToSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to connect a Samsung Galaxy or Android phone to a Mac with DexBridge",
    description:
      "Set up DexBridge once to get Wi-Fi auto-connect, Samsung DeX in a Mac window, screen mirroring, file transfer and clipboard sync between Android and macOS.",
    totalTime: "PT10M",
    tool: [
      { "@type": "HowToTool", name: "USB cable (one-time authorization)" },
      { "@type": "HowToTool", name: "Homebrew" },
    ],
    supply: [
      { "@type": "HowToSupply", name: "Apple Silicon Mac with macOS 13 or later" },
      { "@type": "HowToSupply", name: "Samsung Galaxy or Android 10+ phone" },
    ],
    step: setupSteps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.title,
      text: s.commands ? `${s.text} Commands: ${s.commands.join("; ")}` : s.text,
      url: absoluteUrl(`/setup#${s.id}`),
    })),
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
