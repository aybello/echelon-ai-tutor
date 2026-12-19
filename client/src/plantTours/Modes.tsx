import { useT } from "@/lib/siteLanguage";
import { filmBase, type Edition } from "./library";

export type ModeProps = {
  edition: Edition;
  onEdition: (edition: Edition) => void;
};

export default function Modes({ edition, onEdition }: ModeProps) {
  const t = useT();
  if (!filmBase) return null;
  const choices = [
    ["cutaway", t("Cutaway films", "Films en coupe"), t("Cutaway", "En coupe")],
    ["original", t("Original films", "Films originaux"), "Original"],
    ["interactive", t("Interactive 3D", "3D interactive"), t("Interactive 3D", "3D interactive")],
  ] as const;
  return (
    <div className="pt-modes" role="group" aria-label={t("Viewing mode", "Mode de visualisation")}>
      {choices.map(([value, label, short]) => (
        <button
          type="button"
          key={value}
          aria-label={label}
          aria-pressed={edition === value}
          onClick={() => {
            if (value !== edition) onEdition(value);
          }}
        >
          <span>{label}</span>
          <b>{short}</b>
        </button>
      ))}
    </div>
  );
}
