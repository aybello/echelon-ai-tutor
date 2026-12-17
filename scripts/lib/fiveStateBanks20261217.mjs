import { readFileSync, realpathSync, lstatSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildBank, lintSources, validateBank } from './usBank.mjs';
import { COLUMNS, digest, rawHash, mapRow, projectStored, verifyStored } from './pennsylvaniaRelease.mjs';
export { COLUMNS, digest, rawHash, projectStored, verifyStored };
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const RELEASE_KEY = 'five-state-banks-20261217';
export const ACTOR = 'owner-accepted-ai-review:claude-opus-5.5-fable-5.2:2026-12-17';
export const APPROVED_SOURCE = '548dea05d969d27bd1f5d4e685c9c8727d9599c8';
export const APPROVED_PACKAGE_FILE_SHA256 = '3416a384e71c034be19766a6e3919a63af30a250d58ed9df1fd4d40eef508380';
export const APPROVED_COUNTS = Object.freeze({
  "co-water-treatment": 250,
  "co-water-distribution": 250,
  "co-wastewater-treatment": 250,
  "co-wastewater-collection": 250,
  "ia-water-treatment": 250,
  "ia-water-distribution": 250,
  "ia-wastewater-treatment": 250,
  "ia-wastewater-collection": 250,
  "ms-water-treatment": 250,
  "ms-water-distribution": 250,
  "ms-wastewater-treatment": 250,
  "ms-wastewater-collection": 250,
  "mo-water-treatment": 250,
  "mo-water-distribution": 250,
  "mo-wastewater-treatment": 250,
  "mo-wastewater-collection": 250,
  "vt-water-treatment": 250,
  "vt-water-distribution": 250,
  "vt-wastewater-treatment": 250,
  "vt-wastewater-collection": 250
});
export const assert = (ok, message) => { if (!ok) throw new Error(message); };
const limits = { bankKey:64, module:128, difficulty:16, topic:128, sourceTitle:255, sourceReference:512, sourceUrl:1024, blueprintObjective:255 };
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const exactKeys = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
function regularBytes(path) {
  assert(realpathSync(path) === path && lstatSync(path).isFile(), 'Pinned input must be a regular file without symlinks');
  return readFileSync(path);
}
export function validateRows(config, rows) {
  assert(config.id === config.bankKey && Object.hasOwn(APPROVED_COUNTS, config.bankKey) && config.count === APPROVED_COUNTS[config.bankKey] && config.startNumber === 1 && /^[a-z0-9-]+$/.test(config.bankKey), 'Invalid configured identity/count');
  assert(Array.isArray(rows) && rows.length === config.count, 'Wrong bank count');
  const ids = new Set(), stems = new Set();
  for (const [i,row] of rows.entries()) {
    assert(record(row) && row.bankKey === config.bankKey && row.questionNum === i+1 && row.itemId === `${config.itemPrefix}-${String(i+1).padStart(3,'0')}` && !ids.has(row.itemId), 'Invalid source identity'); ids.add(row.itemId);
    for (const [field,max] of Object.entries(limits)) assert(typeof row[field] === 'string' && row[field].trim() && row[field].length <= max, `Invalid ${field}`);
    for (const field of ['question','explanation']) assert(typeof row[field] === 'string' && row[field].trim(), `Invalid ${field}`);
    const stem = row.question.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); assert(!stems.has(stem),'Duplicate stem'); stems.add(stem);
    assert(row.reviewStatus === 'unreviewed' && ['yes','no'].includes(row.isCalc) && ['easy','medium','hard'].includes(row.difficulty) && ['recall','application'].includes(row.cognitiveLevel), 'Invalid classification/status');
    assert(Array.isArray(row.options) && row.options.length === 4 && row.options.every(v=>typeof v==='string' && v.trim()) && new Set(row.options.map(v=>v.trim().toLowerCase())).size === 4, 'Invalid options');
    assert(Number.isInteger(row.correctIndex) && row.correctIndex>=0 && row.correctIndex<4 && row.correctAnswer === row.options[row.correctIndex], 'Invalid answer');
    for (const [j,letter] of [...'ABCD'].entries()) assert(row[`option${letter}`] === row.options[j], 'Option crosswalk mismatch');
    assert(record(config.sources) && Object.values(config.sources).some(value=>Array.isArray(value) && value[0]===row.sourceTitle && value[1]===row.sourceUrl), 'Unconfigured reference');
    if (row.isCalc === 'yes') {
      const steps=JSON.parse(row.steps); assert(Array.isArray(steps) && steps.length===3 && steps.every(s=>typeof s.l==='string' && s.l.trim() && typeof s.c==='string' && s.c.trim()), 'Invalid worked steps');
    } else assert(row.steps == null, 'Unexpected conceptual steps');
  }
}
/** Existing AI review was accepted by the owner. No new model approval is fabricated. */
export function loadPackage() {
  const bytes=regularBytes(resolve(ROOT,`content/${RELEASE_KEY}.json`));
  assert(rawHash(bytes)===APPROVED_PACKAGE_FILE_SHA256,'Release pin changed');
  const release=JSON.parse(bytes),keys=Object.keys(APPROVED_COUNTS);
  assert(exactKeys(release,['releaseKey','sourceCommit','reviewAttribution','bankKeys','packages']) && release.releaseKey===RELEASE_KEY && release.sourceCommit===APPROVED_SOURCE && release.reviewAttribution===ACTOR && digest(release.bankKeys)===digest(keys) && Array.isArray(release.packages) && digest(release.packages.map(p=>p.key))===digest(keys),'Invalid five-state cohort or attribution');
  const names=['config.json','manifest.json','REVIEW-RESULT.md','source/conceptual.txt','source/calculations.txt','questions/bank-250.json'];
  const banks=keys.map((key,index)=>{
    const pin=release.packages[index];
    assert(exactKeys(pin,['key','state','stream','count','files']) && pin.count===250 && exactKeys(pin.files,names),'Invalid exact 250-question package');
    const dir=resolve(ROOT,'content/us-banks',key),buffers=new Map();
    for(const name of names){
      assert(hash(pin.files[name]),'Invalid pinned hash');
      const b=regularBytes(resolve(dir,name));
      assert(rawHash(b)===pin.files[name],`Package file changed: ${key}/${name}`);
      assert(rawHash(execFileSync('git',['show',`${APPROVED_SOURCE}:content/us-banks/${key}/${name}`],{cwd:ROOT,maxBuffer:20e6}))===pin.files[name],'Original source provenance changed');
      buffers.set(name,b);
    }
    const file=name=>buffers.get(name);
    assert(file('REVIEW-RESULT.md').toString().trim().length>50,'Missing existing AI review record');
    const config=JSON.parse(file('config.json')),manifest=JSON.parse(file('manifest.json')),questionBytes=file('questions/bank-250.json'),rows=JSON.parse(questionBytes);
    assert(config.state===pin.state && config.stream===pin.stream,'Configured bank mismatch');
    validateRows(config,rows);
    const expectedCalc={ 'water-treatment':58,'water-distribution':60,'wastewater-treatment':61,'wastewater-collection':63 }[config.stream];
    assert(rows.filter(row=>row.isCalc==='yes').length===expectedCalc && config.calcCount===expectedCalc,'Calculation count changed');
    const sources={'conceptual.txt':file('source/conceptual.txt').toString('utf8'),'calculations.txt':file('source/calculations.txt').toString('utf8')};
    assert(lintSources(config,sources).valid && validateBank(config,rows).valid,'Source or structural validation failed');
    assert(JSON.stringify(buildBank(config,sources),null,2)+'\n'===questionBytes.toString('utf8'),'Deterministic reconstruction mismatch');
    const modules=[...new Set(rows.map(row=>row.module))],tally=Object.fromEntries(modules.map(module=>[module,rows.filter(row=>row.module===module).length]));
    assert(manifest.bankKey===key && manifest.state===config.state && manifest.stream===config.stream && manifest.count===250 && manifest.file==='questions/bank-250.json' && manifest.sha256===rawHash(questionBytes) && digest(tally)===digest(manifest.modules),'Package manifest mismatch');
    const mapped=rows.map(mapRow);
    return {key,count:250,modules,rows:mapped,payloadSha256:digest(mapped),crosswalk:rows.map(row=>({itemId:row.itemId,questionNum:row.questionNum,payloadSha256:digest(mapRow(row))})),files:pin.files};
  });
  const sourceIds=banks.flatMap(bank=>bank.crosswalk.map(item=>item.itemId));
  assert(new Set(sourceIds).size===5000,'Duplicate source item IDs across release banks');
  const payload={releaseKey:RELEASE_KEY,sourceCommit:APPROVED_SOURCE,reviewAttribution:ACTOR,total:5000,banks};
  return {...payload,packageSha256:digest(payload)};
}
