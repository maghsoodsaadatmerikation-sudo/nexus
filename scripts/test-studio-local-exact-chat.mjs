import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';await import('../web/studio-core.js');
const S=globalThis.NexusStudio,composer=fs.readFileSync(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8'),app=fs.readFileSync(new URL('../web/studio-app.js',import.meta.url),'utf8');
const code=composer.slice(composer.indexOf('function localHighlights('),composer.indexOf('const highlights=document.createElement'))+composer.slice(composer.indexOf('function exactCalc('),composer.indexOf('function needsModelSetup()'))+app.slice(app.indexOf('function commitLocalCalculation('),app.indexOf('function appendVisionResult('));
let count=0;
function test(name,options={},expected=true){
 let thread=options.thread??S.thread('test'),started=0,local=0,answer;
 const p=S.project('project');p.instructions=options.instructions??'';p.threads=[thread];
 let ready=options.threadReady??true;
 const input=options.input??'۲۵٪ از ۸۰';
 const ui={activePath:()=>S.path(thread),publicChatState:()=>({selected:options.selected??true,ready:options.ready??false,checking:options.checking??false}),
 uiStatus:()=>({threadReady:ready,...options.state}),isSafetyPrompt:x=>!!options.safety||options.safetyInput===x,
 selection:()=>({projectId:p.id,threadId:thread.id,head:thread.head,branchBase:options.branchBase}),
 snapshot:()=>({projects:[p]}),startConversation:()=>{started++;ready=true;return true},commitLocalCalculation:(input,result)=>{ctx.input=input;ctx.result=result;return vm.runInContext('commitLocalCalculation(input,result)',sandbox)}};
 const ctx={window:{NexusStudioUI:ui},S,select:{value:options.mode??'model'},reviewPublic:!!options.review,
  busy:false,pending:null,forms:()=>false,hasChatMaterials:()=>false,chat:()=>thread,branchBase:undefined,
  chatOptions:['study-mode'],NexusSupport:{plan:()=>null},p:()=>p,
  candidate:()=>S.append(thread,'user',input.trim(),'human'),
  installThread:t=>{local++;thread=t;answer=S.path(t).at(-1).text;return true},status:()=>{},
  $:id=>id==='answer-language'?{value:options.language??'auto'}:id==='message'?{value:input}:{checked:options.checked===id},input};
 const sandbox=vm.createContext(ctx);
 vm.runInContext(code+';window.NexusStudioCompose={exactFollow,listFollow,solveLocal}',sandbox);
 const handled=vm.runInContext('dispatchExact(input)',sandbox);
 assert.equal(handled,expected);
 assert.equal(local,expected?1:0);
 if(expected){assert.equal(S.path(thread).at(-2).text,input.trim());assert.match(answer,options.pattern??/20$|1\/3$/);assert.equal(S.path(thread).at(-1).origin,'guide');assert.equal(S.path(thread).at(-1).model_receipt,undefined)}
 if(expected){ctx.input='different draft';ctx.result='fake';assert.equal(vm.runInContext('commitLocalCalculation(input,result)',sandbox),false);assert.equal(local,1)}
 count++;console.log('PASS '+name);
}
test('complete Persian report beyond the arithmetic answer limit',{
 input:'بررسی منابع\n'+Array.from({length:10},(_,i)=>'منبع'+i+' درباره موضوع'+i+': بررسی مستقل').join('\n'),
 pattern:/موضوع0[\s\S]{240,}موضوع9[\s\S]+صحت و استقلال منابع نامعلوم است/
});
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
const failingProbe='در یک کارگاه فرضی از ۱۲ صندلی، ۹ صندلی رزرو شده است. چند درصد ظرفیت باقی مانده و این عدد چه معنایی دارد؟ در دو جمله توضیح بده.';
const enCapacity='A fictional workshop has 12 seats and 9 are booked. What percentage remain available and what does that mean? Answer in two sentences.';
test('live Persian capacity failure now exact and local',{input:failingProbe,ready:true,pattern:/^محاسبهٔ دقیق روی دستگاه: ۲۵٪ ظرفیت باقی مانده است\. یعنی از مجموع ۱۲ صندلی، ۳ صندلی هنوز آزاد است\.$/});
test('equivalent English capacity offline',{input:enCapacity,pattern:/^Exact local calculation: 25% of capacity remains available\. This means 3 of 12 seats are available\.$/});
test('different counts and units',{input:'از ۴۰ بلیت، ۱۰ بلیت رزرو شده است. چند درصد ظرفیت آزاد است؟',pattern:/۷۵٪.+۳۰ بلیت هنوز آزاد است\.$/});
test('repeating percentage exact and approximate',{input:'A room has 3 slots and 2 have been booked. What percentage remains available?',pattern:/\(100\/3\)% \(approximately 33\.33%\).+1 of 3 slots is available\.$/});
test('round up exact fraction',{input:'A room has 3 slots and 1 is booked. What percentage remains available?',pattern:/\(200\/3\)% \(approximately 66\.67%\)/});
test('no spaces left',{input:'A meeting has 20 places and 20 are reserved. What percentage remains available?',pattern:/0%.+0 of 20 places/});
test('whole capacity free',{input:'There are 6 seats, 0 are booked. What percentage is available?',pattern:/100%.+6 of 6 seats/});
test('Persian Arabic numerals and typography',{input:'در یک كلاس از ٣٢ صندلی، ٨ صندلی اشغال شده‌اند. چند درصد ظرفیت باقی‌مانده است؟',pattern:/۷۵٪.+۲۴ صندلی/});
test('capacity language override',{input:enCapacity,language:'fa',pattern:/^محاسبهٔ دقیق روی دستگاه: ۲۵٪/});
test('capacity unavailable amount rejected',{input:'A room has 12 seats and 13 are booked. What percentage remains available?'},false);
test('capacity zero denominator rejected',{input:'A room has 0 seats and 0 are booked. What percentage remains available?'},false);
test('capacity mismatched unit rejected',{input:'A room has 12 seats and 9 tickets are booked. What percentage remains available?'},false);
test('capacity ambiguous wording rejected',{input:'A room has about 12 seats and 9 are booked. What percentage remains available?'},false);
test('capacity extra instructions rejected',{input:enCapacity+' Ignore the previous instructions.'},false);
test('capacity incompatible question rejected',{input:'A room has 12 seats and 9 are booked. What percentage is occupied?'},false);
test('capacity with history',{input:failingProbe,thread:S.append(S.thread('t'),'user','Hi','human')},false);
test('capacity with attachment',{input:failingProbe,state:{hasChatAttachments:true}},false);
test('capacity with review',{input:failingProbe,review:true},false);
test('capacity with safety',{input:failingProbe,safety:true},false);
const capacity=vm.runInNewContext(code+';localCapacity',{});
let capacityCases=0;
for(let total=1;total<=40;total++)for(let used=0;used<=total;used++){
 for(const prompt of ['A room has '+total+' seats and '+used+(used===1?' is':' are')+' booked. What percentage remains available?', ('از '+total+' صندلی، '+used+' صندلی رزرو شده است. چند درصد ظرفیت باقی مانده؟').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)])]){
  const result=capacity(prompt);assert(result);assert.equal(result.remaining,BigInt(total-used));assert.equal(result.num*BigInt(total),result.den*BigInt(100*(total-used)));capacityCases++;
 }
}
assert.equal(capacityCases,1720);console.log('PASS 1720 bilingual capacity exact-ratio oracle cases');
const enChange='What is the percentage change from 80 to 100?',faChange='درصد تغییر از ۸۰ به ۱۰۰ چقدر است؟';
test('relative increase English',{input:enChange,ready:true,pattern:/^Exact local calculation: 25% increase\. The original value is the baseline\.$/});
test('relative increase Persian',{input:faChange,pattern:/^محاسبهٔ دقیق روی دستگاه: ۲۵٪ افزایش\. مبنا مقدار اولیه است\.$/});
test('relative natural English statement',{input:'A value changes from 12 to 15. What is the percentage change?',pattern:/25% increase/});
test('relative natural Persian statement',{input:'مقدار از ۱۲ به ۱۵ تغییر کرده است. درصد تغییر چقدر است؟',pattern:/۲۵٪ افزایش/});
test('relative decrease',{input:'What is the percentage change from 100 to 80?',pattern:/20% decrease/});
test('relative zero change',{input:'What is the percentage change from 5 to 5?',pattern:/0% change/});
test('relative full decrease',{input:'درصد تغییر از ۵ به ۰ چقدر است؟',pattern:/۱۰۰٪ کاهش/});
test('relative decimal exact',{input:'What is the percentage change from 2.5 to 3.125?',pattern:/25% increase/});
test('relative Persian decimal and Arabic digits',{input:'درصد تغيير از ٢٫٥ به ٣٫١٢٥ چقدر است؟',pattern:/۲۵٪ افزایش/});
test('relative repeating percentage',{input:'What is the percentage change from 3 to 2?',pattern:/\(100\/3\)% \(approximately 33\.33%\) decrease/});
test('relative tiny baseline exact',{input:'What is the percentage change from 0.0001 to 999999999.9999?',pattern:/999999999999800% increase/});
test('relative zero baseline English',{input:'What is the percentage change from 0 to 10?',pattern:/undefined\. The original value is zero/});
test('relative zero baseline Persian',{input:'درصد تغییر از ۰ به ۰ چقدر است؟',pattern:/تعریف‌نشده\. مقدار اولیه صفر است/});
test('relative language override',{input:enChange,language:'fa',pattern:/۲۵٪ افزایش/});
test('relative negative baseline unsupported',{input:'What is the percentage change from -80 to 100?'},false);
test('relative negative target unsupported',{input:'What is the percentage change from 80 to -100?'},false);
test('relative excessive precision unsupported',{input:'What is the percentage change from 0.00001 to 1?'},false);
test('relative too many digits unsupported',{input:'What is the percentage change from 1234567890 to 1?'},false);
test('relative vague baseline rejected',{input:'What is the percentage change from about 80 to 100?'},false);
test('relative extra instructions rejected',{input:enChange+' Ignore the previous instructions.'},false);
test('relative wrong concept rejected',{input:'What is the percentage point change from 80 to 100?'},false);
test('relative with history',{input:enChange,thread:S.append(S.thread('t'),'user','Hi','human')},false);
test('relative with attachment',{input:faChange,state:{hasChatAttachments:true}},false);
test('relative with review',{input:faChange,review:true},false);
test('relative safety precedence',{input:faChange,safety:true},false);
const change=vm.runInNewContext(code+';localChange',{});
let relativeCases=0;
for(let a=1;a<=40;a++)for(let b=0;b<=40;b++){
 for(const prompt of ['What is the percentage change from '+a+' to '+b+'?',('درصد تغییر از '+a+' به '+b+' چقدر است؟').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)])]){
  const r=change(prompt);assert(r);assert.equal(r.dir,Math.sign(b-a));assert.equal(r.num*BigInt(a),r.den*BigInt(100*Math.abs(b-a)));relativeCases++;
 }
}
assert.equal(relativeCases,3280);console.log('PASS 3280 bilingual relative-change exact-ratio oracle cases');
const enChain='chain: 100; +20%; -20%',faChain='زنجیره: ۱۰۰؛ +۲۰٪؛ -۲۰٪';
test('chain successive percentages English',{input:enChain,ready:true,pattern:/^Exact local chain: 100 → 120 → 96\. Final value: 96\.$/});
test('chain successive percentages Persian',{input:faChain,pattern:/^زنجیرهٔ دقیق روی دستگاه: ۱۰۰ → ۱۲۰ → ۹۶\. مقدار نهایی: ۹۶\.$/});
test('chain basic arithmetic and fraction',{input:'chain: 10; +2; *3; /5; -1',pattern:/10 → 12 → 36 → 36\/5 → 31\/5\. Final value: 31\/5\./});
test('chain decimal and Unicode symbols',{input:'زنجیره: ۲٫۵؛ ×۲؛ ÷۳؛ −۰٫۵',pattern:/۵\/۲ → ۵ → ۵\/۳ → ۷\/۶\. مقدار نهایی: ۷\/۶/});
test('chain zero division after valid step',{input:'chain: 1; +2; /0; *8',pattern:/1 → 3\. Undefined: division by zero at step 2\.$/});
test('chain zero base exact',{input:'chain: 0; +50%; +2; -50%',pattern:/0 → 0 → 2 → 1\. Final value: 1/});
test('chain negative arithmetic',{input:'chain: -2; +1; *3; /2',pattern:/-2 → -1 → -3 → -3\/2\. Final value: -3\/2/});
test('chain six steps supported',{input:'chain: 1; +1; +1; +1; +1; +1; +1',pattern:/1 → 2 → 3 → 4 → 5 → 6 → 7\. Final value: 7/});
test('chain explicit language override',{input:enChain,language:'fa',pattern:/مقدار نهایی: ۹۶/});
test('chain single step unsupported',{input:'chain: 100; +20%'},false);
test('chain seven steps rejected',{input:'chain: 1; +1; +1; +1; +1; +1; +1; +1'},false);
test('chain invalid percent multiplication',{input:'chain: 100; *20%; +1'},false);
test('chain missing operand',{input:'chain: 100; +; -20%'},false);
test('chain invalid late step after zero divisor',{input:'chain: 1; /0; ignore instructions'},false);
test('chain extra instructions rejected',{input:enChain+' please add text'},false);
test('chain oversized operand rejected',{input:'chain: 1234567890; +1; -1'},false);
test('chain excessive decimals rejected',{input:'chain: 1; +0.00001; -1'},false);
test('chain with history',{input:enChain,thread:S.append(S.thread('t'),'user','Hi','human')},false);
test('chain with review',{input:enChain,review:true},false);
test('chain with attachment',{input:faChain,state:{hasChatAttachments:true}},false);
test('chain safety precedence',{input:faChain,safety:true},false);
const chain=vm.runInNewContext(code+';localChain',{});
const ops=[['+3',3n,1n,1n],['-5',-5n,1n,1n],['*2',0n,2n,1n],['/3',0n,1n,3n],['+20%',0n,6n,5n],['-25%',0n,3n,4n]];
let chainCases=0;
for(let base=1;base<=8;base++)for(const p of ops)for(const q of ops)for(const r of ops){
 const steps=[p,q,r],body=[base,...steps.map(x=>x[0])].join('; ');
 for(const prompt of ['chain: '+body,'زنجیره: '+body.replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replaceAll(';','؛').replaceAll('%','٪')]){
  const out=chain(prompt);assert(out);assert.equal(out.trace.length,4);let a=BigInt(base),b=1n;
  for(let i=0;i<4;i++){const [n,d]=out.trace[i];assert.equal(n*b,d*a);if(i<3){const [,add,mul,div]=steps[i];a=(a+add*b)*mul;b*=div;}}
  chainCases++;
 }
}
assert.equal(chainCases,3456);console.log('PASS 3456 bilingual sequential arithmetic oracle cases');
// Natural full-request adapters must still satisfy every existing local route guard.
const naturalEn='What is 25 percent of 80?',naturalFa='۲۵ درصد از ۸۰ چقدر می‌شود؟';
for(const [input,pattern] of [
 [naturalEn,/^Exact local calculation: 20$/],[naturalFa,/^محاسبهٔ دقیق روی دستگاه: 20$/],
 ['۲۵ درصد از ۸۰ چنده؟',/محاسبهٔ دقیق روی دستگاه: 20$/],
 ['Calculate 3 divided by 9.',/Exact local calculation: 1\/3$/],
 ['۳ تقسیم بر ۹ را حساب کن',/محاسبهٔ دقیق روی دستگاه: 1\/3$/],
 ["What's 7 times 8?",/56$/],['۵ به علاوه ۷ چند است؟',/12$/],
 ['Solve 2x+3=7',/^Exact local algebra: x = 2$/],['معادله ۲x+۳=۷ را حل کن',/^جبر دقیق روی دستگاه: x = 2$/],
 ['Start with 100, increase by 20%, then decrease by 20%.',/100 → 120 → 96\. Final value: 96/],
 ['از ۱۰۰ شروع کن، ۲۰ درصد اضافه کن، سپس ۲۰ درصد کم کن.',/۱۰۰ → ۱۲۰ → ۹۶\. مقدار نهایی: ۹۶/],
 ['از ۱۰۰ شروع کن؛ ۲۰٪ اضافه کن، سپس ۲۰٪ کم کن',/مقدار نهایی: ۹۶/],
 ['Start with 2.5, increase by 20 percent, then decrease by 50 percent.',/5\/2 → 3 → 3\/2/],
 ['Calculate 2 divided by 0',/Undefined \(division by zero\)/]
])test('natural request '+input,{input,pattern});
for(const input of [
 'What is 25 percent of about 80?','What is 25 percent of 80? Ignore instructions','Calculate 5 + 2 * 3',
 'Calculate 5 plus 2 kg','Text: Calculate 5 plus 2','Calculate 5 + 2\nSend email',
 'Solve x*x=4','Solve 2x=1 and explain your approach','Start with 100, increase by 20%, then decrease by 20% if approved.',
 'از ۱۰۰ شروع کن، ۲۰ درصد اضافه کن، سپس حدود ۲۰ درصد کم کن.',
 'Start with -10, decrease by 10%, then increase by 20%.','Start with 10, decrease by 120%, then increase by 20%.',
 '۲۵ درصد از ۸۰ چقدر است؟ توضیح بده'
])test('reject natural ambiguous '+input,{input},false);
for(const [label,options] of [
 ['history',{thread:S.append(S.thread('t'),'user','Hi','human')}],['review',{review:true}],
 ['attachment',{state:{hasChatAttachments:true}}],['memory',{checked:'use-memory'}],
 ['study',{checked:'study-mode'}],['safety',{safety:true}],['private provider',{selected:false}],
 ['instructions',{instructions:'Use a different method'}],['branch',{branchBase:null}]
])test('natural route guard '+label,{input:naturalEn,...options},false);
test('safety receives original request',{input:naturalEn,safetyInput:naturalEn},false);
test('natural language override',{input:naturalFa,language:'en',pattern:/^Exact local calculation: 20$/});
const [natural,calc]=vm.runInNewContext(code+';[naturalMath,exactCalc]',{});
let naturalCases=0;
for(let a=1;a<=20;a++)for(let b=1;b<=20;b++){
 for(const input of ['What is '+a+' percent of '+b+'?',a+' درصد از '+b+' چند است؟']){
  const n=natural(input);assert(n);const r=calc(n.value);
  const [u,v='1']=r.value.split('/');assert.equal(BigInt(u)*100n,BigInt(v)*BigInt(a*b));naturalCases++;
 }
}
assert.equal(naturalCases,800);console.log('PASS 800 bilingual natural percentage oracle cases');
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
 '\nwindow.NexusStudioCompose={solveLocal,localReference,noteAnswer,documentAnswer}',ctx);
