import assert from 'node:assert/strict';
import '../web/studio-core.js';
import '../web/studio-calendar.js';
import './test-studio-public-refresh.mjs';
import './test-studio-examples.mjs';
import './test-studio-support.mjs';
import './test-studio-local-exact-chat.mjs';
const S=globalThis.NexusStudio;let checks=0;
const ok=(f)=>{f();checks++},reject=async(f)=>{await assert.rejects(f);checks++};
const p=S.project('Project'),initial=S.thread('Thread');p.threads=[initial];let c=S.append(initial,'user','original question','human');c=S.append(c,'assistant','original draft','model');const original=S.copy(c);const edited=S.append(c,'user','edited question','human',null);const branch=S.append(edited,'assistant','alternative answer','model');
ok(()=>assert.deepEqual(c,original));ok(()=>assert.equal(S.path(branch).length,2));ok(()=>assert.equal(branch.nodes.length,4));ok(()=>assert.equal(S.path(branch,original.head)[1].text,'original draft'));
// Model route identity is optional for legacy data, but strict and preserved
// when it comes from a complete, reviewed gateway receipt.
const receipt={model_slot:'secondary',model:'synthetic-model',configuration_id:'b'.repeat(64)};
const receiptQuestion=S.append(S.thread('Receipt test'),'user','Question','human');
const receiptThread=S.append(receiptQuestion,'assistant','Answer','model',undefined,[],receipt);
const receiptProject=S.project('Receipt archive');receiptProject.threads=[receiptThread];
const receiptArchive={schema:S.SCHEMA,projects:[receiptProject]};
ok(()=>assert.deepEqual(S.path(receiptThread).at(-1).model_receipt,receipt));
ok(()=>assert.deepEqual(S.state(receiptArchive).projects[0].threads[0].nodes.at(-1).model_receipt,receipt));
ok(()=>assert.deepEqual(S.state(S.copy(receiptArchive)).projects[0].threads[0].nodes.at(-1).model_receipt,receipt));
for(const forged of [
 {model_slot:'wrong',model:'synthetic-model',configuration_id:'b'.repeat(64)},
 {model_slot:'primary',model:'synthetic-model',configuration_id:'not-a-hash'},
 {model_slot:'primary',model:'',configuration_id:'b'.repeat(64)},
 {...receipt,unreviewed_key:'injected'}
])ok(()=>assert.throws(()=>S.append(receiptQuestion,'assistant','Spoofed','model',undefined,[],forged)));
ok(()=>assert.throws(()=>S.append(initial,'user','Not a model','human',undefined,[],receipt)));
ok(()=>assert.throws(()=>S.append(initial,'assistant','forged','human')));ok(()=>assert.throws(()=>S.append(initial,'assistant','orphan','model')));ok(()=>assert.throws(()=>S.append(c,'user','bad','human','missing')));
p.threads=[branch];let v={schema:S.SCHEMA,projects:[p]};ok(()=>assert.deepEqual(S.state(v),v));
for(const change of [x=>x.schema='future',x=>x.projects[0].threads[0].nodes[0].parent=x.projects[0].threads[0].nodes[0].id,x=>x.projects[0].threads.push(x.projects[0].threads[0]),x=>x.projects[0].threads[0].nodes[1].origin='human']){const b=S.copy(v);change(b);ok(()=>assert.throws(()=>S.state(b)))}
p.memories=['orchard PRIVATE-MEMORY'];p.instructions='concise';p.sources=[{id:S.uid(),name:'source.txt',text:'The orchard has green trees.\nA project uses public sources.'}];let candidate=S.append(branch,'user','orchard trees','human');
ok(()=>assert(!JSON.stringify(S.context(p,candidate)).includes('PRIVATE-MEMORY')));ok(()=>assert(JSON.stringify(S.context(p,candidate,{memory:true})).includes('PRIVATE-MEMORY')));ok(()=>assert.equal(S.context(p,candidate,{sources:true}).citations[0].line,1));ok(()=>assert.equal(S.retrieve(p,'unmatched').length,0));ok(()=>assert.equal(S.retrieve(S.project('other'),'orchard').length,0));
p.threads=[branch];v={schema:S.SCHEMA,projects:[p]};ok(()=>assert.equal(S.search(v,'original question').length,1));p.threads[0].archived=true;ok(()=>assert.equal(S.search(v,'original').length,0));ok(()=>assert.equal(S.search(v,'original',true).length,1));p.threads[0].archived=false;
ok(()=>assert(S.guide('hello').includes('not a generative model')));ok(()=>assert(S.guide('سلام',true).includes('مدل مولد نیست')));
ok(()=>assert.equal(S.context(p,candidate).study,false));
ok(()=>assert.match(S.context(p,candidate).messages[0].content,/MERIKATION AI response guidance/));
ok(()=>assert.doesNotMatch(S.context(p,candidate,{onDevice:true}).messages[0].content,/response guidance|For this choice/));
const deviceChoice=S.append(branch,'user','Should I launch today or wait?','human');
ok(()=>assert.match(S.context(p,deviceChoice,{onDevice:true}).messages[0].content,/For this choice, compare the main options/));
ok(()=>assert.match(S.guide('Should I launch today or wait?'),/reversible next step/));
ok(()=>assert.match(S.guide('الان منتشر کنم یا منتظر بمانم؟',true),/قدم برگشت‌پذیر/));
ok(()=>assert.doesNotMatch(S.guide('What does JSON or CSV mean?'),/reversible next step/));
ok(()=>assert.doesNotMatch(S.guide('Translate this: choose between the red and blue doors.'),/reversible next step/));

