'use strict';
(function(){
const L=NexusLab,run=new L.Sandbox();let epoch=0,searchController=null,codeController=null,cards=[],result=null,chartData=null;
const selectedSources=new Set();
let localAttempt=0,activeResearchAttempt=null,activeCodeAttempt=null;
function localLifecycle(tool,runId,phase){
 // No prompts, user input, result bytes, credentials, or arbitrary payload.
 document.dispatchEvent(new CustomEvent('nexus-studio-local-tool-lifecycle',{
  detail:{tool,runId,phase}
 }));
}
Object.assign(EN,{research:'Live research desk',researchHelp:'Only the exact queries below are sent directly to the selected public APIs. Conversations, files, memory and credentials are not added. Results are source leads, not verified facts or automatic research conclusions.',researchQuery:'Public query (up to 250 characters)',researchProvider:'Source provider',researchLanguage:'Wikipedia language',researchConsent:'Send this exact query to the selected source provider(s) once.',researchSearch:'Search public sources',researchStop:'Cancel research',researchAdd:'Keep excerpt as a project source',researchEmpty:'No matching sources were returned.',researchWorking:'Retrieving public source leads…',researchFailed:'Source retrieval failed or was blocked. Check connectivity, provider availability and query.',researchNote:'Crossref provides bibliographic metadata, not paper findings or full text. Wikipedia extracts carry its attribution terms.',codeLab:'Local JavaScript lab',codeHelp:'Runs exactly the code and input shown in an opaque-origin browser worker. It has no access to Studio DOM, archive storage or network. Execution stops after 3 seconds and output is capped at 64,000 bytes. There is no hard memory quota; this is not a Python or operating-system sandbox. Inputs and outputs are temporary; copy output to the writing canvas to keep it.',codeSource:'JavaScript function body — use input (a string), console.log and return',codeInput:'Only this input is passed to the code',codeConsent:'Run this exact code and input locally once.',codeSample:'Load calculation sample',codeRun:'Run locally',codeStop:'Stop execution',codeCopy:'Copy output into writing canvas',codeOutput:'Untrusted local program output',codeWorking:'Running locally…',codeFailed:'Execution failed, exceeded a limit, or was cancelled.',chartLab:'Local data chart',chartHelp:'Provide JSON: type (bar or line), title, labels and numeric values. At most 200 points; finite values up to ±10¹². No model, upload or code execution is used to draw the chart.',chartDraw:'Draw chart',chartUse:'Use code result',chartExport:'Export PNG',chartJson:'Chart data JSON',chartFailed:'Invalid chart data. Check type, matching labels/values and numeric limits.'});
Object.assign(FA,{research:'میز پژوهش زنده',researchHelp:'فقط عبارت‌های دقیق زیر مستقیماً به APIهای عمومی انتخاب‌شده فرستاده می‌شوند. گفتگو، فایل، حافظه و توکن‌ها اضافه نمی‌شوند. نتیجه‌ها سرنخ منبع‌اند، نه حقیقت تأییدشده یا نتیجه‌گیری خودکار.',researchQuery:'عبارت عمومی — حداکثر ۲۵۰ نویسه',researchProvider:'ارائه‌دهندهٔ منبع',researchLanguage:'زبان ویکی‌پدیا',researchConsent:'این عبارت دقیق را یک بار به منابع انتخاب‌شده بفرست.',researchSearch:'جست‌وجوی منابع عمومی',researchStop:'لغو پژوهش',researchAdd:'نگهداری گزیده به‌عنوان منبع پروژه',researchEmpty:'منبع مطابق پیدا نشد.',researchWorking:'در حال دریافت سرنخ‌های منابع عمومی…',researchFailed:'دریافت منبع ناموفق یا مسدود شد. اتصال، دسترس‌پذیری سرویس و عبارت را بررسی کن.',researchNote:'Crossref اطلاعات کتاب‌شناختی می‌دهد، نه یافته یا متن کامل مقاله. گزیده‌های ویکی‌پدیا تابع شرایط انتساب آن هستند.',codeLab:'آزمایشگاه محلی JavaScript',codeHelp:'فقط کد و ورودی نمایش‌داده‌شده در یک Worker مرورگر با مبدأ ایزوله اجرا می‌شوند. به صفحه، آرشیو و شبکهٔ Studio دسترسی ندارد. پس از ۳ ثانیه متوقف می‌شود و خروجی تا ۶۴٬۰۰۰ بایت محدود است. سقف سخت حافظه ندارد؛ محیط Python یا سیستم‌عامل نیست. ورودی و خروجی موقت‌اند؛ برای نگهداری، خروجی را به ویرایشگر نوشته کپی کن.',codeSource:'بدنهٔ تابع JavaScript — از input به‌صورت رشته، console.log و return استفاده کن',codeInput:'فقط همین ورودی به کد داده می‌شود',codeConsent:'این کد و ورودی دقیق را یک بار محلی اجرا کن.',codeSample:'بارگذاری نمونهٔ محاسبه',codeRun:'اجرای محلی',codeStop:'توقف اجرا',codeCopy:'کپی خروجی به ویرایشگر نوشته',codeOutput:'خروجی تأییدنشدهٔ برنامهٔ محلی',codeWorking:'در حال اجرای محلی…',codeFailed:'اجرا ناموفق، لغو یا متوقف شد یا از محدودیت گذشت.',chartLab:'نمودار دادهٔ محلی',chartHelp:'JSON شامل type برابر bar یا line، عنوان title، برچسب‌های labels و مقادیر عددی values بده. حداکثر ۲۰۰ نقطه و عدد متناهی تا ±۱۰¹². رسم نمودار به مدل، ارسال داده یا اجرای کد نیاز ندارد.',chartDraw:'رسم نمودار',chartUse:'استفاده از نتیجهٔ کد',chartExport:'خروجی PNG',chartJson:'دادهٔ JSON نمودار',chartFailed:'دادهٔ نمودار معتبر نیست. نوع، تعداد برابر برچسب و مقدار و محدودیت عددی را بررسی کن.'});
Object.assign(EN,{researchChat:'Use source excerpt in next chat',codeChat:'Use code result in next chat'});Object.assign(FA,{researchChat:'استفاده از گزیدهٔ منبع در پیام بعدی',codeChat:'استفاده از نتیجهٔ کد در پیام بعدی'});
Object.assign(EN,{
 researchBoth:'Wikipedia and Crossref',researchAll:'Wikipedia, Crossref and Europe PMC',researchPartial:'Some providers failed: ',researchPick:'Include in brief',
 researchBrief:'Research brief',researchBriefChat:'Attach brief excerpts to chat',researchBriefExport:'Download brief',
 researchQueries:'Search queries (up to four, one per line, 250 characters each)',
 researchPlanConsent:'Send these exact queries once to the selected providers.',
 researchProgress:'Queries completed',researchTimeLimit:'The search reached its time limit. Available results are shown below.',
 researchCardQueries:'Matched queries',researchInvalidPlan:'Enter up to four queries, one per line, with 250 characters or fewer per query.'
});
Object.assign(FA,{
 researchBoth:'ویکی‌پدیا و کراس‌رف',researchAll:'ویکی‌پدیا، کراس‌رف و Europe PMC',researchPartial:'دریافت از بعضی منابع ناموفق بود: ',researchPick:'افزودن به پرونده',
 researchBrief:'پروندهٔ پژوهشی',researchBriefChat:'پیوست گزیدهٔ پرونده به گفتگو',researchBriefExport:'دریافت پرونده',
 researchQueries:'عبارت‌های جست‌وجو (حداکثر چهار عبارت، هر خط یک عبارت تا ۲۵۰ نویسه)',
 researchPlanConsent:'همین عبارت‌ها را یک بار به ارائه‌دهندگان انتخاب‌شده بفرست.',
 researchProgress:'عبارت‌های بررسی‌شده',researchTimeLimit:'مهلت جست‌وجو پایان یافت. نتایج دریافت‌شده در پایین آمده‌اند.',
 researchCardQueries:'عبارت‌های مرتبط',researchInvalidPlan:'حداکثر چهار عبارت وارد کن؛ هر عبارت در یک خط و تا ۲۵۰ نویسه.'
});
function renderBrief(){
 const picked=cards.filter(card=>selectedSources.has(card));
 $('research-brief').hidden=!picked.length;
 const brief=picked.length?L.researchBrief(picked):'';
 $('research-brief-text').textContent=brief;
 $('research-brief-chat').onclick=()=>{if(brief)window.NexusStudioUI.stageChatContext(t('researchBrief'),brief)};
 $('research-brief-export').onclick=()=>{if(brief&&confirm(t('plain')))download(brief,'nexus-research-brief.txt')};
 const limit=selectedSources.size===5;
 for(const checkbox of $('research-cards').querySelectorAll('input[type="checkbox"]')){
  checkbox.disabled=limit&&!checkbox.checked;
 }
}
function cancelResearch(){
 const id=activeResearchAttempt;
 activeResearchAttempt=null;searchController?.abort();searchController=null;
 $('research-run').disabled=false;$('research-stop').disabled=true;$('research-status').textContent='';
 if(id!==null)localLifecycle('research',id,'cancelled');
}
function cancelCode(){
 const id=activeCodeAttempt;
 activeCodeAttempt=null;codeController?.abort();codeController=null;run.cancel();
 $('code-run').disabled=false;$('code-stop').disabled=true;$('code-status').textContent='';
 if(id!==null){invalidateSuite();localLifecycle('code',id,'cancelled')}else syncSuite();
}
function cancel(){epoch++;cancelResearch();cancelCode()}
const testPanel=document.createElement('details'),testTitle=document.createElement('summary');
const expected=document.createElement('textarea'),feedback=document.createElement('p');
expected.id='code-expected';expected.dir='ltr';expected.maxLength=64000;expected.spellcheck=false;
feedback.id='code-feedback';feedback.setAttribute('role','status');feedback.dir='auto';
testPanel.append(testTitle,expected);$('code-run').before(testPanel);$('code-status').after(feedback);
const labWords=(en,fa)=>NexusLocales.label(document.documentElement.lang,en,fa);
const checks={
 match:['This case passed. Try an empty input or a boundary value next.','این مورد درست بود. ورودی خالی یا مقدار مرزی را هم امتحان کن.'],
 invalid:['Fix the expected JSON before comparing.','ابتدا JSON مورد انتظار را اصلاح کن.'],
 unreadable:['Return a JSON-compatible value.','مقداری قابل تبدیل به JSON برگردان.'],
 limit:['Use a smaller or less deeply nested test.','حجم یا عمق دادهٔ آزمون را کم کن.'],
 duplicate:['Use unique JSON keys in each object.','در هر شیء JSON هر کلید را فقط یک بار بنویس.'],
 precision:['Check numeric range or compare exact digits as strings.','محدودهٔ اعداد را بررسی کن یا رقم‌های دقیق را به شکل رشته مقایسه کن.'],
 type:['Different data types','نوع داده متفاوت است'],
 value:['Different values','مقدار متفاوت است'],
 length:['Different array lengths','طول آرایه متفاوت است'],
 missing:['Missing output field','این فیلد در خروجی نیست'],
 extra:['Unexpected output field in object','شیء خروجی فیلد اضافه دارد']
};
function reviewOutput(){
 const check=result===null?null:L.checkOutput(result,expected.value);
 feedback.textContent=check&&checks[check.status]?labWords(...checks[check.status])+(check.path?' · '+check.path:''):'';
}
function testLabels(){
 testTitle.textContent=labWords('Test expected output (optional JSON)','آزمون خروجی مورد انتظار (JSON اختیاری)');
 expected.setAttribute('aria-label',testTitle.textContent);reviewOutput();
}
testLabels();document.addEventListener('nexus-studio-language',testLabels);
expected.addEventListener('input',()=>{reviewOutput();renderStorage()});
function executionHint(error){
 const hints=new Map([
  ['execution-timeout',['Time limit (3 s). Check loop exits and awaited operations.','مهلت ۳ ثانیه تمام شد. شرط پایان حلقه و عملیات ناهمگام را بررسی کن.']],
  ['input-limit',['Shorten the source or input. Limits apply to UTF-8 bytes.','کد یا ورودی را کوتاه کن. محدودیت بر حسب بایت UTF-8 است.']],
  ['output-limit',['Reduce console logs or return a smaller result.','تعداد پیام‌های کنسول یا حجم خروجی را کم کن.']],
  ['script-error',['Check JavaScript syntax, brackets and quotes.','ساختار جاوااسکریپت، پرانتزها و گیومه‌ها را بررسی کن.']],
  ['sandbox-unavailable',['The local worker could not start.','اجرای محلی آغاز نشد.']],
  ['sandbox-start-timeout',['The local worker took too long to start.','مهلت شروع اجرای محلی تمام شد.']]
 ]);
 // Never echo arbitrary exception messages into the UI.
 return labWords(...(hints.get(error?.message)||['Check input format and intermediate values with console.log.','قالب ورودی و مقادیر میانی را با console.log بررسی کن.']));
}
// The lab has its own transient state. A report is bound to the exact source
// and test set the user ran. No model request or code execution on import.
const suite=el('details',''),suiteTitle=el('summary',''),suiteHelp=el('p','');
const tools=el('div',''),suiteButtons=el('div',''),reportView=el('div',''),summary=el('p','');
const suiteText=el('textarea',''),goal=el('textarea',''),loader=el('input','');
const button=(id,primary=false)=>{
 const b=el('button','');b.type='button';b.id='code-'+id;if(!primary)b.className='secondary';return b;
};
const runAll=button('run-tests',true),loadDemo=button('demo-tests'),restore=button('restore'),
 saveFile=button('export-project'),openFile=button('import-project'),fix=button('review-fix'),
 ask=button('ask'),showDiff=button('diff'),exportJS=button('export-js');
let previous=null,report=null,lastRun=null,editNumber=0,importId=0;
suite.id='code-suite';suiteHelp.className='help';tools.className=suiteButtons.className='lab-actions';
suiteText.id='code-cases';suiteText.dir='ltr';suiteText.maxLength=64000;suiteText.spellcheck=false;
goal.id='code-goal';goal.dir='auto';goal.maxLength=1800;goal.rows=2;
loader.type='file';loader.accept='.json,application/json';loader.hidden=true;loader.id='code-load-file';
summary.id='code-test-summary';summary.setAttribute('role','status');reportView.id='code-tests-report';
suite.append(suiteTitle,suiteHelp,suiteText,suiteButtons,summary,reportView,goal,tools,loader);
suiteButtons.append(runAll,loadDemo,fix);tools.append(ask,showDiff,restore,saveFile,openFile,exportJS);
testPanel.before(suite);
const suiteLabels={
 en:'Code and tests|Run tests|Debug example|Review fix|Ask in chat|Changes|Undo change|Save project|Open project|Save JS|What should the code do?|Passed|Skipped|Review code|Apply to editor|Previous|Proposed|Only inputs reach each worker. Use up to 12 JSON cases. A chat draft can include code and one failure. Check it before sending.|Test cases',
 fa:'کد و آزمون‌ها|اجرای آزمون‌ها|نمونهٔ خطایابی|بررسی اصلاح|پیش‌نویس در چت|تغییرات|بازگشت به نسخهٔ قبل|ذخیرهٔ پروژه|باز کردن پروژه|ذخیرهٔ JS|کد چه کاری انجام دهد؟|موفق|اجرانشده|بازبینی کد|انتقال به ویرایشگر|قبلی|پیشنهادی|هر اجرا فقط ورودی خودش را می‌گیرد. تا ۱۲ آزمون JSON بنویس. پیش‌نویس چت می‌تواند شامل کد و یک خطا باشد. پیش از ارسال آن را بخوان.|آزمون‌ها',
 ar:'الكود والاختبارات|تشغيل الاختبارات|مثال تصحيح|مراجعة الحل|مسودة للمحادثة|التغييرات|تراجع|حفظ المشروع|فتح مشروع|حفظ JS|ماذا يفعل الكود؟|نجح|لم ينفّذ|مراجعة الكود|نقل للمحرر|السابق|المقترح|لكل تشغيل مدخله فقط. حتى 12 اختبار JSON. راجع الكود والمثال الفاشل في المسودة قبل الإرسال.|الاختبارات',
 es:'Código y pruebas|Probar|Ejemplo con error|Revisar arreglo|Borrador en chat|Cambios|Deshacer|Guardar proyecto|Abrir proyecto|Guardar JS|¿Qué debe hacer el código?|Correctas|Omitidas|Revisar código|Aplicar al editor|Antes|Propuesta|Cada ejecución solo recibe su entrada. Hasta 12 casos JSON. Revisa el código y el fallo del borrador antes de enviarlo.|Pruebas',
 fr:'Code et tests|Tester|Exemple à corriger|Voir le correctif|Brouillon du chat|Modifications|Annuler|Enregistrer le projet|Ouvrir un projet|Enregistrer JS|Que doit faire le code ?|Réussis|Ignorés|Vérifier le code|Appliquer|Avant|Proposition|Chaque test reçoit sa propre entrée. Jusqu’à 12 cas JSON. Vérifiez le code et l’échec dans le brouillon avant l’envoi.|Tests',
 de:'Code und Tests|Tests starten|Fehlerbeispiel|Korrektur prüfen|Chatentwurf|Änderungen|Rückgängig|Projekt speichern|Projekt öffnen|JS speichern|Was soll der Code tun?|Bestanden|Übersprungen|Code prüfen|Übernehmen|Vorher|Vorschlag|Jeder Test erhält nur seine Eingabe. Bis zu 12 JSON-Fälle. Vor dem Senden Code und Fehler im Entwurf prüfen.|Testfälle',
 nl:'Code en tests|Tests uitvoeren|Foutvoorbeeld|Oplossing bekijken|Chatconcept|Wijzigingen|Ongedaan maken|Project opslaan|Project openen|JS opslaan|Wat moet de code doen?|Geslaagd|Overgeslagen|Code bekijken|Toepassen|Vorige|Voorstel|Elke test krijgt alleen de eigen invoer. Maximaal 12 JSON-tests. Controleer de code en de mislukte test voor verzending.|Testgevallen'
};
function labels(){
 const lang=document.documentElement.lang;
 return (Object.hasOwn(suiteLabels,lang)?suiteLabels[lang]:suiteLabels.en).split('|');
}
function translateSuite(){
 const l=labels();
 [suiteTitle,runAll,loadDemo,fix,ask,showDiff,restore,saveFile,openFile,exportJS].forEach((b,i)=>b.textContent=l[i]);
 goal.placeholder=l[10];goal.setAttribute('aria-label',l[10]);suiteHelp.textContent=l[17];
 suiteText.setAttribute('aria-label',l[18]);suiteText.placeholder='[{"input":[2,3],"expected":5}]';
}
const broken='const values = JSON.parse(input);\nreturn values.reduce((a, b) => a + b);';
const repaired='const values = JSON.parse(input);\nreturn values.reduce((a, b) => a + b, 0);';
const demoCases=JSON.stringify([{input:[2,3],expected:5},{input:[],expected:0},{input:[-4,2],expected:-2}],null,1);
function currentCode(){
 return {format:'merikation.code.v1',code:$('code').value,tests:suiteText.value,input:$('code-input').value,expected:expected.value};
}
function syncSuite(){
 runAll.disabled=!!codeController||!$('code').value.trim()||!suiteText.value.trim();
 ask.disabled=!!codeController;showDiff.hidden=restore.hidden=!previous||JSON.stringify(previous)===JSON.stringify(currentCode());
 fix.hidden=!(report&&report.passed<report.total&&$('code').value===broken&&suiteText.value===demoCases);
}
function invalidateSuite(){
 report=null;summary.textContent='';reportView.replaceChildren();syncSuite();
}
function resetSuite(){
 previous=lastRun=null;editNumber++;importId++;loader.value='';suite.open=false;invalidateSuite();
}
function replaceCode(next){
 const prior=currentCode();
 if(!next||JSON.stringify(prior)===JSON.stringify(next))return;
 cancelCode();
 previous=(prior.code||prior.tests||prior.input||prior.expected)?prior:null;
 $('code').value=next.code;suiteText.value=next.tests;$('code-input').value=next.input;expected.value=next.expected;
 $('code').dispatchEvent(new Event('input',{bubbles:true}));
 suite.open=true;renderStorage();
}
function reviewCode(next,apply=true){
 if(codeController)return;
 const l=labels(),seen=editNumber,prior=apply?currentCode():previous;
 if(!prior)return;
 const {dialog,show}=pilotDialog(l[13]);
 dialog.classList.add('lab-review');
 const block=(title,text)=>{
  const pre=el('pre',text);pre.dir='ltr';dialog.append(el('strong',title),pre);
 };
 const diff=L.codeChange(prior.code,next.code);
 if(diff.added.length||diff.removed.length){
  dialog.append(el('p','#'+diff.line+'   −'+diff.removed.length+'   +'+diff.added.length));
  if(diff.removed.length)block(l[15],diff.removed.join('\n'));
  if(diff.added.length)block(l[16],diff.added.join('\n'));
 }
 if(prior.tests!==next.tests)block(l[18],next.tests||'∅');
 if(!diff.added.length&&!diff.removed.length&&prior.tests===next.tests&&prior.input===next.input&&prior.expected===next.expected)block('JavaScript',next.code);
 if(prior.input!==next.input)block('input',next.input||'∅');
 if(prior.expected!==next.expected)block('expected',next.expected||'∅');
 if(apply){
  const accept=button('accept',true);accept.textContent=l[14];
  accept.onclick=()=>{
   if(!dialog.open||codeController||seen!==editNumber)return;
   replaceCode(next);dialog.close();window.NexusStudioFocus?.openPanel('code-card');
  };
  dialog.append(accept);
 }
 show();
}
function reviewSnippet(source,tests=''){
 if(typeof source!=='string'||!source.trim()||new TextEncoder().encode(source).length>100000||codeController)return;
 const next=currentCode();next.code=source;
 if(!next.tests.trim()&&tests)try{L.parseCases(tests);next.tests=tests}catch{}
 reviewCode(next);
}
function suiteError(e){
 if(checks[e.message])return labWords(...checks[e.message]);
 if(e.message==='cases')return labWords('Use 1–12 cases with input or text, plus expected.','۱ تا ۱۲ آزمون با input یا text و یک expected وارد کن.');
 if(e.message==='prompt-limit')return labWords('Shorten the code or test before drafting.','برای پیش‌نویس، کد یا آزمون را کوتاه کن.');
 if(e.message==='empty')return labels()[10];
 return executionHint(e);
}
function displayReport(data,before){
 const l=labels();
 const skipped=data.total-data.rows.length;
 summary.textContent=l[11]+' '+data.passed+'/'+data.total+(skipped?' · '+l[12]+' '+skipped:'')+
  (before?' · '+l[15]+' '+before.passed+'/'+before.total:'');
 reportView.replaceChildren();
 for(const r of data.rows){
  const detail=el('details',''),pass=r.status==='match';
  const heading=el('summary',(pass?'✓ ':'✗ ')+r.name+(pass?'':' · '+r.status)+(r.path?' · '+r.path:''));
  detail.append(heading);
  if(!pass)detail.append(el('p',suiteError(Error(r.status))));
  const pre=el('pre','input  '+r.input+'\nexpected  '+r.expected+'\nactual  '+(r.actual??'—'));pre.dir='ltr';
  detail.append(pre);reportView.append(detail);
 }
}
runAll.onclick=async()=>{
 if(codeController||runAll.disabled)return;
 const source=$('code').value,tests=suiteText.value;
 const abort=new AbortController();codeController=abort;
 invalidateSuite();result=null;reviewOutput();
 $('code-result').textContent=$('code-console').textContent=$('code-status').textContent='';
 $('code-run').disabled=true;$('code-stop').disabled=false;
 const runId=++localAttempt;activeCodeAttempt=runId;localLifecycle('code',runId,'started');
 try{
  const data=await L.runCases(run,source,tests,{signal:abort.signal,progress:(n,total)=>{
   if(codeController===abort)summary.textContent=n+' / '+total;
  }});
  if(codeController!==abort||source!==$('code').value||tests!==suiteText.value)return;
  if(!previous)previous=currentCode();
  report=data;displayReport(data,lastRun?.tests===tests?lastRun:null);
  lastRun={tests,passed:data.passed,total:data.total};
  localLifecycle('code',runId,data.passed===data.total?'succeeded':'failed');
 }catch(e){
  if(codeController===abort){summary.textContent=suiteError(e);localLifecycle('code',runId,'failed')}
 }finally{
  if(codeController===abort){
   codeController=null;activeCodeAttempt=null;$('code-stop').disabled=true;$('code-run').disabled=false;syncSuite();
  }
 }
};
loadDemo.onclick=()=>{
 if(codeController)return;
 const demo={...currentCode(),code:broken,tests:demoCases,input:'[2,3]',expected:'5'};
 if(previous||$('code').value||suiteText.value||$('code-input').value||expected.value)reviewCode(demo);
 else replaceCode(demo);
};
fix.onclick=()=>{if(!fix.hidden)reviewSnippet(repaired)};
showDiff.onclick=()=>reviewCode(currentCode(),false);
restore.onclick=()=>{if(previous&&!codeController)reviewCode(previous)};
function projectError(){summary.textContent=labWords('Check the project file and test format.','فایل پروژه و قالب آزمون‌ها را بررسی کن.')}
saveFile.onclick=()=>{
 try{
  const body=JSON.stringify(currentCode(),null,2);L.codeProject(body);
  if(confirm(t('plain')))download(body,'merikation-code.json','application/json');
 }catch{projectError()}
};
exportJS.onclick=()=>{
 const code=$('code').value;
 if(code.trim()&&confirm(t('plain')))download('export async function main(input) {\n'+code+'\n}\n','merikation-code.mjs','text/javascript');
};
openFile.onclick=()=>{if(!codeController)loader.click()};
loader.onchange=async()=>{
 const file=loader.files?.[0],ticket=++importId,seen=editNumber;
 loader.value='';if(!file)return;
 if(file.size>1000000){projectError();return}
 try{
  const data=L.codeProject(await file.text());
  if(ticket===importId&&seen===editNumber&&!codeController)reviewCode(data);
 }catch{if(ticket===importId&&seen===editNumber)projectError()}
};
ask.onclick=()=>{
 const ui=window.NexusStudioUI.uiStatus(),field=$('message');
 if(ui.busy||ui.archived||ui.pendingReview||hasChatDraft()||branchBase!==undefined){
  summary.textContent=labWords('Finish the open chat draft first.','اول پیش‌نویس باز گفتگو را تمام کن.');return;
 }
 try{
  const draft=L.codePrompt(goal.value,$('code').value,report);
  if(S.inspectSecrets([draft,goal.value,$('code').value].map(content=>({role:'user',content}))).possible_secrets){
   summary.textContent=labWords('Remove possible credentials first.','ابتدا کلیدهای احتمالی را حذف کن.');return;
  }
  field.value=draft;field.dispatchEvent(new Event('input',{bubbles:true}));
  window.NexusStudioFocus?.openPanel('conversation-card');field.focus();
 }catch(e){summary.textContent=suiteError(e)}
};
for(const field of [$('code'),$('code-input'),expected,suiteText])field.addEventListener('input',()=>{
 editNumber++;if(field===suiteText)cancelCode();if(!suiteText.value)lastRun=null;
 invalidateSuite();renderStorage();
});
goal.addEventListener('input',renderStorage);
document.addEventListener('nexus-studio-language',translateSuite);
translateSuite();syncSuite();
const workFields=['code-cases','code-goal','code-expected','research-query','code','code-input','chart-json'];
function hasTransientWork(){return !!previous||!!lastRun||workFields.some(id=>$(id).value.length>0)}
function clear(){cancel();testPanel.open=false;feedback.textContent="";cards=[];selectedSources.clear();result=chartData=null;for(const id of workFields)$(id).value='';resetSuite();for(const id of ['research-cards','research-status','chart-status','code-result','code-console','code-status'])$(id).replaceChildren();$('chart').hidden=true;$('chart').width=1;$('chart').height=1;renderBrief()}
function renderCards(){
 $('research-cards').replaceChildren();for(const card of cards){const box=el('article','');box.className='message';const link=el('a',card.title);link.href=card.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link,el('p',card.kind+' · '+card.at),el('p',card.excerpt),el('p',card.license));const add=el('button',t('researchAdd'));add.disabled=!p();add.onclick=()=>{if(!p())return;const source={id:S.uid(),name:(card.engine+' · '+card.title).slice(0,160),text:L.sourceText(card)};mutate(v=>projectIn(v).sources.push(source))};const use=el('button',t('researchChat'));use.className='secondary';use.onclick=()=>{window.NexusStudioUI?.stageChatContext((card.engine+' · '+card.title).slice(0,160),L.sourceText(card))};const pick=el('input','');pick.type='checkbox';pick.checked=selectedSources.has(card);
 const label=el('label','');label.className='inline';label.append(pick,' '+t('researchPick'));
 pick.onchange=()=>{if(pick.checked)selectedSources.add(card);else selectedSources.delete(card);renderBrief()};
 box.append(el('p',t('researchCardQueries')+' · '+card.queries.join(' | ')));
 box.append(add,use,label);$('research-cards').append(box)}
 renderBrief();
}
for(const id of ['research-query','research-provider','research-language'])for(const event of ['input','change'])$(id).addEventListener(event,()=>{cancelResearch();cards=[];selectedSources.clear();renderCards();$('research-status').textContent=''});
$('research-run').onclick=async()=>{
 if(searchController||!$('research-query').value.trim())return;
 const query=$('research-query').value.trim(),provider=$('research-provider').value,lang=$('research-language').value;const abort=new AbortController();searchController=abort;$('research-run').disabled=true;$('research-stop').disabled=false;$('research-status').textContent=t('researchWorking');cards=[];selectedSources.clear();renderCards();const timer=setTimeout(()=>abort.abort(),20000),runId=++localAttempt;
 activeResearchAttempt=runId;localLifecycle('research',runId,'started');
 try{
  const {cards:found,failed,successful,timedOut}=await L.researchPlan(provider,query,lang,abort.signal,(completed,total)=>{
   if(searchController===abort&&total>1)$('research-status').textContent=t('researchProgress')+' · '+completed+'/'+total;
  });
  if(searchController!==abort)return;
  cards=found;renderCards();
  $('research-status').textContent=timedOut?t('researchTimeLimit'):!successful?t('researchFailed'):
   failed.length?t('researchPartial')+failed.join(', '):cards.length?'':t('researchEmpty');
  localLifecycle('research',runId,!successful?'failed':timedOut||failed.length?'partial':'succeeded');
 }catch(error){if(searchController===abort){$('research-status').textContent=t(error?.message==='query-plan'?'researchInvalidPlan':'researchFailed');localLifecycle('research',runId,'failed')}}finally{clearTimeout(timer);if(searchController===abort){activeResearchAttempt=null;searchController=null;$('research-run').disabled=false;$('research-stop').disabled=true}}
};
$('research-stop').onclick=cancelResearch;
for(const id of ['code','code-input'])$(id).addEventListener('input',()=>{cancelCode();result=null;reviewOutput();$('code-result').textContent='';$('code-console').textContent=''});
$('code-sample').onclick=()=>{if((previous||suiteText.value||$('code').value||expected.value||$('code-input').value)&&!confirm(t('discard')))return;expected.value='';cancelCode();suiteText.value='';resetSuite();result=null;reviewOutput();$('code-result').textContent='';$('code-console').textContent='';$('code-input').value='{"values":[3,5,2]}';$('code').value="const data = JSON.parse(input);\nconst values = data.values;\nconsole.log({count: values.length, sum: values.reduce((a,b)=>a+b, 0)});\nreturn {type:'bar', title:'Local calculation', labels: values.map((_,i)=>String(i+1)), values};";renderStorage()};
$('code-run').onclick=async()=>{
 if(codeController||!$('code').value.trim())return;const abort=new AbortController();codeController=abort;syncSuite();$('code-run').disabled=true;$('code-stop').disabled=false;$('code-status').textContent=t('codeWorking');$('code-console').textContent='';$('code-result').textContent='';result=null;
 reviewOutput();
 const runId=++localAttempt;activeCodeAttempt=runId;localLifecycle('code',runId,'started');
 try{const text=await run.run($('code').value,$('code-input').value,{signal:abort.signal,onLog:line=>{if(codeController===abort)$('code-console').textContent+=line+'\n'}});if(codeController!==abort)return;result=text;reviewOutput();$('code-result').textContent=text;$('code-status').textContent='';localLifecycle('code',runId,'succeeded')}catch(error){if(codeController===abort){$('code-status').textContent=t('codeFailed')+' '+executionHint(error);localLifecycle('code',runId,'failed')}}finally{if(codeController===abort){activeCodeAttempt=null;codeController=null;$('code-run').disabled=false;$('code-stop').disabled=true;syncSuite()}}
};
$('code-stop').onclick=cancelCode;
$('code-chat').onclick=()=>{if(result!==null)window.NexusStudioUI?.stageChatContext('Local code result · untrusted',result)};
$('code-copy').onclick=()=>{if(result===null)return;if($('editor').value&&!confirm(t('discard')))return;$('editor').value=result;editorDirty=true;stop()};
function invalidateChart(){
 chartData=null;$('chart').hidden=true;$('chart-status').textContent='';
}
$('chart-use').onclick=()=>{if(result!==null){$('chart-json').value=result;invalidateChart();renderStorage()}};
$('chart-json').addEventListener('input',invalidateChart);
$('chart-draw').onclick=()=>{try{chartData=L.draw($('chart'),JSON.parse($('chart-json').value));$('chart').hidden=false;$('chart-status').textContent=''}catch{chartData=null;$('chart').hidden=true;$('chart-status').textContent=t('chartFailed')}};
$('chart-export').onclick=()=>{if(!chartData||!confirm(t('plain')))return;const scope=epoch,snapshot=chartData;$('chart').toBlob(blob=>{if(!blob||scope!==epoch||snapshot!==chartData)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='nexus-chart.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png')};
window.NexusLabUI=Object.freeze({cancel,clear,hasTransientWork,reviewSnippet,render:renderCards,setChart:value=>{const checked=L.chart(value);$('chart-json').value=JSON.stringify(checked);$('chart-draw').click();renderStorage()}});applyLanguage();
})();