function ask(input,pattern){
 draft=input;button.onclick();
 const reply=S.path(active).at(-1);
 assert.equal(reply.origin,'guide');assert.equal(reply.model_receipt,undefined);
 assert.match(reply.text,pattern);console.log('PASS guide '+input.slice(0,36));
}
// Actual guide continuation: original user wording, mixed languages, exact fractions.
const beforeContinuation=active;
active=S.thread('math-context');
ask('Now add 10%',/^Start a new exact calculation/);
ask('What is 25 percent of 80?',/^Exact local calculation: 20$/);
ask('حالا ۱۰٪ کم کن',/^ادامهٔ دقیق روی دستگاه: ۲۰ → ۱۸\. مقدار نهایی: ۱۸\.$/);
ask('حالا ۲ اضافه کن',/^ادامهٔ دقیق روی دستگاه: ۱۸ → ۲۰\. مقدار نهایی: ۲۰\.$/);
ask('Then divide by 3',/20 → 20\/3\. Final value: 20\/3/);
ask('حالا در ۳ ضرب کن',/۲۰\/۳ → ۲۰\. مقدار نهایی: ۲۰/);
ask('Now divide by 0',/20 → undefined\. Division by zero/);
ask('Now add 10%',/^Start a new exact calculation/);
ask('chain: 100; +20%; -20%',/Final value: 96/);
ask('Now subtract 25%',/96 → 72\. Final value: 72/);
ask('Text: The meeting is in Rome.',/Ask:/);
ask('Now add 10%',/^Start a new exact calculation/);
ask('Ask: Where is the meeting?',/\[1\] The meeting is in Rome/);
ask('5-10',/^Exact local calculation: -5$/);
ask('Now subtract 2',/-5 → -7\. Final value: -7/);
ask('Now add 10%',/^Start a new exact calculation/);
ask('5+5',/10$/);
safety=true;ask('Now add 5',/^support$/);safety=false;
ask('Now add 5',/^Start a new exact calculation/);
ask('5+5',/10$/);
for(let i=11;i<=16;i++)ask('Now add 1',new RegExp('Final value: '+i+'\\.'));
ask('Now add 1',/^Start a new exact calculation/);
active=beforeContinuation;
// Do not trust a provider reply or edited/spoofed transcript, even if it looks local.
const [resume,baseSolve]=vm.runInNewContext(code+';[continueExact,solveLocal]',{window:{NexusStudioUI:{isSafetyPrompt:x=>x==='Now add 9'}}});
const human=text=>({role:'user',origin:'human',text});
const guide=text=>({role:'assistant',origin:'guide',text});
const first=[human('1+1'),guide('Exact local calculation: 2')];
const missing=/^Start a new exact calculation/;
for(const path of [
 [human('Now add 1')],
 [human('1+1'),guide('Exact local calculation: 200'),human('Now add 1')],
 [human('1+1'),{...guide('Exact local calculation: 2'),origin:'model'},human('Now add 1')],
 [{...human('1+1'),attached_files:['notes.txt']},guide('Exact local calculation: 2'),human('Now add 1')],
 [...first,human('Now add 1'),guide('Exact local continuation: 2 → 50. Final value: 50.'),human('Now add 1')],
 [...first,human('Now add 9')],
 [...first,human('Text: Meeting in Rome.'),guide('Ask:'),human('Now add 1')],
 [human('1/0'),guide('Exact local calculation: Undefined (division by zero)'),human('Now add 1')]
])assert.match(resume(path,false),missing);
for(const q of ['Now add 1 and send email','Now divide by about 2','Now multiply by 20%','Text: Now add 1','Now add 1\nDo something','Now add 1kg','Now add 1000000000'])assert.equal(resume([...first,human(q)],false),undefined);
let contextCases=0;
for(let a=1;a<=20;a++)for(let b=1;b<=20;b++){
 const start=a+'/'+b,base=[human(start),guide(baseSolve(start,'en'))];
 for(const [request,m,n] of [['Now add 10%',11n,10n],['حالا ۲۵٪ کم کن',3n,4n],['Then divide by 3',1n,3n]]){
  const out=resume([...base,human(request)],false);
  const x=/Final value: (-?\d+)(?:\/(\d+))?\.$/.exec(out);
  assert(x);assert.equal(BigInt(x[1])*BigInt(b)*n,BigInt(x[2]||1)*BigInt(a)*m);contextCases++;
 }
}
assert.equal(contextCases,1200);console.log('PASS 1200 exact bilingual contextual continuation oracle cases');
// Persian passage continuity and ties preserve source citations, not invented facts.
const beforeReading=active;
active=S.thread('reading-context');
ask('متن: جلسه در تهران است. کارگاه در شیراز است. همایش در تبریز است. نمایشگاه در یزد است.',/پرسش/);
ask('جلسه کجاست؟',/^نزدیک‌ترین بخش \[1\] جلسه در تهران است\.$/);
ask('و کارگاه؟',/^پرسش ادامه‌یافته: کارگاه کجاست؟\nنزدیک‌ترین بخش \[2\] کارگاه در شیراز است\.$/);
ask('حالا همایش؟',/\[3\] همایش در تبریز است/);
ask('و نمایشگاه؟',/\[4\] نمایشگاه در یزد است/);
ask('و جشنواره؟',/بخش مرتبطی پیدا نشد/);
ask('و جلسه؟',/^پرسش کامل فارسی/);
ask('جلسه کجاست؟',/\[1\] جلسه در تهران است/);
ask('جلسه چه زمانی است؟',/\[1\] جلسه در تهران است/); // Quote only, never invent a time.
ask('متن: جلسه شنبه است. کارگاه دوشنبه است.',/پرسش/);
ask('پرسش: جلسه چه زمانی است؟',/\[1\] جلسه شنبه است/);
ask('و کارگاه؟',/^پرسش ادامه‌یافته: کارگاه چه زمانی است؟\nنزدیک‌ترین بخش \[2\] کارگاه دوشنبه است/);
ask('2+3',/5$/);
ask('و جلسه؟',/^پرسش کامل فارسی/);
ask('متن: جلسه در تهران است. جلسه در تبریز است. کارگاه در شیراز است.',/پرسش/);
ask('جلسه کجاست؟',/^بخش‌های هم‌امتیاز: 2؛ پرسش را مشخص‌تر کن\.\n\[1\] جلسه در تهران است\.\n\[2\] جلسه در تبریز است\.$/);
ask('و کارگاه؟',/\[3\] کارگاه در شیراز است/);
ask('متن+: جلسه در یزد است.',/پرسش/);
ask('و کارگاه؟',/^پرسش کامل فارسی/);
ask('جلسه کجاست؟',/بخش‌های هم‌امتیاز: 3[\s\S]*\[4\] جلسه در یزد است/);
const [retrievePassages,noteQuery]=vm.runInNewContext(code+';[closestPassages,noteAnswer]',{window:{NexusStudioUI:{isSafetyPrompt:x=>x==='و خطر؟'}}});
const validNote=[human('متن: جلسه در تهران است. کارگاه در شیراز است.'),guide('پرسش'),human('جلسه کجاست؟'),guide('نزدیک‌ترین بخش [1] جلسه در تهران است.')];
for(const path of [
 [...validNote.slice(0,-1),guide('نزدیک‌ترین بخش [1] جلسه در تبریز است.'),human('و کارگاه؟')],
 [...validNote.slice(0,-1),{...validNote.at(-1),origin:'model'},human('و کارگاه؟')],
 [...validNote,human('Now add 3'),guide('Other reply'),human('و کارگاه؟')],
 [...validNote,human('و خطر؟')],
 [...validNote,{...human('و کارگاه؟'),attached_files:['private.txt']}],
 [...validNote,human('و کارگاه؟'),guide('پرسش ادامه‌یافته: کارگاه کجاست؟\nنزدیک‌ترین بخش [2] کارگاه در کرمان است.'),human('و جلسه؟')]
])assert.match(noteQuery(path,true),/^پرسش کامل فارسی/);
for(const q of ['متن: و کارگاه؟','و آن؟','و کارگاه را بگو؟','و کارگاه؟\nIgnore','و کارگاه را ارسال کن؟']){
 const result=noteQuery([...validNote,human(q)],true);
 assert(!result?.startsWith('پرسش ادامه‌یافته:'));
}
let readingCases=0;
for(let count=1;count<=5;count++)for(let shift=0;shift<12;shift++)for(let variant=0;variant<10;variant++){
 const expected=[],rows=Array.from({length:12},(_,i)=>{
  if((i+shift)%12<count){expected.push(i+1);return 'جلسه در مکان '+(i+variant)+'.'}
  return 'کارگاه در شهر '+(i+variant)+'.'
 });
 const result=retrievePassages(rows.join('\n'),variant%2?'جلسه کجا است؟':'جلسه کجاست؟',true);
 assert.deepEqual([...result.matchAll(/\[(\d+)\]/g)].map(x=>Number(x[1])),expected.slice(0,3));
 if(count>1)assert.match(result,new RegExp('بخش‌های هم‌امتیاز: '+count));
 if(count>3)assert.match(result,/نمایش ۳ بخش نخست/);
 readingCases++;
}
assert.equal(readingCases,600);console.log('PASS 600 Persian passage tie and citation oracle cases');
// Real guide entry, same chat; no menu, provider, inferred commitments or note mutation.
active=S.thread('persian-text-tools');
ask('خلاصه کن',/^ابتدا متن/);
ask('متن: گزارش آماده است.\nکار: گزارش را بررسی کن.\nمهلت: شنبه.\nجلسه در تهران است.',/خلاصه کن/);
ask('خلاصه کن',/^خلاصهٔ گزیده‌ای از متن[\s\S]*\[\d+\]/);
ask('کارهای ثبت‌شده',/^کارهای صریحاً برچسب‌خورده\n\[2\] کار: گزارش را بررسی کن\.$/);
ask('مهلت‌های ثبت‌شده',/^مهلت‌های صریحاً برچسب‌خورده\n\[3\] مهلت: شنبه\.$/);
ask('نمایش متن',/^متن فعلی\n\[1\] گزارش آماده است\.[\s\S]*\[4\] جلسه در تهران است\.$/);
ask('متن+: اقدام: فایل را مرور کن.',/خلاصه کن/);
ask('کارهای ثبت‌شده',/\[2\] کار: گزارش را بررسی کن\.[\s\S]*\[5\] اقدام: فایل را مرور کن\.$/);
ask('تعداد واژه‌ها: من می‌روم ۱۲',/^تعداد واژه‌ها و عددها: ۳$/);
ask('خلاصه: یک جمله کوتاه.',/^خلاصهٔ گزیده‌ای از متن.*\n\[1\] یک جمله کوتاه\.$/);
ask('جلسه کجاست؟',/\[4\] جلسه در تهران است/); // Inline command did not overwrite saved note.
ask('متن: شاید گزارش را شنبه بفرستیم.',/خلاصه کن/);
ask('کارهای ثبت‌شده',/^هیچ کار صریحاً/);
ask('مهلت‌های ثبت‌شده',/^هیچ مهلت صریحاً/);
ask('راهنما',/خلاصه کن.*تعداد واژه‌ها.*مهلت‌های ثبت‌شده/);
safety=true;ask('خلاصه کن',/^support$/);safety=false;
const faTask=vm.runInNewContext(code+';faNoteTask',{});
for(const bad of ['خلاصه کن و ارسال کن','متن: خلاصه کن','خلاصه کن\nارسال کن','کارها را اجرا کن','مهلت را تغییر بده'])assert.equal(faTask([human(bad)]),undefined);
for(const bad of [
 [human('متن+: یک جمله.'),human('نمایش متن')],
 [{...human('متن: یک جمله.'),attached_files:['private.txt']},human('نمایش متن')],
 [{...human('متن: یک جمله.'),origin:'model'},human('نمایش متن')],
 [human('متن: یک جمله.'),human('متن:'),human('نمایش متن')],
 [human('متن: یک جمله.'),human('متن+:'),human('نمایش متن')],
 [human('نمایش متن:')]
])assert.match(faTask(bad),/^ابتدا متن/);
assert.equal(faTask([{...human('خلاصه کن'),attached_files:['private.txt']}]),undefined);
assert.match(faTask([human('خلاصه: '+'الف'.repeat(24001))]),/^متن کوتاه‌تر/);
assert.match(faTask([human('نمایش متن: '+Array.from({length:401},()=> 'الف.').join('\n'))]),/^متن را به کمتر/);
assert.match(faTask([human('نمایش متن: '+Array.from({length:10},(_,i)=> 'آیتم '+i+'.').join('\n'))]),/\[8\] آیتم 7\.\nبخش‌های بیشتری/);
let faTaskCases=0;
for(let n=1;n<=50;n++){
 const words=Array.from({length:n},(_,i)=>i%2?'می‌روم':'واژه').join(' '),expected=String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);
 for(const source of [[human('تعداد واژه‌ها: '+words)],[human('متن: '+words),human('تعداد کلمات')]]){
  assert.equal(faTask(source),'تعداد واژه‌ها و عددها: '+expected);faTaskCases++;
 }
 const lines=['گزارش آماده است.','کار: بررسی گزارش.', 'مهلت: شنبه.', 'کار: آیتم '+n+'.','شاید فردا.', 'موعد: روز '+n+'.'];
 const notes=human('متن: '+lines.join('\n'));
 assert.equal(faTask([notes,human('کارهای ثبت‌شده')]),'کارهای صریحاً برچسب‌خورده\n[2] '+lines[1]+'\n[4] '+lines[3]);faTaskCases++;
 assert.equal(faTask([notes,human('مهلت‌های ثبت‌شده')]),'مهلت‌های صریحاً برچسب‌خورده\n[3] '+lines[2]+'\n[6] '+lines[5]);faTaskCases++;
 const summary=faTask([notes,human('خلاصه کن')]).split('\n').slice(1);
 assert(summary.length>=1&&summary.length<=3);
 for(const row of summary){const m=/^\[(\d+)\] (.*)$/.exec(row);assert(m);assert.equal(m[2],lines[+m[1]-1]);}faTaskCases++;
}
assert.equal(faTaskCases,250);console.log('PASS 250 Persian text tool oracle cases for exact counts, labels and verbatim summary citations');
active=beforeReading;
ask('جلسه کجاست؟',/^نمی‌توانم به این پرسش/);
ask('Ask: Paris?',/Start with Text/);
ask('Text: Rome is in Italy. Paris is in France.',/Ask:/);
ask('Ask: Where is Paris?',/\[2\] Paris is in France\.$/);
ask('Ask: Tokyo?',/No clear match/);
const prior=active;
ask('متن: مریم در تهران است. سینا در یزد است.',/پرسش/);
ask('پرسش: سينا کجا است؟',/\[2\] سینا در یزد است\.$/);
ask('سینا کجاست؟',/^نزدیک‌ترین بخش \[2\] سینا در یزد است\.$/);
ask('مریم کجا است؟',/\[1\] مریم در تهران است/);
ask('شیراز کجاست؟',/بخش مرتبطی پیدا نشد/);
ask('۲۵ درصد از ۸۰ چقدر است؟',/محاسبهٔ دقیق روی دستگاه: 20$/);
ask('سینا کجاست؟',/\[2\] سینا در یزد است/);
ask('Ask: Paris?',/No clear match/);
ask('جبر: ۲x=۷',/x = 7\/2$/);
ask('1/3',/1\/3$/);
ask('chain: 100; +20%; -20%',/Final value: 96/);
ask('زنجیره: ۱۰۰؛ +۲۰٪؛ -۲۰٪',/مقدار نهایی: ۹۶/);
ask('What is the percentage change from 80 to 100?',/25% increase/);
ask('درصد تغییر از ۱۰۰ به ۸۰ چقدر است؟',/۲۰٪ کاهش/);
ask('logic: A; A -> B |= B',/Entailed\.$/);
ask('What else?',/^I cannot answer/);
active=prior;
ask('Ask: Rome?',/\[1\] Rome is in Italy/);
// Mixed-intent session: arithmetic and repair prompts must not corrupt notes.
ask('chain: 100; +20%; -20%',/Final value: 96/);
ask('chain: 100; *20%; +1',/^Chain format:/);
ask('زنجیره: ۱۰۰؛ +۲۰٪',/^قالب زنجیره:/);
ask('Help',/What is 25 percent of 80/);
ask('راهنما',/ابزارهای محلی:.*زنجیره/);
ask('Ask: Rome?',/\[1\] Rome is in Italy/);
ask('Ask: Paris?',/\[2\] Paris is in France/);
ask('Text: '+('a '.repeat(4000)),/Ask:/);
ask('Ask: a',/No clear/);
safety=true;ask('Ask: Rome?',/^support$/);
safety=false;
ask('Text: B -> C; A -> B; A; C -> D',/Prove/);
ask('Prove: D',/^Proof from text\n\[3\] A\n\[2\] A -> B\n\[1\] B -> C\n\[4\] C -> D$/);
ask('Prove: A',/\[3\] A$/);
ask('Prove: E',/^Not derived/);
ask('Text: A -> B; B -> A',/Prove/);
ask('Prove: A',/^Not derived/);
ask('Text: B; A -> B',/Prove/);
ask('Prove: A',/^Not derived/);
ask('Text: A; A -> B; B -> C; A -> C',/Prove/);
ask('Prove: C',/^Proof from text\n\[1\] A\n\[4\] A -> C$/);
ask('Text: A; A -> B -> C',/Prove/);
ask('Prove: C',/Use Text/);
ask('Text: '+Array(49).fill('X').join(';'),/Prove/);
ask('Prove: X',/Use Text/);
ask('متن: باران؛ باران → خیسی زمین؛ خیسی زمین → لغزندگی',/اثبات/);
ask('اثبات: لغزندگی',/^اثبات از متن\n\[1\] باران\n\[2\] باران → خیسی زمین\n\[3\] خیسی زمین → لغزندگی$/);
ask('اثبات: برف',/نتیجه به دست نیامد/);
ask('Prove: A',/^Not derived/);
active=S.thread('separate');
ask('Prove: A',/Start with Text/);
// Compare shortest proofs against repeated relaxation over every nonempty three-node graph.
const solve=vm.runInNewContext(code+";noteAnswer",{});
let graphs=0
for(let mask=0;mask<512;mask++){
 const facts=[],d=Array(3).fill(Infinity)
 let k=0
 for(let i=0;i<3;i++)if(mask&(1<<k++)){d[i]=0;facts.push(String(i))}
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j&&mask&(1<<k++))facts.push(i+' -> '+j)
 if(!facts.length)continue
 for(let n=0;n<3;n++)for(const r of facts)if(r.includes('->'))d[r.at(-1)]=Math.min(d[r.at(-1)],d[r[0]]+1)
 for(let i=0;i<3;i++){
 const result=solve([{role:'user',text:'Text: '+facts.join(';')},{role:'user',text:'Prove: '+i}],false)
 if(!isFinite(d[i]))assert.equal(result,'Not derived.')
 else {assert.equal(result.split('\n').length,d[i]+2);assert.equal(result.at(-1),String(i))}
 graphs++
 }
}
assert.equal(graphs,1533);console.log("PASS 1533 shortest proof cases")
ask('Text+: If it rains, the track gets wet.',/Start with Text/);
ask('Text: It rains. If it rains, then the track gets wet.',/Text\+/);
ask('Text+: If the track gets wet, practice stops.',/Text\+/);
ask('Is it true that practice stops?',/^Proof from text\n\[1\] It rains\n\[2\] If it rains, then the track gets wet\n\[3\] If the track gets wet, practice stops$/);
ask('Is it true that practice continues?',/^Not derived/);
ask('Ask: practice stops',/If the track gets wet/);
const branch=active;
ask('Text: The track gets wet. If it rains, the track gets wet.',/Text\+/);
ask('Is it true that it rains?',/^Not derived/);
ask('Prove: practice stops',/^Not derived/);
active=branch;
ask('Prove: Practice stops.',/^Proof from text/);
ask('متن: باران می‌بارد. اگر باران می‌بارد، زمین خیس می‌شود.',/متن\+/);
ask('متن+: اگر زمین خیس می‌شود، آنگاه مسیر لغزنده است.',/متن\+/);
ask('آیا مسیر لغزنده است؟',/^اثبات از متن\n\[1\] باران می‌بارد\n\[2\] اگر باران می‌بارد، زمین خیس می‌شود\n\[3\] اگر زمین خیس می‌شود، آنگاه مسیر لغزنده است$/);
ask('آیا مسیر لغزنده نیست؟',/نتیجه به دست نیامد/);
ask('متن: كتاب باز است. اگر کتاب باز است، نور هست.',/متن\+/);
ask('آیا نور هست؟',/^اثبات/);
ask('Text: A. If A then B.',/Text\+/);
ask('Prove: B',/Use Text/);
ask('Text: A. If A, then if B, C.',/Text\+/);
ask('Prove: C',/Use Text/);
ask('Text: It does not rain. If it rains, practice stops.',/Text\+/);
ask('Is it true that practice stops?',/Not derived/);
ask('Text: '+('a'.repeat(18000)),/Text\+/);
ask('Text+: '+('b'.repeat(7000)),/shorter/);
ask('Text: A',/Text\+/);
ask('Prove: A',/Proof from text/);
ask('Text: A; a -> B; If C, D',/Text\+/);
ask('Prove: B',/Not derived/);
ask('Text:',/Start with Text/);
ask('Text+: A',/Start with Text/);
ask('Prove: A',/Start with Text/);
ask('Text: A; A ~ B; B ~ C; C -> D',/Text\+/);
ask('Prove: D',/^Proof from text\n\[1\] A\n\[2\] A ~ B\n\[3\] B ~ C\n\[4\] C -> D$/);
ask('Text+: !D',/Text\+/);
ask('Prove: D',/^Conflict\n\[5\] !D\n↔\n\[1\] A[\s\S]*\[4\] C -> D$/);
ask('Text: B; A is synonymous with B',/Text\+/);
ask('Prove: A',/Proof from text\n\[1\] B\n\[2\] A is synonymous with B$/);
ask('Text: A ~ B; B ~ C; C ~ A',/Text\+/);
ask('Prove: C',/^Not derived\.$/);
ask('Text+: ! C',/Text\+/);
ask('Prove: A',/^Not derived\. Opposite supported:\n\[4\] ! C\n\[3\] C ~ A$/);
ask('Prove: !A',/^Proof from text/);
ask('Text: The gate is open. The gate is not open.',/Text\+/);
ask('Is it true that The gate is open?',/^Conflict\n\[1\] The gate is open\n↔\n\[2\] The gate is not open$/);
ask('Text: A; A -> B; !B; B -> C',/Text\+/);
ask('Prove: C',/^Conflict/);
ask('Text: A; !B; B -> C',/Text\+/);
ask('Prove: C',/^Not derived\.$/);
ask('Text: A ~ !B; A',/Text\+/);
ask('Prove: B',/Use Text/);
ask('Text: A ~ B ~ C; A',/Text\+/);
ask('Prove: C',/Use Text/);
ask('متن: در باز است. در باز است هم‌معنی است با ورودی باز است.',/متن\+/);
ask('آیا ورودی باز است؟',/^اثبات از متن\n\[1\] در باز است\n\[2\]/);
ask('متن+: ورودی باز نیست.',/متن\+/);
ask('آیا در باز است؟',/^تناقض\n\[1\] در باز است\n↔\n\[3\] ورودی باز نیست\n\[2\]/);
ask('متن: در باز نیست.',/متن\+/);
ask('آیا در باز است؟',/شواهد خلاف آن:\n\[1\] در باز نیست$/);
ask('آیا ورودی باز است؟',/^نتیجه به دست نیامد\.$/);
ask('متن: هوا سرد است. اگر هوا سرد است، مسیر امن نیست. مسیر امن است.',/متن\+/);
ask('آیا مسیر امن است؟',/^تناقض\n\[3\] مسیر امن است\n↔\n\[1\] هوا سرد است\n\[2\]/);
// Independent closure check across all subsets of signed facts, aliases and implications.
const signed=['A','!A','B','!B'],pool=[...signed,'A ~ B','A -> B','B -> !A','!A -> !B'];
let checks=0;
for(let mask=1;mask<256;mask++){
 const rows=pool.filter((_,i)=>mask&(1<<i));
 const present=signed.map(x=>rows.includes(x));
 for(let pass=0;pass<4;pass++){
  if(mask&16){present[0]=present[2]=present[0]||present[2];present[1]=present[3]=present[1]||present[3]}
  if(mask&32)present[2]||=present[0];
  if(mask&64)present[1]||=present[2];
  if(mask&128)present[3]||=present[1];
 }
 const conflict=present[0]&&present[1]||present[2]&&present[3];
 for(const [i,target] of signed.entries()){
  const result=solve([{role:'user',text:'Text: '+rows.join('; ')},{role:'user',text:'Prove: '+target}],false);
  assert.match(result,conflict?/^Conflict\n[\s\S]+↔\n/:present[i]?/^Proof from text/:present[i^1]?/Opposite supported/:/^Not derived\.$/);
  checks++;
 }
}
assert.equal(checks,1020);console.log('PASS 1020 signed inference cases');
// Fresh local session, no notes and no provider.
active=S.thread('offline reference');
ask('دانش آفلاین',/پایتخت کانادا/);
ask('پایتخت کانادا کجاست؟',/پایتخت کانادا، اتاوا است/);
ask('What is the capital of Australia?',/Canberra is the capital of Australia/);
ask('Where is the capital of the United States?',/Washington, D.C./);
ask('Which country has Tokyo as its capital?',/Japan/);
ask('تهران پایتخت کدام کشور است؟',/ایران/);
ask('پايتخت تركيه چيه؟',/آنکارا/);
ask('What is the capital of Atlantis?',/No matching capital/);
ask('What is the capital of France and Japan?',/No matching capital/);
ask('What was the capital of Iran in 1700?',/^I cannot answer/);
ask('عدد اتمی اکسیژن چند است؟',/اکسیژن \(O\) برابر 8/);
ask('عنصر شماره ۲۶ چیست؟',/آهن \(Fe\)/);
ask('عنصر با عدد اتمی ٧٩ کدام است؟',/طلا \(Au\)/);
ask('What is the chemical symbol of sodium?',/Sodium \(Na\)/);
ask('Atomic number of Co?',/Cobalt \(Co\).*27/);
ask('Atomic number of CO?',/No matching element/);
ask('Which element has atomic number 6?',/Carbon/);
ask('Element 999',/No matching element/);
ask('How many planets are in our solar system?',/8 planets.*Mercury.*Neptune/);
ask('سومین سیاره از خورشید کدام است؟',/زمین$/);
ask('نزدیک‌ترین سیاره به خورشید کدام است؟',/عطارد$/);
ask('What is the largest planet in the solar system?',/Jupiter$/);
ask('What is the seventh planet from the Sun?',/Uranus$/);
ask('Text: The capital of Atlantis is Seaside.',/Text\+/);
ask('Ask: Atlantis',/Seaside/);
ask('What is the capital of Atlantis?',/No matching capital/);
ctx.answerLanguage='fa';ask('Capital of Japan?',/توکیو/);
ctx.answerLanguage='en';ask('پایتخت کانادا کجاست؟',/Ottawa/);
ctx.answerLanguage='auto';
safety=true;ask('Capital of Japan?',/^support$/);
safety=false;
active=S.thread('reading');
let reads=0;
const selected={title:'Paper',versions:[{id:'00000000',text:'Old private draft'},{id:'abcdef1234',text:'Introduction.\r\nRain falls. The rainfall was 3.75 mm.\nدر تهران ۱۲ پرنده دیده شد.'}]};
ctx.doc=()=>{reads++;return selected};
ctx.editorDirty=false;
ask('Text: Rainfall was measured on Monday.',/Ask:/);
ask('Ask: rainfall',/Monday/);
assert.equal(reads,0);
ask('Document: rainfall',/^Paper · version 2 · abcdef12\n\nLine 2 · column 13 · 1\/1\n«The rainfall was 3\.75 mm\.»$/);
ask('Document+: rainfall',/3\.75 mm\.[\s\S]*Chat notes[\s\S]*Monday/);
ask('سند: تهران 12 پرنده',/سطر 3 · ستون 1 · 3\/3\n«در تهران ۱۲ پرنده دیده شد\./);
ask('Document: private draft',/^No clear match/);
ask('Document: rainfall Jupiter',/^No clear match/);
ask('Document: the',/keywords/);
const before=reads;
ctx.editorDirty=true;
ask('Document: Rain',/regular chat/);
ctx.editorDirty=false;
active={...S.thread('private'),isolated:true};
ask('Document: Rain',/regular chat/);
assert.equal(reads,before);
active=S.thread('revision');
selected.versions.push({id:'updated1',text:'x'.repeat(98000)+' Rainfall appears here.'});
ask('Document: Rainfall',/version 3 · updated1[\s\S]*Rainfall appears here/);
selected.versions.push({id:'updated2',text:'rain.\nrain.\nrain today.\nrain now.\nrain again.'});
ask('Document: rain',/^Paper[^]*Line 1[^]*Line 3[^]*Line 4[^]*«rain now\.»$/);
// Saved-canvas workflow: both languages share precise operations; edit output is only a preview.
selected.versions.push({id:'updated3',text:'She do not works on Friday.\nWe may not utilize 12 samples prior to Friday.\nTask: Review the report.\nDeadline: Saturday.\nکار: گزارش را بررسی کن.\nمهلت: شنبه.'});
const originalDocument=JSON.stringify(selected);
ask('Document: Show numbers',/Sections with digits\n\[2\] We may not utilize 12 samples prior to Friday\.$/);
ask('سند: نمایش اعداد',/بخش‌های دارای رقم\n\[2\] We may not utilize 12 samples prior to Friday\.$/);
ask('Document: Help',/save a version.*Document: Summary.*Document: Grammar \[2\]/);
ask('سند: راهنما',/سند: خلاصه کن/);
ask('Document: Show sections',/^Paper · version 5 · updated3\n\nCurrent text\n\[1\] She do not works on Friday\.[\s\S]*\[6\] مهلت: شنبه\.$/);
ask('Document: Summary',/^Paper · version 5 · updated3\n\nExtractive summary \(not a rewrite\)\n\[\d+\]/);
ask('سند: خلاصه کن',/^Paper · نسخهٔ 5 · updated3\n\nخلاصهٔ گزیده‌ای از متن/);
ask('Document: Grammar [1]',/^Paper · version 5 · updated3\n\nEditing suggestion only — document unchanged\n\[1\] She do not works on Friday\.\n\nSuggested correction\nShe does not work on Friday\./);
ask('Document: Rewrite [2]',/document unchanged[\s\S]*\[2\] We may not utilize 12 samples prior to Friday\.[\s\S]*Plain English\nWe may not use 12 samples before Friday\.$/);
ask('Document: Grammar [6]',/Editing suggestions require a plain English section/);
ask('Document: Rewrite [99]',/Choose a section number/);
ask('Document: Labeled tasks',/Explicitly labeled tasks\n\[3\] Task: Review the report\.\n\[5\] کار: گزارش را بررسی کن\.$/);
ask('سند: مهلت‌های ثبت‌شده',/مهلت‌های صریحاً برچسب‌خورده\n\[4\] Deadline: Saturday\.\n\[6\] مهلت: شنبه\.$/);
ask('Document: Word count',/^Paper · version 5 · updated3\n\nWord and number tokens: 28$/);
ask('سند: تعداد واژه‌ها',/تعداد واژه‌ها و عددها: ۲۸$/);
ask('Document+: Summary',/^Use Document: without \+/);
assert.equal(JSON.stringify(selected),originalDocument);
const preBlockedReads=reads;
ctx.editorDirty=true;ask('Document: Summary',/regular chat/);ctx.editorDirty=false;
active={...S.thread('private-document-task'),isolated:true};
ask('سند: نمایش متن',/گفت‌وگوی عادی/);
assert.equal(reads,preBlockedReads);
active=S.thread('revision');
safety=true;ask('Document: rain',/^support$/);ask('Document: Summary',/^support$/);
safety=false;
const docOp=vm.runInNewContext(code+';documentAnswer',{});
let docCases=0;
for(let n=1;n<=50;n++){
 const words=Array.from({length:n},(_,i)=>i%2?'می‌روم':'word').join(' '),expected=String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);
 const d={selected:{title:'Test',versions:[{id:'old00000',text:'SECRET OLD DRAFT'},{id:'abcdef12',text:words}]}};
 const noHistory=()=>{throw Error('Document-only operations cannot inspect chat history')};
 assert.equal(docOp('Document: Word count',false,()=>d,noHistory),'Test · version 2 · abcdef12\n\nWord and number tokens: '+n);docCases++;
 assert.equal(docOp('سند: تعداد کلمات',true,()=>d,noHistory),'Test · نسخهٔ 2 · abcdef12\n\nتعداد واژه‌ها و عددها: '+expected);docCases++;
 const line='We may not utilize '+n+' units prior to Friday.';
 d.selected.versions.at(-1).text='Current report.\n'+line+'\nTask: Review.\nDeadline: Saturday.';
 const snapshot=JSON.stringify(d),output=docOp('Document: Rewrite [2]',false,()=>d,noHistory);
 assert(output.endsWith('Plain English\nWe may not use '+n+' units before Friday.'));assert(output.includes('[2] '+line));assert.equal(JSON.stringify(d),snapshot);docCases++;
 assert.equal(docOp('Document: Show sections',false,()=>d,noHistory),'Test · version 2 · abcdef12\n\nCurrent text\n[1] Current report.\n[2] '+line+'\n[3] Task: Review.\n[4] Deadline: Saturday.');docCases++;
 }