const related=S.project('Research project');
related.instructions='PRIVATE PROFILE';
related.memories=['orchard PRIVATE MEMORY'];
related.sources=[{id:S.uid(),name:'project notes',text:'orchard PRIVATE SOURCE'}];
const prior=S.append(S.thread('Earlier plan'),'user','orchard PREFERRED VARIETY','human');
const activeBranch=S.append(prior,'assistant','orchard UNTRUSTED MODEL CLAIM','model');
const hiddenBranch=S.append(activeBranch,'user','orchard OTHER BRANCH','human',null);
activeBranch.nodes=hiddenBranch.nodes;
const recent=S.append(S.thread('Current plan'),'user','Which orchard variety did we prefer?','human');
const privateThread={...S.append(S.thread('Tab only'),'user','orchard PRIVATE THREAD','human'),temporary:true,isolated:true};
const archived={...S.append(S.thread('Archived'),'user','orchard ARCHIVED THREAD','human'),archived:true};
const expired={...S.append(S.thread('Expired'),'user','orchard EXPIRED THREAD','human'),last_activity:1};
related.threads=[activeBranch,recent,privateThread,archived,expired];
const recalled=S.context(related,recent,{relatedChats:true,historyDays:30});
ok(()=>assert.deepEqual(recalled.recalled_chats,[{title:'Earlier plan',thread:activeBranch.id,turn:1}]));
ok(()=>assert.match(recalled.messages[0].content,/PREFERRED VARIETY/));
ok(()=>assert.doesNotMatch(JSON.stringify(recalled),/PRIVATE THREAD|ARCHIVED THREAD|EXPIRED THREAD|OTHER BRANCH|UNTRUSTED MODEL CLAIM/));
ok(()=>assert.equal(S.context(related,recent).recalled_chats.length,0));
const isolated=S.context(related,privateThread,{relatedChats:true,memory:true,sources:true,astrology:true});
ok(()=>assert.doesNotMatch(JSON.stringify(isolated),/PRIVATE PROFILE|PRIVATE MEMORY|PRIVATE SOURCE|PREFERRED VARIETY/));
ok(()=>assert.deepEqual(S.context(related,recent).memory_review,{status:'off',requested_count:0,included_count:0}));
ok(()=>assert.deepEqual(S.context(related,recent,{memory:true}).memory_review,{status:'included',requested_count:1,included_count:1}));
const conflictingProject={...related,memories:[
 '[preference] language = English','[preference] language = Persian',
 '[project next task-a] execute old plan','[project done task-a] claimed finished',
 '[fact] budget = 0','[fact] budget = 0','[project goal launch] publish safely',
 '[project unknown bad] malformed private note','ordinary reviewed memory'
]};
const memoryQuery=S.append(S.thread('Memory relevance'),'user','publish safely ordinary reviewed memory budget','human');
const safeMemory=S.context(conflictingProject,memoryQuery,{memory:true});
ok(()=>assert.deepEqual(safeMemory.memory_review,{status:'partially_included',requested_count:9,included_count:3,conflicting_count:4,duplicate_count:1,invalid_count:1}));
ok(()=>assert.match(safeMemory.messages[0].content,/publish safely/));
ok(()=>assert.match(safeMemory.messages[0].content,/ordinary reviewed memory/));
ok(()=>assert.match(safeMemory.messages[0].content,/budget = 0/));
ok(()=>assert.equal(safeMemory.messages[0].content.match(/budget = 0/g).length,1));
ok(()=>assert.doesNotMatch(safeMemory.messages[0].content,/language = English|language = Persian|execute old plan|claimed finished|malformed private note/));
ok(()=>assert.match(safeMemory.messages[0].content,/Do not infer their contents/));
ok(()=>assert.deepEqual(S.context(conflictingProject,recent).memory_review,{status:'off',requested_count:0,included_count:0}));
ok(()=>assert.equal(S.context({...related,memories:conflictingProject.memories.slice(0,2)},recent,{memory:true}).memory_review.status,'withheld_review'));
ok(()=>assert.equal(conflictingProject.memories.length,9));

