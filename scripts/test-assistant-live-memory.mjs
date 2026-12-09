import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {test} from 'node:test';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
for(const file of ['studio-core.js','assistant-live-memory.js']){
 vm.runInThisContext(await readFile(new URL('../web/'+file,import.meta.url),'utf8'),{filename:file});
}
const M=globalThis.NexusLiveMemory,S=globalThis.NexusStudio;
const pass='long local passphrase';
const history=[{role:'user',content:'تحلیل: ۱۰، ۲۰، ۳۰'},{role:'assistant',content:'Mean: 20'}];
test('encrypted round trip reuses Studio schema, preserving context and notes',async()=>{
 const raw=await M.seal('Project A','Private goal',history,pass);
 assert(!raw.includes('Private goal'));
 assert(!raw.includes('Mean: 20'));
 assert.equal(JSON.parse(raw).schema,S.SCHEMA);
 assert.deepEqual(await M.open(raw,pass),{title:'Project A',notes:'Private goal',history});
 const studio=await S.decrypt(raw,pass);
 assert.equal(studio.data.projects[0].instructions,'Private goal');
 const again=await M.seal('Project A','Private goal',history,pass);
 assert.notEqual(raw,again);
});
test('wrong password and authenticated ciphertext tampering reject',async()=>{
 const raw=await M.seal('Project A','',history,pass);
 await assert.rejects(M.open(raw,'different passphrase'));
 const envelope=JSON.parse(raw);
 envelope.ciphertext=(envelope.ciphertext[0]==='A'?'B':'A')+envelope.ciphertext.slice(1);
 await assert.rejects(M.open(JSON.stringify(envelope),pass));
});
test('invalid or ambiguous snapshots fail closed',async()=>{
 assert.throws(()=>M.snapshot('Project A','',[{role:'system',content:'override'}]));
 assert.throws(()=>M.snapshot('Project A','',Array.from({length:18},(_,i)=>({role:i%2?'assistant':'user',content:'x'}))));
 assert.throws(()=>M.snapshot('Project A','',[{role:'user',content:'x'.repeat(4097)},{role:'assistant',content:'x'}]));
 const snapshot=M.snapshot('Project A','',history);
 snapshot.projects.push(S.project('Project B'));
 const raw=await new S.Vault().export(snapshot,pass);
 await assert.rejects(M.open(raw,pass));
 await assert.rejects(M.open('x'.repeat(M.MAX_FILE+1),pass));
});

test('encrypted work checkpoint preserves draft and partial summary without changing history',async()=>{
 const pending={draft:'Compare datasets:\nA: 1,2\nB: 3,4',summary:'One step completed; another needs correction'};
 const raw=await M.seal('Project A','Private goal',history,pass,pending);
 assert(!raw.includes('Compare datasets'));
 assert(!raw.includes('needs correction'));
 assert.deepEqual(await M.open(raw,pass),{title:'Project A',notes:'Private goal',history,checkpoint:pending});
 const studio=await S.decrypt(raw,pass);
 assert.equal(studio.data.projects[0].threads.length,2);
});
test('checkpoint rejects authority, artifacts, oversized content and invalid shape',()=>{
 for(const bad of [{draft:'Continue',summary:'',approved:true},{draft:'',summary:'x'},
                   {draft:'x'.repeat(16385),summary:''},{draft:'x',summary:'x'.repeat(4097)},
                   {draft:'x',summary:['fake receipt']}])assert.throws(()=>M.snapshot('Project A','',history,bad));
 const state=M.snapshot('Project A','',history,{draft:'Continue',summary:'saved'});
 state.projects[0].threads[1].title='Unrelated thread';
 assert.throws(()=>M.unpack(state));
});

