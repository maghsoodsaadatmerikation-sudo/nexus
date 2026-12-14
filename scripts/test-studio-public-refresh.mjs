import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../web/studio-app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('let publicRefreshTimer='),source.indexOf('// A first-run status'));
for(const scenario of ['cooldown','quota','busy','pending','offline','hidden','ready','repeat','manual']){
 const calls=[],timers=new Map();
 let visible,sequence=0;
 const env={location:{origin:'site'},PUBLIC_CHAT_SITE:'site',PUBLIC_CHAT_GATEWAY:'gateway',
  publicChatChecking:false,publicChatInfo:null,publicChatObservation:'unknown',
  busy:false,pending:null,usePublicChat:()=>true,controls(){},refreshPublicChatFirstRun(){},
  navigator:{onLine:true},document:{hidden:false,addEventListener:(name,fn)=>{visible=fn}},
  AbortSignal,Date:{now:()=>1000},setTimeout:(fn,delay)=>{timers.set(++sequence,{fn,delay});return sequence},
  clearTimeout:id=>timers.delete(id),fetch:async(url,options)=>{calls.push({url,options})},
  boundedJson:async()=>({configured:true,authority:'none',reply_receipt_version:1,
   model:'test/model:free',provider_host:'openrouter.ai',slot:'primary',configuration_id:'a'.repeat(64),
   remaining_process_attempts:scenario==='quota'&&calls.length===1?0:4,retry_after_seconds:120,
   provider_cooldown_seconds:scenario==='repeat'||(calls.length===1&&!['quota','ready'].includes(scenario))?5:0,
   max_input_bytes:8192,max_messages:9,max_output_tokens:512})};
 await runInNewContext(code+';checkPublicChat()',env);
 if(scenario==='manual')await env.checkPublicChat();
 if(['ready','manual'].includes(scenario)){assert.equal(timers.size,0);continue}
 const [id,{fn,delay}]=[...timers][0];timers.delete(id);
 assert.equal(delay,scenario==='quota'?120250:5250);
 env.busy=scenario==='busy';env.pending=scenario==='pending';env.navigator.onLine=scenario!=='offline';
 env.document.hidden=scenario==='hidden';fn();
 if(env.document.hidden){assert.equal(calls.length,1);env.document.hidden=false;visible()}
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,['offline','busy','pending'].includes(scenario)?1:2);
 for(const {url,options} of calls){
  assert.equal(url,'gateway/studio-api/public/status');assert.equal(options.body,undefined);
  assert.equal(options.credentials,'omit');assert.equal(options.method??'GET','GET');
 }
 assert.equal(timers.size,0);
}
console.log('Public refresh: 9 scenarios passed');