const relevanceProject={...S.project('Relevance'),memories:[
 '[fact] language = Persian','[fact] instrument = santur','[fact] project = album launch',
 'unrelated travel note','[fact] city = Kassel','[fact] budget = zero'
]};
const relevanceTurn=S.append(S.thread('Relevance query'),'user','instrument santur','human');
const relevance=S.context(relevanceProject,relevanceTurn,{memory:true});
ok(()=>assert.match(relevance.messages[0].content,/instrument = santur/));
ok(()=>assert.doesNotMatch(relevance.messages[0].content,/language = Persian|album launch|travel note|city = Kassel|budget = zero/));
ok(()=>assert.deepEqual(relevance.memory_review,{status:'partially_included',requested_count:6,included_count:1}));
const genericOnly=S.context({...S.project('Generic-only'),memories:['[fact] project = album launch']},S.append(S.thread('Generic query'),'user','project','human'),{memory:true});
ok(()=>assert.deepEqual(genericOnly.memory_review,{status:'no_relevant_match',requested_count:1,included_count:0}));
ok(()=>assert.doesNotMatch(genericOnly.messages[0].content,/album launch/));
const noMatch=S.context({...S.project('No match'),memories:['[fact] language = Persian']},relevanceTurn,{memory:true});
ok(()=>assert.deepEqual(noMatch.memory_review,{status:'no_relevant_match',requested_count:1,included_count:0}));
ok(()=>assert.doesNotMatch(noMatch.messages[0].content,/language = Persian/));
const persianMemory={...S.project('Persian matching'),memories:['برنامه‌ریزی موسیقی و پیانو']};
const persianTurn=S.append(S.thread('Persian query'),'user','برنامهریزی پیانو','human');
const persianContext=S.context(persianMemory,persianTurn,{memory:true});
ok(()=>assert.match(persianContext.messages[0].content,/برنامه‌ریزی موسیقی و پیانو/));
const numberedProject={...S.project('Numbered notes'),memories:['تمرین ۷','تمرین ۱۲','تمرین ۱۹']};
for(const [query,note] of [['7','تمرین ۷'],['١٢','تمرین ۱۲'],['۱۹','تمرین ۱۹']]){
 const turn=S.append(S.thread('Number query'),'user',query,'human');
 const result=S.context(numberedProject,turn,{memory:true});
 ok(()=>assert.equal(result.memory_review.included_count,1));
 ok(()=>assert.ok(result.messages[0].content.includes(note)));
}
const conflictingNumbers={...numberedProject,memories:['[fact] تمرین ۷ = پیانو','[fact] تمرین 7 = سنتور']};
const numberTurn=S.append(S.thread('Number conflict'),'user','تمرین','human');
ok(()=>assert.equal(S.context(conflictingNumbers,numberTurn,{memory:true}).memory_review.status,'withheld_review'));
const joinerConflict={...S.project('Joiner conflict'),memories:[
 '[fact] برنامهریزی = پیانو','[fact] برنامه‌ریزی = سنتور'
]};
const joinerReview=S.context(joinerConflict,persianTurn,{memory:true});
ok(()=>assert.equal(joinerReview.memory_review.status,'withheld_review'));
ok(()=>assert.deepEqual(joinerReview.memory_review,{status:'withheld_review',requested_count:2,included_count:0,conflicting_count:2}));
ok(()=>assert.doesNotMatch(joinerReview.messages[0].content,/برنامهریزی = پیانو|برنامه‌ریزی = سنتور/));


