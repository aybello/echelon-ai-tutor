import type { ReactNode } from "react";

export const LEGAL_LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="public-legal-section" style={{ marginBottom: 32, background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: "24px 28px" }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, color: "#0F172A", margin: "0 0 14px" }}>{title}</h2>
      <div style={{ fontSize: 14, color: "#475569", lineHeight: 1.8 }}>
        {children}
      </div>
    </div>
  );
}

export function LegalHeader({ title, updated }: { title: string; updated: string }) {
  return (
    <div className="public-legal-header" style={{ textAlign: "center", marginBottom: 48 }}>
      <img src={LEGAL_LOGO_URL} alt="Echelon Institute" style={{ height: 48, width: "auto", marginBottom: 20 }} />
      <h1 style={{ fontSize: 30, fontWeight: 900, color: "#0F172A", margin: "0 0 10px", letterSpacing: "-0.02em" }}>{title}</h1>
      <p style={{ fontSize: 14, color: "#94A3B8", margin: 0 }}>{updated}</p>
    </div>
  );
}
