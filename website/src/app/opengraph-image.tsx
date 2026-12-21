import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";

export const alt = `${siteConfig.name}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background:
            "radial-gradient(60% 70% at 78% 40%, rgba(124,58,237,0.55), transparent 70%), radial-gradient(40% 50% at 88% 72%, rgba(34,211,238,0.35), transparent 70%), #0B0B0F",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "#14141A",
              border: "1px solid rgba(255,255,255,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 999,
                background: "linear-gradient(135deg, #A855F7, #22D3EE)",
              }}
            />
          </div>
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em" }}>{siteConfig.name}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 860 }}>
          <div
            style={{
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.02,
              letterSpacing: "-0.04em",
              backgroundImage: "linear-gradient(180deg, #FFFFFF, #94A3B8)",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            The missing Apple ecosystem for your Galaxy.
          </div>
          <div style={{ marginTop: 28, fontSize: 28, color: "#94A3B8", lineHeight: 1.35 }}>
            DeX on Mac · Screen mirroring · File drop · Clipboard sync
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, fontSize: 20, color: "#94A3B8", fontFamily: "monospace" }}>
          <span style={{ color: "#22D3EE" }}>●</span> FREE · NO CLOUD · NO TRACKING
        </div>
      </div>
    ),
    size,
  );
}
