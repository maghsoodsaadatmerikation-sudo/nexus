/* Reuse the reviewed Studio archive format; no storage or network calls here. */
(function(root){'use strict';
const S=root.NexusStudio,enc=new TextEncoder(),MAX_FILE=262144;
function fail(){throw Error('invalid-context-archive')}
function context(history){
 if(!Array.isArray(history)||history.length>16||history.length%2)fail();
 let bytes=0;
 return history.map((turn,i)=>{
  if(!turn||typeof turn!=='object'||Object.keys(turn).length!==2||
     turn.role!==(i%2===0?'user':'assistant')||typeof turn.content!=='string'||!turn.content.trim())fail();
  const n=enc.encode(turn.content).length;
  bytes+=n;if(n>4096||bytes>16384)fail();
  return {role:turn.role,content:turn.content};
 });
}
// Checkpoints are inert user-owned recovery context, never execution receipts.
function checkpoint(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
    !Object.hasOwn(value,'draft')||!Object.hasOwn(value,'summary')||
    typeof value.draft!=='string'||!value.draft.trim()||enc.encode(value.draft).length>16384||
    typeof value.summary!=='string'||enc.encode(value.summary).length>4096)fail();
 return {draft:value.draft,summary:value.summary};
}
function preferences(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
    !Object.hasOwn(value,'style')||!Object.hasOwn(value,'language')||
    !['standard','compact','detailed'].includes(value.style)||
    !['auto','en','fa','de','es','fr','ar','zh','ja'].includes(value.language))fail();
 return {style:value.style,language:value.language};
}
function preferenceRequest(message){
 if(typeof message!=='string')return null;
 const q=message.trim().normalize('NFKC').toLowerCase().replace(/[.!؟!]+$/u,'');
 const styles=new Map([['always answer briefly','compact'],['always give detailed answers','detailed'],
 ['use standard answer length','standard'],['از این به بعد کوتاه جواب بده','compact'],
 ['از این به بعد مفصل جواب بده','detailed'],['پاسخ‌ها معمولی باشند','standard']]);
 if(styles.has(q))return {style:styles.get(q)};
 const langs=new Map([['always answer in english','en'],['always answer in persian','fa'],['always answer in german','de'],
 ['از این به بعد فارسی جواب بده','fa'],['از این به بعد انگلیسی جواب بده','en'],['از این به بعد آلمانی جواب بده','de'],
 ['answer in the language of my question','auto'],['به زبان پرسش جواب بده','auto']]);
 if(langs.has(q))return {language:langs.get(q)};
 if(['reset answer preferences','تنظیمات پاسخ را بازنشانی کن'].includes(q))return {style:'standard',language:'auto'};
 return null;
}
// Feedback contains only a bounded sequence of explicit human ratings.
function feedback(value){
 if(!Array.isArray(value)||value.length>8||value.some(v=>!['too_long','too_short','appropriate'].includes(v)))fail();
 return value.slice();
}
function feedbackRequest(message){
 if(typeof message!=='string')return null;
 const q=message.trim().normalize('NFKC').toLowerCase().replace(/[.!؟!]+$/u,'');
 const choices=new Map([
 ['that answer was too long','too_long'],['that answer was too short','too_short'],
 ['that answer was the right length','appropriate'],
 ['پاسخ خیلی طولانی بود','too_long'],['پاسخ خیلی کوتاه بود','too_short'],
 ['طول پاسخ مناسب بود','appropriate']]);
 return choices.get(q)||null;
}
function addFeedback(previous,rating){
 return feedback([...feedback(previous),rating].slice(-8));
}
function effectivePreferences(profile,ratings){
 const p=preferences(profile);
 const values=feedback(ratings);
 if(p.style!=='standard')return p;
 const score=values.reduce((n,r)=>n+(r==='too_long'?-1:r==='too_short'?1:0),0);
 return {...p,style:score<=-2?'compact':score>=2?'detailed':'standard'};
}
function snapshot(title,notes,history,pending=null,profile=null,ratings=[]){
 if(typeof title!=='string'||!title.trim()||title.length>120||
    typeof notes!=='string'||notes.length>2000)fail();
 const p=S.project(title.trim());p.instructions=notes;
 let thread=S.thread('Local workspace context');
 for(const item of context(history)){
  // Archived conversation context is not a trusted model or tool receipt.
  thread=S.append(thread,item.role,item.content,item.role==='user'?'human':'guide');
 }
 p.threads=[thread];
 if(pending!==null){
  const c=checkpoint(pending);
  let work=S.thread('Local work checkpoint v1');
  work=S.append(work,'user',c.draft,'human');
  // JSON wrapper keeps even an empty summary valid; never stores tool receipts.
  work=S.append(work,'assistant',JSON.stringify({summary:c.summary}),'guide');
  p.threads.push(work);
 }
 if(profile!==null){
  const v=preferences(profile);
  p.memories=[JSON.stringify({kind:'local_answer_preferences_v1',...v})];
 }
 const votes=feedback(ratings);
 if(votes.length)p.memories.push(JSON.stringify({kind:'local_answer_feedback_v1',ratings:votes}));
 return S.state({schema:S.SCHEMA,projects:[p]});
}
function unpack(data){
 const clean=S.state(data);
 if(clean.projects.length!==1||clean.history_days!==undefined)fail();
 const p=clean.projects[0];
 if(![1,2].includes(p.threads.length)||p.documents.length||p.sources.length||p.memories.length>2||p.astrology!==undefined)fail();
 const t=p.threads[0];
 if(t.title!=='Local workspace context'||t.temporary||t.isolated||t.archived)fail();
 const nodes=S.path(t);
 if(nodes.length!==t.nodes.length||nodes.some(n=>n.model_receipt||n.attached_files?.length))fail();
 const result={title:p.title,notes:p.instructions,history:context(nodes.map(n=>({role:n.role,content:n.text})))};
 if(p.threads.length===2){
  const work=p.threads[1],items=S.path(work);
  if(work.title!=='Local work checkpoint v1'||work.temporary||work.isolated||work.archived||
     items.length!==2||work.nodes.length!==2||items[0].origin!=='human'||items[1].origin!=='guide'||
     items.some(n=>n.model_receipt||n.attached_files?.length))fail();
  const wrapper=JSON.parse(items[1].text);
  if(!wrapper||typeof wrapper!=='object'||Array.isArray(wrapper)||Object.keys(wrapper).length!==1||!Object.hasOwn(wrapper,'summary'))fail();
  result.checkpoint=checkpoint({draft:items[0].text,summary:wrapper.summary});
 }
 for(const item of p.memories){
  const v=JSON.parse(item);
  if(!v||typeof v!=='object'||Array.isArray(v))fail();
  if(v.kind==='local_answer_preferences_v1'&&Object.keys(v).length===3&&!Object.hasOwn(result,'preferences')){
   result.preferences=preferences({style:v.style,language:v.language});
  }else if(v.kind==='local_answer_feedback_v1'&&Object.keys(v).length===2&&!Object.hasOwn(result,'feedback')){
   result.feedback=feedback(v.ratings);
  }else fail();
 }
 return result;
}
async function seal(title,notes,history,pass,pending=null,profile=null,ratings=[]){
 const raw=await new S.Vault().export(snapshot(title,notes,history,pending,profile,ratings),pass);
 if(enc.encode(raw).length>MAX_FILE)fail();
 return raw;
}
async function open(raw,pass){
 if(typeof raw!=='string'||enc.encode(raw).length>MAX_FILE)fail();
 const {data}=await S.decrypt(raw,pass);
 return unpack(data);
}
// Local lexical retrieval only. Notes are curated by the user, not facts
// inferred from chat. Never retain or transmit the full notes automatically.
const stop=new Set('the a an and or to of in on for is are with from what how please tell me about و یا از به در برای که را این آن با است بود چه چطور لطفا کن بگو من یک'.split(' '));
function tokens(value){
 const normalized=value.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0670\u200c\u200d]/g,'');
 const terms=new Set();
 for(const token of normalized.match(/[\p{L}\p{N}]+/gu)||[]){
  if(token.length>=2&&token.length<=80&&!stop.has(token))terms.add(token);
  for(const run of token.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)){
   const chars=[...run[0]];
   for(let i=0;i<chars.length-1;i++)terms.add(chars[i]+chars[i+1]);
  }
 }
 return terms;
}
function recall(notes,query){
 if(typeof notes!=='string'||notes.length>2000||typeof query!=='string'||enc.encode(query).length>4096)fail();
 const wanted=tokens(query);
 if(!wanted.size)return [];
 const ranked=[];
 for(const [index,line] of notes.split(/\r?\n/).entries()){
  const text=line.trim();
  if(!text||enc.encode(text).length>4096)continue;
  const found=tokens(text);
  let score=0;for(const term of wanted)if(found.has(term))score++;
  if(score)ranked.push({index,text,score});
 }
 ranked.sort((a,b)=>b.score-a.score||a.index-b.index);
 let bytes=0;const selected=[];
 for(const row of ranked){
  const n=enc.encode(row.text).length;
  if(bytes+n>4096)continue;
  bytes+=n;selected.push(row.text);
  if(selected.length===4)break;
 }
 return selected;
}
function recallRequest(message){
 if(typeof message!=='string')return null;
 const match=/^(recall|یادآوری|based on project notes|با توجه به یادداشت‌های پروژه|با توجه به یادداشت های پروژه)[ \t]*[:：][ \t]*([^\r\n]+)$/iu.exec(message.trim());
 if(!match)return null;
 const query=match[2].trim();
 if(!query||enc.encode(query).length>4096)fail();
 return {query,analyze:!['recall','یادآوری'].includes(match[1].toLowerCase())};
}
// Separate transactional database; never write into the Studio vault.
class RecoveryStore extends S.IndexedStore{
 async db(){return new Promise((resolve,reject)=>{
  const r=indexedDB.open('nexus-live-recovery-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('vault');
  r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>reject(Error('storage'));
 })}
}
class Recovery{
 constructor(store=new RecoveryStore()){this.vault=new S.Vault(store)}
 get unlocked(){return this.vault.unlocked}
 lock(){this.vault.lock()}
 async create(pass,...args){
  // Validate the entire initial snapshot before creating any durable record.
  // An invalid draft or profile must not leave an empty vault blocking retry.
  const data=snapshot(...args);
  // Publish the full encrypted initial state, never an empty placeholder.
  await this.vault.create(pass,{initial:data});
 }
 async restore(pass){
  try{
   const data=await this.vault.unlock(pass);
   // Backward compatibility: older interrupted creation could leave an empty vault.
   return data.projects.length?unpack(data):{title:'Local project',notes:'',history:[]};
  }catch(error){this.lock();throw error}
 }
 async save(...args){await this.vault.save(snapshot(...args))}
 async erase(pass){
  if(!this.unlocked)await this.vault.unlock(pass);
  await this.vault.erase();
 }
}
root.NexusLiveMemory=Object.freeze({seal,open,snapshot,unpack,recall,recallRequest,preferences,preferenceRequest,feedback,feedbackRequest,addFeedback,effectivePreferences,Recovery,MAX_FILE});
})(globalThis);
