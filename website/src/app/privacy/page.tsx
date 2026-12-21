import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { JsonLd } from "@/components/ui/JsonLd";
import { breadcrumbSchema } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Privacy: no cloud, no tracking",
  description:
    "DexBridge collects no data. Both apps work only on your own Wi-Fi network, with no account, no analytics and no servers. This website uses no cookies or trackers.",
  alternates: { canonical: "/privacy" },
  openGraph: { url: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Privacy", path: "/privacy" }])} />
      <PageHeader
        crumb="Privacy"
        eyebrow="No cloud · No tracking"
        title="Your data never leaves your Wi-Fi"
        description="DexBridge collects nothing. There is no account, no server and nothing to opt out of."
      />
      <article className="prose-dex relative z-10 mx-auto max-w-3xl px-5 pb-24 sm:px-8">
        <h2>The apps</h2>
        <ul>
          <li>
            <strong>Your phone and Mac talk directly.</strong> Everything happens on your own Wi-Fi network. Nothing
            goes through the internet or the cloud.
          </li>
          <li>
            <strong>No analytics or tracking.</strong> Neither app collects usage data, crash reports or anything else.
          </li>
          <li>
            <strong>No account.</strong> There is nothing to sign up for.
          </li>
          <li>
            <strong>Your screen stays yours.</strong> What you see in the phone window is shown live and never
            recorded or stored.
          </li>
          <li>
            <strong>Files go straight to your phone.</strong> No copy is kept anywhere else.
          </li>
          <li>
            <strong>Settings stay on your devices.</strong> Preferences like your favourite mode are saved only on your
            phone and Mac.
          </li>
        </ul>

        <h2>Permissions and why they&apos;re needed</h2>
        <ul>
          <li>
            <strong>Mac · Local Network:</strong> so your phone can find your Mac on your Wi-Fi.
          </li>
          <li>
            <strong>Phone · Nearby devices:</strong> so your phone can find your Mac.
          </li>
          <li>
            <strong>Phone · Notifications:</strong> to show the “Mac detected” prompt.
          </li>
          <li>
            <strong>Phone · USB debugging:</strong> so your Mac can show and control your phone&apos;s screen. Only
            computers you approve can use it.
          </li>
        </ul>

        <h2 id="this-website">This website</h2>
        <p>
          This site uses no cookies, no analytics and no third-party scripts. The file demo on the homepage runs
          entirely in your browser; your file is never uploaded.
        </p>
      </article>
    </>
  );
}
