import { DeepDive } from "@/components/sections/DeepDive";
import { Ecosystem } from "@/components/sections/Ecosystem";
import { FeatureBento } from "@/components/sections/FeatureBento";
import { Hero } from "@/components/sections/Hero";
import { DownloadSection, FaqSection, FinalCta, QuickStart } from "@/components/sections/HomeSections";
import { Summary } from "@/components/sections/Summary";
import { JsonLd } from "@/components/ui/JsonLd";
import { getReleases } from "@/lib/releases";
import { faqSchema, organizationSchema, softwareSchemas, websiteSchema } from "@/lib/structured-data";

export default function HomePage() {
  const releases = getReleases();

  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema(), ...softwareSchemas(releases), faqSchema()]} />
      <Hero />
      <Summary />
      <FeatureBento />
      <DeepDive />
      <Ecosystem />
      <QuickStart />
      <DownloadSection releases={releases} />
      <FaqSection />
      <FinalCta />
    </>
  );
}