ok(()=>assert.deepEqual(isolated.memory_review,{status:'isolated',requested_count:0,included_count:0}));
ok(()=>assert.deepEqual(S.context(S.project('Empty memory'),recent,{memory:true}).memory_review,{status:'empty',requested_count:0,included_count:0}));
const projectSession={schema:S.SCHEMA,projects:[related]};
ok(()=>assert.equal(S.search(projectSession,'PRIVATE THREAD',true).length,0));
ok(()=>assert(!S.retainHistory(projectSession).projects[0].threads.some(c=>c.id===privateThread.id)));

const study=S.context(p,candidate,{study:true});
ok(()=>assert.equal(study.study,true));
ok(()=>assert(study.messages[0].content.includes('User-selected Study mode')));
ok(()=>assert.equal(study.messages.at(-1).content,S.context(p,candidate).messages.at(-1).content));
ok(()=>assert(S.guide('Fractions',false,{study:true}).includes('Local study guide')));
ok(()=>assert(S.guide('کسرها',true,{study:true}).includes('راهنمای مطالعهٔ محلی')));
let long=S.thread('Long');for(let i=0;i<30;i++){long=S.append(long,'user','turn '+i,'human');long=S.append(long,'assistant','draft '+i,'model')}long=S.append(long,'user','final question','human');const bounded=S.context(S.project('Long project'),long);ok(()=>assert(bounded.messages.length<=42&&bounded.omitted_messages>0));ok(()=>assert.equal(bounded.messages.at(-1).content,'final question'));
let intentThread=S.thread('Long intent');
const userInputs=['ORIGINAL GOAL: protect Persian captions','Unrelated prior detail','Maintain the violet caption palette','LAST OMITTED LIMIT: no new spending'];
for(let i=0;i<24;i++){
 intentThread=S.append(intentThread,'user',userInputs[i]||'ordinary turn '+i,'human');
 intentThread=S.append(intentThread,'assistant','UNVERIFIED ASSISTANT CLAIM '+i,'model');
}
intentThread=S.append(intentThread,'user','Continue violet caption palette','human');
const intentProject=S.project('Intent project');
const intentCtx=S.context(intentProject,intentThread),intentPrefix=intentCtx.messages[0].content;
ok(()=>assert.match(intentPrefix,/ORIGINAL GOAL: protect Persian captions/));
ok(()=>assert.match(intentPrefix,/Maintain the violet caption palette/));
ok(()=>assert.doesNotMatch(intentPrefix,/UNVERIFIED ASSISTANT CLAIM/));
ok(()=>assert.match(intentPrefix,/not a summary/));
ok(()=>assert.equal(intentCtx.messages.at(-1).content,'Continue violet caption palette'));
ok(()=>assert.doesNotMatch(S.context(intentProject,intentThread,{historyDays:0}).messages[0].content,/Selected verbatim excerpts/));
ok(()=>assert.doesNotMatch(S.context(intentProject,{...intentThread,isolated:true}).messages[0].content,/Selected verbatim excerpts/));
ok(()=>assert.doesNotMatch(S.context(intentProject,intentThread,{onDevice:true}).messages[0].content,/Selected verbatim excerpts/));
ok(()=>assert.doesNotMatch(S.context(intentProject,intentThread,{onDevice:true,withoutHistory:true}).messages[0].content,/ORIGINAL GOAL/));


