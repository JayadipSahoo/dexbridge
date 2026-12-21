import { Check, Minus } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/ui/primitives";
import { ecosystemMap } from "@/content/content";

export function Ecosystem() {
  return (
    <section id="ecosystem" aria-labelledby="ecosystem-title" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <SectionHeading
        id="ecosystem-title"
        eyebrow="The missing ecosystem"
        title={
          <>
            Everything iPhone owners get.
            <br className="hidden sm:block" /> Now on Galaxy.
          </>
        }
        description="Here is how DexBridge maps to the Apple Continuity features you've been missing, including the one it doesn't do."
      />

      <Reveal className="mt-14">
        <div className="card overflow-hidden">
          <table className="block w-full border-collapse text-left md:table">
            <caption className="sr-only">Apple Continuity features and their DexBridge equivalents for Samsung Galaxy and Android</caption>
            <thead className="hidden border-b border-hairline md:table-header-group">
              <tr>
                <th scope="col" className="mono-label px-6 py-4 font-normal">
                  iPhone + Mac
                </th>
                <th scope="col" className="mono-label px-6 py-4 font-normal">
                  Galaxy + Mac with DexBridge
                </th>
                <th scope="col" className="mono-label px-6 py-4 font-normal">
                  What you get
                </th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-hairline md:table-row-group">
              {ecosystemMap.map((row) => (
                <tr key={row.id} className="grid gap-1 px-5 py-5 transition-colors hover:bg-white/[0.02] md:table-row md:p-0">
                  <td className="text-sm text-muted md:px-6 md:py-5">
                    <span className="mono-label mr-2 md:hidden">iPhone:</span>
                    {row.apple}
                  </td>
                  <th scope="row" className="font-semibold text-ink md:px-6 md:py-5">
                    <span className="flex items-center gap-2.5">
                      {row.status === "available" ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15">
                          <Check className="h-3 w-3 text-cyan" aria-label="Available" />
                        </span>
                      ) : (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10">
                          <Minus className="h-3 w-3 text-muted" aria-label="Not supported" />
                        </span>
                      )}
                      {row.title}
                    </span>
                  </th>
                  <td className="text-sm leading-relaxed text-muted md:px-6 md:py-5">{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}