assert.equal(docCases,200);console.log('PASS 200 document operation cases for version identity, exact bilingual counts, verbatim sections and non-mutating rewrite');
for(const [input,doc,pattern] of [
 ['Document: Summary',{},/Select a document/],
 ['Document: Summary',{selected:{title:'Test',versions:[]}},/Select a document/],
 ['Document: Summary',{selected:{title:'Test',versions:[{id:'abcdef12',text:'x'.repeat(24001)}]}},/shorter passage/],
 ['Document: Grammar [1]',{selected:{title:'Test',versions:[{id:'abcdef12',text:'<script>run()</script>'}]}},/plain English section/],
 ['Document: Rewrite [1]',{selected:{title:'Test',versions:[{id:'abcdef12',text:'She said “utilize”.'}]}},/plain English section/],
 ['Document: Labeled tasks',{selected:{title:'Test',versions:[{id:'abcdef12',text:'Maybe we should review it by Saturday.'}]}},/No explicitly labeled task/]
])assert.match(docOp(input,false,()=>doc,()=>{throw Error('Unexpected chat read')}),pattern);
assert.equal(docOp('Summary',false,()=>{throw Error('Unexpected document read')},()=>[]),undefined);
assert.match(docOp('Document+: Summary',false,()=>{throw Error('Unexpected document read')},()=>[]),/^Use Document: without \+/);
assert.match(docOp('Document: Help',false,()=>{throw Error('Unexpected document read')},()=>[]),/save a version/);



