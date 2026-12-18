// Only authored strings are used here. SVGs travel with the public lesson text,
// including an accessible description and a visible teaching point.
const navy = "#17334c",
  blue = "#175ca0",
  teal = "#007565",
  rust = "#a44117";
function label(x: number, y: number, text: string, color = navy, size = 13) {
  return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${text}</text>`;
}
function panel(x: number, y: number, w: number, h: number, fill = "#e5eff9") {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}"/>`;
}
function path(d: string, stroke = navy, width = 2) {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
}
function arrow(
  d: string,
  x: number,
  y: number,
  direction: "right" | "left" | "down" | "up",
  color = blue
) {
  const point = {
    right: "l-8 -5v10Z",
    left: "l8 -5v10Z",
    down: "l-5 -8h10Z",
    up: "l-5 8h10Z",
  };
  return (
    path(d, color, 2.5) +
    `<path d="M${x} ${y}${point[direction]}" fill="${color}"/>`
  );
}
function figure(
  height: number,
  description: string,
  caption: string,
  ...drawing: string[]
) {
  return `<figure class="ceu-schematic"><svg viewBox="0 0 360 ${height}" role="img" aria-label="${description}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="600"><title>${description}</title>${drawing.join("")}</svg><figcaption>${caption}</figcaption></figure>`;
}

const sampling = figure(
  232,
  "When a notification duty is triggered, report immediately as required while the laboratory reviews sample quality in parallel.",
  "Routine quality review and urgent notification have separate purposes. Follow current requirements for the trigger, recipients, deadlines and follow-up. Never wait for the lab review to make a required call.",
  panel(74, 6, 212, 32, navy),
  label(180, 27, "Result or observation", "white"),
  arrow("M180 38V49H91V66", 91, 66, "down", rust),
  arrow("M180 49H269V66", 269, 66, "down"),
  panel(6, 68, 170, 154, "#fff0e6"),
  panel(184, 68, 170, 154),
  label(91, 92, "If duty triggered", rust),
  label(269, 92, "Lab review", blue),
  label(91, 120, "Notify as required"),
  label(269, 120, "Check ID and custody"),
  arrow("M91 130V151", 91, 151, "down", rust),
  arrow("M269 130V151", 269, 151, "down"),
  label(91, 175, "Log calls and times"),
  label(269, 175, "Qualify the result"),
  label(91, 198, "Send updates"),
  label(269, 198, "Issue routine report")
);

const activatedSludge = figure(
  239,
  "Flow passes through aeration and clarification. Settled sludge splits into a return to aeration and a waste stream out of the system. Clarified effluent leaves separately.",
  "Return activated sludge (RAS) stays in the biological system. Waste activated sludge (WAS) and effluent solids cross its boundary.",
  label(78, 19, "Screened feed", blue),
  arrow("M78 26V49", 78, 49, "down"),
  panel(7, 51, 141, 67),
  label(78, 79, "Aeration"),
  label(78, 99, "Mixed liquor", blue, 12),
  arrow("M148 84H206", 206, 84, "right"),
  panel(208, 51, 145, 67),
  label(280, 79, "Secondary"),
  label(280, 99, "clarifier"),
  arrow("M280 51V26", 280, 26, "up"),
  label(280, 19, "Effluent", blue),
  arrow("M280 118V165", 280, 165, "down", navy),
  label(205, 144, "Settled solids"),
  arrow("M280 169H78V118", 78, 118, "up", teal),
  label(133, 190, "RAS · return", teal),
  arrow("M280 169V209", 280, 209, "down", rust),
  label(280, 228, "WAS · waste", rust),
  '<circle cx="280" cy="169" r="4.5" fill="#17334c"/>'
);

const balance = figure(
  194,
  "Example in kilograms per interval. 90 enter and net growth adds 30. 80 leave as waste and 20 in effluent. Stored mass increases by 20.",
  "Use the same interval and solids basis throughout. Net production includes growth less destruction. Recycled solids stay inside the aeration and clarifier boundary.",
  panel(5, 4, 350, 34, navy),
  label(180, 26, "One shift · mass in kg", "white"),
  panel(6, 58, 145, 70, "#ddf4ed"),
  label(78, 84, "+90 incoming", teal),
  label(78, 107, "+30 net growth", teal),
  arrow("M153 93H207", 207, 93, "right"),
  panel(209, 58, 145, 70, "#fff0e6"),
  label(281, 84, "−80 wasting", rust),
  label(281, 107, "−20 effluent", rust),
  label(180, 155, "Change in stored solids", navy, 14),
  label(180, 181, "120 kg − 100 kg = +20 kg", teal, 16)
);

