import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
export const hash = value => createHash('sha256').update(value).digest('hex');
const digest = fields => hash(JSON.stringify(fields, (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v));
const load = path => import(pathToFileURL(process.cwd() + '/' + path).href);
export const columns = ['bankKey','questionNum','question','options','correctIndex','explanation','steps','topic','tip','isCalc','reviewStatus'];
const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
export async function projector() {
  const { reviewedExamRow } = await load('server/practiceRevision.ts');
  const { usStudyRows } = await load('server/usSharedPractice.ts');
  const { usPracticeSolution } = await load('server/usPracticeSolution.ts');
  const { isLearnerVisibleReviewStatus } = await load('shared/questionVisibility.mjs');
  return row => {
    const { bankKey:b, questionNum:n, reviewStatus:status } = row;
    if (!['unreviewed','approved'].includes(status) || !isLearnerVisibleReviewStatus(status)) return { issue:'HOLD_OR_UNKNOWN_STATUS' };
    const options = parse(row.options), steps = parse(row.steps);
    if (!Array.isArray(options) || !options.every(s=>typeof s==='string') ||
        (row.steps !== null && !Array.isArray(steps)) ||
        !Number.isInteger(row.correctIndex) || row.correctIndex < 0 || row.correctIndex >= options.length ||
        typeof row.explanation !== 'string' || typeof row.question !== 'string' ||
        !['yes','no'].includes(row.isCalc) ||
        [row.tip,row.topic].some(v=>v!==null && typeof v!=='string')) return {issue:'INVALID_FIELDS'};
    const source = digest([b,n,row.question,options,row.correctIndex,row.explanation,steps,row.isCalc]);
    const context = digest([b,n,row.topic,row.tip]);
    const sql = {...row, options:JSON.stringify(options), steps:steps===null?null:JSON.stringify(steps)};
    function display(r) {
      if (usStudyRows([r],b,true).length !== 1) return {issue:'US_FILTER'};
      const q = reviewedExamRow(b,n,r);
      if (q.correctIndex !== row.correctIndex) return {issue:'SCORING'};
      const shown = usPracticeSolution(b,n,q.explanation,parse(q.steps));
      return {display:digest([b,n,q.question,parse(q.options),q.correctIndex,shown.explanation,shown.steps,q.isCalc,q.topic,q.tip])};
    }
    const s = display(sql), d = display({...row,options,steps});
    return {source,context,display:s.display,issue:s.issue || d.issue || (s.display!==d.display ? 'SERIALIZATION' : null)};
  };
}