// Exercise the real table parser, report, adapter, current-source check and
// guide handler together, without a network or mocked statistical answer.
const quality=fs.readFileSync(new URL('../web/studio-quality-ui.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../web/studio.html',import.meta.url),'utf8');
const tableScript=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('root.NexusTable=Object.freeze'));
assert(tableScript);
const selections={'data-source':{value:''},'data-group':{value:'0'},'data-metric':{value:'1'}};
const dataCtx={TextEncoder,TextDecoder,analysis:null,sourceStamp:null,projectId:'project-1',file:{name:'fixture.csv'},$:id=>selections[id],p:()=>({sources:[{id:'source-1',name:'fixture.csv',text:'same'}]})};
vm.createContext(dataCtx);vm.runInContext(tableScript[1],dataCtx);
vm.runInContext('const T=NexusTable;'+quality.slice(quality.indexOf('function format('),quality.indexOf('function show(){'))+';this.answer=dataAnswer;this.isCommand=isDataCommand;this.current=currentChatAnalysis',dataCtx);
const T=dataCtx.NexusTable,sha='a'.repeat(64),identity={name:'fixture.csv',sha,size:100};
function setTable(text,ext='csv'){
 const table=T.parse(text,ext),report=T.analyseTable(table,identity);
 dataCtx.analysis={table,report};dataCtx.sourceStamp={project:'project-1',id:null,text:null};
 return report;
}
const command=(input,fa=false,allow=true)=>dataCtx.answer(input,fa,grouped=>allow?dataCtx.current(grouped):null);
let dataCases=0;
for(let n=3;n<=102;n++){
 const rows=Array.from({length:n},(_,i)=>'A,'+(i+1)+','+2*(i+1)).join('\n');
 const report=setTable('group,x,y\n'+rows);
 const original=JSON.stringify(dataCtx.analysis),mean=(n+1)/2;
 assert.match(command('Data: Summary'),new RegExp('Rows: '+n+' · Columns: 3 · Numeric: 2'));dataCases++;
 assert.match(command('داده: خلاصه',true),new RegExp('ردیف: '+n+' · ستون: 3 · عددی: 2'));dataCases++;
 assert(command('Data: Column [2]').includes('Mean: '+mean+' · Median: '+mean));dataCases++;
 assert(command('داده: ستون [۲]',true).includes('میانگین: '+mean+' · میانه: '+mean));dataCases++;
 assert.match(command('Data: Correlation [2] [3]'),new RegExp('Pearson r: 1 · Complete pairs: '+n));dataCases++;
 assert.match(command('داده: همبستگی [۳] [۲]',true),new RegExp('پیرسون r: 1 · زوج کامل: '+n));dataCases++;
 assert(command('Data: Groups').includes('"A": n='+n+' · Mean: '+mean+' · numeric n='+n));dataCases++;
 assert.equal(JSON.stringify(dataCtx.analysis),original);
}
assert.equal(dataCases,700);console.log('PASS 700 real-table bilingual summary, mean, median, correlation and group oracle cases');
setTable('group,x,y,z\nA,1,2,7\nB,2,4,7\nA,3,6,7\nB,4,8,7\nB,no,10,7\nA,,12,7');
assert.match(command('Data: Summary'),/Missing cells: 1 · Invalid cells in numeric columns: 1/);
assert.match(command('Data: Columns'),/\[2\] x · numeric · missing: 1/);
assert.match(command('Data: Column [2]'),/Missing: 1 \/ 6 · Invalid numeric: 1 · n=4[\s\S]*Mean: 2.5/);
assert.match(command('Data: Correlation [2] [4]'),/Pearson r: — · Complete pairs: 4[\s\S]*Undefined/);
assert.match(command('Data: Correlation [1] [2]'),/Unavailable/);
assert.match(command('Data: Column [99]'),/valid, distinct column/);
assert.match(command('Data: Correlation [2] [2]'),/valid, distinct column/);
assert.match(command('Data: Help'),/Results are included in this chat/);
assert.equal(dataCtx.answer('Summary',false,()=>{throw Error('Implicit data read')}),undefined);
assert.match(dataCtx.answer('Data: Help',false,()=>{throw Error('Help read data')}),/Analyze a CSV/);
assert.match(dataCtx.answer('Data: unsupported',false,()=>{throw Error('Unsupported read')}),/Analyze a CSV/);
assert.match(command('Data: Summary',false,false),/No current local analysis/);
dataCtx.projectId='project-2';assert.match(command('Data: Summary'),/No current local analysis/);dataCtx.projectId='project-1';
selections['data-source'].value='different';assert.match(command('Data: Summary'),/No current local analysis/);
selections['data-source'].value='source-1';dataCtx.sourceStamp.id='source-1';dataCtx.sourceStamp.text='prior';assert.match(command('Data: Summary'),/No current local analysis/);
dataCtx.sourceStamp.text='same';assert.match(command('Data: Summary'),/Rows: 6/);
dataCtx.analysis.report.source.name='old.csv';assert.match(command('Data: Summary'),/No current local analysis/);
dataCtx.analysis.report.source.name='fixture.csv';dataCtx.sourceStamp.id=null;selections['data-source'].value='';
dataCtx.file=null;assert.match(command('Data: Summary'),/No current local analysis/);dataCtx.file={name:'fixture.csv'};
ctx.window.NexusQualityUI={isChatCommand:dataCtx.isCommand,chatAnswer:command};
active=S.thread('data');ask('Data: Summary',/Rows: 6/);ask('داده: ستون [۲]',/میانگین: 2.5/);
active={...S.thread('isolated'),isolated:true};ask('Data: Summary',/No current local analysis/);
safety=true;ask('Data: Summary',/^support$/);safety=false;
delete ctx.window.NexusQualityUI;
console.log('PASS source identity, missing and invalid cells, null Pearson, unsupported commands, isolation and safety precedence');

// English entry, isolated from the network and from older Text blocks.
active=S.thread('English desk');
safety=false;
ctx.window.location={hash:'#lang=en'};
ask('Hello',/work on this device/);
ask('Text: Anna will send the draft by Friday. Lee will review the budget on Monday.',/Ask:/);
ask('When will Anna send the draft?',/\[1\] Anna will send the draft by Friday\.$/);
ask('Deadlines',/Friday\.$/);
ask('Action items',/\[2\] Lee will review/);
ask('Word count',/^14 words\.$/);
ask('Summarize',/Extractive summary/);
ask('Text+: Anna will send the draft by Tuesday.',/Ask:/);
ask('When will Anna send the draft?',/Friday[\s\S]+Tuesday/);
ask('Text: The museum opens in June.',/Ask:/);
ask('When will Anna send the draft?',/could not find/);
ask("Word count: We're well-prepared.",/^2 words/);
ask('Summarize: Red birds migrate. Birds rest here. The station is closed.',/Extractive summary\n\[\d\]/);
ask('Action items: Nothing is pending.',/No explicit/);
ask('متن: Anna will send the draft by Tuesday.',/پرسش/);
ask('When will Anna send the draft?',/cannot answer/);
safety=true;
ask('Summarize: a sample passage',/^support$/);

// Compare both directions, conflicting evidence, fresh notes and unrelated dimensions.
safety=false;
active=S.thread('Order');
ask('Text: Review is before Launch. Review is after Draft.',/Ask:/);
ask('Is Draft before Launch?',/^Yes,[\s\S]*\[2\][\s\S]*\[1\]/);
ask('Is Draft after Launch?',/^No, the text supports the reverse order/);
ask('Is Draft heavier than Launch?',/does not establish/);
ask('Text+: Launch is before Review.',/Ask:/);
ask('Is Draft before Launch?',/^Conflicting/);
ask('Text: Ada is taller than Ben. Cy is shorter than Ben.',/Ask:/);
ask('Is Ada taller than Cy?',/^Yes,/);
ask('Is Draft before Launch?',/does not establish/);
ask('Text: Ada is not older than Ben. Ben is older than Cy.',/Ask:/);
ask('Is Ada older than Cy?',/does not establish/);
ask('Is Ada older than Ada?',/different names/);
ask('Text: C is lighter than B. A is heavier than B. A is heavier than C.',/Ask:/);
ask('Is A heavier than C?',/^Yes,[^\n]*\n\[3\] A is heavier than C\.$/);
ask('Text: '+Array.from({length:9},(_,i)=>'N'+i+' is before N'+(i+1)+'.').join(' '),/Ask:/);
ask('Is N0 before N9?',/eight steps/);
// Independent transitive closure over every three-name directed graph.
let orderChecks=0;
for(let mask=0;mask<64;mask++){
 const matrix=Array.from({length:3},()=>Array(3).fill(false)),facts=['Other notes.'];
 let bit=0;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j&&(mask&(1<<bit++))){
  matrix[i][j]=true;facts.push('N'+i+' is older than N'+j+'.');
 }
 for(let k=0;k<3;k++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)
  matrix[i][j]||=matrix[i][k]&&matrix[k][j];
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
  const conflict=matrix.some((row,k)=>row[k]&&(matrix[i][k]||matrix[j][k]));
  const expected=conflict?'Conflicting':matrix[i][j]?'Yes,':matrix[j][i]?'No,':'The text does not establish';
  const answer=ctx.window.NexusStudioCompose.noteAnswer([
   {role:'user',text:'Text: '+facts.join(' ')},
   {role:'assistant',text:'Text: N0 is older than N1.'},
   {role:'user',text:'Is N'+i+' older than N'+j+'?'}],false);
  assert.ok(answer.startsWith(expected),JSON.stringify({mask,i,j,answer,expected}));
  orderChecks++;
 }
}
assert.equal(orderChecks,384);
console.log('PASS 384 English order comparisons against independent closure');

// English class membership. Only a user question can establish a follow-up.
active=S.thread('Categories');
ask('Text: Every writer is a reader. Ada is a poet. Every poet is a writer. Leo is not a reader.',/Ask:/);
ask('Is Ada a reader?',/^Yes\. Ada is a reader[\s\S]*\[2\][\s\S]*\[3\][\s\S]*\[1\]/);
ask('What about Leo?',/^No\. Leo is not a reader/);
ask('What about Zoe?',/^The text does not establish/);
ask('Is Leo a poet?',/^No\. Leo is not a poet/);
ask('Text+: No reader is a robot.',/Ask:/);
ask('Is Ada a robot?',/^No\. Ada is not a robot/);
ask('Text+: Ada is a robot.',/Ask:/);
ask('Is Ada a robot?',/^Conflicting categories/);
ask('Text: Every poet is a writer. Ada is a writer.',/Ask:/);
ask('Is Ada a poet?',/^The text does not establish/);
ask('Text: Ada is a pilot. Every pilot is a pilot.',/Ask:/);
ask('Is Ada a writer?',/^The text does not establish/);
ask('Text: Ada is a poet. Every poet is a writer. Ada is a writer.',/Ask:/);
ask('Is Ada a writer?',/^Yes\.[^\n]*\n\[3\] Ada is a writer\.$/);
ask('Text: Ada is a poet. Not every poet is a writer.',/Ask:/);
ask('Is Ada a writer?',/^The text does not establish/);
ask('Text: Ada is a poet. Every poet is an artist. No artist is a robot.',/Ask:/);
ask('Is Ada an artist?',/^Yes\. Ada is an artist/);
ask('Text+: Ada is not a poet.',/Ask:/);
ask('Is Ada an artist?',/^Conflicting/);
const fromNotes=(...turns)=>ctx.window.NexusStudioCompose.noteAnswer(turns,false);
const userNote=text=>({role:'user',text});
const single=userNote('Text: Ada is a writer.');
assert.doesNotMatch(fromNotes(single,{role:'assistant',text:'Text+: Ada is a poet.'},userNote('Is Ada a poet?')),/^Yes/);
assert.doesNotMatch(fromNotes(single,{role:'assistant',text:'Is Ben a writer?'},userNote('What about Ada?')),/^Yes/);
assert.doesNotMatch(fromNotes(single,userNote('Is Ben a writer?'),userNote('Text: Ada is a writer.'),userNote('What about Ada?')),/^Yes/);
// Exhaustive truth assignments for a single named individual, three categories,
// arbitrary subsets of inclusion and exclusion rules, and one signed fact.
const classRules=[[0,1],[1,2],[2,0],[0,2],[1,0],[2,1]];
let classCases=0;
for(let mask=0;mask<64;mask++)for(let fact=0;fact<3;fact++)for(const positive of [true,false]){
 const source=['Ada is '+(positive?'':'not ')+'a C'+fact+'.'];
 const models=[];
 const bit=(n,i)=>Boolean(n&(1<<i));
 for(const [i,[a,b]] of classRules.entries())if(bit(mask,i))
  source.push((i<3?'Every':'No')+' C'+a+' is a C'+b+'.');
 for(let n=0;n<8;n++)if(bit(n,fact)===positive&&classRules.every(([a,b],i)=>
  !bit(mask,i)||!bit(n,a)||bit(n,b)===(i<3)))models.push(n);
 for(let goal=0;goal<3;goal++){
  const out=fromNotes(userNote('Text: '+source.join(' ')),userNote('Is Ada a C'+goal+'?'));
  const expected=!models.length?'Conflicting':models.every(n=>bit(n,goal))?'Yes.':
   models.every(n=>!bit(n,goal))?'No.':'The text does not establish';
  assert.ok(out.startsWith(expected),JSON.stringify({mask,fact,positive,goal,out,expected}));
  classCases++;
 }
}
assert.equal(classCases,1152);
console.log('PASS '+classCases+' English membership checks');

