#!/usr/bin/env node
// Packages the DexBridge builds from this monorepo into public/downloads/ and writes
// manifest.json + SHA256SUMS.txt, which the site reads at build time.
//
//   Mac:     ../DexBridgeMac/build/DexBridge.app         (DexBridgeMac/scripts/bundle_app.sh)
//   Android: ../DexBridgeAndroid/app/build/outputs/apk/   (./gradlew :app:assembleRelease or assembleDebug)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const website = path.resolve(here, "..");
const repo = path.resolve(website, "..");
const outDir = path.join(website, "public", "downloads");

const MAC_ZIP = "DexBridge-macOS-arm64.zip";
const APK = "DexBridge-Android.apk";

// Binaries are attached to GitHub Releases (they are too large for git); the site links to the latest one.
const GITHUB_REPO = process.env.DEXBRIDGE_GITHUB_REPO ?? "JayadipSahoo/dexbridge";
const releaseUrl = (file) => `https://github.com/${GITHUB_REPO}/releases/latest/download/${file}`;

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function macVersion(appPath) {
  try {
    return execFileSync("plutil", ["-extract", "CFBundleShortVersionString", "raw", path.join(appPath, "Contents/Info.plist")])
      .toString()
      .trim();
  } catch {
    return "1.0.0";
  }
}

function androidVersion() {
  const gradle = path.join(repo, "DexBridgeAndroid/app/build.gradle.kts");
  const match = existsSync(gradle) && readFileSync(gradle, "utf8").match(/versionName\s*=\s*"([^"]+)"/);
  return match ? match[1] : "1.0.0";
}

function findApk() {
  const base = path.join(repo, "DexBridgeAndroid/app/build/outputs/apk");
  // Unsigned release APKs can't be installed, so prefer a signed release and fall back to debug.
  const candidates = [path.join(base, "release/app-release.apk"), path.join(base, "debug/app-debug.apk")];
  return candidates.find((p) => existsSync(p));
}

mkdirSync(outDir, { recursive: true });
const artifacts = {};
const now = new Date().toISOString();

const macApp = path.join(repo, "DexBridgeMac/build/DexBridge.app");
if (existsSync(macApp)) {
  const zipPath = path.join(outDir, MAC_ZIP);
  rmSync(zipPath, { force: true });
  execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", macApp, zipPath]);
  artifacts.mac = {
    platform: "mac",
    file: MAC_ZIP,
    url: releaseUrl(MAC_ZIP),
    version: macVersion(macApp),
    bytes: statSync(zipPath).size,
    sha256: sha256(zipPath),
    minimumOS: "macOS 13 Ventura",
    architecture: "Apple Silicon (arm64)",
    updatedAt: now,
  };
  console.log(`mac      ${MAC_ZIP}  ${artifacts.mac.sha256}`);
} else {
  console.warn("mac      skipped: run DexBridgeMac/scripts/bundle_app.sh first");
}

const apkSource = findApk();
if (apkSource) {
  const apkPath = path.join(outDir, APK);
  copyFileSync(apkSource, apkPath);
  artifacts.android = {
    platform: "android",
    file: APK,
    url: releaseUrl(APK),
    version: androidVersion(),
    bytes: statSync(apkPath).size,
    sha256: sha256(apkPath),
    minimumOS: "Android 10",
    architecture: "Universal (arm64, x86_64)",
    updatedAt: now,
  };
  console.log(`android  ${APK}  ${artifacts.android.sha256}`);
} else {
  console.warn("android  skipped: build DexBridgeAndroid first");
}

writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify({ generatedAt: now, artifacts }, null, 2) + "\n");
writeFileSync(
  path.join(outDir, "SHA256SUMS.txt"),
  Object.values(artifacts)
    .map((a) => `${a.sha256}  ${a.file}`)
    .join("\n") + "\n",
);
console.log(`wrote    ${path.relative(website, outDir)}/manifest.json`);