const means = [1.04, 0.74, 0.66, 0.59, 0.53, 0.47];
const jars = figure(
  230,
  "Turbidity falls across six jars. Jar 4 has the lowest eligible mean, 0.59 NTU. Jars 5 and 6 fail pH.",
  "Exclude jars 5 and 6 on pH. Jar 4 leads this trial. Repeat nearby doses before considering full-scale treatment.",
  label(180, 19, "Settled turbidity · mean NTU"),
  ...means.map((value, i) => {
    const x = 35 + i * 58;
    const top = 164 - Math.round(value * 108);
    const color = i > 3 ? rust : i === 3 ? teal : blue;
    return (
      label(x, top - 9, value.toFixed(2), color) +
      panel(x - 16, top, 32, 164 - top, color) +
      label(x, 186, "Jar " + (i + 1), navy, 12) +
      label(
        x,
        209,
        i > 3 ? "Low pH" : i === 3 ? "Best fit" : "pH OK",
        color,
        11
      )
    );
  }),
  path("M5 164H355")
);

const current = figure(
  181,
  "A 4 to 20 milliamp transmitter maps 4 to the lower range value and 20 to the upper range value. The meaning of currents outside the span depends on configuration.",
  "Below 4 mA, check device-specific under-range and fault thresholds, status and wiring. A low current alone cannot diagnose the cause.",
  label(180, 22, "Configured measurement span", navy, 14),
  path("M20 78H84", rust, 9),
  path("M84 78H340", teal, 9),
  ...[0, 4, 12, 20].map(
    v => path(`M${20 + 16 * v} 66v24`) + label(20 + 16 * v, 56, String(v))
  ),
  label(84, 109, "0%"),
  label(212, 109, "50%"),
  label(332, 109, "100%"),
  label(84, 129, "LRV", teal),
  label(332, 129, "URV", teal),
  label(212, 129, "mA scale"),
  label(180, 165, "Below 4 mA · check device status", rust)
);

const control = figure(
  213,
  "Setpoint and measured value both enter the controller. Its output drives the actuator and process. A sensor measures the process and sends feedback to the controller.",
  "The controller compares the measured value with an independently supplied setpoint. Check the measurement path before interpreting the error.",
  panel(7, 12, 118, 43),
  label(66, 38, "Setpoint"),
  arrow("M125 33H194", 194, 33, "right"),
  panel(196, 5, 157, 57, navy),
  label(274, 29, "Controller", "white"),
  label(274, 48, "Compare inputs", "white", 12),
  arrow("M274 62V94", 274, 94, "down"),
  label(314, 82, "Output", blue, 11),
  panel(196, 96, 157, 37),
  label(274, 119, "Actuator"),
  arrow("M274 133V166", 274, 166, "down"),
  panel(196, 168, 157, 37),
  label(274, 191, "Process"),
  arrow("M196 186H128", 128, 186, "left", teal),
  panel(7, 168, 119, 37, "#ddf4ed"),
  label(66, 191, "Sensor", teal),
  arrow("M66 168V77H210V62", 210, 62, "up", teal),
  label(123, 111, "Measured", teal),
  label(123, 129, "value", teal)
);

const magnetic = figure(
  204,
  "Left, a filled pipe with wetted electrodes. Right, dry electrodes above the water, making the flow reading unreliable or invalid.",
  "A full bore and wetted electrodes satisfy essential installation conditions. Check conductivity, grounding, flow profile, setup and calibration before relying on the measurement.",
  ...[91, 269].map(
    (x, i) =>
      `<circle cx="${x}" cy="80" r="59" fill="${i ? "#f2f6fa" : "#8bcbeb"}" stroke="#34516c" stroke-width="5"/>` +
      // Circular segment inside the bore, radius 56 and waterline 25 below centre.
      (i
        ? '<path d="M219 105H319A56 56 0 0 1 219 105Z" fill="#8bcbeb"/>'
        : "") +
      path(`M${x - 66} 80h17M${x + 49} 80h17`, navy, 9) +
      label(x, 85, i ? "Dry" : "Wet") +
      label(x, 165, i ? "Partly full" : "Full-pipe", i ? rust : teal) +
      label(x, 185, i ? "Reading unreliable" : "condition met", i ? rust : teal)
  )
);

const mixing = figure(
  180,
  "Rapid mixing disperses coagulant, gentle flocculation builds floc and sedimentation lets it settle. Flow moves to the right.",
  "Excessive mixing in the flocculation stage can break floc apart. Compare the particle sizes and positions in each tank.",
  ...["Rapid mix", "Flocculation", "Sedimentation"].map((name, i) => {
    const x = 53 + 127 * i;
    return (
      label(x, 22, name, navy, 12) +
      panel(x - 48, 41, 96, 90) +
      path(`M${x - 48} 36V131h96V36`, blue) +
      Array.from({ length: i ? 6 : 12 }, (_, j) => {
        const cx = x - 34 + (j % 3) * 29 + (j % 2) * 9;
        const cy =
          i === 2
            ? 121 - (j % 2) * 16
            : 54 + Math.floor(j / 3) * (i ? 44 : 18) + (j % 3) * 5;
        return `<circle cx="${cx}" cy="${cy}" r="${i ? 6 : 2.5}" fill="#a65b25"/>`;
      }).join("") +
      label(x, 157, ["Disperse", "Build floc", "Settle"][i], blue)
    );
  }),
  arrow("M105 84H127", 127, 84, "right"),
  arrow("M232 84H254", 254, 84, "right")
);

