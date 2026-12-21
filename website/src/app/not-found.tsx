import { MagneticButton } from "@/components/ui/MagneticButton";

export default function NotFound() {
  return (
    <section className="relative flex min-h-[70svh] items-center justify-center px-5 text-center">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(40%_50%_at_50%_40%,rgba(124,58,237,0.2),transparent_70%)]"
      />
      <div className="relative">
        <p className="mono-label text-violet-light">404</p>
        <h1 className="heading-gradient mt-4 text-5xl font-extrabold tracking-tightest sm:text-7xl">Page not found</h1>
        <p className="mx-auto mt-4 max-w-md text-sm text-muted">This page isn&apos;t here. Let&apos;s get you back on track.</p>
        <div className="mt-8 flex justify-center gap-3">
          <MagneticButton href="/" variant="primary">
            Back home
          </MagneticButton>
          <MagneticButton href="/setup" variant="glass">
            Setup guide
          </MagneticButton>
        </div>
      </div>
    </section>
  );
}
