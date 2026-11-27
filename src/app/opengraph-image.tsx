import { ImageResponse } from "next/og";

export const alt = "NEXORA — Shopping Beyond Ordinary. A demonstration marketplace.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#08090D", color: "#F5F5F7", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: "#F5F5F7", display: "flex", alignItems: "center", justifyContent: "center", color: "#08090D", fontSize: 30, fontWeight: 800 }}>N</div>
          <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1 }}>NEXORA</div>
          <div style={{ marginLeft: "auto", fontSize: 20, color: "#A3FF78", border: "2px solid #A3FF78", borderRadius: 999, padding: "6px 18px" }}>DEMO MARKETPLACE</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 0.9, letterSpacing: -5 }}>THE FUTURE OF</div>
          <div style={{ display: "flex", fontSize: 104, fontWeight: 800, lineHeight: 0.9, letterSpacing: -5 }}>SHOPPING IS<span style={{ color: "#A3FF78", marginLeft: 24 }}>HERE.</span></div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#9295A5" }}>Shopping Beyond Ordinary · No real payments or deliveries</div>
      </div>
    ),
    size,
  );
}