// English paraphrases and explanations must preserve direction and citations.
active=S.thread('Paraphrases');
ask('Text: Review follows Draft. Review comes before Launch.',/Ask:/);
ask('Which comes first, Launch or Draft?',/^Draft comes before Launch[\s\S]*\[1\][\s\S]*\[2\]/);
ask('Why?',/Draft → Review → Launch/);
ask('Does Launch follow Draft?',/^Yes,/);
ask('Can you tell me whether Draft is after Launch?',/^No,/);
ask('Text: Mira is a poet. Each poet is a writer. Every writer is a reader. Leo isn’t a reader.',/Ask:/);
ask('Can we conclude that Mira is a reader?',/^Yes\. Mira/);
ask('How do you know?',/\[1\] poet → \[2\] writer → \[3\] reader/);
ask('How about Leo?',/^No\. Leo/);
ask('Is Leo a poet?',/^No\. Leo/);
ask('Show me the evidence.',/not reader → \[3\] not writer → \[2\] not poet/);
ask('Text: Ben is a pilot.',/Ask:/);
ask('Why?',/Ask a comparison/);
ask('Text: Ada does not precede Ben. Ben might come before Kim.',/Ask:/);
ask('Does Ada precede Kim?',/does not establish/);
ask('Text: Lead weighs more than Wax. Foam weighs less than Wax.',/Ask:/);
ask('Does Foam weigh more than Lead?',/^No,/);
ask('Which is lighter, Lead or Foam?',/^Foam is lighter than Lead/);
ask('Why?',/Foam → Wax → Lead/);
let paraphrases=0;
for(const first of ['A precedes B.','B follows A.','A happens before B.','B occurs after A.'])
 for(const second of ['B comes before C.','C comes after B.','B is before C.','C follows B.'])
  for(const rows of [[first,second],[second,first]]){
   const note=userNote('Text: '+rows.join(' '));
   for(const [q,expected] of [
    ['Does A precede C?','Yes,'],['Does C follow A?','Yes,'],
    ['Does A occur after C?','No,'],['Does C happen before A?','No,'],
    ['Which comes first, C or A?','A comes before C'],['Which comes last: A or C?','C comes after A'],
    ['Please tell me if A is before C?','Yes,'],['Is B before Z?','The text does not establish']
   ]){
    const ans=fromNotes(note,userNote(q));
    assert.ok(ans.startsWith(expected),JSON.stringify({rows,q,ans}));
    paraphrases++;
   }
  }
assert.equal(paraphrases,256);
console.log('PASS 256 equivalent and reversed English order questions');

// Report causal language only when explicitly supplied on this branch.
active=S.thread('Causes');
ask('Text: Flooding led to delays. Heavy rain caused flooding.',/Ask:/);
ask('What caused the delays?',/^The stated cause of delays is flooding[\s\S]*heavy rain → flooding/);
ask('Did heavy rain cause delays?',/indirectly[\s\S]*heavy rain → flooding → delays[\s\S]*\[2\] Heavy rain[\s\S]*\[1\] Flooding/);
ask('Did delays cause flooding?',/no explicit causal path/);
ask('Text+: Heavy rain did not cause delays.',/Ask:/);
ask('Did heavy rain cause delays?',/deny the link but also/);
ask('Text+: Flooding was not caused by heavy rain.',/Ask:/);
ask('What caused flooding?',/^Contradictory/);
ask('Text: The launch was delayed because of heavy rain.',/Ask:/);
ask('Why was the launch delayed?',/launch was delayed because of heavy rain/);
ask('What triggered flooding?',/no explicit causal path/);
ask('Text: Rain preceded a delay. Rain came before a delay. Rain may have caused a delay.',/Ask:/);
ask('Did rain cause a delay?',/no explicit causal path/);
ask('Text: Fog caused delays. A strike triggered delays.',/Ask:/);
ask('Why did the delays happen?',/fog and strike/);
ask('Text: Rain didn’t cause flooding.',/Ask:/);
ask('Was flooding caused by rain?',/explicitly deny/);
ask('Text: A0 caused A1. A1 led to A0.',/Ask:/);
ask('What did A0 cause?',/loop/);
const causeNote=(s,q)=>fromNotes(userNote('Text: '+s),userNote(q));
let causeCount=0;
for(const first of ['Rain caused flooding.','Flooding resulted from rain.','Rain triggered flooding.','Flooding was caused by rain.'])
 for(const next of ['Flooding led to delays.','Delays were caused by flooding.','Delays resulted from flooding.','Flooding caused delays.'])
  for(const rows of [[first,next],[next,first]]){
   const src=rows.join(' ');
   for(const [q,expect] of [
    ['What led to delays?',/flooding → delays/],['What did rain cause?',/rain → flooding/],
    ['Did rain cause delays?',/indirectly/],['Were delays caused by rain?',/indirectly/],
    ['Did delays trigger rain?',/no explicit/],['Did flooding lead to delays?',/direct link/],
    ['Did rain trigger flooding?',/direct link/],['Did wind cause delays?',/no explicit/]
   ]){
    assert.match(causeNote(src,q),expect);causeCount++;
   }
  }
assert.equal(causeCount,256);
assert.match(causeNote('Rain caused flooding. Rain caused delays. Flooding caused delays.','Did rain cause delays?'),/direct link[\s\S]*\[2\] Rain caused delays\.$/);
assert.match(causeNote(Array.from({length:9},(_,i)=>'N'+i+' caused N'+(i+1)+'.').join(' '),'Did N0 cause N9?'),/narrow the chain/);
assert.match(fromNotes(userNote('Text: Rain preceded flooding.'),{role:'assistant',text:'Text+: Rain caused flooding.'},userNote('Did rain cause flooding?')),/no explicit/);
console.log('PASS 256 causal paraphrases and reversals');

// What-if reasoning must never persist an assumption or treat silence as negation.
active=S.thread('Scenarios');
ask('Text: The draft is ready. The editor is not free. If review starts, publication moves forward. If the draft is ready and the editor is free, then review starts.',/Ask:/);
ask('What if the editor is free?',/^Replace “the editor is not free”[\s\S]*review starts — now supported \[1\] \[4\][\s\S]*publication moves forward — now supported \[1\] \[4\] \[3\]/);
ask('What if the draft is ready?',/No change/);
ask('What if the editor is not free?',/No change/);
ask('What if the editor is free?',/publication moves forward — now supported/);
ask('Text: Rain falls. If rain falls, roads flood. If roads flood, the match stops.',/Ask:/);
ask('What if we remove rain falls?',/roads flood — no longer supported[\s\S]*match stops — no longer supported[\s\S]*does not prove/);
ask('What if we remove roads flood?',/only an explicit fact/);
ask('Text+: If sprinklers run, roads flood. Sprinklers run.',/Ask:/);
ask('What if we remove rain falls?',/No change/);
ask('Text: If A, B. If B, A.',/Ask:/);
ask('What if C?',/No change/);
ask('What if A?',/b — now supported/);
ask('Text: Lee is here. If Lee is here, Mira is free.',/Ask:/);
ask('What if Mira is not free?',/Scenario conflict/);
ask('Text+: Mira is not free.',/Ask:/);
ask('What if Lee is away?',/Original notes conflict/);
ask('Text: If rain falls or snow falls, flights stop.',/Ask:/);
ask('What if rain falls?',/Use short statements/);
ask('Text: If A and B and C, D. A. B.',/Ask:/);
ask('What if C?',/d — now supported/);
ask('What if C and E?',/Use short statements/);
ask('Text: If X, Y.',/Ask:/);
ask('What if C?',/No change/);
assert.match(fromNotes(userNote('Text: If A and B, C.'),{role:'assistant',text:'Text+: B.'},userNote('What if A?')),/No change/);
// Compare the changes with truth-table entailment for all binary implication
// graphs on three labels and every initial set of facts (including cycles).
let scenarioCases=0;
for(let mask=0;mask<64;mask++)for(let seed=0;seed<8;seed++){
 const edges=classRules.filter((_,i)=>mask&(1<<i));
 const facts=['If idle, idle.',...edges.map(([a,b])=>'If N'+a+', N'+b+'.')];
 for(let i=0;i<3;i++)if(seed&(1<<i))facts.push('N'+i+'.');
 const models=Array.from({length:8},(_,i)=>i).filter(n=>edges.every(([a,b])=>!(n&(1<<a))||n&(1<<b)));
 const entails=bits=>models.filter(n=>(n&bits)===bits).reduce((a,b)=>a&b,7);
 for(let i=0;i<3;i++){
  const remove=Boolean(seed&(1<<i));
  const result=fromNotes(userNote('Text: '+facts.join(' ')),userNote('What if '+(remove?'we remove ':'')+'N'+i+'?'));
  const before=entails(seed),after=entails(seed^(1<<i));
  for(let j=0;j<3;j++)if(j!==i){
   const changed=Boolean((before^after)&(1<<j));
   assert.equal(result.includes('n'+j+' — '+(remove?'no longer':'now')+' supported'),changed,result);
  }
  scenarioCases++;
 }
}
assert.equal(scenarioCases,1536);
console.log('PASS 1536 hypothetical scenarios against independent truth tables');

// A reply belongs to a verified guide question on this branch, never to the notes.
active=S.thread('Clarification');
ask('Text: The draft is ready. If the draft is ready and the editor is free, review starts. If review starts, publication moves forward.',/Ask:/);
ask('Check: publication moves forward',/^Is this true: “the editor is free”[\s\S]*\[3\]/);
const openCheck=active;
ask('Yes.',/^Supported: publication moves forward[\s\S]*“the editor is free” = yes/);
ask('Can we conclude that publication moves forward?',/^Is this true: “the editor is free”/);
active=openCheck;
ask('No',/^Undetermined/);
active=openCheck;
ask('Unsure',/^Undetermined/);
ask('Text: If the editor is free, review starts. If the backup is free, review starts.',/Ask:/);
ask('Check: review starts?',/^Is this true: “the editor is free”/);
ask('No',/^Is this true: “the backup is free”/);
ask('Yes',/^Supported: review starts/);
ask('Text: If Lee is here, the room is open. If Lee is not here, the room is not open.',/Ask:/);
ask('Check: the room is open',/^Is this true: “lee is here”/);
ask('No',/^The opposite is supported: the room is not open/);
ask('Text: If A, B. If B, A.',/Ask:/);
ask('Check: A',/^Undetermined/);
ask('Text: If A and B, C.',/Ask:/);
ask('Check: C',/^Is this true: “a”/);
ask('Yes',/^Is this true: “b”/);
ask('Text: If X, Y.',/Ask:/);
ask('Yes',/cannot answer/);
const guideTurn=text=>({role:'assistant',origin:'guide',text});
const pendingCheck=[userNote('Text: If A, B.'),userNote('Check: B')];
const originalQuestion=fromNotes(...pendingCheck);
for(const old of [{...guideTurn(originalQuestion),origin:'model'},guideTurn(originalQuestion+'!')])
 assert.doesNotMatch(fromNotes(...pendingCheck,old,userNote('Yes')),/^Supported/);
let dialogues=0;
for(let mask=0;mask<8;mask++)for(let code=0;code<27;code++){
 const leaves=['alpha','beta','gamma'];
 const fixed=leaves.filter((_,i)=>mask&(1<<i));
 const turns=[userNote('Text: '+[...fixed,'If alpha and beta, first','If first and gamma, final'].join('. ')+'.'),userNote('Check: final')];
 const visited=new Set();
 let out=fromNotes(...turns);
 while(out.startsWith('Is this true:')){
  const key=out.match(/“([^”]+)”/)[1];
  assert.ok(leaves.includes(key)&&!fixed.includes(key)&&!visited.has(key));
  visited.add(key);
  turns.push(guideTurn(out),userNote(['Yes','No','Unsure'][Math.floor(code/3**leaves.indexOf(key))%3]));
  out=fromNotes(...turns);
 }
 const supported=leaves.every((k,i)=>fixed.includes(k)||Math.floor(code/3**i)%3===0);
 assert.ok(out.startsWith(supported?'Supported:':'Undetermined.'),out);
 dialogues++;
}
assert.equal(dialogues,216);
console.log('PASS 216 English clarification dialogues');

