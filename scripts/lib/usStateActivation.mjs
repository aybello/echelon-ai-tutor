import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBank, lintSources, validateBank } from './usBank.mjs';
import { COLUMNS, digest, rawHash, mapRow, projectStored, verifyStored } from './pennsylvaniaRelease.mjs';
export { COLUMNS, digest, rawHash, projectStored, verifyStored };
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const RELEASE_KEY = 'us-state-activation-20261210';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-10';
export const APPROVED_SOURCE = '09cb303d5ef63e8fba5639f55e8a9fb0b0cd0a84';
export const assert = (ok, message) => { if (!ok) throw new Error(message); };
const limits = { bankKey:64, module:128, difficulty:16, topic:128, sourceTitle:255, sourceReference:512, sourceUrl:1024, blueprintObjective:255 };
export function validateRows(config, rows) {
  assert(config.count === 250 && config.startNumber === 1 && /^[a-z0-9-]+$/.test(config.bankKey) && config.id === config.bankKey, 'Invalid configured identity/count');
  assert(Array.isArray(rows) && rows.length === config.count, 'Wrong bank count');
  const ids = new Set();
  for (const [i,row] of rows.entries()) {
    assert(row.bankKey === config.bankKey && row.questionNum === i+1 && row.itemId === `${config.itemPrefix}-${String(i+1).padStart(3,'0')}` && !ids.has(row.itemId), 'Invalid source identity'); ids.add(row.itemId);
    for (const [field,max] of Object.entries(limits)) assert(typeof row[field] === 'string' && row[field].trim() && row[field].length <= max, `Invalid ${field}`);
    for (const field of ['question','explanation']) assert(typeof row[field] === 'string' && row[field].trim(), `Invalid ${field}`);
    assert(row.reviewStatus === 'unreviewed' && ['yes','no'].includes(row.isCalc) && ['easy','medium','hard'].includes(row.difficulty) && ['recall','application'].includes(row.cognitiveLevel), 'Invalid classification/status');
    assert(Array.isArray(row.options) && row.options.length === 4 && row.options.every(v=>typeof v==='string' && v.trim()) && new Set(row.options.map(v=>v.trim().toLowerCase())).size === 4, 'Invalid options');
    assert(Number.isInteger(row.correctIndex) && row.correctIndex>=0 && row.correctIndex<4 && row.correctAnswer === row.options[row.correctIndex], 'Invalid answer');
    for (const [j,letter] of [...'ABCD'].entries()) assert(row[`option${letter}`] === row.options[j], 'Option crosswalk mismatch');
    assert(Object.values(config.sources).some(([title,url])=>title===row.sourceTitle && url===row.sourceUrl), 'Unconfigured reference');
    if (row.isCalc === 'yes') {
      const steps=JSON.parse(row.steps); assert(Array.isArray(steps) && steps.length===3 && steps.every(s=>typeof s.l==='string' && s.l.trim() && typeof s.c==='string' && s.c.trim()), 'Invalid worked steps');
    } else assert(row.steps == null, 'Unexpected conceptual steps');
  }
}
export function loadPackage() {
  const release=JSON.parse(readFileSync(resolve(ROOT,'content/us-state-activation-20261210.json'),'utf8'));
  assert(release.sourceCommit===APPROVED_SOURCE && release.releaseKey===RELEASE_KEY && release.reviewAttribution===ACTOR && release.bankKeys.length===78 && new Set(release.bankKeys).size===78 && release.packages?.length===78, 'Invalid activation manifest');
  const banks=release.bankKeys.map(key=>{
    const pin=release.packages.find(p=>p.key===key); assert(pin,'Missing package pin');
    assert(/^[a-z0-9-]+$/.test(key), 'Invalid package path');
    const dir=resolve(ROOT,'content/us-banks',key), buffers=new Map();
    for (const [name,hash] of Object.entries(pin.files)) {
      assert(!name.startsWith('/') && !name.split('/').includes('..'), 'Invalid pinned path');
      const bytes=readFileSync(resolve(dir,name));assert(rawHash(bytes)===hash, `Package file changed: ${key}/${name}`);buffers.set(name,bytes);
    }
    const file=name=>{assert(buffers.has(name), `Unverified file ${name}`);return buffers.get(name);};
    for (const name of ['config.json','manifest.json','REVIEW-RESULT.md','source/conceptual.txt','source/calculations.txt','questions/bank-250.json']) assert(pin.files[name], `Unpinned file ${name}`);
    assert(file('REVIEW-RESULT.md').toString().trim().length>50,'Missing AI review record');
    const config=JSON.parse(file('config.json')), manifest=JSON.parse(file('manifest.json')), bytes=file('questions/bank-250.json'), rows=JSON.parse(bytes);
    assert(config.id===key && config.bankKey===key && config.state===pin.state && config.stream===pin.stream, 'Configured bank mismatch');
    validateRows(config,rows);
    const sourceFiles={'conceptual.txt':file('source/conceptual.txt').toString('utf8'),'calculations.txt':file('source/calculations.txt').toString('utf8')};
    assert(lintSources(config,sourceFiles).valid && validateBank(config,rows).valid, `Source validation failed: ${key}`);
    assert(JSON.stringify(buildBank(config,sourceFiles),null,2)+'\n'===bytes.toString('utf8'), 'Deterministic reconstruction mismatch');
    const modules=[...new Set(rows.map(row=>row.module))];
    const tally=Object.fromEntries(modules.map(module=>[module,rows.filter(row=>row.module===module).length]));
    assert(manifest.bankKey===key && manifest.state===config.state && manifest.stream===config.stream && manifest.count===250 && manifest.sha256===rawHash(bytes) && digest(tally)===digest(manifest.modules), 'Package manifest mismatch');
    const mapped=rows.map(mapRow);
    return {key,count:rows.length,modules,rows:mapped,payloadSha256:digest(mapped),crosswalk:rows.map(row=>({itemId:row.itemId,questionNum:row.questionNum,payloadSha256:digest(mapRow(row))})),files:pin.files};
  });
  const payload={releaseKey:RELEASE_KEY,sourceCommit:release.sourceCommit,reviewAttribution:ACTOR,total:banks.reduce((n,b)=>n+b.count,0),banks};
  assert(payload.total===19500,'Wrong activation total');
  return {...payload,packageSha256:digest(payload)};
}