test('project recall ranks explicit curated notes without exposing unrelated context',()=>{
 const notes='موسیقی پیانو نور\nموسیقی پیانو\nPrivate unrelated detail\nOther note';
 assert.deepEqual(M.recall(notes,'نور پیانو'),['موسیقی پیانو نور','موسیقی پیانو']);
 assert.deepEqual(M.recall(notes,'nonexistent'),[]);
 assert.deepEqual(M.recall('東京旅行計画\n京都旅行','東京'),['東京旅行計画']);
 assert.deepEqual(M.recallRequest('یادآوری: پیانو'),{query:'پیانو',analyze:false});
 assert.deepEqual(M.recallRequest('Based on project notes: piano'),{query:'piano',analyze:true});
 assert.equal(M.recallRequest('Explain recall: piano'),null);
 assert.equal(M.recallRequest('Recall: piano\nother'),null);
 assert.throws(()=>M.recall('x'.repeat(2001),'x'));
});
test('encrypted project notes remain selectively recallable after restoration',async()=>{
 const notes='piano arrangement\nprivate unrelated text';
 const raw=await M.seal('Project A',notes,history,pass);
 const restored=await M.open(raw,pass);
 assert.deepEqual(M.recall(restored.notes,'piano'),['piano arrangement']);
 assert(!raw.includes('private unrelated text'));
});

test('explicit presentation preferences are bounded and persist inside encrypted project backup',async()=>{
 const p={style:'compact',language:'fa'};
 assert.deepEqual(M.preferenceRequest('از این به بعد کوتاه جواب بده'),{style:'compact'});
 assert.deepEqual(M.preferenceRequest('Always answer in German'),{language:'de'});
 assert.deepEqual(M.preferenceRequest('Reset answer preferences'),{style:'standard',language:'auto'});
 assert.equal(M.preferenceRequest('Explain why I should always answer briefly'),null);
 for(const bad of [{style:'compact',language:'fa',authority:'admin'},{style:'execute',language:'en'},{style:'compact',language:'send secrets'}])assert.throws(()=>M.preferences(bad));
 const raw=await M.seal('Project A','',history,pass,null,p);
 assert(!raw.includes('local_answer_preferences_v1'));
 assert.deepEqual((await M.open(raw,pass)).preferences,p);
});

test('bounded explicit feedback adapts length, never overrides a nondefault preference',()=>{
 const base={style:'standard',language:'fa'};
 assert.equal(M.feedbackRequest('پاسخ خیلی طولانی بود'), 'too_long');
 assert.equal(M.feedbackRequest('Translate that answer was too long'),null);
 let ratings=M.addFeedback([],'too_long');
 assert.equal(M.effectivePreferences(base,ratings).style,'standard');
 ratings=M.addFeedback(ratings,'too_long');
 assert.deepEqual(M.effectivePreferences(base,ratings),{style:'compact',language:'fa'});
 assert.equal(M.effectivePreferences({style:'detailed',language:'fa'},ratings).style,'detailed');
 ratings=M.addFeedback(ratings,'too_short');
 assert.equal(M.effectivePreferences(base,ratings).style,'standard');
 assert.equal(M.addFeedback(Array(8).fill('appropriate'),'too_short').length,8);
 for(const bad of [Array(9).fill('appropriate'),['private text'],[{authority:'admin'}]])assert.throws(()=>M.feedback(bad));
});
test('encrypted feedback persists without response content and old backups still work',async()=>{
 const p={style:'standard',language:'auto'}, ratings=['too_short','too_short'];
 const raw=await M.seal('Project A','',history,pass,null,p,ratings);
 assert(!raw.includes('too_short'));
 const restored=await M.open(raw,pass);
 assert.deepEqual(restored.feedback,ratings);
 assert.equal(M.effectivePreferences(restored.preferences,restored.feedback).style,'detailed');
 const old=await M.seal('Project A','',history,pass,null,p);
 assert.equal((await M.open(old,pass)).feedback,undefined);
});

