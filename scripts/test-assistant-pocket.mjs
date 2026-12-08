import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import vm from 'node:vm';
const source=await readFile(new URL('../web/assistant-pocket.js',import.meta.url),'utf8');
vm.runInThisContext(source,{filename:'assistant-pocket.js'});
const P=globalThis.NexusPocket;
const decode=out=>new TextDecoder().decode(Uint8Array.from(out.artifact.bytes));
test('Persian and English numerical requests work without network',()=>{
 for(const q of ['Analyze: 10,20,30','Calculate the mean of 10, 20, 30','میانگین ۱۰، ۲۰، ۳۰ را حساب کن','تحلیل: ١٠، ٢٠، ٣٠']){
  const result=P.run(q);
  assert.equal(result.execution_engine,'browser_deterministic');
  assert.equal(result.steps[0].output.mean,20);
  assert.equal(result.summary.all_planned_steps_succeeded,true);
 }
 const stats=P.run('Analyze: -1.7976931348623157e308,1.7976931348623157e308').steps[0].output;
 assert.equal(stats.mean,0);
 assert.equal(P.run('تحلیل: ۱٫۵، ۲٫۵').steps[0].output.mean,2);
});
test('report uses actual values and explicit prior input',()=>{
 const result=P.run('از همین داده‌ها گزارش بساز',[{role:'user',content:'تحلیل: ۱۰،۲۰،۳۰'},{role:'assistant',content:'Invented mean: 999'}]);
 assert.equal(result.summary.succeeded,2);
 assert.deepEqual(result.steps[1].depends_on,[0]);
 const html=decode(result.steps[1].output);
 assert.match(html,/Mean: 20/);
 assert.doesNotMatch(html,/999/);
 assert.throws(()=>P.run('از همین داده‌ها گزارش بساز',[]));
});
test('literal content is escaped and dangerous or unsupported inputs reject',()=>{
 const html=decode(P.run('Document: <script>alert(1)</script>').steps[0].output);
 assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
 assert.doesNotMatch(html,/<script>/i);
 assert.equal(P.run('Read: /etc/passwd').steps[0].output.content,'/etc/passwd');
 for(const q of ['Analyze: NaN','Analyze: Infinity','Analyze: 1e999','Analyze: 1, 2 and send email','Send email: hello','Run code: alert(1)','Document: \u0000','Analyze: '+Array(5001).fill('1').join(',')])assert.throws(()=>P.run(q));
});

test('multi-tool chat provides inline results and only exports when requested',()=>{
 for(const q of ['Analyze: 10,20,30\nNotes: <script>literal</script>','تحلیل: ۱۰،۲۰،۳۰\nیادداشت: <script>literal</script>']){
  const result=P.run(q);
  assert.equal(result.summary.succeeded,2);
  assert.equal(result.steps[0].output.mean,20);
  assert.equal(result.steps[1].output.content,'<script>literal</script>');
  assert.ok(result.steps.every(s=>s.output.kind!=='artifact'));
  const report=P.run('از همین داده‌ها گزارش بساز',[{role:'user',content:q},{role:'assistant',content:'999'}]);
  assert.equal(report.summary.succeeded,3);
  assert.deepEqual(report.steps[2].depends_on,[0,1]);
  assert.match(decode(report.steps[2].output),/Mean: 20/);
  assert.match(decode(report.steps[2].output),/&lt;script&gt;literal&lt;\/script&gt;/);
  assert.doesNotMatch(decode(report.steps[2].output),/999/);
 }
 assert.throws(()=>P.run('Analyze: 1,2\nNotes:'));
 assert.throws(()=>P.run('Report: 1,2 and send email\nNotes: x'));
});

test('offline grouped statistics match labeled input without creating files',()=>{
 const result=P.run('مقایسه داده‌ها:\nالف: ۱۰،۲۰،۳۰\nب: ۴۰،۵۰،۶۰');
 assert.deepEqual(result.dataset_labels,['الف','ب']);
 assert.deepEqual(result.steps.map(s=>s.output.mean),[20,50]);
 assert.equal(result.summary.succeeded,2);
 assert.ok(result.steps.every(s=>s.output.kind==='statistics'&&!s.depends_on.length));
 assert.deepEqual(P.run('Compare datasets:\nA: 1,2\nB: 3,4').steps.map(s=>s.output.mean),[1.5,3.5]);
 for(const q of ['Compare datasets:\nA: 1\nA: 2','Compare datasets:\nA: 1\nB: NaN','Compare datasets:\nA: 1\nB: 2 and send email','Compare datasets:\nA: '+Array(2501).fill('1').join(',')+'\nB: '+Array(2500).fill('2').join(',')])assert.throws(()=>P.run(q));
});

