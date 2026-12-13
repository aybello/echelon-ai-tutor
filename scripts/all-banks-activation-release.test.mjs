import test from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, statSync, rmSync, chmodSync, existsSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ACTOR, ROOT, RELEASE_KEY, APPROVED_COUNTS, COLUMNS, digest, loadPackage, validateRows } from './lib/allBanksActivation.mjs';
import * as production from './all-banks-activation-release.mjs';
const {preflight,privateDirectory,privateWrite}=production;
// Test-owned instrumentation: an isolated in-memory module copy exposes the
// private primitive. Production has no injected loader, environment test flag,
// fixture callback, or exported transaction entry point.
const original=readFileSync(new URL('./all-banks-activation-release.mjs',import.meta.url),'utf8');
const instrumented=original.replace(/^#!.*\n/,'').replace("'./lib/allBanksActivation.mjs'",JSON.stringify(new URL('./lib/allBanksActivation.mjs',import.meta.url).href)).replace(/^if\(process\.argv\[1\].*$/m,'')+'\nexport {transact as fixtureTransact,commitIntentPath,acquireGrantStability,publicationKeys};\n';
const {fixtureTransact,commitIntentPath,acquireGrantStability,publicationKeys}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
const targetSha256=digest({host:'offline-only.invalid',port:3306,database:'fixture'});
function sample() {
  const rows=[1,2].map(questionNum=>Object.fromEntries(COLUMNS.map(k=>[k,k==='bankKey'?'test-bank':k==='questionNum'?questionNum:k==='correctIndex'?0:k==='options'?'["A","B","C","D"]':k==='steps'?null:`value-${k}-${questionNum}`])));
  const bank={key:'test-bank',count:2,modules:rows.map(r=>r.module),rows,payloadSha256:digest(rows),crosswalk:rows.map(r=>({itemId:`SOURCE-${r.questionNum}`,questionNum:r.questionNum,payloadSha256:digest(r)}))};
  const payload={releaseKey:RELEASE_KEY,reviewAttribution:ACTOR,total:2,banks:[bank]};return {...payload,packageSha256:digest(payload)};
}
async function transact(db,pkg=sample(),{beforeCommit=()=>{},intentFile,...rest}={}) {
  const dir=intentFile?null:mkdtempSync(join(tmpdir(),'activation-intent-'));
  try{return await fixtureTransact(db,pkg,{intentFile:intentFile??join(dir,'intent.json'),targetSha256,keys:publicationKeys(pkg),beforeCommit,releaseGuard:async()=>{},discardGuard:()=>{},...rest});}
  finally{if(dir)rmSync(dir,{recursive:true});}
}
class FakeDb {
  rows=[{id:1,bankKey:'other',question:'protected content',reviewStatus:'approved',reviewedBy:'original',reviewedAt:new Date('2025-01-01Z')}];
  meta=[{bankKey:'other',totalQuestions:1,contentVersion:7}];
  snapshots=[{releaseKey:'other-release',bankKey:'other',questionId:1,questionNum:1,sourceContentVersion:7,contentHash:'original',payload:'protected payload'}];
  tables=['questions','question_bank_meta','question_content_snapshots'].map(tableName=>({tableName,tableType:'BASE TABLE',engine:'InnoDB'}));
  triggers=[];
  schema='fixture';grants=['GRANT SELECT, INSERT, TRIGGER ON *.* TO `operator`@`%`'];
  sql=[];committed=false;rolledBack=false;destroyed=false;locked=true;failSnapshot=false;failCommit=false;failUnlock=false;failRollback=false;corrupt=false;lateMutation=null;
  state(){return structuredClone({rows:this.rows,meta:this.meta,snapshots:this.snapshots});}
  async beginTransaction(){this.sql.push('BEGIN');this.initial=this.state();}
  async commit(){this.sql.push('COMMIT');this.committed=true;if(this.failCommit)throw new Error('commit reply lost');}
  async rollback(){this.sql.push('ROLLBACK');if(this.failRollback)throw new Error('rollback failed');Object.assign(this,structuredClone(this.initial));this.rolledBack=true;}
  destroy(){this.destroyed=true;}
  async query(sql){this.sql.push(sql);if(/^SELECT id FROM (questions|question_bank_meta|question_content_snapshots) LIMIT 0$/.test(sql))return [[]];if(sql==='SHOW GRANTS')return [this.grants.map(grant=>({'Grants for operator':grant}))];throw new Error('Unexpected query '+sql);}
  async execute(sql,args=[]){
    this.sql.push(sql);
    if(sql.includes('GET_LOCK'))return [[{acquired:this.locked?1:0}]];
    if(sql.includes('RELEASE_LOCK')){if(this.failUnlock)throw new Error('unlock failed');return [[{released:1}]];}
    if(sql.startsWith('SET SESSION'))return [{affectedRows:0}];
    if(sql.includes('@@session.time_zone'))return [[{timeZone:'+00:00',isolationLevel:'REPEATABLE-READ'}]];
    if(sql==='SELECT DATABASE() AS databaseName')return [[{databaseName:this.schema}]];
    if(sql.includes('information_schema.TABLES'))return [structuredClone(this.tables)];
    if(sql.includes('information_schema.TRIGGERS'))return [structuredClone(this.triggers)];
    if(sql.includes('NOT IN')){
      const rows=sql.includes('FROM questions')?this.rows:sql.includes('FROM question_bank_meta')?this.meta:this.snapshots;
      return [structuredClone(rows.filter(row=>row.bankKey==null||!args.includes(row.bankKey)))];
    }
    if(sql.startsWith('SELECT id,'))return [this.rows.filter(r=>r.bankKey===args[0]).map(r=>({...r,reviewedEpoch:r.reviewedAt?.getTime()/1000,...(this.corrupt?{question:'corrupted'}:{})}))];
    if(sql.startsWith('SELECT * FROM question_bank_meta'))return [structuredClone(this.meta.filter(r=>args.includes(r.bankKey)))];
    if(sql.startsWith('SELECT releaseKey,'))return [structuredClone(this.snapshots.filter(r=>r.releaseKey===args[0]||args.slice(1).includes(r.bankKey)))];
    if(sql.startsWith('INSERT INTO questions ')){
      const n=COLUMNS.length+3;
      for(let i=0;i<args.length;i+=n){const v=args.slice(i,i+n);this.rows.push({id:this.rows.length+101,...Object.fromEntries(COLUMNS.map((k,j)=>[k,v[j]])),reviewStatus:v[COLUMNS.length],reviewedBy:v[COLUMNS.length+1],reviewedAt:v[COLUMNS.length+2]});}
      return [{affectedRows:args.length/n}];
    }
    if(sql.startsWith('INSERT INTO question_content_snapshots ')){
      if(this.failSnapshot)throw new Error('snapshot failure');
      for(let i=0;i<args.length;i+=7){const v=args.slice(i,i+7);this.snapshots.push({releaseKey:v[0],bankKey:v[1],questionId:v[2],questionNum:v[3],sourceContentVersion:v[4],contentHash:v[5],payload:v[6]});}return [{affectedRows:args.length/7}];
    }
    if(sql.startsWith('INSERT INTO question_bank_meta ')){
      this.meta.push({bankKey:args[0],modules:args[1],totalQuestions:args[2],contentVersion:1,blueprintVersion:1,moduleTargets:null,formulaLinks:null,minCalcPerMock:null,recallTargetPct:null});
      this.lateMutation?.(this);return [{affectedRows:1}];
    }
    throw new Error(`Unexpected SQL ${sql}`);
  }
}
test('actual immutable package validates the fixed 15 variable-count banks and unique source IDs',()=>{
  const p=loadPackage();assert.equal(p.banks.length,15);assert.equal(p.total,4024);assert.equal(p.total,Object.values(APPROVED_COUNTS).reduce((a,b)=>a+b,0));assert.equal(new Set(p.banks.flatMap(b=>b.crosswalk.map(c=>c.itemId))).size,p.total);
});
test('row validator refuses wrong identity, answer, overlong source and published source status',()=>{
  const base=JSON.parse(readFileSync(join(ROOT,'content/us-banks/ca-water-treatment-t1/questions/bank-280.json')));const config=JSON.parse(readFileSync(join(ROOT,'content/us-banks/ca-water-treatment-t1/config.json')));
  for(const mutation of [r=>r[0].bankKey='wrong',r=>r[0].correctIndex=8,r=>r[0].sourceTitle='x'.repeat(256),r=>r[0].reviewStatus='approved',r=>r[1].itemId=r[0].itemId]){const rows=structuredClone(base);mutation(rows);assert.throws(()=>validateRows(config,rows));}
});
test('production exports no raw writer or fixture injection seam',()=>{
  assert.deepEqual(Object.keys(production).sort(),['main','preflight','privateDirectory','privateWrite','publish']);
  assert.equal(production.transact,undefined);assert.equal(production.fixtureTransact,undefined);
  assert(original.includes('const pkg=loadPackage();out=checkedOutput(out)'));
  assert(!/NODE_ENV|NODE_TEST_CONTEXT|testOnly|fixtureTransact/.test(original));
});
test('fixed intent path contains only target digest, independent of evidence directories',()=>{
  assert.equal(commitIntentPath(targetSha256),`/home/ubuntu/.local/state/echelon-releases/${RELEASE_KEY}/${targetSha256}-commit-intent.json`);
  assert.throws(()=>commitIntentPath('../host-cleartext'));
});
test('preflight is SELECT-only and reports dirty targets without writing',async()=>{const db=new FakeDb(),initial=db.state();assert.equal((await preflight(db,sample())).empty,true);db.rows.push({bankKey:'test-bank'});assert.equal((await preflight(db,sample())).empty,false);assert(db.sql.every(s=>s.startsWith('SELECT ')&&!s.includes('FOR UPDATE')));assert.deepEqual(db.rows.slice(0,1),initial.rows);});
test('additive commit verifies source IDs, snapshots, attribution, counts and durable intent ordering',async()=>{
  const db=new FakeDb(),phases=[],dir=mkdtempSync(join(tmpdir(),'activation-order-')),intentFile=join(dir,'intent.json');
  try{
    const commit=db.commit.bind(db);db.commit=async()=>{assert(existsSync(intentFile));const r=JSON.parse(readFileSync(intentFile));assert.equal(r.phase,'verified-before-commit');assert.equal(r.targetSha256,targetSha256);assert.equal(r.rows,2);return commit();};
    const result=await transact(db,sample(),{intentFile,beforeCommit:async receipt=>{assert.equal(db.committed,false);phases.push(receipt.phase);}});
    assert.equal(result.rows,2);assert.equal(db.committed,true);assert.deepEqual(phases,['empty-target-baseline','verified-before-commit']);assert(db.rows.filter(r=>r.bankKey==='test-bank').every(r=>r.reviewStatus==='approved'&&r.reviewedBy===ACTOR));assert.equal(JSON.parse(db.snapshots.find(r=>r.releaseKey===RELEASE_KEY).payload).sourceItemId,'SOURCE-1');
    assert(db.sql.every(s=>!/^\s*(UPDATE|DELETE|REPLACE|ALTER|DROP)/i.test(s)));assert(db.sql.at(-1).includes('RELEASE_LOCK'));
    const engine=db.sql.findIndex(s=>s.includes('information_schema.TABLES')),firstInsert=db.sql.findIndex(s=>s.startsWith('INSERT'));
    assert(engine<firstInsert);for(const table of ['questions','question_bank_meta','question_content_snapshots'])assert(db.sql.slice(db.sql.indexOf('BEGIN'),engine).some(s=>s===`SELECT id FROM ${table} LIMIT 0`));
    assert(db.sql.slice(db.sql.findLastIndex(s=>s.startsWith('INSERT'))+1).some(s=>s.startsWith('SELECT id,')&&s.includes('FOR UPDATE')));
  }finally{rmSync(dir,{recursive:true});}
});
test('unknown commit blocks retry under lock even with a different evidence callback/output',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'activation-retry-')),intentFile=join(dir,'intent.json'),db=new FakeDb();db.failCommit=true;
  try{
    await assert.rejects(transact(db,sample(),{intentFile}),e=>e.commitOutcome==='unknown');assert(existsSync(intentFile));
    const retry=new FakeDb();await assert.rejects(transact(retry,sample(),{intentFile,beforeCommit:()=>{throw Error('different output must not help');}}),/Commit-intent receipt exists/);
    assert(retry.sql[0].includes('GET_LOCK'));assert(retry.sql.at(-1).includes('RELEASE_LOCK'));assert(retry.rolledBack);assert(!retry.sql.some(s=>s.startsWith('INSERT')));
  }finally{rmSync(dir,{recursive:true});}
});
for(const defect of ['MyISAM','VIEW','missing','duplicate'])test(`destination ${defect} refuses before any INSERT`,async()=>{
  const db=new FakeDb(),initial=db.state();
  if(defect==='MyISAM')db.tables[0].engine='MyISAM';if(defect==='VIEW')db.tables[1].tableType='VIEW';if(defect==='missing')db.tables.pop();if(defect==='duplicate')db.tables[2]={...db.tables[0]};
  await assert.rejects(transact(db),/InnoDB BASE TABLE/);assert(!db.sql.some(s=>s.startsWith('INSERT')));assert.deepEqual(db.state(),initial);assert(db.rolledBack);
});
for(const tableName of ['questions','question_bank_meta','question_content_snapshots'])for(const eventName of ['INSERT','UPDATE','DELETE'])test(`${tableName} ${eventName} trigger refuses before INSERT and preserves existing state`,async()=>{
  const db=new FakeDb(),initial=db.state();db.triggers=[{triggerName:'unsafe_hidden_write',tableName,eventName,actionTiming:'AFTER'}];
  await assert.rejects(transact(db),/must have no triggers/);assert(!db.sql.some(s=>s.startsWith('INSERT')));assert.deepEqual(db.state(),initial);assert(db.rolledBack);
  const check=db.sql.findIndex(s=>s.includes('information_schema.TRIGGERS'));assert(check>db.sql.indexOf('BEGIN'));assert(db.sql.slice(0,check).filter(s=>s.includes('LIMIT 0')).length===3);
});
for(const [name,grants]of Object.entries({
  missing:['GRANT SELECT, INSERT ON *.* TO `operator`@`%`'],
  roleOnly:['GRANT `trigger_role`@`%` TO `operator`@`%`'],
  unrelatedSchema:['GRANT SELECT, INSERT, TRIGGER ON `other`.* TO `operator`@`%`'],
  targetRevoke:['GRANT ALL PRIVILEGES ON *.* TO `operator`@`%`','REVOKE TRIGGER ON "fixture".* FROM "operator"@"%"'],
  targetCaseRevoke:['GRANT TRIGGER ON *.* TO `operator`@`%`','REVOKE TRIGGER ON `FIXTURE`.* FROM `operator`@`%`'],
  unknownRevoke:['GRANT TRIGGER ON *.* TO `operator`@`%`','REVOKE TRIGGER ON *.* FROM `operator`@`%`'],
  malformedRevoke:['GRANT TRIGGER ON *.* TO `operator`@`%`','REVOKE something unrecognized'],
}))test(`indeterminate trigger visibility ${name} refuses before any INSERT even with zero visible triggers`,async()=>{
  const db=new FakeDb(),initial=db.state();db.grants=grants;await assert.rejects(transact(db),/TRIGGER visibility/);assert(!db.sql.some(s=>s.startsWith('INSERT')));assert(!db.sql.some(s=>s.includes('information_schema.TRIGGERS')));assert.deepEqual(db.state(),initial);assert(db.rolledBack);
});
test('direct global trigger visibility accepts explicit unrelated-schema partial revokes under destination locks',async()=>{
  const db=new FakeDb();db.grants=['GRANT SELECT, INSERT, TRIGGER ON *.* TO `operator`@`%`','REVOKE INSERT, TRIGGER ON "mysql".* FROM "operator"@"%"'];await transact(db);assert(db.committed);
  const grant=db.sql.indexOf('SHOW GRANTS'),trigger=db.sql.findIndex(s=>s.includes('information_schema.TRIGGERS')),insert=db.sql.findIndex(s=>s.startsWith('INSERT'));assert(grant>db.sql.indexOf('BEGIN')&&grant<trigger&&trigger<insert);assert(db.sql.slice(0,grant).filter(s=>s.includes('LIMIT 0')).length===3);
});
function grantFixture(rows=[{account:'operator@localhost',serverUuid:'fixture-server',connectionId:123,triggerPrivilege:'Y',activeRoles:'NONE'}],events=[]) {
  const raw=new EventEmitter();let checks=0;
  const connection={
    async execute(sql){events.push(sql);if(sql.includes('FROM mysql.user'))return [rows];if(sql.includes('CONNECTION_ID')){checks++;return [[{connectionId:123}]];}return [[]];},
    async query(sql){events.push(sql);return [[]];},
  };
  raw.promise=()=>connection;raw.destroy=()=>{events.push('GUARD DESTROY');raw.emit('end');};
  return {events,connection,raw,get checks(){return checks;},driver:{createConnection(options){assert.equal(options.multipleStatements,false);events.push('GUARD AUTH');return raw;}}};
}
test('supported guard is acquired before writer login and retired only after acknowledged unlock',async()=>{
  const f=grantFixture(),g=await acquireGrantStability(f.driver,{});
  assert.equal(g.account,'operator@localhost');assert.equal(g.serverUuid,'fixture-server');
  assert(f.events.indexOf('SET SESSION wait_timeout = 10')<f.events.indexOf('FLUSH TABLES WITH READ LOCK'));
  assert(f.events.indexOf('SET SESSION lock_wait_timeout = 3')<f.events.indexOf('FLUSH TABLES WITH READ LOCK'));
  assert(!f.events.some(s=>s.startsWith('LOCK TABLES')));await g.verify();await g.release();
  assert.equal(f.events.filter(s=>s==='UNLOCK TABLES').length,1);assert.equal(f.events.at(-1),'GUARD DESTROY');assert.throws(g.check,/closed/);
});
for(const [name,rows]of Object.entries({missing:[],noDirect:[{account:'x',serverUuid:'y',connectionId:1,triggerPrivilege:'N',activeRoles:'NONE'}],activeRole:[{account:'x',serverUuid:'y',connectionId:1,triggerPrivilege:'Y',activeRoles:'`role`@`%`'}],ambiguous:[{},{}]}))test(`guard rejects ${name} before writer login`,async()=>{
  const f=grantFixture(rows);await assert.rejects(acquireGrantStability(f.driver,{}),/before publisher login/);assert.equal(f.events.at(-1),'GUARD DESTROY');assert(!f.events.includes('UNLOCK TABLES'));
});
test('global read lock denial aborts without retry or fallback',async()=>{
  const f=grantFixture();f.connection.query=async sql=>{f.events.push(sql);throw Error('global read lock denied');};
  await assert.rejects(acquireGrantStability(f.driver,{}),/denied/);assert.equal(f.events.filter(s=>s==='FLUSH TABLES WITH READ LOCK').length,1);assert.equal(f.events.at(-1),'GUARD DESTROY');
});
test('guard asynchronous disconnect rejects continuity without a fallback query',async()=>{
  const f=grantFixture(),g=await acquireGrantStability(f.driver,{});f.raw.emit('error',Error('synthetic socket loss'));
  await assert.rejects(g.verify(),/synthetic socket loss/);assert.equal(f.events.at(-1),'GUARD DESTROY');assert(!f.events.includes('UNLOCK TABLES'));
});
test('guard acquisition retains denial when disposing the socket also fails',async()=>{
  const f=grantFixture(),cleanup=[];f.connection.query=async()=>{throw Error('original FTWRL denial');};f.raw.destroy=()=>{throw Error('synthetic destroy failure');};
  await assert.rejects(acquireGrantStability(f.driver,{},cleanup),/original FTWRL denial/);assert.deepEqual(cleanup,['guard destroy: synthetic destroy failure']);
});
test('guard loss after zero scan rolls back before baseline and INSERT',async()=>{
  const db=new FakeDb();await assert.rejects(transact(db,sample(),{releaseGuard:async()=>{assert(db.sql.at(-1).includes('TRIGGERS'));throw Error('guard lost');}}),/guard lost/);
  assert(db.rolledBack);assert(!db.sql.some(s=>s.startsWith('INSERT')||s.includes('NOT IN')||s.includes('FOR UPDATE')));
});
// Execute the real outer writer. Only external services and private paths differ.
async function outerPublication(db,{guardUnlock=false,writerClose=false,guardLoss=false,identityMismatch=false,writerRole=false,permission,mode='publish',existingIntent=false}={}) {
  const dir=mkdtempSync(join(tmpdir(),'activation-outer-')),pkg=sample(),events=[],guard=grantFixture(undefined,events);
  const token=`__outer_${Math.random().toString(36).slice(2)}`;let guardChecks=0;
  guard.connection.execute=async sql=>{
    events.push(sql);
    if(sql.includes('FROM mysql.user'))return [[{account:'operator@localhost',serverUuid:'fixture-server',connectionId:123,triggerPrivilege:'Y',activeRoles:'NONE'}]];
    if(sql.includes('CONNECTION_ID')){guardChecks++;if(guardLoss&&guardChecks===2)throw Error('guard lost after scan');return [[{connectionId:123}]];}
    return [[]];
  };
  guard.connection.query=async sql=>{events.push(sql);if(sql==='UNLOCK TABLES'&&guardUnlock)throw Error('guard unlock failed');return [[]];};
  const execute=db.execute.bind(db),query=db.query.bind(db);db.execute=async(sql,args)=>{
    events.push('WRITER '+sql);
    if(sql.startsWith('SELECT CURRENT_USER()'))return [[{account:identityMismatch?'wrong':'operator@localhost',serverUuid:'fixture-server',activeRoles:writerRole?'`role`@`%`':'NONE'}]];
    return execute(sql,args);
  };db.query=async(sql,args)=>{events.push('WRITER '+sql);return query(sql,args);};
  const begin=db.beginTransaction.bind(db);db.beginTransaction=async()=>{events.push('WRITER BEGIN');return begin();};
  db.end=async()=>{events.push('WRITER END');if(writerClose)throw Error('writer end failed');};
  globalThis[token]={pkg,driver:guard.driver,mysql:{async createConnection(){events.push('WRITER AUTH');return db;}},activeScriptConnection:()=>({external:true,options:{host:'offline-only.invalid',port:3306,database:'fixture',ssl:{rejectUnauthorized:true,verifyIdentity:true}}})};
  const source=original.replace(/^#!.*\n/,'')
    .replace("'./lib/allBanksActivation.mjs'",JSON.stringify(new URL('./lib/allBanksActivation.mjs',import.meta.url).href))
    .replace(/const INTENT_DIRECTORY='[^']*';/,`const INTENT_DIRECTORY=${JSON.stringify(dir)};`)
    .replace('const pkg=loadPackage();out=checkedOutput(out)',`const pkg=globalThis[${JSON.stringify(token)}].pkg;out=checkedOutput(out)`)
    .replace("await import('./lib/activeScriptConnection.mjs')",`globalThis[${JSON.stringify(token)}]`)
    .replace("const {default:mysql}=await import('mysql2/promise');",`const {mysql}=globalThis[${JSON.stringify(token)}];`)
    .replace("const {default:driver}=await import('mysql2');",`const {driver}=globalThis[${JSON.stringify(token)}];`)
    .replace(/^if\(process\.argv\[1\].*$/m,'');
  try{
    const module=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
    const actualTarget=digest({host:'offline-only.invalid',port:3306,database:'fixture'});
    if(existingIntent)privateWrite(join(dir,`${actualTarget}-commit-intent.json`),{preserved:true});
    const options={out:dir,confirm:pkg.packageSha256,targetSha256:actualTarget,allowGlobalReadPause:permission===undefined?'10':permission};
    try{return {result:await(mode==='publish'?module.publish(options):module.main(['--mode=preflight',`--out=${dir}`])),events,guardChecks};}
    catch(error){return {error,events,guardChecks};}
  }finally{delete globalThis[token];rmSync(dir,{recursive:true});}
}
test('outer publication unlocks before every baseline, locking read and INSERT and retains acknowledged result on close failure',async()=>{
  const db=new FakeDb(),{result,error,events,guardChecks}=await outerPublication(db,{writerClose:true});
  assert.equal(error,undefined);assert.equal(result.commitOutcome,'acknowledged');assert.equal(guardChecks,2);assert.deepEqual(result.cleanupErrors,['writer close: writer end failed']);
  const lock=events.indexOf('FLUSH TABLES WITH READ LOCK'),auth=events.indexOf('WRITER AUTH'),unlock=events.indexOf('UNLOCK TABLES'),begin=events.indexOf('WRITER BEGIN');
  assert(lock<auth&&auth<begin&&begin<unlock);
  for(const table of ['questions','question_bank_meta','question_content_snapshots'])assert(events.findIndex(s=>s===`WRITER SELECT id FROM ${table} LIMIT 0`)<unlock);
  assert(events.findIndex(s=>s.includes('WRITER SELECT TRIGGER_NAME'))<unlock);
  for(const [i,event]of events.entries())if(event.includes('WRITER ')&&(event.includes('NOT IN')||event.includes('FOR UPDATE')||event.includes('INSERT INTO')))assert(i>unlock);
  assert.equal(events.filter(s=>s==='UNLOCK TABLES').length,1);assert(db.destroyed);
});
for(const permission of ['',null,'9','010',10])test(`pause interlock rejects ${JSON.stringify(permission)} before any connection`,async()=>{
  const {error,events}=await outerPublication(new FakeDb(),{permission});assert.match(error.message,/explicit/);assert.equal(events.length,0);
});
test('direct publish and CLI publish require explicit pause flag before package or target work',async()=>{
  await assert.rejects(production.publish(),/explicit/);await assert.rejects(production.main(['--mode=publish']),/explicit/);
  for(const mode of ['dry-run','preflight'])await assert.rejects(production.main([`--mode=${mode}`,'--allow-global-read-pause=10']),/publish-only/);
});
test('existing durable intent prevents even guard acquisition',async()=>{const {error,events}=await outerPublication(new FakeDb(),{existingIntent:true});assert.match(error.message,/Commit-intent/);assert.equal(events.length,0);});
test('preflight opens no global guard and remains SELECT-only',async()=>{const db=new FakeDb(),{error,result,events}=await outerPublication(db,{mode:'preflight'});assert.equal(error,undefined);assert(result.empty);assert(!events.includes('GUARD AUTH'));assert(db.sql.every(s=>s.startsWith('SELECT')&&!s.includes('FOR UPDATE')));});
for(const fault of ['guardUnlock','guardLoss','identityMismatch','writerRole'])test(`outer ${fault} aborts before any INSERT and retires guard`,async()=>{
  const db=new FakeDb(),initial=db.state(),{error,events}=await outerPublication(db,{[fault]:true});assert(error);assert(!db.sql.some(s=>s.startsWith('INSERT')));assert.deepEqual(db.state(),initial);assert(events.includes('GUARD DESTROY'));if(['guardUnlock','guardLoss'].includes(fault))assert(db.rolledBack);
});
for(const kind of ['commit','rollback'])test(`outer unknown ${kind} retains original error and sends no further writer SQL`,async()=>{
  const db=new FakeDb();if(kind==='commit')db.failCommit=true;else{db.failSnapshot=true;db.failRollback=true;}
  const {error,events}=await outerPublication(db);assert.equal(error.message,kind==='commit'?'commit reply lost':'snapshot failure');assert.equal(error.commitOutcome,kind==='commit'?'unknown':'not-attempted');assert(db.destroyed);assert(!events.includes('WRITER END'));assert.equal(db.sql.at(-1),kind==='commit'?'COMMIT':'ROLLBACK');
});
async function clockGuard(){
  const token=`__clock_${Math.random().toString(36).slice(2)}`,f=grantFixture();let now=0,fire,cleared=false;
  globalThis[token]={performance:{now:()=>now},setTimeout:fn=>{fire=fn;return {unref(){}};},clearTimeout:()=>{cleared=true;}};
  const source=instrumented.replace("import { performance } from 'node:perf_hooks';",`const {performance,setTimeout,clearTimeout}=globalThis[${JSON.stringify(token)}];`);
  try{const mod=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));return {f,acquire:()=>mod.acquireGrantStability(f.driver,{}),advance(ms){now+=ms;},fire:()=>fire(),get cleared(){return cleared;}};}finally{delete globalThis[token];}
}
for(const stage of ['SET SESSION lock_wait_timeout = 3','FLUSH TABLES WITH READ LOCK','SELECT CONNECTION_ID() AS connectionId','UNLOCK TABLES'])test(`watchdog interrupts unresolved ${stage} without issuing concurrent SQL`,async()=>{
  const c=await clockGuard(),method=stage.startsWith('SET')||stage.startsWith('SELECT')?'execute':'query',base=c.f.connection[method];let entered;
  const ready=new Promise(r=>entered=r);c.f.connection[method]=async sql=>{if(sql===stage){c.f.events.push(sql);entered();return new Promise(()=>{});}return base(sql);};
  let pending;if(stage.startsWith('SELECT')||stage==='UNLOCK TABLES'){const g=await c.acquire();pending=g.release();}else pending=c.acquire();
  await ready;c.advance(10000);c.fire();await assert.rejects(pending,/deadline/);assert.equal(c.f.events.at(-1),'GUARD DESTROY');assert.equal(c.f.events.filter(s=>s==='UNLOCK TABLES').length,stage==='UNLOCK TABLES'?1:0);
});
test('late successful unlock past monotonic deadline fails closed even before timer callback',async()=>{
  const c=await clockGuard(),base=c.f.connection.query;c.f.connection.query=async sql=>{const v=await base(sql);if(sql==='UNLOCK TABLES')c.advance(10001);return v;};const g=await c.acquire();await assert.rejects(g.release(),/deadline/);assert(c.cleared);
});
test('successful handoff clears watchdog so later writer work cannot be interrupted',async()=>{const c=await clockGuard(),g=await c.acquire();await g.release();assert(c.cleared);const n=c.f.events.length;c.advance(20000);c.fire();assert.equal(c.f.events.length,n);});

