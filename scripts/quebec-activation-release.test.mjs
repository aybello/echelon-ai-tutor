import './qc-expansion-content.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, statSync, rmSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ACTOR, ROOT, RELEASE_KEY, EXPANSION_KEY, EXPANSION_ACTOR, COLUMNS, digest, loadPackage, validateRows } from './lib/quebecActivation.mjs';
import { preflight, privateDirectory, privateWrite, transact } from './quebec-activation-release.mjs';
function sample() {
  const rows=[1,2].map(questionNum=>Object.fromEntries(COLUMNS.map(k=>[k,k==='bankKey'?'test-bank':k==='questionNum'?questionNum:k==='correctIndex'?0:k==='options'?'["A","B","C","D"]':k==='steps'?null:`value-${k}-${questionNum}`])));
  const bank={key:'test-bank',count:2,modules:rows.map(r=>r.module),rows,payloadSha256:digest(rows),crosswalk:rows.map(r=>({itemId:`SOURCE-${r.questionNum}`,questionNum:r.questionNum,payloadSha256:digest(r)}))};
  const payload={releaseKey:RELEASE_KEY,reviewAttribution:ACTOR,total:2,banks:[bank]};return {...payload,packageSha256:digest(payload)};
}
class FakeDb {
  notes=[];rows=[];meta=[];snapshots=[];sql=[];committed=false;rolledBack=false;outsideChanges=false;corrupt=false;locked=true;failSnapshot=false;failCommit=false;failUnlock=false;failRollback=false;
  destroy(){this.destroyed=true;}
  async query(sql,args){return this.execute(sql,args);}
  async beginTransaction(){this.sql.push('BEGIN');}
  async commit(){this.sql.push('COMMIT');this.committed=true;if(this.failCommit)throw new Error('commit reply lost');}
  async rollback(){this.sql.push('ROLLBACK');if(this.failRollback)throw new Error('rollback failed');this.notes=[];this.rows=[];this.meta=[];this.snapshots=[];this.rolledBack=true;}
  async execute(sql,args=[]){
    this.sql.push(sql);
    if(sql.startsWith('SELECT 1 FROM'))return [[]];
    if(sql.includes('CURRENT_ROLE()'))return [[{selectedSchema:'fixture',activeRole:this.activeRole??'NONE'}]];
    if(sql==='SHOW GRANTS')return [this.noVisibility?[]:[{grant:'GRANT ALL PRIVILEGES ON `fixture`.* TO fixture'}]];
    if(sql.includes('information_schema.TABLES'))return [['questions','question_bank_meta','module_overviews','question_content_snapshots'].map(name=>({name,engine:this.engine??'InnoDB',type:this.tableType??'BASE TABLE'}))];
    if(sql.includes('information_schema.TRIGGERS'))return [this.trigger?[{tableName:'questions'}]:[]];
    if(sql.includes('GET_LOCK'))return [[{acquired:this.locked?1:0}]];
    if(sql.includes('RELEASE_LOCK')){if(this.failUnlock)throw new Error('unlock failed');return [[{released:1}]];}
    if(sql.startsWith('SET SESSION'))return [{affectedRows:0}];
    if(sql.includes('@@session.time_zone'))return [[{timeZone:'+00:00',isolationLevel:'REPEATABLE-READ'}]];
    if(sql.includes('NOT IN'))return [sql.includes('FROM questions')?[{id:1,bankKey:'other',reviewStatus:'approved'},...(this.outsideChanges&&this.rows.length?[{id:2,bankKey:'other',reviewStatus:'approved'}]:[])]:[{bankKey:'other',totalQuestions:1}]];
    if(sql.startsWith('SELECT bankKey, overviewsJson'))return [this.notes.map(n=>this.corruptNote?{...n,overviewsJson:'{}'}:n)];
    if(sql.startsWith('INSERT INTO module_overviews ')){
      this.notes.push({bankKey:args[0],overviewsJson:args[1]});return [{affectedRows:1}];
    }
    if(sql.startsWith('SELECT id,'))return [this.rows.filter(r=>r.bankKey===args[0]).map(r=>({...r,reviewedEpoch:r.reviewedAt?.getTime()/1000,...(this.corrupt?{question:'corrupted'}:{})}))];
    if(sql.startsWith('SELECT * FROM question_bank_meta'))return [this.meta];
    if(sql.startsWith('SELECT questionId'))return [this.snapshots.filter(r=>r.releaseKey===args[0]||args.slice(1).includes(r.bankKey))];
    if(sql.startsWith('INSERT INTO questions ')){
      const n=COLUMNS.length+3;
      for(let i=0;i<args.length;i+=n){const v=args.slice(i,i+n);this.rows.push({id:this.rows.length+101,...Object.fromEntries(COLUMNS.map((k,j)=>[k,v[j]])),reviewStatus:v[COLUMNS.length],reviewedBy:v[COLUMNS.length+1],reviewedAt:v[COLUMNS.length+2]});}
      return [{affectedRows:args.length/n}];
    }
    if(sql.startsWith('INSERT INTO question_content_snapshots ')){
      if(this.failSnapshot)throw new Error('snapshot failure');
      for(let i=0;i<args.length;i+=7){const v=args.slice(i,i+7);this.snapshots.push({releaseKey:v[0],bankKey:v[1],questionId:v[2],questionNum:v[3],sourceContentVersion:v[4],contentHash:v[5],payload:v[6]});}return [{affectedRows:args.length/7}];
    }
    if(sql.startsWith('INSERT INTO question_bank_meta ')){this.meta.push({bankKey:args[0],modules:args[1],totalQuestions:args[2],contentVersion:1,blueprintVersion:1,moduleTargets:null,formulaLinks:null,minCalcPerMock:null,recallTargetPct:null});return [{affectedRows:1}];}
    throw new Error(`Unexpected SQL ${sql}`);
  }
}
test('actual immutable Quebec package validates two banks and 500 original source IDs',()=>{
  const p=loadPackage();assert.deepEqual(p.banks.map(b=>[b.id,b.key]),[['opa','qc-opa-aqueduc'],['ord','qc-ord-distribution']]);
  assert.equal(p.total,500);assert.equal(new Set(p.banks.flatMap(b=>b.crosswalk.map(c=>c.itemId))).size,500);
  for(const b of p.banks){assert.equal(b.rows.length,250);assert.equal(b.rows.filter(r=>r.isCalc==='yes').length,75);assert.equal(digest(b.rows),b.payloadSha256);}
  const {packageSha256,...payload}=p;assert.equal(digest(payload),packageSha256);
});
test('row validator refuses corrupt identities, answers, sources, status and steps',()=>{
  const dir=join(ROOT,'content/qc-banks/opa'),base=JSON.parse(readFileSync(join(dir,'questions/bank-250.json'))),config=JSON.parse(readFileSync(join(dir,'config.json')));
  validateRows(config,base);
  for(const mutation of [r=>r[0].bankKey='wrong',r=>r[0].correctIndex=8,r=>r[0].optionA='',r=>r[0].sourceTitle='x'.repeat(256),r=>r[0].sourceUrl='unconfigured',r=>r[0].reviewStatus='approved',r=>r[1].itemId=r[0].itemId,r=>r[0].locale='en-CA',r=>r.find(q=>q.isCalc==='yes').steps='[]']){const rows=structuredClone(base);mutation(rows);assert.throws(()=>validateRows(config,rows));}
  for(const patch of [{id:config.bankKey},{itemPrefix:'QC-ORD'},{province:'ON'},{certificate:'ORD'},{stream:'other'},{locale:'en-CA'},{calcCount:74},{startNumber:0}])assert.throws(()=>validateRows({...config,...patch},base));
});
test('preflight is SELECT-only and reports dirty targets without writing',async()=>{const db=new FakeDb();assert.equal((await preflight(db,sample())).empty,true);db.rows.push({bankKey:'test-bank'});assert.equal((await preflight(db,sample())).empty,false);assert(db.sql.every(s=>s.startsWith('SELECT ')&&!s.includes('FOR UPDATE')));});
test('additive commit verifies source IDs, snapshots, attribution, counts and receipt ordering',async()=>{
  const db=new FakeDb(),phases=[];const result=await transact(db,sample(),{beforeCommit:async receipt=>{assert.equal(db.committed,false);phases.push(receipt.phase);if(receipt.phase==='empty-target-baseline')assert.equal(db.rows.length,0);}});
  assert.equal(result.rows,2);assert.equal(db.committed,true);assert.deepEqual(phases,['empty-target-baseline','verified-before-commit']);assert(db.rows.every(r=>r.reviewStatus==='approved'&&r.reviewedBy===ACTOR));assert.equal(JSON.parse(db.snapshots[0].payload).sourceItemId,'SOURCE-1');assert(db.sql.every(s=>!/^\s*(UPDATE|DELETE|REPLACE|ALTER|DROP)/i.test(s)));assert(db.sql.at(-1).includes('RELEASE_LOCK'));
});
test('verified durable receipt binds the exact UTC epoch before any COMMIT attempt',async()=>{
  const db=new FakeDb();db.failCommit=true;let verified;
  await assert.rejects(transact(db,sample(),{beforeCommit:receipt=>{
    if(receipt.phase!=='verified-before-commit')return;
    verified=receipt;assert.equal(db.sql.includes('COMMIT'),false);
    assert(Number.isInteger(receipt.reviewedEpoch));
    assert.equal(receipt.reviewedAt,new Date(receipt.reviewedEpoch*1000).toISOString());
    for(const row of db.rows)assert.equal(row.reviewedAt.getTime(),receipt.reviewedEpoch*1000);
    for(const snapshot of db.snapshots)assert.equal(JSON.parse(snapshot.payload).inserted.reviewedAt,receipt.reviewedAt);
  }}),error=>error.commitOutcome==='unknown');
  assert(verified);assert.equal(db.rolledBack,false);
});
for(const failure of ['baseline','snapshot','readback','outside','receipt']) test(`failure ${failure} rolls back all writes and releases lock`,async()=>{
  const db=new FakeDb();db.failSnapshot=failure==='snapshot';db.corrupt=failure==='readback';db.outsideChanges=failure==='outside';await assert.rejects(transact(db,sample(),{beforeCommit:async r=>{if((failure==='baseline'&&r.phase==='empty-target-baseline')||(failure==='receipt'&&r.phase==='verified-before-commit'))throw new Error('durability failure');}}));assert.equal(db.committed,false);assert.equal(db.rolledBack,true);assert.equal(db.rows.length,0);assert(db.sql.at(-1).includes('RELEASE_LOCK'));
});
test('nonempty targets, unavailable lock and mutated package refuse publication',async()=>{
  const dirty=new FakeDb();dirty.rows.push({bankKey:'test-bank'});await assert.rejects(transact(dirty,sample(),{beforeCommit:()=>{}}));assert(!dirty.sql.some(s=>s.startsWith('INSERT')));
  const locked=new FakeDb();locked.locked=false;await assert.rejects(transact(locked,sample(),{beforeCommit:()=>{}}));assert(!locked.sql.includes('BEGIN'));
  const mutated=sample();mutated.banks[0].rows[0].question='altered';const clean=new FakeDb();await assert.rejects(transact(clean,mutated,{beforeCommit:()=>{}}));assert.equal(clean.sql.length,0);
});
test('private artifacts are exclusive mode 0600 and cannot overwrite evidence',()=>{const dir=mkdtempSync(join(tmpdir(),'activation-test-'));try{const file=join(dir,'receipt.json');privateWrite(file,{ok:true});assert.equal(statSync(file).mode&0o777,0o600);assert.throws(()=>privateWrite(file,{ok:false}));}finally{rmSync(dir,{recursive:true});}});
test('unknown commit does not rollback and cleanup cannot mask original error',async()=>{
  const db=new FakeDb();db.failCommit=true;db.failUnlock=true;
  await assert.rejects(transact(db,sample(),{beforeCommit:()=>{}}),error=>error.message==='commit reply lost'&&error.commitOutcome==='unknown'&&error.cleanupErrors.length===0&&db.destroyed===true);
  assert.equal(db.committed,true);assert.equal(db.rolledBack,false);assert(!db.sql.includes('ROLLBACK'));assert(!db.sql.some(s=>s.includes('RELEASE_LOCK')));
});
test('acknowledged commit survives unlock failure and retains committed result',async()=>{
  const db=new FakeDb();db.failUnlock=true;const result=await transact(db,sample(),{beforeCommit:()=>{}});
  assert.equal(result.commitOutcome,'acknowledged');assert.deepEqual(result.cleanupErrors,['unlock: unlock failed']);
  assert(db.sql.indexOf("SET SESSION time_zone = '+00:00'")<db.sql.indexOf('BEGIN'));
  assert(db.sql.filter(sql=>sql.includes('NOT IN')).every(sql=>!sql.includes('LOCK IN SHARE MODE')));
});
test('rollback cleanup failure preserves original insertion error',async()=>{
  const db=new FakeDb();db.failSnapshot=true;db.failRollback=true;
  await assert.rejects(transact(db,sample(),{beforeCommit:()=>{}}),error=>error.message==='snapshot failure'&&error.commitOutcome==='not-attempted'&&error.cleanupErrors[0]==='rollback: rollback failed');
});
test('evidence directory must be pre-existing and private',()=>{
  const dir=mkdtempSync(join(tmpdir(),'activation-dir-'));try{
    assert.throws(()=>privateDirectory(join(dir,'missing')));chmodSync(dir,0o755);assert.throws(()=>privateDirectory(dir));
    chmodSync(dir,0o700);privateDirectory(dir);
  }finally{rmSync(dir,{recursive:true});}
});
test('private leaf beneath an untrusted writable ancestor is rejected',()=>{
  const parent=mkdtempSync(join(tmpdir(),'activation-parent-')),leaf=join(parent,'private');
  try{
    mkdirSync(leaf,{mode:0o700});chmodSync(parent,0o777);
    assert.throws(()=>privateDirectory(leaf),/ancestor/i);
    chmodSync(parent,0o770);assert.throws(()=>privateDirectory(leaf),/ancestor/i);
    chmodSync(parent,0o700);privateDirectory(leaf);
  }finally{chmodSync(parent,0o700);rmSync(parent,{recursive:true});}
});
test('prior-release target snapshot prevents every insert',async()=>{
  const db=new FakeDb();db.snapshots.push({releaseKey:'older-release',bankKey:'test-bank',questionId:9});
  assert.equal((await preflight(db,sample())).empty,false);
  await assert.rejects(transact(db,sample(),{beforeCommit:()=>{}}),/snapshots already exist/);
  assert(!db.sql.some(sql=>sql.startsWith('INSERT')));
});
test('late target mutation after metadata insert is caught by final cohort reselect',async()=>{
  const db=new FakeDb(),execute=db.execute.bind(db);
  db.execute=async(sql,args)=>{const result=await execute(sql,args);if(sql.startsWith('INSERT INTO question_bank_meta'))db.rows[0].question='late mutation';return result;};
  await assert.rejects(transact(db,sample(),{beforeCommit:()=>{}}));
  assert.equal(db.committed,false);assert.equal(db.rolledBack,true);
});

