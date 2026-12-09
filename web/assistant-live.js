'use strict';
const $=id=>document.getElementById(id);
const browserTools=globalThis.NexusPocket||null;
// The portable build marks itself explicitly; loading browser tools alone
// does not disable the local server or enabled online research routes.
const pocket=document.documentElement.dataset.execution==='offline'?browserTools:null;
let activeRequest=null;
async function request(path,payload){
 if(pocket){
  if(path==='/api/local')return pocket.run(payload.message,payload.history);
  throw Error('unavailable in pocket edition');
 }
 if(path==='/api/local'&&browserTools){
  const local=browserTools.browserFirst(payload.message,payload.history);
  if(local!==null)return local;
 }
 const controller=new AbortController();activeRequest=controller;
 try{
  return await browserTools.transport(fetch,path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store'},480000,controller);
 }finally{if(activeRequest===controller)activeRequest=null}

}
const locales={
 en:{local:'Local workspace',modelLocal:'Optional model · verify daemon isolation',draft:'Model draft · no tool execution',preview:'Suggested plan · not executed',clarification:'Question',heading:'What would you like to work on?',description:'Run local analysis, make a report or create a document. Use simple requests for local tools. An optional configured model can draft answers and preview plans.',report:'Data report',document:'Create document',analyze:'Analyze numbers',clear:'Clear',send:'Send',notice:'Temporary session. Up to eight recent turns stay in this tab; the optional model receives selected context only. Clear resets context.',placeholder:'Report: 10, 20, 30',message:'Message',conversation:'Conversation',busy:'Working locally…',failure:'Could not complete the request. Use an example or check the local core.',complete:'Completed local steps',download:'Download file',count:'Count',min:'Minimum',max:'Maximum',mean:'Mean',examples:{report:'Report: 10, 20, 30',document:'Document: Write your text here.',analyze:'Analyze: 10, 20, 30'}},
 fa:{local:'محیط محلی',modelLocal:'مدل اختیاری · جداسازی شبکهٔ مدل را بررسی کن',draft:'پاسخ پیشنهادی مدل · بدون اجرای ابزار',preview:'برنامهٔ پیشنهادی · اجرا نشده',clarification:'پرسش',heading:'چه کاری انجام دهیم؟',description:'داده‌ها را تحلیل کن یا سند و گزارش بساز. درخواست ساده بنویس. مدل اختیاریِ پیکربندی‌شده می‌تواند پاسخ پیشنهادی و پیش‌نمایش برنامه تولید کند.',report:'گزارش داده',document:'ساخت سند',analyze:'تحلیل اعداد',clear:'پاک‌کردن',send:'ارسال',notice:'نشست موقت است؛ تا هشت نوبت در همین برگه می‌ماند و فقط زمینهٔ انتخاب‌شده به مدل اختیاری می‌رسد. پاک‌کردن، زمینه را بازنشانی می‌کند.',placeholder:'گزارش: ۱۰، ۲۰، ۳۰',message:'پیام',conversation:'گفتگو',busy:'در حال پردازش محلی…',failure:'درخواست انجام نشد. از نمونه‌ها استفاده کن یا هستهٔ محلی را بررسی کن.',complete:'مراحل محلی تکمیل‌شده',download:'دانلود فایل',count:'تعداد',min:'کمینه',max:'بیشینه',mean:'میانگین',examples:{report:'گزارش: ۱۰، ۲۰، ۳۰',document:'سند: متن خود را اینجا بنویس.',analyze:'تحلیل: ۱۰، ۲۰، ۳۰'}}
};
let lang='en',epoch=0,busy=false,archiveBusy=false,modelEnabled=false,history=[];
let recoveryEnabled=false,scientificSearchEnabled=false,encyclopediaSearchEnabled=false,failureHints=[];
let inFlightDraft=null;
let pendingWork=null,answerPreferences={style:'standard',language:'auto'},answerFeedback=[],canRateAnswer=false;
function checkpointForSave(){
 const draft=$('message').value;
 if(draft.trim()){
  return {draft,summary:pendingWork?.draft===draft?pendingWork.summary:''};
 }
 return inFlightDraft||pendingWork;
}
function boundedSummary(value){
 if(typeof value!=='string')return '';
 let result='',bytes=0;
 for(const ch of value){const size=utf8.encode(ch).length;if(bytes+size>4096)break;result+=ch;bytes+=size}
 return result;
}
const failureIntents=new Set(['read_file','analyze_data','document_export','code_edit','music']);
const failureReasons=new Set(['missing_dependency_output','invalid_dependency','unsupported_dependency_output','report_too_large','input_mismatch','input_limit','invalid_number','patch_rejected','scientific_input_rejected','artifact_input_rejected','local_operation_rejected']);
function rememberFailures(result){
 if(!recoveryEnabled||result.kind!=='workflow'||!Array.isArray(result.diagnostics)||!Array.isArray(result.steps))return;
 for(const d of result.diagnostics){
  if(d.attempt!==1||!Number.isInteger(d.step)||!failureReasons.has(d.reason))continue;
  const step=result.steps.find(s=>s.index===d.step);
  if(step?.state==='failed'&&failureIntents.has(step.intent)){
   failureHints.push({intent:step.intent,reason:d.reason});
   if(failureHints.length>16)failureHints.shift();
  }
 }
}
function chatPayload(message){
 const payload=recoveryEnabled&&failureHints.length?{message,history,failure_hints:failureHints.slice()}:{message,history};
 const effective=NexusLiveMemory.effectivePreferences(answerPreferences,answerFeedback);
 if(modelEnabled&&(effective.style!=='standard'||effective.language!=='auto'))payload.answer_preferences=effective;
 return payload;
}
const memoryLabels={en:{'memory-label':'Project backup','memory-help':'Save recent context, project notes and one unfinished request in an encrypted file. No automatic storage or replay. Keep your passphrase separately.','project-label':'Project name','notes-label':'Project notes (local; shared only on explicit request)','pass-label':'Passphrase (12+ characters)','archive-save':'Save encrypted file','archive-open':'Open and replace context',saved:'Encrypted download requested.',opened:'Context restored. Previous outputs are not re-verified.',failed:'Could not save or open the archive. Check the file and passphrase.'},fa:{'memory-label':'پشتیبان پروژه','memory-help':'زمینهٔ اخیر، یادداشت پروژه و یک درخواست ناتمام را رمزگذاری و ذخیره کن. ذخیره یا اجرای مجدد خودکار ندارد. گذرواژه را جدا نگه دار.','project-label':'نام پروژه','notes-label':'یادداشت پروژه (محلی؛ ارسال فقط با درخواست صریح)','pass-label':'گذرواژه (حداقل ۱۲ نویسه)','archive-save':'ذخیرهٔ فایل رمزگذاری‌شده','archive-open':'بازکردن و جایگزینی زمینه',saved:'درخواست دانلود رمزگذاری‌شده ارسال شد.',opened:'زمینه بازیابی شد؛ خروجی‌های پیشین مجدداً اعتبارسنجی نشده‌اند.',failed:'ذخیره یا بازیابی انجام نشد. فایل و گذرواژه را بررسی کن.'}};
const utf8=new TextEncoder();
const historySize=turns=>turns.reduce((n,t)=>n+utf8.encode(t.content).length,0);
function remember(message,answer){
 // Keep complete pairs only; never retain artifact bytes or failed requests.
 if(!answer||utf8.encode(message).length>4096||utf8.encode(answer).length>4096)return;
 history.push({role:'user',content:message},{role:'assistant',content:answer});
 while(history.length>16||historySize(history)>16384)history.splice(0,2);
}
const t=()=>locales[lang];
function localize(){
 document.documentElement.lang=lang;
 document.documentElement.dir=lang==='fa'?'rtl':'ltr';
 for(const id of ['local','heading','description','clear','send','notice'])$(id).textContent=t()[id];
 $('local').textContent=pocket?(lang==='fa'?'ابزارهای آفلاین مرورگر · بدون مدل مولد':'Browser-only offline tools · no generative model'):modelEnabled?t().modelLocal:t().local;
 if(pocket){$('description').textContent=lang==='fa'?'بدون اینترنت داده‌ها را تحلیل و مقایسه کن یا سند متنی بساز. این نسخه مدل زبانی ندارد.':'Analyze and compare numeric datasets or create text documents without internet. This edition has no language model.';$('memory-panel').hidden=!globalThis.crypto?.subtle||!globalThis.crypto?.randomUUID}
 if(!pocket&&browserTools)$('notice').textContent+=' '+(lang==='fa'?'تحلیل عددی صریح در خود مرورگر اجرا می‌شود؛ سایر درخواست‌ها به سرور محلی می‌رسند.':'Explicit numeric analysis runs in your browser; other requests use the local server.');
 if(recoveryEnabled)$('notice').textContent+=' '+(lang==='fa'?'فقط نوع و علت خطاهای اخیر تا پاک‌کردن همین برگه نگه داشته می‌شود.':'Only recent error types and reasons stay in this tab until cleared.');
 if(encyclopediaSearchEnabled)$('notice').textContent+=' '+(lang==='fa'?'می‌توانی مستقیماً بخواهی موضوعی را در ویکی‌پدیا جست‌وجو کند؛ فقط عبارت جستجو ارسال می‌شود.':'Ask to search Wikipedia for a topic; only the search phrase is sent to Wikipedia.');
 if(scientificSearchEnabled)$('notice').textContent+=' '+(lang==='fa'?'برای جستجوی آنلاین، «جستجوی مقاله: موضوع» یا «جستجوی چکیده: موضوع» بنویس؛ فقط عبارت جستجو به Europe PMC ارسال می‌شود.':'For online research, type Search papers: topic or Search abstracts: topic; only the query is sent to Europe PMC.');
 if(scientificSearchEnabled||encyclopediaSearchEnabled)$('notice').textContent+=' '+(lang==='fa'?'«تحقیق: موضوع» منابع فعال را جستجو می‌کند و در صورت وجود مدل محلی، گزیده‌های عمومی را برای تحلیل به آن می‌فرستد.':'Research: topic searches enabled providers and, if a local model is configured, sends public excerpts to it for synthesis.');
 if(modelEnabled)$('notice').textContent+=' '+(lang==='fa'?'برای مقایسه، «مقایسه: پرسش» و در خطوط بعد «گزینه‌ها: الف | ب» و «ادعاها: ...» را بنویس.':'Compare: question, followed by Options: A | B and optional Claims: ... on separate lines.');
 $('source-panel').hidden=!modelEnabled;
 $('source-label').textContent=lang==='fa'?'پاسخ براساس منبع':'Answer from a source';
 $('source-help').textContent=lang==='fa'?'تا چهار گزیده را با --- در یک خط جدا کن. متن‌ها همراه پرسش به مدل می‌رسند؛ تطابق نقل‌قول بررسی می‌شود، نه صحت ادعا.':'Separate up to four excerpts with --- on its own line. Excerpts accompany the question to the configured model. Quotes are checked, not factual accuracy.';
 if(modelEnabled)$('source-help').textContent+=' '+(lang==='fa'?'برای مقایسه: «بازنگری شواهد: پرسش» و دو نسخه با === در یک خط جدا.':'To compare: Revise evidence: question, with two versions separated by === on its own line.');
 $('source-excerpt').setAttribute('aria-label',lang==='fa'?'گزیدهٔ منبع':'Source excerpt');
 for(const id of ['memory-label','memory-help','project-label','notes-label','pass-label','archive-save','archive-open'])$(id).textContent=memoryLabels[lang][id];
 $('memory-help').textContent+=' '+(lang==='fa'?'بازخورد صریح «پاسخ خیلی طولانی بود» یا «پاسخ خیلی کوتاه بود» به تنظیم طول پاسخ‌های بعدی کمک می‌کند.':'Explicit feedback such as “That answer was too long” or “That answer was too short” adapts future answer length.');
 $('memory-help').textContent+=' '+(lang==='fa'?'برای تنظیم سبک مدل بنویس «از این به بعد کوتاه جواب بده» یا «تنظیمات پاسخ را بازنشانی کن».':'Set model style by saying “Always answer briefly” or “Reset answer preferences”.');
 $('memory-help').textContent+=' '+(lang==='fa'?'«یادآوری: موضوع» یادداشت‌های مرتبط را محلی پیدا می‌کند. «با توجه به یادداشت‌های پروژه: پرسش» فقط بخش‌های مرتبط را برای تحلیل به مدل فعال می‌فرستد.':'Recall: topic finds related notes locally. Based on project notes: question sends only related notes to the configured model for analysis.');
 autoLabels();
 $('language').textContent=lang==='en'?'فارسی':'English';
 $('message').placeholder=t().placeholder;
 $('message').setAttribute('aria-label',t().message);
 $('log').setAttribute('aria-label',t().conversation);
 for(const b of document.querySelectorAll('[data-example]'))b.textContent=t()[b.dataset.example];
}
function append(text,kind){
 const div=document.createElement('div');div.className='message '+kind;div.dir='auto';div.textContent=text;
 $('log').append(div);return div;
}
function artifactButton(div,artifact){
 if(artifact.filename!=='document.html'||artifact.mime!=='text/html; charset=utf-8'||
 !Array.isArray(artifact.bytes)||artifact.bytes.length>250000||
 !artifact.bytes.every(b=>Number.isInteger(b)&&b>=0&&b<=255))return;
 const button=document.createElement('button');button.type='button';button.textContent=t().download+' · '+artifact.filename;
 button.onclick=()=>{
  const url=URL.createObjectURL(new Blob([Uint8Array.from(artifact.bytes)],{type:artifact.mime}));
  const link=document.createElement('a');link.href=url;link.download=artifact.filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 div.append(button);
}
function failureMessage(error){
 const fa=lang==='fa';
 switch(error?.message){
  case 'timeout':return fa?'مهلت دریافت پاسخ تمام شد؛ وضعیت اجرای سرور نامشخص است. ارسال مجدد خودکار انجام نشد.':'Response timed out; server completion is unknown. Nothing was automatically resent.';
  case 'connection':return fa?'ارتباط قطع شد؛ نتیجهٔ درخواست تأیید نشده است. ارسال مجدد خودکار انجام نشد.':'Connection interrupted; result unconfirmed. Nothing was automatically resent.';
  case 'invalid_response':return fa?'پاسخ سرور قابل خواندن نبود؛ نتیجه تأیید نشده است.':'Server response could not be read; result unconfirmed.';
  case 'missing_numeric_context':return fa?'داده‌های عددی لازم در زمینهٔ اخیر نیستند؛ اعداد موردنظر را مشخص کن.':'The numeric context is missing; provide the relevant numbers.';
  case 'model_not_configured':return fa?'مدل زبانی محلی پیکربندی نشده است؛ ابزارهای محلی همچنان قابل استفاده‌اند.':'No local language model is configured; local tools remain available.';
  case 'model_unavailable':return fa?'مدل زبانی در دسترس نیست؛ متن پیام محفوظ است.':'The language model is unavailable; your message is retained.';
  case 'grounding_unavailable':return fa?'تحلیل منبع انجام نشد؛ برای ارسال دوباره، منبع را بررسی کن.':'Source analysis failed; review the source before retrying.';
  case 'research_disabled':case 'encyclopedia_search_disabled':case 'scientific_search_disabled':
   return fa?'جست‌وجوی آنلاین برای این درخواست فعال نیست.':'Online search for this request is disabled.';
  case 'encyclopedia_search_unavailable':case 'scientific_search_unavailable':
   return fa?'منبع جست‌وجو در دسترس نیست؛ نتیجه‌ای تأیید نشده است.':'Search provider unavailable; no result was confirmed.';
  case 'input_limit':return fa?'حجم درخواست بیش از حد مجاز است؛ متن را کوتاه‌تر کن.':'The request exceeds the input limit; shorten it.';
  case 'invalid_request':return fa?'ورودی قابل پردازش نیست؛ قالب یا داده‌های درخواست را بررسی کن.':'The input could not be processed; check the request format or data.';
  case 'core_unavailable':return fa?'پردازش محلی انجام نشد؛ نتیجه تأیید نشده است.':'Local processing failed; the result is unconfirmed.';
  case 'comparison_unavailable':case 'group_statistics_unavailable':case 'scenario_analysis_unavailable':case 'weighted_comparison_unavailable':
   return fa?'تحلیل درخواستی در دسترس نیست؛ نتیجه‌ای تأیید نشده است.':'The requested analysis is unavailable; no result was confirmed.';
  default:return t().failure;
 }
}
function planInput(div,result){
 if(!Array.isArray(result.local_plan)||!['text','numbers'].includes(result.local_input_kind))return;
 let generation=epoch;
 const label=document.createElement('label');
 label.textContent=result.local_input_kind==='numbers'
  ?(lang==='fa'?'اعداد مورد تحلیل را وارد کن':'Enter the numbers to analyze')
  :(lang==='fa'?'متن مورد استفاده را وارد کن':'Enter the text to use');
 const input=document.createElement('textarea');input.dir='auto';input.maxLength=16000;
 label.append(input);div.append(label);
 const run=document.createElement('button');run.type='button';run.dataset.localRun='true';
 run.textContent=lang==='fa'?'اجرای محلی':'Run locally';
 div.append(run);
 run.onclick=async()=>{
  if(busy||archiveBusy||epoch!==generation||!input.value.trim())return;
  const body=input.value;
  const current=++epoch;
  busy=true;$('send').disabled=true;run.disabled=true;input.disabled=true;
  const pending=append(t().busy,'result');
  try{
   const output=await request('/api/execute-plan',{steps:result.local_plan,input:body});
   if(current!==epoch)return;
   if(output.kind!=='workflow'||output.summary?.all_planned_steps_succeeded!==true||typeof output.input_message!=='string')throw Error('incomplete');
   pending.remove();
   label.remove();run.remove();
   append(output.input_message,'user');
   const answer=show(output);remember(output.input_message,answer);scheduleAutosave();
  }catch(error){
   if(current===epoch){
    pending.remove();append(failureMessage(error),'error');
    // Keep the reviewed input and earlier conversation. Retry requires a click.
    generation=epoch;run.disabled=false;input.disabled=false;
   }
  }finally{busy=false;$('send').disabled=false;if(current===epoch)$('message').focus()}
 };
}
function showReview(review){
 if(!review||review.independent_verification!==false)return;
 const labels={
  no_blocking_findings:['Self-review: no blocking findings','خودنقدی: ایراد مسدودکننده شناسایی نشد'],
  unresolved_at_review_budget:['Self-review: unresolved findings remain','خودنقدی: ایرادهای حل‌نشده باقی مانده‌اند'],
  review_interrupted:['Self-review interrupted','خودنقدی ناتمام ماند'],
  review_unavailable:['Self-review unavailable','خودنقدی در دسترس نبود']
 };
 const label=labels[review.state]||['Self-review incomplete','خودنقدی ناقص است'];
 const notes=Array.isArray(review.findings)?review.findings.filter(f=>typeof f.note==='string').map(f=>'• '+f.note):[];
 const method=review.review_mode==='separate_model'
  ?(lang==='fa'?'بازبین: مدل دومِ پیکربندی‌شده':'Reviewer: configured second model')
  :(lang==='fa'?'بازبین: همان مدل':'Reviewer: same model');
 const rounds=Number.isInteger(review.reviewed_rounds)?'\n'+(lang==='fa'?'دورهای بازبینی تکمیل‌شده: ':'Completed review rounds: ')+review.reviewed_rounds:'';
 const budget=[1,3].includes(review.review_call_budget)?'\n'+(lang==='fa'?'سقف فراخوانی اضافی مدل برای بازبینی: ':'Additional review-call limit: ')+review.review_call_budget:'';
 const line=label[lang==='fa'?1:0]+'\n'+method+rounds+budget+'\n'+(lang==='fa'?'تعداد بازنگری: ':'Revisions: ')+review.revisions+'\n'+(lang==='fa'?'این ارزیابی، راستی‌آزمایی مستقل نیست.':'Not independent verification.');
 append([line,...notes].join('\n'),'result');
}
function showRecovery(recovery){
 if(!recovery||recovery.executed!==false)return '';
 const fa=lang==='fa';
 if(recovery.state==='unavailable'){
  append(fa?'پیشنهاد بازیابی در دسترس نبود؛ نتیجهٔ اصلی حفظ شد.':'Recovery advice unavailable; original result retained.','result');
  return '';
 }
 if(recovery.state!=='suggested'||typeof recovery.text!=='string')return '';
 const lines=[fa?'پیشنهاد اصلاحی مدل · اجرا نشده':'Model recovery suggestion · not executed',recovery.text];
 if(Array.isArray(recovery.steps)&&recovery.steps.length)lines.push(recovery.steps.map((s,i)=>(i+1)+'. '+s.intent).join('\n'));
 const text=lines.join('\n\n');
 append(text,'result');
 return text;
}
function show(result){
 if(result.kind==='scenario_analysis'&&result.decision_made===false&&result.independent_verification===false&&Array.isArray(result.report?.options)){
  const fa=lang==='fa',r=result.report;
  const lines=[fa?'تحلیل مشروط به داده‌های ورودی؛ پیش‌بینی قطعی نیست. مقدار بیشتر بهتر است.':'Conditional analysis of supplied inputs, not a forecast. Higher outcomes are better.'];
  for(const o of r.options)lines.push(o.label+' — '+(fa?'کمینه: ':'Worst: ')+o.worst+'; '+(fa?'بیشینه: ':'Best: ')+o.best+'; '+(fa?'حداکثر فاصله از بهترین نتیجه: ':'Maximum regret: ')+o.maximum_regret+' '+r.unit+(o.expected===null?'':'; '+(fa?'ارزش مورد انتظار: ':'Expected: ')+o.expected));
  lines.push((fa?'بهترین کمینه: ':'Best worst-case: ')+r.worst_case_leaders.join(' | '));
  lines.push((fa?'کمترین حداکثر پشیمانی: ':'Minimax regret: ')+r.minimax_regret_leaders.join(' | '));
  lines.push(r.expected_value_leaders===null?(fa?'احتمال‌ها داده نشده‌اند؛ ارزش مورد انتظار محاسبه نشد.':'Probabilities not supplied; expected value not calculated.'):(fa?'بیشترین ارزش مورد انتظار: ':'Highest expected value: ')+r.expected_value_leaders.join(' | '));
  append(lines.join('\n\n'),'result');return lines.join('\n\n');
 }
 if(result.kind==='weighted_comparison'&&result.decision_made===false&&result.independent_verification===false&&Array.isArray(result.report?.scores)){
  const fa=lang==='fa',r=result.report;
  const lines=[fa?'مقایسه وزنی بر اساس امتیازها و اولویت‌های واردشده؛ نه پیش‌بینی یا تصمیم نهایی.':'Weighted comparison using supplied scores and priorities; not a prediction or decision.'];
  for(const item of r.scores)lines.push(item.label+': '+Number(item.score).toFixed(2)+' / 10');
  lines.push((fa?'بالاترین امتیاز: ':'Highest score: ')+r.leaders.join(' | '));
  const changes=r.sensitivity.filter(s=>s.leaders_changed);
  lines.push(fa?'حساسیت به تغییر نسبی هر وزن به اندازهٔ ۲۰٪:':'Sensitivity to one-at-a-time relative weight changes of 20%:');
  if(!changes.length)lines.push(fa?'در سناریوهای آزموده‌شده گزینهٔ پیشرو تغییر نکرد.':'Leaders unchanged in tested scenarios.');
  for(const s of changes)lines.push(s.criterion+' ('+s.weight_change_percent+'%): '+s.leaders.join(' | '));
  append(lines.join('\n\n'),'result');
  return lines.join('\n\n');
 }
 // BEGIN ONLINE-ONLY RESEARCH RENDERERS
 const nextCheckLabel=code=>{
  const labels={
   examine_conflict:['Examine the conflicting relationships before relying on the draft.','پیش از اتکا به نتیجه، روابط متعارض را بررسی کن.'],
   recheck_changed_evidence:['Reassess the conclusions against the changed evidence.','نتیجه‌گیری را با توجه به شواهد تغییرکرده دوباره بررسی کن.'],
   check_evidence_coverage:['Check unsupported claims and relevant unused excerpts.','ادعاهای بدون پشتوانه و گزیده‌های مرتبطِ استفاده‌نشده را بررسی کن.'],
   verify_source_and_entailment:['Check source credibility and whether quotations actually support the claims.','اعتبار منبع و ارتباط معنایی نقل‌قول‌ها با ادعاها را بررسی کن.'],
   supply_decision_evidence:['Supply relevant facts or assumptions for the options.','واقعیت‌ها یا فرض‌های مرتبط با گزینه‌ها را مشخص کن.'],
   review_alternative_perspective:['Review the missing alternative perspective.','دیدگاه جایگزینِ بررسی‌نشده را مرور کن.'],
   check_decision_coverage:['Examine omitted links and relevant counterarguments; do not invent objections.','روابط بررسی‌نشده و استدلال‌های مخالفِ مرتبط را بررسی کن؛ مخالفت ساختگی ایجاد نکن.'],
   verify_decision_assumptions:['Verify the assumptions before choosing; the choice remains yours.','پیش از انتخاب، فرض‌ها را بررسی کن؛ انتخاب با توست.']
  };
  return Object.hasOwn(labels,code)?(lang==='fa'?'گام پیشنهادی بررسی: ':'Suggested next check: ')+labels[code][lang==='fa'?1:0]:null;
 };
 if(result.kind==='comparison_draft'&&result.decision_made===false&&result.independent_verification===false&&Array.isArray(result.report?.alternatives)){
  const fa=lang==='fa',claims=new Map((result.claims||[]).map(c=>[c.id,c.text]));
  const labels={supports:fa?'موافق':'Supports',challenges:fa?'مخالف':'Challenges',inconclusive:fa?'نامشخص':'Inconclusive'};
  const lines=[fa?'مقایسهٔ پیشنهادی؛ ادعاها تأیید نشده‌اند و تصمیمی گرفته نشده است.':'Proposed comparison; claims unverified; no decision made.'];
  for(const a of result.report.alternatives){
   lines.push(a.label);
   for(const link of a.proposed_links)lines.push((labels[link.relation]||labels.inconclusive)+': '+(claims.get(link.claim_id)||link.claim_id));
   if(a.missing_support_link)lines.push(fa?'رابطهٔ موافق پیشنهاد نشده است.':'No supporting link proposed.');
   if(a.missing_challenge_link)lines.push(fa?'رابطهٔ مخالف پیشنهاد نشده است.':'No challenging link proposed.');
   if(a.competing_links)lines.push(fa?'روابط موافق و مخالف هر دو پیشنهاد شده‌اند.':'Both supporting and challenging links proposed.');
  }
  const unlinked=result.report.unlinked_claim_ids||[];
  if(unlinked.length)lines.push((fa?'ادعاهای بدون رابطهٔ پیشنهادی: ':'Unlinked claims: ')+unlinked.map(id=>claims.get(id)||id).join(' | '));
  if(result.consultation_state==='compared'&&result.consultation){
   const report=result.consultation, options=new Map(result.report.alternatives.map(a=>[a.alternative_id,a.label]));
   lines.push(fa?'دو تحلیل پیشنهادی از یک مدل؛ استقلال و صحت تأیید نشده است.':'Two proposed analyses from one model; independence and accuracy unverified.');
   const depth=result.consultation_processing;
   if(depth?.required==='deep')lines.push(fa?'اختلاف استدلال‌ها نیازمند بررسی عمیق‌تر است.':'Disagreement requires deeper review.');
   else if(depth?.required==='checked')lines.push(fa?'این مقایسه نیازمند بررسی تکمیلی است.':'This comparison requires additional checking.');
   if(depth?.minimum_fits===false)lines.push(fa?'عمق لازم بررسی در این مسیر فراهم نیست؛ نتیجه موقت است.':'Required review depth is unavailable on this path; the result is provisional.');
   const lens=id=>id==='primary'?(fa?'تحلیل اول':'First analysis'):(fa?'تحلیل دوم':'Second analysis');
   for(const rel of report.relations||[]){
    lines.push((options.get(rel.alternative_id)||rel.alternative_id)+' — '+(claims.get(rel.claim_id)||rel.claim_id));
    for(const [key,label] of [['supporting_perspectives',labels.supports],['challenging_perspectives',labels.challenges],['inconclusive_perspectives',labels.inconclusive],['omitted_perspectives',fa?'بررسی‌نشده':'Omitted']]){
     if(Array.isArray(rel[key])&&rel[key].length)lines.push(label+': '+rel[key].map(lens).join(' | '));
    }
    if(rel.directional_disagreement)lines.push(fa?'اختلاف جهت استدلال؛ حل‌نشده.':'Directional disagreement; unresolved.');
   }
   if(report.unexamined_pairs)lines.push((fa?'روابط بررسی‌نشده در هر دو تحلیل: ':'Pairs omitted by both analyses: ')+report.unexamined_pairs);
   if(report.repeated_perspective_pairs?.length)lines.push(fa?'دو تحلیل روابط یکسانی پیشنهاد کرده‌اند؛ این تأیید مستقل نیست.':'Identical proposed relationships; not independent confirmation.');
   if(report.alternatives_without_proposed_challenge?.length)lines.push((fa?'گزینه‌های بدون رابطهٔ مخالف پیشنهادی: ':'Options without proposed challenge: ')+report.alternatives_without_proposed_challenge.map(id=>options.get(id)||id).join(' | '));
  }else if(result.consultation_state==='unavailable')lines.push(fa?'تحلیل دوم در دسترس نبود؛ مقایسهٔ نخست حفظ شد.':'Second analysis unavailable; first comparison retained.');
  const next=nextCheckLabel(result.next_check);if(next)lines.push(next);
  append(lines.join('\n\n'),'result');
  return null;
 }
 if(result.kind==='multi_research'&&result.independent_verification===false&&Array.isArray(result.providers)&&Array.isArray(result.batches)){
  const fa=lang==='fa';
  const labels={retrieved:fa?'بازیابی شد':'Retrieved',disabled:fa?'غیرفعال':'Disabled',unavailable:fa?'در دسترس نبود':'Unavailable'};
  const lines=[fa?'تحقیق چندمنبعی؛ اعتبار علمی تأیید نشده است.':'Multi-source research; factual validity unverified.',...result.providers.map(p=>p.provider+': '+(labels[p.state]||labels.unavailable))];
  if(result.providers.some(p=>p.state==='unavailable'))
   lines.push(fa?'پوشش منابع ناقص است؛ نتیجه را جامع تلقی نکن.':'Source coverage is incomplete; do not treat the result as comprehensive.');
  append(lines.join('\n'),'result');
  if(result.synthesis_state==='draft'&&result.synthesis?.kind==='grounded_draft'){
   show(result.synthesis);
   const div=append(fa?'منابع مورد استفاده در تحلیل':'Sources supplied to synthesis','result');
   for(const source of result.sources||[]){
    const item=document.createElement('p');item.dir='auto';item.textContent='['+source.id+'] '+source.label;
    try{
     const u=new URL(source.url);
     if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&
       ((['en.wikipedia.org','fa.wikipedia.org'].includes(u.hostname)&&u.pathname.startsWith('/wiki/'))||
        (u.hostname==='europepmc.org'&&/^\/article\/(?:MED\/[0-9]{1,12}|PMC\/PMC[0-9]{1,12}|PPR\/PPR[0-9]{1,12})$/.test(u.pathname)))){
      const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.textContent=fa?' منبع':' Source';item.append(a);
     }
    }catch{}
    div.append(item);
   }
  }else{
   append(fa?'تحلیل مستند تولید نشد؛ نتایج بازیابی‌شده در ادامه آمده‌اند.':'No grounded synthesis was generated; retrieved results follow.','result');
  }
  for(const batch of result.batches)if(['encyclopedia_search','scientific_search'].includes(batch.kind))show(batch);
  return null;
 }
 if(result.kind==='encyclopedia_search'&&result.independent_verification===false&&result.scope==='search_snippets_only'&&Array.isArray(result.results)&&result.results.length<=5){
  const fa=lang==='fa',host=result.provider;
  if(!['en.wikipedia.org','fa.wikipedia.org'].includes(host))throw Error('search provider');
  const div=append((fa?'نتایج جستجو در ویکی‌پدیا؛ فقط گزیده‌ها، نه متن کامل یا اطلاعات تأییدشده.':'Wikipedia search results; snippets only, not full text or verified facts.')+'\n'+result.retrieved_at,'result');
  if(!result.results.length)div.append(document.createTextNode('\n'+(fa?'نتیجه‌ای یافت نشد.':'No results found.')));
  for(const record of result.results){
   const item=document.createElement('p');item.dir='auto';item.textContent=[record.title,record.excerpt].filter(Boolean).join('\n');
   try{
    const u=new URL(record.url);
    if(u.protocol==='https:'&&u.hostname===host&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith('/wiki/')){
     const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.textContent=fa?' منبع':' Source';item.append(a);
    }
   }catch{}
   div.append(item);
  }
  return null;
 }
 if(result.kind==='scientific_search'&&result.independent_verification===false&&Array.isArray(result.articles)){
  const fa=lang==='fa';
  const lines=[fa?'نتایج کتاب‌شناختی Europe PMC؛ صحت علمی و داوری مقاله بررسی نشده است.':'Europe PMC bibliographic results; scientific validity and peer review not verified.',result.retrieved_at];
  if(!result.articles.length)lines.push(fa?'رکورد قابل نمایش یافت نشد.':'No displayable records found.');
  const div=append(lines.join('\n'),'result');
  for(const record of result.articles){
   const item=document.createElement('p');item.dir='auto';
   item.textContent=[record.title,record.authors,record.journal,record.publication_date||record.publication_year,record.publication_type,
    record.publication_status==='preprint_record'?(fa?'رکورد پیش‌چاپ؛ داوری تأیید نشده':'Preprint record; peer review unverified'):''].filter(Boolean).join('\n');
   if(typeof record.url==='string'&&/^https:\/\/europepmc\.org\/article\/(?:MED\/[0-9]{1,12}|PMC\/PMC[0-9]{1,12}|PPR\/PPR[0-9]{1,12})$/.test(record.url)){
    const a=document.createElement('a');a.href=record.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=fa?' منبع':' Source';item.append(a);
   }
   div.append(item);
   if(result.scope==='metadata_and_abstract_excerpts'){
    const details=document.createElement('details');
    const heading=document.createElement('summary');
    heading.textContent=fa?'چکیدهٔ بازیابی‌شده':'Retrieved abstract';
    const body=document.createElement('p');body.dir='auto';
    body.textContent=record.abstract_excerpt|| (fa?'چکیده در پاسخ منبع موجود نیست.':'No abstract returned by the source.');
    if(record.abstract_truncated)body.textContent+='\n'+(fa?'گزیده کوتاه شده است.':'Excerpt truncated.');
    details.append(heading,body);div.append(details);
   }
  }
  return null; // Retrieved metadata and abstracts are not auto-transmitted to the model or history.
 }
 if(result.kind==='grounded_draft'&&result.independent_verification===false&&Array.isArray(result.report?.claims)){
  const fa=lang==='fa',lines=[fa?'تحلیل پیشنهادی منبع؛ اعتبار ادعاها مستقلاً تأیید نشده است.':'Source-grounded draft; claims are not independently verified.'];
  const classes={observation:['Observation','مشاهده'],inference:['Inference','استنباط'],hypothesis:['Hypothesis','فرضیه'],uncertainty:['Uncertainty','عدم قطعیت'],unspecified:['Unspecified','نامشخص']};
  const relations={supports:['Supports','موافق'],contradicts:['Contradicts','مخالف'],context:['Context','زمینه'],unspecified:['Unspecified','نامشخص']};
  const label=(map,key)=>(map[key]||map.unspecified)[fa?1:0];
  const diagnostics=new Map((Array.isArray(result.evidence_diagnostic?.claims)?result.evidence_diagnostic.claims:[]).map(d=>[d.claim_index,d]));
  if(result.additional_review_performed===false&&result.processing_plan?.minimum_fits===false)
   lines.push(fa?'بررسی تکمیلی لازم انجام نشده است؛ نتیجه موقت است.':'Required additional review was not performed; this is provisional.');
  if(result.revision_scope==='user_supplied_versions_same_request'){
   if(result.revision_synthesis?.identical_input_reused===true)
    lines.push(fa?'دو ورودی یکسان‌اند؛ یک تحلیل اولیه در همین درخواست برای هر دو استفاده شد.':'Identical inputs; one initial synthesis was reused within this request.');
   else lines.push(fa?'مقایسهٔ دو نسخهٔ ارسالی؛ هر دو تحلیل در همین درخواست ساخته شده‌اند، نه از حافظه.':'Comparison of two supplied versions; both drafts were generated now, not recovered from history.');
   if(result.evidence_delta?.needs_resynthesis===true)lines.push(fa?'متن شواهد تغییر کرده است؛ بازنگری معنایی همچنان نیازمند بررسی است.':'Evidence text changed; semantic reconsideration remains unverified.');
   else if(result.evidence_delta?.needs_resynthesis===false)lines.push(fa?'تغییری در متن مقایسه‌شده شناسایی نشد.':'No change detected in the compared text.');
  }
  const repair=result.citation_repair?.state;
  if(repair==='structural_improvement')lines.push(fa?'استنادهای پیشنهادی تکمیل شدند؛ صحت معنایی همچنان تأیید نشده است.':'Proposed citations supplemented; semantic accuracy remains unverified.');
  else if(repair==='candidate_requires_review')lines.push(fa?'پیشنهاد اصلاح پذیرفته نشد؛ ممکن است نکتهٔ تازه‌ای نیازمند بررسی باشد.':'Repair candidate not accepted; possible new issues require review.');
  else if(repair==='repair_unavailable'||repair==='not_accepted')lines.push(fa?'اصلاح استناد کامل نشد؛ پیش‌نویس اولیه حفظ شد.':'Citation repair incomplete; initial draft retained.');
  for(const [index,claim] of result.report.claims.entries()){
   lines.push(claim.text);
   const flags=diagnostics.get(index)?.flags;
   if(Array.isArray(flags)){
    if(flags.includes('identical_quote_opposing_labels'))lines.push(fa?'یک نقل‌قول یکسان با برچسب‌های مخالف آمده است.':'Identical quotation has opposing proposed labels.');
    if(flags.includes('repeated_excerpt_across_sources'))lines.push(fa?'متن یکسان در چند منبع؛ استقلال منابع تأیید نشده است.':'Repeated excerpt across sources; independence unverified.');
    if(flags.includes('repeated_quote_across_distinct_excerpts'))lines.push(fa?'نقل‌قول یکسان در متن‌های متفاوت؛ استقلال شواهد تأیید نشده است.':'Identical quotation in distinct excerpts; independent corroboration is unverified.');
    if(flags.includes('observation_without_proposed_support'))lines.push(fa?'مشاهدهٔ پیشنهادی بدون شاهد موافق.':'Proposed observation lacks proposed supporting evidence.');
    if(flags.includes('no_directional_relation'))lines.push(fa?'استنادها رابطهٔ موافق یا مخالف مشخصی ندارند.':'Citations have no proposed supporting or opposing relation.');
   }
   lines.push((fa?'نوع پیشنهادی: ':'Proposed classification: ')+label(classes,claim.classification));
   if(claim.evidence_pattern==='mixed_relations_proposed')lines.push(fa?'تعارض پیشنهادی شواهد؛ نیازمند بررسی':'Possible conflicting evidence; review needed');
   if(claim.evidence_pattern==='contradiction_proposed')lines.push(fa?'شواهد مخالف پیشنهادی':'Proposed contrary evidence');
   lines.push(claim.status==='exact_quote_matched'?(fa?'نقل‌قول مطابق متن ارسالی':'Exact quote matched'):(fa?'بدون استناد':'No citation'));
   for(const cite of claim.citations)lines.push('['+cite.source_id+'] '+(fa?'رابطهٔ پیشنهادی: ':'Proposed relation: ')+label(relations,cite.relation)+' — “'+cite.quote+'”');
  }
  const next=nextCheckLabel(result.next_check);if(next)lines.push(next);
  append(lines.join('\n\n'),'result');
  return null; // No excerpt or grounded draft is added to conversational history.
 }
 // END ONLINE-ONLY RESEARCH RENDERERS
 if(result.context&&Number.isInteger(result.context.selected_turns)&&Number.isInteger(result.context.available_turns)){
  const info=result.context;
  append(lang==='fa'?'زمینهٔ انتخاب‌شده برای مدل: '+info.selected_turns+' از '+info.available_turns+' نوبت':'Selected model context: '+info.selected_turns+' of '+info.available_turns+' turns','result');
 }
 if(result.kind==='review_withheld'&&result.executed===false){
  const message=lang==='fa'?'پاسخ به‌دلیل ایراد حل‌نشده نمایش داده نشد.':'The draft was withheld because a blocking defect remained.';
  append(message,'result');showReview(result.review);return message;
 }
 if(result.kind==='model_draft'&&result.executed===false&&typeof result.text==='string'){
  const unresolved=result.review&&result.review.state!=='no_blocking_findings';
  const warning=unresolved?(lang==='fa'?'خودنقدی کامل نشده؛ پاسخ بررسی‌نشده است.':'Review incomplete; this answer has not been fully reviewed.')+'\n\n':'';
  const route=result.model_route?.slot==='coding'&&result.model_route.basis==='configured_specialization'
   ?(lang==='fa'?'مدل تخصصی کدنویسیِ پیکربندی‌شده · کیفیت مستقل سنجیده نشده':'Configured coding model · quality not independently assessed')+'\n':'';
  append(warning+route+t().draft+'\n\n'+result.text,'result');
  showReview(result.review);
  // Preserve disclosed limitations in subsequent context instead of silently
  // turning a conditional answer into an unconditional assertion.
  const limitations=result.review?.independent_verification===false&&Array.isArray(result.review.findings)
   ?result.review.findings.filter(f=>f.severity==='warning'&&typeof f.note==='string').map(f=>f.note):[];
  return 'Model draft (not executed): '+warning+result.text+(limitations.length?'\n\nSelf-review limitations (not independently verified):\n'+limitations.join('\n'):'')
 }
 if(result.kind==='clarification'&&typeof result.question==='string'){append(t().clarification+'\n'+result.question,'result');return 'Clarification: '+result.question}
 if(result.kind==='model_plan'&&Array.isArray(result.steps)){const plan=result.steps.map(s=>(s.index+1)+'. '+s.intent+' — '+s.state).join('\n');const div=append(t().preview+'\n'+plan,'result');planInput(div,result);const recovery=showRecovery(result.recovery);return 'Suggested plan (not executed): '+plan+(recovery?'\n\n'+recovery:'')}
 if(result.kind!=='workflow'||!Array.isArray(result.steps)||!result.summary)throw Error('response');
 const summary=result.summary,lines=[t().complete+': '+summary.succeeded+'/'+summary.total];
 if(result.semantic_route?.kind==='descriptive_statistics'&&typeof result.semantic_route.input==='string'){
  lines.push((lang==='fa'?'اعداد استفاده‌شده: ':'Numbers used: ')+result.semantic_route.input);
 }
 if(result.execution_engine==='browser_deterministic')lines.push(lang==='fa'?'محاسبهٔ قطعی در مرورگر؛ بدون مدل زبانی':'Deterministic browser execution; no language model');
 const artifacts=[];
 for(const s of result.steps){
  const o=s.output;
  if(!o){
   const fa=lang==='fa';
   const states={failed:fa?'ناموفق':'Failed',blocked_by_dependency:fa?'متوقف به علت وابستگی':'Blocked by dependency',unavailable:fa?'ابزار در دسترس نیست':'Unavailable',ready_for_review:fa?'نیازمند ورودی':'Needs input',waiting_for_dependencies:fa?'در انتظار پیش‌نیاز':'Waiting for prerequisites'};
   const label=Array.isArray(result.dataset_labels)?result.dataset_labels[s.index]:null;
   const state=states[s.state];
   if(state){
    let detail=(label||((fa?'مرحلهٔ ':'Step ')+(s.index+1)))+' — '+state;
    if(Array.isArray(s.depends_on)&&s.depends_on.length)detail+=' ('+(fa?'پیش‌نیازها: ':'Prerequisites: ')+s.depends_on.map(i=>i+1).join(', ')+')';
    lines.push(detail);
   }
   continue;
  }
  if(o.kind==='statistics'){
   const label=Array.isArray(result.dataset_labels)&&typeof result.dataset_labels[s.index]==='string'?result.dataset_labels[s.index]+'\n':'';
   lines.push(label+t().count+': '+o.count+'\n'+t().min+': '+o.min+'\n'+t().max+': '+o.max+'\n'+t().mean+': '+o.mean);
  }
  else if(o.kind==='text')lines.push(o.content);
  else if(o.kind==='artifact')artifacts.push(o.artifact);
 }
 const div=append(lines.join('\n\n'),'result');
 for(const a of artifacts)artifactButton(div,a);
 const recovery=showRecovery(result.recovery);
 return lines.join('\n\n')+(recovery?'\n\n'+recovery:'');
}
$('language').onclick=()=>{lang=lang==='en'?'fa':'en';localize()};
$('clear').onclick=()=>{epoch++;activeRequest?.abort();lockAutosave();inFlightDraft=null;history=[];failureHints=[];pendingWork=null;answerPreferences={style:'standard',language:'auto'};answerFeedback=[];canRateAnswer=false;$('source-excerpt').value='';$('source-panel').open=false;$('archive-pass').value='';$('archive-file').value='';$('project-title').value='Local project';$('project-notes').value='';$('memory-status').textContent='';$('log').replaceChildren();$('message').value='';$('intro').hidden=false};
// The single unfinished-work slot follows the user's current draft. An
// explicit edit or clear invalidates its old summary, not an in-flight turn.
function draftEdited(){
 if(pendingWork&&$('message').value!==pendingWork.draft)pendingWork=null;
 scheduleAutosave();
}
for(const b of document.querySelectorAll('[data-example]'))b.onclick=()=>{$('message').value=t().examples[b.dataset.example];$('message').focus();draftEdited()};
$('composer').onsubmit=async e=>{
 e.preventDefault();if(busy||archiveBusy)return;
 const message=$('message').value.trim();if(!message)return;
 // Submitting a different draft replaces the previous unfinished request.
 if(pendingWork&&pendingWork.draft!==message)pendingWork=null;
 const rating=NexusLiveMemory.feedbackRequest(message);
 if(rating){
  $('intro').hidden=true;$('message').value='';append(message,'user');
  if(!canRateAnswer){
   append(lang==='fa'?'ابتدا یک پاسخ جدید مدل دریافت کن؛ برای هر پاسخ فقط یک بازخورد ثبت می‌شود.':'Receive a new model answer first; only one rating per answer is recorded.','result');return;
  }
  canRateAnswer=false;
  answerFeedback=NexusLiveMemory.addFeedback(answerFeedback,rating);
  const effective=NexusLiveMemory.effectivePreferences(answerPreferences,answerFeedback);
  const styles={compact:lang==='fa'?'کوتاه':'brief',standard:lang==='fa'?'معمولی':'standard',detailed:lang==='fa'?'مفصل':'detailed'};
  append((lang==='fa'?'بازخورد ثبت شد. سبک مؤثر پاسخ‌های بعدی: ':'Feedback recorded. Effective style for future answers: ')+styles[effective.style],'result');
  scheduleAutosave();return;
 }
 const preference=NexusLiveMemory.preferenceRequest(message);
 if(preference){
  answerPreferences=NexusLiveMemory.preferences({...answerPreferences,...preference});
  if(Object.hasOwn(preference,'style'))answerFeedback=[];
  canRateAnswer=false;
  $('intro').hidden=true;$('message').value='';append(message,'user');
  const styles={compact:lang==='fa'?'کوتاه':'brief',standard:lang==='fa'?'معمولی':'standard',detailed:lang==='fa'?'مفصل':'detailed'};
  const languages={auto:lang==='fa'?'زبان پرسش':'question language',en:'English',fa:'فارسی',de:'Deutsch',es:'Español',fr:'Français',ar:'العربية',zh:'中文',ja:'日本語'};
  append((lang==='fa'?'ترجیحات پاسخ مدل تنظیم شد: ':'Model answer preferences set: ')+styles[answerPreferences.style]+' / '+languages[answerPreferences.language]+(lang==='fa'?'؛ درخواست صریح بعدی اولویت دارد.':'; explicit requests take priority.'),'result');
  scheduleAutosave();return;
 }
 canRateAnswer=false;
 let recall;
 try{recall=NexusLiveMemory.recallRequest(message)}catch{append(t().failure,'error');return}
 if(recall){
  if($('source-panel').open&&$('source-excerpt').value.trim()){
   append(lang==='fa'?'برای بازیابی یادداشت‌ها، ابتدا منبع دستی را ببند.':'Close the manual source before recalling project notes.','error');return;
  }
  let matches;
  try{matches=NexusLiveMemory.recall($('project-notes').value,recall.query)}
  catch{append(t().failure,'error');return}
  if(!matches.length||!recall.analyze||!modelEnabled){
   $('intro').hidden=true;$('message').value='';append(message,'user');
   const label=lang==='fa'?'یادداشت‌های مرتبط پروژه (محلی؛ تأیید مستقل نشده):':'Related project notes (local, unverified):';
   append(matches.length?label+'\n\n'+matches.join('\n\n'):(lang==='fa'?'یادداشت مرتبطی پیدا نشد.':'No related project notes found.'),'result');
   if(recall.analyze&&matches.length&&!modelEnabled)append(lang==='fa'?'مدل محلی در دسترس نیست؛ فقط یادداشت‌ها بازیابی شدند.':'No local model configured; retrieved notes only.','result');
   return;
  }
  // Existing grounded route verifies exact quotes and prevents automatic
  // addition of project notes to chat history. Escape separator ambiguity.
  if(matches.some(line=>line.trim()==='---')){
   append(t().failure,'error');return;
  }
  $('source-excerpt').value=matches.join('\n---\n');
  $('source-panel').open=true;
 }
 const excerpt=modelEnabled&&$('source-panel').open?$('source-excerpt').value.trim():'';
 $('source-excerpt').value='';$('source-panel').open=false;
 const current=++epoch;
 inFlightDraft=excerpt?null:{draft:message,summary:lang==='fa'?'نتیجهٔ درخواست تأیید نشده است.':'Request completion is unconfirmed.'};
 for(const field of $('log').querySelectorAll('textarea,button[data-local-run]'))field.disabled=true;
 busy=true;$('send').disabled=true;$('intro').hidden=true;$('message').value='';
 const submitted=append(message,'user');const pending=append(t().busy,'result');
 try{
  if(recovery?.unlocked)await flushAutosave();
  if(current!==epoch)return;
  const result=await request(excerpt?'/api/grounded':'/api/local',excerpt?{question:recall?.query||message,excerpt}:chatPayload(message));
  if(current!==epoch)return;
  pending.remove();const answer=show(result);
  canRateAnswer=!excerpt&&result.kind==='model_draft'&&typeof result.text==='string'&&!!result.text.trim();
  // A checkpoint never includes a private source excerpt or artifact bytes.
  if(!excerpt&&result.kind==='workflow'&&result.summary?.all_planned_steps_succeeded===false){
   pendingWork={draft:message,summary:boundedSummary(answer)};
  }else if(!excerpt&&['clarification','model_plan','review_withheld'].includes(result.kind)){
   pendingWork={draft:message,summary:boundedSummary(answer)};
  }else if(!excerpt&&pendingWork?.draft===message){pendingWork=null}
  if(excerpt){/* Keep prior context; never add source-derived text to history. */}else if(!['scientific_search','encyclopedia_search','multi_research','comparison_draft'].includes(result.kind)){rememberFailures(result);remember(message,answer)}
 }catch(error){if(current===epoch){
  pending.remove();const reason=failureMessage(error);append(reason,'error');
  // Restore the exact unsent/unconfirmed draft when the user has not started
  // typing another message. Source text stays in this tab, not checkpoints.
  if(!excerpt)pendingWork={draft:message,summary:reason};
  if(!$('message').value.trim()){
   $('message').value=message;submitted.remove();
   if(excerpt&&!recall&&!$('source-excerpt').value.trim()){
    $('source-excerpt').value=excerpt;
    // Keep source text locally editable, but require reopening the panel
    // before a later request can attach it again.
    $('source-panel').open=false;
    append(lang==='fa'?'متن منبع در پنل بسته محفوظ است؛ برای ارسال دوباره، پنل را باز کن.':'Source retained in the closed panel; reopen it explicitly to attach it again.','result');
   }
  }else if(excerpt){
   append(lang==='fa'?'منبع درخواست ناموفق به پیام جدید پیوست نشد؛ برای ارسال دوباره منبع را انتخاب کن.':'The failed source was not attached to your new draft; select the source again to retry.','result');
  }
  if(error?.message==='connection'||error?.message==='timeout')refreshStatus();
 }}
 finally{busy=false;$('send').disabled=false;if(current===epoch){
  inFlightDraft=null;
  // Save the settled result or recovered draft immediately when the user
  // has enabled encrypted autosave; do not rely on the debounce timer.
  if(recovery?.unlocked)void flushAutosave();
  $('message').focus()
 }}
};
function memoryBusy(value){
 archiveBusy=value;
 $('archive-save').disabled=$('archive-open').disabled=value;
 for(const id of ['autosave-enable','autosave-restore','autosave-erase'])$(id).disabled=value;
 $('send').disabled=value||busy;
}
async function memoryAction(action){
 if(busy||archiveBusy)return;
 const generation=epoch,pass=$('archive-pass').value;
 $('archive-pass').value='';$('memory-status').textContent='';
 memoryBusy(true);
 try{
  await action(pass,()=>generation===epoch);
 }catch{if(generation===epoch)$('memory-status').textContent=memoryLabels[lang].failed}
 finally{memoryBusy(false)}
}
$('archive-save').onclick=()=>memoryAction(async(pass,current)=>{
 const raw=await NexusLiveMemory.seal($('project-title').value,$('project-notes').value,history,pass,checkpointForSave(),answerPreferences,answerFeedback);
 if(!current())return;
 const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='nexus-project.nexus';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('memory-status').textContent=memoryLabels[lang].saved;
});
$('archive-open').onclick=()=>{if(!busy&&!archiveBusy)$('archive-file').click()};
$('archive-file').onchange=()=>{
 const file=$('archive-file').files?.[0];$('archive-file').value='';
 if(!file)return;
 memoryAction(async(pass,current)=>{
  if(file.size>NexusLiveMemory.MAX_FILE)throw Error('limit');
  const opened=await NexusLiveMemory.open(await file.text(),pass);
  if(!current())return;
  lockAutosave();restoreContext(opened);
  $('memory-status').textContent=memoryLabels[lang].opened+(pendingWork?(lang==='fa'?' درخواست ناتمام در کادر پیام بازیابی شد؛ خودکار اجرا نمی‌شود.':' Unfinished request restored to composer; nothing was replayed.'):'');
 });
};
let recovery=null,autoTimer=null,autoGeneration=0,autoSaving=null;
function autoLabels(){
 const fa=lang==='fa';
 $('autosave-controls').hidden=!globalThis.indexedDB||!globalThis.crypto?.subtle||!globalThis.crypto?.randomUUID;
 $('autosave-help').textContent=fa?'ذخیرهٔ رمزگذاری‌شده روی همین دستگاه، اختیاری است. از گذرواژهٔ بالا استفاده کن. بازیابی، گفتگوی فعلی را جایگزین می‌کند. پاک‌کردن گفتگو ذخیرهٔ رمزگذاری‌شده را قفل می‌کند؛ برای حذف آن دکمهٔ حذف را بزن.':'Optional encrypted device autosave. Use the passphrase above. Restore replaces current context. Clear locks the saved copy; Delete removes it.';
 $('autosave-enable').textContent=recovery?.unlocked?(fa?'قفل ذخیرهٔ خودکار':'Lock autosave'):(fa?'فعال‌سازی ذخیرهٔ خودکار':'Enable autosave');
 $('autosave-restore').textContent=fa?'بازیابی ذخیرهٔ دستگاه':'Restore saved session';
 $('autosave-erase').textContent=fa?'حذف ذخیرهٔ دستگاه':'Delete saved session';
}
function lockAutosave(){
 ++autoGeneration;clearTimeout(autoTimer);autoTimer=null;
 recovery?.lock();recovery=null;autoLabels();
 $('autosave-status').textContent=lang==='fa'?'ذخیرهٔ خودکار قفل است.':'Autosave locked.';
}
function autoArgs(){return [$('project-title').value,$('project-notes').value,history,checkpointForSave(),answerPreferences,answerFeedback]}
function scheduleAutosave(){
 if(!recovery?.unlocked)return;
 clearTimeout(autoTimer);
 autoTimer=setTimeout(()=>{autoTimer=null;void flushAutosave()},650);
}
async function flushAutosave(){
 if(!recovery?.unlocked)return;
 clearTimeout(autoTimer);autoTimer=null;
 const r=recovery,g=autoGeneration;
 // Serialize saves. A change during an in-progress save triggers a new snapshot.
 while(autoSaving){
  await autoSaving;
  if(g!==autoGeneration||!r.unlocked)return;
 }
 if(g!==autoGeneration||!r.unlocked)return;
 const task=(async()=>{
  try{
   await r.save(...autoArgs());
   if(g===autoGeneration)$('autosave-status').textContent=lang==='fa'?'آخرین تغییرات رمزگذاری و ذخیره شدند.':'Latest snapshot encrypted and saved.';
  }catch{
   if(g===autoGeneration){
    lockAutosave();
    $('autosave-status').textContent=lang==='fa'?'ذخیره ناموفق بود؛ نسخهٔ پیشین ممکن است باقی باشد.':'Save failed; an earlier encrypted copy may remain.';
   }
  }
 })();
 autoSaving=task;
 try{await task}finally{if(autoSaving===task)autoSaving=null}
}
function restoreContext(opened){
 epoch++;inFlightDraft=null;history=opened.history;failureHints=[];pendingWork=opened.checkpoint||null;answerPreferences=opened.preferences||{style:'standard',language:'auto'};answerFeedback=opened.feedback||[];canRateAnswer=false;
 $('source-excerpt').value='';$('source-panel').open=false;
 $('project-title').value=opened.title;$('project-notes').value=opened.notes;
 $('log').replaceChildren();$('message').value='';$('intro').hidden=history.length>0;
 for(const turn of history)append(turn.content,turn.role==='user'?'user':'result');
 if(pendingWork){
  $('message').value=pendingWork.draft;
  if(pendingWork.summary)append((lang==='fa'?'وضعیت ذخیره‌شده (تأیید مجدد نشده):':'Saved status (not re-verified):')+'\n'+pendingWork.summary,'result');
 }
}
$('autosave-enable').onclick=()=>{
 if(recovery?.unlocked){lockAutosave();return}
 memoryAction(async(pass,current)=>{
  const r=new NexusLiveMemory.Recovery();
  try{
   await r.create(pass,...autoArgs());
   if(!current()){r.lock();return}
   recovery=r;++autoGeneration;autoLabels();
   $('autosave-status').textContent=lang==='fa'?'ذخیرهٔ خودکار فعال شد.':'Encrypted autosave enabled.';
  }catch{
   r.lock();
   $('autosave-status').textContent=lang==='fa'?'فعال‌سازی انجام نشد. اگر ذخیره‌ای وجود دارد، ابتدا آن را بازیابی کن.':'Could not enable. If a saved session exists, restore it first.';
  }
 });
};
$('autosave-restore').onclick=()=>memoryAction(async(pass,current)=>{
 const r=new NexusLiveMemory.Recovery();
 try{
  const opened=await r.restore(pass);
  if(!current()){r.lock();return}
  lockAutosave();restoreContext(opened);recovery=r;++autoGeneration;autoLabels();
  $('autosave-status').textContent=lang==='fa'?'بازیابی انجام شد؛ هیچ درخواستی اجرا نشد.':'Restored; no requests were replayed.';
 }catch{r.lock();$('autosave-status').textContent=lang==='fa'?'بازیابی ناموفق بود.':'Restore failed.'}
});
$('autosave-erase').onclick=()=>memoryAction(async(pass,current)=>{
 const r=recovery||new NexusLiveMemory.Recovery();
 try{
  clearTimeout(autoTimer);autoTimer=null;
  await r.erase(pass);
  if(current()){lockAutosave();$('autosave-status').textContent=lang==='fa'?'ذخیرهٔ دستگاه حذف شد.':'Saved session deleted.'}
 }catch{$('autosave-status').textContent=lang==='fa'?'حذف انجام نشد.':'Delete failed.'}
 finally{if(r!==recovery)r.lock()}
});
$('message').addEventListener('input',draftEdited);
for(const id of ['project-title','project-notes'])$(id).addEventListener('input',scheduleAutosave);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void flushAutosave()});
let statusGeneration=0;
async function refreshStatus(){
 if(pocket||!browserTools)return;
 const generation=++statusGeneration;
 try{
  const s=await browserTools.transport(fetch,'/api/status',{cache:'no-store'},5000);
  if(generation!==statusGeneration||!s||typeof s.model_enabled!=='boolean')return;
  modelEnabled=s.model_enabled;
  recoveryEnabled=modelEnabled&&s.recovery_enabled===true;
  scientificSearchEnabled=s.scientific_search_enabled===true;
  encyclopediaSearchEnabled=s.encyclopedia_search_enabled===true;
  localize();
 }catch{/* Keep last known capabilities; do not resend user input. */}
}
localize();
if(!pocket){
 refreshStatus();
 globalThis.addEventListener('online',refreshStatus);
}
