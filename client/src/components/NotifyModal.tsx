// NotifyModal — email capture modal for upcoming courses
// Shows a simple email input, submits to waitlist.join tRPC procedure

import * as Dialog from "@radix-ui/react-dialog";
import { type FormEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";

interface NotifyModalProps {
  courseCode: string;
  courseTitle: string;
  onClose: () => void;
}

export default function NotifyModal({ courseCode, courseTitle, onClose }: NotifyModalProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const emailId = useId();
  const errorId = `${emailId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const composingRef = useRef(false);
  const compositionEndedAtRef = useRef(-Infinity);

  const joinWaitlist = trpc.waitlist.join.useMutation({
    onSuccess: (data) => {
      if (data.alreadyRegistered) {
        setAlreadyRegistered(true);
      }
      setSubmitted(true);
    },
    onError: (err) => {
      setError(err.message || "Something went wrong. Please try again.");
    },
  });

  useLayoutEffect(() => {
    if (submitted) doneRef.current?.focus();
    else if (joinWaitlist.isPending &&
      (document.activeElement === submitRef.current || document.activeElement === document.body)) {
      // Chromium blurs a focused button when it becomes disabled.
      inputRef.current?.focus();
    }
  }, [submitted, joinWaitlist.isPending]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setEmailInvalid(false);
    if (!email.trim()) {
      setError("Please enter your email address.");
      setEmailInvalid(true);
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      setEmailInvalid(true);
      return;
    }
    joinWaitlist.mutate({ email: email.trim(), courseCode, courseTitle });
  };

  return (
    <Dialog.Root open modal onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay
          style={{
            position: "fixed", inset: 0, zIndex: 1000,
            background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
            display: "flex", padding: "20px", boxSizing: "border-box",
            height: "100dvh", overflowY: "auto",
          }}
        >
          <Dialog.Content
            aria-modal="true"
            onOpenAutoFocus={(event) => {
              // There is no Dialog.Trigger: capture focus before moving it into the card.
              const active = document.activeElement;
              if (!openerRef.current && active instanceof HTMLElement) openerRef.current = active;
              if (inputRef.current) {
                event.preventDefault();
                inputRef.current.focus();
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const opener = openerRef.current;
              if (opener?.isConnected) opener.focus({ preventScroll: true });
            }}
            onEscapeKeyDown={(event) => {
              if (event.isComposing || (!submitted && (composingRef.current ||
                performance.now() - compositionEndedAtRef.current < 100))) {
                event.preventDefault();
                compositionEndedAtRef.current = -Infinity;
              }
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff", borderRadius: 20, padding: "36px 32px",
              maxWidth: 420, width: "100%", minWidth: 0, boxSizing: "border-box",
              margin: "auto", maxHeight: "100%", overflowY: "auto", overflowWrap: "anywhere",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
              animation: "popIn 0.2s ease both",
              fontFamily: "'Sora', sans-serif",
            }}
          >
            <style>{`@keyframes popIn { from{transform:scale(0.92);opacity:0} to{transform:scale(1);opacity:1} }`}</style>

            {submitted ? (
              <div style={{ textAlign: "center" }}>
                <div aria-hidden="true" style={{ fontSize: 48, marginBottom: 16 }}>
                  {alreadyRegistered ? "✅" : "🎉"}
                </div>
                <Dialog.Title
                  style={{ fontSize: 20, fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}
                >
                  {alreadyRegistered ? "Already on the list!" : "You're on the list!"}
                </Dialog.Title>
                <Dialog.Description style={{ fontSize: 14, color: "#64748B", lineHeight: 1.6, margin: "0 0 24px" }}>
                  {alreadyRegistered
                    ? `${email} is already registered for ${courseTitle}. We'll notify you as soon as it launches.`
                    : `We'll email ${email} as soon as ${courseTitle} is available. Stay tuned!`}
                </Dialog.Description>
                <Dialog.Close
                  ref={doneRef}
                  type="button"
                  style={{
                    padding: "10px 28px", borderRadius: 10, border: "none",
                    background: "linear-gradient(135deg, #1D4ED8, #1757B8)",
                    color: "#fff", fontSize: 14, fontWeight: 700,
                    cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  Done
                </Dialog.Close>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 20 }}>
                  <div style={{
                    display: "inline-flex", alignItems: "center", gap: 8,
                    background: "#EDE9FE", borderRadius: 8, padding: "4px 10px",
                    fontSize: 11, fontWeight: 700, color: "#6D28D9", marginBottom: 12,
                  }}>
                    🔔 Coming Soon
                  </div>
                  <Dialog.Title style={{ fontSize: 20, fontWeight: 800, color: "#0F172A", margin: "0 0 6px" }}>
                    Notify me when available
                  </Dialog.Title>
                  <Dialog.Description style={{ fontSize: 13, color: "#64748B", margin: 0, lineHeight: 1.6 }}>
                    Be the first to know when <strong>{courseTitle}</strong> launches. No spam — one email when it's ready.
                  </Dialog.Description>
                </div>

                <form onSubmit={handleSubmit}>
                  <div style={{ marginBottom: 12 }}>
                    <label htmlFor={emailId} style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
                      Email address
                    </label>
                    <input
                      ref={inputRef}
                      id={emailId}
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(""); setEmailInvalid(false); }}
                      placeholder="you@example.com"
                      aria-invalid={emailInvalid}
                      aria-describedby={error ? errorId : undefined}
                      onCompositionStart={() => { composingRef.current = true; }}
                      onCompositionEnd={() => {
                        composingRef.current = false;
                        compositionEndedAtRef.current = performance.now();
                      }}
                      style={{
                        width: "100%", padding: "10px 14px", borderRadius: 10,
                        border: error ? "1.5px solid #EF4444" : "1.5px solid #E2E8F0",
                        fontSize: 14, fontFamily: "inherit",
                        boxSizing: "border-box", color: "#0F172A",
                        transition: "border-color 0.15s",
                      }}
                      onFocus={(e) => { if (!error) e.currentTarget.style.borderColor = "#1D4ED8"; }}
                      onBlur={(e) => {
                        composingRef.current = false;
                        if (!error) e.currentTarget.style.borderColor = "#E2E8F0";
                      }}
                    />
                    {error && (
                      <p id={errorId} role="alert" style={{ fontSize: 12, color: "#B91C1C", margin: "4px 0 0", fontWeight: 500 }}>
                        {error}
                      </p>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
                    <Dialog.Close
                      type="button"
                      style={{
                        flex: 1, padding: "10px", borderRadius: 10,
                        border: "1.5px solid #E2E8F0", background: "transparent",
                        color: "#64748B", fontSize: 13, fontWeight: 600,
                        cursor: "pointer", fontFamily: "inherit",
                      }}
                    >
                      Cancel
                    </Dialog.Close>
                    <button
                      ref={submitRef}
                      type="submit"
                      disabled={joinWaitlist.isPending}
                      style={{
                        flex: 2, padding: "10px", borderRadius: 10, border: "none",
                        background: joinWaitlist.isPending
                          ? "#94A3B8"
                          : "linear-gradient(135deg, #1D4ED8, #1757B8)",
                        color: "#fff", fontSize: 13, fontWeight: 700,
                        cursor: joinWaitlist.isPending ? "not-allowed" : "pointer",
                        fontFamily: "inherit", transition: "opacity 0.15s",
                      }}
                    >
                      {joinWaitlist.isPending ? "Sending…" : "Notify Me →"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