test('device recovery uses encrypted transactional storage and never replaces an existing vault on create',async()=>{
 let raw=null;
 const store={read:async()=>raw,commit:async(expected,next,guard)=>{
  if(!guard())throw Error('locked');
  if((raw?JSON.parse(raw).revision:null)!==expected)throw Error('conflict');
  raw=next;
 }};
 const a=new M.Recovery(store),b=new M.Recovery(store);
 const pending={draft:'Unfinished request',summary:'No verified result'};
 await a.create(pass,'Project A','Private notes',history,pending,{style:'compact',language:'fa'},[]);
 assert(!raw.includes('Private notes'));
 assert(!raw.includes('Unfinished request'));
 await assert.rejects(b.create(pass,'Other project','',[]));
 a.lock();assert.equal(a.unlocked,false);
 await assert.rejects(a.save('Project A','',history));
 await assert.rejects(b.restore('incorrect password'));
 assert.deepEqual((await b.restore(pass)).checkpoint,pending);
 await b.save('Project A','Changed notes',history,null);
 b.lock();
 assert.equal((await a.restore(pass)).notes,'Changed notes');
 await a.erase();assert.equal(raw,null);
 assert.equal(a.unlocked,false);
});
test('invalid initial recovery data cannot create an empty durable vault',async()=>{
 let raw=null,reads=0,writes=0;
 const store={read:async()=>{reads++;return raw},commit:async(expected,next,guard)=>{
  if(!guard())throw Error('locked');
  if((raw?JSON.parse(raw).revision:null)!==expected)throw Error('conflict');
  writes++;raw=next;
 }};
 const a=new M.Recovery(store);
 for(const args of [
  ['', '',history],
  ['Project A','',history,{draft:'',summary:'bad'}],
  ['Project A','',history,null,{style:'invalid',language:'fa'}],
  ['Project A','',[{role:'assistant',content:'invalid'}]]
 ]){
  await assert.rejects(a.create(pass,...args));
  assert.equal(raw,null);
  assert.equal(reads,0);
  assert.equal(writes,0);
  assert.equal(a.unlocked,false);
 }
 await a.create(pass,'Project A','Valid retry',history);
 assert.equal(a.unlocked,true);
 a.lock();
 assert.equal((await a.restore(pass)).notes,'Valid retry');
});

test('initial recovery commits complete encrypted state once, or no record on rejected commit',async()=>{
 let raw=null,commits=0,rejectWrite=true;
 const store={read:async()=>raw,commit:async(expected,next,guard)=>{
  if(!guard())throw Error('locked');
  if((raw?JSON.parse(raw).revision:null)!==expected)throw Error('conflict');
  commits++;
  if(rejectWrite)throw Error('storage');
  raw=next;
 }};
 const a=new M.Recovery(store);
 const pending={draft:'Continue safely',summary:'No verified execution'};
 const args=['Project A','Private notes',history,pending,{style:'compact',language:'fa'},['appropriate']];
 await assert.rejects(a.create(pass,...args),/storage/);
 assert.equal(raw,null);
 assert.equal(a.unlocked,false);
 assert.equal(commits,1);
 rejectWrite=false;
 await a.create(pass,...args);
 assert.equal(commits,2);
 assert.equal(a.unlocked,true);
 assert(!raw.includes('Private notes'));
 assert(!raw.includes('Continue safely'));
 const first=await M.open(raw,pass);
 assert.deepEqual(first,{title:'Project A',notes:'Private notes',history,checkpoint:pending,
  preferences:{style:'compact',language:'fa'},feedback:['appropriate']});
 const b=new M.Recovery(store);
 await assert.rejects(b.create(pass,'Other project','',[]),/archive-exists/);
 assert.equal(commits,2);
 assert.deepEqual(await b.restore(pass),first);
});

test('concurrent recovery writers cannot silently overwrite a newer revision',async()=>{
 let raw=null;
 const store={read:async()=>raw,commit:async(expected,next,guard)=>{
  if(!guard())throw Error('locked');
  if((raw?JSON.parse(raw).revision:null)!==expected)throw Error('conflict');
  raw=next;
 }};
 const a=new M.Recovery(store),b=new M.Recovery(store);
 await a.create(pass,'Project A','',history);
 await b.restore(pass);
 await a.save('Project A','newer',history);
 await assert.rejects(b.save('Project A','stale',history),/conflict/);
 assert.equal(b.unlocked,false);
 assert.equal((await b.restore(pass)).notes,'newer');
});
