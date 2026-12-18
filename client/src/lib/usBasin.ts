type Basin = {
  length: number;
  width: number;
  depth: number;
  flow: string;
  volume: string;
  time: string;
  calculation: string;
};

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 9 }).format;
const gallonsPerCubicFoot = 7.48; // US exam formula sheet, including questions that omit the factor.
const seconds = { s: 1, min: 60, hr: 3_600, days: 86_400 } as const;

function timeUnit(unit: string) {
  if (/^(?:s|sec|seconds?)$/.test(unit)) return "s";
  if (/^(?:min|minutes?)$/.test(unit)) return "min";
  if (/^(?:hr|hours?)$/.test(unit)) return "hr";
  if (/^days?$/.test(unit)) return "days";
  return null;
}

// Accept only complete conversion facts. A changed factor or an unexplained
// measurement leaves a number in the stem and disables the illustration.
const conversions = [
  /\b(?:1 (?:cu ft|cubic foot|ft³) (?:equals|holds|=) 7\.48 (?:gal|gallons)|7\.48 (?:gal|gallons)(?: per |\/)(?:cu ft|cubic foot))\b/g,
  /\b1,000,000 gal per (?:mg|million gallons)\b/g,
  /\b(?:24 (?:hours|hr)|1,440 (?:minutes|min)) per day\b/g,
  /\b60 (?:(?:seconds|sec) per (?:minute|min)|(?:minutes|min)(?: per |\/)(?:hour|hr))\b/g,
];

const flowUnits = {
  "ft³/s": { unit: "ft³/s", period: "s" },
  gpm: { unit: "gpm", period: "min" },
  "gal/hr": { unit: "gal/hr", period: "hr" },
  gpd: { unit: "gal/day", period: "days" },
  "gal/day": { unit: "gal/day", period: "days" },
  mgd: { unit: "MGD", period: "days" },
  "million gal per day": { unit: "MGD", period: "days" },
  cfs: { unit: "ft³/s", period: "s" },
  "cu ft/sec": { unit: "ft³/s", period: "s" },
  "cu ft/s": { unit: "ft³/s", period: "s" },
  "cubic feet per second": { unit: "ft³/s", period: "s" },
} as const;

type Dimension = "length" | "width" | "depth" | "height" | "freeboard";

function dimension(before: string, after: string): Dimension | null {
  if (/^ long\b/.test(after) || /\blength (?:of|is) $/.test(before))
    return "length";
  if (/^ wide\b/.test(after) || /\bwidth (?:of|is) $/.test(before))
    return "width";
  if (
    /\b(?:measures|inside dimensions of|water-surface area of) $/.test(
      before
    ) &&
    /^ by \d/.test(after)
  )
    return "length";
  if (/\b(?:ft|feet) by $/.test(before)) return "width";

  if (
    /\b(?:water depth|operating depth|holds water at a depth) (?:of|is) $/.test(
      before
    ) ||
    /^ (?:of )?water depth\b/.test(after) ||
    (/\bwater (?:is )?$/.test(before) && /^ deep\b/.test(after))
  )
    return "depth";
  if (
    /^ of freeboard\b/.test(after) ||
    (/\bwater surface is $/.test(before) && /^ below the top\b/.test(after))
  )
    return "freeboard";
  if (
    /^ deep\b/.test(after) ||
    /\btotal depth is $/.test(before) ||
    (/\bwalls? (?:are|is) $/.test(before) && /^ (?:high|tall)\b/.test(after))
  )
    return "height";
  return null;
}

function basinDimensions(stem: string) {
  const feet = /\b(\d+(?:\.\d{1,3})?)[ -](?:ft|feet)\b/g;
  if (/\d/.test(stem.replace(feet, ""))) return null;
  const values: Partial<Record<Dimension, number>> = {};
  for (const measurement of stem.matchAll(feet)) {
    const kind = dimension(
      stem.slice(0, measurement.index),
      stem.slice(measurement.index + measurement[0].length)
    );
    const value = Number(measurement[1]);
    if (
      !kind ||
      values[kind] !== undefined ||
      !(value > 0 && value <= Number.MAX_SAFE_INTEGER)
    )
      return null;
    values[kind] = value;
  }

  const { length, width, height, freeboard } = values;
  if (!length || !width) return null;
  // A wall or a tank's total depth alone never establishes its working volume.
  const depth =
    values.depth ??
    (height && freeboard ? Number((height - freeboard).toFixed(3)) : 0);
  if (depth <= 0 || (height && depth > height)) return null;
  if (height && freeboard && Number((depth + freeboard).toFixed(3)) !== height)
    return null;
  const depthTerm = values.depth ? fmt(depth) : `(${height} − ${freeboard})`;
  return { length, width, depth, depthTerm };
}

