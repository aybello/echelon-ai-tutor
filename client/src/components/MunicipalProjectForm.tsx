import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { partnershipInquirySchema, type PartnershipInquiryInput } from "@shared/partnershipInquiry";

interface Props {
  projectType: string;
  onProjectTypeChange: (type: string) => void;
  options: { id: string; label: string }[];
}

function focusReceipt(node: HTMLParagraphElement | null) {
  node?.focus();
}

export default function MunicipalProjectForm({ projectType, onProjectTypeChange, options }: Props) {
  const t = useT();
  const errorId = useId();
  const inquiry = trpc.contact.partnership.useMutation({ retry: false });
  const sending = useRef(false);
  const lastAttempt = useRef<{ draft: string; input: PartnershipInquiryInput } | null>(null);
  const [receipt, setReceipt] = useState<{ id: number; project: string } | null>(null);
  const project = options.find(option => option.id === projectType);
  const prefix = project ? `Municipal project — ${project.label} (${project.id})\n\n` : "";
  const maxLength = 2000 - prefix.length;
  const errors = {
    name: t("Enter your full name.", "Entrez votre nom complet."),
    email: t("Enter a valid work email.", "Entrez une adresse courriel professionnelle valide."),
    organization: t("Enter your municipality or utility.", "Indiquez votre municipalité ou votre service public."),
    projectType: t("Choose a project type.", "Choisissez un type de projet."),
    message: t(
      `Use 10 to ${maxLength} characters for your project details.`,
      `Décrivez votre projet en 10 à ${maxLength} caractères.`
    ),
    invalid: t("Check the form and try again.", "Vérifiez le formulaire et réessayez."),
    retry: t(
      "We couldn’t confirm receipt. Your details are still here. Please try again.",
      "Nous n’avons pas pu confirmer la réception. Vos renseignements sont conservés. Veuillez réessayer."
    ),
  };
  type ErrorKey = keyof typeof errors;
  const [error, setError] = useState<ErrorKey | null>(null);
  const field = (name: ErrorKey) => ({
    name,
    required: true,
    disabled: inquiry.isPending,
    "aria-invalid": error === name,
    "aria-describedby": error === name ? errorId : undefined,
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || inquiry.isPending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const details = value("message");
    const fields = { name: value("name"), email: value("email"), organization: value("organization") };
    const invalid = (key: ErrorKey) => {
      setError(key);
      const control = form.elements.namedItem(key);
      if (control instanceof HTMLElement) control.focus();
    };
    if (!project) return invalid("projectType");
    if (data.get("website")) return invalid("invalid");

    // Keep the exact original payload on a retry, even if the display language changed.
    const draft = JSON.stringify([fields, project.id, details]);
    const input =
      lastAttempt.current?.draft === draft
        ? lastAttempt.current.input
        : {
            ...fields,
            requestKey: crypto.randomUUID(),
            partnershipType: "Municipal Utility" as const,
            message: prefix + details,
            website: "",
          };
    const parsed = partnershipInquirySchema.safeParse(input);
    if (!parsed.success) {
      const key = parsed.error.issues[0].path[0];
      return invalid(
        key === "name" || key === "email" || key === "organization" || key === "message" ? key : "invalid"
      );
    }
    if (details.length < 10) return invalid("message");

    sending.current = true;
    lastAttempt.current = { draft, input };
    setError(null);
    try {
      const result = await inquiry.mutateAsync(parsed.data);
      if (!result?.success || !result.receiptId) return setError("retry");
      lastAttempt.current = null;
      setReceipt({ id: result.receiptId, project: project.label });
    } catch (cause) {
      const code = (cause as { data?: { code?: string } })?.data?.code;
      if (code === "CONFLICT" || code === "BAD_REQUEST") lastAttempt.current = null;
      setError(code === "BAD_REQUEST" ? "invalid" : "retry");
    } finally {
      sending.current = false;
    }
  }

  if (receipt)
    return (
      <div className="ms-success">
        <p role="status" tabIndex={-1} ref={focusReceipt}>
          <strong>{t(`Inquiry #${receipt.id} received`, `Demande nº ${receipt.id} reçue`)}</strong>
          {" · "}
          {receipt.project}
        </p>
        <button type="button" onClick={() => setReceipt(null)}>
          {t("Send another inquiry", "Envoyer une autre demande")}
        </button>
      </div>
    );

  return (
    <form
      className="ms-form"
      noValidate
      aria-busy={inquiry.isPending}
      onSubmit={submit}
      onChange={() => setError(null)}
    >
      <label hidden aria-hidden="true">
        {t("Website", "Site Web")} <input name="website" tabIndex={-1} autoComplete="off" maxLength={200} />
      </label>
      <div className="ms-pair">
        <label className="ms-field">
          <span>{t("Full name", "Nom complet")}</span>
          <input {...field("name")} autoComplete="name" maxLength={100} />
        </label>
        <label className="ms-field">
          <span>{t("Work email", "Courriel professionnel")}</span>
          <input {...field("email")} type="email" autoComplete="email" maxLength={320} />
        </label>
      </div>
      <label className="ms-field">
        <span>{t("Municipality or utility", "Municipalité ou service public")}</span>
        <input {...field("organization")} autoComplete="organization" maxLength={128} />
      </label>
      <label className="ms-field">
        <span>{t("Project type", "Type de projet")}</span>
        <select
          {...field("projectType")}
          value={project?.id ?? ""}
          onChange={e => onProjectTypeChange(e.target.value)}
        >
          {!project && (
            <option value="" disabled>
              {t("Choose a project type", "Choisissez un type de projet")}
            </option>
          )}
          {options.map(option => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="ms-field">
        <span>{t("Project details", "Détails du projet")}</span>
        <textarea
          {...field("message")}
          minLength={10}
          maxLength={maxLength}
          rows={4}
          placeholder={t(
            "What do you need help with, and when?",
            "De quelle aide avez-vous besoin et pour quand ?"
          )}
        />
      </label>
      {error && (
        <p className="ms-error" id={errorId} role="alert">
          {errors[error]}
        </p>
      )}
      <button className="ms-submit" disabled={inquiry.isPending} type="submit">
        {inquiry.isPending ? t("Sending…", "Envoi…") : t("Send inquiry", "Envoyer la demande")}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
