const guidance: Record<string, string> = {
  adverse:
    "Check the applicable system category, trigger, recipients, deadlines and exemptions. Start required reporting without waiting for a repeat sample or a lab review.",
  disinfection:
    "Confirm the required treatment credit, disinfectant, approved hydraulics and lookup rules for this facility.",
  watermain:
    "Check the repair classification, isolation, sampling and release authority before restoring service.",
  roles:
    "Confirm the designated operator, scope of authority and record duties for this system.",
  wwroles:
    "Check operator responsibilities, approvals, spill procedures and reporting duties for this sewage works.",
};

export function ModuleScope({ sourceIds }: { sourceIds: string[] }) {
  const reminders = sourceIds.filter(id => guidance[id]);
  if (!reminders.length) return null;
  return (
    <aside className="ceu-module-scope" aria-label="Ontario applicability">
      <strong>Ontario practice scenario</strong>
      <p>
        Use current regulations, facility approvals and site procedures for
        operating decisions. {reminders.map(id => guidance[id]).join(" ")}
      </p>
      {sourceIds.includes("adverse") && (
        <a
          href="https://www.ontario.ca/laws/regulation/030170"
          target="_blank"
          rel="noopener noreferrer"
        >
          Check O. Reg. 170/03, Schedule 16 for applicable reporting duties
        </a>
      )}
      {sourceIds.includes("wwroles") && (
        <a
          href="https://www.ontario.ca/laws/regulation/040129"
          target="_blank"
          rel="noopener noreferrer"
        >
          Check O. Reg. 129/04 for wastewater operator duties
        </a>
      )}
    </aside>
  );
}
