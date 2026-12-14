import assert from 'node:assert/strict';
import {assessReadiness,DeviceEngine} from '../web/device/device-engine.js';
const capable={secure:true,worker:true,wasm:true,cache:true,crypto:true,memoryGiB:8,quota:2e9,usage:1e8,downloadBytes:167471893};
assert.equal(assessReadiness(capable).status,'basic-checks-pass');
assert.equal(assessReadiness(capable).model_execution_verified,false);
for(const feature of ['secure','worker','wasm','cache','crypto'])assert.equal(assessReadiness({...capable,[feature]:false}).status,'blocked');
assert.equal(assessReadiness({...capable,memoryGiB:2}).status,'blocked');
const unknown=assessReadiness({...capable,memoryGiB:undefined,quota:undefined});
assert.equal(unknown.status,'advisory');assert(unknown.issues.includes('memory-unknown'));assert(unknown.issues.includes('storage-unknown'));
const low=assessReadiness({...capable,quota:100,usage:200});assert.equal(low.storage_available_bytes,0);assert.equal(low.status,'advisory');
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:8},configurable:true});
globalThis.caches={delete:async()=>true};
let constructed=0,instance;
globalThis.Worker=class{constructor(){constructed++;instance=this}postMessage(data){this.sent=data}terminate(){this.terminated=true}};
const engine=new DeviceEngine({workerURL:'synthetic-only'});
assert.equal(engine.report().generation_observed,false);
await assert.rejects(engine.load({consent:false}));assert.equal(constructed,0);
const loaded=engine.load({consent:true});
instance.onmessage({data:{type:'ready',model:'synthetic-model',configuration_id:'a'.repeat(64),text:'PRIVATE_READY'}});await loaded;
const body={consent:true,configuration_id:'a'.repeat(64),messages:[{role:'user',content:'PRIVATE_INPUT'}],max_output_tokens:16};
const generated=engine.generate(body);
instance.onmessage({data:{type:'result',id:instance.sent.id,text:'PRIVATE_OUTPUT',input_tokens:24,authority:'none',project:'PRIVATE_PROJECT'}});await generated;
const report=engine.report();assert.equal(report.generation_observed,true);assert.equal(report.input_tokens,24);assert.equal(report.max_output_tokens,16);assert(report.elapsed_ms>=0);
assert(!JSON.stringify(report).includes('PRIVATE_'));assert.equal(report.quality_evaluated,false);assert.equal(report.physical_android_verified,false);
engine.unload();assert.equal(engine.report().generation_observed,false);assert.equal(engine.report().model,null);
globalThis.Worker=class{constructor(){throw Error('PRIVATE_INTERNAL_FAILURE')}};
await assert.rejects(engine.load({consent:true}),/worker-start-failed/);assert.equal(engine.state,'idle');
globalThis.Worker=class{constructor(){instance=this}postMessage(){}terminate(){}};
const failure=engine.load({consent:true});instance.onerror();await assert.rejects(failure,/worker-failed/);assert.equal(engine.state,'idle');
const retry=engine.load({consent:true});instance.onmessage({data:{type:'ready',model:'synthetic-model',configuration_id:'a'.repeat(64)}});await retry;engine.unload();
// A synchronous postMessage failure must settle immediately and permit retry.
globalThis.Worker=class{constructor(){instance=this}postMessage(){throw Error('PRIVATE_POST_FAILURE')}terminate(){this.terminated=true}};
await assert.rejects(engine.load({consent:true}),/worker-start-failed/);
assert.equal(engine.state,'idle');assert.equal(engine.worker,null);assert(instance.terminated);
globalThis.Worker=class{constructor(){instance=this}postMessage(data){this.sent=data}terminate(){this.terminated=true}};
const retryLoad=engine.load({consent:true});instance.onmessage({data:{type:'ready',model:'synthetic-model',configuration_id:'a'.repeat(64)}});await retryLoad;
instance.postMessage=()=>{throw Error('PRIVATE_CLONE_FAILURE')};
const abortController=new AbortController();
await assert.rejects(engine.generate(body,abortController.signal),/worker-send-failed/);
assert.equal(engine.state,'idle');assert.equal(engine.worker,null);assert(instance.terminated);
assert.equal(engine.report().generation_observed,false);
// Deserialization errors must also settle pending work and release the Worker.
const decodeLoad=engine.load({consent:true});instance.onmessageerror();await assert.rejects(decodeLoad,/worker-message-failed/);
assert.equal(engine.state,'idle');
const finalLoad=engine.load({consent:true});instance.onmessage({data:{type:'ready',model:'synthetic-model',configuration_id:'a'.repeat(64)}});await finalLoad;
const decodeGeneration=engine.generate(body);instance.onmessageerror();await assert.rejects(decodeGeneration,/worker-message-failed/);
assert.equal(engine.state,'idle');engine.unload();

 // Exercise the real collector with bounded synthetic streams, no downloads.
 const {readFile}=await import('node:fs/promises');
 const {runInNewContext}=await import('node:vm');
 const workerSource=await readFile(new URL('../web/device/device-worker.js',import.meta.url),'utf8');
 const start=workerSource.indexOf('async function collectPinned(');
 const end=workerSource.indexOf('async function checked(',start);
 assert(start>=0&&end>start);
 const progress=[];
 const collect=runInNewContext(workerSource.slice(start,end)+';collectPinned',{
  Uint8Array,URL,postMessage:event=>progress.push(event.loaded),
  fail:code=>{throw Error(code)}
 });
 function reader(chunks){let index=0;return {cancelled:false,async read(){
  if(index===chunks.length)return {done:true};
  const item=chunks[index++];if(item instanceof Error)throw item;
  return {done:false,value:Uint8Array.from(item)};
 },async cancel(){this.cancelled=true}}}
 const asset={bytes:4,url:'https://example.invalid/fixture'};
 const exact=reader([[1,2],[3,4]]);
 assert.deepEqual(Array.from(await collect(exact,asset)),[1,2,3,4]);
 assert(exact.cancelled);assert.deepEqual(progress,[2,4]);
 for(const chunks of [[[1]],[[1,2,3,4,5]],[[1,2,3,4],[5]]]){
  const broken=reader(chunks);await assert.rejects(collect(broken,asset),/artifact-size/);assert(broken.cancelled);
 }
 const interrupted=reader([[1],Error('interrupted')]);
 await assert.rejects(collect(interrupted,asset),/interrupted/);assert(interrupted.cancelled);
 const invalid=reader([]);await assert.rejects(collect(invalid,{...asset,bytes:180000001}),/artifact-size/);assert(invalid.cancelled);

