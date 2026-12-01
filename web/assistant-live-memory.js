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
function snapshot(title,notes,history){
 if(typeof title!=='string'||!title.trim()||title.length>120||
    typeof notes!=='string'||notes.length>2000)fail();
 const p=S.project(title.trim());p.instructions=notes;
 let thread=S.thread('Local workspace context');
 for(const item of context(history)){
  // Archived conversation context is not a trusted model or tool receipt.
  thread=S.append(thread,item.role,item.content,item.role==='user'?'human':'guide');
 }
 p.threads=[thread];
 return S.state({schema:S.SCHEMA,projects:[p]});
}
function unpack(data){
 const clean=S.state(data);
 if(clean.projects.length!==1||clean.history_days!==undefined)fail();
 const p=clean.projects[0];
 if(p.threads.length!==1||p.documents.length||p.sources.length||p.memories.length||p.astrology!==undefined)fail();
 const t=p.threads[0];
 if(t.title!=='Local workspace context'||t.temporary||t.isolated||t.archived)fail();
 const nodes=S.path(t);
 if(nodes.length!==t.nodes.length||nodes.some(n=>n.model_receipt||n.attached_files?.length))fail();
 return {title:p.title,notes:p.instructions,history:context(nodes.map(n=>({role:n.role,content:n.text})))};
}
async function seal(title,notes,history,pass){
 const raw=await new S.Vault().export(snapshot(title,notes,history),pass);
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
