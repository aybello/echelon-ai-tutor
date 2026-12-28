#!/usr/bin/env node
/** Owner-authorized additive publication. No customer reads, grants, updates or deletes. */
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants, lstatSync, openSync, writeFileSync, fsyncSync, closeSync, realpathSync } from 'node:fs';
import { ROOT, RELEASE_KEY, EXPANSION_KEY, releaseActor, COLUMNS, assert, digest, loadPackage, verifyStored, projectStored } from './lib/quebecActivation.mjs';
const sqlColumns=COLUMNS.map(k=>'`'+k+'`').join(',');
export function privateDirectory(directory) {
  assert(realpathSync(directory)===resolve(directory),'Evidence directory must not contain symlinks');
  const stat=lstatSync(directory);
  assert(stat.isDirectory() && stat.uid===process.getuid() && (stat.mode&0o777)===0o700,'Evidence directory must already exist, be owner-owned and mode 0700');
  // Flush the existing directory entry through every ancestor, not only the leaf.
  for(let path=directory;;path=dirname(path)) {
    const ancestor=lstatSync(path),trustedOwner=ancestor.uid===0||ancestor.uid===process.getuid();
    const protectedStickyRoot=ancestor.uid===0&&(ancestor.mode&0o1000)!==0&&(ancestor.mode&0o002)!==0;
    assert(ancestor.isDirectory()&&!ancestor.isSymbolicLink()&&trustedOwner&&((ancestor.mode&0o022)===0||protectedStickyRoot),'Unsafe evidence directory ancestor');
    const fd=openSync(path,'r');try {fsyncSync(fd);}finally {closeSync(fd);}
    if(dirname(path)===path)break;
  }
}
export function privateWrite(file,payload) {
  privateDirectory(dirname(file));
  const fd=openSync(file,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try { writeFileSync(fd,JSON.stringify(payload,null,2)+'\n');fsyncSync(fd); } finally {closeSync(fd);}
  const directory=openSync(dirname(file),'r');try {fsyncSync(directory);}finally {closeSync(directory);}
}
const slots=values=>values.map(()=>'?').join(',');
const destinations=['questions','question_bank_meta','module_overviews','question_content_snapshots'];
export async function verifyDestinations(connection) {
  // Ordinary transactional reads retain metadata locks without freezing readers.
  for(const table of destinations) await connection.execute(`SELECT 1 FROM \`${table}\` LIMIT 0`);
  const [[identity]]=await connection.execute('SELECT DATABASE() AS selectedSchema, CURRENT_ROLE() AS activeRole');
  assert(identity?.selectedSchema && identity.activeRole==='NONE','Direct trigger visibility without active roles required');
  const [grants]=await connection.query('SHOW GRANTS');
  const relevant=g=>g.includes(' ON *.* ')||g.includes(' ON `'+identity.selectedSchema.replaceAll('`','``')+'`.* ');
  const text=grants.map(row=>String(Object.values(row)[0]));
  const trigger=g=>/\bTRIGGER\b/.test(g)||g.includes('ALL PRIVILEGES');
  assert(text.some(g=>g.startsWith('GRANT ')&&relevant(g)&&trigger(g))&&!text.some(g=>g.startsWith('REVOKE ')&&relevant(g)&&trigger(g)),'Direct trigger visibility required');
  const [tables]=await connection.execute('SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_TYPE AS type FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()');
  assert(destinations.every(t=>tables.some(r=>r.name===t&&r.engine==='InnoDB'&&r.type==='BASE TABLE')),'Destinations must be InnoDB base tables');
  const [triggers]=await connection.execute('SELECT EVENT_OBJECT_TABLE AS tableName FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE()');
  assert(!triggers.some(t=>destinations.includes(t.tableName)),'Destination triggers are prohibited');
}
async function cohort(connection,key,lock=false) {
  const [rows]=await connection.execute(`SELECT id,${sqlColumns},reviewStatus,reviewedBy,reviewedAt,UNIX_TIMESTAMP(reviewedAt) AS reviewedEpoch FROM questions WHERE bankKey = ? ORDER BY questionNum${lock?' FOR UPDATE':''}`,[key]);return rows;
}
async function metadata(connection,keys,lock=false) {
  const [rows]=await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${lock?' FOR UPDATE':''}`,keys);return rows;
}
async function notesForRelease(connection, pkg, keys, lock=false) {
  if (pkg.releaseKey !== EXPANSION_KEY) return [];
  const [rows] = await connection.execute(`SELECT bankKey, overviewsJson FROM module_overviews WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${lock ? ' FOR UPDATE' : ''}`, keys);
  return rows;
}
async function snapshots(connection,keys,releaseKey,lock=false) {
  const [rows]=await connection.execute(`SELECT questionId,releaseKey,bankKey,questionNum,sourceContentVersion,contentHash,payload FROM question_content_snapshots WHERE releaseKey = ? OR bankKey IN (${slots(keys)}) ORDER BY questionId${lock?' FOR UPDATE':''}`,[releaseKey,...keys]);return rows;
}
async function outside(connection,keys) {
  // REPEATABLE READ snapshot plus this transaction's own changes. Concurrent
  // unrelated editors are not fenced and their later commits are not observed.
  const [rows]=await connection.execute(`SELECT id,bankKey,reviewStatus FROM questions WHERE bankKey NOT IN (${slots(keys)}) ORDER BY bankKey,reviewStatus,id`,keys);
  const counts=new Map();for(const row of rows){const key=JSON.stringify([row.bankKey,row.reviewStatus]);counts.set(key,(counts.get(key)??0)+1);}
  const questions=[...counts].map(([key,n])=>{const [bankKey,reviewStatus]=JSON.parse(key);return {bankKey,reviewStatus,n};}).sort((a,b)=>JSON.stringify([a.bankKey,a.reviewStatus]).localeCompare(JSON.stringify([b.bankKey,b.reviewStatus])));
  const [meta]=await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey NOT IN (${slots(keys)}) ORDER BY bankKey`,keys);
  return {questionStatusHash:digest(questions),metadataHash:digest(meta)};
}
export async function preflight(connection,pkg) {
  const counts=[];
  for (const bank of pkg.banks) counts.push({bankKey:bank.key,questions:(await cohort(connection,bank.key)).length});
  const keys=pkg.banks.map(b=>b.key),meta=await metadata(connection,keys),receipts=await snapshots(connection,keys,pkg.releaseKey);
  const notes = await notesForRelease(connection, pkg, keys);
  const empty=counts.every(b=>b.questions===0)&&meta.length===0&&receipts.length===0&&notes.length===0;
  return {mode:'read-only-preflight',empty,packageSha256:pkg.packageSha256,counts,metadataCount:meta.length,snapshotCount:receipts.length,notesCount:notes.length};
}
function verifyMeta(pkg,rows) {
  assert(rows.length===pkg.banks.length,'Metadata count mismatch');
  for (const bank of pkg.banks) {
    const m=rows.find(row=>row.bankKey===bank.key);
    assert(m && m.modules===JSON.stringify(bank.modules) && Number(m.totalQuestions)===bank.count && Number(m.contentVersion)===1 && Number(m.blueprintVersion)===1 && m.moduleTargets===null && m.formulaLinks===null && m.minCalcPerMock===null && m.recallTargetPct===null,'Metadata readback mismatch');
  }
}
function verifySnapshots(pkg,stored,receipts) {
  assert(receipts.length===pkg.total && new Set(receipts.map(r=>r.questionId)).size===pkg.total,'Snapshot count/identity mismatch');
  const byId=new Map(receipts.map(r=>[r.questionId,r]));
  for (const bank of pkg.banks) for (const row of stored.get(bank.key)) {
    const receipt=byId.get(row.id),source=bank.crosswalk.find(s=>s.questionNum===row.questionNum);
    assert(receipt && receipt.releaseKey===pkg.releaseKey && receipt.bankKey===bank.key && receipt.questionNum===row.questionNum && Number(receipt.sourceContentVersion)===0,'Snapshot source mismatch');
    const payload=JSON.parse(receipt.payload);
    const expected={kind:'additive-insert',before:null,packageSha256:pkg.packageSha256,sourceItemId:source.itemId,inserted:{id:row.id,...projectStored(row),reviewStatus:'approved',reviewedBy:pkg.reviewAttribution,reviewedAt:payload.inserted.reviewedAt}};
    assert(receipt.contentHash===digest(payload) && digest(payload)===digest(expected) && new Date(row.reviewedAt).toISOString()===payload.inserted.reviewedAt,'Snapshot exact payload mismatch');
  }
}
/** Testable low-level transaction. CLI reloads and pins all source bytes before entry. */
export async function transact(connection,pkg,{beforeCommit}={}) {
  assert(typeof beforeCommit==='function','Durable private receipt callback required');
  const {releaseKey} = pkg;
  const actor = releaseActor(releaseKey);
  if (releaseKey === EXPANSION_KEY) {
    // Never allow a caller to substitute a smaller or modified expansion.
    assert(loadPackage(releaseKey).packageSha256 === pkg.packageSha256, 'Unpinned Québec expansion');
  }
  assert(pkg.reviewAttribution===actor && pkg.total===pkg.banks.reduce((n,b)=>n+b.count,0),'Invalid package envelope');
  const {packageSha256,...payload}=pkg; assert(digest(payload)===packageSha256,'Package mutated after validation');
  for (const bank of pkg.banks) assert(bank.rows.length===bank.count && digest(bank.rows)===bank.payloadSha256 && bank.crosswalk.length===bank.count,'Invalid package rows');
  const keys=pkg.banks.map(b=>b.key);assert(new Set(keys).size===keys.length,'Duplicate bank keys');
  const [locks]=await connection.execute('SELECT GET_LOCK(?, 10) AS acquired',[releaseKey]);assert(Number(locks[0]?.acquired)===1,'Release lock unavailable');
  let started=false,commitAttempted=false,committed=false,result,error;
  const cleanupErrors=[];
  try {
    await connection.execute("SET SESSION time_zone = '+00:00'");
    await connection.execute('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.execute('SET SESSION innodb_lock_wait_timeout = 30');
    const [session]=await connection.execute('SELECT @@session.time_zone AS timeZone, @@session.transaction_isolation AS isolationLevel');
    assert(session[0]?.timeZone==='+00:00' && session[0]?.isolationLevel==='REPEATABLE-READ','Publishing session must be UTC and REPEATABLE READ');
    await connection.beginTransaction();started=true;
    await verifyDestinations(connection);
    const baseline=await outside(connection,keys),stored=new Map();
    for (const bank of pkg.banks) assert((await cohort(connection,bank.key,true)).length===0,'Target questions already exist; reconcile, never overwrite');
    assert((await metadata(connection,keys,true)).length===0 && (await snapshots(connection,keys,releaseKey,true)).length===0,'Target metadata/snapshots already exist; reconcile, never overwrite');
    assert((await notesForRelease(connection,pkg,keys,true)).length===0, 'Target notes already exist; reconcile, never overwrite');
    await beforeCommit({phase:'empty-target-baseline',packageSha256,banks:keys,questions:[],metadata:[],outside:baseline});
    // Whole-second precision and an explicit UTC session round-trip TIMESTAMP.
    const reviewedAt=new Date(Math.floor(Date.now()/1000)*1000);
    for (const bank of pkg.banks) {
      const fields=[...COLUMNS,'reviewStatus','reviewedBy','reviewedAt'];
      const values=bank.rows.flatMap(row=>[...COLUMNS.map(k=>row[k]),'approved',actor,reviewedAt]);
      const [insert]=await connection.execute(`INSERT INTO questions (${fields.map(k=>'`'+k+'`').join(',')}) VALUES ${bank.rows.map(()=>`(${slots(fields)})`).join(',')}`,values);
      assert(insert.affectedRows===bank.count,'Question insert count mismatch');
      const rows=verifyStored(bank,await cohort(connection,bank.key,true),'approved');
      assert(rows.every(row=>row.reviewedBy===actor && Number(row.reviewedEpoch)===reviewedAt.getTime()/1000 && new Date(row.reviewedAt).getTime()===reviewedAt.getTime()),'Review attribution/UTC epoch mismatch');stored.set(bank.key,rows);
      const snapshotValues=rows.flatMap(row=>{
        const source=bank.crosswalk.find(s=>s.questionNum===row.questionNum);
        assert(source && source.payloadSha256===digest(projectStored(row)),'Source crosswalk mismatch');
        const payload={kind:'additive-insert',before:null,packageSha256,sourceItemId:source.itemId,inserted:{id:row.id,...projectStored(row),reviewStatus:'approved',reviewedBy:pkg.reviewAttribution,reviewedAt:reviewedAt.toISOString()}};
        return [releaseKey,bank.key,row.id,row.questionNum,0,digest(payload),JSON.stringify(payload)];
      });
      const [snap]=await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${rows.map(()=>'(?,?,?,?,?,?,?)').join(',')}`,snapshotValues);assert(snap.affectedRows===bank.count,'Snapshot insert count mismatch');
      const [meta]=await connection.execute('INSERT INTO question_bank_meta (bankKey,modules,moduleTargets,formulaLinks,totalQuestions,contentVersion,blueprintVersion,minCalcPerMock,recallTargetPct) VALUES (?,?,NULL,NULL,?,1,1,NULL,NULL)',[bank.key,JSON.stringify(bank.modules),bank.count]);assert(meta.affectedRows===1,'Metadata insert count mismatch');
      if (releaseKey === EXPANSION_KEY) {
        const [note] = await connection.execute('INSERT INTO module_overviews (bankKey, overviewsJson) VALUES (?, ?)', [bank.key,bank.overviewsJson]);
        assert(note.affectedRows===1, 'Notes insert count mismatch');
      }
    }
    if (releaseKey === EXPANSION_KEY) {
      const storedNotes = await notesForRelease(connection, pkg, keys, true);
      assert(storedNotes.length === keys.length && pkg.banks.every(b =>
        storedNotes.find(n => n.bankKey === b.key)?.overviewsJson === b.overviewsJson), 'Study notes readback mismatch');
    }
    for (const bank of pkg.banks) {
      const finalRows=verifyStored(bank,await cohort(connection,bank.key,true),'approved');
      assert(finalRows.every((row,i)=>row.id===stored.get(bank.key)[i]?.id && row.reviewedBy===actor && Number(row.reviewedEpoch)===reviewedAt.getTime()/1000 && new Date(row.reviewedAt).getTime()===reviewedAt.getTime()),'Final identity/attribution/UTC epoch mismatch');
      stored.set(bank.key,finalRows);
    }
    verifyMeta(pkg,await metadata(connection,keys,true));verifySnapshots(pkg,stored,await snapshots(connection,keys,releaseKey,true));
    assert(digest(await outside(connection,keys))===digest(baseline),'Outside-bank inventory changed within transaction snapshot');
    const crosswalk=pkg.banks.flatMap(bank=>bank.crosswalk.map(item=>({...item,bankKey:bank.key,databaseId:stored.get(bank.key).find(row=>row.questionNum===item.questionNum).id})));
    result={mode:'publish',packageSha256,rows:pkg.total,banks:keys.length,reviewAttribution:actor,reviewedAt:reviewedAt.toISOString(),reviewedEpoch:reviewedAt.getTime()/1000,outside:baseline,crosswalk};
    await beforeCommit({phase:'verified-before-commit',...result});
    commitAttempted=true;await connection.commit();committed=true;
  } catch(cause) {
    error=cause;
    // Never call rollback or infer failure after an unacknowledged COMMIT.
    if(started&&!commitAttempted)try {await connection.rollback();}catch(cleanup){cleanupErrors.push('rollback: '+cleanup.message);}
  } finally {
    if(commitAttempted&&!committed) {
      try {connection.destroy();}catch(cleanup){cleanupErrors.push('destroy: '+cleanup.message);}
    } else try {await connection.execute('SELECT RELEASE_LOCK(?) AS released',[releaseKey]);}catch(cleanup){cleanupErrors.push('unlock: '+cleanup.message);}
  }
  if(error){error.commitOutcome=commitAttempted?'unknown':'not-attempted';error.cleanupErrors=cleanupErrors;throw error;}
  return {...result,commitOutcome:committed?'acknowledged':'not-attempted',cleanupErrors};
}
export async function main(argv=process.argv.slice(2)) {
  const args=new Map();for(const arg of argv){const i=arg.indexOf('=');assert(i>0,'Arguments require --name=value');const name=arg.slice(0,i);assert(!args.has(name),'Duplicate argument');args.set(name,arg.slice(i+1));}
  assert([...args.keys()].every(k=>['--mode','--out','--confirm','--target-sha256','--release'].includes(k)),'Unknown argument');
  const mode=args.get('--mode')??'dry-run';assert(['dry-run','preflight','publish'].includes(mode),'Unknown mode');
  const selected = args.get('--release') ?? RELEASE_KEY;
  const pkg=loadPackage(selected);
  const defaultOut = selected === RELEASE_KEY ? '/home/ubuntu/reviews/quebec-activation-2026-12-15/import' : '/home/ubuntu/reviews/quebec-activation-2026-12-27/import';
  const out=resolve(args.get('--out')??defaultOut);
  privateDirectory(out);const realOut=realpathSync(out),realRoot=realpathSync(ROOT);
  assert(realOut!==realRoot&&!realOut.startsWith(realRoot+'/'),'Private artifacts must be outside repository');
  const operation=`${Date.now()}-${process.pid}`;
  if(mode==='dry-run') {const result={mode,packageSha256:pkg.packageSha256,rows:pkg.total,banks:pkg.banks.map(({rows,crosswalk,overviewsJson,...b})=>b),dbConnected:false};privateWrite(resolve(out,`${operation}-dry-run.json`),result);console.log(JSON.stringify({mode,packageSha256:pkg.packageSha256,rows:pkg.total,dbConnected:false}));return;}
  const {activeScriptConnection}=await import('./lib/activeScriptConnection.mjs');const target=activeScriptConnection();
  assert(target.external && target.options.ssl?.rejectUnauthorized===true && target.options.ssl?.verifyIdentity===true,'Authoritative verified-TLS target required');
  const identity={host:target.options.host,port:target.options.port,database:target.options.database},targetSha256=digest(identity);
  if(mode==='publish') assert(args.get('--confirm')===pkg.packageSha256&&args.get('--target-sha256')===targetSha256,'Exact package and target confirmation required');
  const {default:mysql}=await import('mysql2/promise');const connection=await mysql.createConnection(target.options);
  let lastPersistedReceipt=null;
  const persist=(phase,payload)=>{const path=resolve(out,`${operation}-${mode}-${phase}.json`);privateWrite(path,payload);lastPersistedReceipt=path;};
  let primaryError,result;
  try {
    persist('prepared',{mode,packageSha256:pkg.packageSha256,targetSha256,identity});
    result=mode==='preflight'?await preflight(connection,pkg):await transact(connection,pkg,{beforeCommit:receipt=>persist(receipt.phase,receipt)});
    try {persist('receipt',result);}catch(cause){cause.commitOutcome=result.commitOutcome??'read-only';throw cause;}
    console.log(JSON.stringify({mode,packageSha256:pkg.packageSha256,targetSha256,rows:result.rows??0,empty:result.empty,commitOutcome:result.commitOutcome,cleanupErrors:result.cleanupErrors}));
  } catch(cause) {
    primaryError=cause;
    console.error(JSON.stringify({error:cause.message,commitOutcome:cause.commitOutcome??'not-attempted',cleanupErrors:cause.cleanupErrors??[],lastPersistedReceipt,recovery:'Do not retry publication. Reconcile source IDs, exact payloads, snapshots and metadata read-only against the available receipts first.'}));
    throw cause;
  } finally {try {await connection.end();}catch(cause){if(primaryError)console.error('Connection cleanup:',cause.message);else if(result?.commitOutcome==='acknowledged')console.error('Committed receipt retained; connection cleanup:',cause.message);else throw cause;}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(error=>{console.error('Quebec activation failed:',error.message);process.exitCode=1;});