// Cached artifacts must use the same bounded reader as fresh downloads.
 const cacheAsset={bytes:4,url:'https://example.invalid/fixture',sha256:'1,2,3,4'};
 const checkedEnd=workerSource.indexOf('async function load(',end);
 assert(checkedEnd>end);
 let saved,deleted=0,network=0,stored=0;
 const cache={match:async()=>saved,delete:async()=>{deleted++;saved=null},
  put:async()=>{stored++}};
 const boundedCheck=runInNewContext(workerSource.slice(start,checkedEnd)+';checked',{
  Uint8Array,URL,Response,AbortSignal,CACHE:'synthetic-cache',
  phase:'loading',caches:{open:async()=>cache},
  postMessage:()=>{},hex:async bytes=>Array.from(bytes).join(','),
  fail:code=>{throw Error(code)},nativeFetch:async()=>{
   network++;
   return new Response(Uint8Array.from([1,2,3,4]));
  }
 });
 function cached(chunks){
  const stream=reader(chunks);
  saved={body:{getReader:()=>stream},arrayBuffer:()=>{throw Error('unbounded cache read')}};
  return stream;
 }
 const valid=cached([[1,2],[3,4]]);
 assert.deepEqual(Array.from(new Uint8Array(await boundedCheck(cacheAsset))),[1,2,3,4]);
 assert(valid.cancelled);assert.equal(network,0);assert.equal(deleted,0);
 for(const chunks of [[[1,2,3,4,5]],[[1,2]],[[9,9,9,9]],[[1],Error('cache read failed')]]){
  const bad=cached(chunks),prior=network;
  assert.deepEqual(Array.from(new Uint8Array(await boundedCheck(cacheAsset))),[1,2,3,4]);
  assert(bad.cancelled);assert.equal(network,prior+1);
 }
 assert.equal(deleted,4);assert.equal(stored,4);

console.log(JSON.stringify({status:'PASS',scope:'readiness-report-privacy-and-recovery',real_model_tested:false}));

// Exercise the actual composer action with no network or storage APIs in scope.
{
 const {readFile}=await import('node:fs/promises');
 const {runInNewContext}=await import('node:vm');
 const js=await readFile(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8');
 const block=js.slice(js.indexOf('function localHighlights('),js.indexOf('actionPanel.append(attach'));
 const draft={value:'باران آرام گرفت. باران در باغ نشست. باغ پر از گل بود. آسمان آبی شد.'};
 let modal,clear;
 const document={
  createElement:()=>({children:[],style:{},append(child){this.children.push(child)},
   setAttribute(){},addEventListener(){},showModal(){},remove(){modal=null}}),
  body:{append(el){modal=el}},addEventListener(name,fn){assert.equal(name,'nexus-studio-private-clear');clear=fn},
  removeEventListener(){clear=null}
 };
 const {extract,open}=runInNewContext(block+'\n;({extract:localHighlights,open:highlights.onclick})',
  {document,actions:{},$:()=>draft,words:(_,fa)=>fa});
 const before=draft.value;
 open();
 assert.equal(draft.value,before);
 assert.equal(modal.children[1].textContent,'باران در باغ نشست.');
 clear();assert.equal(modal,null);assert.equal(clear,null);
 assert.equal(extract('one. one. two.').length,0);
 assert.equal(extract('a'.repeat(60001)).length,0);
 assert.equal(extract('Blue sky. Green sky over water. Clear water.')[0],'Green sky over water.');
 assert.equal(extract('one\ntwo\nthree\nfour\nfive\nsix\nseven').length,3);
}
