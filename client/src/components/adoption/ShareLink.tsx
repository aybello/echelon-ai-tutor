import { useId, useState } from "react";
import { Copy, Mail, MessageCircle, QrCode, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useT } from "@/lib/siteLanguage";
import { siteForHostname } from "@shared/sitePolicy";
import { REFERRAL_CODE_PATTERN } from "@shared/referral";

type ShareProps = { url: string; title: string; message: string; copyMessage?: boolean };

// Accept only a deliberately constructed public URL or a purpose-specific invitation.
// Never forward the dashboard's query string, account identifiers or checkout tokens.
export function isShareableLink(value: string, origin?: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || (value !== url.href && value !== url.origin)) return false;
    const publicSite = siteForHostname(url.hostname)?.origin === url.origin;
    if (!publicSite && !(url.origin === origin && /^https?:$/.test(url.protocol))) return false;
    if (url.pathname === "/community") return /^#crew=[A-Za-z0-9_-]{43}$/.test(url.hash);
    if (url.pathname === "/" || url.pathname === "/us") {
      return !url.hash || (url.hash.startsWith("#ref=") && REFERRAL_CODE_PATTERN.test(url.hash.slice(5)));
    }
    return !url.hash && ["/crew-challenge", "/equipment-lab/centrifugal-pump"].includes(url.pathname);
  } catch {
    return false;
  }
}

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-sm font-semibold leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const secondary = button + " border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50";

export function ShareLink(props: ShareProps) {
  const tr = useT();
  if (!isShareableLink(props.url, typeof window === "undefined" ? undefined : window.location.origin)) {
    return <p role="alert" className="text-sm text-amber-900">{tr("This link can’t be shared.", "Ce lien ne peut pas être partagé.")}</p>;
  }
  // A rotated invitation must remove its old QR code and any manual-copy fallback.
  return <ShareActions key={props.url} {...props} />;
}

function ShareActions({ url, title, message, copyMessage }: ShareProps) {
  const tr = useT();
  const qrId = useId();
  const [qr, setQr] = useState(false);
  const [notice, setNotice] = useState<"copied" | "manual" | "unavailable" | null>(null);
  const body = message + "\n" + url;
  const copyValue = copyMessage ? body : url;
  const copyLabel = copyMessage ? tr("Copy message", "Copier le message") : tr("Copy link", "Copier le lien");

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue);
      setNotice("copied");
    } catch {
      setNotice("manual");
    }
  }

  async function share() {
    setNotice(null);
    try {
      await navigator.share({ title, text: message, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setNotice("unavailable");
    }
  }

  return (
    <div className="min-w-0 text-left" role="group" aria-label={title}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={button + " border-blue-700 bg-blue-700 text-white hover:bg-blue-800"}>
          <Copy size={16} aria-hidden />{copyLabel}
        </button>
        {typeof navigator !== "undefined" && typeof navigator.share === "function" &&
          <button type="button" onClick={share} className={secondary}>
            <Share2 size={16} aria-hidden />{tr("Share", "Partager")}
          </button>}
        <button type="button" className={secondary}
          onClick={() => window.open("https://wa.me/?text=" + encodeURIComponent(body), "_blank", "noopener,noreferrer")}>
          <MessageCircle size={16} aria-hidden />WhatsApp
        </button>
        <a href={"mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body)}
          referrerPolicy="no-referrer" className={secondary}>
          <Mail size={16} aria-hidden />{tr("Email", "Courriel")}
        </a>
        <button type="button" onClick={() => setQr(open => !open)} aria-expanded={qr} aria-controls={qrId} className={secondary}>
          <QrCode size={16} aria-hidden />{tr("QR code", "Code QR")}
        </button>
      </div>
      <p role="status" className="text-sm text-slate-700 empty:hidden mt-2">
        {notice === "copied" && tr("Copied to clipboard.", "Copié dans le presse-papiers.")}
        {notice === "manual" && tr("Select and copy the text below.", "Sélectionnez et copiez le texte ci-dessous.")}
        {notice === "unavailable" && tr("Sharing is unavailable. Try copying instead.", "Partage indisponible. Essayez de copier le texte.")}
      </p>
      {notice === "manual" &&
        <textarea value={copyValue} rows={copyMessage ? 4 : 2} readOnly onFocus={event => event.currentTarget.select()}
          aria-label={copyLabel} className="mt-3 block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900" />}
      <div id={qrId} hidden={!qr}>
        {qr && <figure className="mt-3 w-fit max-w-full rounded-xl border border-slate-200 bg-white p-3 text-center">
          <QRCodeSVG value={url} size={216} level="M" marginSize={4} role="img" aria-label={title}
            className="mx-auto h-auto max-w-full" />
          <figcaption className="text-sm text-slate-600">{tr("Scan to open the link", "Balayez pour ouvrir le lien")}</figcaption>
        </figure>}
      </div>
    </div>
  );
}
