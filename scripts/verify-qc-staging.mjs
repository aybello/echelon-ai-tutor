// Offline only. No connection, SQL execution, or writes. Never print row data.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { COLUMNS, mapRow, projectStored } from './lib/pennsylvaniaRelease.mjs';
import { isLearnerVisibleReviewStatus } from '../shared/questionVisibility.mjs';

const keys = [
  ['ow1', 'qc-ow1-station-mecanisee', 11, '7cc0e70e24b5e40578ae219b84ab96c3ddd3e3fb01aebb67bea4d0803a1f1774'],
  ['ow2', 'qc-ow2-etang-aere', 10, 'd7f532959fa814a898ee596d3a571a490af6e86097a797887cc16bb80a187866'],
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const hash = v => digest(JSON.stringify(v));
let stage = 'arguments';
function check(value, label) { if (!value) { stage = label; throw Error(); } }
function source([id, bankKey, count, sha]) {
  stage = id + ' source files';
  const read = path => readFileSync(new URL('../content/qc-banks/'+id+'/'+path, import.meta.url));
  const bytes = read('questions/bank-250.json');
  check(digest(bytes)===sha && JSON.parse(read('manifest.json')).sha256===sha,id+' source fingerprint');
  const rows = JSON.parse(bytes);
  const modules = [...new Set(rows.map(q=>q.module))];
  const notes = JSON.parse(read('overviews.json'));
  check(modules.length===count && Object.keys(notes).length===count && modules.every(m=>notes[m]?.title===m),id+' topics');
  check(rows.length===250 && rows.every((q,i)=>q.questionNum===i+1 && q.bankKey===bankKey &&
    q.locale==='fr-CA' && q.reviewStatus==='unreviewed' && q.options.length===4 &&
    q.options[q.correctIndex]===q.correctAnswer) && rows.filter(q=>q.isCalc==='yes').length===50,id+' source shape');
  const payload = rows.map(mapRow);
  return {id,bankKey,modules,notes,payload,summary:{id,bankKey,count:250,calculations:50,concepts:200,
    modules:count,notes:count,sourceSha256:sha,projectedSha256:hash(payload)}};
}
function verify(banks, data) {
  stage='input structure';
  const {questions:rows,question_bank_meta:meta,module_overviews:notes}=data;
  check(Array.isArray(rows) && rows.length===500 && Array.isArray(meta) && meta.length===2 &&
    Array.isArray(notes) && notes.length===2,'unexpected counts or course-key aliases');
  check(rows.every(q=>Number.isSafeInteger(q.id) && q.id>0) && new Set(rows.map(q=>q.id)).size===500,'row identity');
  check(rows.every(q=>q.reviewStatus==='in_review' && !isLearnerVisibleReviewStatus(q.reviewStatus)
    && q.reviewedBy===null && q.reviewedAt===null),'review hold or reviewer fields');
  return banks.map(({id,bankKey,payload,modules,notes:expected,summary})=>{
    stage=id+' payload';
    const cohort=rows.filter(r=>r.bankKey===bankKey).sort((a,b)=>a.questionNum-b.questionNum);
    check(cohort.length===250 && cohort.every((r,i)=>r.questionNum===i+1 &&
      COLUMNS.every(k=>Object.hasOwn(r,k)) && isDeepStrictEqual(projectStored(r),payload[i])),stage);
    const m=meta.find(r=>r.bankKey===bankKey);
    stage=id+' metadata';
    check(m && m.totalQuestions===250 && m.contentVersion===1 && m.blueprintVersion===1 &&
      m.moduleTargets===null && m.formulaLinks===null && m.minCalcPerMock===null && m.recallTargetPct===null &&
      isDeepStrictEqual(JSON.parse(m.modules),modules),stage);
    stage=id+' study notes';
    const n=notes.find(r=>r.bankKey===bankKey);
    check(n && isDeepStrictEqual(JSON.parse(n.overviewsJson),expected),stage);
    return {...summary,held:cohort.length,visible:0,match:true};
  });
}
function selfTest(banks) {
  const fake={questions:[],question_bank_meta:[],module_overviews:[]};
  for (const {bankKey,payload,modules,notes} of banks) {
    for (const row of payload) fake.questions.push({...row,id:fake.questions.length+1,reviewStatus:'in_review',reviewedBy:null,reviewedAt:null});
    fake.question_bank_meta.push({bankKey,modules:JSON.stringify(modules),totalQuestions:250,contentVersion:1,
      blueprintVersion:1,moduleTargets:null,formulaLinks:null,minCalcPerMock:null,recallTargetPct:null});
    fake.module_overviews.push({bankKey,overviewsJson:JSON.stringify(notes)});
  }
  fake.questions.reverse();
  verify(banks,fake);
  const cases=[
    d=>d.questions.pop(),d=>d.questions[0].reviewStatus='unreviewed',d=>d.questions[0].reviewStatus='approved',
    d=>d.questions[0].id=d.questions[1].id,d=>d.questions[0].questionNum=1,d=>d.questions[0].correctIndex=-1,
    d=>d.questions[0].options='[]',d=>d.questions[0].reviewedBy='fixture',d=>d.questions[0].bankKey='qc-ow2',
    d=>d.question_bank_meta[0].moduleTargets='{}',d=>d.module_overviews[1].overviewsJson='{}',
  ];
  for(const mutate of cases){
    const copy=structuredClone(fake);
    mutate(copy);let rejected=false;
    try { verify(banks,copy); } catch { rejected=true; }
    check(rejected,'negative control');
  }
  return {sourceOnly:true,syntheticRoundTrip:true,negativeControls:cases.length};
}
try {
  const mode=process.argv[2];
  check(process.argv.length===3 && ['--source','--self-test','--verify'].includes(mode),'use --source, --self-test or --verify');
  const banks=keys.map(source);
  stage='source projection';
  const expected=JSON.parse(readFileSync(new URL('../content/qc-banks/ow-expected.json',import.meta.url)));
  check(isDeepStrictEqual(banks.map(b=>b.summary),expected.result),'source projection');
  stage='input JSON';
  const result=mode==='--verify'?verify(banks,JSON.parse(readFileSync(0,'utf8'))):
    mode==='--self-test'?selfTest(banks):banks.map(b=>b.summary);
  console.log(JSON.stringify({mode,dbConnected:false,result}));
} catch {
  console.error(JSON.stringify({status:'BLOCKED',stage}));
  process.exitCode=1;
}