test('the expansion has eight isolated banks and 60 French modules', () => {
  const pkg=loadPackage(EXPANSION_KEY);
  assert.throws(()=>loadPackage('arbitrary'),/Unknown/);
  assert.equal(pkg.total,2000);
  assert.equal(pkg.reviewAttribution,EXPANSION_ACTOR);
  assert.equal(pkg.banks.reduce((n,b)=>n+Object.keys(JSON.parse(b.overviewsJson)).length,0),60);
  assert.equal(pkg.banks.flatMap(b=>b.rows.filter(row=>row.isCalc==='yes')).length,550);
  const existing=new Set(loadPackage().banks.map(b=>b.key));
  assert.equal(pkg.banks.length,8);
  for(const b of pkg.banks) {
    assert(!existing.has(b.key));
    assert.equal(b.rows.length,250);
    assert.deepEqual(Object.keys(JSON.parse(b.overviewsJson)).sort(),[...b.modules].sort());
  }
});
test('expansion commits questions, snapshots, metadata and notes together and rejects repeats',async()=>{
  const db=new FakeDb(),p=loadPackage(EXPANSION_KEY);
  const result=await transact(db,p,{beforeCommit:async()=>{}});
  assert.equal(result.commitOutcome,'acknowledged');
  assert.deepEqual([db.rows.length, db.snapshots.length, db.meta.length, db.notes.length],[2000,2000,8,8]);
  assert(db.snapshots.every(row=>row.releaseKey===EXPANSION_KEY));
  assert(db.rows.every(row=>row.reviewedBy===EXPANSION_ACTOR));
  assert.equal((await preflight(db,p)).empty,false);
  const dirty=new FakeDb();dirty.notes.push({bankKey:p.banks[0].key,overviewsJson:'{}'});
  assert.equal((await preflight(dirty,p)).empty,false);
  await assert.rejects(transact(dirty,p,{beforeCommit:async()=>{}}),/notes already exist/);
  assert(!dirty.sql.some(q=>q.startsWith('INSERT')));
});
test('any loss of study notes during write rolls back all eight courses',async()=>{
  const db=new FakeDb();db.corruptNote=true;
  await assert.rejects(transact(db,loadPackage(EXPANSION_KEY),{beforeCommit:async()=>{}}),/notes readback/);
  assert(db.rolledBack && !db.committed);
  assert.deepEqual([db.rows.length,db.meta.length,db.notes.length,db.snapshots.length],[0,0,0,0]);
});

for(const [field,value] of [['engine','MyISAM'],['tableType','VIEW'],['trigger',true],['noVisibility',true],['activeRole','role']]) test(`destination guard rejects ${field} before any write`,async()=>{
 const db=new FakeDb();db[field]=value;
 await assert.rejects(transact(db,sample(),{beforeCommit:()=>{}}));
 assert(db.rolledBack);assert(!db.sql.some(s=>s.startsWith('INSERT')));
});
test('all four metadata locks precede engine inspection and insertion',async()=>{
 const db=new FakeDb();await transact(db,sample(),{beforeCommit:()=>{}});
 const locks=db.sql.map((s,i)=>s.startsWith('SELECT 1 FROM')?i:-1).filter(i=>i>=0);
 assert.equal(locks.length,4);assert(locks.every(i=>i>db.sql.indexOf('BEGIN')&&i<db.sql.findIndex(s=>s.includes('information_schema.TABLES'))));
});
