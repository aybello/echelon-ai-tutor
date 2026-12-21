import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import type { getOperatorReceipt } from "../../../server/stripe/operatorReceipt";

type Receipt = Awaited<ReturnType<typeof getOperatorReceipt>>;
type Language = "en" | "fr";
const navy = rgb(0.035, 0.13, 0.23);
const teal = rgb(0.0, 0.42, 0.41);
const mint = rgb(0.35, 0.91, 0.8);
const ink = rgb(0.07, 0.14, 0.23);
const slate = rgb(0.28, 0.36, 0.44);
const line = rgb(0.83, 0.88, 0.91);
const white = rgb(1, 1, 1);
const pale = rgb(0.93, 0.98, 0.97);
const clean = (text: string) => text.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").trim();

async function png(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Receipt graphic unavailable");
  return new Uint8Array(await blob.arrayBuffer());
}

// Use the site's own mark, with a text-only letterhead if the image is offline.
async function logo() {
  const image = new Image();
  image.src = "/echelon-logo.webp";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  return png(canvas);
}

/** One Letter page. Only the payment fields are printed, never the private Stripe URL. */
export async function buildOperatorReceiptPdf(receipt: Receipt, language: Language) {
  const fr = language === "fr";
  const tr = (english: string, french: string) => fr ? french : english;
  const money = (cents: number) => {
    const amount = (cents / 100).toFixed(2);
    const code = receipt.currency.toUpperCase();
    return fr ? amount.replace(".", ",") + " " + code : code + " " + amount;
  };
  const date = new Date(receipt.paidAt).toLocaleDateString(fr ? "fr-CA" : "en-CA", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
  const pdf = await PDFDocument.create();
  const title = tr("Payment receipt", "Reçu de paiement");
  pdf.setTitle(title + " | Echelon Institute");
  pdf.setAuthor("Echelon Institute Inc.");
  pdf.setProducer("Echelon Institute");
  pdf.setCreator("Echelon Institute");
  const page = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (value: string, x: number, y: number, size: number, font = regular, color = ink, right = false) =>
    page.drawText(value, { x: right ? x - font.widthOfTextAtSize(value, size) : x, y, font, size, color });
  const rule = (y: number) => page.drawLine({ start: { x: 44, y }, end: { x: 568, y }, thickness: 0.75, color: line });

  // Fit long checkout names and addresses without truncation. Use the device's
  // Unicode fonts for any line not covered by the standard PDF character set.
  async function field(value: string, y: number, size: number, font: PDFFont, maxLines: number, color = ink) {
    const content = clean(value);
    let canvas: HTMLCanvasElement | undefined;
    try { font.encodeText(content); } catch { canvas = document.createElement("canvas"); }
    const ctx = canvas?.getContext("2d");
    const face = (pt: number) => (font === bold ? "bold " : "") + pt + "px sans-serif";
    const measure = (s: string) => ctx ? ctx.measureText(s).width : font.widthOfTextAtSize(s, size);
    const lines: string[] = [];
    for (; size >= 8; size -= 0.5) {
      if (ctx) ctx.font = face(size);
      lines.length = 0;
      let current = "";
      for (const char of content) {
        if (measure(current + char) > 522) {
          const space = current.lastIndexOf(" ");
          const split = space > current.length / 2 ? space : current.length;
          lines.push(current.slice(0, split));
          current = current.slice(split).trimStart();
        }
        current += char;
      }
      lines.push(current);
      if (lines.length <= maxLines) break;
    }
    if (size < 8) throw new Error("Receipt field exceeds page");
    for (const row of lines) {
      if (canvas && ctx) {
        canvas.width = 524 * 4;
        canvas.height = Math.ceil((size + 6) * 4);
        ctx.scale(4, 4);
        ctx.fillStyle = color === slate ? "#475c70" : "#12243b";
        ctx.font = face(size);
        ctx.fillText(row, 0, size);
        const glyphs = await pdf.embedPng(await png(canvas));
        page.drawImage(glyphs, { x: 44, y: y - 6, width: 524, height: size + 6 });
      } else text(row, 44, y, size, font, color);
      y -= size + 3;
    }
    return y;
  }

  page.drawRectangle({ x: 0, y: 696, width: 612, height: 96, color: navy });
  page.drawRectangle({ x: 0, y: 788, width: 612, height: 4, color: mint });
  const mark = await logo().then(bytes => pdf.embedPng(bytes)).catch(() => null);
  if (mark) {
    page.drawRectangle({ x: 44, y: 719, width: 48, height: 48, color: white });
    page.drawImage(mark, { x: 48, y: 724, width: 40, height: 40 * mark.height / mark.width });
  }
  text("Echelon Institute", mark ? 105 : 44, 743, 19, bold, white);
  text(tr("OPERATOR EXAM PREPARATION", "PRÉPARATION AUX EXAMENS"), mark ? 106 : 45, 725, 9, bold, mint);
  page.drawCircle({ x: fr ? 525 : 528, y: 745, size: 4, color: mint });
  text(tr("PAID", "PAYÉ"), 568, 741, 11, bold, white, true);

  text(title, 44, 639, 31, bold, navy);
  text(tr("For employer reimbursement", "Pour une demande de remboursement auprès de l’employeur"), 45, 615, 12, regular, slate);
  rule(588);
  text(tr("PAYMENT DATE (UTC)", "DATE DU PAIEMENT (UTC)"), 44, 559, 9, bold, teal);
  text(date, 44, 537, 13, bold);
  text(tr("RECEIPT NUMBER", "NUMÉRO DU REÇU"), 568, 559, 9, bold, teal, true);
  const refSize = Math.min(13, 310 / bold.widthOfTextAtSize(receipt.receiptNumber, 1));
  text(receipt.receiptNumber, 568, 537, refSize, bold, ink, true);
  text(tr("PAID BY", "PAYÉ PAR"), 44, 496, 9, bold, teal);
  const name = receipt.payerName && clean(receipt.payerName);
  const next = name ? await field(name, 474, 14, bold, 2) : 474;
  await field(receipt.payerEmail, next - (name ? 2 : 0), 11, regular, 4, slate);
  rule(383);
  text(tr("PURCHASE", "ACHAT"), 44, 354, 9, bold, teal);
  await field(receipt.course, 330, 15, bold, 2);

  const amountRow = (label: string, amount: string, y: number) => {
    text(label, 44, y, 12, regular, slate);
    text(amount, 568, y, 12, regular, ink, true);
  };
  amountRow(tr("Subtotal", "Sous-total"), money(receipt.subtotal), 270);
  if (receipt.discount) amountRow(tr("Discount", "Réduction"), "- " + money(receipt.discount), 242);
  amountRow(tr("Sales tax", "Taxes de vente"), money(receipt.tax), 214);
  page.drawRectangle({ x: 44, y: 127, width: 524, height: 62, color: pale });
  page.drawRectangle({ x: 44, y: 127, width: 4, height: 62, color: teal });
  text(tr("Total paid", "Total payé"), 62, 152, 15, bold, teal);
  text(money(receipt.total), 550, 151, 21, bold, teal, true);

  text(tr("This receipt confirms payment for exam preparation. It does not certify course completion.",
    "Ce reçu confirme le paiement de la préparation à un examen. Il ne certifie pas la réussite du cours."),
    44, 92, 10, regular, slate);
  rule(67);
  text("Echelon Institute Inc.", 44, 42, 10, bold, navy);
  text("abello@echeloninstitute.ca", 568, 42, 10, regular, slate, true);
  return pdf.save();
}
