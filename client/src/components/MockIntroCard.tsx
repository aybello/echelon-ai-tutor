import type { ReactNode } from "react";
import "./MockExamShell.css";

/** Shared presentation. Each exam engine owns grade, timing, access and scoring. */
export function MockIntroCard({ title, badge, accentColor = "#1856c4", accentColor2 = "#123f91", children }: {
  title: ReactNode; badge: ReactNode; accentColor?: string; accentColor2?: string; children: ReactNode;
}) {
  return (
    <div style={{ maxWidth: 600, margin: "0 auto", padding: "48px 20px 80px" }}>
      <div className="mes-intro-card" style={{ background: "#fff", borderRadius: 20, padding: "40px 36px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)", textAlign: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, margin: "0 auto 16px" }}>📝</div>
        <div style={{ display: "inline-block", padding: "4px 14px", borderRadius: 20, background: `${accentColor}18`, color: accentColor, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 12 }}>
          {badge}
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: "#0F172A", margin: "0 0 8px" }}>{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function MockExamStats({ items }: {
  items: readonly { icon: string; label: string; value: ReactNode }[];
}) {
  return (
    <div className="mes-stats-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 28 }}>
      {items.map(({ icon, label, value }) => (
        <div key={label} style={{ padding: "14px 16px", borderRadius: 12, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
          <div aria-hidden="true" style={{ fontSize: 20, marginBottom: 4 }}>{icon}</div>
          <div style={{ fontSize: 10, color: "#5B6B82", fontWeight: 600, marginBottom: 2 }}>{label}</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0F172A" }}>{value}</div>
        </div>
      ))}
    </div>
  );
}
