// Offline comparator. Only emits approved references, counts and predefined statuses.
// No database driver, writes or service calls.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { columns,hash,projector } from './projection.mjs';

const reference = '11922e268341c5eaf1d98474dfd5ea54f76480a7';
const manifest = '1d73a605950e28c944c7a154507842b5dd47265fcc4a41dbb5d89e1a74f3a659';
const key = t => JSON.stringify([t.bankKey,t.questionNum]);
let stage = 'SAFETY';
try {
  if (process.env.NODE_ENV!=='test' || !globalThis.__echelonTestSafetyInstalled ||
      process.env.DATABASE_URL || process.env.EXTERNAL_DATABASE_URL ||
      process.execArgv[0]!=='--require' || process.execArgv[1]!=='./scripts/test-safety.cjs') throw Error();
  stage = 'REFERENCE_CHECKOUT';
  const git = (...args)=>execFileSync('git', args, {encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  if (git('rev-parse','HEAD')!==reference || git('status','--porcelain','--untracked-files=all')) throw Error();
  stage = 'MANIFEST';
  const bytes=readFileSync(new URL('targets.json',import.meta.url));
  if(hash(bytes)!==manifest) throw Error();
  const targets=JSON.parse(bytes);
  const byKey=new Map(targets.map(t=>[key(t),t]));
  if(byKey.size!==622 || new Set(targets.map(t=>t.bankKey)).size!==23) throw Error();
  stage = 'LOAD_PROJECTION';
  const project=await projector();
  stage = 'INPUT';
  const seen = new Map(), problems=[], byBank={};
  let lines=0,invalid=0,unexpected=0,duplicates=0,matched=0;
  for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
    lines++;
    let r;
    try { r=JSON.parse(line); } catch { invalid++; continue; }
    if (!r || Array.isArray(r) || typeof r!=='object' ||
        Object.keys(r).length!==columns.length || !columns.every(c=>Object.hasOwn(r,c)) ||
        typeof r.bankKey!=='string' || !Number.isInteger(r.questionNum)) { invalid++; continue; }
    const k=key(r), t=byKey.get(k);
    if (!t) {unexpected++; continue;}
    if (seen.has(k)) {duplicates++; seen.set(k,'DUPLICATE');continue;}
    try {
      const p=project(r);
      seen.set(k,p.issue || (p.source!==t.source?'SOURCE_DRIFT':
          p.context!==t.context?'TOPIC_OR_TIP_DRIFT':p.display!==t.display?'PROJECTION_DRIFT':'MATCH'));
    } catch {seen.set(k,'INVALID_FORMAT');}
  }
  for (const t of targets) {
    const {bankKey,questionNum}=t, reason=seen.get(key(t)) || 'MISSING';
    const bank=byBank[bankKey]??={expected:0,matched:0};
    bank.expected++;
    if(reason==='MATCH'){bank.matched++;matched++;}
    else problems.push({bankKey,questionNum,reason});
  }
  const ok=lines===622 && matched===622 && !invalid && !unexpected && !duplicates;
  console.log(JSON.stringify({result:ok?'REFERENCE_MATCH':'HOLD',reference,manifest,
    expected:622,lines,matched,missing:622-seen.size,invalid,unexpected,duplicates,byBank,problems},null,2));
  if(!ok) process.exitCode=1;
} catch {
  console.log(JSON.stringify({result:'BLOCKED',stage}));
  process.exitCode=2;
}
