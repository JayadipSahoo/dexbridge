import type { MetadataRoute } from "next";
import { getReleases } from "@/lib/releases";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const releases = getReleases();
  const lastModified = releases.generatedAt ? new Date(releases.generatedAt) : new Date();

  return [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/download"), lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/setup"), lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: absoluteUrl("/privacy"), lastModified, changeFrequency: "yearly", priority: 0.4 },
  ];
}
