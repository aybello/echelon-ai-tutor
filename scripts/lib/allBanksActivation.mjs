import { readFileSync, realpathSync, lstatSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildBank, lintSources, validateBank } from './usBank.mjs';
import { COLUMNS, digest, rawHash, mapRow, projectStored, verifyStored } from './pennsylvaniaRelease.mjs';
export { COLUMNS, digest, rawHash, projectStored, verifyStored };
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const RELEASE_KEY = 'all-banks-activation-20261212';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-12';
export const APPROVED_SOURCE = 'ed81d6855fb5d667338ef589d5366500cc93f396';
// Replaced only after every final handoff has been independently checked.
export const APPROVED_REVIEW_SET_SHA256 = 'a231e7deb908348bffe0ed24f3712ef9bb09bf03c3b641fff1487d24d8805311';
export const APPROVED_COUNTS = Object.freeze({
  'ca-wastewater-collection-csm1': 295,
  'ca-water-distribution-d1': 250,
  'ca-water-treatment-t1': 280,
  'fl-water-treatment-c': 150,
  'la-water-distribution': 250,
  'nm-cs1-wastewater-collection': 250,
  'pa-wastewater-treatment-part1-general': 122,
  'tx-wastewater-a': 302,
  'tx-wastewater-b': 302,
  'tx-wastewater-d': 400,
  'tx-wastewater-treatment-c': 402,
  'tx-water-a': 271,
  'tx-water-b': 250,
  'tx-water-c': 250,
  'ut-water-distribution-d1': 250,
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
export function validateReviewedSources(config,rows,sourceFiles) {
  const lint=lintSources(config,sourceFiles);
  const lengthLines=config.bankKey==='tx-wastewater-d'?[16,74,215,285,331]:config.bankKey==='ut-water-distribution-d1'?[43,56,79,102,104,110,114,118,120,124,206]:[];
  const reviewedWarnings=[...(config.bankKey==='ut-water-distribution-d1'?['conceptual.txt:30: giveaway wording in an option: "The other closed valve guarantees isolation"']:[]),...lengthLines.map(line=>`conceptual.txt:${line}: correct answer is much longer than every wrong option`)];
  // These exact final rows have completed substantive reviews. Cue advisories
  // are not factual errors. Keep the exact warning sets, with no general waiver.
  assert(lint.valid || (reviewedWarnings.length>0 && digest(lint.problems)===digest(reviewedWarnings)),'Unreviewed source validation failure');
  const structural=validateBank(config,rows,{cues:reviewedWarnings.length===0});
  assert(structural.valid,'Bank structure validation failed');
  return {...structural,acceptedCueWarnings:lint.valid?[]:reviewedWarnings};
}
export function loadPackage() {
  const release=JSON.parse(regularBytes(resolve(ROOT,`content/${RELEASE_KEY}.json`)));
  const keys=Object.keys(APPROVED_COUNTS);
  assert(exactKeys(release,['releaseKey','sourceCommit','reviewAttribution','bankKeys','packages']) && release.sourceCommit===APPROVED_SOURCE && release.releaseKey===RELEASE_KEY && release.reviewAttribution===ACTOR && digest(release.bankKeys)===digest(keys) && Array.isArray(release.packages) && release.packages.length===keys.length && digest(release.packages.map(p=>p.key))===digest(keys), 'Invalid activation manifest or cohort');
  assert(hash(APPROVED_REVIEW_SET_SHA256) && digest(release.packages.map(pin=>({key:pin.key,reviewSha256:pin.files?.['FINAL-CONTENT-REVIEW.json']})))===APPROVED_REVIEW_SET_SHA256,'Review set differs from independently accepted release');
  const banks=keys.map((key,index)=>{
    const pin=release.packages[index], count=APPROVED_COUNTS[key];
    const names=['config.json','manifest.json','REVIEW-RESULT.md','source/conceptual.txt','source/calculations.txt',`questions/bank-${count}.json`];
    assert(exactKeys(pin,['key','state','stream','count','files']) && pin.count===count && exactKeys(pin.files,[...names,'FINAL-CONTENT-REVIEW.json']), 'Invalid package pin');
    const dir=resolve(ROOT,'content/us-banks',key), buffers=new Map();
    for (const name of [...names,'FINAL-CONTENT-REVIEW.json']) {
      assert(hash(pin.files[name]),'Invalid pinned hash');
      const bytes=regularBytes(resolve(dir,name)); assert(rawHash(bytes)===pin.files[name], `Package file changed: ${key}/${name}`); buffers.set(name,bytes);
    }
    const file=name=>buffers.get(name);
    const review=JSON.parse(file('FINAL-CONTENT-REVIEW.json'));
    assert(review.kind==='independent-final-content-review' && review.releaseKey===RELEASE_KEY && review.sourceCommit===APPROVED_SOURCE && review.bankKey===key && review.decision==='approved' && review.independent===true && Array.isArray(review.openBlockers) && review.openBlockers.length===0 && typeof review.reviewRun==='string' && review.reviewRun.trim() && typeof review.buildRun==='string' && review.buildRun.trim() && review.buildRun!==review.reviewRun && hash(review.evidenceSha256), 'Missing independent final content approval');
    assert(review.reviewRun===review.reviewRun.trim() && review.buildRun===review.buildRun.trim() && review.reviewRun.trim()!==review.buildRun.trim(),'Review and build runs must be distinct normalized identities');
    assert(record(review.evidence) && digest(review.evidence)===review.evidenceSha256 && hash(review.evidence.summarySha256) && Array.isArray(review.evidence.responses) && review.evidence.responses.length>0 && review.evidence.responses.every(response=>typeof response.id==='string' && response.id.startsWith('resp_') && response.model==='gpt-6.2-astra' && response.effort==='max' && response.status==='completed' && hash(response.promptSha256)) && review.evidence.responses.some(response=>response.id===review.reviewRun),'Review evidence is missing or inconsistent');
    assert(exactKeys(review.originalSourceFiles,names) && names.every(name=>review.originalSourceFiles[name]===rawHash(execFileSync('git',['show',`${APPROVED_SOURCE}:content/us-banks/${key}/${name}`],{cwd:ROOT,maxBuffer:20e6}))),'Original source provenance differs from approved commit');
    assert(exactKeys(review.reviewedFiles,names) && names.every(name=>review.reviewedFiles[name]===pin.files[name]), 'Final content review does not bind source files');
    assert(file('REVIEW-RESULT.md').toString().trim().length>50,'Missing original review record');
    const config=JSON.parse(file('config.json')), manifest=JSON.parse(file('manifest.json')), bytes=file(`questions/bank-${count}.json`), rows=JSON.parse(bytes);
    assert(config.id===key && config.bankKey===key && config.state===pin.state && config.stream===pin.stream, 'Configured bank mismatch');
    validateRows(config,rows);
    const sourceFiles={'conceptual.txt':file('source/conceptual.txt').toString('utf8'),'calculations.txt':file('source/calculations.txt').toString('utf8')};
    validateReviewedSources(config,rows,sourceFiles);
    assert(JSON.stringify(buildBank(config,sourceFiles),null,2)+'\n'===bytes.toString('utf8'), 'Deterministic reconstruction mismatch');
    const modules=[...new Set(rows.map(row=>row.module))], tally=Object.fromEntries(modules.map(module=>[module,rows.filter(row=>row.module===module).length]));
    assert(manifest.bankKey===key && manifest.state===config.state && manifest.stream===config.stream && manifest.count===count && manifest.sha256===rawHash(bytes) && digest(tally)===digest(manifest.modules), 'Package manifest mismatch');
    const mapped=rows.map(mapRow);
    return {key,count,modules,rows:mapped,payloadSha256:digest(mapped),crosswalk:rows.map(row=>({itemId:row.itemId,questionNum:row.questionNum,payloadSha256:digest(mapRow(row))})),files:pin.files};
  });
  const sourceIds=banks.flatMap(bank=>bank.crosswalk.map(item=>item.itemId));
  assert(new Set(sourceIds).size===sourceIds.length,'Duplicate source item IDs across release banks');
  const payload={releaseKey:RELEASE_KEY,sourceCommit:release.sourceCommit,reviewAttribution:ACTOR,total:banks.reduce((n,b)=>n+b.count,0),banks};
  return {...payload,packageSha256:digest(payload)};
}
