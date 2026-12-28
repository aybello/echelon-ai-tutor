import { createHash } from "node:crypto";
import { isSharedUSBank } from "../shared/usStudyContext";
import revisedOverlap from "../content/us-choice-review-2026-12/collection-overlap.json";
import overlap from "../content/us-question-review-2026-12/collection-overlap.json";
import { reviewedExamRow } from "./practiceRevision";

export { isSharedUSBank };

const revisedRepeated: Record<string, Record<string, string>> = revisedOverlap;
const repeated: Record<string, Record<string, string>> = overlap;

// Use whole terms so, for example, a US state abbreviation such as CA
// and words such as "machine" do not trigger a country match.
// Match Québec with either a precomposed or a combining accent without changing source text.
const canadianContext = new RegExp(String.raw`\b(?:` + [
  String.raw`Ontario|Canada|Canadian|provinces?|provincial(?:ly)?|Alberta|Saskatchewan|British Columbia|B\.C|Nova Scotia|Manitoba|Qu(?:e\u0301?|é)bec|New Brunswick|Newfoundland|First Nations`,
  String.raw`NPRI|National Pollutant Release Inventory|ECCC(?:['’]s)? (?:online )?reporting portal|RCMP|Environmental Compliance Approval|Certificate of Approval|Permit to Take Water|Overall Responsible Operator|DWQMS|170/03|129/04`,
  String.raw`WHMIS|WSER|CCME|TDG|WorkSafeBC|BC MOE|CDWQ|GCDWQ|Fisheries Act|O\. ?Reg|NSECC|BCWWA|Worker[s’' ]* Compensation Board|OIT (?:certification )?in BC`,
  String.raw`P\.Eng|TULC|AWWOA|Maximum Acceptable Concentration|MACs?|Wastewater Systems Effluent Regulations|CSA (?:Z\d+|standard|approved)|ORO|OG\s?\(operational guideline\)`,
].join("|") + String.raw`)\b`, "i");

type Candidate = Parameters<typeof reviewedExamRow>[2] & { questionNum: number; topic?: string | null };

// Apply only to fresh U.S. selections, after access checks. A replacement
// prompt at a reused number must not inherit a duplicate's exclusion.
export function usStudyRows<T extends Candidate>(rows: T[], bank: string, active = false): T[] {
  if (!active || !isSharedUSBank(bank)) return rows;
  const duplicates = repeated[bank];
  return rows.filter(raw => {
    const row = reviewedExamRow(bank, raw.questionNum, raw);
    const pin = duplicates?.[row.questionNum];
    if (pin) {
      const digest = createHash("sha256").update(row.question).digest("hex");
      if (digest === pin || digest === revisedRepeated[bank]?.[row.questionNum]) return false;
    }
    return ![row.question, row.options, row.topic, row.explanation, row.steps, row.tip].some(value =>
      value != null && canadianContext.test(typeof value === "string" ? value : JSON.stringify(value)));
  });
}