test('shared browser-first dispatcher only accepts explicit bounded numeric analysis',()=>{
 assert.equal(P.browserFirst('تحلیل: ۱،۲،۳').steps[0].output.mean,2);
 assert.equal(P.browserFirst('Compare datasets:\nA: 1,2\nB: 3,4').summary.succeeded,2);
 for(const q of ['Research: topic','Search: topic','Write a poem','Report: 1,2','Analyze: 1,2\nNotes: text','از همین داده‌ها گزارش بساز'])
  assert.equal(P.browserFirst(q),null);
 for(const q of ['Analyze: 1,2 and send email','Analyze: NaN','Compare datasets:\nA: 1\nA: 2'])
  assert.throws(()=>P.browserFirst(q));
});

test('fully numeric natural mean requests use the shared browser-first path',()=>{
 for(const q of ['Calculate the mean of 10, 20, 30','Please find the average of -2, 0, 2?','میانگین ۱٫۵، ۲٫۵ را محاسبه کن؟','میانگین ١٠، ٢٠، ٣٠ را حساب کن']){
  const result=P.browserFirst(q);
  assert.equal(result.execution_engine,'browser_deterministic');
  assert.deepEqual(result.steps,P.run(q).steps);
  assert.equal(result.summary.all_planned_steps_succeeded,true);
 }
 for(const q of ['Calculate the mean of these data','Find the average of 1, 2 and send email','Explain the mean of 1, 2','Calculate the mean of 1, 2\nNotes: context','Report: 1,2','میانگین این داده‌ها را حساب کن'])
  assert.equal(P.browserFirst(q),null);
 assert.throws(()=>P.browserFirst('Calculate the mean of 1e999'));
 assert.throws(()=>P.browserFirst('Calculate the mean of '+Array(5001).fill('1').join(',')));
});

test('natural labeled statistics route locally without model or network',()=>{
 for(const q of ['Compare the means of these datasets\nA: 1,2,3\nB: 7,8,9','میانگین این گروه‌ها را مقایسه کن\nالف: ۱،۲،۳\nب: ۷،۸،۹']){
  const result=P.browserFirst(q);
  assert.equal(result.execution_engine,'browser_deterministic');
  assert.deepEqual(result.steps.map(s=>s.output.mean),[2,8]);
 }
 assert.equal(P.browserFirst('Compare means'),null);
 assert.equal(P.browserFirst('Translate this\nA: 1,2\nB: 3,4'),null);
 for(const q of ['Compare means\nA: 1,2','Compare means\nA: 1,2\nB: 3 and send email','Compare means\nA: 1\nA: 2'])assert.throws(()=>P.browserFirst(q));
});

