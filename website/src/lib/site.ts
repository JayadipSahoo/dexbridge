export const siteConfig = {
  name: "DexBridge",
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://dexbridge.app")
  ).replace(/\/$/, ""),
  tagline: "The missing Mac ecosystem for Samsung Galaxy & Android",
  description:
    "DexBridge connects your Samsung Galaxy or Android phone to your Mac like an iPhone: auto-connect over Wi-Fi, Samsung DeX in a Mac window, screen mirroring, drag-and-drop file transfer and clipboard sync. Free, private, no cloud and no tracking.",
  shortDescription:
    "iPhone-style Mac integration for Samsung Galaxy and Android phones. Local Wi-Fi only, no cloud, no account.",
  keywords: [
    "Samsung DeX on Mac",
    "Android Mac integration",
    "mirror Samsung phone to Mac",
    "Samsung Galaxy Mac",
    "iPhone Mirroring alternative for Android",
    "AirDrop alternative Android Mac",
    "transfer files Android to Mac",
    "Android clipboard sync Mac",
    "Samsung Flow alternative Mac",
    "Phone Link for Mac",
    "Apple ecosystem for Android",
  ],
  locale: "en_US",
  themeColor: "#0B0B0F",
} as const;

export const navLinks = [
  { label: "Features", href: "/#features" },
  { label: "Setup", href: "/setup" },
  { label: "Download", href: "/download" },
] as const;

export function absoluteUrl(path = "/"): string {
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}
