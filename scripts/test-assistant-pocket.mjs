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

// Exercise the actual live composer in a small DOM fixture, without network.
test('failed ordinary request retains prior turns and restores the unsent draft', async()=>{
 const live=await readFile(new URL('../web/assistant-live.js',import.meta.url),'utf8');
 const fields=new Map();
 function element(){
  return {value:'',textContent:'',hidden:false,open:false,disabled:false,
   append(){},remove(){},focus(){},setAttribute(){},querySelectorAll(){return []}};
 }
 const calls=[];
 const document={documentElement:{},getElementById(id){
  if(!fields.has(id))fields.set(id,element());
  return fields.get(id);
 },querySelectorAll(){return []},createElement:element};
 const pocket={run(message,history){
  calls.push({message,history:JSON.parse(JSON.stringify(history))});
  if(message==='Retry this')throw Error('fixture failure');
  return {kind:'workflow',steps:[{output:{kind:'text',content:'Completed'}}],
   summary:{succeeded:1,total:1,all_planned_steps_succeeded:true}};
 }};
 vm.runInNewContext(live,{document,NexusPocket:pocket,TextEncoder});
 const field=document.getElementById('message'),form=document.getElementById('composer');
 const send=async message=>{field.value=message;await form.onsubmit({preventDefault(){}})};
 await send('First request');
 await send('Retry this');
 assert.equal(field.value,'Retry this');
 await send('Continue');
 assert.equal(calls[2].history.length,2);
 assert.equal(calls[2].history[0].content,'First request');
 assert.equal(calls[2].history[1].role,'assistant');
 assert.equal(document.getElementById('send').disabled,false);
});