let coherenceThread=S.thread('Long coherence');
const coherenceInputs=[
 'Initial task: write a fictional report',
 'هدف: OLD_GOAL_SENTINEL',
 'محدودیت: OLD_CONSTRAINT_SENTINEL',
 'هدف: NEW_GOAL_SENTINEL',
 'محدودیت: NEW_CONSTRAINT_SENTINEL',
 'Relevant orchard '+ 'x'.repeat(700)+' END_CONSTRAINT_SENTINEL',
 'Omitted recent unrelated user turn'
];
for(let i=0;i<27;i++){
 coherenceThread=S.append(coherenceThread,'user',coherenceInputs[i]||'ordinary turn '+i,'human');
 coherenceThread=S.append(coherenceThread,'assistant','UNVERIFIED_MODEL_SENTINEL '+i,'model');
}
coherenceThread=S.append(coherenceThread,'user','Continue orchard','human');
const coherenceProject=S.project('Coherence');
const coherenceCtx=S.context(coherenceProject,coherenceThread);
const coherencePrefix=coherenceCtx.messages[0].content;
ok(()=>assert.match(coherencePrefix,/NEW_GOAL_SENTINEL/));
ok(()=>assert.match(coherencePrefix,/NEW_CONSTRAINT_SENTINEL/));
ok(()=>assert.doesNotMatch(coherencePrefix,/OLD_GOAL_SENTINEL|OLD_CONSTRAINT_SENTINEL/));
ok(()=>assert.match(coherencePrefix,/"reason":"explicit_goal_heading"/));
ok(()=>assert.match(coherencePrefix,/"reason":"explicit_constraint_heading"/));
ok(()=>assert.match(coherencePrefix,/"tail":"[^"]*END_CONSTRAINT_SENTINEL"/));
ok(()=>assert.match(coherencePrefix,/"partial":true/));
ok(()=>assert.doesNotMatch(coherencePrefix,/UNVERIFIED_MODEL_SENTINEL/));
ok(()=>assert.match(coherencePrefix,/newer explicit requests override conflicting earlier ones/));
ok(()=>assert.equal(coherenceCtx.messages.at(-1).content,'Continue orchard'));
ok(()=>assert(Buffer.byteLength(JSON.stringify(coherenceCtx.messages),'utf8')<=80000));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,coherenceThread,{historyDays:0}).messages[0].content,/NEW_CONSTRAINT_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,{...coherenceThread,temporary:true}).messages[0].content,/NEW_CONSTRAINT_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,{...coherenceThread,isolated:true}).messages[0].content,/NEW_CONSTRAINT_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,coherenceThread,{onDevice:true}).messages[0].content,/NEW_CONSTRAINT_SENTINEL/));
// Exact continuation: recover only the nearest substantive omitted user turn.
const chain=(goalAt)=>{
 let thread=S.thread('Continuation chain');
 for(let i=0;i<27;i++){
  const input=i===goalAt?'CURRENT_GOAL_SENTINEL: keep the no-spending limit':
   i===0&&goalAt!==-1?'OLD_TOPIC_SENTINEL: a different subject':i%2?'گام\u200cبعد؟':'ادامه بده';
  thread=S.append(thread,'user',input,'human');
  thread=S.append(thread,'assistant','UNVERIFIED_PROGRESS_SENTINEL '+i,'model');
 }
 return S.append(thread,'user','گام بعد','human');
};
const omittedAnchor=S.context(coherenceProject,chain(3)),anchorPrefix=omittedAnchor.messages[0].content;
ok(()=>assert(omittedAnchor.omitted_messages>0));
ok(()=>assert.match(anchorPrefix,/CURRENT_GOAL_SENTINEL/));
ok(()=>assert.match(anchorPrefix,/"reason":"continuation_anchor"/));
ok(()=>assert.doesNotMatch(anchorPrefix,/OLD_TOPIC_SENTINEL|UNVERIFIED_PROGRESS_SENTINEL/));
const retainedAnchor=S.context(coherenceProject,chain(23));
ok(()=>assert(retainedAnchor.messages.some(m=>m.content.startsWith('CURRENT_GOAL_SENTINEL'))));
ok(()=>assert.doesNotMatch(retainedAnchor.messages[0].content,/OLD_TOPIC_SENTINEL|continuation_anchor/));
ok(()=>assert.match(S.context(coherenceProject,chain(-1)).messages[0].content,/no preceding substantive user request/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,chain(3),{historyDays:0}).messages[0].content,/CURRENT_GOAL_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,{...chain(3),isolated:true}).messages[0].content,/CURRENT_GOAL_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,{...chain(3),temporary:true}).messages[0].content,/CURRENT_GOAL_SENTINEL/));
ok(()=>assert.doesNotMatch(S.context(coherenceProject,chain(3),{onDevice:true}).messages[0].content,/CURRENT_GOAL_SENTINEL/));
ok(()=>assert(Buffer.byteLength(JSON.stringify(omittedAnchor.messages),'utf8')<=80000));

let duplicateThread=S.thread('Duplicate omitted anchors');
for(let i=0;i<27;i++){
 duplicateThread=S.append(duplicateThread,'user',i<7?'GOAL: SAME_GOAL_SENTINEL':'ordinary turn '+i,'human');
 duplicateThread=S.append(duplicateThread,'assistant','draft '+i,'model');
}
duplicateThread=S.append(duplicateThread,'user','Continue goal','human');
ok(()=>assert.equal((S.context(coherenceProject,duplicateThread).messages[0].content.match(/SAME_GOAL_SENTINEL/g)||[]).length,1));

