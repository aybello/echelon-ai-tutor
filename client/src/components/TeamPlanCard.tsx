import type { ComponentPropsWithoutRef } from "react";

/** Shared buyer controls. Regional pages own the plans, limits and copy. */
export function TeamPlanCard(props: Pick<ComponentPropsWithoutRef<"button">, "aria-pressed" | "onClick" | "disabled" | "children">) {
  return <button type="button" className="teams-plan-card" {...props} />;
}

export function TeamQuantityPresets({ label, values, selected, disabled, onChange }: {
  label: string;
  values: readonly number[];
  selected?: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return <div role="group" aria-label={label}>
    {values.map(n => <button key={n} type="button" disabled={disabled}
      aria-pressed={selected === n} onClick={() => onChange(String(n))}>{n}</button>)}
  </div>;
}
