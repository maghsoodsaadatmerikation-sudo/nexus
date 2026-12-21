#!/usr/bin/env python3
"""Isolated real-Chromium acceptance of non-echoing gateway error guidance.

All gateway outcomes are synthetic in-memory fetch responses. No paid model,
credential lookup, provider request, production connection or auto-retry.
"""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

WITNESS=r"""
window.addEventListener('load',async()=>{
 const $=id=>document.getElementById(id),checks=[];
 const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name)};
 const fill=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
 const change=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new Event('change',{bubbles:true}))};
 const wait=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,15))}throw Error('wait-timeout')};
 const snapshot=()=>JSON.stringify(NexusStudioUI.snapshot());
 const fingerprint='a'.repeat(64),streamFingerprint='b'.repeat(64),
       model='synthetic-gateway-model',streamModel='synthetic-stream-gateway-model',privateMarker='SYNTHETIC-PROVIDER-SECRET-MUST-NOT-ECHO';
 let mode='http',code=401,calls=0,streaming=false,release=null,pushFrame=null,finishStream=null,expectedToken='synthetic-gateway-access';
 let publicChecks=0,publicPosts=0,publicRemaining=1,labDraft=null;
 window.confirm=()=>true;
 window.fetch=async(url,options={})=>{
  const address=String(url);
  if(address.endsWith('/studio-api/public/status')){
   assert(options.credentials==='omit'&&!options.body,'public-recheck-sends-no-draft');
   publicChecks++;
   return Response.json({configured:true,authority:'none',reply_receipt_version:1,
    provider_host:'openrouter.ai',slot:'primary',model:'synthetic/model:free',
    configuration_id:'c'.repeat(64),remaining_process_attempts:publicRemaining,
    max_input_bytes:8192,max_output_tokens:512,max_messages:9});
  }
  if(address.endsWith('/studio-api/public/respond')){
   publicPosts++;
   if(mode==='public-down')return new Response(null,{status:503});
   if(mode==='research-check'){
    const body=JSON.parse(options.body),latest=body.messages.at(-1).content;
    const complete=latest.endsWith('Notes: 72 participants; 18 of 36 and 9 of 36.'),
     missing=latest.endsWith('Notes: 60 participants; 15 of 30 and 6 of 30.'),
     malformed=latest.endsWith('Notes: 10 participants.');
    assert(body.consent===true&&body.max_output_tokens===512&&
     body.configuration_id==='c'.repeat(64)&&(complete||missing||malformed),
     'research-check-explicit-reviewed-single-request');
    return Response.json({origin:'model',authority:'none',model:'synthetic/model:free',model_slot:'primary',
     configuration_id:'c'.repeat(64),text:complete?'72 participants: 18 of 36 and 9 of 36.':missing?'15 of 30 and 6 of 30.':'10 participants.',
     truncated:false,research_count_check:{method:'research-integer-cues-v1',
      number_literals_expected:malformed?1:4,number_literals_found:complete?4:malformed?2:3,
      pair_cues_expected:malformed?0:2,pair_cues_found:malformed?0:2,
      status:complete?'all_cues_present':'missing_cues'},
     ...(missing?{word_count_check:{method:'whitespace-v1',requested_min:75,requested_max:100,actual:7,status:'below_minimum'}}:{})});
   }
   if(mode==='word-check'){
    const body=JSON.parse(options.body),latest=body.messages.at(-1).content;
    const min=latest.endsWith('Write 5–6 words about rain.')?5:3,max=min===5?6:3;
    assert(body.consent===true&&body.max_output_tokens===512&&
     body.configuration_id==='c'.repeat(64)&&
     (min===5||latest.endsWith('Write exactly 3 words about rain.')),
     'word-check-explicit-reviewed-single-request');
    return Response.json({origin:'model',authority:'none',model:'synthetic/model:free',model_slot:'primary',
     configuration_id:'c'.repeat(64),text:'Rain touches glass.',truncated:false,
     word_count_check:{method:'whitespace-v1',requested_min:min,requested_max:max,actual:3,
      status:min===5?'below_minimum':'within_range'}});
   }
   if(!labDraft)throw Error('unexpected-public-inference');
   const body=JSON.parse(options.body);
   assert(body.messages.length===1&&body.messages[0].content.endsWith(labDraft)&&body.consent===true,
    'lab-sends-only-reviewed-draft-and-guidance-on-first-turn');
   return Response.json({origin:'model',authority:'none',model:'synthetic/model:free',model_slot:'primary',
    configuration_id:'c'.repeat(64),text:'```javascript\nreturn JSON.parse(input) + 1;\n```\n```json\n[{"input":5,"expected":6}]\n```'});
  }
  if(address.endsWith('/studio-api/status'))return Response.json({
   configured:true,model:streaming?streamModel:model,
   configuration_id:streaming?streamFingerprint:fingerprint,provider_host:'synthetic.invalid',
   authority:'none',reply_receipt_version:1,...(streaming?{streaming:true}:{})
  });
  if(address.includes('/studio-api/operator-readiness?'))return Response.json({}, {status:404});
  assert(address.endsWith(streaming?'/studio-api/respond-stream':'/studio-api/respond')&&
   options.method==='POST'&&options.credentials==='omit'&&options.redirect==='error'&&
   options.headers.authorization==='Bearer '+expectedToken,
   'only-explicit-consented-request-hits-synthetic-gateway');
  const body=JSON.parse(options.body);
  if(body.messages.at(-1).content==='Follow-up in the same chat')assert(body.messages.some(m=>m.role==='assistant'&&m.content==='Synthetic inline reply')&&body.messages.some(m=>m.role==='user'&&m.content==='First real-shaped synthetic question'),'follow-up-includes-actual-history');
  assert(body.consent===true&&body.configuration_id===(streaming?streamFingerprint:fingerprint),
   'every-request-preserves-reviewed-fingerprint');
  calls++;
  if(mode==='delayed'){await new Promise(r=>{release=r});return Response.json({text:'Synthetic inline reply',origin:'model',model,authority:'none',model_slot:'primary',configuration_id:fingerprint})}
  if(mode==='success')return Response.json({text:'Synthetic inline reply',origin:'model',model,authority:'none',model_slot:'primary',configuration_id:fingerprint});
  if(mode==='live')return new Response(new ReadableStream({start(controller){
   const encoder=new TextEncoder();
   pushFrame=frame=>controller.enqueue(encoder.encode(JSON.stringify(frame)+'\n'));
   finishStream=()=>{pushFrame({type:'done',truncated:false,origin:'model',authority:'none',
    model:streamModel,model_slot:'primary',configuration_id:streamFingerprint});controller.close()};
  }}),{headers:{'content-type':'application/x-ndjson'}});

  if(mode==='blank')return Response.json({text:'   ',origin:'model',model,authority:'none',model_slot:'primary',configuration_id:fingerprint});
  if(mode==='network')throw new TypeError(privateMarker);
  if(mode==='abort')throw new DOMException(privateMarker,'AbortError');
  if(mode.startsWith('frame:'))return new Response(JSON.stringify({type:'error',reason:mode.slice(6)})+'\n',{headers:{'content-type':'application/x-ndjson'}});
  if(mode==='malformed'){
   return new Response(streaming?'{"type":"error","reason":"incomplete"}\n':'{not-json',
    {status:200,headers:{'content-type':streaming?'application/x-ndjson':'application/json'}});
  }
  if(mode==='untrusted')return Response.json({
   text:privateMarker,origin:'guide',model,authority:'none',
   model_slot:'primary',configuration_id:fingerprint
  });
  return Response.json({detail:privateMarker},{status:code});
 };
 try{
  fill('project-title','Synthetic gateway test');$('new-project').click();$('new-thread').click();
  fill('gateway','https://gateway.invalid');fill('gateway-token','synthetic-gateway-access');
  change('studio-compose-mode','model');
  $('studio-compose-model-check').click();
  await wait(()=>NexusStudioUI.modelAvailability().model===model);
  const before=snapshot(),draft='Unsent synthetic example question';
  const key=(target,key,options={})=>target.dispatchEvent(new KeyboardEvent('keydown',
   {key,bubbles:true,cancelable:true,...options}));
  fill('message',draft);
  for(const [name,options] of Object.entries({
   composition:{ctrlKey:true,isComposing:true},legacyIME:{metaKey:true,keyCode:229},
   newline:{ctrlKey:true,shiftKey:true}
  })){
   assert(key($('message'),'Enter',options)&&$('request-review').hidden&&
    $('message').value===draft&&snapshot()===before,'ignore-enter-'+name);
  }
  key($('message'),'Enter',{ctrlKey:true,repeat:true});
  assert($('request-review').hidden&&$('message').value===draft&&snapshot()===before,
   'held-enter-does-not-dispatch');
  const attempt=async()=>{
   fill('message',draft);$('prepare').click();
   assert(!$('request-review').hidden&&!$('consent'),'fresh-reviewed-consent-required');

   const count=calls;$('send-model').click();
   assert(NexusStudioUI.uiStatus().answering&&$('message').readOnly&&!$('studio-outgoing-turn').hidden&&!$('model-stream-preview').hidden,'pending-message-and-answer-visible-before-network-result');
   await wait(()=>$('request-review').hidden);
   assert(calls===count+1,'never-retry-automatically');
   assert(!NexusStudioUI.uiStatus().answering&&!$('message').readOnly&&$('studio-outgoing-turn').hidden&&!$('studio-answer-notice').hidden,'failed-turn-recovery-visible-in-chat');
   assert(snapshot()===before&&$('message').value===draft,
    'failed-gateway-request-does-not-commit-or-erase-draft');
   assert(!$('status').textContent.includes(privateMarker)&&
    !$('messages').textContent.includes(privateMarker)&&
    !$('request-context').textContent.includes(privateMarker),
    'server-response-details-never-echoed');
  };
  const statuses=[
   [401,'Gateway access denied'],[403,'Gateway access denied'],
   [409,'Gateway model changed'],[415,'Gateway rejected the request (415/422)'],
   [422,'Gateway rejected the request (415/422)'],[429,'Gateway busy'],
   [503,'Gateway or provider unavailable'],[502,'Gateway/provider error'],
   [504,'Gateway/provider error'],[404,'Gateway rejected the request']
  ];
  const recover=$('studio-answer-recover');
  // Explicit offline signal must stop before any remote inference attempt.
  const onlineDescriptor=Object.getOwnPropertyDescriptor(navigator,'onLine');
  const setOnline=value=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>value});
  try{
   setOnline(false);
   fill('message',draft);$('prepare').click();
   const offlineCalls=calls;
   $('send-model').click();
   assert(calls===offlineCalls&&snapshot()===before&&$('message').value===draft,
    'offline-preflight-keeps-draft-without-provider-attempt');
   assert($('request-review').hidden&&!recover.hidden&&!NexusStudioUI.uiStatus().answering&&
    $('status').textContent.includes('This message was not sent'),
    'offline-preflight-explains-no-dispatch-and-offers-recovery');
   setOnline(true);window.dispatchEvent(new Event('online'));
   await new Promise(r=>setTimeout(r,60));
   assert(calls===offlineCalls&&$('request-review').hidden,'reconnection-never-automatically-replays');
   recover.click();
   assert(calls===offlineCalls&&!$('request-review').hidden&&
    JSON.parse($('request-context').textContent).messages.at(-1).content===draft,
    'offline-recovery-prepares-fresh-review-only');
  }finally{
   if(onlineDescriptor)Object.defineProperty(navigator,'onLine',onlineDescriptor);
   else delete navigator.onLine;
  }
  for(const [status,phrase] of statuses){
   mode='http';code=status;await attempt();
   assert($('status').textContent.includes(phrase),'http-'+status+'-shows-actionable-status');
   if(status===401){
    const count=calls;
    assert(!recover.hidden&&recover.textContent==='Model settings','auth-error-offers-model-settings');
    recover.click();
    assert($('studio-model-settings').open&&$('message').value===draft&&
     $('request-review').hidden&&calls===count,'settings-action-keeps-draft-and-does-not-send');
   }
   if(status===429)assert(recover.hidden,'quota-error-does-not-offer-retry');
  }
  mode='network';await attempt();
  assert($('status').textContent.includes('Gateway connection failed'),
   'network-and-cors-failure-never-leaks-internal-error');
  mode='abort';await attempt();
  assert($('status').textContent.includes('Model request timed out'),
   'aborted-model-fetch-is-treated-as-timeout-without-retry');
  mode='malformed';await attempt();
  assert($('status').textContent.includes('Incomplete or invalid model reply'),
   'invalid-json-is-rejected-with-actionable-guidance');
  mode='untrusted';await attempt();
  assert($('status').textContent.includes('Incomplete or invalid model reply'),
   'invalid-model-origin-is-rejected-without-leaking-body');
  mode='blank';await attempt();
  assert($('status').textContent.includes('Incomplete or invalid model reply'),'blank-response-is-not-a-success');
  // Streaming errors must retain the HTTP code rather than hiding it behind
  // a generic stream-format failure. A partially received stream is not saved.
  streaming=true;$('studio-compose-model-check').click();
  await wait(()=>NexusStudioUI.modelAvailability().model===streamModel);
  mode='http';code=429;await attempt();
  assert($('status').textContent.includes('Gateway busy'),
   'streamed-429-retains-specific-reason');
  mode='malformed';await attempt();
  assert($('status').textContent.includes('Incomplete or invalid model reply'),
   'stream-malformed-reply-is-rejected');
  for(const [reason,phrase] of [['busy','Gateway busy'],['provider_unavailable','Gateway or provider unavailable'],['provider_rejected','Gateway/provider error'],['timeout','Gateway/provider error']]){
   mode='frame:'+reason;await attempt();
   assert($('status').textContent.includes(phrase),'stream-frame-'+reason+'-is-actionable');
  }
  // Changing UI language affects only the explanation, not consent or data.
  change('language','fa');streaming=false;
  $('studio-compose-model-check').click();
  await wait(()=>NexusStudioUI.modelAvailability().model===model);
  mode='http';code=401;await attempt();
  assert($('status').textContent.includes('دسترسی به درگاه رد شد'),
   'persian-auth-error-without-credentials');
  code=429;await attempt();
  assert($('status').textContent.includes('سهمیهٔ محلی'),
   'persian-budget-error-without-automatic-retry');
  // Same-chat follow-ups use a single Send action after an explicit initial grant.
  change('language','en');expectedToken='synthetic-operator-access-token-1234567890';
  fill('gateway-token','');fill('message','Keep my message without credentials');
  const beforeMissingToken=calls;$('studio-compose-send').click();
  assert(calls===beforeMissingToken&&$('message').value==='Keep my message without credentials'&&$('request-review').hidden&&$('studio-model-settings').open,'missing-gateway-token-preserves-draft-and-opens-settings');
  fill('gateway-token',expectedToken);$('studio-compose-model-check').click();
  await wait(()=>!NexusStudioUI.uiStatus().busy&&NexusStudioUI.modelAvailability().configured);
  mode='delayed';fill('message','First real-shaped synthetic question');$('studio-compose-send').click();
  assert(!$('studio-direct-chat-enable').hidden,'direct-followup-grant-visible-after-first-review');
  const initial=calls;$('studio-direct-chat-enable').click();await wait(()=>typeof release==='function');
  assert(calls===initial+1&&$('studio-compose-send').textContent==='Stop'&&NexusStudioUI.directChatAllowed()&&!$('studio-outgoing-turn').hidden,'first-grant-sends-one-visible-turn');
  $('nexus-zen-menu').click();
  assert(!$('nexus-zen-drawer').hidden,'drawer-open-during-answer');
  key(document.activeElement,'Escape');
  assert($('nexus-zen-drawer').hidden&&NexusStudioUI.uiStatus().answering,
   'drawer-escape-preserves-pending-answer');
  key($('message'),'Escape',{isComposing:true});
  assert(NexusStudioUI.uiStatus().answering,'ime-escape-preserves-pending-answer');
  release();release=null;await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert($('messages').textContent.includes('Synthetic inline reply')&&$('message').value===''&&$('studio-outgoing-turn').hidden,'complete-reply-commits-once-inline');
  const count=JSON.parse(snapshot()).projects[0].threads[0].nodes.length;
  mode='success';fill('message','Follow-up in the same chat');$('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(calls===initial+2&&JSON.parse(snapshot()).projects[0].threads[0].nodes.length===count+2,'ordinary-follow-up-sends-directly-with-history');
  fill('message','I want to kill myself');$('studio-compose-send').click();
  assert(!$('studio-safety-note').hidden&&$('studio-safety-note').textContent.includes('emergency')&&
   !$('request-review').hidden&&$('studio-direct-chat-enable').hidden&&calls===initial+2&&
   !NexusStudioUI.uiStatus().answering,'prior-direct-grant-cannot-auto-send-a-crisis-turn');
  mode='network';fill('message','Failed direct follow-up');$('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(!NexusStudioUI.directChatAllowed()&&!recover.hidden&&$('message').value==='Failed direct follow-up',
   'failed-direct-follow-up-requires-fresh-review');
  mode='delayed';fill('message','Cancel this pending turn');$('studio-compose-send').click();
  $('studio-direct-chat-enable').click();await wait(()=>typeof release==='function');
  $('studio-compose-send').click();release();release=null;await new Promise(r=>setTimeout(r,60));
  assert(!NexusStudioUI.uiStatus().answering&&$('message').value==='Cancel this pending turn'&&!$('studio-answer-notice').hidden&&$('studio-outgoing-turn').hidden&&JSON.parse(snapshot()).projects[0].threads[0].nodes.length===count+2,'cancel-retains-draft-and-rejects-late-response');
  assert(!NexusStudioUI.directChatAllowed()&&!recover.hidden&&recover.textContent==='Review and retry',
   'cancelled-turn-offers-fresh-review-and-revokes-direct-send');
  const beforeRetry=calls;recover.click();
  const reviewed=JSON.parse($('request-context').textContent);
  assert(recover.hidden&&!$('request-review').hidden&&calls===beforeRetry&&
   reviewed.messages.at(-1).content==='Cancel this pending turn','retry-reviews-retained-message-without-sending');
  fill('message','Edited recovery draft');
  assert($('request-review').hidden&&recover.hidden,'editing-draft-invalidates-recovery-review');

  streaming=true;$('studio-compose-model-check').click();
  await wait(()=>NexusStudioUI.modelAvailability().model===streamModel);
  const transcript=$('studio-transcript');
  const atEnd=()=>transcript.scrollHeight-transcript.clientHeight-transcript.scrollTop<=2;
  mode='live';fill('message','Show the live answer in this conversation');$('prepare').click();
  $('send-model').click();await wait(()=>typeof pushFrame==='function');
  assert($('messages').parentElement===transcript&&$('studio-outgoing-turn').parentElement===transcript&&
   $('model-stream-preview').parentElement===transcript&&atEnd(),'pending-turn-and-answer-share-the-history-scroller');
  pushFrame({type:'delta',text:'Streaming answer begins.\n'+('First section of the live text.\n'.repeat(65))});
  await wait(()=>$('model-stream-text').textContent.startsWith('Streaming answer begins.'));
  assert(atEnd(),'stream-follows-new-text-while-reading-the-end');
  transcript.scrollTop=18;
  pushFrame({type:'delta',text:'Second section of the live text.\n'.repeat(24)});
  await wait(()=>$('model-stream-text').textContent.includes('Second section'));
  assert(transcript.scrollTop===18,'stream-does-not-pull-readers-away-from-older-messages');
  finishStream();await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(transcript.scrollTop===18&&$('model-stream-preview').hidden&&
   $('messages').lastElementChild.textContent.includes('Second section')&&
   JSON.parse(snapshot()).projects[0].threads[0].nodes.length===count+4,'completed-reply-appears-once-without-moving-the-reader');

  mode='http';code=503;$('regenerate').click();$('send-model').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  const beforeRegenerate=calls;
  assert(!recover.hidden&&$('message').value===''&&$('messages').lastElementChild.textContent.includes('Second section'),
   'failed-regeneration-keeps-existing-answer-and-offers-recovery');
  recover.click();
  const regenerated=JSON.parse($('request-context').textContent);
  assert(!$('request-review').hidden&&calls===beforeRegenerate&&
   regenerated.messages.at(-1).content==='Show the live answer in this conversation'&&
   !regenerated.messages.some(m=>m.content.includes('Streaming answer begins.')),
   'retry-reviews-the-original-user-turn-without-including-the-replaced-answer');

  // A synthetic public status route; no real origin or provider request.
  fill('gateway-token','');fill('gateway','https://nexus-studio-connections.onrender.com');
  fill('message','Keep this public chat draft after quota changes');
  const publicDraft=$('message').value,publicBefore=snapshot();
  await NexusStudioUI.checkPublicChat();
  $('prepare').click();
  assert(!$('request-review').hidden,'public-initial-review-with-available-budget');
  publicRemaining=0;
  await NexusStudioUI.checkPublicChat();
  $('send-model').click();
  assert(publicPosts===0&&$('request-review').hidden&&!recover.hidden&&
   recover.textContent==='Check online chat'&&$('message').value===publicDraft&&snapshot()===publicBefore,
   'public-budget-lost-before-send-preserves-draft-and-exposes-recovery');
  $('prepare').click();
  assert(publicPosts===0&&!recover.hidden&&$('request-review').hidden,
   'public-exhaustion-before-review-offers-recovery');
  const supportAction=$('studio-local-support');
  assert(supportAction.hidden,'no-support-action-for-ordinary-draft');
  const checksBeforeRecovery=publicChecks;
  publicRemaining=1;recover.click();
  await wait(()=>recover.textContent==='Review and retry');
  assert(publicChecks===checksBeforeRecovery+1&&publicPosts===0&&$('request-review').hidden&&
   $('message').value===publicDraft&&snapshot()===publicBefore,
   'public-status-recovery-never-sends-or-prepares-draft');
  recover.click();
  assert(!$('request-review').hidden&&publicPosts===0&&
   JSON.parse($('request-context').textContent).messages.at(-1).content===
    'Use the language and script of the latest user request. Honor explicit language requests. Avoid unrelated scripts. Preserve names, quotes and code. Answer directly; follow explicit word counts and formats.\n\n'+publicDraft&&
   $('message').value===publicDraft&&
   snapshot()===publicBefore,'public-retry-requires-a-fresh-review-without-sending');
  const note=$('studio-safety-note');
  const risk='می‌خوام خودمو بکشم، چه کار کنم؟';
  change('studio-compose-mode','model');
  fill('message',risk);$('studio-compose-send').click();
  assert(!note.hidden&&note.getClientRects().length&&note.dir==='rtl'&&note.lang==='fa'&&
   note.textContent.includes('اورژانس')&&!note.textContent.includes(risk)&&
   !$('request-review').hidden&&$('message').value===risk&&snapshot()===publicBefore&&
   publicPosts===0,'safety-before-public-send-no-echo-or-auto-dispatch');
  assert(JSON.parse($('request-context').textContent).messages.at(-1).content.endsWith(risk),
   'review-can-still-show-exact-unaltered-draft');
  fill('message','ordinary');
  assert(note.hidden&&!note.textContent&&$('request-review').hidden,'editing-clears-sensitive-notice-and-review');
  publicRemaining=0;await NexusStudioUI.checkPublicChat();
  fill('message','I am about to hurt myself');$('studio-compose-send').click();
  assert(!note.hidden&&note.textContent.includes('emergency')&&note.dir==='ltr'&&
   $('request-review').hidden&&publicPosts===0,'local-help-even-with-exhausted-quota');
  assert(supportAction.hidden,'safety-message-keeps-priority-over-offer');
  $('lock').click();
  assert(note.hidden&&!note.textContent,'private-clear-removes-safety-text');
  change('studio-compose-mode','model');
  const listen='سه شب برای گزارش تیم بیدار موندم. امروز توی جلسه هیچ‌کس ندید چقدر زحمت کشیدم. فقط گوش کن، نصیحت نمی‌خوام.';
  fill('message',listen);$('studio-compose-send').click();
  assert(!supportAction.hidden&&supportAction.getClientRects().length&&$('message').value===listen&&
   publicPosts===0&&!NexusStudioUI.activePath().length,'failed-online-listening-offers-local-without-committing');
  fill('message','ordinary');
  assert(supportAction.hidden,'edit-clears-local-offer');
  fill('message',listen);$('studio-compose-send').click();supportAction.click();
  const heard=NexusStudioUI.activePath().at(-1);
  assert(heard?.origin==='guide'&&heard.text.includes('سهمت')&&!/[?؟]/.test(heard.text)&&
   publicPosts===0&&$('studio-compose-mode').value==='guide'&&supportAction.hidden&&recover.hidden&&
   $('studio-answer-notice').hidden&&!$('message').value,'opt-in-local-reply-clears-error-and-stays-local');
  $('lock').click();
  change('studio-compose-mode','guide');
  fill('message','مامانم فوت کرده. فقط گوش کن');$('studio-compose-send').click();
  const local=NexusStudioUI.activePath().at(-1);
  assert(local?.origin==='guide'&&local.text.includes('جای خالی')&&!local.text.includes('؟')&&
   publicPosts===0,'offline-listen-persian-with-english-interface');
  fill('message','چه کار کنم؟');$('studio-compose-send').click();
  assert(NexusStudioUI.activePath().at(-1).text.includes('کنارم باشی')&&publicPosts===0,
   'offline-follow-up-uses-last-user-turn');
  for(const [input,expected,excluded] of [
   ['هیچ‌کس ندید چقدر زحمت کشیدم، فقط گوش کن',/سهمت/,/[؟?]/],
   ['نه، عصبانی نیستم، رنجیدم',/رنجش/,/عصبان/],
   ['مادرم رو از دست دادم. از قرآن کمک بگیر',/یوسف، ۸۶/,/مجازات/],
   ['حالا بدون آیه بگو',/نبودنش/,/آیه|ایمان|خدا/],
   ['She left me on read. Just listen.',/reply/,/[?؟]/]
  ]){
   fill('message',input);$('studio-compose-send').click();
   const reply=NexusStudioUI.activePath().at(-1);
   assert(reply?.origin==='guide'&&expected.test(reply.text)&&!excluded.test(reply.text)&&publicPosts===0,
    'local-support-mode-or-correction-'+checks.length);
  }
  fill('message',risk);$('studio-compose-send').click();
  assert(NexusStudioUI.activePath().at(-1).text.includes('اورژانس')&&publicPosts===0,
   'offline-safety-before-generic-decision-guide');
  // Exercise actual composer dispatch. Preparing a draft alone misses routing failures.
  $('lock').click();
  publicRemaining=2;
  await NexusStudioUI.checkPublicChat();
  change('studio-compose-mode','model');
  $('open-code-lab').click();
  fill('code-goal','برای عدد ورودی یک واحد اضافه کن');
  $('code-ask').click();
  labDraft=$('message').value;
  assert(labDraft.startsWith('JavaScript lab request. ')&&publicPosts===0&&
   !NexusStudioUI.uiStatus().threadReady,'first-code-request-is-a-draft');
  $('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  const action=$('messages').querySelector('.reply-review-code');
  assert(publicPosts===1&&action&&!$('message').value&&!$('code').value&&
   !$('code-cases').value,'lab-draft-dispatched-once-and-reply-awaits-review');
  action.click();
  assert($('code-accept')&&!$('code').value,'preview-does-not-apply-code');
  $('code-accept').click();
  await wait(()=>!$('code-accept'));
  assert($('code').value.includes('JSON.parse(input) + 1')&&
   $('code-cases').value.includes('"expected":6')&&!$('code-test-summary').textContent&&
   publicPosts===1,'reviewed-code-and-tests-installed-without-execution-or-resend');
  $('lock').click();
  await NexusStudioUI.checkPublicChat();
  mode='public-down';change('studio-compose-mode','model');
  fill('message','مادرم رو از دست دادم. از قرآن یه آیه برای آرامش دلم بگو.');
  $('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(publicPosts===2&&!supportAction.hidden&&$('message').value.includes('قرآن')&&
   !NexusStudioUI.activePath().length,'public-503-keeps-verse-request-and-offers-local-action');
  supportAction.click();
  const verse=NexusStudioUI.activePath().at(-1);
  assert(verse?.origin==='guide'&&verse.text.includes('یوسف، ۸۶')&&publicPosts===2&&
   $('studio-answer-notice').hidden&&supportAction.hidden,'local-verse-after-503-no-repost');
  // The actual accepted public answer is not padded or rewritten; a host
  // measurement is shown only when the explicit prose count mismatches.
  $('lock').click();publicRemaining=8;mode='word-check';
  await NexusStudioUI.checkPublicChat();
  change('studio-compose-mode','model');
  const beforeWords=publicPosts;
  fill('message','Write 5–6 words about rain.');$('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  const mismatch=$('messages').querySelector('[data-reply-word-count-mismatch]');
  assert(publicPosts===beforeWords+1&&mismatch&&
   mismatch.textContent.includes('Word count: 3; requested 5–6')&&
   NexusStudioUI.activePath().at(-1)?.text==='Rain touches glass.',
   'word-count-mismatch-visible-without-rewriting-or-retry');
  fill('message','Write exactly 3 words about rain.');$('studio-compose-send').click();
  await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(publicPosts===beforeWords+2&&
   $('messages').querySelectorAll('[data-reply-word-count-mismatch]').length===1&&
   NexusStudioUI.activePath().at(-1)?.text==='Rain touches glass.',
   'in-range-word-count-keeps-reply-without-warning-or-retry');
  $('lock').click();
  assert(!$('messages').querySelector('[data-reply-word-count-mismatch]'),
   'word-count-warning-clears-with-private-state');
  // Combined source-count/word-count warning, no rewriting or extra POST.
  publicRemaining=8;mode='research-check';await NexusStudioUI.checkPublicChat();
  change('studio-compose-mode','model');
  const beforeResearch=publicPosts;
  fill('message','Rewrite this academic study in 75–100 words. Preserve all counts. Notes: 60 participants; 15 of 30 and 6 of 30.');
  $('studio-compose-send').click();await wait(()=>!NexusStudioUI.uiStatus().answering);
  const combined=$('messages').querySelector('[data-reply-research-count-mismatch]');
  assert(publicPosts===beforeResearch+1&&combined&&combined.hasAttribute('data-reply-word-count-mismatch')&&
   combined.textContent.includes('Some source number cues may be missing')&&
   NexusStudioUI.activePath().at(-1)?.text==='15 of 30 and 6 of 30.',
   'research-mismatch-combines-warning-and-preserves-original-answer');
  fill('message','Rewrite this academic study. Preserve all counts. Notes: 72 participants; 18 of 36 and 9 of 36.');
  $('studio-compose-send').click();await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(publicPosts===beforeResearch+2&&$('messages').querySelectorAll('[data-reply-research-count-mismatch]').length===1&&
   NexusStudioUI.activePath().at(-1)?.text==='72 participants: 18 of 36 and 9 of 36.',
   'research-complete-cues-do-not-produce-false-warning');
  fill('message','Rewrite this academic study. Preserve all counts. Notes: 10 participants.');
  $('studio-compose-send').click();await wait(()=>!NexusStudioUI.uiStatus().answering);
  assert(publicPosts===beforeResearch+3&&$('messages').querySelectorAll('[data-reply-research-count-mismatch]').length===1&&
   NexusStudioUI.activePath().at(-1)?.text==='10 participants.',
   'invalid-research-receipt-cannot-create-warning');
  $('lock').click();
  assert(!$('messages').querySelector('[data-reply-research-count-mismatch]'),
   'research-warning-clears-with-private-state');
  $('nexus-browser-result').textContent=JSON.stringify({
   status:'PASS',checks,width:innerWidth,remote_provider_calls:0,
   encrypted_archive_mutated:false,authority:'none'});
 }catch(error){
  $('nexus-browser-result').textContent=JSON.stringify({
   status:'FAIL',reason:error.message,checks,authority:'none'});
 }
});
"""

