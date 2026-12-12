#!/usr/bin/env node
/** Owner-authorized additive publication. No customer reads, grants, updates or deletes. */
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants, lstatSync, mkdirSync, openSync, writeFileSync, fsyncSync, closeSync, realpathSync } from 'node:fs';
import { ROOT, RELEASE_KEY, ACTOR, COLUMNS, assert, digest, loadPackage, verifyStored, projectStored } from './lib/allBanksActivation.mjs';
const sqlColumns=COLUMNS.map(k=>'`'+k+'`').join(',');
const INTENT_DIRECTORY='/home/ubuntu/.local/state/echelon-releases/all-banks-activation-20261212';
function trustedAncestors(directory) {
  assert(realpathSync(directory)===resolve(directory),'Private directory must not contain symlinks');
  for(let path=directory;;path=dirname(path)) {
    const ancestor=lstatSync(path),trustedOwner=ancestor.uid===0||ancestor.uid===process.getuid();
    const protectedStickyRoot=ancestor.uid===0&&(ancestor.mode&0o1000)!==0&&(ancestor.mode&0o002)!==0;
    assert(ancestor.isDirectory()&&!ancestor.isSymbolicLink()&&trustedOwner&&((ancestor.mode&0o022)===0||protectedStickyRoot),'Unsafe private directory ancestor');
    const fd=openSync(path,'r');try {fsyncSync(fd);}finally {closeSync(fd);}
    if(dirname(path)===path)break;
  }
}
export function privateDirectory(directory) {
  trustedAncestors(directory);
  const stat=lstatSync(directory);
  assert(stat.isDirectory() && stat.uid===process.getuid() && (stat.mode&0o777)===0o700,'Evidence directory must already exist, be owner-owned and mode 0700');
}
export function privateWrite(file,payload) {
  privateDirectory(dirname(file));
  const fd=openSync(file,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try { writeFileSync(fd,JSON.stringify(payload,null,2)+'\n');fsyncSync(fd); } finally {closeSync(fd);}
  const directory=openSync(dirname(file),'r');try {fsyncSync(directory);}finally {closeSync(directory);}
}
function prepareIntentDirectory(directory=INTENT_DIRECTORY) {
  // Only the fixed operator location is used in production. Never derive a path
  // component from a hostname/database, and never follow a writable ancestor.
  if(!lstatSync(directory,{throwIfNoEntry:false})) {
    prepareIntentDirectory(dirname(directory));
    mkdirSync(directory,{mode:0o700});
  }
  trustedAncestors(directory);
  if(directory===INTENT_DIRECTORY)privateDirectory(directory);
}
function commitIntentPath(targetSha256) {
  assert(/^[a-f0-9]{64}$/.test(targetSha256),'Invalid target identity digest');
  return resolve(INTENT_DIRECTORY,`${targetSha256}-commit-intent.json`);
}
const slots=values=>values.map(()=>'?').join(',');
async function cohort(connection,key,lock=false) {
  const [rows]=await connection.execute(`SELECT id,${sqlColumns},reviewStatus,reviewedBy,reviewedAt,UNIX_TIMESTAMP(reviewedAt) AS reviewedEpoch FROM questions WHERE bankKey = ? ORDER BY questionNum${lock?' FOR UPDATE':''}`,[key]);return rows;
}
async function metadata(connection,keys,lock=false) {
  const [rows]=await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${lock?' FOR UPDATE':''}`,keys);return rows;
}
async function snapshots(connection,keys,lock=false) {
  const [rows]=await connection.execute(`SELECT releaseKey,questionId,bankKey,questionNum,sourceContentVersion,contentHash,payload FROM question_content_snapshots WHERE (releaseKey = ? OR bankKey IN (${slots(keys)})) ORDER BY questionId${lock?' FOR UPDATE':''}`,[RELEASE_KEY,...keys]);return rows;
}
async function outside(connection,keys,current=false) {
  // Final shared current reads fence every protected content/attribution field,
  // metadata row and outside-bank snapshot (including other releases) to COMMIT.
  const suffix=current?' LOCK IN SHARE MODE':'';
  const [rows]=await connection.execute(`SELECT * FROM questions WHERE (bankKey IS NULL OR bankKey NOT IN (${slots(keys)})) ORDER BY id${suffix}`,keys);
  const [meta]=await connection.execute(`SELECT * FROM question_bank_meta WHERE (bankKey IS NULL OR bankKey NOT IN (${slots(keys)})) ORDER BY bankKey${suffix}`,keys);
  const [receipts]=await connection.execute(`SELECT * FROM question_content_snapshots WHERE (bankKey IS NULL OR bankKey NOT IN (${slots(keys)})) ORDER BY questionId,releaseKey${suffix}`,keys);
  return {questionsHash:digest(rows),metadataHash:digest(meta),snapshotsHash:digest(receipts)};
}
export async function preflight(connection,pkg) {
  const counts=[];
  for (const bank of pkg.banks) counts.push({bankKey:bank.key,questions:(await cohort(connection,bank.key)).length});
  const meta=await metadata(connection,pkg.banks.map(b=>b.key));const receipts=await snapshots(connection,pkg.banks.map(b=>b.key));
  const empty=counts.every(b=>b.questions===0)&&meta.length===0&&receipts.length===0;
  return {mode:'read-only-preflight',empty,packageSha256:pkg.packageSha256,counts,metadataCount:meta.length,snapshotCount:receipts.length};
}
async function verifyTransactionalTables(connection) {
  // Called only AFTER transaction locking reads reference all destinations. The
  // resulting transaction-duration MDL prevents engine/type replacement between
  // this check and INSERT/COMMIT. information_schema alone would not fence DDL.
  const names=['questions','question_bank_meta','question_content_snapshots'];
  const [tables]=await connection.execute(`SELECT TABLE_NAME AS tableName,TABLE_TYPE AS tableType,ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${slots(names)}) ORDER BY TABLE_NAME`,names);
  assert(tables.length===names.length && new Set(tables.map(t=>t.tableName)).size===names.length && names.every(name=>tables.some(t=>t.tableName===name&&t.tableType==='BASE TABLE'&&t.engine==='InnoDB')),'All publication destinations must be InnoDB BASE TABLEs');
  // Triggers could write customer/other tables beyond the protected inventory.
  // A zero-row TRIGGERS result is meaningful only with effective visibility.
  // Require a direct global grant, not a possibly inactive role. Fail closed on
  // any target or unparseable partial revoke; grants to other schemas do not help.
  const [current]=await connection.execute('SELECT DATABASE() AS databaseName');
  const schema=current[0]?.databaseName;
  assert(typeof schema==='string'&&/^[A-Za-z0-9_]+$/.test(schema),'Trigger metadata visibility is indeterminate');
  const [grantRows]=await connection.query('SHOW GRANTS');
  const grants=grantRows.flatMap(row=>Object.values(row));
  const hasTrigger=privileges=>privileges.split(',').some(value=>/^(?:TRIGGER|ALL PRIVILEGES)$/i.test(value.trim()));
  const directGlobal=grants.some(grant=>typeof grant==='string'&&/^GRANT (.+) ON \*\.\* TO /i.test(grant)&&hasTrigger(grant.match(/^GRANT (.+) ON \*\.\* TO /i)[1]));
  const safeRevokes=grants.every(grant=>{
    if(typeof grant!=='string')return false;
    if(!/^REVOKE /i.test(grant))return true;
    const revoke=grant.match(/^REVOKE (.+) ON (.+) FROM /i);
    if(!revoke)return false;
    if(!hasTrigger(revoke[1]))return true;
    const otherSchema=revoke[2].match(/^(?:`([A-Za-z0-9_]+)`|"([A-Za-z0-9_]+)"|([A-Za-z0-9_]+))\.\*$/);
    return Boolean(otherSchema&&(otherSchema[1]??otherSchema[2]??otherSchema[3]).toLowerCase()!==schema.toLowerCase());
  });
  assert(directGlobal&&safeRevokes,'Verified direct TRIGGER visibility is required for all publication destinations');
  // Reject every trigger, not only INSERT/UPDATE, while the same table MDL is held.
  const [triggers]=await connection.execute(`SELECT TRIGGER_NAME AS triggerName,EVENT_OBJECT_TABLE AS tableName,ACTION_TIMING AS actionTiming,EVENT_MANIPULATION AS eventName FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE IN (${slots(names)}) ORDER BY TRIGGER_NAME`,names);
  assert(triggers.length===0,'Publication destinations must have no triggers');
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
    assert(receipt && receipt.releaseKey===RELEASE_KEY && receipt.bankKey===bank.key && receipt.questionNum===row.questionNum && receipt.sourceContentVersion!==null && receipt.sourceContentVersion!==undefined && Number(receipt.sourceContentVersion)===0,'Snapshot source mismatch');
    const payload=JSON.parse(receipt.payload);
    const expected={kind:'additive-insert',before:null,packageSha256:pkg.packageSha256,sourceItemId:source.itemId,inserted:{id:row.id,...projectStored(row),reviewStatus:'approved',reviewedBy:ACTOR,reviewedAt:payload.inserted.reviewedAt}};
    assert(receipt.contentHash===digest(payload) && digest(payload)===digest(expected) && new Date(row.reviewedAt).toISOString()===payload.inserted.reviewedAt,'Snapshot exact payload mismatch');
  }
}
/** Module-private primitive. Only publish() supplies validated package/target/receipts. */
async function transact(connection,pkg,{intentFile,targetSha256,beforeCommit,beforeInsert}) {
  assert(typeof beforeCommit==='function','Durable private receipt callback required');
  assert(typeof beforeInsert==='function','Continuous privilege stability callback required');
  privateDirectory(dirname(intentFile));
  assert(pkg.releaseKey===RELEASE_KEY && pkg.reviewAttribution===ACTOR && pkg.total===pkg.banks.reduce((n,b)=>n+b.count,0),'Invalid package envelope');
  const {packageSha256,...payload}=pkg; assert(digest(payload)===packageSha256,'Package mutated after validation');
  for (const bank of pkg.banks) assert(bank.rows.length===bank.count && digest(bank.rows)===bank.payloadSha256 && bank.crosswalk.length===bank.count,'Invalid package rows');
  const keys=pkg.banks.map(b=>b.key);assert(new Set(keys).size===keys.length,'Duplicate bank keys');
  const [locks]=await connection.execute('SELECT GET_LOCK(?, 10) AS acquired',[RELEASE_KEY]);assert(Number(locks[0]?.acquired)===1,'Release lock unavailable');
  let started=false,commitAttempted=false,committed=false,rollbackUnconfirmed=false,result,error;
  const cleanupErrors=[];
  try {
    // Authoritative interlock is checked while owning the database release lock,
    // before any SQL session/transaction or data writes, independent of --out.
    assert(!lstatSync(intentFile,{throwIfNoEntry:false}),'Commit-intent receipt exists; reconcile read-only before any retry');
    await connection.execute("SET SESSION time_zone = '+00:00'");
    await connection.execute('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.execute('SET SESSION innodb_lock_wait_timeout = 30');
    const [session]=await connection.execute('SELECT @@session.time_zone AS timeZone, @@session.transaction_isolation AS isolationLevel');
    assert(session[0]?.timeZone==='+00:00' && session[0]?.isolationLevel==='REPEATABLE-READ','Publishing session must be UTC and REPEATABLE READ');
    await connection.beginTransaction();started=true;
    const baseline=await outside(connection,keys),stored=new Map();
    for (const bank of pkg.banks) assert((await cohort(connection,bank.key,true)).length===0,'Target questions already exist; reconcile, never overwrite');
    const initialMeta=await metadata(connection,keys,true),initialSnapshots=await snapshots(connection,keys,true);
    assert(initialMeta.length===0 && initialSnapshots.length===0,'Target metadata/snapshots already exist; reconcile, never overwrite');
    await verifyTransactionalTables(connection);
    // The same guard must remain connected through the MDL-locked visibility
    // scan, not merely through login. No INSERT is permitted after guard loss.
    await beforeInsert();
    await beforeCommit({phase:'empty-target-baseline',packageSha256,banks:keys,questions:[],metadata:[],outside:baseline});
    const reviewedAt=new Date(Math.floor(Date.now()/1000)*1000);
    const verifyQuestions=async bank=>{
      const rows=verifyStored(bank,await cohort(connection,bank.key,true),'approved');
      assert(rows.every(row=>row.reviewedBy===ACTOR && Number(row.reviewedEpoch)===reviewedAt.getTime()/1000 && new Date(row.reviewedAt).getTime()===reviewedAt.getTime()),'Review attribution/UTC epoch mismatch');
      return rows;
    };
    for (const bank of pkg.banks) {
      const fields=[...COLUMNS,'reviewStatus','reviewedBy','reviewedAt'];
      const values=bank.rows.flatMap(row=>[...COLUMNS.map(k=>row[k]),'approved',ACTOR,reviewedAt]);
      const [insert]=await connection.execute(`INSERT INTO questions (${fields.map(k=>'`'+k+'`').join(',')}) VALUES ${bank.rows.map(()=>`(${slots(fields)})`).join(',')}`,values);
      assert(insert.affectedRows===bank.count,'Question insert count mismatch');
      const rows=await verifyQuestions(bank);
      const snapshotValues=rows.flatMap(row=>{
        const source=bank.crosswalk.find(s=>s.questionNum===row.questionNum);
        assert(source && source.payloadSha256===digest(projectStored(row)),'Source crosswalk mismatch');
        const payload={kind:'additive-insert',before:null,packageSha256,sourceItemId:source.itemId,inserted:{id:row.id,...projectStored(row),reviewStatus:'approved',reviewedBy:ACTOR,reviewedAt:reviewedAt.toISOString()}};
        return [RELEASE_KEY,bank.key,row.id,row.questionNum,0,digest(payload),JSON.stringify(payload)];
      });
      const [snap]=await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${rows.map(()=>'(?,?,?,?,?,?,?)').join(',')}`,snapshotValues);assert(snap.affectedRows===bank.count,'Snapshot insert count mismatch');
      const [meta]=await connection.execute('INSERT INTO question_bank_meta (bankKey,modules,moduleTargets,formulaLinks,totalQuestions,contentVersion,blueprintVersion,minCalcPerMock,recallTargetPct) VALUES (?,?,NULL,NULL,?,1,1,NULL,NULL)',[bank.key,JSON.stringify(bank.modules),bank.count]);assert(meta.affectedRows===1,'Metadata insert count mismatch');
    }
    // Do not trust rows cached before later inserts/triggers. Re-read the complete
    // cohort after the last INSERT, then verify receipts against that final state.
    for(const bank of pkg.banks)stored.set(bank.key,await verifyQuestions(bank));
    verifyMeta(pkg,await metadata(connection,keys,true));verifySnapshots(pkg,stored,await snapshots(connection,keys,true));
    assert(digest(await outside(connection,keys,true))===digest(baseline),'Outside-bank inventory changed');
    const crosswalk=pkg.banks.flatMap(bank=>bank.crosswalk.map(item=>({...item,bankKey:bank.key,databaseId:stored.get(bank.key).find(row=>row.questionNum===item.questionNum).id})));
    result={mode:'publish',packageSha256,rows:pkg.total,banks:keys.length,reviewAttribution:ACTOR,reviewedAt:reviewedAt.toISOString(),reviewedEpoch:reviewedAt.getTime()/1000,outside:baseline,crosswalk};
    const verified={phase:'verified-before-commit',...result,targetSha256};
    await beforeCommit(verified);
    privateWrite(intentFile,verified); // O_EXCL + file fsync + directory fsync.
    commitAttempted=true;await connection.commit();committed=true;
  } catch(cause) {
    error=cause;
    // Never send more SQL after an unacknowledged COMMIT or ROLLBACK.
    if(started&&!commitAttempted)try {await connection.rollback();}catch(cleanup){rollbackUnconfirmed=true;cleanupErrors.push('rollback: '+cleanup.message);}
  } finally {
    if((!commitAttempted||committed)&&!rollbackUnconfirmed)try {await connection.execute('SELECT RELEASE_LOCK(?) AS released',[RELEASE_KEY]);}catch(cleanup){cleanupErrors.push('unlock: '+cleanup.message);}
  }
  if(error){
    error.commitOutcome=commitAttempted?'unknown':'not-attempted';
    error.rollbackOutcome=rollbackUnconfirmed?'unconfirmed':started&&!commitAttempted?'acknowledged':'not-attempted';
    error.discardConnection=(commitAttempted&&!committed)||rollbackUnconfirmed;error.cleanupErrors=cleanupErrors;
    if(error.discardConnection)try {connection.destroy();error.connectionDestroyed=true;}catch(cleanup){cleanupErrors.push('destroy: '+cleanup.message);}
    throw error;
  }
  return {...result,commitOutcome:committed?'acknowledged':'not-attempted',cleanupErrors};
}
function checkedOutput(out) {
  out=resolve(out??'/home/ubuntu/reviews/all-banks-20261212/import');privateDirectory(out);
  const realOut=realpathSync(out),realRoot=realpathSync(ROOT);
  assert(realOut!==realRoot&&!realOut.startsWith(realRoot+'/'),'Private artifacts must be outside repository');return out;
}
async function acquireGrantStability(mysql,options) {
  const guard=await mysql.createConnection({...options,timezone:'Z',multipleStatements:false});
  try {
    await guard.execute('SET SESSION lock_wait_timeout = 30');
    // MySQL 8.0.22+ silently makes grant-table FOR SHARE reads nonlocking.
    // A real table READ lock fences direct global grants and partial-revoke
    // attributes before writer login, without modifying account permissions.
    await guard.query('LOCK TABLES mysql.user READ');
    const [rows]=await guard.execute("SELECT CURRENT_USER() AS account, @@server_uuid AS serverUuid, CONNECTION_ID() AS connectionId, Trigger_priv AS triggerPrivilege FROM mysql.user WHERE CONCAT(User,'@',Host)=CURRENT_USER()");
    assert(rows.length===1&&rows[0].triggerPrivilege==='Y'&&typeof rows[0].account==='string'&&typeof rows[0].serverUuid==='string','Stable direct global TRIGGER privilege is required before publisher login');
    return {connection:guard,account:rows[0].account,serverUuid:rows[0].serverUuid,connectionId:rows[0].connectionId};
  } catch(error) {
    error.cleanupErrors??=[];
    try{await guard.query('UNLOCK TABLES');}catch(cleanup){error.cleanupErrors.push('guard unlock: '+cleanup.message);}
    try{await guard.end();}catch(cleanup){error.cleanupErrors.push('guard close: '+cleanup.message);try{guard.destroy();}catch(destroy){error.cleanupErrors.push('guard destroy: '+destroy.message);}}
    throw error;
  }
}
async function databaseOperation(mode,{out,confirm,targetSha256:confirmedTarget}={}) {
  // No caller-supplied connection, package, target resolver or receipt callback.
  const pkg=loadPackage();out=checkedOutput(out);
  const {activeScriptConnection}=await import('./lib/activeScriptConnection.mjs');const target=activeScriptConnection();
  assert(target.external && target.options.ssl?.rejectUnauthorized===true && target.options.ssl?.verifyIdentity===true,'Authoritative verified-TLS target required');
  const identity={host:target.options.host,port:target.options.port,database:target.options.database},targetSha256=digest(identity);
  const intentFile=commitIntentPath(targetSha256);
  if(mode==='publish') {
    assert(confirm===pkg.packageSha256&&confirmedTarget===targetSha256,'Exact package and target confirmation required');
    prepareIntentDirectory();
  }
  const operation=`${Date.now()}-${process.pid}`;
  const {default:mysql}=await import('mysql2/promise');
  let connection,stability,primaryError,result;
  const cleanupErrors=[];
  const verifyGuard=async()=>{
    const [guardSession]=await stability.connection.execute('SELECT CONNECTION_ID() AS connectionId');
    assert(guardSession[0]?.connectionId===stability.connectionId,'Privilege stability guard was not continuous through trigger verification');
  };
  try {
    stability=mode==='publish'?await acquireGrantStability(mysql,target.options):null;
    connection=await mysql.createConnection({...target.options,timezone:'Z',multipleStatements:false});
    if(stability){
      const [session]=await connection.execute('SELECT CURRENT_USER() AS account, @@server_uuid AS serverUuid');
      assert(session[0]?.account===stability.account&&session[0]?.serverUuid===stability.serverUuid,'Publisher account/server differs from privilege stability guard');
      await verifyGuard();
    }
    privateWrite(resolve(out,`${operation}-${mode}-prepared.json`),{mode,packageSha256:pkg.packageSha256,targetSha256,identity});
    result=mode==='preflight'?await preflight(connection,pkg):await transact(connection,pkg,{intentFile,targetSha256,beforeInsert:verifyGuard,beforeCommit:receipt=>privateWrite(resolve(out,`${operation}-${mode}-${receipt.phase}.json`),{...receipt,targetSha256})});
    try {privateWrite(resolve(out,`${operation}-${mode}-receipt.json`),result);}catch(cause){cause.commitOutcome=result.commitOutcome??'read-only';throw cause;}
  } catch(cause) {
    primaryError=cause;
  } finally {
    try {if(connection){if(primaryError?.discardConnection){if(!primaryError.connectionDestroyed)connection.destroy();}else await connection.end();}}
    catch(cause){cleanupErrors.push('writer close: '+cause.message);try{connection.destroy();}catch(destroy){cleanupErrors.push('writer destroy: '+destroy.message);}}
    if(stability){
      try{await stability.connection.query('UNLOCK TABLES');}catch(cause){cleanupErrors.push('guard unlock: '+cause.message);}
      try{await stability.connection.end();}catch(cause){cleanupErrors.push('guard close: '+cause.message);try{stability.connection.destroy();}catch(destroy){cleanupErrors.push('guard destroy: '+destroy.message);}}
    }
  }
  const outcome=primaryError??result;
  outcome.cleanupErrors=[...(outcome.cleanupErrors??[]),...cleanupErrors];
  if(outcome.cleanupErrors.length){
    try{privateWrite(resolve(out,`${operation}-${mode}-cleanup.json`),{targetSha256,commitOutcome:outcome.commitOutcome??'not-attempted',rollbackOutcome:outcome.rollbackOutcome,cleanupErrors:outcome.cleanupErrors});}
    catch(cause){outcome.cleanupErrors.push('cleanup receipt: '+cause.message);}
  }
  if(primaryError){
    console.error(JSON.stringify({error:primaryError.message,commitOutcome:primaryError.commitOutcome??'not-attempted',rollbackOutcome:primaryError.rollbackOutcome,cleanupErrors:primaryError.cleanupErrors,intentFile,recovery:'Do not retry publication. Reconcile source IDs, exact payloads, snapshots and metadata read-only against the fixed commit intent first.'}));
    throw primaryError;
  }
  return {...result,targetSha256};
}
/** Only exported production writer: owns package, target, connection and receipts. */
export async function publish(options={}) {return databaseOperation('publish',options);}
export async function main(argv=process.argv.slice(2)) {
  const args=new Map();for(const arg of argv){const i=arg.indexOf('=');assert(i>0,'Arguments require --name=value');const name=arg.slice(0,i);assert(!args.has(name),'Duplicate argument');args.set(name,arg.slice(i+1));}
  assert([...args.keys()].every(k=>['--mode','--out','--confirm','--target-sha256'].includes(k)),'Unknown argument');
  const mode=args.get('--mode')??'dry-run';assert(['dry-run','preflight','publish'].includes(mode),'Unknown mode');
  let result;
  if(mode==='dry-run') {
    const pkg=loadPackage(),out=checkedOutput(args.get('--out'));
    result={mode,packageSha256:pkg.packageSha256,rows:pkg.total,banks:pkg.banks.map(({rows,crosswalk,...b})=>b),dbConnected:false};
    privateWrite(resolve(out,`${Date.now()}-${process.pid}-dry-run.json`),result);
  } else result=await databaseOperation(mode,{out:args.get('--out'),confirm:args.get('--confirm'),targetSha256:args.get('--target-sha256')});
  console.log(JSON.stringify({mode,packageSha256:result.packageSha256,targetSha256:result.targetSha256,rows:result.rows??0,empty:result.empty,commitOutcome:result.commitOutcome,cleanupErrors:result.cleanupErrors,dbConnected:result.dbConnected}));
  return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(error=>{console.error('All-bank activation failed:',error.message);process.exitCode=1;});