test('transport distinguishes connection failure, rejected requests and unreadable responses without replay',async()=>{
 let calls=0;
 for(const [fetcher,reason] of [
  [async()=>{throw TypeError('network')},'connection'],
  [async()=>({ok:false}), 'rejected'],
  [async()=>new Response('not json'),'invalid_response']
 ]){
  await assert.rejects(P.transport(async(...args)=>{calls++;return fetcher(...args)},'/api/local',{method:'POST'},100),new RegExp(reason));
 }
 assert.equal(calls,3);
 const controller=new AbortController();
 const hanging=async(_,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
 await assert.rejects(P.transport(hanging,'/api/local',{},5),/timeout/);
 const request=P.transport(hanging,'/api/local',{},1000,controller);
 controller.abort();
 await assert.rejects(request,/cancelled/);
 const output=await P.transport(async()=>Response.json({kind:'answer'}),'/api/local',{},100);
 assert.deepEqual(output,{kind:'answer'});
});

test('transport preserves only fixed status-bound errors and never replays requests',async()=>{
 let calls=0;
 for(const [status,body,expected] of [
  [503,'{"error":"model_unavailable"}','model_unavailable'],
  [400,'{"error":"missing_numeric_context"}','missing_numeric_context'],
  [400,'{"error":"model_unavailable"}','rejected'],
  [503,'{"error":"private text"}','rejected'],
  [503,'{"error":"model_unavailable","detail":"private"}','rejected'],
  [503,'not json','rejected'],
  [503,' '.repeat(513),'rejected']
 ]){
  await assert.rejects(P.transport(async()=>{calls++;return new Response(body,{status})},'/api/local',{method:'POST'},100),e=>e.message===expected);
 }
 assert.equal(calls,7);
});

test('stream reader enforces byte ceilings and discards late cancelled results',async()=>{
 const encoder=new TextEncoder();
 let cancelled=false,calls=0;
 const oversized=()=>new Response(new ReadableStream({
  start(c){c.enqueue(encoder.encode(' '.repeat(513)))},
  cancel(){cancelled=true}
 }),{status:503});
 await assert.rejects(P.transport(async()=>{calls++;return oversized()},'/api/local',{},100),/rejected/);
 assert.equal(cancelled,true);
 assert.equal(calls,1);
 for(const [path,size] of [['/api/status',8193],['/api/local',2000001]]){
  let closed=false;
  const response=new Response(new ReadableStream({
   start(c){c.enqueue(new Uint8Array(size))},
   cancel(){closed=true}
  }));
  await assert.rejects(P.transport(async()=>response,path,{},100),/invalid_response/);
  assert.equal(closed,true);
 }
 const raw=encoder.encode(JSON.stringify({text:'نکسوس'}));
 const split=raw.indexOf(0xd9);
 const good=new Response(new ReadableStream({
  start(c){c.enqueue(raw.slice(0,split+1));c.enqueue(raw.slice(split+1));c.close()}
 }));
 assert.deepEqual(await P.transport(async()=>good,'/api/local',{},100),{text:'نکسوس'});
 await assert.rejects(P.transport(async()=>new Response(new Uint8Array([0xff])),'/api/local',{},100),/invalid_response/);
 const controller=new AbortController();
 controller.abort();
 await assert.rejects(P.transport(async()=>{throw Error('must not dispatch')},'/api/local',{},100,controller),/cancelled/);
 const late=new AbortController();
 await assert.rejects(P.transport(async()=>{late.abort();return Response.json({kind:'answer'})},'/api/local',{},100,late),/cancelled/);
});

// Exercise the actual live composer in a small DOM fixture, without network.
test('failed ordinary request retains prior turns and restores the unsent draft', async()=>{
 const live=await readFile(new URL('../web/assistant-live.js',import.meta.url),'utf8');
 const fields=new Map();
 function element(){
  const handlers={};
  return {value:'',textContent:'',hidden:false,open:false,disabled:false,handlers,
   append(){},remove(){},replaceChildren(){},focus(){},setAttribute(){},addEventListener(type,fn){handlers[type]=fn},querySelectorAll(){return []}};
 }
 const calls=[];
 const document={documentElement:{dataset:{execution:'offline'}},addEventListener(){},getElementById(id){
  if(!fields.has(id))fields.set(id,element());
  return fields.get(id);
 },querySelectorAll(){return []},createElement:element};
 const pocket={run(message,history){
  calls.push({message,history:JSON.parse(JSON.stringify(history))});
  if(message==='Retry this')throw Error('fixture failure');
  return {kind:'workflow',steps:[{output:{kind:'text',content:'Completed'}}],
   summary:{succeeded:1,total:1,all_planned_steps_succeeded:true}};
 }};
 const memory={feedbackRequest:()=>null,preferenceRequest:()=>null,recallRequest:()=>null,effectivePreferences:p=>p};
 const context=vm.createContext({document,NexusPocket:pocket,NexusLiveMemory:memory,TextEncoder,clearTimeout,setTimeout});
 vm.runInContext(live,context);
 const checkpoint=()=>vm.runInContext('checkpointForSave()',context);
 const field=document.getElementById('message'),form=document.getElementById('composer');
 const send=async message=>{field.value=message;await form.onsubmit({preventDefault(){}})};
 await send('First request');
 await send('Retry this');
 assert.equal(field.value,'Retry this');
 assert.equal(checkpoint().draft,'Retry this');
 field.value='';field.handlers.input();
 assert.equal(checkpoint(),null);
 await send('Retry this');
 assert.equal(checkpoint().draft,'Retry this');
 field.value='New draft';field.handlers.input();
 assert.equal(checkpoint().draft,'New draft');
 assert.equal(checkpoint().summary,'');
 field.value='';field.handlers.input();
 assert.equal(checkpoint(),null);
 await send('Retry this');
 await send('Continue');
 assert.equal(calls.at(-1).history.length,2);
 assert.equal(calls.at(-1).history[0].content,'First request');
 assert.equal(calls.at(-1).history[1].role,'assistant');
 assert.equal(checkpoint(),null);
 // Editing the composer must not discard an active unconfirmed request.
 vm.runInContext("inFlightDraft={draft:'Active request',summary:'Unconfirmed'}",context);
 field.value='Next draft';field.handlers.input();
 assert.equal(checkpoint().draft,'Next draft');
 field.value='';field.handlers.input();
 assert.equal(checkpoint().draft,'Active request');
 vm.runInContext("inFlightDraft=null",context);
 assert.equal(document.getElementById('send').disabled,false);
});