test('verified durable receipt binds exact UTC epoch before any COMMIT attempt',async()=>{
  const db=new FakeDb();db.failCommit=true;let verified;
  await assert.rejects(transact(db,sample(),{beforeCommit:receipt=>{
    if(receipt.phase!=='verified-before-commit')return;verified=receipt;assert.equal(db.sql.includes('COMMIT'),false);assert(Number.isInteger(receipt.reviewedEpoch));assert.equal(receipt.reviewedAt,new Date(receipt.reviewedEpoch*1000).toISOString());
    for(const row of db.rows.filter(r=>r.bankKey==='test-bank'))assert.equal(row.reviewedAt.getTime(),receipt.reviewedEpoch*1000);
    for(const snapshot of db.snapshots.filter(r=>r.releaseKey===RELEASE_KEY))assert.equal(JSON.parse(snapshot.payload).inserted.reviewedAt,receipt.reviewedAt);
  }}),error=>error.commitOutcome==='unknown');assert(verified);assert.equal(db.rolledBack,false);
});
for(const failure of ['baseline','snapshot','readback','receipt'])test(`failure ${failure} rolls back exact pre-existing state and releases lock`,async()=>{
  const db=new FakeDb(),initial=db.state();db.failSnapshot=failure==='snapshot';db.corrupt=failure==='readback';
  await assert.rejects(transact(db,sample(),{beforeCommit:r=>{if((failure==='baseline'&&r.phase==='empty-target-baseline')||(failure==='receipt'&&r.phase==='verified-before-commit'))throw new Error('durability failure');}}));
  assert.equal(db.committed,false);assert.equal(db.rolledBack,true);assert.deepEqual(db.state(),initial);assert(db.sql.at(-1).includes('RELEASE_LOCK'));
});
for(const [name,mutation] of Object.entries({
  'snapshot wrong release':db=>db.snapshots.at(-1).releaseKey='wrong-release',
  'snapshot null source version':db=>db.snapshots.at(-1).sourceContentVersion=null,
  'snapshot missing source version':db=>delete db.snapshots.at(-1).sourceContentVersion,
  'late target content':db=>db.rows.at(-1).question='changed after snapshot',
  'late target attribution':db=>db.rows.at(-1).reviewedBy='wrong',
  'outside content only':db=>db.rows[0].question='changed content only',
  'outside attribution only':db=>db.rows[0].reviewedBy='wrong',
  'outside timestamp only':db=>db.rows[0].reviewedAt=new Date('2026-01-01Z'),
  'other-release snapshot payload':db=>db.snapshots[0].payload='changed snapshot',
  'other-release snapshot insertion':db=>db.snapshots.push({...db.snapshots[0],questionId:2}),
  'outside metadata':db=>db.meta[0].totalQuestions=99,
}))test(`${name} detected after all inserts; exact outside/target state restored`,async()=>{
  const db=new FakeDb(),initial=db.state();db.lateMutation=mutation;await assert.rejects(transact(db));assert(db.rolledBack);assert.deepEqual(db.state(),initial);assert.equal(db.committed,false);
});
for(const collision of ['questions','metadata','snapshots','same release outside bank'])test(`dirty ${collision} refuses without disturbing seeded state`,async()=>{
  const db=new FakeDb();if(collision==='questions')db.rows.push({...sample().banks[0].rows[0],id:90});if(collision==='metadata')db.meta.push({bankKey:'test-bank',totalQuestions:99});if(collision==='snapshots')db.snapshots.push({releaseKey:'wrong',bankKey:'test-bank',questionId:90});if(collision==='same release outside bank')db.snapshots[0].releaseKey=RELEASE_KEY;
  const initial=db.state();await assert.rejects(transact(db));assert(!db.sql.some(s=>s.startsWith('INSERT')));assert.deepEqual(db.state(),initial);assert(db.rolledBack);
});
test('unavailable lock and mutated package refuse publication',async()=>{
  const locked=new FakeDb();locked.locked=false;await assert.rejects(transact(locked));assert(!locked.sql.includes('BEGIN'));
  const mutated=sample();mutated.banks[0].rows[0].question='altered';const clean=new FakeDb();await assert.rejects(transact(clean,mutated));assert.equal(clean.sql.length,0);
});
test('private artifacts are exclusive mode 0600 and cannot overwrite evidence or follow symlinks',()=>{
  const dir=mkdtempSync(join(tmpdir(),'activation-test-'));try{const file=join(dir,'receipt.json');privateWrite(file,{ok:true});assert.equal(statSync(file).mode&0o777,0o600);assert.throws(()=>privateWrite(file,{ok:false}));const link=join(dir,'link');symlinkSync(file,link);assert.throws(()=>privateWrite(link,{ok:false}));assert.deepEqual(JSON.parse(readFileSync(file)),{ok:true});}finally{rmSync(dir,{recursive:true});}
});
test('intent collision immediately before COMMIT is exclusive and rolls back',async()=>{
  const db=new FakeDb(),initial=db.state(),dir=mkdtempSync(join(tmpdir(),'activation-race-')),intentFile=join(dir,'intent.json');
  try{await assert.rejects(transact(db,sample(),{intentFile,beforeCommit:r=>{if(r.phase==='verified-before-commit')privateWrite(intentFile,{other:true});}}),/EEXIST/);assert(!db.committed);assert.deepEqual(db.state(),initial);assert.deepEqual(JSON.parse(readFileSync(intentFile)),{other:true});}finally{rmSync(dir,{recursive:true});}
});
test('unknown commit does not rollback or send further SQL, destroys connection and retains original error',async()=>{
  const db=new FakeDb();db.failCommit=true;db.failUnlock=true;
  await assert.rejects(transact(db),error=>error.message==='commit reply lost'&&error.commitOutcome==='unknown'&&error.cleanupErrors.length===0&&error.discardConnection===true&&error.connectionDestroyed===true);
  assert.equal(db.committed,true);assert.equal(db.rolledBack,false);assert(!db.sql.includes('ROLLBACK'));assert.equal(db.sql.at(-1),'COMMIT');assert(db.destroyed);
});
test('acknowledged commit survives unlock failure and retains committed result',async()=>{
  const db=new FakeDb();db.failUnlock=true;const result=await transact(db);assert.equal(result.commitOutcome,'acknowledged');assert.deepEqual(result.cleanupErrors,['unlock: unlock failed']);assert(db.sql.indexOf("SET SESSION time_zone = '+00:00'")<db.sql.indexOf('BEGIN'));
  for(const table of ['questions','question_bank_meta','question_content_snapshots'])assert(db.sql.some(sql=>sql.includes(`FROM ${table} `)&&sql.includes('NOT IN')&&sql.includes('LOCK IN SHARE MODE')));
});
test('unacknowledged rollback preserves original error, sends no further SQL and destroys connection',async()=>{
  const db=new FakeDb();db.failSnapshot=true;db.failRollback=true;
  await assert.rejects(transact(db),error=>error.message==='snapshot failure'&&error.commitOutcome==='not-attempted'&&error.rollbackOutcome==='unconfirmed'&&error.cleanupErrors[0]==='rollback: rollback failed'&&error.discardConnection===true&&error.connectionDestroyed===true);
  assert.equal(db.sql.at(-1),'ROLLBACK');assert(!db.sql.some(s=>s.includes('RELEASE_LOCK')));assert(db.destroyed);assert(!db.committed);
});
test('evidence directory must be pre-existing and private',()=>{
  const dir=mkdtempSync(join(tmpdir(),'activation-dir-'));try{assert.throws(()=>privateDirectory(join(dir,'missing')));chmodSync(dir,0o755);assert.throws(()=>privateDirectory(dir));chmodSync(dir,0o700);privateDirectory(dir);}finally{rmSync(dir,{recursive:true});}
});
test('private leaf beneath an untrusted writable ancestor is rejected',()=>{
  const parent=mkdtempSync(join(tmpdir(),'activation-parent-')),leaf=join(parent,'private');try{mkdirSync(leaf,{mode:0o700});chmodSync(parent,0o777);assert.throws(()=>privateDirectory(leaf),/ancestor/i);chmodSync(parent,0o770);assert.throws(()=>privateDirectory(leaf),/ancestor/i);chmodSync(parent,0o700);privateDirectory(leaf);}finally{chmodSync(parent,0o700);rmSync(parent,{recursive:true});}
});
test('row validator accepts all 15 actual variable-count source banks without changing source IDs',()=>{
  for(const [key,count] of Object.entries(APPROVED_COUNTS)){const dir=join(ROOT,'content/us-banks',key);const config=JSON.parse(readFileSync(join(dir,'config.json')));const rows=JSON.parse(readFileSync(join(dir,`questions/bank-${count}.json`)));validateRows(config,rows);assert.equal(rows.length,count);}
});