/** One rectangular wetted volume divided by one steady flow, checked against the answer key. */
export function usBasin(question: string, answer: string): Basin | null {
  let stem = question.toLowerCase().replace(/\s+/g, " ").trim();
  if (!/\brectangular\b/.test(stem) || stem.split("?").length !== 2)
    return null;
  if (
    /\b(?:parallel|split|combined|series|out of service|offline|effective|baffling|displaced|sludge blanket|sludge layer|imperial|basins|tanks|compartments)\b/.test(
      stem
    )
  )
    return null;
  if (/[+−–-]\s*\d|(?:^|\s)[.,]\d|%/.test(stem)) return null;
  const ask =
    /\bwhat is (?:the|its) (?:(?:theoretical|nominal|calculated|hydraulic) )?detention time(?: in (seconds?|minutes?|hours?|days?)| in the channel| at (?:that water level|the operating depth)| based on (?:the full water volume|forward flow, excluding return flow))?(?:, rounded to two decimal places)?\?/.exec(
      stem
    );
  const key = /^(\d+)(?:\.(\d{1,3}))? ([a-z]+)$/.exec(
    answer.trim().toLowerCase()
  );
  if (!ask || !key) return null;
  const target = timeUnit(key[3]);
  const places = key[2]?.length ?? 0;
  if (!target || (ask[1] && target !== timeUnit(ask[1]))) return null;
  const rounding = /\bround(?:ed)? to (one|two) decimal places?\b/.exec(stem);
  if (rounding && places !== (rounding[1] === "one" ? 1 : 2)) return null;

  for (const conversion of conversions) stem = stem.replace(conversion, "#");
  const tail = stem.slice(stem.indexOf("?") + 1).trim();
  if (
    tail &&
    !/^(?:use #(?:, #)*(?:,? and #)?|round to (?:one decimal place|two decimal places))\.$/.test(
      tail
    )
  )
    return null;
  const rate =
    /\b((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,3})?) (gpm|gal\/hr|gpd|gal\/day|mgd|million gal per day|cfs|cu ft\/sec|cu ft\/s|ft³\/s|cubic feet per second)\b(?!\/| per )/;
  const match = rate.exec(stem);
  if (!match) return null;
  const flow = Number(match[1].replaceAll(",", ""));
  if (!(flow > 0 && flow <= Number.MAX_SAFE_INTEGER)) return null;
  const { unit, period } = flowUnits[match[2] as keyof typeof flowUnits];
  const dims = basinDimensions(stem.replace(rate, ""));
  if (!dims) return null;
  const { length, width, depth, depthTerm } = dims;
  const volume = length * width * depth;
  if (volume > Number.MAX_SAFE_INTEGER) return null;
  const gallons = unit !== "ft³/s";
  const perPeriod = unit === "MGD" ? flow * 1_000_000 : flow;
  const duration =
    (((volume * (gallons ? gallonsPerCubicFoot : 1)) / perPeriod) *
      seconds[period]) /
    seconds[target];

  // Compare at the answer's printed precision, including trailing decimal zeros.
  const scale = 10 ** places;
  const scaled = duration * scale;
  const rounded = Math.round(scaled + 4 * Number.EPSILON * scaled);
  if (
    !Number.isSafeInteger(rounded) ||
    rounded <= 0 ||
    rounded !== Number(key[1] + (key[2] ?? ""))
  )
    return null;

  const time = `${(rounded / scale).toFixed(places)} ${target === "days" && rounded === scale ? "day" : target}`;
  const volumeLabel = `${fmt(volume)} ft³`;
  const denominator = unit === "MGD" ? `(${fmt(flow)} × 1,000,000)` : fmt(flow);
  const conversion = seconds[period] / seconds[target];
  const factor =
    conversion === 1
      ? ""
      : conversion > 1
        ? ` × ${fmt(conversion)}`
        : ` ÷ ${fmt(1 / conversion)}`;
  const calculation =
    `${fmt(length)} × ${fmt(width)} × ${depthTerm} = ${volumeLabel}\n` +
    `${fmt(volume)}${gallons ? ` × ${gallonsPerCubicFoot}` : ""} ÷ ${denominator}${factor}`;
  return {
    length,
    width,
    depth,
    flow: `${fmt(flow)} ${unit}`,
    volume: volumeLabel,
    time,
    calculation,
  };
}
