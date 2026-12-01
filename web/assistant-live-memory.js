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
function snapshot(title,notes,history,pending=null){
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
 return S.state({schema:S.SCHEMA,projects:[p]});
}
function unpack(data){
 const clean=S.state(data);
 if(clean.projects.length!==1||clean.history_days!==undefined)fail();
 const p=clean.projects[0];
 if(![1,2].includes(p.threads.length)||p.documents.length||p.sources.length||p.memories.length||p.astrology!==undefined)fail();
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
 return result;
}
async function seal(title,notes,history,pass,pending=null){
 const raw=await new S.Vault().export(snapshot(title,notes,history,pending),pass);
 if(enc.encode(raw).length>MAX_FILE)fail();
 return raw;
}
async function open(raw,pass){
 if(typeof raw!=='string'||enc.encode(raw).length>MAX_FILE)fail();
 const {data}=await S.decrypt(raw,pass);
 return unpack(data);
}
root.NexusLiveMemory=Object.freeze({seal,open,snapshot,unpack,MAX_FILE});
})(globalThis);
