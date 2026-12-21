import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Ecosystem", href: "/#ecosystem" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Download", href: "/download" },
    ],
  },
  {
    title: "Guides",
    links: [
      { label: "Setup guide", href: "/setup" },
      { label: "Samsung Galaxy setup", href: "/setup#developer-options" },
      { label: "Troubleshooting", href: "/setup#troubleshooting" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Trust",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "No tracking", href: "/privacy#this-website" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative z-10 overflow-hidden border-t border-hairline">
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-16 sm:px-8">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-12">
          <div className="col-span-2 max-w-xs md:col-span-1">
            <LogoMark className="h-8 w-8" />
            <p className="mt-4 text-sm leading-relaxed text-muted">
              The missing Mac ecosystem for Samsung Galaxy and Android. Works on your own Wi-Fi. No cloud, no
              account, no tracking.
            </p>
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="mono-label mb-4">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p
          aria-hidden
          className="mt-20 select-none whitespace-nowrap text-center text-[min(16vw,12rem)] font-bold leading-none tracking-tightest text-white/[0.035]"
        >
          DexBridge
        </p>

        <div className="mt-8 flex flex-col gap-3 border-t border-hairline pt-6 text-xs text-muted/80 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} DexBridge. Independent project.</p>
          <p className="max-w-2xl sm:text-right">
            Samsung, Galaxy and DeX are trademarks of Samsung Electronics. Apple, Mac, macOS, iPhone and AirDrop are
            trademarks of Apple Inc. DexBridge is not affiliated with or endorsed by either company.
          </p>
        </div>
      </div>
    </footer>
  );
}
