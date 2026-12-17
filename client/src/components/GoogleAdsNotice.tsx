import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useT } from "@/lib/siteLanguage";
import { ADS_CHOICE_EVENT, ADS_CHOICE_KEY, adsMeasurement, readAdsChoice, setAdsChoice, type AdsChoice } from "@/lib/googleAds";

function useAdsChoice() {
  const [choice, setChoice] = useState<AdsChoice>(() => readAdsChoice(window));
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = () => setChoice(readAdsChoice(window));
    const onStorage = (event: StorageEvent) => {
      if (event.key !== ADS_CHOICE_KEY && event.key !== null) return;
      // Another tab's refusal must stop a vendor already loaded in this tab.
      if (readAdsChoice(window) === "denied") window.location.reload();
      else { refresh(); adsMeasurement()?.update(); }
    };
    window.addEventListener(ADS_CHOICE_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(ADS_CHOICE_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const choose = (value: Exclude<AdsChoice, null>) => {
    setError(!setAdsChoice(value));
    setChoice(readAdsChoice(window));
  };
  return { choice, choose, error };
}

const buttonStyle = {
  minHeight: 44, padding: "9px 14px", borderRadius: 8,
  border: "1px solid #CBD5E1", background: "#fff", color: "#0F172A",
  font: "inherit", fontWeight: 600, fontSize: 12, cursor: "pointer",
};

/** Runs the shared measurement lifecycle without rendering a prompt or notice. */
export default function GoogleAdsMeasurement() {
  const [path] = useLocation();
  const { choice } = useAdsChoice();
  useEffect(() => { adsMeasurement()?.update(); }, [path, choice]);
  return null;
}

export function PrivacyAdsControls() {
  const { choice, choose, error } = useAdsChoice();
  const t = useT();
  const browserOptOut = window.navigator.globalPrivacyControl || window.navigator.doNotTrack === "1";
  return (
    <div id="advertising-measurement" style={{ scrollMarginTop: 90 }}>
      <p role="status">{t("Google Ads measurement is", "La mesure Google Ads est")} <strong>{choice === "denied" ? t("off", "désactivée") : t("enabled with regional cookie limits", "activée, avec des limites de témoins selon la région")}</strong>.{browserOptOut ? t(" Your browser sends a privacy opt-out signal, which we respect.", " Votre navigateur envoie un signal de refus, que nous respectons.") : t(" You can turn measurement off here without affecting course access.", " Vous pouvez désactiver la mesure ici sans perdre l'accès à vos cours.")}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" style={buttonStyle} onClick={() => choose("denied")}>{t("Turn ad measurement off", "Désactiver la mesure publicitaire")}</button>
        <button type="button" disabled={Boolean(browserOptOut)} style={{ ...buttonStyle, opacity: browserOptOut ? 0.5 : 1 }} onClick={() => choose("allowed")}>{t("Turn ad measurement on", "Activer la mesure publicitaire")}</button>
      </div>
      {error && <p role="alert">{t("Your browser could not save this change. Use your browser's privacy controls to block Google advertising requests.", "Votre navigateur n'a pas pu enregistrer ce changement. Utilisez les paramètres de confidentialité de votre navigateur pour bloquer les requêtes publicitaires de Google.")}</p>}
    </div>
  );
}
