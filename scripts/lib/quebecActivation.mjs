import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBank, lintSources, validateBank } from './qcBank.mjs';
import { COLUMNS, digest, rawHash, mapRow, projectStored, verifyStored } from './pennsylvaniaRelease.mjs';
export { COLUMNS, digest, rawHash, projectStored, verifyStored };
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const RELEASE_KEY = 'quebec-activation-20261215';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-15';
export const APPROVED_SOURCE = '8098af4692c4ade21deef91de7ec821b54e59c92';
export const assert = (ok, message) => { if (!ok) throw new Error(message); };
export const EXPANSION_KEY = 'quebec-activation-20261227';
export const EXPANSION_ACTOR = 'owner-authorized-ai-reviewed:2026-12-27';
const EXPANSION_SOURCE = '51a7a1513569e22328b3f0c293db15d891347e76';
const original = { opa:'qc-opa-aqueduc', ord:'qc-ord-distribution' };
const expansion = {
  'ost': 'qc-ost-eau-surface',
  'otufd': 'qc-otufd-souterraine-filtration',
  'otund': 'qc-otund-souterraine-sans-filtration',
  'oschv': 'qc-oschv-surface-chlore-uv',
  'ouca': 'qc-ouca-captage-souterraine',
  'odci': 'qc-odci-vehicule-citerne',
  'ocare': 'qc-ocare-captage-reseau-elementaires',
  'ocare-uv': 'qc-ocare-uv-captage-reseau-elementaires-uv',
};
const certificates = { opa:'OPA', ord:'ORD', ost:'OST', otufd:'OTUFD', otund:'OTUND',
  oschv:'OSChV', ouca:'OUCa', odci:'ODCi', ocare:'OCaRE', 'ocare-uv':'OCaRE-UV' };
const treatment = new Set(['ost','otufd','otund','oschv','ouca']);
export function releaseActor(key) {
  assert(key === RELEASE_KEY || key === EXPANSION_KEY, 'Unknown Québec release');
  return key === EXPANSION_KEY ? EXPANSION_ACTOR : ACTOR;
}
const required = ['config.json','manifest.json','REVIEW-RESULT.md','source/conceptual.txt','source/calculations.txt','questions/bank-250.json'];
const limits = { bankKey:64, module:128, difficulty:16, question:400, topic:128, sourceTitle:255, sourceReference:512, sourceUrl:1024, blueprintObjective:255 };
const nonempty = v => typeof v==='string' && v.trim().length>0;

export function validateRows(config, rows, releaseKey = RELEASE_KEY) {
  const keys = releaseKey === EXPANSION_KEY ? expansion : original;
  const id = config.id;
  const track = treatment.has(id) ? 'water-treatment' : 'water-distribution';
  const calcCount = ['ocare','ocare-uv'].includes(id) ? 50 : 75;
  assert(Object.hasOwn(keys,id) && keys[id] === config.bankKey && config.certificate === certificates[id]
    && config.itemPrefix === 'QC-' + id.replaceAll('-', '').toUpperCase()
    && config.locale === 'fr-CA' && config.province === 'QC' && config.stream === track, 'Invalid configured identity');
  assert(config.count===250 && config.calcCount===calcCount && config.startNumber===1 && Array.isArray(rows) && rows.length===config.count, 'Invalid bank count/numbering');
  const sources=Object.values(config.sources);
  let calculations=0;
  for (const [i,row] of rows.entries()) {
    assert(row.bankKey===config.bankKey && row.questionNum===i+1 && row.itemId===`${config.itemPrefix}-${String(i+1).padStart(3,'0')}`, 'Invalid source identity');
    for (const [field,max] of Object.entries(limits)) assert(nonempty(row[field]) && row[field].length<=max, `Invalid ${field}`);
    assert(nonempty(row.explanation) && row.locale===config.locale && row.reviewStatus==='unreviewed', 'Invalid explanation/locale/source status');
    assert(['yes','no'].includes(row.isCalc) && ['easy','medium','hard'].includes(row.difficulty) && ['recall','application'].includes(row.cognitiveLevel), 'Invalid classification');
    assert(Array.isArray(row.options) && row.options.length===4 && row.options.every(nonempty) && new Set(row.options.map(v=>v.trim().toLowerCase())).size===4, 'Invalid options');
    assert(Number.isInteger(row.correctIndex) && row.correctIndex>=0 && row.correctIndex<4 && row.correctAnswer===row.options[row.correctIndex], 'Invalid answer');
    for (const [j,letter] of [...'ABCD'].entries()) assert(row[`option${letter}`]===row.options[j], 'Option crosswalk mismatch');
    assert(sources.some(s=>Array.isArray(s) && s[0]===row.sourceTitle && s[1]===row.sourceUrl), 'Unconfigured reference');
    if (row.isCalc==='yes') {
      calculations++;
      assert(typeof row.steps==='string', 'Worked steps must be JSON text');
      const steps=JSON.parse(row.steps);
      assert(Array.isArray(steps) && steps.length===3 && steps.every(s=>nonempty(s?.l) && nonempty(s?.c)), 'Invalid worked steps');
    } else assert(row.steps==null, 'Unexpected conceptual steps');
  }
  assert(calculations===config.calcCount, 'Wrong calculation count');
}