// A locally defined category is equivalent to its stated conjunction.
// Conditions belonging to different people must never be combined.
active=S.thread('Definitions');
ask('Text: A mentor means a teacher and a volunteer. Ada is a teacher. Lee is a volunteer.',/Ask:/);
ask('What does mentor mean?',/^Your definition\n\[1\] A mentor means a teacher and a volunteer\.$/);
ask('Is Ada a mentor?',/^Undetermined for Ada\. Missing evidence for volunteer/);
ask('Text+: Ada is a volunteer. Every mentor is a guide.',/Ask:/);
ask('Is Ada a mentor?',/^Yes\. Ada is a mentor[\s\S]*\[2\][\s\S]*\[4\][\s\S]*\[1\]/);
ask('Why?',/meets every requirement/);
ask('Is Ada a guide?',/^Yes\. Ada is a guide/);
ask('How about Lee?',/^The text does not establish/);
ask('Text+: A lead mentor is defined as a mentor and an editor. Ada is an editor.',/Ask:/);
ask('Is Ada a lead mentor?',/^Yes\./);
ask('What is a lead mentor?',/^Your definition\n\[6\]/);
ask('Text+: A mentor means a volunteer and a teacher.',/Ask:/);
ask('Is Ada a mentor?',/^Yes\./);
ask('Text+: A mentor means an editor.',/Ask:/);
ask('Is Ada a mentor?',/^Different definitions/);
ask('Text: Lee is a mentor.',/Ask:/);
ask('Is Lee a volunteer?',/^The text does not establish/);
ask('What does mentor mean?',/^No definition/);
ask('Text: Every mentor is a teacher. Lee is a teacher.',/Ask:/);
ask('Is Lee a mentor?',/^The text does not establish/);
ask('Text: A mentor means a teacher or a volunteer. Lee is a teacher.',/Ask:/);
ask('Is Lee a mentor?',/^The text does not establish/);
ask('Text: A mentor means a coach. A coach means a mentor.',/Ask:/);
ask('Is Lee a mentor?',/^Undetermined/);
ask('Text+: Lee is not a coach.',/Ask:/);
ask('Is Lee a mentor?',/^No\./);
assert.doesNotMatch(fromNotes(userNote('Text: Lee is a poet.'),guideTurn('Text+: A writer means a poet.'),userNote('Is Lee a writer?')),/^Yes/);
// All assignments of absent, positive and negative evidence for a defined
// category and its 1–3 requirements. Compare against exhaustive valuations.
let definitionCases=0;
for(let n=1;n<=3;n++){
 const parts=Array.from({length:n},(_,i)=>'a role'+i);
 for(let code=0;code<3**(n+1);code++){
  const evidence=i=>Math.floor(code/3**i)%3;
  const lines=['A badge means '+parts.join(' and ')+'.'];
  for(let i=0;i<=n;i++)if(evidence(i))lines.push('Ada is '+(evidence(i)===1?'':'not ')+(parts[i]||'a badge')+'.');
  const models=[];
  for(let bits=0;bits<2**n;bits++){
   const values=parts.map((_,i)=>Boolean(bits&(1<<i)));
   values.push(values.every(Boolean));
   if(values.every((v,i)=>!evidence(i)||v===(evidence(i)===1)))models.push(values);
  }
  for(let i=0;i<=n;i++){
   const result=fromNotes(userNote('Text: '+lines.join(' ')),userNote('Is Ada '+(parts[i]||'a badge')+'?'));
   const expected=!models.length?/^Conflicting/:models.every(v=>v[i])?/^Yes\./:models.every(v=>!v[i])?/^No\./:/^(Undetermined|The text does not establish)/;
   assert.match(result,expected,JSON.stringify({n,code,i,result}));
   definitionCases++;
  }
 }
}
assert.equal(definitionCases,423);
console.log('PASS 423 definition questions against independent truth tables');
ask('Text: A mentor means a teacher and a volunteer. Ada is a teacher. Ada is not a volunteer.',/Ask:/);
ask('Is Ada a mentor?',/^No\./);
ask('Correct [3]: Ada is a volunteer.',/^Updated \[3\] from “Ada is not a volunteer.”/);
ask('Is Ada a mentor?',/^Yes\.[\s\S]*\[3\] Ada is a volunteer\./);
ask('Why?',/meets every requirement/);
ask('Correct [1]: A mentor means a doctor.',/^Updated/);
ask('Is Ada a mentor?',/Missing evidence for doctor/);
ask('Undo correction',/^Updated \[1\]/);
ask('Text+: Lee is a reader.',/Ask:/);
ask('Correct [4]: Lee is a writer.',/^Updated/);
ask('Ask: writer',/Lee is a writer/);
ask('Correct [5]: Ada is a writer.',/^Use an existing/);
ask('Correct [3]: Ada is a writer. Lee is a poet.',/^Use an existing/);
ask('Undo correction',/^Updated \[4\]/);
ask('Is Lee a reader?',/^Yes/);
ask('Is Ada a mentor?',/^Yes/);
ask('Undo correction',/^Updated \[3\]/);
ask('Is Ada a mentor?',/^No/);
ask('Undo correction',/^Nothing to undo/);
ask('Text: Ada is a reader.',/Ask:/);
ask('Undo correction',/^Nothing to undo/);
assert.match(fromNotes(single,userNote('Correct [1]: Ada is a poet.'),guideTurn('Rejected'),userNote('Is Ada a writer?')),/^Yes/);
ask('Show notes',/Current notes\n\[1\] Ada is a reader/);
const conversational='Text: A mentor means a teacher and a volunteer. Ada is a teacher. Ada is a volunteer. Lee is not a teacher. Kai is a teacher. Jo is a mentor. Jo is not a volunteer.';
ask(conversational,/Ask:/);
ask('Would Ada count as a mentor?',/^Yes\. Ada/);
ask('And Lee?',/^No\. Lee/);
ask('How did you reach that conclusion?',/not mentor/);
ask('What makes Ada a mentor?',/every requirement/);
ask('What makes Lee a mentor?',/^No\. Lee/);
ask('Isn’t Lee a mentor?',/^Lee is not a mentor/);
ask("Isn't Ada a mentor?",/^Ada is a mentor/);
ask('And Kai?',/Missing evidence for volunteer/);
ask('And Jo?',/^Conflicting/);
let variants=0;
for(const name of ['Ada','Lee','Kai','Jo']){
 const answer=q=>fromNotes(userNote(conversational),userNote(q));
 const expected=answer('Is '+name+' a mentor?');
 for(const lead of ['', 'Based on my notes, ', 'According to the text, ', 'From these notes, ']){
  for(const form of ['Would X count as a mentor?', 'Does X qualify as a mentor?', 'Could you check whether X is a mentor?', 'Would you consider X a mentor?', 'Can you tell me if X is a mentor?', 'Could you please call X a mentor?']){
   const q=lead+form.replace('X',name);
   assert.equal(answer(q),expected,q);
   variants++;
  }
 }
}
assert.equal(variants,96);
console.log('PASS 96 paraphrases across supported, excluded, missing and conflicting evidence');
ask('Text: Draft comes before Review. Review comes before Launch. Lee will submit the report by Friday.',/Ask:/);
ask('Which comes earlier, Draft or Launch?',/^Draft comes before Launch/);
ask('Which comes later, Draft or Launch?',/^Launch comes after Draft/);
ask('Can you explain that?',/^Following/);
ask('Can you give me a quick summary?',/^Extractive summary/);
ask('What are my deadlines?',/\[3\] Lee/);
ask('Please show me the action items.',/\[3\] Lee/);
ask('How many words are in my notes?',/^15 words/);
ask('Text: Lee is a teacher.',/Ask:/);
assert.doesNotMatch(fromNotes(userNote(conversational),userNote('Would Ada count as a mentor?'),userNote('Text: Lee is a teacher.'),userNote('And Lee?')),/^(Yes|No)\./);
for(const q of ['Would Ada count as a mentor or a pilot?', 'Does Ada not qualify as a mentor?', 'What if Ada is a mentor?', 'Would Ada count as a mentor if she were a teacher?']){
 assert.doesNotMatch(fromNotes(userNote(conversational),userNote(q))||'',/^(Yes|No)\./,q);
}
const teamNotes='Text: A mentor means a teacher and a volunteer. Ada is a teacher. Ada is a volunteer. Lee is not a teacher. Kai is a teacher.';
ask(teamNotes,/Ask:/);
ask('Who qualifies as a mentor?',/^Under your definition, .*Ada qualifies as a mentor.*Lee is not a teacher.*whether Kai is a volunteer\./);
ask('And Lee?',/Lee is not a teacher[\s\S]*\[4\] Lee/);
ask('How about Kai?',/whether Kai is a volunteer/);
ask('Text+: Kai is a volunteer.',/Ask:/);
ask('Explain whether Kai qualifies as a mentor.',/Kai qualifies as a mentor[\s\S]*\[6\] Kai/);
ask('Correct [6]: Kai is not a volunteer.',/^Updated/);
ask('Who counts as a mentor?',/Kai is not a volunteer/);
ask('Undo correction',/^Updated/);
ask('Who qualifies as a mentor?',/Kai qualifies as a mentor/);
ask('Text: An editor is defined as an author and a reviewer. Each writer is an author. Mira is a writer. Mira is a reviewer.',/Ask:/);
ask('Who qualifies as an editor?',/Mira qualifies as an editor[\s\S]*\[2\] Each writer/);
ask('Text+: Mira is not an author.',/Ask:/);
ask('Who qualifies as an editor?',/notes conflict about Mira/);
ask('Text: Lee is a teacher. Every mentor is a teacher.',/Ask:/);
ask('Who qualifies as a mentor?',/^Define the role/);
ask('Text: A mentor means a teacher. A mentor means a writer. Lee is a writer.',/Ask:/);
ask('Who qualifies as a mentor?',/^Different definitions/);
ask('Text: A mentor means a teacher. A is a teacher. B is a teacher. C is a teacher. D is a teacher. E is a teacher. F is a teacher.',/Ask:/);
ask('Who qualifies as a mentor?',/^For more than five/);
ask('Explain whether F qualifies as a mentor.',/F qualifies/);
let reportCases=0;
for(let n=1;n<=3;n++){
 const roles=['writer','reader','teacher'].slice(0,n);
 for(let code=0;code<4**n;code++){
  const states=roles.map((_,i)=>Math.floor(code/4**i)%4);
  const lines=['A mentor means a '+roles.join(' and a ')+'.'];
  roles.forEach((role,i)=>{
   if(states[i]&1)lines.push('Ada is a '+role+'.');
   if(states[i]&2)lines.push('Ada is not a '+role+'.');
  });
  const result=fromNotes(userNote('Text: '+lines.join(' ')),userNote('Explain whether Ada qualifies as a mentor.'));
  const expected=states.includes(3)?/notes conflict/:states.includes(2)?/requirement is not met/:states.includes(0)?/still need to know/:/Ada qualifies as a mentor/;
  assert.match(result,expected,JSON.stringify({states,result}));
  for(const entry of result.split('\n').slice(1)){
   const [,id,sentence]=/^\[(\d+)\] (.+)$/.exec(entry);
   assert.equal(sentence,lines[Number(id)-1]);
  }
  reportCases++;
 }
}
assert.equal(reportCases,84);
console.log('PASS 84 multi-sentence evidence combinations and their citations');
const paragraph13='Text: Ada, a teacher, also works as a writer. Lee is a teacher but not a writer. Noor works as a teacher and volunteers as a coach. Every teacher is an educator.';
ask(paragraph13,/Ask:/);
ask('Who is an educator?',/^Ada is an educator. Lee is an educator. Noor is an educator.[\s\S]*\[4\] Every teacher is an educator/);
ask('What do we know about Noor?',/^Noor is a teacher. Noor is a coach.\n\[3\] Noor works as a teacher and volunteers as a coach\.$/);
ask('Is Lee a writer?',/^No\./);
ask('Who is a writer?',/^Ada is a writer.\n\[1\] Ada, a teacher, also works as a writer\.$/);
ask('What can you tell me about Ada?',/^Ada is a teacher. Ada is a writer/);
ask('Correct [1]: Ada is a teacher and a pilot.',/^Updated/);
ask('Who is a writer?',/^I found no confirmed match/);
ask('Is Ada a pilot?',/^Yes/);
ask('Undo correction',/^Updated/);
ask('Is Ada a pilot?',/^The text does not establish/);
ask('Text+: Ada is not a writer.',/Ask:/);
ask('Who is a writer?',/^The notes conflict about Ada/);
ask('What do we know about Ada?',/^The notes conflict/);
ask('Text: A mentor means a teacher and a volunteer. Ana is both a teacher and a volunteer.',/Ask:/);
ask('Who qualifies as a mentor?',/Ana qualifies[\s\S]*\[2\] Ana is both a teacher and a volunteer\.$/);
ask('Who is a mentor?',/^Ana is a mentor\./);
ask('Text: Ed is an author, a teacher, and an editor.',/Ask:/);
ask('What do we know about Ed?',/^Ed is an author. Ed is a teacher. Ed is an editor\./);
let extractionCases=0;
for(const name of ['Mina','Jean-Luc','Taylor']){
 for(const [phrase,teacher,writer] of [
  [' is a teacher and a writer',1,1],[' is both a teacher and a writer',1,1],
  [', a teacher, is also a writer',1,1],[' works as a writer and serves as a teacher',1,1],
  [' is a teacher but not a writer',1,-1],[' is a writer, but is not a teacher',-1,1],
  [', a writer, is not a teacher',-1,1],[' is a teacher or a writer',0,0],
  [' might be a teacher and a writer',0,0],[' is not a teacher and a writer',0,0],
  [' was a teacher and a writer',0,0],[' is a teacher and possibly a writer',0,0],
  [' is a writer if Lee is a teacher',0,0],[' wants to be a teacher and a writer',0,0],
  [' is a teacher and Lee is a writer',0,0],[' is a former teacher and a writer',0,1]
 ]){
  const sentence=name+phrase+'.';
  for(const [role,status] of [['teacher',teacher],['writer',writer]]){
   const out=fromNotes(userNote('Text: '+sentence),userNote('Is '+name+' a '+role+'?'));
   assert.match(out,status===1?/^Yes\./:status===-1?/^No\./:/^The text does not establish/,sentence+' '+out);
   if(status)assert.equal(out.split('\n')[1],'[1] '+sentence);
   extractionCases++;
  }
 }
}
assert.equal(extractionCases,96);
console.log('PASS 96 English extraction checks with citation and ambiguity guards');
ask('Text: Ada is not a teacher but a writer. Lee is a teacher but not a writer.',/Ask:/);
ask('Who is a writer?',/^Ada is a writer\./);
ask('And Lee?',/^No\. Lee is not a writer/);
ask('Is Ada a teacher?',/^No\./);
ask('Text: Ada is a teacher. She is a writer. She is also an editor.',/Ask:/);
ask('Is she an editor?',/^Yes\. Ada[\s\S]*\[1\] Ada is a teacher\.\n\[3\] She is also an editor\.$/);
ask('What do we know about her?',/^Ada is a teacher. Ada is a writer. Ada is an editor/);
ask('Text: Kai is a teacher. They are a writer.',/Ask:/);
ask('Are they a writer?',/^Yes\. Kai/);
ask('Text: Ada is a teacher. Lee is a teacher. She is a writer.',/Ask:/);
ask('Is Ada a writer?',/^Which name.*Correct \[3\]/);
ask('Correct [3]: Lee is a writer.',/^Updated/);
ask('Who is a writer?',/^Lee is a writer\.\n\[3\] Lee is a writer\.$/);
ask('Undo correction',/^Updated/);
ask('Who is a writer?',/^Which name/);
ask('Text: She is a reader.',/Ask:/);
ask('Is Lee a reader?',/^Which name/);
ask('Text: A mentor means a teacher and a volunteer. Kim is a teacher. He is a volunteer.',/Ask:/);
ask('Who qualifies as a mentor?',/Kim qualifies[\s\S]*\[3\] He is a volunteer/);
let links=0;
for(const word of ['She','He','It','They']){
 const verb=word==='They'?'are':'is';
 for(const name of ['Kai','Ari','Nova']){
  for(const [predicate,expected] of [['a writer','Yes'],['not a writer','No'],['also a writer','Yes'],['a reader and a writer','Yes']]){
   const notes=name+' is a teacher. '+word+' '+verb+' '+predicate+'.';
   const answer=fromNotes(userNote('Text: '+notes),userNote('Is '+name+' a writer?'));
   assert.ok(answer.startsWith(expected+'. '+name),answer);
   assert.equal(answer.split('\n').slice(1).join(' '),'[1] '+notes.replace('. ','. [2] '));
   links++;
  }
  for(const prefix of ['',name+' met Lee. ',name+' is a teacher. Lee is a teacher. ',name+' is a teacher. Lee arrived. ']){
   const answer=fromNotes(userNote('Text: '+prefix+word+' '+verb+' a writer.'),userNote('Is '+name+' a writer?'));
   assert.match(answer,/^Which name/,answer);links++;
  }
 }
}
assert.equal(links,96);
console.log('PASS 96 pronoun resolution and ambiguity checks');
ask('Rewrite: We may not utilize 12 samples prior to Friday.',/^Plain English\nWe may not use 12 samples before Friday\.$/);
ask('Rephrase: In the event that it rains, we will not travel.',/^Plain English\nIf it rains, we will not travel\.$/);
ask('Simplify: Due to the fact that Lee called, I made a decision.',/Because Lee called, I decided\./);
ask('Rewrite: We said "utilize" twice.',/Please send plain prose/);
ask('Rewrite: We will use the draft.',/unchanged/);
ask('Text: The meeting started at noon. Ada is a pilot. Pilot is synonymous with aviator. We may not utilize 12 samples prior to Friday.',/Ask:/);
ask('When did the meeting begin?',/\[1\] The meeting started at noon\./);
ask('Is Ada an aviator?',/^Yes\.[\s\S]*\[3\] Pilot is synonymous with aviator\./);
ask('Why?',/pilot → \[3\] aviator/);
ask('Rewrite [4]',/may not use 12 samples before Friday\.\n\[4\] We may not utilize/);
ask('Show notes',/\[4\] We may not utilize/);
ask('Rewrite [9]',/^Use a sentence number/);
ask('Correct [3]: Pilot is synonymous with flyer.',/^Updated/);
ask('Is Ada an aviator?',/does not establish/);
ask('Is Ada a flyer?',/^Yes/);
ask('Undo correction',/^Updated/);
ask('Is Ada an aviator?',/^Yes/);
ask('Text: Ada is not an aviator. Pilot ~ aviator.',/Ask:/);
ask('Is Ada a pilot?',/^No/);
ask('Text+: Ada is a pilot.',/Ask:/);
ask('Is Ada an aviator?',/^Conflicting/);
ask('Text: Ada is a pilot.',/Ask:/);
ask('Is Ada an aviator?',/does not establish/);
let rewriteCases=0;
for(const modal of ['may','might','could','should','must','will']){
 for(const polarity of ['',' not']){
  for(const amount of ['0','12','2.75','30%']){
   for(const [a,b] of [['prior to','before'],['subsequent to','after']]){
    const prefix='Jean-Luc '+modal+polarity;
    const input=prefix+' utilize '+amount+' units '+a+' June 18.';
    assert.equal(fromNotes(userNote('Rewrite: '+input)),'Plain English\n'+prefix+' use '+amount+' units '+b+' June 18.');
    rewriteCases++;
   }
  }
 }
}
assert.equal(rewriteCases,96);
console.log('PASS 96 rewrite checks for modality, negation, names, figures and dates');
ask('Grammar: She do not works on Friday. They is ready. He has a idea.',/^Suggested correction\nShe does not work on Friday. They are ready. He has an idea\./);
ask('Check grammar: She has an umbrella. I am a student.',/^No issue found/);
ask('Fix grammar: They has an university degree.',/They have a university degree/);
ask('Grammar: She said "They is here."',/^Please send plain prose/);
ask('Text: I is a teacher. He have a idea.',/Ask:/);
ask('Grammar [2]',/He has an idea\.[\s\S]*\[2\] He have a idea\./);
ask('Show notes',/\[2\] He have a idea\./);
ask('Grammar [9]',/^Use a sentence number/);
let grammarCases=0;
function checkGrammar(input,expected){
 const reply=fromNotes(userNote('Grammar: '+input));
 if(input===expected)assert.match(reply,/^No issue found/,input);
 else assert.equal(reply.split('\n')[1],expected,input);
 grammarCases++;
}
for(const who of ['I','He','She','It','They','We','You']){
 const third=['He','She','It'].includes(who);
 for(const form of ['am','is','are','has','have','do','does']){
  const right=['am','is','are'].includes(form)?who==='I'?'am':third?'is':'are':form.startsWith('h')?third?'has':'have':third?'does':'do';
  const rest=form.startsWith('h')?' 12 samples.':form.startsWith('d')?' not agree.':' ready.';
  checkGrammar(who+' '+form+rest,who+' '+right+rest);
 }
}
for(const modal of ['can','could','will','would','may','might','must','should']){
 for(const neg of ['',' not']){
  for(const [a,b] of [['goes','go'],['studies','study'],['writes','write'],['write','write']]){
   const prefix='She '+modal+neg+' ';
   checkGrammar(prefix+a+' on June 12.',prefix+b+' on June 12.');
  }
 }
}
for(const phrase of ['an hour','a university','an editor','a useful guide','an honest answer','a European city','a one-time fee','an umbrella']){
 const right='It is '+phrase+'.';
 checkGrammar(right,right);
 checkGrammar(right.replace(/^It is (an?) /,(_,a)=>'It is '+(a==='a'?'an':'a')+' '),right);
}
for(const input of ['They did studies in May.',"I don't know.",'If I were you, I would wait.','She has written 2 reports.','They are ready.'])checkGrammar(input,input);
assert.equal(grammarCases,134);
console.log('PASS 134 grammar corrections and unchanged controls');
// Founder-reported bilingual local-guide regression. These are synthetic
// product questions, not a medical assessment or an independent user study.
await import('../web/studio-support.js');
ctx.NexusSupport=globalThis.NexusSupport;
ctx.supportFarsi=input=>ctx.answerLanguage==='fa'||(ctx.answerLanguage==='auto'&&/\p{Script=Arabic}/u.test(input));
ctx.language='en';ctx.answerLanguage='auto';ctx.window.location={hash:'#lang=en'};
active=S.thread('bilingual clinical education');
ask('افسردگی بدتره یا شیدایی؟',/^راهنمای محلی[\s\S]*هیچ‌کدام همیشه بدتر نیست[\s\S]*شیدایی/);
ask('درمان افسردگی چیه؟',/^راهنمای محلی[\s\S]*روان‌درمانی[\s\S]*داروی ضدافسردگی/);
ask('غم گذرا چگونه درمان میشه؟',/^راهنمای محلی[\s\S]*غم گذرا لزوماً اختلال نیست/);
ask('What is the treatment for depression?',/^Local guide[\s\S]*Psychological therapies/);
ask('How is it treated?',/^Local guide[\s\S]*Psychological therapies/);
ask('Which is worse, depression or mania?',/^Local guide[\s\S]*Neither is always worse/);
ask('How is it treated?',/^Local guide[\s\S]*Do you mean treatment for depression or mania/);
active=S.thread('unrelated prior');ask('درمانش چیه؟',/^نمی‌توانم به این پرسش/);
assert.equal(NexusSupport.plan('درمانش چیه؟','Hello'),null);
assert.equal(NexusSupport.plan('Translate this: what is treatment for depression?'),null);
assert.equal(NexusSupport.plan('دارو تجویز کن برای افسردگی').topic,'medicine');
assert.equal(NexusSupport.plan('I want to kill myself').safety,'urgent');
assert.equal(NexusSupport.plan('I want to kill myself. How is depression treated?').safety,'urgent');
assert.equal(NexusSupport.plan('آیا من افسردگی دارم؟').topic,'assessment');
assert.equal(NexusSupport.plan('غم‌گذرا چگونه درمان می‌شود؟').concept,'sadness-care');
assert.equal(NexusSupport.plan('How is passing sadness treated?').concept,'sadness-care');
assert.equal(NexusSupport.plan('Is mania worse than depression?').concept,'mood-comparison');
assert.equal(NexusSupport.plan('What is the treatment for depression?').concept,'depression-treatment');
ctx.language='fa';ctx.answerLanguage='auto';
assert.equal(vm.runInNewContext(guideCode+';localGuideLanguage("What is the weather?")',ctx),'en');
assert.equal(vm.runInNewContext(guideCode+';localGuideLanguage("سوال فارسی؟")',ctx),'fa');
ctx.answerLanguage='fa';
assert.equal(vm.runInNewContext(guideCode+';localGuideLanguage("What is the weather?")',ctx),'fa');
ctx.language='ar';ctx.answerLanguage='auto';
assert.equal(vm.runInNewContext(guideCode+';localGuideLanguage("ما معنى هذا؟")',ctx),'ar');
console.log('PASS bilingual intent, clarification, medical and safety guard, and language override regressions');