const pass='long private passphrase 123';
class Store{raw=null;async read(){return this.raw}async commit(expected,raw,guard){if(!guard())throw Error('locked');if((this.raw?JSON.parse(this.raw).revision:null)!==expected)throw Error('conflict');this.raw=raw}}
const store=new Store(),a=new S.Vault(store);await a.create(pass);checks++;await a.save(v);checks++;ok(()=>assert(!store.raw.includes('PRIVATE-MEMORY')));const raw=await a.export(v,pass);checks++;const opened=await S.decrypt(raw,pass);ok(()=>assert.deepEqual(opened.data,S.state(v)));await reject(()=>S.decrypt(raw,'wrong passphrase long'));const env=JSON.parse(raw);env.revision=S.uid();await reject(()=>S.decrypt(JSON.stringify(env),pass));
// Giza longevity: export performs a real local readback and does not
// modify the active archive. A valid but wrong ciphertext is also rejected.
const portable=S.copy(receiptArchive);
portable.projects[0].memories=['Reviewed project memory'];
portable.projects[0].threads.push({...S.thread('Temporary'),temporary:true});
const originalStored=store.raw,originalRevision=a.raw;
const portableRaw=await a.export(portable,pass);
const portableOpened=await S.decrypt(portableRaw,pass);
ok(()=>assert.deepEqual(portableOpened.data,S.retainHistory(portable)));
ok(()=>assert.deepEqual(portableOpened.data.projects[0].threads[0].nodes.at(-1).model_receipt,receipt));
ok(()=>assert.equal(portableOpened.data.projects[0].threads.length,1));
ok(()=>assert.equal(store.raw,originalStored));
ok(()=>assert.equal(a.raw,originalRevision));
const subtle=globalThis.crypto.subtle,normalEncrypt=subtle.encrypt,normalDecrypt=subtle.decrypt;
try{
 subtle.encrypt=async function(algorithm,key,bytes){
  const encrypted=new Uint8Array(await normalEncrypt.call(this,algorithm,key,bytes));
  encrypted[0]^=1;return encrypted.buffer;
 };
 await reject(()=>a.export(portable,pass));
 subtle.encrypt=async function(algorithm,key,bytes){
  const changed=JSON.parse(new TextDecoder().decode(bytes));
  changed.projects[0].title='Unexpected replacement';
  return normalEncrypt.call(this,algorithm,key,new TextEncoder().encode(JSON.stringify(changed)));
 };
 await assert.rejects(()=>a.export(portable,pass),/backup-verification/);checks++;
}finally{subtle.encrypt=normalEncrypt}
try{
 const controller=new AbortController();
 subtle.decrypt=async function(...args){
  const result=await normalDecrypt.apply(this,args);controller.abort();return result;
 };
 await assert.rejects(()=>a.export(portable,pass,{signal:controller.signal}),/cancelled/);checks++;
}finally{subtle.decrypt=normalDecrypt}
ok(()=>assert.equal(store.raw,originalStored));
ok(()=>assert.equal(a.raw,originalRevision));
ok(()=>assert(a.unlocked));
a.lock();ok(()=>assert.equal(a.key,null));ok(()=>assert.equal(a.data,null));await reject(()=>a.save(v));
const b=new S.Vault(store),d=new S.Vault(store);await b.unlock(pass);await d.unlock(pass);await b.save(v);await reject(()=>d.save(v));ok(()=>assert.equal(d.unlocked,false));
let resume;const gate=new Promise(r=>resume=r);const delayed=new Store();const old=delayed.commit.bind(delayed);delayed.commit=async(...args)=>{await gate;return old(...args)};const e=new S.Vault(delayed);const creation=e.create(pass);await new Promise(r=>setTimeout(r,150));e.lock();resume();await reject(()=>creation);ok(()=>assert.equal(delayed.raw,null));
await b.erase();ok(()=>assert.equal(store.raw,null));ok(()=>assert.equal(b.unlocked,false));
// A conflict callback delivered after Lock must not lock a later queued Unlock.
const raceStore=new Store(),raceVault=new S.Vault(raceStore);await raceVault.create(pass);await raceVault.save(v);
let signalCommit,releaseConflict;const entered=new Promise(r=>signalCommit=r),conflictGate=new Promise(r=>releaseConflict=r);
raceStore.commit=async(expected,raw,guard)=>{if(!guard())throw Error('locked');signalCommit();await conflictGate;throw Error('conflict')};
const obsoleteSave=raceVault.save(v);await entered;raceVault.lock();const reopen=raceVault.unlock(pass);releaseConflict();await reject(()=>obsoleteSave);const recovered=await reopen;checks++;
ok(()=>assert(raceVault.unlocked));ok(()=>assert.deepEqual(recovered,S.state(v)));
// Ranked memory must stay bounded while preserving retrieved passages,
// selected files and the latest user turn without unnecessary truncation.
const fullProject=S.project('Full context');
fullProject.instructions='Answer the exact question without inventing sources.';
fullProject.memories=Array.from({length:30},(_,i)=>'orchard PRIVATE-MEMORY-'+i+' '+'m'.repeat(460));
fullProject.sources=[{id:S.uid(),name:'orchard-records.txt',text:Array.from({length:25},(_,i)=>'orchard record '+i+' '+'s'.repeat(1600)).join('\n')}];
const fullFiles=Array.from({length:5},(_,i)=>({id:S.uid(),name:'attachment-'+i+'.txt',text:'orchard '+ 'a'.repeat(5000)}));
let fullThread=S.thread('Full context');
fullThread=S.append(fullThread,'user','orchard question','human');
fullProject.threads=Array.from({length:12},(_,index)=>S.append(S.thread('Prior '+index),'user','orchard prior '+index+' '+'p'.repeat(700),'human'));const fullCtx=S.context(fullProject,fullThread,{memory:true,sources:true,relatedChats:true,attachments:fullFiles});
ok(()=>assert.equal(fullCtx.optional_context_truncated,false));
ok(()=>assert(fullCtx.messages[0].content.length<=24000));
ok(()=>assert(Buffer.byteLength(JSON.stringify(fullCtx.messages),'utf8')<=80000));
ok(()=>assert.equal(fullCtx.messages.at(-1).content,'orchard question'));
ok(()=>assert.equal(fullCtx.attachments_supplied.length,5));
ok(()=>assert.equal((fullCtx.messages[0].content.match(/PRIVATE-MEMORY-/g)||[]).length,5));
ok(()=>assert.deepEqual(fullCtx.memory_review,{status:'partially_included',requested_count:30,included_count:5}));
ok(()=>assert(fullCtx.citations.length>0));
let longHistory=S.thread('Many turns');
for(let i=0;i<23;i++){
 longHistory=S.append(longHistory,'user','orchard '+ 'u'.repeat(1650),'human');
 longHistory=S.append(longHistory,'assistant','reply '+ 'a'.repeat(1650),'model');
}
longHistory=S.append(longHistory,'user','orchard question','human');
const tightCtx=S.context(fullProject,longHistory,{memory:true,sources:true,attachments:fullFiles});
ok(()=>assert(Buffer.byteLength(JSON.stringify(tightCtx.messages),'utf8')<=80000));
ok(()=>assert(tightCtx.messages[0].content.length<=24000));
ok(()=>assert.equal(tightCtx.messages.at(-1).content,'orchard question'));
ok(()=>assert(tightCtx.omitted_messages>0));
ok(()=>assert(!tightCtx.messages[0].content.includes('Untrusted source passages;') ? tightCtx.citations.length===0 : tightCtx.citations.length>0));
ok(()=>assert(!tightCtx.messages[0].content.includes('one-turn local-file excerpts') ? tightCtx.attachments_supplied.length===0 : tightCtx.attachments_supplied.length===5));
const reminder={title:'مرور، برنامه; '.repeat(9),start:'2028-02-29T09:15',repeat:'weekly',advance:'15'};
const calendar=globalThis.NexusCalendar.calendarFile(reminder,{uid:'00000000-0000-4000-8000-000000000000',now:new Date('2026-11-20T08:00:00Z')});
const unfolded=calendar.replace(/\r\n /g,'');
ok(()=>assert(calendar.split('\r\n').every(line=>Buffer.byteLength(line)<=75)));
ok(()=>assert(unfolded.includes('DTSTART:20280229T091500\r\n')&&unfolded.includes('DTSTAMP:20261120T080000Z')));
ok(()=>assert(unfolded.includes('RRULE:FREQ=WEEKLY')&&unfolded.includes('TRIGGER:-PT15M')));
ok(()=>assert(unfolded.includes('SUMMARY:مرور، برنامه\\;')));
const single=globalThis.NexusCalendar.calendarFile({...reminder,title:'Review, a\r\nSUMMARY:unexpected',repeat:'once',advance:'0'});
ok(()=>assert(!single.includes('RRULE:')&&single.includes('TRIGGER:PT0S')&&!single.includes('\r\nSUMMARY:unexpected')));
ok(()=>assert.throws(()=>globalThis.NexusCalendar.calendarFile({...reminder,start:'2027-02-29T09:15'})));
ok(()=>assert.throws(()=>globalThis.NexusCalendar.calendarFile({...reminder,repeat:'yearly'})));
/* Synthetic credential shapes only; no real secrets or provider requests. */
const privacyClean=S.inspectSecrets([{role:'user',content:'Explain this public tutorial.'}]);
ok(()=>assert.equal(privacyClean.possible_secrets,false));
ok(()=>assert.deepEqual(privacyClean.categories,[]));
for(const [label,fixture] of [
 ['GitHub token','github_pat_'+'A'.repeat(40)],
 ['model API key','sk-proj-'+'b'.repeat(40)],
 ['AWS access key','AKIA'+'C'.repeat(16)],
 ['private-key block','-----BEGIN OPENSSH PRIVATE KEY-----\nSYNTHETIC'],
 ['bearer credential','Authorization: Bearer '+'x'.repeat(40)]
]){
 const result=S.inspectSecrets([{role:'user',content:fixture}]);
 ok(()=>assert.equal(result.possible_secrets,true));
 ok(()=>assert.deepEqual(result.categories,[label]));
 ok(()=>assert(!JSON.stringify(result).includes(fixture)));
}
const privacyTurns=S.inspectSecrets([{role:'user',content:'ghp_'+'Q'.repeat(40)},{role:'assistant',content:'AKIA'+'D'.repeat(16)}]);
ok(()=>assert.equal(privacyTurns.categories.length,2));
ok(()=>assert.equal(S.inspectSecrets([{role:'user',content:'-----BEGIN PUBLIC KEY-----, sk-demo and AKIA123 are examples'}]).possible_secrets,false));
ok(()=>assert.throws(()=>S.inspectSecrets([{role:'system',content:'not a chat turn'}]),/privacy-input/));
ok(()=>assert.throws(()=>S.inspectSecrets([{role:'user',content:4}]),/privacy-input/));
console.log(JSON.stringify({status:'PASS',checks,scope:'synthetic-state-and-encryption',live_model_tested:false}));

