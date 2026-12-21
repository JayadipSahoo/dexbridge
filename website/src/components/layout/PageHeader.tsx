import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  crumb,
  eyebrow,
  title,
  description,
  children,
}: {
  crumb: string;
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 -top-16 bg-[radial-gradient(50%_70%_at_50%_0%,rgba(124,58,237,0.22),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-4xl px-5 pb-14 pt-16 text-center sm:px-8 sm:pt-24">
        <nav aria-label="Breadcrumb" className="mb-8 flex justify-center">
          <ol className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            <li>
              <Link href="/" className="transition hover:text-ink">
                Home
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="h-3 w-3" />
            </li>
            <li aria-current="page" className="text-ink">
              {crumb}
            </li>
          </ol>
        </nav>
        <p className="mono-label text-violet-light">{eyebrow}</p>
        <h1 className="heading-gradient mt-4 text-4xl font-extrabold tracking-tightest sm:text-6xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{description}</p>
        {children}
      </div>
    </header>
  );
}
