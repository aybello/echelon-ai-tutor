/** US emergency reference values, independent of Ontario occupational exposure limits. */
export const H2S_IDLH = "NIOSH IDLH for H₂S = 100 ppm";
export const CHLORINE_IDLH = "NIOSH IDLH for Cl₂ = 10 ppm";

export default function WastewaterSafetyReferences() {
  return (
    <aside aria-label="Ontario safety references" style={{ background: "#FFF7ED", color: "#7C2D12", borderRadius: 10, padding: 16, marginBottom: 16, fontSize: 14 }}>
      <strong>Gas readings alone never authorize entry.</strong> Follow the site’s written plan and permit.
      Check Ontario’s <a className="underline" href="https://www.ontario.ca/laws/regulation/050632">Confined Spaces regulation</a>
      {" "}and <a className="underline" href="https://www.ontario.ca/laws/regulation/900833">occupational exposure rules</a>.
      <p style={{ marginTop: 8 }}>
        The US NIOSH guides for <a className="underline" href="https://www.cdc.gov/niosh/npg/npgd0337.html">hydrogen sulphide</a>
        {" "}and <a className="underline" href="https://www.cdc.gov/niosh/npg/npgd0115.html">chlorine</a>
        {" "}define concentrations immediately dangerous to life or health (IDLH). Harm can occur well below those values.
        Never use them to set alarms or decide when to enter.
      </p>
    </aside>
  );
}
