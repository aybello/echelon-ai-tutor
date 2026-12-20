import { useState } from "react";

export default function WaterModel({ distribution }: { distribution: boolean }) {
  const [depth, setDepth] = useState(10);
  const level = 116 - depth * 5;
  const head = 80 + depth;
  const minutes = 2000 * depth * 7.48 / 500;
  return <section className="water-model" aria-labelledby="model-heading">
    <span className="us-kicker">Interactive example</span>
    <h2 id="model-heading">{distribution ? "Static pressure" : "Theoretical detention time"}</h2>
    <svg viewBox="0 0 336 172" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="water-fill" x2="0" y2="1">
          <stop stopColor="#7ee4e0" /><stop offset="1" stopColor="#2396d5" />
        </linearGradient>
      </defs>
      <path d="M10 155H326M24 162H76M228 162H312" stroke="#acc8de" strokeWidth="2" />
      <path d="M54 115V153M161 115V153" stroke="#809db9" strokeWidth="12"/>
      <path d="M107 116V143H291" fill="none" stroke="#365b7f" strokeWidth="14" strokeLinejoin="round" />
      <path d="M107 116V143H291" fill="none" stroke="#51c5df" strokeWidth="6" strokeLinejoin="round" />
      <rect x="22" y="17" width="171" height="99" rx="7" fill="white" />
      <path d={`M22 ${level}h171V110q0 6-6 6H28q-6 0-6-6Z`} fill="url(#water-fill)" />
      <path d={`M22 ${level}h171`} stroke="#007979" strokeWidth="2" />
      <path d="M22 17v93q0 6 6 6H187q6 0 6-6V17" stroke="#31516f" strokeWidth="4" fill="none" />
      <path d={`M199 ${level}H312M198 116H312`} stroke="#6184a6" strokeDasharray="4 4" />
      <path d={`M215 ${level}V116m-4-6 4 6 4-6M211 ${level+6}l4-6 4 6`} stroke="#254f73" strokeWidth="2" fill="none" />
      <g fill="#12375c" fontSize="14" fontWeight="700">
        <text x="107" y="34" textAnchor="middle">{distribution ? "Open tank" : "2,000 ft² floor"}</text>
        <text x="232" y={(116+level)/2+5}>{depth} ft</text>
        {distribution ? <><circle cx="291" cy="143" r="10" stroke="#31516f" fill="white" strokeWidth="3" />
          <path d="M291 143l4-5" stroke="#31516f" strokeWidth="3" /><text x="171" y="135">Gauge</text></>
          : <><path d="M291 134l18 9-18 9Z" fill="#365b7f"/><text x="198" y="135">500 gpm</text></>}
      </g>
    </svg>
    <label htmlFor="water-depth">Water depth <strong>{depth} ft</strong></label>
    <input id="water-depth" type="range" min="4" max="16" step="1" value={depth}
      aria-valuetext={depth + " feet"} onChange={event => setDepth(Number(event.target.value))} />
    <output htmlFor="water-depth">{distribution
      ? `${head} ft × 0.433 psi/ft ≈ ${(head * 0.433).toFixed(1)} psi`
      : `${(2000 * depth * 7.48).toLocaleString("en-US")} gal ÷ 500 gpm ≈ ${minutes.toFixed(1)} min`}</output>
    <p>{distribution
      ? "The tank floor is 80 ft above the gauge. Add the water depth for the total head. Assume no flow and an open tank."
      : "Multiply floor area by depth and 7.48 US gal/ft³. Divide by steady flow. Actual contact time depends on the flow path."}</p>
  </section>;
}
