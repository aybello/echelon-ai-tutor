import type { Overview } from "./contract";

// Whole words observed in the selected Echelon material. Leave abbreviations,
// technical symbols, numbers and ambiguous nouns such as "analyses" alone.
// These are display edits only. No change of unit or conversion factor.
const words: Readonly<Record<string, string>> = {
  ageing: "aging", aluminium: "aluminum", ampoule: "ampule",
  analyse: "analyze", analysed: "analyzed", analysing: "analyzing",
  analyser: "analyzer", analysers: "analyzers", reanalyse: "reanalyze",
  behaviour: "behavior", behaviours: "behaviors",
  cancelled: "canceled", cancelling: "canceling", catalogue: "catalog", catalogues: "catalogs",
  centre: "center", channelled: "channeled", councillor: "councilor",
  colour: "color", colours: "colors", coloured: "colored", colourless: "colorless",
  discolour: "discolor", discolours: "discolors", discoloured: "discolored", discolouration: "discoloration",
  equalisation: "equalization", equalise: "equalize", equalising: "equalizing",
  favour: "favor", favours: "favors", favoured: "favored", favouring: "favoring",
  favourable: "favorable", favourably: "favorably", fibre: "fiber", fibres: "fibers",
  fluidised: "fluidized", fuelled: "fueled", refuelling: "refueling",
  garburator: "garbage disposal", generalise: "generalize", grey: "gray",
  harbour: "harbor", hydrolyses: "hydrolyzes", judgement: "judgment", kilogramme: "kilogram",
  labelled: "labeled", labelling: "labeling", mislabelled: "mislabeled", unlabelled: "unlabeled",
  labour: "labor", levelled: "leveled", litre: "liter", litres: "liters",
  megalitre: "megaliter", megalitres: "megaliters", metre: "meter", metres: "meters",
  modelled: "modeled", modelling: "modeling", neighbourhood: "neighborhood",
  neighbouring: "neighboring", neighbours: "neighbors",
  neutralisation: "neutralization", neutralise: "neutralize", odour: "odor", odours: "odors",
  oxidise: "oxidize", oxidised: "oxidized", oxidises: "oxidizes",
  practise: "practice", practising: "practicing", prioritise: "prioritize",
  prioritised: "prioritized", prioritises: "prioritizes", renewations: "renewals",
  rumour: "rumor", rumours: "rumors", signalled: "signaled", signalling: "signaling",
  sulphate: "sulfate", sulphide: "sulfide", sulphur: "sulfur",
  travelled: "traveled", travelling: "traveling", trialled: "trialed", trialling: "trialing",
  tunnelled: "tunneled", vapour: "vapor",
};

const spelling = new RegExp("\\b(?:" + Object.keys(words).join("|") + ")\\b", "gi");

export function usSpelling(text: string) {
  return text.replace(spelling, match => {
    const word = words[match.toLowerCase()];
    if (match === match.toUpperCase()) return word.toUpperCase();
    if (match[0] === match[0].toUpperCase()) return word[0].toUpperCase() + word.slice(1);
    return word;
  });
}

export function usOverview(note: Overview & { formulaHint?: string }): Overview {
  return {
    ...note,
    title: usSpelling(note.title),
    intro: usSpelling(note.intro),
    keyPoints: note.keyPoints.map(({ heading, body }) => ({
      heading: usSpelling(heading), body: usSpelling(body),
    })),
    examTips: note.examTips.map(usSpelling),
    ...(note.formulaHint && { formulaHint: usSpelling(note.formulaHint) }),
  };
}