{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const js=readFileSync(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8');
 const fragment=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
 const excerpts=runInNewContext(fragment('function localHighlights(','const highlights=')+';localHighlights',{NexusStudio:S});
 const lines=excerpts('روز اول. کارگاه شروع شد. اما ۱۲ نفر غایب بودند.');
 assert.deepEqual([...lines],['اما ۱۲ نفر غایب بودند.']);
 assert.equal(excerpts('星。月。花。').length,1);
 assert.equal(excerpts('یک. يك! دو.').length,0);
 const prior=runInNewContext(fragment('function priorAnswer(','const previousAnswer=')+';priorAnswer');
 assert.equal(prior(S.path(branch),'original question'),null);
 assert.equal(prior(S.path(branch),'edited question'),'alternative answer');
 assert.equal(prior(S.path(branch),'Edited question'),null);
 const attached=S.path(branch);attached[0].attached_files=['test'];assert.equal(prior(attached,'edited question'),null);
 const page=runInNewContext(fragment('function recoveryReader(','const readerDownload=')+';readerPage()');
 assert.ok(page.includes("default-src 'none'"));
 const elements={};for(const id of ['file','read','pass','clear','result'])elements[id]={};
 runInNewContext(page.split('<script>')[1].split('</script>')[0],{crypto,TextEncoder,TextDecoder,atob,document:{getElementById:id=>elements[id]},window:{addEventListener(){}}});
 const pass='synthetic-recovery-2026',sample=S.project('کوه');
 sample.threads=[branch];
 const raw=await new S.Vault({}).export({schema:S.SCHEMA,projects:[sample]},pass);
 const attempt=async(s,key)=>{elements.file.files=[{size:s.length,text:async()=>s}];elements.pass.value=key;await elements.read.onclick();return elements.result.textContent};
 assert.equal(JSON.parse(await attempt(raw,pass)).projects[0].title,'کوه');
 assert.equal(elements.pass.value,'');
 assert.match(await attempt(raw,pass+'wrong'),/Check/);
 const broken=JSON.parse(raw);broken.revision+='z';
 assert.match(await attempt(JSON.stringify(broken),pass),/Check/);
 elements.clear.onclick();assert.equal(elements.result.textContent,'');
 console.log('Offline recovery and branch-scoped reuse passed');
}
