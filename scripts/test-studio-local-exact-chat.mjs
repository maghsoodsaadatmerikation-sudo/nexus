import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';await import('../web/studio-core.js');
const S=globalThis.NexusStudio,composer=fs.readFileSync(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8'),app=fs.readFileSync(new URL('../web/studio-app.js',import.meta.url),'utf8');
const code=composer.slice(composer.indexOf('function exactCalc('),composer.indexOf('function needsModelSetup()'))+app.slice(app.indexOf('function commitLocalCalculation('),app.indexOf('function appendVisionResult('));
let count=0;
function test(name,options={},expected=true){
 let thread=options.thread??S.thread('test'),started=0,local=0,answer;
 const p=S.project('project');p.instructions=options.instructions??'';p.threads=[thread];
 let ready=options.threadReady??true;
 const input=options.input??'۲۵٪ از ۸۰';
 const ui={publicChatState:()=>({selected:options.selected??true,ready:options.ready??false,checking:options.checking??false}),
 uiStatus:()=>({threadReady:ready,...options.state}),isSafetyPrompt:()=>!!options.safety,
 selection:()=>({projectId:p.id,threadId:thread.id,head:thread.head,branchBase:options.branchBase}),
 snapshot:()=>({projects:[p]}),startConversation:()=>{started++;ready=true;return true},commitLocalCalculation:(input,result)=>{ctx.input=input;ctx.result=result;return vm.runInContext('commitLocalCalculation(input,result)',sandbox)}};
 const ctx={window:{NexusStudioUI:ui},S,select:{value:options.mode??'model'},reviewPublic:!!options.review,
  busy:false,pending:null,forms:()=>false,hasChatMaterials:()=>false,chat:()=>thread,branchBase:undefined,
  chatOptions:['study-mode'],NexusSupport:{plan:()=>null},p:()=>p,
  candidate:()=>S.append(thread,'user',input.trim(),'human'),
  installThread:t=>{local++;thread=t;answer=S.path(t).at(-1).text;return true},status:()=>{},
  $:id=>id==='answer-language'?{value:options.language??'auto'}:id==='message'?{value:input}:{checked:options.checked===id},input};
 const sandbox=vm.createContext(ctx);
 vm.runInContext(code,sandbox);
 const handled=vm.runInContext('dispatchExact(input)',sandbox);
 assert.equal(handled,expected);
 assert.equal(local,expected?1:0);
 if(expected){assert.match(answer,options.pattern??/20$|1\/3$/);assert.equal(S.path(thread).at(-1).origin,'guide');assert.equal(S.path(thread).at(-1).model_receipt,undefined)}
 if(expected){ctx.input='different draft';ctx.result='fake';assert.equal(vm.runInContext('commitLocalCalculation(input,result)',sandbox),false);assert.equal(local,1)}
 count++;console.log('PASS '+name);
}
test('offline gateway unavailable');test('gateway checking',{checking:true});test('online ready',{ready:true});test('first conversation',{threadReady:false});test('English fraction',{input:'1/3'});
test('normal question',{input:'Tell me something'},false);test('review enabled',{review:true},false);test('other provider',{selected:false},false);test('study',{checked:'study-mode'},false);test('unsaved draft',{state:{unsavedForms:true}},false);test('attachments',{state:{hasChatAttachments:true}},false);test('existing history',{thread:S.append(S.thread('t'),'user','Hi','human')},false);test('project instructions',{instructions:'Please answer in German'},false);test('non supported language',{language:'de'},false);test('safety',{safety:true},false);test('branch edit',{branchBase:null},false);test('media pending',{state:{unsavedLocalMedia:true}},false);test('user-selected guide',{mode:'guide'});
test('symbolic entailment offline',{input:'logic: A; A -> B |= B',pattern:/Entailed\.$/});
test('Persian counterexample offline',{input:'منطق: A ⊨ B',pattern:/مثال نقض: A=1, B=0$/});
test('inconsistent premises',{input:'logic: A; !A |= B',pattern:/Inconsistent premises\.$/});
test('logic during startup',{input:'logic: |= A | !A',checking:true,threadReady:false,pattern:/Entailed\.$/});
test('malformed symbolic request',{input:'logic: A |= B; C'},false);
test('logic with review',{input:'logic: A |= A',review:true},false);
test('logic with history',{input:'logic: A |= A',thread:S.append(S.thread('t'),'user','Hi','human')},false);
test('logic with attachments',{input:'logic: A |= A',state:{hasChatAttachments:true}},false);
test('exact algebra fraction offline',{input:'algebra: 3x=1',pattern:/x = 1\/3$/});
test('Persian algebra offline',{input:'جبر: ۲×x+۳=۷',pattern:/جبر دقیق روی دستگاه: x = 2$/});
test('identity',{input:'algebra: x=x',pattern:/Every real x/});
test('contradiction',{input:'algebra: x=x+1',pattern:/No real solution/});
test('nonlinear unsupported',{input:'algebra: x*x=4'},false);
test('algebra with review',{input:'algebra: x=1',review:true},false);
test('algebra with history',{input:'algebra: x=1',thread:S.append(S.thread('t'),'user','Hi','human')},false);
test('algebra with attachments',{input:'algebra: x=1',state:{hasChatAttachments:true}},false);
console.log('Total '+count);

// Exercise the actual guide handler without a model, gateway or fetch.
const guideCode=app.slice(app.indexOf('function localGuideLanguage('),app.indexOf("$('guide').onclick="));
let active=S.thread('notes'),draft='',safety=false;
const button={},ctx={
 S,language:'en',answerLanguage:'auto',chatAttachments:[],window:{NexusStudioUI:{isSafetyPrompt:()=>safety}},
 $:id=>id==='guide'?button:{checked:false},NexusSupport:{plan:()=>safety?{safety:true}:null,reply:()=>'support'},
 supportFarsi:()=>false,NexusLocales:{guide:()=>'generic'},
 candidate:()=>S.append(active,'user',draft,'human'),
 installThread:t=>{active=t;return true},status:x=>assert.fail(x),showSafetyNote:()=>assert.fail('unexpected failure')
};
vm.runInNewContext(code+guideCode+app.slice(app.indexOf("$('guide').onclick="),app.indexOf("$('prepare').onclick="))+
 '\nwindow.NexusStudioCompose={solveLocal}',ctx);
function ask(input,pattern){
 draft=input;button.onclick();
 const reply=S.path(active).at(-1);
 assert.equal(reply.origin,'guide');assert.equal(reply.model_receipt,undefined);
 assert.match(reply.text,pattern);console.log('PASS guide '+input.slice(0,36));
}
ask('Ask: Paris?',/Start with Text/);
ask('Text: Rome is in Italy. Paris is in France.',/Ask:/);
ask('Ask: Where is Paris?',/\[2\] Paris is in France\.$/);
ask('Ask: Tokyo?',/No clear match/);
const prior=active;
ask('متن: مریم در تهران است. سینا در یزد است.',/پرسش/);
ask('پرسش: سينا کجا است؟',/\[2\] سینا در یزد است\.$/);
ask('Ask: Paris?',/No clear match/);
ask('جبر: ۲x=۷',/x = 7\/2$/);
ask('1/3',/1\/3$/);
ask('logic: A; A -> B |= B',/Entailed\.$/);
ask('What else?',/^generic$/);
active=prior;
ask('Ask: Rome?',/\[1\] Rome is in Italy/);
ask('Text: '+('a '.repeat(4000)),/Ask:/);
ask('Ask: a',/No clear/);
safety=true;ask('Ask: Rome?',/^support$/);
