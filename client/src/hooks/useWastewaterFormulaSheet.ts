import { useEffect, useState } from "react";

export interface Formula {
  name: string;
  formula: string;
  units?: string;
  tip?: string;
  reference?: { href: string; label: string };
  variables?: { sym: string; desc: string }[];
  example?: { problem: string; solution: string; answer: string };
}

export interface FormulaCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  bg: string;
  formulas: Formula[];
}

// Learners type ordinary digits for chemical subscripts such as H₂S or NH₄.
function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}

export function useWastewaterFormulaSheet(categories: FormulaCategory[]) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Practice links open a lazily rendered page after the browser's initial
  // fragment lookup. Wait for the section to mount before positioning it.
  useEffect(() => {
    let frame = 0;
    const reveal = () => {
      const id = window.location.hash.slice(1);
      cancelAnimationFrame(frame);
      if (!categories.some(category => category.id === id)) return;
      setActiveCategory(null);
      setSearch("");
      frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => {
      window.removeEventListener("hashchange", reveal);
      cancelAnimationFrame(frame);
    };
  }, [categories]);

  const term = normalize(search);
  const filtered = categories
    .filter(category => !activeCategory || category.id === activeCategory)
    .map(category => ({
      ...category,
      formulas: category.formulas.filter(item => !term || [
        category.label, item.name, item.formula, item.units, item.tip,
        item.example?.problem, item.example?.solution, item.example?.answer,
        ...(item.variables?.map(variable => variable.sym + " " + variable.desc) ?? []),
      ].some(text => text && normalize(text).includes(term))),
    }))
    .filter(category => category.formulas.length > 0);
  const totalFormulas = categories.reduce((total, category) => total + category.formulas.length, 0);

  return { activeCategory, setActiveCategory, search, setSearch, filtered, totalFormulas };
}