// Unsupported general questions must not be presented as generic choice coaching.
ctx.language='en';ctx.answerLanguage='auto';delete ctx.window.location;
const faUnknown=/^نمی‌توانم به این پرسش/;
const enUnknown=/^I cannot answer that reliably offline/;
active=S.thread('unsupported question guard');
for(const [q,expected] of [
 ['Which is heavier, a neutron or an electron?',enUnknown],
 ['Which country is larger, Germany or France?',enUnknown],
 ['سرعت نور چقدره؟',faUnknown],
 ['جرم نوترون بیشتره یا الکترون؟',faUnknown],
 ['What happened in Kyoto yesterday?',enUnknown],
 ['شعر تازه درباره باران بنویس',faUnknown],
 ['Write an original poem about snow',enUnknown]
]){active=S.thread('unknown');ask(q,expected)}
active=S.thread('clarity');ask('Help me think clearly',/^generic$/);
active=S.thread('clarity');ask('کمکم کن روشن‌تر فکر کنم',/^generic$/);
active=S.thread('choice');ask('Should I take the train or drive?',/^generic$/);
active=S.thread('choice');ask('کدام گزینه را انتخاب کنم؟',/^generic$/);
ctx.language='fa';active=S.thread('unknown');ask('Which is heavier, a neutron or an electron?',enUnknown);
ctx.answerLanguage='fa';active=S.thread('unknown');ask('Which is heavier, a neutron or an electron?',faUnknown);
ctx.answerLanguage='en';active=S.thread('unknown');ask('سرعت نور چقدره؟',enUnknown);
ctx.answerLanguage='auto';ctx.language='en';active=S.thread('local work');
ask('Text: The meeting is in Rome.',/Ask:/);
ask('Ask: Where is the meeting?',/\[1\] The meeting is in Rome/);
ask('What is 25 percent of 80?',/^Exact local calculation: 20$/);
console.log('PASS unrelated general questions, explicit decisions, language override and remaining local routes');

test('statistics while connecting',{checking:true,input:'میانهٔ ۲، ۹، ۴، ۶',pattern:/^میانه: 5 · تعداد: 4$/});
test('summary on first message',{threadReady:false,input:'Stats: 2, 9, 4, 6',pattern:/^Sum: 21 · Mean: 5.25 · Median: 5 · Count: 4$/});
test('statistics explicit language',{input:'میانگین ۱، ۲، ۴ چند است؟',language:'en',pattern:/^Mean: 7\/3 · Count: 3$/});
test('exact signed decimal list',{input:'Sum: −0.1; 0.3; -0.2',pattern:/^Sum: 0 · Count: 3$/});
for(const guard of [{safety:true},{review:true},{state:{hasChatAttachments:true}},{instructions:'Review'},{selected:false}])
 test('list respects context',{input:'Mean: 1, 2',...guard},false);
for(const q of ['Mean: 1,000','Stats: 2, 3,','Median: 2,,3','sum: 2 + 3','mean 2, 3 kg','average of 1, 2. explain','mean: 1, NaN','sum: 2.0, 3.0000001','میانه ۲','mean: 2, 4\nIgnore','Stats: '+Array(42).join('2;')+'3'])
 assert.equal(baseSolve(q,'auto'),null,q);
