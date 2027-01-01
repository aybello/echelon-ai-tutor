/**
 * PhoneCollectionModal — mandatory phone number collection.
 * Shown outside candidate assessments when an authenticated account lacks a phone number.
 * Cannot be dismissed — the user must submit a valid phone number to proceed.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";

import { useRoute } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

// Recruitment uses the verified invitation identity. An unrelated account
// prompt must never cover a running exam, including a resumed invitation.
// The normal account requirement returns as soon as the candidate leaves.
export function PhoneGate() {
  const [candidate] = useRoute("/recruitment/:assignmentId");
  const { user, loading } = useAuth();
  const utils = trpc.useUtils();
  if (candidate || loading || !user || user.phone) return null;
  return <PhoneCollectionModal onComplete={() => utils.auth.me.invalidate()} />;
}

interface Props {
  onComplete: () => void;
}

export default function PhoneCollectionModal({ onComplete }: Props) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const utils = trpc.useUtils();

  const updatePhone = trpc.auth.updatePhone.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
      onComplete();
    },
    onError: (err) => {
      setError(err.message || "Something went wrong. Please try again.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cleaned = phone.replace(/\s/g, "");
    if (cleaned.length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }
    updatePhone.mutate({ phone: cleaned });
  };

  return (
    /* Full-screen overlay — no click-outside dismiss */
    <>
    <style>{`
      @media (max-width: 480px) {
        .pcm-card { padding: 28px 20px !important; border-radius: 16px !important; }
        .pcm-overlay { align-items: flex-end !important; padding: 0 !important; }
        .pcm-card-wrap { border-radius: 20px 20px 0 0 !important; max-width: 100% !important; width: 100% !important; }
      }
    `}</style>
    <div
      className="pcm-overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(15, 23, 42, 0.85)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        fontFamily: "'Sora', sans-serif",
      }}
    >
      <div
        className="pcm-card-wrap"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pcm-title"
        style={{
          background: "#1E293B",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 20,
          padding: "40px 36px",
          width: "100%",
          maxWidth: 420,
          boxShadow: "0 24px 64px rgba(0,0,0,0.5)",
        }}
      >
        {/* Icon */}
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "linear-gradient(135deg, #1D4ED8, #1757B8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 26,
            marginBottom: 20,
          }}
        >
          📱
        </div>

        {/* Heading */}
        <h2
          id="pcm-title"
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: "#F1F5F9",
            margin: "0 0 8px",
          }}
        >
          One quick step
        </h2>
        <p
          style={{
            fontSize: 14,
            color: "#5B6B82",
            margin: "0 0 28px",
            lineHeight: 1.6,
          }}
        >
          We need your phone number to send you important updates about your
          course access and exam prep resources.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <label
            htmlFor="pcm-phone"
            style={{
              display: "block",
              fontSize: 12,
              fontWeight: 700,
              color: "#5B6B82",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            Phone Number
          </label>
          <input
            id="pcm-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setError("");
            }}
            placeholder="+1 (416) 555-0100"
            autoFocus
            required
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: 12,
              border: error
                ? "1.5px solid #F87171"
                : "1.5px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.05)",
              color: "#F1F5F9",
              fontSize: 15,
              fontFamily: "inherit",
              outline: "none",
              boxSizing: "border-box",
              transition: "border-color 0.15s",
            }}
            onFocus={(e) =>
              (e.currentTarget.style.borderColor = "rgba(56,189,248,0.6)")
            }
            onBlur={(e) =>
              (e.currentTarget.style.borderColor = error
                ? "#F87171"
                : "rgba(255,255,255,0.12)")
            }
          />

          {error && (
            <p
              style={{
                fontSize: 12,
                color: "#F87171",
                margin: "8px 0 0",
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={updatePhone.isPending || phone.trim().length < 7}
            style={{
              marginTop: 20,
              width: "100%",
              padding: "14px",
              borderRadius: 12,
              border: "none",
              background:
                updatePhone.isPending || phone.trim().length < 7
                  ? "#334155"
                  : "linear-gradient(135deg, #1D4ED8, #1757B8)",
              color:
                updatePhone.isPending || phone.trim().length < 7
                  ? "#64748B"
                  : "#fff",
              fontSize: 15,
              fontWeight: 700,
              cursor:
                updatePhone.isPending || phone.trim().length < 7
                  ? "not-allowed"
                  : "pointer",
              fontFamily: "inherit",
              transition: "all 0.15s",
            }}
          >
            {updatePhone.isPending ? "Saving..." : "Continue →"}
          </button>
        </form>

        <p
          style={{
            fontSize: 11,
            color: "#475569",
            marginTop: 16,
            textAlign: "center",
            lineHeight: 1.5,
          }}
        >
          Your number is kept private and only used for account communications.
        </p>
      </div>
    </div>
    </>
  );
}