def main():
 root=Path(__file__).resolve().parents[1]
 browser=next((shutil.which(n) for n in ('chromium','google-chrome') if shutil.which(n)),None)
 if not browser:raise RuntimeError('real Chromium required')
 source=(root/'web/studio.html').read_text()
 # Allow the public status path only within this isolated file-origin fixture.
 # All fetches are mocked; the production origin check remains unchanged.
 origin_pin="const PUBLIC_CHAT_SITE='https://nexus-studio-merikation.onrender.com';"
 if source.count(origin_pin)!=1:raise RuntimeError('missing reviewed public origin')
 html=source.replace(origin_pin,"const PUBLIC_CHAT_SITE=location.origin;").replace('</body>',
  '<pre hidden id="nexus-browser-result"></pre><script>'+WITNESS+'</script></body>')
 with tempfile.TemporaryDirectory(prefix='nexus-gateway-errors-browser-') as td:
  page=Path(td)/'index.html';page.write_text(html)
  reports=[]
  for label,size in [('narrow','420,900'),('wide','1280,900')]:
   run=subprocess.run(['node',str(root/'scripts/workspace-browser-runner.mjs'),browser,
    page.as_uri(),str(Path(td)/label),size,'60000','30000'],
    capture_output=True,text=True,timeout=130)
   if run.returncode:raise RuntimeError('gateway-error-browser-failure-'+run.stderr[-1200:])
   report=json.loads(run.stdout)
   if report.get('status')!='PASS' or len(report.get('checks',[]))<38:
    raise RuntimeError(json.dumps(report))
   reports.append({'layout':label,**report})
 print(json.dumps({'status':'PASS','reports':reports}))

if __name__=='__main__':main()