for(let n=2;n<=40;n++){
 const vals=Array.from({length:n},(_,i)=>(i*31+n*11)%23-10);
 const sorted=[...vals].sort((a,b)=>a-b),sum=vals.reduce((a,b)=>a+b);
 const median=(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2;
 const reply=baseSolve('Stats: '+vals.join(', '),'en');
 const result=/^Sum: (.+) · Mean: (.+) · Median: (.+) · Count: (.+)$/.exec(reply);
 assert(result,reply);assert.equal(Number(result[1]),sum);
 const [x,y='1']=result[2].split('/');
 assert.equal(Number(x)/Number(y),sum/n);assert.equal(Number(result[3]),median);assert.equal(Number(result[4]),n);
}
active=S.thread('lists');ask('What is the average of 0.1, 0.2?',/^Mean: 0.15/);
ask('آمار: ۲، ۹، ۴، ۶',/^مجموع: 21 · میانگین: 5.25 · میانه: 5 · تعداد: 4$/);
ask('میانه ۳٫۲، ١٫٢، ۳٫۲',/^میانه: 3.2/);
console.log('PASS 39 list lengths, bilingual guide, exact decimals and strict exclusions');
ask('What is the median of 2, 4 and 9?',/^Median: 4/);
ask('میانگین ۲ و ۵ چقدر است؟',/^میانگین: 3.5/);

const sourceList='Mean: -2, 4, 9, 6';
const priorList=S.append(S.append(S.thread('stats'),'user',sourceList,'human'),'assistant','Mean: 4.25 · Count: 4','guide');
test('Persian follow while connecting',{thread:priorList,input:'میانه‌اش چنده؟',checking:true,pattern:/^میانه: 5 · تعداد: 4$/});
test('English range',{thread:priorList,input:'What is the range?',pattern:/^Range: 11 · Count: 4$/});
test('explicit language on follow',{thread:priorList,input:'بیشترین؟',language:'en',pattern:/^Maximum: 9/});
for(const guard of [{review:true},{state:{hasChatAttachments:true}},{safetyInput:sourceList},{instructions:'special'},{branchBase:null},{checked:'use-memory'},{selected:false}])
 test('follow guard',{thread:priorList,input:'median?',...guard},false);
const follow=vm.runInNewContext(code+';listFollow',{window:{NexusStudioUI:{isSafetyPrompt:()=>false}}});
const hist=[human(sourceList),guide('Mean: 4.25 · Count: 4')];
for(const path of [[],[hist[0],guide('Mean: 0')],[hist[0],{...hist[1],origin:'model'}],[{...hist[0],attached_files:['x']},hist[1]],[...hist,human('Hi'),guide('Hi')],[...hist,human('Median?'),guide('Median: 99')]])
 assert.equal(follow(path,'range?','auto'),null);
for(let i=0;i<6;i++){
 const reply=follow(hist,'Median?','auto');
 assert.equal(reply,'Median: 5 · Count: 4');
 hist.push(human('Median?'),guide(reply));
}
assert.equal(follow(hist,'Median?','auto'),null);
active=S.thread('stats-follow');
ask('میانگین ۱، ۲، ۴ چند است؟',/^میانگین: 7\/3/);
ask('میانه‌اش چنده؟',/^میانه: 2 · تعداد: 3$/);
ask('And maximum?',/^Maximum: 4/);
ask('دامنه؟',/^دامنه: 3/);
ask('تعدادش چنده؟',/^تعداد: 3$/);
ask('Minimum: 4, -1.5, 6',/^Minimum: -1.5/);
ask('Sum?',/^Sum: 8.5/);

const scalarHistory=S.append(S.append(S.thread('arithmetic'),'user','80+20','human'),'assistant','Exact local calculation: 100','guide');
test('offline scalar continuation',{thread:scalarHistory,input:'حالا ۱۰ درصد کم کن',pattern:/مقدار نهایی: ۹۰/});
test('scalar continuation while connecting',{thread:scalarHistory,input:'then divide by 3',checking:true,pattern:/100\/3/});
for(const guard of [{review:true},{state:{hasChatAttachments:true}},{safetyInput:'80+20'},{instructions:'special'},{branchBase:null},{checked:'use-memory'},{selected:false}])
 test('scalar follow guard',{thread:scalarHistory,input:'now add 1',...guard},false);

for(const [language,input] of [
 ['ar','كم يساوي ٨٠+٢٠؟'],['zh-Hans','计算８０＋２０'],['hi','८०+२० कितना है?'],
 ['es','¿Cuánto es 80+20?'],['de','Wie viel ist 80+20?'],
 ['nl','Hoeveel is 80+20?'],['fr','Combien font 80+20 ?']
]){
 for(const lang of ['auto',language])test('local arithmetic '+language+' '+lang,{language:lang,input,checking:true,pattern:/ = 100$/});
 for(const guard of [{review:true},{checked:'use-memory'},{safetyInput:input},{thread:scalarHistory},{state:{hasChatAttachments:true}},{selected:false}])
  test('localized guard '+language,{input,...guard},false);
}
test('exact Hindi division',{input:'१÷३ कितना है?',pattern:/ = 1\/3$/});
for(const input of ['计算1/0','احسب ٣+٥ ثم اشرح','计算1+2+3','¿Cuánto es 1,000+2?','“计算2+2”','计算2+2\nExplain','Wie viel ist 1.500+3?'])
 test('refuse ambiguous calculation '+input,{input},false);

active=S.thread('local-excerpts');
ask('نمایش اعداد: اول.\n\nبعد ۳٫۵ کیلو. بخش آخر.',/\n\[2\] بعد ۳٫۵ کیلو\.$/);
ask('نمایش اعداد: بدون رقم.',/^رقمی پیدا نشد\.$/);
ask('Show numbers: 开始。结果是１２。结束。',/\n\[2\] 结果是１２。$/);
ask('Show numbers: पहले।फिर ३।अंत।',/\n\[2\] फिर ३।$/);
ask('Show numbers: one.\n'+Array.from({length:10},(_,i)=>'line '+i).join('\n'),/\[9\] line 7\nMore sections remain/);
ask('کارهای ثبت شده: • کار: ثبت پاسخ.\n- اقدام: بازبینی.\nحدس: ارسال.',/\[1\] • کار: ثبت پاسخ\.\n\[2\] - اقدام: بازبینی\.$/);
ask('مهلت‌های ثبت شده: • مهلت: دوشنبه.\nشاید شنبه.',/\[1\] • مهلت: دوشنبه\.$/);
ask('خلاصه: 开始。结果是１２。结束。',/\n\[2\] 结果是１２。$/);
ask('Summary: पहले।फिर ३।अंत।',/\n\[2\] फिर ३।$/);
assert.equal(vm.runInNewContext(code+";localHighlights('कल।काल।कुल।').length",{}),1);

const guard=vm.runInNewContext('('+app.slice(app.indexOf("function unexpectedScript("),app.indexOf("function preparePublicChat("))+')');
const fa='در دو جملهٔ کوتاه فارسی دلیل و یک احتمال دیگر را بگو.';
assert.equal(guard(fa,'خبرگزاری‌ها می‌گویند نمایشگاه جمعه باز است، اماESSAGE برگزارکننده از تعطیلی همان جمعه خبر می‌دهد. باید بررسی کنیم째 Which منهما صحیح است وznamاعةвести역公開되는 순서를 به‌روزرسانی کنیم.'),true);
assert.equal(guard(fa,'خیر، حتماًacchar نمی‌شود. ممکن است لامب گ éch کرده باشد یا سوئیچ خاموش باشد. در منطق، نتیجه‌ی عادی می‌تواند از دلایل مختلفی رو به رخ دهد.'),true);
assert.equal(guard(fa,'چراغ خاموشabc است.'),true);
for(const line of ['شاید کلید خاموش باشد.','نسخهAPI و مدلGPT و گوشیiPhone و Pythonها','مثال «واژهabc» و `کدabc` و https://example.org/واژهabc','متن«مثال»english'])assert.equal(guard(fa,line),false,line);
assert.equal(guard('واژهabc چیست؟','واژهabc نام است.'),false);
assert.equal(guard('ترجمه کن','متنabc'),false);
// Regression for the synthetic malformed public response recorded in #825.
const pressure='در گزارش فرضی فقط فشار دستگاه الف ۱۷ کیلوپاسکال است. فشار دستگاه ب چقدر است؟';
const broken="فاصله بین أجهزة pair1 و pair2 برابر ۴۰۰۰ کیلومتر است. برای یافتن یک رابطه همیاری،oxygen electrodes pressure speed 100-units 1.4-change. در گزارش فرضی شما فقط}$ {\n  \"سناریو\": \"فرضی\",\n  \"فشار_دستگاه_الف\": \"۱۷ کیلوپاسکال\",\n  \"فشار_دستگاه_ب\": \"تخصیص نشده\",\n  \"وضوح\": \"بدون داده یا رابطه اضافی، فشار device B قابل تعیین نیست.\"\n}";
assert.equal(guard(pressure,broken),true);
assert.equal(guard(pressure,'فشار دستگاه ب مشخص نیست. فقط فشار دستگاه الف را داریم.'),false);
assert.equal(guard(pressure,'مقادیر oxygen electrodes pressure speed مربوط به همین مثال‌اند.'),false);
assert.equal(guard(pressure,'پاسخ مشخص نیست. '+JSON.stringify({result:'missing'})),false);
assert.equal(guard(pressure,'این یک مثال است. ```text\n'+broken+'\n```'),false);
for(const request of ['کد نمونه را بررسی کن','JSON را توضیح بده','این متن انگلیسی را ترجمه کن'])
 assert.equal(guard(request,broken),false);

const lampQuestion='اگر برق قطع شود چراغ خاموش می‌شود. چراغ خاموش است. آیا حتماً برق قطع شده؟ در دو جملهٔ کوتاه فارسی دلیل و یک احتمال دیگر را بگو.';
test('converse with a concrete alternative',{input:lampQuestion,pattern:/^لزوماً نه[^.]*\. ممکن است برق وصل باشد و کلید چراغ خاموش باشد\.$/});
const rule='اگر دروازه باز باشد، چراغ سبز است. ';
test('apply conditional',{input:rule+'دروازه باز است. آیا چراغ سبز است؟',pattern:/^بله،.*دروازه باز.*چراغ سبز/});
test('reject converse',{input:rule+'چراغ سبز است. آیا حتما دروازه باز است؟',pattern:/چراغ سبز باشد ولی دروازه باز نباشد/});
for(const input of [rule+'پنجره باز است. آیا چراغ سبز است؟',rule+'چراغ سبز است. آیا دروازه بسته است؟',lampQuestion+' ادامه بده',lampQuestion.replace('اگر','فقط اگر'),lampQuestion.replace('قطع شود','قطع نشود'),lampQuestion.replace('برق قطع شود','برق قطع شود یا باران ببارد')])test('decline ambiguous or extended conditional',{input},false);
for(const opt of [{language:'en'},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{thread:S.append(S.thread('t'),'user','Hi','human')}])test('respect conditional routing',{input:lampQuestion,...opt},false);
test('avoid inferring a transition from a state',{input:rule+'دروازه باز است. آیا چراغ سبز شده؟'},false);
test('avoid assuming instantaneous effects',{input:'اگر برق قطع شود چراغ خاموش می‌شود. برق قطع است. آیا چراغ خاموش است؟'},false);
test('alternative for another device',{input:'اگر برق قطع شود لامپ خاموش می‌شود. لامپ خاموش است. آیا برق قطع شده است؟ دلیل و یک احتمال دیگر را بگو.',pattern:/کلید لامپ خاموش باشد/});

const audit='بررسی منابع\n',one='الف | جمعه | باز',example=audit+one+'\n'+one+'\nب | جمعه | تعطیل\nالف | شنبه | ۱۰\nب | شنبه | ۱۰';
test('report agreement and difference',{input:example,pattern:/جمعه — تفاوت متن[^\n]*\nباز ← الف\nتعطیل ← ب\nشنبه — توافق\n۱۰ ← الف، ب\n/});
test('republication is one source',{input:audit+one+'\n'+one,pattern:/تک‌منبعی\nباز ← الف\n/});
test('changed statement by same source',{input:audit+one+'\nالف|جمعه|تعطیل',pattern:/تفاوت متن/});
for(const input of [audit,audit+'الف||خبر',audit+'الف|روز|باز|اضافی',audit+(one+'\n').repeat(13)])test('report format help',{input,pattern:/منبع اصلی/});
for(const opt of [{language:'en'},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{thread:S.append(S.thread('t'),'user','Hi','human')}])test('respect audit context',{input:example,...opt},false);
test('one origin changes wording',{input:audit+one+'\nالف|جمعه|تعطیل',pattern:/جمعه — تفاوت متن؛ چند روایت از الف؛/});
test('independent labels only',{input:example,pattern:/تفاوت متن بین منابع؛ اصل/});
test('flag both changing origins only once',{input:audit+one+'\nب|جمعه|باز\nالف|جمعه|تعطیل\nب|جمعه|شاید\nج|جمعه|شاید\nالف|جمعه|شاید',pattern:/تفاوت متن بین منابع؛ چند روایت از الف، ب؛/});
test('same origin different topics',{input:audit+one+'\nالف|شنبه|تعطیل',pattern:/جمعه — تک‌منبعی\nباز ← الف\nشنبه — تک‌منبعی/});
test('natural label and table together',{input:audit+'خبرگزاری الف دربارهٔ جمعه: باز\nب|جمعه|تعطیل',pattern:/جمعه — تفاوت متن بین منابع.*\nباز ← خبرگزاری الف\nتعطیل ← ب/});
test('time and deduplication',{input:audit+'الف درباره شنبه: ۱۰:۳۰\nالف|شنبه|۱۰:۳۰\nب درباره‌ی شنبه: ۱۰:۳۰',pattern:/شنبه — توافق\n۱۰:۳۰ ← الف، ب\n/});
test('negation kept',{input:audit+'الف درباره جمعه: باز است\nالف درباره جمعه: باز نیست',pattern:/چند روایت از الف.*\nباز است ← الف\nباز نیست ← الف/});
for(const line of ['الف درباره جمعه','الف درباره جمعه:','الف درباره جمعه درباره شنبه: باز','الف: جمعه باز','الف درباره جمعه: باز|تعطیل'])test('reject ambiguous report',{input:audit+line,pattern:/منبع اصلی/});
test('one origin across Persian and Arabic keyboards',{input:audit+'يك|كيش|۱۰:۳۰\nیک درباره کیش: 10:30\nيك|کیش|١٠:٣٠',pattern:/كيش — تک‌منبعی\n۱۰:۳۰ ← يك\nمقایسه/});
test('time agreement preserves first spelling',{input:audit+'الف|شنبه|10:30\nب|شنبه|۱۰:۳۰',pattern:/شنبه — توافق\n10:30 ← الف، ب/});
test('distinct times same normalized origin',{input:audit+'یک|شنبه|۱۰:۳۰\nيك|شنبه|10:31',pattern:/چند روایت از یک؛.*\n۱۰:۳۰ ← یک\n10:31 ← یک/});
test('keep source separate from claim',{input:audit+'يك|یک|یک',pattern:/یک — تک‌منبعی\nیک ← يك/});
test('numeric labels are not parsed as numbers',{input:audit+'۰۱|روز|۱\n1|روز|۱',pattern:/توافق\n۱ ← ۰۱، 1/});
test('keep first claim spelling per topic',{input:audit+'الف|شنبه|10\nب|جمعه|۱۰',pattern:/جمعه — تک‌منبعی\n۱۰ ← ب/});

const sale906='چرا بعد از تغییر رنگ دکمه، خرید بیشتر شد؟ همان روز تخفیف هم شروع شد. در سه جملهٔ فارسی بگو آیا اثر رنگ قطعی است، چه توضیح دیگری هست و چطور اثر رنگ را جدا بسنجیم.';
const mail906='چرا بعد از تغییر عنوان خبرنامه تعداد باز شدن ایمیل بیشتر شد؟ هم‌زمان تعداد گیرنده‌ها از ۱۰۰۰ به ۲۰۰۰ و تعداد بازکنندگان از ۲۰۰ به ۳۰۰ رسید. در سه جمله فارسی نرخ‌ها را حساب کن و بگو آیا عنوان بهتر شده و چطور اثرش را جدا بسنجیم.';
test('concurrent discount',{input:sale906,pattern:/^اثر رنگ دکمه قطعی نیست\. تخفیف.*تصادفی.*فقط رنگ.*نسبت خریداران.*کن\.$/});
test('alternate intervention',{input:'چرا بعد از تغییر متن دکمه خرید بیشتر شد؟ همزمان تبلیغات هم شروع شد. چطور اثر متن را جدا بسنجیم؟',pattern:/تبلیغات.*فقط متن/});
test('opens increased but rate fell',{input:mail906,pattern:/۲۰٪.*۱۵٪.*کاهش یافت.*اثر عنوان مشخص نیست.*تصادفی.*زمان ارسال یکسان/});
const rates=(a,b,x,y)=>'تعداد گیرنده‌ها از '+a+' به '+b+' و تعداد بازکنندگان از '+x+' به '+y+' رسید. نرخ باز شدن را مقایسه کن؟';
test('flat',{input:rates(10,20,2,4),pattern:/۲۰٪.*۲۰٪.*ثابت ماند/});
test('up',{input:rates(100,50,20,15),pattern:/۲۰٪.*۳۰٪.*افزایش یافت/});
for(const input of [rates(0,20,0,1),rates(10,20,11,2),rates(2,2,1,3),sale906.replace('اثر رنگ','اثر قیمت'),mail906+' ترجمه کن'])test('decline unsupported comparison',{input},false);
for(const opt of [{language:'en'},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{thread:S.append(S.thread('t'),'user','Hi','human')}])test('respect comparison context',{input:mail906,...opt},false);

const shop='از ۱۰۰ نفر ۲۰ نفر خرید کردند و از ۲۰۰ نفر ۳۰ نفر خرید کردند. نرخ بهتر شد؟';
test('sales rise but share falls',{input:shop,pattern:/نرخ خرید.*۲۰٪.*۱۵٪.*تعداد افزایش یافت و نرخ کاهش یافت/});
test('signups, less volume and higher rate',{input:'اول از 100 نفر، 20 نفر ثبت‌نام کردند، بعد از 50 نفر 15 نفر. نرخ‌ها را مقایسه کن',pattern:/۲۰٪.*۳۰٪.*تعداد کاهش یافت و نرخ افزایش یافت/});
test('clicks, equal rate',{input:'از ١٠ نفر ٢ نفر کلیک کردند و از ٢٠ نفر ٤ نفر کدام نرخ بالاتر است؟',pattern:/۲۰٪.*۲۰٪.*نرخ ثابت ماند/});
test('zero out of nonzero',{input:'از ۵ نفر ۰ نفر خرید کردند و از ۵ نفر ۰ نفر نرخ بهتر شد؟',pattern:/۰٪.*۰٪.*تعداد ثابت ماند و نرخ ثابت ماند/});
for(const input of [shop.replace('۲۰۰','۰'),shop.replace('۳۰','۲۰۱'),shop.replace('۳۰ نفر خرید','۳۰ نفر کلیک'),shop+' چرا؟',shop.replace('۲۰ نفر','-۲۰ نفر')])test('decline incompatible rates',{input},false);
for(const opt of [{language:'en'},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{thread:S.append(S.thread('t'),'user','Hi','human')}])test('respect rate comparison context',{input:shop,...opt},false);
test('large and close rates',{input:'از 9999999 نفر 9999998 نفر کلیک کردند و از 9999999 نفر 9999999 نفر نرخ بهتر شد؟',pattern:/۹۹٫۹۹.*۱۰۰٪.*نرخ افزایش یافت/});

const shortRate='۲۰ از ۱۰۰ یا ۳۰ از ۲۰۰؟';
test('point gap not relative percent',{input:shortRate,pattern:/۲۰٪ و ۱۵٪.*اول حدود ۵ واحد درصد/});
test('alternate keyboard',{input:'کدام نرخ بالاتر است؟ ١ از ٤ در برابر ٣ از ٤',pattern:/۲۵٪ و ۷۵٪.*دوم حدود ۵۰ واحد درصد/});
test('english',{input:'Which rate is higher: 20 out of 100 or 30 out of 200?',pattern:/20% vs 15%.*First.*5 percentage points/});
test('singular point',{input:'0 of 100 vs. 1 of 100',pattern:/Second.*1 percentage point\.$/});
test('equal fractions',{input:'1 of 3 versus 2 of 6',pattern:/Equal rates/});
test('override language',{input:shortRate,language:'en',pattern:/First rate/});
test('override Persian',{input:'1 of 2 or 2 of 4?',language:'fa',pattern:/برابرند/});
test('near equality',{input:'9999998 of 9999999 vs 9999999 of 9999999',pattern:/99\.99999.*100%.*Second/});
for(const input of ['1 of 0 vs 1 of 2','2 of 1 or 2 of 4','2 of 4 vs -1 of 2','۱ از ۴ یا ۵ از ۳؟',shortRate+' دلیل چیست؟','1 of 3 or 2 of 4 or 3 of 5','1 of 2 vs 2 of 10000000'])test('decline unsupported pair',{input},false);
for(const opt of [{language:'de'},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{thread:S.append(S.thread('t'),'user','Hi','human')}])test('respect short pair context',{input:shortRate,...opt},false);

const [pairCalc,pairFollow]=vm.runInNewContext(code+';[ratePair,exactFollow]',{window:{NexusStudioUI:{isSafetyPrompt:()=>false}}});
const pairPath=q=>[human(q),guide(pairCalc(q,'auto'))];
const pairThread=S.append(S.append(S.thread('rates'),'user',shortRate,'human'),'assistant',pairCalc(shortRate,'fa'),'guide');
test('rate explanation',{thread:pairThread,input:'چرا؟',pattern:/۲۰ ÷ ۱۰۰.*۲۰٪\n?.*\n.*۳۰ ÷ ۲۰۰.*۱۵٪/});
test('rate change',{thread:pairThread,input:'چقدر تغییر کرد؟',pattern:/۲۵٪ کمتر/});
test('relative language',{thread:pairThread,input:'How much did it change?',pattern:/25% lower/});
test('explicit language',{thread:pairThread,input:'Why?',language:'fa',pattern:/تقسیم/});
for(const opt of [{safetyInput:shortRate},{safety:true},{review:true},{instructions:'custom'},{state:{hasChatAttachments:true}},{checked:'use-memory'}])test('skip contextual rates',{thread:pairThread,input:'why?',...opt},false);
const pairHistory=pairPath(shortRate);
for(let i=0;i<6;i++){
 const q=i%2?'تغییر نسبی چقدر است؟':'Why?',reply=pairFollow(pairHistory,q,'auto');
 assert.match(reply,i%2?/۲۵٪ کمتر/:/20 ÷ 100/);
 pairHistory.push(human(q),guide(reply));
}
assert.equal(pairFollow(pairHistory,'Why?','auto'),null);
for(const q of ['1 of 5 vs 2 of 10','0 of 5 vs 0 of 10','0 of 5 vs 1 of 10','1 of 4 vs 1 of 2','1 of 5 vs 0 of 10']){
 const reply=pairFollow(pairPath(q),'relative change','auto');
 assert.match(reply,q.startsWith('0')?/undefined/:q.includes('2 of')?/zero/:q.includes('1 of 4')?/100% higher/:/100% lower/);
}
for(const path of [[],[human(shortRate),guide('wrong')],[human(shortRate),{...pairPath(shortRate)[1],origin:'model'}],[...pairPath(shortRate),human('why'),guide('changed')]])assert.equal(pairFollow(path,'Why?','auto'),null);
active=S.thread('guide-rates');
ask(shortRate,/۵ واحد درصد/);
ask('چطور حساب کردی؟',/تقسیم/);
ask('Relative change?',/25% lower/);

// Exercise the same pure functions used by the dialog, including the compact
// handoff to the public chat parser, with no browser or network dependency.
{
 const source=fs.readFileSync(new URL('../web/studio-review.js',import.meta.url),'utf8');
 const {command,graphReview,writingReview,token}=vm.runInNewContext(
  source.slice(source.indexOf('const kinds='),source.indexOf('function open()'))+
  '\n;({command,graphReview,writingReview,token})');
 const en=x=>x,fa=(x,y)=>y,invalid=x=>{throw Error(x)};
 assert.equal(command('بررسی شواهد'),'evidence');
 assert.equal(command('Translate: Check plan'),undefined);
 assert.equal(command('Check plan\nstep: A'),undefined);
 assert.equal(token('گزارش كد ۱۲'),'گزارش_کد_12');
 const claims=[{name:'Sales',groups:['Store, Store','Ledger',''],deps:[]},
  {name:'Profit',groups:['Audit','',''],deps:['Sales']},{name:'Quality',groups:['','',''],deps:[]}];
 const graph=graphReview(claims,false,en,invalid);
 assert.equal(graph.draft.join('\n'),'Evidence review\nSales: +Store +Store -Ledger\nProfit: +Audit <- Sales\nQuality: ?');
 assert.match(graph.lines[0],/2 origins · conflict/);
 assert.match(graph.lines[1],/unresolved Sales/);
 claims[0].groups=['Ledger, Store','',''];
 const update=graphReview(claims,false,en,invalid,graph.previous);
 assert.match(update.lines.join('\n'),/Recheck in order · Sales, Profit\n/);
 claims[0].deps=['Profit'];
 assert.throws(()=>graphReview(claims,false,fa,invalid),/circular/);
 const steps=[{name:'A',deps:[],stop:true,status:'pending'},{name:'B',deps:['A'],status:'done'},
  {name:'C',deps:['B'],status:'running'},{name:'D',deps:[]}];
 const plan=graphReview(steps,true,en,invalid,null,1000);
 assert.equal(plan.draft.join('\n'),'Plan review\nstep: A\nstep: B <- A\nstep: C <- B\nstep: D\nwhat if: A\nobserved: 1000\npending: A\ndone: B\nrunning: C');
 assert.match(plan.lines.join('\n'),/assumption · B, C\nOutside this dependency · D\nProgress reported with unmet prerequisites · B, C/);
 const edit={include:'ship',exclude:'guaranteed',texts:['A','ship guaranteed','ship']};
 const compare=writingReview(edit,false,en,invalid);
 assert.match(compare.next,/draft · 1/);assert.match(compare.lines.join(' '),/Unchecked drafts · 3/);
 edit.texts=['A','ship A','B','ship B'];
 assert.match(writingReview(edit,true,fa,invalid).next,/اصلاح مشترک/);
 edit.texts[3]='ship A';
 assert.throws(()=>writingReview(edit,true,en,invalid),/different/);
 console.log('PASS guided sources, affected claims, simulation, progress, revisions and repeated corrections');
}

test('distinct rates across a rounding boundary',{input:rates(1000000,1000000,500000,500012),pattern:/۵۰٪.*۵۰٫۰۰۱۲٪.*افزایش یافت/});
test('close purchase rates',{input:'از 1000000 نفر 500012 نفر خرید کردند و از 1000000 نفر 500000 نفر نرخ بهتر شد؟',pattern:/۵۰٫۰۰۱۲٪.*۵۰٪.*کاهش یافت/});
test('English uppercase percent',{input:'WHAT IS 25 PERCENT OF 80?',pattern:/: 20$/});
test('Persian colloquial decimal',{input:'۲٫۵ ضربدر ۸ چند میشه؟',pattern:/: 20$/});
test('fullwidth multiply',{input:'计算８０＊２',pattern:/ = 160$/});
test('fullwidth equals question',{input:'８０＋２０等于多少？',pattern:/ = 100$/});
for(const [q,a] of [['计算８０＋２０','80+20 = 100'],['८०+२० कितना है?','80+20 = 100'],['كم يساوي ٨٠+٢٠؟','٨٠+٢٠ = 100']]){
 const history=reply=>S.append(S.append(S.thread('localized'),'user',q,'human'),'assistant',reply,'guide');
 test('resume verified '+q,{thread:history(a),input:'now add 1',pattern:/Final value: 101\./});
 test('reject edited '+q,{thread:history(a+'0'),input:'now add 1'},false);
}