// Loader tests use a virtual filesystem in an isolated module copy. They do not
// install a manifest, rewrite source bytes, or expose a seam in production.
async function virtualLoader(mutate=()=>{},mutateManifest=()=>{}) {
  const {buildBank}=await import('./lib/usBank.mjs');
  const {rawHash}=await import('./lib/pennsylvaniaRelease.mjs');
  const files=new Map(),originals=new Map(),records=[];
  for(const [key,count] of Object.entries(APPROVED_COUNTS)) {
    const dir=join(ROOT,'content/us-banks',key);
    const config=JSON.parse(readFileSync(join(dir,'config.json')));
    const sources=Object.fromEntries(['conceptual.txt','calculations.txt'].map(name=>[name,readFileSync(join(dir,'source',name),'utf8')]));
    const record={key,count,config,sources};mutate(record,'config');
    const rows=buildBank(config,sources),modules=Object.fromEntries([...new Set(rows.map(r=>r.module))].map(m=>[m,rows.filter(r=>r.module===m).length]));
    const bankBytes=Buffer.from(JSON.stringify(rows,null,2)+'\n');
    const data={'config.json':Buffer.from(JSON.stringify(config)),'manifest.json':Buffer.from(JSON.stringify({bankKey:key,state:config.state,stream:config.stream,count,sha256:rawHash(bankBytes),modules})),'REVIEW-RESULT.md':Buffer.from('Original review record retained and checked for the virtual loader regression fixture.'),'source/conceptual.txt':Buffer.from(sources['conceptual.txt']),'source/calculations.txt':Buffer.from(sources['calculations.txt']),[`questions/bank-${count}.json`]:bankBytes};
    const reviewedFiles=Object.fromEntries(Object.entries(data).map(([n,b])=>[n,rawHash(b)]));
    const originalSourceFiles=Object.fromEntries(Object.keys(data).map(name=>{const bytes=Buffer.from(`independently pinned original ${key}/${name}`);originals.set(`ed81d6855fb5d667338ef589d5366500cc93f396:content/us-banks/${key}/${name}`,bytes);return [name,rawHash(bytes)];}));
    const evidence={summarySha256:digest('summary'),responses:[{id:`resp_${key}`,model:'gpt-6.2-astra',effort:'max',status:'completed',promptSha256:digest('prompt')}]};
    const review={kind:'independent-final-content-review',releaseKey:RELEASE_KEY,sourceCommit:'ed81d6855fb5d667338ef589d5366500cc93f396',bankKey:key,decision:'approved',independent:true,openBlockers:[],buildRun:`build_${key}`,reviewRun:`resp_${key}`,evidence,evidenceSha256:digest(evidence),originalSourceFiles,reviewedFiles};
    mutate({...record,review},'review');data['FINAL-CONTENT-REVIEW.json']=Buffer.from(JSON.stringify(review));
    for(const [name,bytes] of Object.entries(data))files.set(join(dir,name),bytes);
    records.push({key,state:config.state,stream:config.stream,count,files:Object.fromEntries(Object.entries(data).map(([n,b])=>[n,rawHash(b)]))});
  }
  const trusted=digest(records.map(pin=>({key:pin.key,reviewSha256:pin.files['FINAL-CONTENT-REVIEW.json']})));
  const release={releaseKey:RELEASE_KEY,sourceCommit:'ed81d6855fb5d667338ef589d5366500cc93f396',reviewAttribution:ACTOR,bankKeys:Object.keys(APPROVED_COUNTS),packages:records};mutateManifest(release);
  files.set(join(ROOT,`content/${RELEASE_KEY}.json`),Buffer.from(JSON.stringify(release)));
  const token=`__activation_loader_${Math.random().toString(36).slice(2)}`;
  globalThis[token]={readFileSync:path=>{assert(files.has(path),`Virtual input missing: ${path}`);return files.get(path);},realpathSync:path=>path,lstatSync:()=>({isFile:()=>true}),execFileSync:(_command,args)=>{assert(originals.has(args[1]));return originals.get(args[1]);}};
  const loader=readFileSync(new URL('./lib/allBanksActivation.mjs',import.meta.url),'utf8')
    .replace("import { readFileSync, realpathSync, lstatSync } from 'node:fs';",`const {readFileSync,realpathSync,lstatSync}=globalThis[${JSON.stringify(token)}];`)
    .replace("import { execFileSync } from 'node:child_process';",`const {execFileSync}=globalThis[${JSON.stringify(token)}];`)
    .replace("'./usBank.mjs'",JSON.stringify(new URL('./lib/usBank.mjs',import.meta.url).href))
    .replaceAll("'./pennsylvaniaRelease.mjs'",JSON.stringify(new URL('./lib/pennsylvaniaRelease.mjs',import.meta.url).href))
    .replace(/export const ROOT = .*;/,`export const ROOT = ${JSON.stringify(ROOT)};`)
    .replace(/export const APPROVED_REVIEW_SET_SHA256 = '[^']*';/,`export const APPROVED_REVIEW_SET_SHA256 = '${trusted}';`);
  try{return (await import('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'))).loadPackage();}finally{delete globalThis[token];}
}
test('virtual full-cohort loader accepts 4024 exact reconstructed rows with separately bound original provenance',async()=>{
  const pkg=await virtualLoader();assert.equal(pkg.total,4024);assert.equal(pkg.banks.length,15);
});
for(const [name,mutation,message] of [
  ['whitespace-equivalent run IDs',r=>{r.review.reviewRun=` ${r.review.buildRun} `;},/normalized identities/],
  ['evidence hash mismatch',r=>{r.review.evidence.summarySha256=digest('tampered');},/evidence is missing or inconsistent/],
  ['noncompleted reviewer response',r=>{r.review.evidence.responses[0].status='incomplete';r.review.evidenceSha256=digest(r.review.evidence);},/evidence is missing or inconsistent/],
  ['substituted reviewer model',r=>{r.review.evidence.responses[0].model='substitute';r.review.evidenceSha256=digest(r.review.evidence);},/evidence is missing or inconsistent/],
  ['unbound prompt hash',r=>{delete r.review.evidence.responses[0].promptSha256;r.review.evidenceSha256=digest(r.review.evidence);},/evidence is missing or inconsistent/],
  ['forged original source hash',r=>{r.review.originalSourceFiles['config.json']=digest('not approved commit bytes');},/Original source provenance/],
])test(`loader rejects ${name} without touching source files`,async()=>{await assert.rejects(virtualLoader((r,phase)=>{if(phase==='review')mutation(r);}),message);});
test('loader rejects a caller-repinned review outside the independently accepted review-set digest',async()=>{
  await assert.rejects(virtualLoader(()=>{},release=>{release.packages[0].files['FINAL-CONTENT-REVIEW.json']=digest('repinned untrusted review');}),/Review set differs/);
});
test('loader rejects source item IDs duplicated across different banks',async()=>{
  const first=JSON.parse(readFileSync(join(ROOT,'content/us-banks',Object.keys(APPROVED_COUNTS)[0],'config.json'))).itemPrefix;
  await assert.rejects(virtualLoader((record,phase)=>{if(phase==='config')record.config.itemPrefix=first;}),/Duplicate source item IDs across release banks/);
});

for(const [key,expectedWarnings] of [['tx-wastewater-d',5],['ut-water-distribution-d1',12]]) {
  test(`${key} accepts only its exact reviewed warning set and still rejects structural defects`,async()=>{
    const {buildBank}=await import('./lib/usBank.mjs'),{validateReviewedSources}=await import('./lib/allBanksActivation.mjs');
    const dir=join(ROOT,'content/us-banks',key),config=JSON.parse(readFileSync(join(dir,'config.json'))),sources=Object.fromEntries(['conceptual.txt','calculations.txt'].map(n=>[n,readFileSync(join(dir,'source',n),'utf8')])),rows=buildBank(config,sources);
    const result=validateReviewedSources(config,rows,sources);assert.equal(result.acceptedCueWarnings.length,expectedWarnings);
    assert.throws(()=>validateReviewedSources(config,rows.slice(1),sources),/Bank structure validation failed/);
    assert.throws(()=>validateReviewedSources(config,rows,{...sources,'conceptual.txt':'\n'+sources['conceptual.txt']}),/Unreviewed source validation failure/);
    assert.throws(()=>validateReviewedSources({...config,bankKey:'unreviewed-bank'},rows,sources),/Unreviewed source validation failure/);
  });
}
