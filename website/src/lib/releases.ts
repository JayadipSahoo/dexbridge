import { readFileSync } from "node:fs";
import path from "node:path";

export type Artifact = {
  platform: "mac" | "android";
  file: string;
  /** Absolute download URL (GitHub Releases). Falls back to /downloads/<file> when absent. */
  url?: string;
  version: string;
  bytes: number;
  sha256: string;
  minimumOS: string;
  architecture: string;
  updatedAt: string;
};

export type Releases = {
  mac: Artifact | null;
  android: Artifact | null;
  generatedAt: string | null;
};

/** Reads public/downloads/manifest.json (written by `npm run sync-downloads`) at build time. */
export function getReleases(): Releases {
  try {
    const raw = readFileSync(path.join(process.cwd(), "public", "downloads", "manifest.json"), "utf8");
    const manifest = JSON.parse(raw) as { generatedAt?: string; artifacts?: Partial<Record<"mac" | "android", Artifact>> };
    return {
      mac: manifest.artifacts?.mac ?? null,
      android: manifest.artifacts?.android ?? null,
      generatedAt: manifest.generatedAt ?? null,
    };
  } catch {
    return { mac: null, android: null, generatedAt: null };
  }
}

export function downloadPath(artifact: Artifact): string {
  return artifact.url ?? `/downloads/${artifact.file}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}