const filter = figure(
  208,
  "Filtering carries water down through anthracite, sand and gravel to the underdrain. Backwash moves up through the bed.",
  "During filtration, particles collect through the depth of the media. During backwash, upward flow expands the bed and carries loosened solids away.",
  arrow("M46 77V175", 46, 175, "down"),
  label(46, 39, "Filtering", blue),
  label(46, 58, "down", blue),
  arrow("M314 133V28", 314, 28, "up", teal),
  label(314, 153, "Backwash", teal),
  label(314, 171, "up", teal),
  ...["Anthracite", "Fine sand", "Support gravel", "Underdrain"].map(
    (name, i) =>
      panel(
        94,
        9 + 48 * i,
        172,
        45,
        ["#314760", "#f3d698", "#d4c2a3", "#bfdff3"][i]
      ) + label(180, 37 + 48 * i, name, i === 0 ? "white" : navy)
  )
);

const primary = figure(
  205,
  "In a primary clarifier, scum floats, wastewater flows over the weir, and settled solids are scraped to the sludge hopper.",
  "The outlet weir collects clarified water at the surface. The scraper moves settled material into the hopper for sludge removal.",
  '<path d="M61 50H282V130L184 170H147L61 130Z" fill="#d8eefb"/>',
  '<path d="M61 120H282V130L184 170H147L61 130Z" fill="#d9b286"/>',
  path("M61 30V130L147 170H184L282 130V54M282 80H316V55"),
  path("M79 48H232", "#a45b23", 6),
  label(155, 25, "Surface scum"),
  arrow("M5 79H92", 92, 79, "right"),
  label(29, 65, "Influent", navy, 11),
  arrow("M251 45H299V71", 299, 71, "down"),
  label(294, 25, "Over weir", blue),
  arrow("M316 71H349", 349, 71, "right"),
  label(321, 99, "Effluent", blue, 12),
  label(165, 98, "Scraper"),
  arrow("M73 115H153", 153, 115, "right", rust),
  arrow("M261 115H178", 178, 115, "left", rust),
  label(165, 143, "Hopper"),
  arrow("M165 173V198", 165, 198, "down", rust),
  label(242, 193, "Primary sludge", rust)
);

const replacements: Record<string, [string, string]> = {
  "pressure-level-flow": ["Two pipe cross sections.", magnetic],
  sampling: ["Sample chain of custody loop", sampling],
  "process-map": ["Process flow with a return loop", activatedSludge],
  "solids-age": ["Solids balance", balance],
  "jar-design": ["Six jars at increasing dose", jars],
  "signal-scaling": ["4 to 20 mA signal scale", current],
  "time-quality": ["Control loop with feedback", control],
  "coagulation-sedimentation": ["Three mixing stages", mixing],
  "filtration-disinfection": ["Cross-section of a dual-media filter", filter],
  "preliminary-and-primary": ["Cross-section of a primary clarifier", primary],
  "activated-sludge-basics": ["Activated sludge loop", activatedSludge],
};

export function reviseFigures(id: string, lesson: string) {
  // Keep secondary labels clear of the line above at larger display sizes.
  if (id === "hazard-ppe" || id === "confined-atmosphere") {
    return lesson.replace(
      /<text x="(176|112|280|200)" y="(\d+)"([^>]*)>([^<]+)<\/text>/g,
      (tag, x, y, attributes, text) => {
        const baselines: Record<string, number[]> = {
          "176": [56, 96, 136, 176, 216],
          "112": [48, 84, 144, 200],
          "280": [72, 122, 280],
          "200": [84, 150, 214],
        };
        return baselines[x].includes(+y)
          ? `<text x="${x}" y="${+y + 4}"${attributes}>${text}</text>`
          : tag;
      }
    );
  }
  if (id === "lift-stations-why-lift-stations") {
    return lesson
      .replace(
        '<figure><svg viewBox="0 0 360 176"',
        '<figure class="ceu-schematic"><svg viewBox="0 0 360 186"'
      )
      .replace('x="212" y="105"', 'x="212" y="109"')
      .replace('x="215" y="185"', 'x="215" y="189"');
  }
  if (id === "lift-stations-pumps-and-drives")
    return lesson.replace('x="140" y="180"', 'x="140" y="184"');
  if (id === "lift-stations-controls-and-monitoring")
    return lesson.replace(
      '<figure><svg viewBox="0 0 360 200"',
      '<figure class="ceu-schematic"><svg viewBox="0 0 360 210"'
    );
  const change = replacements[id];
  if (!change) return lesson;
  const [name, replacement] = change;
  let count = 0;
  const updated = lesson.replace(
    /<figure>\s*<svg\b[\s\S]*?<\/figure>/g,
    original => {
      if (!original.includes('aria-label="' + name)) return original;
      count++;
      return replacement;
    }
  );
  if (count !== 1) throw new Error("Check CEU figure against source: " + id);
  return updated;
}