function validatedNotes(value, modules) {
  const notes = JSON.parse(value);
  assert(notes && !Array.isArray(notes) && Object.keys(notes).length === modules.length, 'Invalid overview set');
  for (const name of modules) {
    const note = notes[name];
    assert(nonempty(note?.title) && nonempty(note.intro) && note.intro.trim().length > 20
      && Array.isArray(note.keyPoints) && note.keyPoints.length >= 3
      && note.keyPoints.every(p => nonempty(p?.heading) && nonempty(p?.body))
      && Array.isArray(note.examTips) && note.examTips.length >= 2 && note.examTips.every(nonempty)
      && (note.formulaHint === undefined || typeof note.formulaHint === 'string'), 'Invalid study notes for ' + name);
  }
  const stored = JSON.stringify(notes);
  assert(Buffer.byteLength(stored) <= 65535, 'Oversized notes');
  return stored;
}

export function loadPackage(releaseKey = RELEASE_KEY) {
  const actor = releaseActor(releaseKey);
  const isExpansion = releaseKey === EXPANSION_KEY;
  const keys = isExpansion ? expansion : original;
  const source = isExpansion ? EXPANSION_SOURCE : APPROVED_SOURCE;
  const expected = isExpansion ? [...required, 'overviews.json'] : required;
  const releaseBytes=readFileSync(resolve(ROOT,'content',releaseKey+'.json')), release=JSON.parse(releaseBytes);
  assert(release.releaseKey===releaseKey && release.sourceCommit===source && release.reviewAttribution===actor
    && Array.isArray(release.packages) && release.packages.length===Object.keys(keys).length, 'Invalid activation manifest');
  const banks=Object.entries(keys).map(([id,key])=>{
    const pin=release.packages.find(p=>p?.id===id);
    assert(pin?.bankKey===key && pin.files && expected.every(name=>Object.hasOwn(pin.files,name)), `Missing or incorrect package pin: ${id}`);
    const dir=resolve(ROOT,'content/qc-banks',id), buffers=new Map();
    for (const [name,hash] of Object.entries(pin.files)) {
      assert(!name.includes('\\') && name.split('/').every(part=>part && part!=='.' && part!=='..'), 'Invalid pinned path');
      const bytes=readFileSync(resolve(dir,name));assert(rawHash(bytes)===hash, `Package file changed: ${id}/${name}`);buffers.set(name,bytes);
    }
    const text=name=>buffers.get(name).toString('utf8');
    // Check disclosure and presence, not the substance of the separately reviewed packet.
    const review=text('REVIEW-RESULT.md').trim();
    assert(review.length>50 && /\b(?:AI|IA|LLM|Claude|GPT|ChatGPT|Codex|OpenAI|Gemini)\b|intelligence artificielle|artificial intelligence|modèle de langage|language model/iu.test(review), 'Missing AI review record/disclosure');
    const config=JSON.parse(text('config.json')), manifest=JSON.parse(text('manifest.json')), bytes=buffers.get('questions/bank-250.json'), rows=JSON.parse(bytes);
    assert(config.id===id && config.bankKey===key, 'Configured bank mismatch');
    validateRows(config,rows,releaseKey);
    const sourceFiles={'conceptual.txt':text('source/conceptual.txt'),'calculations.txt':text('source/calculations.txt')};
    assert(lintSources(config,sourceFiles).valid && validateBank(config,rows).valid, `Source validation failed: ${id}`);
    assert(bytes.equals(Buffer.from(JSON.stringify(buildBank(config,sourceFiles),null,2)+'\n','utf8')), `Deterministic reconstruction mismatch: ${id}`);
    const counts=new Map();for (const row of rows) counts.set(row.module,(counts.get(row.module)??0)+1);
    assert(manifest.bankKey===key && manifest.count===rows.length && manifest.sha256===rawHash(bytes), 'Package manifest mismatch');
    for (const field of ['id','itemPrefix','locale','province','certificate','stream','startNumber','calcCount']) assert(!Object.hasOwn(manifest,field) || manifest[field]===config[field], `Manifest ${field} mismatch`);
    assert(manifest.modules && typeof manifest.modules==='object' && !Array.isArray(manifest.modules) && Object.keys(manifest.modules).length===counts.size && [...counts].every(([m,n])=>manifest.modules[m]===n), 'Manifest module tally mismatch');
    const mapped=rows.map(mapRow);
    const notes = isExpansion ? {overviewsJson:validatedNotes(text('overviews.json'), [...counts.keys()])} : {};
    return {id,key,...notes,count:rows.length,modules:[...counts.keys()],rows:mapped,payloadSha256:digest(mapped),crosswalk:rows.map((row,i)=>({itemId:row.itemId,questionNum:row.questionNum,payloadSha256:digest(mapped[i])})),files:pin.files};
  });
  const payload={releaseKey,sourceCommit:release.sourceCommit,reviewAttribution:actor,releaseManifestSha256:rawHash(releaseBytes),total:banks.reduce((n,b)=>n+b.count,0),banks};
  assert(payload.total===(isExpansion ? 2000 : 500),'Wrong activation total');
  assert(new Set(banks.flatMap(bank => bank.crosswalk.map(row => row.itemId))).size === payload.total, 'Non-unique source IDs');
  return {...payload,packageSha256:digest(payload)};
}
