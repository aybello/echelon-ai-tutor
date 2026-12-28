import safety from './test-safety.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import driver from 'mysql2';
import {readFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {ACTOR,RELEASE_KEY,COLUMNS,digest} from './lib/allBanksActivation.mjs';

// Dedicated, pre-provisioned fixture only. Never share a DSN, admin or
// schema with another suite. The test acquires global locks on this instance.
const schema=process.env.LOCAL_ALL_BANKS_SCHEMA;
const adminName=process.env.LOCAL_ALL_BANKS_ADMIN;
const uuid=process.env.LOCAL_ALL_BANKS_UUID;
test('real MySQL 8.4.11 publication guard and transaction handoff',{
  skip:!schema&&!adminName&&!uuid&&!process.env.LOCAL_MYSQL_SOCKET
    ?'Requires a dedicated disposable MySQL 8.4.11 fixture':false,
},async t=>{
  safety.assertPreloaded();
  assert.equal(process.env.NODE_ENV,'test');
  assert.ok(['1','true'].includes(process.env.CI));
  assert.equal(process.env.ECHELON_TEST_DATABASE,safety.OPT_IN);
  assert(!process.env.LOCAL_MYSQL_SOCKET,'Use the dedicated loopback fixture');
  assert.match(schema??'',/^exam_dates_test_[0-9a-f]{32}$/);
  assert.match(adminName??'',/^ech_banks_admin_[0-9]+$/);
  assert.match(uuid??'',/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  const endpoint={host:'127.0.0.1',port:3306,database:schema,multipleStatements:false};
  const user=`ech_grl_${process.pid}`,password='synthetic-local-only-guard';
  const admin=await mysql.createConnection({...endpoint,user:adminName,password:'synthetic-local-only-admin'});
  t.after(()=>admin.end());
  const originalPartial=(await admin.query('SELECT @@global.partial_revokes AS enabled'))[0][0].enabled;
  const dir=mkdtempSync(join(tmpdir(),'echelon-guard-mysql-'));
  let partialChanged=false,userCreated=false,writer,rawGuard;
  const rows=[1,2].map(questionNum=>Object.fromEntries(COLUMNS.map(k=>[k,k==='bankKey'?'test-bank':k==='questionNum'?questionNum:k==='correctIndex'?0:k==='options'?'["A","B","C","D"]':k==='steps'?null:`value-${k}-${questionNum}`])));
  const bank={key:'test-bank',count:2,modules:rows.map(r=>r.module),rows,payloadSha256:digest(rows),crosswalk:rows.map(r=>({itemId:`SOURCE-${r.questionNum}`,questionNum:r.questionNum,payloadSha256:digest(r)}))};
  const payload={releaseKey:RELEASE_KEY,reviewAttribution:ACTOR,total:2,banks:[bank]},pkg={...payload,packageSha256:digest(payload)};
  const original=readFileSync(new URL('./all-banks-activation-release.mjs',import.meta.url),'utf8');
  const options={...endpoint,user,password,timezone:'Z'};
  let paused=false,afterUnlock,failSnapshot=false,loseGuard=false;
  const events=[];
  async function load(){
    const token=`__mysql_${Math.random().toString(36).slice(2)}`;
    globalThis[token]={pkg,activeScriptConnection:()=>({external:true,options:{host:'local-only.invalid',port:3306,database:schema,ssl:{rejectUnauthorized:true,verifyIdentity:true}}}),
      driver:{createConnection(){
        events.push('guard auth');rawGuard=driver.createConnection(options);const promise=rawGuard.promise.bind(rawGuard);
        rawGuard.promise=()=>{const p=promise(),query=p.query.bind(p);p.query=async(sql,...args)=>{const result=await query(sql,...args);if(sql==='FLUSH TABLES WITH READ LOCK'){paused=true;events.push('global lock');}if(sql==='UNLOCK TABLES'){paused=false;events.push('global unlock');await afterUnlock?.();}return result;};return p;};return rawGuard;
      }},mysql:{async createConnection(){
        events.push('writer auth');assert(paused);writer=await mysql.createConnection(options);
        for(const method of ['query','execute']){const base=writer[method].bind(writer);writer[method]=async(sql,...args)=>{
          events.push(sql);if(sql.includes('FOR UPDATE')||sql.includes('NOT IN')||sql.startsWith('INSERT'))assert.equal(paused,false,'Row reads/writes must follow acknowledged global unlock');
          if(failSnapshot&&sql.startsWith('INSERT INTO question_content_snapshots'))throw Error('synthetic snapshot failure');
          const result=await base(sql,...args);if(loseGuard&&sql.includes('information_schema.TRIGGERS')){rawGuard.destroy();paused=false;}return result;
        };}return writer;
      }}};
    const source=original.replace(/^#!.*\n/,'')
      .replace("'./lib/allBanksActivation.mjs'",JSON.stringify(new URL('./lib/allBanksActivation.mjs',import.meta.url).href))
      .replace(/const INTENT_DIRECTORY='[^']*';/,`const INTENT_DIRECTORY=${JSON.stringify(dir)};`)
      .replace('const pkg=loadPackage();out=checkedOutput(out)',`const pkg=globalThis[${JSON.stringify(token)}].pkg;out=checkedOutput(out)`)
      .replace("await import('./lib/activeScriptConnection.mjs')",`globalThis[${JSON.stringify(token)}]`)
      .replace("const {default:mysql}=await import('mysql2/promise');",`const {mysql}=globalThis[${JSON.stringify(token)}];`)
      .replace("const {default:driver}=await import('mysql2');",`const {driver}=globalThis[${JSON.stringify(token)}];`)
      .replace(/^if\(process\.argv\[1\].*$/m,'');
    try{return {module:await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')),token};}catch(error){delete globalThis[token];throw error;}
  }
  const targetSha256=digest({host:'local-only.invalid',port:3306,database:schema});
  async function publish(){const {module,token}=await load();try{return await module.publish({out:dir,confirm:pkg.packageSha256,targetSha256,allowGlobalReadPause:'10'});}finally{delete globalThis[token];}}
  async function counts(){return (await admin.query(`SELECT (SELECT COUNT(*) FROM ${schema}.questions) AS questions,(SELECT COUNT(*) FROM ${schema}.question_content_snapshots) AS snapshots,(SELECT COUNT(*) FROM ${schema}.question_bank_meta) AS metadata`))[0][0];}
  try{
    assert.equal((await admin.query('SELECT VERSION() AS version'))[0][0].version,'8.4.11');
    assert.equal((await admin.query('SELECT @@server_uuid AS uuid'))[0][0].uuid,uuid);
    assert.deepEqual((await admin.query('SHOW TABLES'))[0],[]);
    await admin.query('SET GLOBAL partial_revokes=ON');partialChanged=true;
    const columns=COLUMNS.map(k=>'`'+k+'` '+(['questionNum','correctIndex'].includes(k)?'INT':'TEXT'));
    await admin.query(`CREATE TABLE ${schema}.questions(id INT PRIMARY KEY AUTO_INCREMENT,${columns.join(',')},reviewStatus TEXT,reviewedBy TEXT,reviewedAt DATETIME) ENGINE=InnoDB`);
    await admin.query(`CREATE TABLE ${schema}.question_bank_meta(id INT PRIMARY KEY AUTO_INCREMENT,bankKey VARCHAR(64),modules TEXT,moduleTargets TEXT,formulaLinks TEXT,totalQuestions INT,contentVersion INT,blueprintVersion INT,minCalcPerMock INT,recallTargetPct INT)ENGINE=InnoDB`);
    await admin.query(`CREATE TABLE ${schema}.question_content_snapshots(id INT PRIMARY KEY AUTO_INCREMENT,releaseKey VARCHAR(128),bankKey VARCHAR(64),questionId INT,questionNum INT,sourceContentVersion INT,contentHash TEXT,payload MEDIUMTEXT)ENGINE=InnoDB`);
    await admin.query(`CREATE TABLE ${schema}.synthetic_customer_state(id INT PRIMARY KEY,flag INT)ENGINE=InnoDB`);await admin.query(`INSERT INTO ${schema}.synthetic_customer_state VALUES(1,0)`);
    await admin.query(`CREATE USER '${user}'@'localhost' IDENTIFIED BY '${password}'`);userCreated=true;
    await admin.query(`GRANT SELECT,INSERT,UPDATE,TRIGGER,RELOAD ON *.* TO '${user}'@'localhost'`);
    await admin.query('SET SESSION lock_wait_timeout=1');
    for(const table of ['questions','question_bank_meta','question_content_snapshots'])await t.test(`${table} trigger refuses before INSERT`,async()=>{
      await admin.query(`CREATE TRIGGER ${schema}.hidden_write AFTER INSERT ON ${schema}.${table} FOR EACH ROW UPDATE ${schema}.synthetic_customer_state SET flag=flag+1 WHERE id=1`);
      try{await assert.rejects(publish(),/must have no triggers/);assert.deepEqual(await counts(),{questions:0,snapshots:0,metadata:0});assert.equal((await admin.query(`SELECT flag FROM ${schema}.synthetic_customer_state`))[0][0].flag,0);}
      finally{await admin.query(`DROP TRIGGER ${schema}.hidden_write`);}
    });
    await t.test('target partial revoke refuses before INSERT',async()=>{
      await admin.query(`REVOKE TRIGGER ON ${schema}.* FROM '${user}'@'localhost'`);
      try{await assert.rejects(publish(),/TRIGGER visibility/);assert.deepEqual(await counts(),{questions:0,snapshots:0,metadata:0});}finally{await admin.query(`GRANT TRIGGER ON ${schema}.* TO '${user}'@'localhost'`);}
    });
    await t.test('guard disconnect after zero scan refuses before INSERT',async()=>{loseGuard=true;try{await assert.rejects(publish());assert.deepEqual(await counts(),{questions:0,snapshots:0,metadata:0});}finally{loseGuard=false;}});
    await t.test('post-unlock failure rolls back real questions and releases MDL',async()=>{
      failSnapshot=true;try{await assert.rejects(publish(),/synthetic snapshot/);assert.deepEqual(await counts(),{questions:0,snapshots:0,metadata:0});}finally{failSnapshot=false;}
      await admin.query(`CREATE TRIGGER ${schema}.after_rollback BEFORE INSERT ON ${schema}.questions FOR EACH ROW SET NEW.id=NEW.id`);await admin.query(`DROP TRIGGER ${schema}.after_rollback`);
    });
    await t.test('fresh writer retains all three MDL locks after global unlock and commits exact rows',async()=>{
      afterUnlock=async()=>{
        for(const table of ['questions','question_bank_meta','question_content_snapshots'])await assert.rejects(admin.query(`CREATE TRIGGER ${schema}.blocked_${table} BEFORE INSERT ON ${schema}.${table} FOR EACH ROW SET NEW.id=NEW.id`),e=>e.code==='ER_LOCK_WAIT_TIMEOUT');
      };
      try{const result=await publish();assert.equal(result.commitOutcome,'acknowledged');assert.equal(result.rows,2);assert.deepEqual(await counts(),{questions:2,snapshots:2,metadata:1});assert(existsSync(join(dir,`${targetSha256}-commit-intent.json`)));assert.equal((await admin.query(`SELECT flag FROM ${schema}.synthetic_customer_state`))[0][0].flag,0);}
      finally{afterUnlock=undefined;}
      assert(events.indexOf('global lock')<events.indexOf('writer auth'));
      await admin.query(`CREATE TRIGGER ${schema}.after_commit BEFORE INSERT ON ${schema}.questions FOR EACH ROW SET NEW.id=NEW.id`);await admin.query(`DROP TRIGGER ${schema}.after_commit`);
    });
  }finally{
    rawGuard?.destroy();if(writer)writer.destroy();
    if(userCreated)await admin.query(`DROP USER '${user}'@'localhost'`);
    if(partialChanged)await admin.query(`SET GLOBAL partial_revokes=${originalPartial?'ON':'OFF'}`);
    rmSync(dir,{recursive:true,force:true});
  }
});
