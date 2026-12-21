import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "wouter";
import { BadgeCheck, Gift, Mail } from "lucide-react";
import { watchIdentityChanges } from "@shared/identityChange";
import { REFERRAL_DISCOUNT_CENTS } from "@shared/referral";
import { captureReferral, forgetReferral } from "@/lib/referralOffer";
import { useSiteLanguage } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { ReferralContext, offerDescription, offerDisclosure, type OfferStatus } from "./ReferralCheckout";
import "./ReferralOffer.css";

function VerifyOffer({ code, fr, close, verified, reject }: {
  code: string;
  fr: boolean;
  close: () => void;
  verified: () => void;
  reject: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const request = trpc.referral.requestCode.useMutation({ gcTime: 0, retry: false });
  const verify = trpc.referral.verifyCode.useMutation({ gcTime: 0, retry: false });
  const pending = request.isPending || verify.isPending;
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    dialog.current?.querySelector("input")?.focus();
  }, [sent]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError("");
    function onError(reason: { data?: { code?: string } | null }) {
      if (reason.data?.code === "PRECONDITION_FAILED") return reject();
      if (reason.data?.code === "TOO_MANY_REQUESTS") {
        setError(fr ? "Trop de tentatives. Réessayez plus tard." : "Too many attempts. Please wait before trying again.");
      } else if (sent && reason.data?.code === "UNAUTHORIZED") {
        setError(fr ? "Code invalide ou expiré. Vérifiez-le ou demandez-en un autre." : "This code is invalid or expired. Check it or request another.");
      } else {
        setError(fr ? "Vérification indisponible. Veuillez réessayer." : "Verification is unavailable. Please try again.");
      }
    }
    const input = { code, email: email.trim() };
    if (!sent) {
      request.mutate({ ...input, locale: fr ? "fr" : "en" }, { onSuccess: () => setSent(true), onError });
    } else {
      verify.mutate({ ...input, otp }, { onSuccess: verified, onError });
    }
  }

  return (
    <dialog className="referral-dialog" aria-labelledby="referral-title" ref={dialog} onCancel={close} lang={fr ? "fr" : "en"}>
      <form onSubmit={submit}>
        <Mail size={24} aria-hidden="true" />
        <h2 id="referral-title">{fr ? "Vérifiez votre courriel" : "Verify your email"}</h2>
        <p>{sent
          ? (fr ? `Entrez le code envoyé à ${email}.` : `Enter the code sent to ${email}.`)
          : (fr ? "Nous enverrons un code à l’adresse que vous utiliserez pour l’achat. Ce code sert uniquement à vérifier votre admissibilité au rabais." : "We’ll send a code to the email you’ll use at checkout. This only verifies your eligibility for the discount.")}</p>
        {sent ? (
          <label>{fr ? "Code à six chiffres" : "Six-digit code"}
            <input key="otp" autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6}
              value={otp} onChange={event => setOtp(event.target.value)} />
          </label>
        ) : (
          <label>{fr ? "Courriel pour l’achat" : "Checkout email"}
            <input key="email" type="email" required maxLength={254} autoComplete="email" value={email}
              onChange={event => setEmail(event.target.value)} />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="referral-primary" disabled={pending} type="submit">
          {pending ? (fr ? "Un instant…" : "One moment…") : sent ? (fr ? "Vérifier le code" : "Verify code") : (fr ? "Envoyer le code" : "Send code")}
        </button>
        {sent && <button type="button" disabled={pending} onClick={() => { setSent(false); setOtp(""); setError(""); }}>
          {fr ? "Changer de courriel ou renvoyer le code" : "Change email or request a new code"}
        </button>}
        <button type="button" onClick={close}>{fr ? "Annuler" : "Cancel"}</button>
      </form>
    </dialog>
  );
}

/** One check per invitation, shared across the entire catalogue. Never re-key
 * the page when eligibility changes. An in-progress course must stay mounted. */
export function ReferralOffer({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const fr = useSiteLanguage().language === "fr";
  const [code, setCode] = useState(captureReferral);
  const [status, setStatus] = useState<OfferStatus>("checking");
  const [verification, setVerification] = useState<boolean | null>(null);
  const [revision, setRevision] = useState(0);
  const verifiedCode = useRef<string | null>(null);
  const { mutate: check } = trpc.referral.check.useMutation({ gcTime: 0, retry: false });
  const dismiss = trpc.referral.dismiss.useMutation({ gcTime: 0, retry: false });
  function remove() {
    if (code) dismiss.mutate();
    forgetReferral();
    setVerification(null);
    verifiedCode.current = null;
    setCode(null);
  }
  function retry() {
    setVerification(null);
    setStatus("checking");
    setRevision(current => current + 1);
  }

  useEffect(() => {
    function receive() {
      if (!window.location.hash.startsWith("#ref=")) return;
      setCode(captureReferral());
      retry();
    }
    window.addEventListener("hashchange", receive);
    return () => window.removeEventListener("hashchange", receive);
  }, []);
  useEffect(() => {
    if (location === "/purchase-success" && code) remove();
  }, [location, code]);
  useEffect(() => {
    if (!code) return;
    return watchIdentityChanges(retry);
  }, [code]);
  useEffect(() => {
    if (!code) return;
    let current = true;
    const justVerified = verifiedCode.current === code;
    verifiedCode.current = null;
    check({ code }, {
      onSuccess: result => {
        if (current) setStatus(justVerified && result.status === "sign_in" ? "cookies" : result.status);
      },
      onError: () => { if (current) setStatus("failed"); },
    });
    return () => { current = false; };
  }, [code, check, revision]);

  const active = status === "available" || status === "sign_in";
  const discount = REFERRAL_DISCOUNT_CENTS / 100;
  const ShowIcon = status === "available" ? BadgeCheck : Gift;
  return (
    <ReferralContext.Provider value={code ? { code, status, remove, retry, verify: setVerification, report: setStatus } : null}>
      {code && ["/", "/us", "/quebec"].includes(location) && (
        <aside className="referral-banner" aria-live="polite">
          <ShowIcon size={24} aria-hidden="true" />
          <div>
            {active && <strong>{fr ? `Économisez ${discount} $ sur votre premier accès individuel` : `Save $${discount} on your first individual exam pass`}</strong>}
            <p>{active ? offerDisclosure(fr) : offerDescription(status, fr)}</p>
          </div>
          <div className="referral-actions">
            {status === "sign_in" && <button type="button" className="referral-primary" onClick={() => setVerification(fr)}>
              {fr ? "Vérifier mon courriel" : "Verify my email"}
            </button>}
            {status === "available" && <strong>{fr ? "Rabais appliqué" : "Discount applied"}</strong>}
            {(status === "failed" || status === "pending" || status === "cookies") && <button type="button" onClick={retry}>{fr ? "Réessayer" : "Try again"}</button>}
            <button type="button" onClick={remove}>{fr ? "Retirer l’offre" : "Remove offer"}</button>
          </div>
        </aside>
      )}
      {children}
      {code && verification !== null && (
        <VerifyOffer key={code} code={code} fr={verification} close={() => setVerification(null)}
          verified={() => { verifiedCode.current = code; retry(); }} reject={() => { setVerification(null); setStatus("ineligible"); }} />
      )}
    </ReferralContext.Provider>
  );
}
