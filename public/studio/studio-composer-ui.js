'use strict';
(function(){
const T=NexusTable;let epoch=0,file=null,analysis=null,sourceStamp=null,summary='';
Object.assign(EN,{undoRemoval:'Undo last removal',undoDone:'Last removal restored in this tab. Save explicitly to retain it.',sourceNoMatch:'No whole-token source match was found.',sourceLimited:'Source search stopped at its 12,000-passage limit; some content was not searched.',capabilitiesTitle:'Capability status & shortcuts',shortcutsHelp:'Ctrl/Cmd+Enter in the message box prepares a model request when configured, otherwise opens the local guide. Ctrl/Cmd+Shift+S saves an unlocked archive. Escape stops pending work. Tools never send data merely from a shortcut.',capLocal:'Available locally: project history, encrypted archives, versioned writing, bounded table analysis, charts, code lab and sky calculations.',capRemote:'Public research requires an explicitly approved query and provider availability.',capModelReady:'Model configuration checked; each send still requires review.',capModelMissing:'Generative model is not active/checked. Local guide is non-generative. Images, live voice, background scheduling and authenticated app actions are not supplied by these tools.',dataTitle:'Integrated local data analysis',dataHelp:'Read CSV, TSV, flat JSON or Excel locally, up to 1 MiB and 40 columns. Excel reads the visible first worksheet with a header row, up to 2,000 data rows and 5,000 cells. Formulas are refused. Produces descriptive summaries, missing/invalid counts, pairwise Pearson correlations and group means/counts. These are approximate numerical summaries, not causal conclusions. Files and reports are not sent to a model automatically. Group previews show up to 12 groups; JSON exports include all groups and identify the selected measure. Large integer JSON identifiers retain their digits; nonzero values that underflow to zero are excluded from numerical summaries.',dataFile:'Temporary local dataset',dataSource:'Or choose an applied project source',dataRun:'Analyze selected data',dataGroup:'Group by (optional)',dataMetric:'Numeric column (optional)',dataChart:'Send grouped data to chart',dataCopy:'Copy summary into selected writing document',dataExport:'Export analysis JSON',dataNone:'None',dataFileOption:'Use temporary local file',dataWorking:'Analyzing locally…',dataDuplicateFields:"Analysis unavailable: duplicate JSON field names. Give each field in an object a unique name, then try again.",dataFailed:'Analysis unavailable. Check source selection, scalar CSV/JSON shape, numeric/chart bounds and capacity.',dataReady:'Analysis ready locally. The source hash identifies bytes, not truth.',dataEmpty:'Select a dataset, then analyze. No upload or code execution is performed.'});
Object.assign(FA,{undoRemoval:'بازگردانی آخرین حذف',undoDone:'آخرین حذف در این برگه بازگردانده شد؛ برای نگهداری، خودت ذخیره کن.',sourceNoMatch:'تطبیق واژگانی در منابع پیدا نشد.',sourceLimited:'جست‌وجو پس از ۱۲٬۰۰۰ بخش متنی متوقف شد؛ بخشی از محتوا جست‌وجو نشده است.',capabilitiesTitle:'وضعیت قابلیت‌ها و میان‌برها',shortcutsHelp:'Ctrl/Cmd+Enter در کادر پیام، با مدل پیکربندی‌شده درخواست را آماده می‌کند و در غیر این صورت راهنمای محلی را اجرا می‌کند. Ctrl/Cmd+Shift+S آرشیو باز را ذخیره می‌کند. Escape کار در انتظار را متوقف می‌کند. میان‌بر به‌تنهایی داده‌ای ارسال نمی‌کند.',capLocal:'قابل استفادهٔ محلی: تاریخچه، آرشیو رمزگذاری‌شده، نوشتهٔ نسخه‌دار، تحلیل محدود داده، نمودار، آزمایشگاه کد و محاسبهٔ آسمان.',capRemote:'پژوهش عمومی به درخواست تأییدشده و در دسترس بودن ارائه‌دهنده نیاز دارد.',capModelReady:'پیکربندی مدل بررسی شده؛ هر ارسال همچنان نیاز به بازبینی دارد.',capModelMissing:'مدل مولد فعال یا بررسی نشده است؛ راهنمای محلی مولد نیست. تولید تصویر، صدای زنده، زمان‌بندی پس‌زمینه و اقدام در برنامه‌های متصل جزو این ابزارها نیستند.',dataTitle:'تحلیل یکپارچهٔ محلی داده',dataHelp:'CSV، TSV، JSON تخت یا Excel را محلی بخوان؛ تا ۱ میبی‌بایت و ۴۰ ستون. در Excel فقط برگهٔ اولِ نمایان با عنوان ستون، تا ۲٬۰۰۰ ردیف داده و ۵٬۰۰۰ سلول خوانده می‌شود. فرمول پذیرفته نمی‌شود. خلاصهٔ توصیفی، شمار دادهٔ خالی و نامعتبر، همبستگی پیرسون زوجی و تعداد یا میانگین گروه‌ها ساخته می‌شود. اعداد تقریبی‌اند و نتیجهٔ علّی نیستند. فایل و گزارش خودکار به مدل فرستاده نمی‌شوند. پیش‌نمایش تا ۱۲ گروه را نشان می‌دهد؛ خروجی JSON همهٔ گروه‌ها و نام ستون عددی انتخاب‌شده را شامل می‌شود. رقم‌های شناسه‌های صحیحِ بزرگ JSON حفظ می‌شوند؛ مقادیر ناصفری که به‌علت کوچکی به صفر تبدیل می‌شوند در خلاصهٔ عددی محاسبه نمی‌شوند.',dataFile:'مجموعه‌دادهٔ محلیِ موقت',dataSource:'یا یک منبع اعمال‌شدهٔ پروژه را انتخاب کن',dataRun:'تحلیل دادهٔ انتخاب‌شده',dataGroup:'گروه‌بندی — اختیاری',dataMetric:'ستون عددی — اختیاری',dataChart:'فرستادن دادهٔ گروه‌بندی‌شده به نمودار',dataCopy:'کپی خلاصه در سند نوشتاریِ انتخاب‌شده',dataExport:'خروجی JSON تحلیل',dataNone:'هیچ‌کدام',dataFileOption:'استفاده از فایل محلی موقت',dataWorking:'در حال تحلیل محلی…',dataDuplicateFields:"تحلیل در دسترس نیست: نام فیلدهای JSON تکراری است. در هر شیء، برای هر فیلد نامی یکتا بگذار و دوباره تلاش کن.",dataFailed:'تحلیل در دسترس نیست؛ انتخاب منبع، ساختار تخت CSV یا JSON، محدودیت عدد و نمودار و ظرفیت را بررسی کن.',dataReady:'تحلیل محلی آماده شد؛ هش منبع فقط هویت بایت‌ها را مشخص می‌کند، نه درستی داده را.',dataEmpty:'داده را انتخاب و تحلیل کن؛ فایل ارسال و کدی اجرا نمی‌شود.'});
Object.assign(EN,{dataChat:'Use analysis summary in next chat',dataExportXlsx:'Download summary (.xlsx)'});Object.assign(FA,{dataChat:'استفاده از خلاصهٔ تحلیل در پیام بعدی',dataExportXlsx:'دریافت خلاصه (.xlsx)'});
function cancel(){epoch++}
function resetResult(){analysis=sourceStamp=null;summary='';$('data-summary').textContent='';$('data-group').replaceChildren();$('data-metric').replaceChildren();for(const id of ['data-chart','data-copy','data-export','data-export-xlsx','data-chat'])$(id).disabled=true;renderStorage()}
function clear(){cancel();file=null;$('data-file').value='';$('data-source').value='';resetResult();$('data-status').textContent=''}
function render(){
 const selected=$('data-source').value,source=p()?.sources.find(s=>s.id===sourceStamp?.id);
 if(sourceStamp?.project===null&&!sourceStamp.id)sourceStamp.project=projectId;
 if(sourceStamp&&(sourceStamp.project!==projectId||(sourceStamp.id&&(!source||source.text!==sourceStamp.text))))resetResult();
 $('data-source').replaceChildren(option('',t('dataFileOption')),...(p()?.sources||[]).filter(s=>/\.(csv|tsv|json)$/i.test(s.name)).map(s=>option(s.id,s.name)));
 if([...$('data-source').options].some(o=>o.value===selected))$('data-source').value=selected;
 $('data-copy').disabled=!analysis||!doc()||busy;$('data-chat').disabled=!analysis||busy;
 capabilities();
}
function capabilities(){let active=false;try{active=modelInfo?.configured&&modelInfo.gateway===gateway()}catch{}$('capability-status').replaceChildren(el('li',t('capLocal')),el('li',t('capRemote')),el('li',t(active?'capModelReady':'capModelMissing')))}
function format(n){return n===null||n===undefined?'—':typeof n==='number'?Number(n.toPrecision(8)).toString():String(n)}
function show(){
 if(!analysis)return;
 const {table,report}=analysis,group=Number($('data-group').value),metric=Number($('data-metric').value),grouping=T.groupReport(table,group,metric),groups=grouping.groups.slice(0,T.GROUP_PREVIEW_LIMIT);
 const lines=[report.rows+' × '+report.columns,report.source.name,...(table.worksheet?[(language==='fa'?'برگه: ':'Worksheet: ')+table.worksheet.name]:[]),'SHA256 '+report.source.sha256,''];
 for(const c of report.column_stats){const v=c.summary;lines.push(c.name+': missing='+c.missing+'; distinct='+c.distinct+'; type='+c.type+(v?'; n='+v.count+'; invalid='+c.invalid_numeric+'; mean='+format(v.mean)+'; median='+format(v.median)+'; SD='+format(v.sample_stddev)+'; min='+format(v.min)+'; max='+format(v.max):'; '+c.top_values.map(x=>x.value+' ('+x.count+')').join(', ')))}
 if(groups.length){lines.push('','Groups: '+table.columns[group]+' ('+groups.length+'/'+grouping.group_count+')');for(const g of groups)lines.push(g.label.slice(0,160)+': n='+g.count+'; mean='+format(g.metric_mean)+'; numeric_n='+g.numeric_n)}
 if(report.correlations.length){lines.push('','Pearson (first 20):');for(const c of report.correlations.slice(0,20))lines.push(c.left+' / '+c.right+': r='+format(c.pearson_r)+'; n='+c.pairs)}
 lines.push('',...report.notes);summary=lines.join('\n');$('data-summary').textContent=summary;
 $('data-chart').disabled=group<0||!groups.length;$('data-export').disabled=$('data-export-xlsx').disabled=false;$('data-copy').disabled=!doc()||busy;$('data-chat').disabled=busy;
}
$('data-file').onchange=event=>{cancel();file=event.target.files[0]||null;event.target.value='';$('data-source').value='';resetResult();$('data-status').textContent=t('dataEmpty')};
$('data-source').onchange=()=>{cancel();resetResult();$('data-status').textContent=t('dataEmpty')};
$('data-run').onclick=async()=>{
 if(busy)return;stop();resetResult();const scope=epoch,project=projectId,source=p()?.sources.find(s=>s.id===$('data-source').value),selectedFile=file;
 $('data-status').textContent=t('dataWorking');
 try{
  const name=source?.name||selectedFile?.name;if(!name)throw Error('dataset');
  let bytes;if(source)bytes=new TextEncoder().encode(source.text);else{if(selectedFile.size>T.MAX_BYTES)throw Error('size');bytes=new Uint8Array(await selectedFile.arrayBuffer())}
  if(scope!==epoch||project!==projectId)return;
  if(bytes.length>T.MAX_BYTES)throw Error('size');
  const extension=name.split('.').at(-1).toLowerCase();
  const table=extension==='xlsx'?await NexusOfficeZip.readXlsx(bytes):T.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes),extension);
  const digest=await crypto.subtle.digest('SHA-256',bytes),sha=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  if(scope!==epoch||project!==projectId)return;
  const report=T.analyseTable(table,{name,sha,size:bytes.length});
  if(table.worksheet)report.worksheet=table.worksheet;
  analysis={table,report};sourceStamp={project,id:source?.id||null,text:source?.text||null};
  $('data-group').replaceChildren(option('-1',t('dataNone')),...table.columns.map((name,i)=>option(String(i),name)));
  $('data-metric').replaceChildren(option('-1',t('dataNone')),...table.columns.flatMap((name,i)=>report.column_stats[i].type==='numeric'?[option(String(i),name)]:[]));
  show();$('data-status').textContent=t('dataReady');renderStorage();
 }catch(error){if(scope===epoch){resetResult();$('data-status').textContent=t(error.message==='json-duplicate-key'?'dataDuplicateFields':'dataFailed')}}
};
$('data-group').onchange=show;$('data-metric').onchange=show;
$('data-chart').onclick=()=>{if(!analysis)return;try{const group=Number($('data-group').value),metric=Number($('data-metric').value),grouping=T.groupReport(analysis.table,group,metric),groups=grouping.groups.slice(0,T.GROUP_PREVIEW_LIMIT).filter(g=>metric<0||g.metric_mean!==null);if(!groups.length)throw Error('empty-chart');NexusLabUI.setChart({type:'bar',title:analysis.table.columns[group]+' ('+groups.length+'/'+grouping.group_count+')',labels:groups.map(g=>g.label.slice(0,80)),values:groups.map(g=>metric<0?g.count:g.metric_mean)});$('chart-card').scrollIntoView({block:'start',behavior:'smooth'})}catch{$('data-status').textContent=t('dataFailed')}};
$('data-copy').onclick=()=>{if(!analysis||!doc()||busy||summary.length>100000)return;if($('editor').value&&!confirm(t('discard')))return;$('editor').value=summary;editorDirty=true;stop();$('canvas-card').scrollIntoView({block:'start',behavior:'smooth'})};
$('data-chat').onclick=()=>{if(analysis&&!busy)window.NexusStudioUI?.stageChatContext(('Data analysis · '+analysis.report.source.name).slice(0,160),summary)};
$('data-export').onclick=()=>{if(!analysis||!confirm(t('plain')))return;const group=Number($('data-group').value),metric=Number($('data-metric').value);download(JSON.stringify({...analysis.report,...T.groupReport(analysis.table,group,metric)},null,2),'nexus-analysis.json','application/json')};
$('data-export-xlsx').onclick=()=>{
 if(!analysis)return;
 const {report}=analysis;
 const header=language==='fa'?
  ['ستون','نوع','خالی','تعداد عدد','میانگین','میانه','کمینه','بیشینه','منبع','SHA-256']:
  ['Column','Type','Missing','Numeric count','Mean','Median','Minimum','Maximum','Source','SHA-256'];
 const rows=report.column_stats.map(({name,type,missing,summary})=>[
  name,type,missing,summary?.count,summary?.mean,summary?.median,summary?.min,summary?.max,report.source.name,report.source.sha256
 ]);
 try{download(NexusOfficeZip.writeAnalysisWorkbook([header,...rows]),'nexus-analysis-summary.xlsx')}
 catch{$('data-status').textContent=t('dataFailed')}
};
window.addEventListener('keydown',event=>{
 // A dialog, drawer or input method may already own this keystroke.
 if(event.defaultPrevented||event.isComposing||event.keyCode===229)return;
 if(event.key==='Escape'){if(!event.repeat)stop();return}
 if(!(event.ctrlKey||event.metaKey)||event.altKey)return;
 if(event.key==='Enter'&&!event.shiftKey&&event.target===$('message')){event.preventDefault();if(busy||event.repeat)return;(modelInfo?.configured?$('prepare'):$('guide')).click()}
 if(event.shiftKey&&event.key.toLowerCase()==='s'){event.preventDefault();if(!$('save').disabled)$('save').click()}
});
window.NexusQualityUI=Object.freeze({cancel,clear,render,refreshStatus:capabilities,hasTransientWork:()=>Boolean(file||analysis)});applyLanguage();
})();
/* MERIKATION AI: opt-out chat-first mobile navigation; presentation-only. */
(()=>{'use strict';
const $=id=>document.getElementById(id),media=matchMedia('(max-width:780px)');
const targets=[
  ['conversation-card','chat','Chat','گفتگو'],
  ['projects-card','projects','Projects','پروژه‌ها'],
  ['vault-card','save','Save','ذخیره']
];
const tools=[
  ...($('device-model-card')?[['device-model-card','On-device AI','هوش مصنوعی روی دستگاه','◉','No API key; small English drafts','بدون کلید API؛ پیش‌نویس کوتاه انگلیسی']]:[]),
  ['canvas-card','Writing','نوشتن','¶','Draft and revisit versions','پیش‌نویس و بازبینی نسخه‌ها'],
  ['research-card','Research','پژوهش','⌕','Look up public sources','جست‌وجوی منابع عمومی'],
  ['music-card','Music Lab','موسیقی','♪','Compose and export WAV or MIDI','آهنگ‌سازی و خروجی WAV یا MIDI'],
  ['orchestra-card','Orchestra & vocal','ارکستر و آواز','♫','Arrange and mix your vocal','تنظیم ارکستر و میکس وکال'],
  ['data-card','Data analysis','تحلیل داده','∑','Summarize CSV and JSON','خلاصه‌سازی CSV و JSON'],
  ['chart-card','Charts','نمودارها','▥','Draw charts and export PNG','رسم نمودار و خروجی PNG'],
  ['sources-card','Sources','منابع','▤','Find text in your files','یافتن متن در فایل‌های پروژه'],
  ['profile-card','Assistant & memory','دستیار و حافظه','◎','Set project preferences','تنظیم ترجیحات پروژه'],
  ['code-card','Code','کدنویسی','‹›','Run reviewed JavaScript','اجرای JavaScript بازبینی‌شده'],
  ['reminders-card','Reminders','یادآورها','◷','Export a calendar reminder','خروجی یادآور برای تقویم'],
  ['tasks-card','Tasks','کارها','▦','Run a reviewed task plan','اجرای برنامهٔ بازبینی‌شدهٔ کارها'],
  ['astrology-card','Astrology','اخترشناسی','✧','Explore charts and transits','بررسی چارت و گذرها'],
  ['sky-card','Sky','آسمان','◐','Inspect local sky calculations','بررسی محاسبات آسمان']
];
const sections=[...targets.map(x=>x[0]),...tools.map(x=>x[0])];
if(sections.some(id=>!$(id))||!$('language')||!$('conversation-card'))return;
const main=document.querySelector('body>main');
const conversation=$('conversation-card'),workspace=conversation.parentElement;
// The static package initially nests this optional card inside closed model
// settings. Give it the same visible workspace destination as other tools.
if($('device-model-card'))conversation.after($('device-model-card'));
const returnToMessage=document.createElement('button');
returnToMessage.type='button';returnToMessage.className='secondary studio-return-to-message';
returnToMessage.onclick=()=>{openPanel('conversation-card');$('message').focus({preventScroll:true})};

const nav=document.createElement('nav');nav.id='studio-focus-nav';nav.setAttribute('aria-label','Primary Studio navigation');
const toggle=document.createElement('button');toggle.id='studio-focus-toggle';toggle.type='button';toggle.className='secondary';
const catalog=document.createElement('button');catalog.id='studio-tools-toggle';catalog.type='button';
catalog.setAttribute('aria-controls','studio-focus-tools');
const top=document.createElement('div');top.id='studio-focus-top';top.append(catalog,toggle);
const toolsTray=document.createElement('div');toolsTray.id='studio-focus-tools';toolsTray.hidden=true;
toolsTray.setAttribute('role','group');toolsTray.setAttribute('aria-label','Studio tools');
const toolHeading=document.createElement('h2');toolHeading.id='studio-focus-tools-title';
const search=document.createElement('input');search.id='studio-tool-search';search.type='search';
const noTools=document.createElement('p');noTools.className='help';noTools.hidden=true;noTools.setAttribute('role','status');
const toolsGrid=document.createElement('div');toolsGrid.className='studio-focus-tools-grid';
toolsTray.append(toolHeading,search,toolsGrid,noTools);
const onboarding=document.createElement('div');onboarding.id='studio-focus-onboarding';onboarding.className='studio-focus-onboarding';
onboarding.setAttribute('role','group');onboarding.setAttribute('aria-label','Getting started');
const hint=document.createElement('h2');onboarding.append(hint);
$('conversation-card').insertBefore(onboarding,$('conversation-card').children[1]||null);
const existingNav=document.querySelector('nav.tool-nav');existingNav.before(top,toolsTray);main.append(nav);
document.documentElement.classList.add('studio-enhanced');
const labels=[
  ['conversation-card','Chat','گفتگو','◫'],
  ['projects-card','Projects','پروژه‌ها','▤'],
  ['tools','Tools','ابزارها','▦'],
  ['vault-card','Save','ذخیره','◇']
];
const labelsToRefresh=[];
function labelButton(button,icon,en,fa,descriptionEn='',descriptionFa=''){
 const symbol=document.createElement('span');symbol.className='studio-control-icon';symbol.textContent=icon;
 symbol.setAttribute('aria-hidden','true');
 const label=document.createElement('span');label.className='studio-control-label';
 const title=document.createElement('span');label.append(title);
 const detail=document.createElement('small');
 if(descriptionEn)label.append(detail);
 button.append(symbol,label);
 labelsToRefresh.push(()=>{title.textContent=words(en,fa);detail.textContent=words(descriptionEn,descriptionFa)});
}
for(const [id,en,fa,icon] of labels){
 const button=document.createElement('button');button.type='button';button.className='studio-focus-tab';
 button.dataset.panel=id;
 labelButton(button,icon,en,fa);
 button.setAttribute('aria-controls',id==='tools'?'studio-focus-tools':id);
 button.addEventListener('click',()=>id==='tools'?openTools():openPanel(id));
 nav.append(button);
}
// Group existing destinations without duplicating panels or changing chat state.
const groups=[
 ['Write & research','نوشتن و پژوهش',['canvas-card','research-card','sources-card']],
 ['Create music','ساخت موسیقی',['music-card','orchestra-card']],
 ['Analyze & code','داده و کد',['data-card','chart-card','code-card']],
 ['Plan & organize','برنامه‌ریزی',['tasks-card','reminders-card']],
 ['Explore the sky','آسمان و طالع‌بینی',['sky-card','astrology-card']],
 ['Personalize','تنظیمات شخصی',['profile-card','device-model-card']]
];
const hints={
 'canvas-card':'write edit rewrite essay draft ویرایش بازنویسی مقاله متن',
 'research-card':'search web internet جستجو وب اینترنت',
 'sources-card':'files documents اسناد فایل',
 'music-card':'song piano melody آهنگ ملودی پیانو',
 'orchestra-card':'voice vocal mix صدا خوانندگی',
 'data-card':'table analyze جدول آمار',
 'chart-card':'graph plot رسم گراف',
 'code-card':'js script اسکریپت برنامه نویسی',
 'reminders-card':'remind calendar تقویم یادآوری',
 'tasks-card':'plan task فهرست وظایف برنامه ریزی',
 'astrology-card':'birth transit طالع بینی تولد',
 'sky-card':'moon stars ماه ستاره',
 'profile-card':'preferences memory ترجیحات حافظه',
 'device-model-card':'offline local ai آفلاین محلی'
};
const ungrouped=tools.map(([id])=>id).filter(id=>!groups.some(group=>group[2].includes(id)));
if(ungrouped.length)groups.push(['Other tools','سایر ابزارها',ungrouped]);
const toolButtons=new Map(),groupLabels=[];
for(const [groupEn,groupFa,ids] of groups){
 const heading=document.createElement('h3');
 heading.className='studio-tool-group';
 labelsToRefresh.push(()=>{heading.textContent=words(groupEn,groupFa)});
 toolsGrid.append(heading);groupLabels.push({heading,ids});
 for(const id of ids){
  const tool=tools.find(row=>row[0]===id);
  if(!tool)continue;
  const [,en,fa,icon,descriptionEn,descriptionFa]=tool;
  const button=document.createElement('button');button.type='button';
  button.dataset.panel=id;
  labelButton(button,icon,en,fa,descriptionEn,descriptionFa);
  labelsToRefresh.push(()=>button.setAttribute('aria-label',words(en,fa)));
  button.setAttribute('aria-controls',id);
  button.addEventListener('click',()=>openPanel(id));toolsGrid.append(button);
  toolButtons.set(id,button);
 }
}
let selected='conversation-card',focused=true,manual=false,toolsOpen=false;
const words=(en,fa)=>NexusLocales.label(document.documentElement.lang,en,fa);
const normalize=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').trim();
function filterTools(){
 const query=normalize(search.value).split(/\s+/).filter(Boolean);
 let results=0;
 for(const tool of tools){
  const text=normalize([words(tool[1],tool[2]),words(tool[4],tool[5]),...tool.slice(1,3),...tool.slice(4),hints[tool[0]]].join(' '));
  const visible=query.every(word=>text.includes(word));
  toolButtons.get(tool[0]).hidden=!visible;
  if(visible)results++;
 }
 for(const {heading,ids} of groupLabels){
  heading.hidden=!ids.some(id=>toolButtons.has(id)&&!toolButtons.get(id).hidden);
 }
 noTools.hidden=results!==0;
}
function refreshLabels(){
 returnToMessage.textContent=words('Back to message','بازگشت به پیام');
 toggle.textContent=focused?words('Show all sections','نمایش همهٔ بخش‌ها'):words('Focus on one section','تمرکز بر یک بخش');
 toggle.setAttribute('aria-pressed',String(focused));
 nav.setAttribute('aria-label',words('Primary Studio navigation','ناوبری اصلی مریکیشن'));
 toolsTray.setAttribute('aria-label',words('Studio tools','ابزارهای مریکیشن'));
 onboarding.setAttribute('aria-label',words('Getting started','شروع کار'));
 toolHeading.textContent=words('Choose a tool','انتخاب ابزار');
 catalog.textContent=toolsOpen?words('Close tools','بستن ابزارها'):words('Browse tools','دیدن ابزارها');
 catalog.setAttribute('aria-expanded',String(toolsOpen));
 search.placeholder=words('Search tools','جست‌وجوی ابزار');
 search.setAttribute('aria-label',search.placeholder);
 noTools.textContent=words('No tools match your search.','ابزاری با این جست‌وجو پیدا نشد.');
 labelsToRefresh.forEach(update=>update());
}
function layout(){
 document.documentElement.classList.toggle('studio-focus-mode',focused);
 nav.hidden=!focused;toolsTray.hidden=!toolsOpen;
 const usingTool=tools.some(([id])=>id===selected);
 const paired=focused&&!toolsOpen&&usingTool;
 workspace.classList.toggle('studio-chat-with-tool',paired);
 for(const id of sections)$(id).hidden=focused&&(toolsOpen||(id!==selected&&!(paired&&id===conversation.id)));
 if(paired){if(returnToMessage.parentElement!==$(selected))$(selected).prepend(returnToMessage)}
 else returnToMessage.remove();
 const category=toolsOpen||usingTool?'tools':selected;
 for(const button of nav.querySelectorAll('button')){
  const active=focused&&button.dataset.panel===category;
  button.setAttribute('aria-current',active?'page':'false');
 }
 refreshLabels();refreshOnboarding();syncTyping();requestAnimationFrame(syncTyping);
}
function moveTo(element){
 if(!focused)return;
 element.scrollIntoView({block:'start',behavior:'instant'});
}
function openPanel(id){
 if(!sections.includes(id))return false;
 selected=id;toolsOpen=false;layout();$(id).scrollIntoView({block:'start',behavior:'instant'});
 const heading=$(id).querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 return true;
}
function openTools(){
 if(!toolsOpen){search.value='';filterTools()}
 toolsOpen=true;layout();toolsTray.scrollIntoView({block:'start',behavior:'instant'});
 toolHeading.tabIndex=-1;toolHeading.focus({preventScroll:true});
}
function setFocus(on,explicit=false){
 if(explicit)manual=true;
 focused=Boolean(on);if(!focused)toolsOpen=false;
 layout();
 document.dispatchEvent(new Event('nexus-studio-chat-layout'));
 if(focused)moveTo(toolsOpen?toolsTray:$(selected));
}
const compare=document.createElement('button');
compare.id='pilot-compare';compare.type='button';compare.className='secondary';
compare.onclick=()=>document.dispatchEvent(new Event('merikation-compare'));
onboarding.after(compare);
function refreshOnboarding(){
 let state=null;try{state=window.NexusStudioUI?.snapshot()}catch{}
 const projects=state?.projects||[];
 const selectedProject=projects.find(p=>p.id===$('projects').value);
 const hasThread=selectedProject?.threads?.some(t=>!t.archived);
 const visible=!projects.length||!hasThread;
 onboarding.hidden=!visible;
 compare.hidden=!visible;
 compare.textContent=words('Compare two choices offline','مقایسهٔ دو انتخاب بدون اینترنت');
 if(!visible)return;
 hint.textContent=words('How can I help?','چطور کمک کنم؟');
}
toggle.addEventListener('click',()=>setFocus(!focused,true));
catalog.addEventListener('click',()=>toolsOpen?openPanel(selected):openTools());
search.addEventListener('input',filterTools);
media.addEventListener('change',()=>{if(!manual)setFocus(true)});
existingNav.addEventListener('click',event=>{
 if(!focused)return;
 const anchor=event.target.closest('a[href^="#"]');
 if(!anchor||!existingNav.contains(anchor))return;
 const id=anchor.getAttribute('href').slice(1);
 if(sections.includes(id)){event.preventDefault();openPanel(id)}
});
const observer=new MutationObserver(()=>refreshOnboarding());
observer.observe($('projects'),{childList:true});
observer.observe($('history'),{childList:true});
document.addEventListener('nexus-studio-language',()=>{refreshLabels();refreshOnboarding();filterTools()});
document.addEventListener('nexus-studio-open-chat',()=>openPanel('conversation-card'));
document.addEventListener('nexus-studio-open-canvas',()=>{
 if(openPanel('canvas-card'))$('editor').focus({preventScroll:true});
});
document.addEventListener('nexus-studio-private-clear',()=>{
 search.value='';filterTools();
 if(toolsOpen||(focused&&tools.some(([id])=>id===selected)))openPanel('conversation-card');
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||!toolsOpen||!toolsTray.contains(document.activeElement))return;
 event.preventDefault();
 if(search.value){search.value='';filterTools();return}
 openPanel(selected);
});
function openLinkedPanel(){if(location.hash)openPanel(location.hash.slice(1))}
window.addEventListener('hashchange',openLinkedPanel);
const textControls='input:not([type="checkbox"]):not([type="radio"]),textarea,select';
function syncTyping(){
 const active=document.activeElement;
 document.documentElement.classList.toggle('studio-focus-typing',Boolean(active?.matches?.(textControls)));
}
document.addEventListener('focusin',syncTyping);
document.addEventListener('focusout',()=>queueMicrotask(syncTyping));
window.NexusStudioFocus={searchHints:id=>hints[id]||"",openPanel,openTools,setFocus,isFocused:()=>focused,active:()=>toolsOpen?'tools':selected};
layout();
openLinkedPanel();
})();
/* MERIKATION AI Zen: conversation is the home on every screen. */
(()=>{'use strict';
const $=id=>document.getElementById(id),focus=window.NexusStudioFocus;
if(!focus||!$('studio-focus-top'))return;
document.documentElement.classList.add('nexus-zen-active');
const tr=(en,fa)=>NexusLocales.label(document.documentElement.lang,en,fa);
const make=(id,label)=>{const x=document.createElement('button');x.type='button';x.id=id;x.className='secondary';x.textContent=label;return x};
const bar=document.createElement('div');bar.id='nexus-zen-bar';
const menu=make('nexus-zen-menu','☰'),home=make('nexus-zen-home','MERIKATION'),newChat=make('nexus-zen-new','✎');
menu.setAttribute('aria-controls','nexus-zen-drawer');menu.setAttribute('aria-expanded','false');
const safety=document.createElement('small');safety.id='nexus-zen-storage-indicator';home.append(safety);
const mark=document.querySelector('.studio-brand .studio-mark');
if(mark)home.prepend(mark.cloneNode(true));
bar.append(menu,home,newChat);$('studio-focus-top').prepend(bar);
const shade=document.createElement('div'),drawer=document.createElement('aside');
shade.id='nexus-zen-shade';drawer.id='nexus-zen-drawer';shade.hidden=drawer.hidden=true;
drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');
const header=document.createElement('div');header.className='nexus-zen-drawer-head';
const title=document.createElement('strong'),close=make('nexus-zen-close','×');
header.append(title,close);
const find=document.createElement('input');find.type='search';find.maxLength=200;find.id='nexus-zen-find';
const archiveLabel=document.createElement('label');archiveLabel.className='nexus-zen-archived';
const archiveToggle=document.createElement('input');archiveToggle.id='nexus-zen-archived';archiveToggle.type='checkbox';
const archiveWords=document.createElement('span');archiveLabel.append(archiveToggle,archiveWords);
const history=document.createElement('div');history.id='nexus-zen-history';
const actions=document.createElement('div');actions.className='nexus-zen-links';
const nav=[['projects-card','Projects','پروژه‌ها'],['vault-card','Private archive','آرشیو خصوصی'],['profile-card','Preferences & memory','ترجیحات و حافظه']];
const links=nav.map(([id,en,fa])=>{const b=make('nexus-zen-'+id,'');b.addEventListener('click',()=>go(id));actions.append(b);return [b,en,fa]});
const full=make('nexus-zen-full','');full.addEventListener('click',()=>{dismiss();focus.setFocus(false,true)});actions.append(full);
const settings=document.createElement('details'),settingsTitle=document.createElement('summary');
settings.id='nexus-zen-settings';settings.append(settingsTitle);
const privacy=document.createElement('details'),privacyTitle=document.createElement('summary');
privacy.append(privacyTitle);settings.append(privacy);
const settingsControls=['studio-language-settings','studio-install-card','studio-privacy'].flatMap(id=>{
 const element=$(id);if(!element)return [];
 const anchor=document.createComment(id);element.before(anchor);
 return [{element,anchor,target:id==='studio-privacy'?privacy:settings}];
});
function placeSettings(){
 for(const {element,anchor,target} of settingsControls){
  if(focus.isFocused())target.insertBefore(element,target===settings?privacy:null);
  else anchor.after(element);
 }
}
placeSettings();document.addEventListener('nexus-studio-chat-layout',placeSettings);
$('studio-install-card')?.querySelector('a[href="#studio-privacy"]')?.addEventListener('click',()=>{privacy.open=true});
drawer.append(header,find,archiveLabel,history,actions,settings);document.body.append(shade,drawer);
let restore=null;
function dismiss(){if(drawer.hidden)return;drawer.hidden=shade.hidden=true;menu.setAttribute('aria-expanded','false');restore?.focus?.({preventScroll:true})}
function show(){restore=document.activeElement;drawer.hidden=shade.hidden=false;menu.setAttribute('aria-expanded','true');render();find.focus()}
function go(id){dismiss();focus.openPanel(id)}
function start(){
 dismiss();
 if(!window.NexusStudioUI?.startConversation(true))return;
 go('conversation-card');$('message').focus({preventScroll:true});
}
function render(){
 history.replaceChildren();
 const state=window.NexusStudioUI?.snapshot?.(),key=NexusStudio.searchKey,q=key(find.value);
 let n=0;
 // Inspect session state directly. The old hidden history pane may be filtered,
 // so it must not be the source of truth for the chat drawer.
 for(const project of [...(state?.projects||[])].reverse()){
  for(const thread of [...(project.threads||[])].reverse()){
   if(thread.isolated||(thread.archived&&!archiveToggle.checked))continue;
   const texts=thread.nodes||[];
   const preview=Array.from((texts.find(x=>x.role==='user')?.text||'').replace(/\s+/g,' ').trim().slice(0,144)).slice(0,72).join('');
   if(q&&![project.title,thread.title].some(x=>key(x).includes(q))&&!texts.some(x=>key(x.text).includes(q)))continue;
   const b=make('',preview&&/^(New conversation|گفتگوی جدید)$/i.test(thread.title)?preview:thread.title);
   b.removeAttribute('id');b.className='nexus-zen-chat-result';
   const detail=document.createElement('small');
   detail.textContent=project.title+(thread.archived?' · '+tr('Archived','آرشیوشده'):'');
   if(window.NexusStudioUI?.hasParkedDraft?.(project.id,thread.id))detail.textContent+=' · '+tr('Draft','پیش‌نویس');
   b.append(detail);
   const selection=window.NexusStudioUI?.selection?.();
   b.setAttribute('aria-current',thread.id===selection?.threadId&&project.id===selection?.projectId?'page':'false');
   b.addEventListener('click',()=>{
    if(window.NexusStudioUI?.openConversation?.(project.id,thread.id))go('conversation-card');
   });
   history.append(b);n++;if(n>=80)break;
  }
  if(n>=80)break;
 }
 if(!n){const p=document.createElement('p');p.className='help';p.textContent=tr('No matching conversations in this local session.','گفتگوی مطابقی در این نشست محلی نیست.');history.append(p)}
 else if(n>=80){const p=document.createElement('p');p.className='help';p.textContent=tr('Showing 80 conversations. Narrow the search to find more.','۸۰ گفتگو نمایش داده شده؛ برای یافتن موارد بیشتر جست‌وجو را دقیق‌تر کن.');history.append(p)}
}
function refreshSafety(){
 const s=window.NexusStudioUI?.uiStatus?.();
 if(!s)return;
 const unsaved=Boolean(s.lossRisk||s.dirty||s.unsavedForms||s.unsavedLocalMedia);
 safety.textContent=unsaved?tr('Unsaved changes','تغییرات ذخیره‌نشده'):
  s.vaultUnlocked?tr('Archive unlocked','آرشیو باز است'):tr('Temporary · not saved','موقت · ذخیره‌نشده');
 safety.dataset.unsaved=String(unsaved);
 newChat.style.visibility=s.threadReady||unsaved?'':'hidden';
 home.setAttribute('aria-label',tr('Back to chat: ','بازگشت به گفتگو: ')+safety.textContent);
}
function labels(){
 settingsTitle.textContent=tr('Settings','تنظیمات');
 privacyTitle.textContent=tr('Privacy policy','سیاست حریم خصوصی');
 title.textContent=tr('Conversations','گفتگوها');find.placeholder=tr('Search conversations','جست‌وجوی گفتگوها');find.setAttribute('aria-label',find.placeholder);
 archiveWords.textContent=tr('Show archived','نمایش گفتگوهای آرشیوشده');
 archiveToggle.setAttribute('aria-label',archiveWords.textContent);
 drawer.setAttribute('aria-label',tr('Conversations and settings','گفتگوها و تنظیمات'));
 for(const [b,en,fa] of links)b.textContent=tr(en,fa);
 full.textContent=tr('Advanced workspace','نمایش همهٔ بخش‌ها');
 for(const [b,en,fa] of [[menu,'Menu','منو'],[home,'Back to chat','بازگشت به گفتگو'],[newChat,'New conversation','گفتگوی جدید'],[close,'Close menu','بستن منو']])b.setAttribute('aria-label',tr(en,fa));
 render();refreshSafety();
}
menu.addEventListener('click',()=>drawer.hidden?show():dismiss());close.addEventListener('click',dismiss);shade.addEventListener('click',dismiss);
home.addEventListener('click',()=>go('conversation-card'));newChat.addEventListener('click',start);
document.addEventListener('nexus-studio-open-tools',()=>{dismiss();focus.openTools()});find.addEventListener('input',render);
archiveToggle.addEventListener('change',render);
document.addEventListener('nexus-studio-state',()=>{refreshSafety();if(!drawer.hidden)render()});
document.addEventListener('nexus-studio-private-clear',()=>{
 find.value='';archiveToggle.checked=false;history.replaceChildren();dismiss();
});
document.addEventListener('input',refreshSafety);
document.addEventListener('change',refreshSafety);
document.addEventListener('nexus-studio-media-state',refreshSafety);
document.addEventListener('nexus-studio-language',labels);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!drawer.hidden){event.preventDefault();dismiss()}
 if(drawer.hidden||event.key!=='Tab')return;
 const a=[...drawer.querySelectorAll('button,input,select,summary,a[href]')].filter(x=>!x.disabled&&x.getClientRects().length);
 if(event.shiftKey&&document.activeElement===a[0]){event.preventDefault();a.at(-1).focus()}
 else if(!event.shiftKey&&document.activeElement===a.at(-1)){event.preventDefault();a[0].focus()}
});
const more=make('nexus-zen-more','···');$('conversation-card').querySelector('.row').append(more);
more.setAttribute('aria-expanded','false');
more.setAttribute('aria-label',tr('Conversation options','گزینه‌های گفتگو'));
document.addEventListener('nexus-studio-language',()=>more.setAttribute('aria-label',tr('Conversation options','گزینه‌های گفتگو')));
function setChatOptions(open){
 document.documentElement.classList.toggle('nexus-chat-options-open',open);
 more.setAttribute('aria-expanded',String(open));more.textContent=open?'×':'···';
}
more.addEventListener('click',()=>setChatOptions(more.getAttribute('aria-expanded')!=='true'));
document.addEventListener('nexus-studio-show-chat-options',()=>setChatOptions(true));
labels();
})();

/* MERIKATION AI: honest chat composer and explicit archive shortcut.
 * Presentation only. All executions delegate to the existing reviewed actions.
 */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const required=['conversation-card','message','guide','prepare','request-review',
 'send-model','save','vault-card','language','branch-notice'];
if(required.some(id=>!$(id))||!window.NexusStudioUI?.uiStatus)return;
const words=(en,fa)=>NexusLocales.label(document.documentElement.lang,en,fa);
const box=document.createElement('section');box.id='studio-compose';box.className='studio-compose';
box.setAttribute('aria-label','Conversation actions');
const mode=document.createElement('details'),heading=document.createElement('summary');heading.id='studio-compose-heading';
const row=document.createElement('div');row.className='studio-compose-row';
const actions=document.createElement('details');actions.id='studio-compose-actions';
const actionToggle=document.createElement('summary');actionToggle.textContent='+';
const actionPanel=document.createElement('div');actionPanel.className='studio-compose-action-panel';
actions.append(actionToggle,actionPanel);
const toolsButton=document.createElement('button');toolsButton.id='nexus-zen-tools';toolsButton.type='button';toolsButton.className='secondary';
toolsButton.onclick=()=>{actions.open=false;document.dispatchEvent(new Event('nexus-studio-open-tools'))};
const attach=document.createElement('button');attach.type='button';attach.id='studio-compose-attach';attach.className='secondary';
const files=$('chat-file-panel');
attach.onclick=()=>{files.open=true;actions.open=false;$('chat-file').focus();$('chat-file').click()};
const study=$('study-mode').closest('label');
const select=document.createElement('select');select.id='studio-compose-mode';
select.add(new Option('','guide'));select.add(new Option('','model'));
const send=document.createElement('button');send.type='button';send.id='studio-compose-send';
const directRevoke=document.createElement('button');directRevoke.type='button';directRevoke.className='secondary';directRevoke.hidden=true;
let reviewPublic=false;
directRevoke.onclick=()=>{
 if(window.NexusStudioUI.modelAvailability().kind==='public')reviewPublic=!reviewPublic;
 window.NexusStudioUI.revokeDirectChat();
};
const save=document.createElement('button');save.type='button';save.id='studio-compose-save';save.className='secondary';
const config=document.createElement('button');config.type='button';config.id='studio-compose-config';config.className='secondary';
const modelStrip=document.createElement('div');modelStrip.id='studio-compose-model-info';modelStrip.className='studio-compose-model-info';modelStrip.hidden=true;
const modelState=document.createElement('p');modelState.id='studio-compose-model-state';modelState.className='help';modelState.setAttribute('role','status');modelState.setAttribute('aria-live','polite');
const modelCheck=document.createElement('button');modelCheck.id='studio-compose-model-check';modelCheck.type='button';modelCheck.className='secondary';
const modelSelectLabel=document.createElement('label');modelSelectLabel.id='studio-compose-choice-label';modelSelectLabel.htmlFor='studio-compose-choice';modelSelectLabel.hidden=true;
const modelSelectTitle=document.createElement('span');modelSelectTitle.textContent=words('Model','مدل');
const modelSelect=document.createElement('select');modelSelect.id='studio-compose-choice';
modelSelectLabel.append(modelSelectTitle,modelSelect);
modelStrip.append(modelState,modelSelectLabel,modelCheck);
const privacy=document.createElement('p');privacy.id='studio-compose-privacy';privacy.className='help';
privacy.setAttribute('role','note');
const storage=document.createElement('p');storage.id='studio-compose-storage';storage.className='help';storage.setAttribute('role','status');storage.setAttribute('aria-live','polite');
row.append(actions,select,send);
mode.append(heading,modelStrip,config,privacy);
const labButton=document.createElement('button');labButton.type='button';labButton.className='secondary';labButton.id='open-code-lab';
labButton.onclick=()=>{actions.open=false;window.NexusStudioFocus?.openPanel('code-card');$('code-suite').open=true};
const compareLocal=document.createElement('button');compareLocal.type='button';compareLocal.className='secondary';
compareLocal.onclick=()=>{actions.open=false;document.dispatchEvent(new Event('merikation-compare'))};
// Extract original sentences locally. No model, conversation history or network.
function localHighlights(source){
 if(source.length>60000)return [];
 const sentences=source.split(/\n+|(?<=[.!?؟])\s+|(?<=[。！？])/u).map(s=>s.trim()).filter(Boolean);
 const seen=new Set(),freq=new Map(),rows=[];
 const stop=new Set('the this that and for with from are was were have has about which would their they you در برای است این شده بود که های هایش اما یک به از را کرد میشود میکند'.split(' '));
 for(const text of sentences){
  const key=text.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,'').replace(/\p{M}/gu,'').replace(/\s+/gu,' ').replace(/[.?!؟。！？]+$/u,'');
  if(seen.has(key))continue;
  seen.add(key);
  const terms=new Set((key.match(/[\p{L}\p{N}]{2,}/gu)||[]).filter(term=>!stop.has(term)));
  for(const term of terms)freq.set(term,(freq.get(term)||0)+1);
  rows.push({text,terms,index:rows.length});
 }
 if(rows.length<3)return [];
 const covered=new Set(),chosen=[];
 const count=Math.min(3,Math.ceil(rows.length/3));
 for(let k=0;k<count;k++){
  let best=null,high=-Infinity;
  for(const row of rows){
   if(chosen.includes(row))continue;
   let score=0;
   for(const term of row.terms){
    const n=freq.get(term);
    if(n<rows.length)score+=covered.has(term)?-0.5:Math.log(n);
   }
   const overlap=[...row.terms].filter(term=>covered.has(term)).length;
   const novelty=1-overlap/Math.max(1,row.terms.size);
   score=score/Math.sqrt(row.terms.size||1)+0.05/(1+row.index)+0.2*novelty;
   if(/[\p{N}]|(?:^|\s)(?:however|therefore|because|but|اما|بنابراین|نتیجه|با این حال)(?:\s|،|,)/iu.test(row.text))score+=.3;
   if(score>high){high=score;best=row}
  }
  chosen.push(best);
  for(const term of best.terms)covered.add(term);
 }
 return chosen.sort((a,b)=>a.index-b.index).map(row=>row.text);
}
const highlights=document.createElement('button');
highlights.type='button';highlights.id='local-highlights';highlights.className='secondary';
highlights.onclick=()=>{
 actions.open=false;
 const source=$('message').value,lines=localHighlights(source);
 const dialog=document.createElement('dialog');dialog.className='pilot-dialog';
 dialog.setAttribute('aria-label',highlights.textContent);
 const note=document.createElement('p');
 note.textContent=source.length>60000?words('Use up to 60,000 characters.','حداکثر ۶۰ هزار نویسه وارد کن.'):
  lines.length?words('Original excerpts selected on this device. Check the full text for context.','این جمله‌ها روی دستگاه از متن اصلی انتخاب شدند. برای درک زمینه، متن کامل را هم بخوان.'):
  words('Write at least three different sentences or lines in the message box.','حداقل سه جمله یا سطر متفاوت در کادر پیام بنویس.');
 dialog.append(note);
 for(const line of lines){
  const p=document.createElement('p');p.dir='auto';p.style.overflowWrap='anywhere';p.textContent=line;dialog.append(p);
 }
 const close=document.createElement('button');close.type='button';close.textContent=words('Close','بستن');
 const clear=()=>{dialog.remove();document.removeEventListener('nexus-studio-private-clear',clear)};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',clear,{once:true});
 document.addEventListener('nexus-studio-private-clear',clear);
 dialog.append(close);document.body.append(dialog);dialog.showModal();
};
actionPanel.append(attach,toolsButton,compareLocal,labButton,highlights,study,directRevoke,save,storage,mode);
const disclosure=document.createElement('p');
disclosure.id='public-send-disclosure';disclosure.className='help';disclosure.hidden=true;
const transferNotice=Object.freeze({
 en:'Send shares your text and recent online messages with OpenRouter.',
 fa:'با ارسال، متن و پیام‌های آنلاین اخیر این گفتگو به OpenRouter می‌روند.',
 es:'Al enviar, compartes el texto y los mensajes recientes en línea con OpenRouter.',
 fr:'L’envoi transmet votre texte et les messages en ligne récents à OpenRouter.',
 de:'Beim Senden erhält OpenRouter deinen Text und die letzten Online-Nachrichten.',
 nl:'Bij verzenden ontvangt OpenRouter je tekst en recente online berichten.',
 ar:'عند الإرسال، يصل نصك ورسائلك الأخيرة عبر الإنترنت إلى OpenRouter.'
});
// Look only at the selected branch. Never treat a past answer as fresh inference.
function recoveryReader(){
 async function readBackup(raw,pass){
  const e=JSON.parse(raw),enc=new TextEncoder();
  const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  if(e.schema!=='nexus.studio.v1'||e.iterations!==310000||decode(e.iv).length!==12||
     decode(e.salt).length!==16||!pass||pass.length>512)throw Error();
  const material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:decode(e.salt),iterations:e.iterations},
   material,{name:'AES-GCM',length:256},false,['decrypt']);
  const additionalData=enc.encode([e.schema,e.iterations,e.revision,e.salt].join('|'));
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(e.iv),additionalData},key,decode(e.ciphertext));
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
  if(data.schema!==e.schema||!Array.isArray(data.projects))throw Error();
  return data;
 }
 const get=id=>document.getElementById(id);
 let epoch=0;
 function clear(){epoch++;get('pass').value='';get('file').value='';get('result').textContent=''}
 get('clear').onclick=clear;
 window.addEventListener('pagehide',clear);
 get('read').onclick=async()=>{
  const id=++epoch,file=get('file').files[0],pass=get('pass').value;
  get('pass').value='';get('result').textContent='…';
  try{
   if(!file||file.size>6291456)throw Error();
   const data=await readBackup(await file.text(),pass);
   if(id===epoch)get('result').textContent=JSON.stringify(data,null,2);
  }catch{if(id===epoch)get('result').textContent='Check the file, passphrase and browser support. فایل، رمز و پشتیبانی مرورگر را بررسی کن.'}
 };
}
function readerPage(){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MERIKATION AI · Offline reader</title>
<style>body{color:#eee;background:#13121c;font:17px/1.6 system-ui;max-width:48rem;margin:auto;padding:20px}button,input{box-sizing:border-box;font:inherit;padding:10px;max-width:100%;margin:6px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}h1{color:#9fe2c9;font-size:1.45rem}</style>
<h1>MERIKATION AI · Offline reader</h1>
<p>Open a trusted encrypted Studio v1 export offline. This viewer shows private data as readable JSON. It never writes to Studio. Clear when finished.</p>
<p lang="fa" dir="rtl">فقط فایل پشتیبان رمزگذاری‌شدهٔ خودت را باز کن. اطلاعات خصوصی به شکل متن خوانا نمایش داده می‌شود. در پایان پاک کن. این ابزار چیزی در برنامه تغییر نمی‌دهد.</p>
<label>Backup · پشتیبان<br><input type="file" id="file"></label><br><label>Passphrase · رمز<br><input type="password" autocomplete="off" id="pass"></label><br>
<button id="read">Read · خواندن</button> <button id="clear">Clear · پاک کردن</button>
<pre dir="auto" id="result"></pre><script>(${recoveryReader.toString()})();<\/script></html>`;
}
const readerDownload=document.createElement('button');
readerDownload.type='button';readerDownload.className='secondary';readerDownload.id='offline-reader';
readerDownload.onclick=()=>{
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([readerPage()],{type:'text/html'}));
 link.href=url;link.download='MERIKATION-Offline-Reader.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$('backup').after(readerDownload);
function priorAnswer(path,input){
 const prompt=input.trim();
 if(!prompt)return null;
 for(let i=path.length-1;i>0;i--){
  const q=path[i-1],a=path[i];
  if(q.role==='user'&&q.text.trim()===prompt&&!q.attached_files?.length&&
     a.role==='assistant'&&a.origin==='model')return a.text;
 }
 return null;
}
const previousAnswer=document.createElement('button');
previousAnswer.id='previous-local-answer';previousAnswer.type='button';
previousAnswer.hidden=true;previousAnswer.className='secondary';
function findEarlier(){
 const ui=window.NexusStudioUI,state=ui.uiStatus(),selection=ui.selection();
 if(state.busy||state.hasChatAttachments||state.attachmentLoading||state.archived||
    selection.branchBase!==undefined||!selection.threadId||!$('message').value.trim())return null;
 return priorAnswer(ui.activePath(),$('message').value);
}
let lookup;
function hideEarlier(){clearTimeout(lookup);previousAnswer.hidden=true}
$('message').addEventListener('input',()=>{
 hideEarlier();
 if($('message').value.trim())lookup=setTimeout(()=>{previousAnswer.hidden=!findEarlier()},300);
});
document.addEventListener('nexus-studio-private-clear',hideEarlier);
document.addEventListener('nexus-studio-state',()=>{if(!$('message').value.trim()||!previousAnswer.hidden)hideEarlier()});
previousAnswer.onclick=()=>{
 const answer=findEarlier();if(!answer){hideEarlier();return}
 const modal=document.createElement('dialog');modal.className='pilot-dialog';
 const note=document.createElement('p'),body=document.createElement('p'),close=document.createElement('button');
 note.textContent=words('Earlier answer in this conversation. Context may have changed. No message was sent.',
 'پاسخ قبلی همین گفتگو است. ممکن است شرایط تغییر کرده باشد. پیامی ارسال نشد.');
 body.dir='auto';body.style.whiteSpace='pre-wrap';body.style.overflowWrap='anywhere';body.textContent=answer;
 close.type='button';close.textContent=words('Close','بستن');close.onclick=()=>modal.close();
 const clear=()=>{modal.remove();document.removeEventListener('nexus-studio-private-clear',clear)};
 modal.addEventListener('close',clear,{once:true});document.addEventListener('nexus-studio-private-clear',clear);
 modal.append(note,body,close);document.body.append(modal);modal.showModal();
};
const privacyInfo=document.createElement('details'),privacyHeading=document.createElement('summary');
const dataNote=document.createElement('p'),contact=document.createElement('p');
contact.textContent='Maryam Najafi · maryamnajafi4991@gmail.com';
contact.style.overflowWrap='anywhere';
privacyInfo.append(privacyHeading,dataNote,contact);
actionPanel.append(privacyInfo);
const switchOnline=document.createElement('button');
switchOnline.id='studio-switch-online';switchOnline.type='button';
switchOnline.className='secondary';switchOnline.hidden=true;
switchOnline.onclick=()=>{
 const a=window.NexusStudioUI.modelAvailability();
 if(switchOnline.hidden||a.kind!=='public'||!a.configured||!(a.remainingRequests>0)||select.disabled)return;
 select.value='model';select.dispatchEvent(new Event('change'));
 $('message').focus({preventScroll:true});
};
box.append(row,previousAnswer,disclosure,switchOnline);
$('branch-notice').after(box);

/* Discover capability from a typed request; proposal only, never execute. */
const suggestions=document.createElement('div');suggestions.id='nexus-zen-suggestions';
attach.after(suggestions);
const offer=document.createElement('div');offer.id='nexus-zen-offer';offer.hidden=true;offer.setAttribute('role','status');box.after(offer);
// One reviewed discovery catalog: command, UI destination, languages, prompt field, aliases.
// Listing a capability never proves model or provider availability or grants execution.
const routes=Object.freeze([
 ...($('device-model-card')?[['device','device-model-card','On-device AI','هوش مصنوعی روی دستگاه',null,'local-ai']]:[]),
 ['orchestra','orchestra-card','Orchestra & vocal','ارکستر و آواز','orchestra-prompt','vocal'],
 ['music','music-card','Music Lab','موسیقی',null,'song'],
 ['research','research-card','Research','پژوهش','research-query','search'],
 ['data','data-card','Data analysis','تحلیل داده',null,'analyze'],
 ['chart','chart-card','Charts','نمودارها',null,''],
 ['code','code-card','Code','کدنویسی',null,''],
 ['remind','reminders-card','Reminders','یادآورها','reminder-title','reminders'],
 ['tasks','tasks-card','Tasks','وظایف',null,'task'],
 ['write','canvas-card','Writing','نوشتن',null,''],
 ['sources','sources-card','Sources','منابع',null,''],
 ['astrology','astrology-card','Astrology','اخترشناسی',null,''],
 ['sky','sky-card','Sky','آسمان',null,''],
 ['memory','profile-card','Memory','حافظه',null,''],
 ['github','studio-connections','GitHub','گیت‌هاب',null,'repo'],
 ['render','studio-connections','Render','رندر',null,'deploy'],
 ['connections','studio-connections','Connections','اتصال‌ها',null,'connect'],
 ['tools','studio-tool-directory','Capabilities','قابلیت‌ها',null,'help capabilities']
].map(row=>Object.freeze(row)));
const catalog=Object.freeze(routes.filter(row=>row[0]!=='tools').map(
 row=>Object.freeze({command:row[0],en:row[2],fa:row[3],
  kind:row[1]==='studio-connections'?'connection-review':'local-review'})));
const directory=document.createElement('section');directory.id='studio-capability-directory';
directory.hidden=true;directory.setAttribute('aria-label','Available capabilities');
const directoryTitle=document.createElement('strong'),directoryNote=document.createElement('p'),
 directoryItems=document.createElement('div'),directoryClose=document.createElement('button');
directoryClose.type='button';directoryClose.className='secondary';
const directorySearch=document.createElement('input'),emptyResults=document.createElement('p');
directorySearch.type='search';directorySearch.id='studio-capability-search';
emptyResults.setAttribute('role','status');
const searchText=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ').trim();
function filterDirectory(){
 const terms=searchText(directorySearch.value).split(' ').filter(Boolean);
 let count=0;
 for(const button of directoryItems.children){
  button.hidden=!terms.every(term=>button.dataset.search.includes(term));
  if(!button.hidden)count++;
 }
 emptyResults.hidden=count!==0;
}
directorySearch.addEventListener('input',filterDirectory);
directory.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 event.preventDefault();
 if(directorySearch.value){directorySearch.value='';filterDirectory();directorySearch.focus()}
 else directoryClose.click();
});
directory.append(directoryTitle,directoryNote,directorySearch,directoryItems,emptyResults,directoryClose);offer.after(directory);
function closeDirectory(){directory.hidden=true;directorySearch.value='';directoryItems.replaceChildren()}
directoryClose.onclick=()=>{closeDirectory();$('message').focus()};
function showDirectory(query=''){
 closeDirectory();directory.hidden=false;
 directory.setAttribute('aria-label',words('Available capabilities','قابلیت‌های در دسترس'));
 directoryTitle.textContent=words('MERIKATION AI capabilities','قابلیت‌های مریکیشن');
 directoryNote.textContent=words('Choose a command to fill the chat. Nothing runs until you review and approve it.',
  'یک فرمان را برای درج در گفتگو انتخاب کن. تا بازبینی و تأیید، هیچ کاری اجرا نمی‌شود.');
 directoryClose.textContent=words('Close','بستن');
 directorySearch.placeholder=words('Find a capability','جست‌وجوی قابلیت');
 directorySearch.setAttribute('aria-label',directorySearch.placeholder);
 emptyResults.textContent=words('No matching capabilities.','قابلیتی با این عبارت پیدا نشد.');
 for(const item of catalog){
  const b=document.createElement('button');b.type='button';b.className='secondary';
  b.textContent='/'+item.command+' · '+words(item.en,item.fa)+' · '+
   (item.kind==='connection-review'?words('Connection review','بازبینی اتصال'):words('Tool review','بازبینی ابزار'));
  const [,panel,,,,aliases]=routes.find(row=>row[0]===item.command);
  b.dataset.search=searchText(['/'+item.command,item.en,item.fa,aliases,window.NexusStudioFocus?.searchHints?.(panel)].join(' '));
  b.onclick=()=>{
   const draft=$('message').value.trim();
   if(draft&&!/^\/(tools|help|capabilities)$/i.test(draft)){
    const result=intent('/'+item.command);
    if(result)openReviewedSurface(result,draft);
    closeDirectory();return;
   }
   $('message').value='/'+item.command+' ';
   $('message').dispatchEvent(new Event('input',{bubbles:true}));
   closeDirectory();$('message').focus();
  };
  directoryItems.append(b);
 }
 directorySearch.value=query;filterDirectory();directorySearch.focus();
}
const explicitResearch=/^(?:search\s+(?:the\s+web\s+)?for|جست[\s\u200c]*و[\s\u200c]*جو\s+کن)\s+(.+)$/is;
function intent(value){
 const message=value.trim();
 const slash=/^\/([a-z-]+)(?:\s|$)/i.exec(message);
 if(slash){
  const command=slash[1].toLowerCase();
  const route=routes.find(x=>x[0]===command||(x[5]||'').split(' ').includes(command));
  return route?{route,query:message.slice(slash[0].length).trim()}:null;
 }
 const search=explicitResearch.exec(message);
 if(search)return {route:routes.find(row=>row[0]==='research'),query:search[1]};
 const reminder=/^(?:remind me (?:to )?|set (?:a )?reminder(?: for)?\s+|یادآوری کن\s+)(.+)$/i.exec(message);
 if(reminder)return {route:routes.find(row=>row[0]==='remind'),query:reminder[1]};
 if(window.NexusStudio.asksForChoice(message))return null;
 const s=message.slice(0,340).toLocaleLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ');
 if(!/(بساز|ساخت|تولید|طراحی|بنویس|تنظیم|compose|create|make|generate|write|analy[sz]e|search|find|draw|run|open|launch|list|show|check|اجرا|بررسی|تحلیل|نمایش|نشان\s*بده|وضعیت|باز\s*کن|بازکردن|برو\s+به|جست\s*و\s*جو)/i.test(s))return null;
 const kind=/(github|گیت\s*هاب|گیتهاب|pull requests?|درخواست(?:‌|\s)*ادغام)/i.test(s)?'github':
  /(render|رندر|deployment|deploy)/i.test(s)?'render':
  /(ارکستر|گروه کر|وکال|orchestra|choir|vocal)/i.test(s)?'orchestra':
  /(آهنگ|اهنگ|موسیقی|ملودی|music|song|melody)/i.test(s)?'music':
  /(چارت تولد|طالع|astrology|transit)/i.test(s)?'astrology':
  /(نمودار|chart|graph)/i.test(s)?'chart':
  /(کدنویسی|برنامه نویسی|code|javascript|python)/i.test(s)?'code':
  /(csv|tsv|json|داده|فایل|dataset|spreadsheet|data\s+analysis)/i.test(s)?'data':
  /(پژوهش|منبع علمی|research|wikipedia|crossref)/i.test(s)?'research':
  /(داستان|متن بنویس|essay|story|draft|writing\s+canvas|ویرایشگر\s+متن)/i.test(s)?'write':
  /(وظایف|task|workflow)/i.test(s)?'tasks':
  /(یادآور|reminders?)/i.test(s)?'remind':
  /(اتصال(?:ات)?|connections?)/i.test(s)?'connections':
  /(منابع|sources)/i.test(s)?'sources':
  /(حافظه|memory)/i.test(s)?'memory':
  /(آسمان|\bsky\b)/i.test(s)?'sky':null;
 const route=routes.find(x=>x[0]===kind);
 const prefix=kind==='research'?/^find\s+/i.exec(message):null;
 const query=kind==='research'||kind==='orchestra'?message.slice(prefix?.[0].length||0):'';
 return route?{route,query}:null;
}
/* Advisory mapping only; no operation is executed from text classification.
 * The connection dialog verifies actual provider permissions after a separate
 * user-triggered catalog load and requires explicit review before each action.
 */
// Only a literal, fenced JavaScript body is eligible for a local editor handoff.
// Descriptions such as "write code" are never converted into executable code.
function reviewedJavaScript(message){
 const source=/^(?:\/code|(?:please\s+)?run javascript)\s*:?\s*\r?\n```(?:javascript|js)\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(message.trim());
 if(!source||!source[1].trim()||source[1].length>100000)return null;
 return source[1];
}
// A proposal explains permissions before opening any separate tool review.
function toolBoundary(command){
 switch(command){
 case 'device': return words(
  'Small English drafting model on this device. About 167 MB initial download; data and battery use remain. Opening does not download or generate.',
  'مدل کوچک پیش‌نویس انگلیسی روی دستگاه؛ دانلود اولیه حدود ۱۶۷ مگابایت است و اینترنت و باتری مصرف می‌شود. بازکردن ابزار، دانلود یا تولید متن را شروع نمی‌کند.');
 case 'code': return words(
  'Local JavaScript worker: a literal fenced snippet may be copied into an empty editor. Run executes only the code shown. No network or private archive access is granted.',
  'اجرای محلی JavaScript: قطعه‌کد صریح و محصور ممکن است فقط در ویرایشگر خالی کپی شود. دکمهٔ اجرا فقط همان کد را اجرا می‌کند؛ دسترسی به شبکه یا آرشیو خصوصی داده نمی‌شود.');
 case 'research': return words(
  'Public research: the selected query leaves this device when you choose Search in the tool.',
  'پژوهش عمومی: عبارت انتخابی فقط با زدن دکمهٔ جست‌وجو در ابزار از دستگاه خارج می‌شود.');
 case 'github': case 'render': case 'connections': return words(
  'External account: opening connections may fetch an available-action catalog. Account reads or changes require the connector’s separate operation-specific review and permission.',
  'حساب خارجی: بازکردن اتصال‌ها ممکن است فهرست عملیات را دریافت کند. خواندن یا تغییر حساب نیازمند بازبینی و مجوز جداگانهٔ همان عملیات است.');
 case 'remind': return words(
  'Calendar reminder: the tool creates a file to import; it does not schedule a notification by itself.',
  'یادآور تقویمی: ابزار فایلی برای واردکردن به تقویم می‌سازد؛ خودش اعلان زمان‌بندی نمی‌کند.');
 case 'tasks': return words(
  'Local task workers: Run executes the plan shown. No autonomous execution starts here.',
  'کارهای محلی: دکمهٔ اجرا فقط طرح نمایش‌داده‌شده را اجرا می‌کند؛ اینجا اجرای خودکار شروع نمی‌شود.');
 default: return words(
  'Tool-specific review required. Opening this screen does not approve execution, sharing, saving or a connected-account change.',
  'بازبینی مخصوص ابزار الزامی است. بازکردن این صفحه مجوز اجرا، اشتراک‌گذاری، ذخیره یا تغییر حساب متصل نیست.');
 }
}
function connectionRequest(result,message){
 const kind=result.route[0];
 if(kind==='connections')return {};
 if(kind==='render')return {provider:'render',operation:'render.deploys'};
 if(kind!=='github')return null;
 const text=message.replace(/^\/[a-z-]+\s*/i,'').slice(0,340).toLocaleLowerCase();
 const operation=/(?:edit|commit|ویرایش|اصلاح\s+فایل|تغییر\s+فایل)/i.test(text)?'github.edit':
  /(?:branch|شاخه)/i.test(text)?'github.branch':
  /(?:file|readme|فایل)/i.test(text)?'github.file':
  /(?:pull\s*requests?|\bpr\b|درخواست(?:‌|\s)*ادغام)/i.test(text)?'github.pulls':null;
 return {provider:'github',operation};
}

/* Review-only multi-step chat checklist. This is not autonomous planning:
 * each step is a reviewed slash command supplied by the human. No work runs
 * from parsing, opening, or marking a step; tools enforce their own consent.
 */
const workflow=document.createElement('section');
workflow.id='studio-chat-workflow';workflow.className='studio-compose';
workflow.hidden=true;workflow.setAttribute('aria-label','Reviewed workflow');
directory.after(workflow);
let workflowState=null;
function workflowScope(){
 const selection=window.NexusStudioUI.selection?.()||{};
 return JSON.stringify([selection.projectId||null,selection.threadId||null]);
}
function isWorkflowRequest(message){return /^\/plan(?:\s|$)/i.test(message.trimStart())}
function parseWorkflow(message){
 const lines=message.replace(/\r\n?/g,'\n').split('\n');
 if(lines[0].trim().toLowerCase()!=='/plan'||lines.length<3||lines.length>7||
    message.length>1900)return {error:'Use /plan on its own line, then 2–6 tool commands on separate lines.'};
 const steps=[];
 for(const raw of lines.slice(1)){
  const line=raw.trim();
  if(!line||line.length>260||/[\x00-\x1f\x7f]/.test(line)||
     !/^\/[a-z-]+(?:[ \t]+\S.*)?$/i.test(line))
   return {error:'Every step must be a short /tool command; empty or unrecognized steps are rejected.'};
  const result=intent(line);
  if(!result||result.route[0]==='tools')
   return {error:'Unknown workflow tool. Use All tools to choose a supported /command.'};
  steps.push({line,result});
 }
 return {steps};
}
function clearWorkflow(){
 workflowState=null;workflow.hidden=true;workflow.replaceChildren();
}
function retainedWorkflow(){
 const state=window.NexusStudioUI.uiStatus();
 return Boolean(workflowState&&state&&!state.archived&&
  $('message').value===workflowState.draft&&workflowScope()===workflowState.scope);
}
function validWorkflow(){
 const state=window.NexusStudioUI.uiStatus();
 return Boolean(retainedWorkflow()&&state&&!state.busy&&!state.attachmentLoading);
}
function workflowError(reason){
 clearWorkflow();workflow.hidden=false;
 const p=document.createElement('p');p.textContent=words(reason,reason);
 const close=document.createElement('button');close.type='button';close.className='secondary';
 close.textContent=words('Close','بستن');close.onclick=()=>{clearWorkflow();$('message').focus()};
 workflow.append(p,close);
}
function openReviewedSurface(result,message){
 const state=window.NexusStudioUI.uiStatus();
 if(!state||state.busy||state.attachmentLoading||state.archived)return false;
 const [,panel,,,field]=result.route;
 const input=field?$(field):null;
 if(input&&!input.value&&result.query){
  const limit=field==='research-query'?250:input.maxLength;
  input.value=result.query.slice(0,limit>0?limit:480);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 // Open is an editor handoff, never a run. Preserve an already written code draft.
 if(panel==='code-card'){
  const snippet=reviewedJavaScript(message),code=$('code');
  if(snippet!==null&&code&&!code.value&&code.maxLength>=snippet.length){
   code.value=snippet;
   code.dispatchEvent(new Event('input',{bubbles:true}));
  }
 }
 if(panel==='studio-connections'){
  const request=connectionRequest(result,message);
  if(!window.NexusStudioConnections?.openFor?.(request)){
   const entry=$('studio-connections-open');
   if(entry&&!entry.disabled)entry.click();
  }
 }else window.NexusStudioFocus?.openPanel(panel);
 return true;
}
function workflowAction(p){return p==='started'?'wait':p==='succeeded'?'verify':p?'reconcile':'inspect'}
function workflowOutcomes(){
 const counts={succeeded:0,incomplete:0,running:0,unobserved:0,verified:false};
 for(const {observed} of workflowState.steps)counts[observed==='succeeded'?'succeeded':observed==='started'?'running':observed?'incomplete':'unobserved']++;
 return counts;
}
function workflowReport(){
 if(!retainedWorkflow())return null;
 return {
  schema:'nexus.workflow-review.v1',authority:'none',
  evidence:'tab-local-ui-and-human-acknowledgment-not-independent-proof',
  complete:workflowState.index===workflowState.steps.length,
  outcome_review:workflowOutcomes(),
  steps:workflowState.steps.map(step=>({
   command:step.result.route[0],request:step.line,
   opened:step.opened===true,acknowledged_by_user:step.acknowledged===true,
   local_ui_outcome:step.observed||null,next_review:workflowAction(step.observed)
  }))
 };
}
function showWorkflow(){
 if(!workflowState)return;
 workflow.hidden=false;workflow.replaceChildren();
 const title=document.createElement('strong');
 title.textContent=words('Your reviewed workflow','گردش‌کار قابل بازبینی');
 const info=document.createElement('p');info.className='help';
 info.textContent=words(
  'Opening a step does not run it. Local code and research can show a tab-observed outcome, not independent proof. Progress still requires your acknowledgment.',
  'بازکردن گام آن را اجرا نمی‌کند. نتیجهٔ اجرای کد و پژوهش فقط در همین برگه مشاهده می‌شود، نه به‌عنوان مدرک مستقل. پیشرفت همچنان به تأیید شما نیاز دارد.');
 const list=document.createElement('ol');
 workflowState.steps.forEach((step,i)=>{
  const item=document.createElement('li'),span=document.createElement('span');
  span.textContent=step.line+' · '+(i<workflowState.index?
   words('confirmed by you','به تأیید شما'):
   i===workflowState.index?words('current','گام فعلی'):words('not started','شروع‌نشده'));
  if(step.opened)span.textContent+=' · '+words('Review: '+workflowAction(step.observed),'بازبینی: '+({wait:'انتظار',verify:'راستی‌آزمایی',reconcile:'رفع نقص',inspect:'بررسی'})[workflowAction(step.observed)]);
  item.append(span);
  const boundary=document.createElement('small');boundary.className='help';
  boundary.textContent=' · '+toolBoundary(step.result.route[0]);
  item.append(boundary);
  if(step.observed){
   const observation=document.createElement('small');observation.className='help';
   const phase=step.observed;
   observation.textContent=' · '+(phase==='started'?
    words('Local tool started (awaiting result)','ابزار محلی شروع شد (در انتظار نتیجه)'):
    phase==='succeeded'?
    words('Local UI reported success · not independent proof','رابط محلی موفقیت را گزارش کرد؛ مدرک مستقل نیست'):
    phase==='partial'?
    words('Local UI reported partial result · not verified','رابط محلی نتیجهٔ ناقص گزارش کرد؛ راستی‌آزمایی نشده'):
    phase==='cancelled'?
    words('Local execution cancelled · no result','اجرای محلی لغو شد؛ نتیجه‌ای ثبت نشد'):
    words('Local UI reported failure · do not treat as success','رابط محلی شکست را گزارش کرد؛ موفقیت محسوب نمی‌شود'));
   item.append(observation);
  }
  if(i===workflowState.index){
   const open=document.createElement('button');open.type='button';open.className='secondary';
   open.textContent=words('Open tool for review','بازکردن ابزار برای بازبینی');
   open.onclick=()=>{
    if(!retainedWorkflow()){clearWorkflow();return}
    if(!validWorkflow())return;
    if(openReviewedSurface(step.result,step.line)){
     workflowState.opened=true;step.opened=true;showWorkflow();
    }
   };
   const done=document.createElement('button');done.type='button';done.className='secondary';
   done.textContent=['failed','cancelled','partial'].includes(step.observed)?
    words('Acknowledge incomplete result · continue','ثبت نتیجهٔ ناقص یا ناموفق و ادامه'):
    words('I reviewed this step · continue','این گام را بازبینی کردم؛ ادامه');
   done.disabled=!workflowState.opened||step.observed==='started';
   done.onclick=()=>{
    if(!retainedWorkflow()){clearWorkflow();return}
    if(!validWorkflow()||!workflowState.opened||step.observed==='started')return;
    step.acknowledged=true;workflowState.index++;workflowState.opened=false;showWorkflow();
   };
   item.append(open,done);
  }
  list.append(item);
 });
 const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';
 cancel.textContent=words('Discard workflow','حذف گردش‌کار');
 cancel.onclick=()=>{clearWorkflow();$('message').focus()};
 workflow.append(title,info,list);
 if(workflowState.index===workflowState.steps.length){
  const note=document.createElement('p');note.setAttribute('role','status');
  const {succeeded,incomplete,unobserved}=workflowOutcomes();
  note.textContent=words('Review complete; execution not verified. Local success / incomplete / unobserved: ','بازبینی پایان یافت؛ اجرا تأیید نشده. موفق محلی / ناقص / مشاهده‌نشده: ')+[succeeded,incomplete,unobserved].join(' / ');
  workflow.append(note);
 }
 workflow.append(cancel);
 const exportButton=document.createElement('button');exportButton.type='button';
 exportButton.className='secondary';exportButton.dataset.workflowReport='true';
 exportButton.textContent=words('Download review report','دریافت گزارش بازبینی');
 exportButton.onclick=()=>{
  const record=workflowReport();
  if(!record||!confirm(words(
   'Download an unencrypted report containing your workflow commands and local status? This is not verified execution evidence.',
   'گزارش بدون رمزگذاری شامل فرمان‌های گردش‌کار و وضعیت محلی دریافت شود؟ این مدرک اجرای تأییدشده نیست.')))return;
  download(JSON.stringify(record,null,2),'nexus-workflow-review.json','application/json');
 };
 workflow.append(exportButton);
}
function reviewWorkflow(message){
 closeDirectory();clearOffer();
 const parsed=parseWorkflow(message);
 if(parsed.error){workflowError(parsed.error);return}
 workflowState={draft:message,scope:workflowScope(),steps:parsed.steps.map(step=>({
  ...step,opened:false,acknowledged:false,runId:null,observed:null
 })),index:0,opened:false};
 showWorkflow();
}
// These UI events come from local tool controllers after an explicitly
// consented action; they are not authorization tokens or signed attestations.
document.addEventListener('nexus-studio-local-tool-lifecycle',event=>{
 if(!retainedWorkflow()||!workflowState.opened)return;
 const detail=event.detail;
 if(!detail||!['code','research'].includes(detail.tool)||
    !Number.isSafeInteger(detail.runId)||detail.runId<1||
    !['started','succeeded','partial','failed','cancelled'].includes(detail.phase))return;
 const step=workflowState.steps[workflowState.index];
 if(!step||step.result.route[0]!==detail.tool)return;
 if(detail.phase==='started'){step.runId=detail.runId;step.observed='started'}
 else if(step.runId===detail.runId&&step.observed==='started')step.observed=detail.phase;
 else return;
 showWorkflow();
});

let offeredDraft=null;
function clearOffer(){
 offeredDraft=null;offer.hidden=true;offer.replaceChildren();
}
/* Model replies are text-only and cannot operate tools. Honor explicit user
 * requests to open a tool, but never infer permission from a generic question.
 * A suggestion only opens a separate local/connection review surface.
 */
function explicitToolRequest(message){
 const value=message.trim();
 return value.startsWith('/')||explicitResearch.test(value)||
  /^(?:remind me(?: to)?|set (?:a )?reminder(?: for)?|یادآوری کن)\s+/i.test(value)||
  /^(?:please\s+)?(?:open|launch)\s+/i.test(value)||
  /^(?:لطفاً\s+)?(?:باز\s*کن|برو\s+به)\s+/u.test(value)||
  /^(?:لطفاً?\s+)?(?:ابزار|بخش|پنل)\s+.{1,60}\s+(?:را|رو)\s+باز\s*کن[.!؟]?$/u.test(value)||
  /^(?:please\s+)?analy[sz]e\s+(?:this\s+|the\s+)?(?:csv|tsv|json|dataset|spreadsheet)\b/i.test(value)||
  /^(?:please\s+)?run\s+(?:this\s+)?javascript\b/i.test(value)||
  /^(?:بررسی|نمایش)\s+وضعیت\s+انتشار\s+(?:در\s+)?رندر(?:\s|$)/u.test(value);
}
function suggestion(message){
 if(!window.NexusStudioFocus?.isFocused()||
    !explicitToolRequest(message))return null;
 return intent(message);
}
function offerTool(message,result){
 const [,panel,en,fa,field]=result.route;
 clearOffer();offeredDraft=message;offer.hidden=false;
 const p=document.createElement('p');
 p.textContent=words('Open '+en+' to review its inputs.','برای بازبینی ورودی‌ها، '+fa+' را باز کن.');
 const boundary=document.createElement('p');boundary.className='help';
 boundary.textContent=toolBoundary(result.route[0]);
 const open=document.createElement('button');open.type='button';open.textContent=words('Open '+en,'بازکردن '+fa);
 open.addEventListener('click',()=>{
  if($('message').value!==offeredDraft||window.NexusStudioUI.uiStatus().busy){clearOffer();return}
  clearOffer();
  openReviewedSurface(result,message);
 });
 const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='secondary';
 dismiss.textContent=words('Keep typing','ادامهٔ نوشتن');dismiss.addEventListener('click',()=>{clearOffer();$('message').focus()});
 const proceed=document.createElement('button');proceed.type='button';proceed.className='secondary';
 proceed.textContent=select.value==='model'?words('Review as model message','بازبینی برای ارسال به مدل'):
  words('Continue with local guide','ادامه با راهنمای محلی');
 proceed.addEventListener('click',()=>{
  // Bind continuation to this exact reviewed proposal, not a mutable
  // suggestion slot that may have been invalidated by unrelated UI updates.
  const current=$('message').value===message;
  clearOffer();
  const state=window.NexusStudioUI.uiStatus();
  if(!current||state.busy||state.archived)return;
  // The local guide is an existing consent-checked action and requires
  // a thread. Start it explicitly; never infer permission for a model.
  if(!state.threadReady&&!window.NexusStudioUI.startConversation()){
   refresh();return;
  }
  if(select.value==='guide'){$('guide').click();refresh();return}
  refresh();run({routeTools:false});
 });
 offer.append(p,boundary,open,proceed,dismiss);
}

let running=false,temporaryModel=false,lastModelChoices='',chosenMode=false;
function memoryCommand(value){
 const edit=/^(?:\/replace-memory(?:\s+|$)|اصلاح حافظه\s*[:：]\s*)/i.exec(value.trim());
 if(edit){
  const parts=value.trim().slice(edit[0].length).split('=>');
  return {edit:true,remove:false,note:parts.length===2?parts[0].trim():'',replacement:parts.length===2?parts[1].trim():''};
 }
 const remove=/^(?:\/forget(?:\s+|$)|فراموش کن\s*[:：]\s*)/i.exec(value.trim());
 const match=remove||/^(?:\/remember(?:\s+|$)|به خاطر بسپار\s*[:：]\s*)/i.exec(value.trim());
 return match?{remove:!!remove,note:value.trim().slice(match[0].length).trim()}:null;
}
// A late status response must never move a local draft onto one-tap online send.
function keepLocalDraft(mode,availability,text,hasFiles){
 return mode==='guide'&&availability.kind==='public'&&(text.length>0||hasFiles);
}
function needsModelSetup(){
 if(select.value!=='model')return false;
 const availability=window.NexusStudioUI.modelAvailability();
 return availability.kind==='device'?!availability.configured:
  availability.kind==='gateway'&&!$('gateway-token').value.trim();
}
function refresh(){
 const state=window.NexusStudioUI.uiStatus();
 if(!state)return;
 if(temporaryModel&&!state.hasChatAttachments){select.value='guide';temporaryModel=false;chosenMode=true}
 const availability=window.NexusStudioUI.modelAvailability();
 const canDefaultToModel=availability.configured&&(availability.kind!=='public'||availability.remainingRequests>0);
 const retained=!chosenMode&&!temporaryModel&&canDefaultToModel&&
  keepLocalDraft(select.value,availability,$('message').value,state.hasChatAttachments);
 if(!chosenMode&&!temporaryModel&&canDefaultToModel&&!retained)select.value='model';
 switchOnline.hidden=!retained||state.busy||state.attachmentLoading||state.hasChatAttachments||state.archived||state.pendingReview;
 switchOnline.textContent=words('Online chat ready · Switch to OpenRouter','چت آماده است · تغییر به OpenRouter');
 const direct=select.value==='model'&&window.NexusStudioUI.directChatAllowed?.();
 const online=select.value==='model'&&availability.kind==='public';
 readerDownload.textContent=words('Download offline reader (backup separately)','دانلود ابزار آفلاین خواندن پشتیبان (فایل پشتیبان را جدا بگیر)');
 disclosure.hidden=!online;
 previousAnswer.textContent=words('View previous answer offline','مشاهدهٔ پاسخ قبلی بدون ارسال');
 privacyHeading.textContent=words('Privacy and feedback','حریم خصوصی و بازخورد');
 dataNote.textContent=words(
  'Render hosts this pilot. Online chat goes through OpenRouter to a model provider. Processing may occur abroad. Provider retention varies. Avoid sensitive data. Use review before sending in +. Clear local archives and downloaded copies separately. For access or deletion requests, contact the creator. To share optional ratings, email only the feedback JSON. Email reveals your address.',
  'میزبان این نسخه Render است. چت آنلاین از طریق OpenRouter به ارائه‌دهندهٔ مدل می‌رسد. پردازش ممکن است در کشورهای دیگر انجام شود و زمان نگهداری متفاوت است. اطلاعات حساس نفرست. بازبینی پیش از ارسال را از + فعال کن. آرشیو محلی و فایل‌های دانلودی را جداگانه پاک کن. برای درخواست دسترسی یا حذف با سازنده تماس بگیر. برای بازخورد اختیاری فقط فایل ارزیابی را ایمیل کن. نشانی ایمیلت دیده می‌شود.');
 const locale=document.documentElement.lang;
 const notice=Object.hasOwn(transferNotice,locale)?transferNotice[locale]:transferNotice.en;
 if(disclosure.textContent!==notice)disclosure.textContent=notice;
 directRevoke.hidden=!online&&!direct;
 directRevoke.textContent=online?(reviewPublic?words('Use one-tap send','ارسال با یک لمس'):
  words('Review before sending','بازبینی پیش از ارسال')):words('Turn off direct chat','لغو ارسال مستقیم گفتگو');
 if(offeredDraft!==null&&($('message').value!==offeredDraft||state.archived))clearOffer();
 if(workflowState&&!retainedWorkflow())clearWorkflow();
 const model=select.value==='model',ready=!state.busy&&!state.attachmentLoading&&(!state.threadReady||!state.archived);
 $('message').placeholder=words('Write a message…','پیامت را بنویس…');
 actionToggle.setAttribute('aria-label',words('Add to conversation','افزودن به گفتگو'));
 actionToggle.title=actionToggle.getAttribute('aria-label');
 highlights.hidden=!$('message').value.trim()||state.busy;
 highlights.textContent=words('Key sentences offline','جمله‌های کلیدی آفلاین');
 labButton.textContent=words('Code and tests','کد و آزمون‌ها');
 compareLocal.textContent=words('Compare choices offline','مقایسهٔ آفلاین');
 toolsButton.textContent=words('Tools','ابزارها');
 attach.textContent=words('Attach files','پیوست فایل');
 attach.disabled=state.busy||state.attachmentLoading||state.archived;
 $('stop').hidden=!state.busy||(state.answering&&window.NexusStudioFocus?.isFocused());
 heading.textContent=model?words('AI model options','گزینه‌های مدل هوش مصنوعی'):words('Response settings','تنظیمات پاسخ');
 box.setAttribute('aria-label',words('Conversation actions','گزینه‌های گفتگو'));
 select.setAttribute('aria-label',words('Choose how to respond','روش پاسخ را انتخاب کن'));
 for(const b of suggestions.children)b.textContent=words(b.dataset.en,b.dataset.fa);
 const privateChat=/^\/temporary$/i.test($('message').value.trim());
 const tool=suggestion($('message').value);
 const planning=isWorkflowRequest($('message').value);
 const memory=memoryCommand($('message').value);
 send.textContent=memory?memory.edit?words('Review memory correction','بازبینی اصلاح حافظه'):memory.remove?words('Review memory removal','بازبینی حذف یادداشت'):words('Review memory note','بازبینی یادداشت حافظه'):planning?words('Review workflow','بازبینی گردش‌کار'):privateChat?words('Start temporary chat','شروع گفتگوی موقت'):tool?words('Review '+tool.route[2],'بازبینی '+tool.route[3]):needsModelSetup()?words('Set up AI','راه‌اندازی مدل'):model&&(online?reviewPublic:!direct&&availability.kind!=='device')?words('Review and send','بازبینی و ارسال'):words('Send','ارسال');
 if(state.answering)send.textContent=words('Stop','توقف');
 send.disabled=state.answering?false:!ready||!window.NexusStudio.hasChatText($('message').value);
 send.setAttribute('aria-label',send.textContent);
 select.disabled=state.busy;
 select.options[0].textContent=words('Local guide · not AI','راهنمای محلی (غیرمولد)');
 select.options[1].textContent=availability.kind==='device'?words('On-device AI','مدل روی دستگاه'):
  availability.kind==='public'?words('Online · OpenRouter','آنلاین · OpenRouter'):
  direct?words('Direct chat','گفتگوی مستقیم'):words('AI model','مدل هوش مصنوعی');
 const available=window.NexusStudioUI.availableModelOptions?.()||[];
 const signature=JSON.stringify(available);
 if(signature!==lastModelChoices){
  lastModelChoices=signature;
  modelSelect.replaceChildren(...available.map(item=>{
   const opt=document.createElement('option');opt.value=item.slot;
   opt.textContent=item.model+' · '+item.providerHost;return opt;
  }));
 }
 modelSelectLabel.hidden=!model||available.length<2;
 modelSelectTitle.textContent=words('Model','مدل');
 modelSelect.value=availability.slot||'primary';
 modelSelect.disabled=state.busy||state.attachmentLoading;
 modelStrip.hidden=!model;
 modelCheck.disabled=state.busy||state.attachmentLoading;
 modelCheck.textContent=availability.kind==='device'?
  words('Check local model','بررسی مدل روی دستگاه'):
  availability.kind==='public'?words('Check online chat','بررسی گفتگوی آنلاین'):
  words('Check gateway settings','بررسی تنظیمات درگاه');
 modelState.textContent=!model?'':availability.kind==='public'?
  availability.remainingRequests>0?words('Online text chat via OpenRouter','گفتگوی متنی آنلاین از طریق OpenRouter'):
   words('Online chat is temporarily unavailable.','گفتگوی آنلاین موقتاً در دسترس نیست.'):
  availability.kind==='device'?
  (availability.configured?words('On-device · '+availability.model+' · limited accuracy.',
   'روی دستگاه · '+availability.model+' · دقت محدود.'):
   words('Load the on-device model to continue.',
    'برای ادامه، مدل را روی دستگاه بارگذاری کن.')):
  !availability.checked?words('Gateway model not checked. Check settings before requesting an AI reply.',
    'مدل درگاه هنوز بررسی نشده است. پیش از درخواست پاسخ، تنظیمات را بررسی کن.'):
  !availability.configured?words('No model configured at this gateway. Local guide is still available.',
    'در این درگاه مدلی پیکربندی نشده است؛ راهنمای محلی همچنان در دسترس است.'):
  availability.localReadiness==='LOCAL_BUDGET_UNAVAILABLE'?
  words('Local request budget storage unavailable. Model requests are blocked; provider access unverified.',
    'ذخیرهٔ سهمیهٔ محلی در دسترس نیست. درخواست مدل مسدود است؛ اتصال ارائه‌دهنده تأیید نشده است.'):
  availability.localReadiness==='LOCAL_BUDGET_EXHAUSTED'?
  words('Local request budget exhausted. Model requests are blocked; provider access unverified.',
    'سهمیهٔ محلی تمام شده است. درخواست مدل مسدود است؛ اتصال ارائه‌دهنده تأیید نشده است.'):
  availability.localReadiness==='READY_TO_TEST'?
  words(availability.model+' · '+availability.providerHost+' · '+availability.remainingRequests+' local attempt(s) remain. Ready to test configuration only; provider access, billing and quality unverified.',
    availability.model+' · '+availability.providerHost+' · '+availability.remainingRequests+' درخواست محلی باقی مانده است. فقط پیکربندی برای آزمایش آماده است؛ اتصال، هزینه و کیفیت تأیید نشده‌اند.'):
  words(availability.model+' · '+availability.providerHost+' · configured only; real access and quality are not verified.',
    availability.model+' · '+availability.providerHost+' · فقط پیکربندی تأیید شده؛ دسترسی و کیفیت واقعی هنوز بررسی نشده‌اند.');
 save.textContent=state.vaultUnlocked?words('Save encrypted session','ذخیرهٔ رمزگذاری‌شدهٔ نشست'):words('Set up private archive','تنظیم آرشیو خصوصی');
 // Never bypass the existing noForms() gate, including unread chat drafts.
 const pendingDraft=Boolean($('message').value.trim());
 save.disabled=state.busy||(state.vaultUnlocked&&(state.unsavedForms||pendingDraft));
 config.hidden=!model;
 config.disabled=state.busy;
 config.textContent=words('Model settings','تنظیمات مدل');
 privacy.textContent=model&&availability.kind==='public'?
  words('Send shares this message and recent online turns with OpenRouter.','با ارسال، این پیام و پیام‌های آنلاین اخیر همین گفتگو به OpenRouter می‌روند.'):
  model&&availability.kind==='device'?
  words('Text stays on this device during generation. Loading the model requires separate download consent.',
        'متن هنگام تولید پاسخ روی همین دستگاه می‌ماند. بارگذاری مدل نیاز به تأیید جداگانهٔ دانلود دارد.'):
  model?
  words('The review shows what will be sent and where. The provider may charge for use.',
        'پیش‌نمایش، متن ارسالی و مقصد را نشان می‌دهد. ارائه‌دهنده ممکن است هزینه بگیرد.'):
  words('Local guide only — not generative AI. It cannot read attached files or contact a provider.',
        'فقط راهنمای محلی است، نه هوش مصنوعی مولد؛ فایل پیوست نمی‌خواند یا با ارائه‌دهنده تماس نمی‌گیرد.');
 storage.textContent=state.vaultUnlocked?
  state.lossRisk?
   words('Work is not fully saved. Drafts stay in this tab.',
         'همهٔ تغییرات ذخیره نشده‌اند. پیش‌نویس‌ها در همین برگه می‌مانند.'):
   words('Encrypted archive unlocked. Use Save to retain changes; keep a separate encrypted backup.',
         'آرشیو رمزگذاری‌شده باز است. برای نگهداری تغییرات ذخیره کن و پشتیبان رمزگذاری‌شدهٔ جدا داشته باش.'):
  words('No encrypted archive is unlocked. This work can be lost if the tab closes.',
        'آرشیو رمزگذاری‌شده‌ای باز نیست. با بسته‌شدن برگه ممکن است کار از بین برود.');
}
function run({routeTools=true}={}){
 // The send button can briefly lag a newly created first conversation.
 // Authoritative UI state and the draft, not a stale disabled flag, gate work.
 const state=window.NexusStudioUI.uiStatus();
 if(running||!state||state.busy||state.attachmentLoading||(state.threadReady&&state.archived)||
    !window.NexusStudio.hasChatText($('message').value))return;
 const message=$('message').value;
 const note=memoryCommand(message);
 if(note!==null){
  clearOffer();closeDirectory();
  if(window.NexusStudioUI.stageMemoryNote?.(note.note,note.remove,note.replacement??null)){
   window.NexusStudioFocus?.openPanel('profile-card');
   $('status').textContent=words('Memory draft only. Review and Apply preferences; save separately.','فقط پیش‌نویس حافظه است. بازبینی و اعمال ترجیحات؛ ذخیره جداگانه.');
  }else $('status').textContent=note.edit?words('Use /replace-memory exact old note => new note. One unique match is required.','اصلاح حافظه: متن دقیق قدیمی => متن جدید. یک تطابق یکتا لازم است.'):note.remove?words('Removal unavailable. Use one exact, unique saved note in a regular project with no pending draft.','حذف ممکن نیست. متن دقیق یک یادداشت یکتا را در پروژه عادی و بدون پیش‌نویس وارد کن.'):words('Memory draft unavailable. Select a regular project, finish existing drafts, and use one line (1–500 characters).','پیش‌نویس حافظه ممکن نیست. پروژه عادی را انتخاب کن، پیش‌نویس‌های قبلی را تکمیل کن و یک خط (۱ تا ۵۰۰ نویسه) بنویس.');
  refresh();return;
 }
 if(isWorkflowRequest(message)){reviewWorkflow(message);return}
 if(/^\/temporary$/i.test(message.trim())){
  if(window.NexusStudioUI.startConversation(true,{isolated:true}))$('message').focus();
  return;
 }
 // A declined tool offer has no route. Match suggestion()'s null contract.
 const tool=routeTools?suggestion(message):null;
 if(tool?.route[0]==='tools'){clearOffer();showDirectory();return}
 if(tool){closeDirectory();offerTool(message,tool);return}
 if(needsModelSetup()){
  if(window.NexusStudioUI.showSafetyNote(message))return;
  if(!window.NexusStudioFocus?.openPanel('device-model-card')){
   config.click();$('gateway-token').focus();
  }
  return;
 }
 if(!window.NexusStudioUI.uiStatus().threadReady&&!window.NexusStudioUI.startConversation()){
  window.NexusStudioUI.showSafetyNote(message);refresh();return;
 }
 running=true;
 try{
  if(select.value==='model'){
   const publicSend=!reviewPublic&&window.NexusStudioUI.modelAvailability().kind==='public';
   if(publicSend)window.NexusStudioUI.sendPublicText();
   else $('prepare').click();
   const safety=$('studio-safety-note');
   if(safety&&!safety.hidden){
    actions.open=false;safety.focus({preventScroll:true});safety.scrollIntoView({block:'nearest'});return;
   }
   if(!$('request-review').hidden){
    if(window.NexusStudioUI.modelAvailability().kind==='device'){$('send-model').click();return}
    if(window.NexusStudioUI.sendDirectChat?.())return;
    actions.open=false;
    const reviewHeading=$('request-review').querySelector('h3');
    if(reviewHeading){reviewHeading.tabIndex=-1;reviewHeading.focus({preventScroll:true})}
    $('request-review').scrollIntoView({block:'nearest'});
   }else if(window.NexusStudioUI.modelAvailability().kind!=='public'){actions.open=true;mode.open=true;select.focus()}
  }else{
   $('guide').click(); // Existing source/attachment validation; never a network call.
   $('message').focus({preventScroll:true});
  }
 }finally{running=false;refresh()}
}
send.addEventListener('click',()=>{if(window.NexusStudioUI.uiStatus().answering){$('stop').click();return}run()});
save.addEventListener('click',()=>{
 const state=window.NexusStudioUI.uiStatus();
 if(!state||state.busy||save.disabled)return;
 actions.open=false;
 if(!state.vaultUnlocked){window.NexusStudioFocus?.openPanel('vault-card');$('passphrase').focus({preventScroll:true});return}
 $('save').click(); // Existing noForms() gate, vault encryption and user feedback.
 refresh();
});
config.addEventListener('click',()=>{
 document.dispatchEvent(new Event('nexus-studio-show-chat-options'));
 const settings=$('studio-model-settings');if(!settings)return;
 settings.open=true;
 settings.scrollIntoView({block:'nearest'});
 settings.querySelector('summary')?.focus({preventScroll:true});
});
modelCheck.addEventListener('click',()=>{
 if(modelCheck.disabled)return;
 if(window.NexusStudioUI.modelAvailability().kind==='public')void window.NexusStudioUI.checkPublicChat();
 else $('check-model').click();
});
modelSelect.addEventListener('change',()=>{
 if(!window.NexusStudioUI.selectModelSlot?.(modelSelect.value))refresh();
 else {clearOffer();closeDirectory();refresh()}
});
select.addEventListener('change',()=>{
 chosenMode=true;temporaryModel=false;clearOffer();closeDirectory();
 if(select.value!=='model')window.NexusStudioUI.revokeDirectChat?.();
 window.NexusStudioUI.revokeModelReview?.();
 refresh();
});
suggestions.addEventListener('click',()=>{actions.open=false});
document.addEventListener('click',event=>{if(actions.open&&!box.contains(event.target))actions.open=false});
actions.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&actions.open){event.preventDefault();actions.open=false;actionToggle.focus()}
});
document.addEventListener('nexus-studio-private-clear',()=>{actions.open=false;clearOffer();closeDirectory();clearWorkflow()});
$('message').addEventListener('input',refresh);
$('message').addEventListener('keydown',event=>{
 if(!event.defaultPrevented&&event.key==='Enter'&&!event.shiftKey&&!event.altKey&&!event.isComposing&&event.keyCode!==229&&
    document.documentElement.classList.contains('studio-focus-mode')){
  event.preventDefault();
  // Studio's older window-level shortcut would otherwise also dispatch a
  // local guide when no model was configured. Stop this duplicate event ONLY
  // in focused mode; full-view shortcuts retain their previous behavior.
  event.stopPropagation();
  if(!event.repeat)run();
 }
});
document.addEventListener('nexus-studio-language',()=>{if(!directory.hidden)showDirectory(directorySearch.value);refresh()});
document.addEventListener('nexus-studio-state',refresh);
document.addEventListener('nexus-studio-chat-layout',refresh);
document.addEventListener('nexus-studio-open-chat',()=>{
 clearOffer();closeDirectory();
 if(select.value==='guide'){temporaryModel=true;select.value='model'}
 $('chat-file-panel').open=true;refresh();
 $('message').focus({preventScroll:true});
});
window.NexusStudioCompose={refresh,mode:()=>select.value,catalog:()=>catalog,useDevice:()=>{select.value='model';temporaryModel=false;refresh()}};
refresh();
})();
/* NEXUS: reviewed, temporary image analysis inside chat. Image bytes never enter the archive. */
(() => {'use strict';
const $ = id => document.getElementById(id);
if (!window.NexusStudioUI?.selection || !$('studio-compose') || !$('conversation-card')) return;
const words = (en, persian) => NexusLocales.label(document.documentElement.lang,en,persian);
const panel = document.createElement('details'); panel.id = 'studio-vision-panel';
panel.className = 'studio-vision-panel';
const title = document.createElement('summary');
const help = document.createElement('p'); help.className = 'help';
const connectionActions=document.createElement('div');connectionActions.className='row';
const checkButton=document.createElement('button');checkButton.type='button';checkButton.className='secondary';checkButton.id='studio-vision-check';
const settingsButton=document.createElement('button');settingsButton.type='button';settingsButton.className='secondary';settingsButton.id='studio-vision-settings';
connectionActions.append(checkButton,settingsButton);
const label = document.createElement('label');
const picker = document.createElement('input'); picker.type = 'file'; picker.id = 'studio-vision-file';
picker.accept = '.png,.jpg,.jpeg,image/png,image/jpeg';
const preview = document.createElement('img'); preview.id = 'studio-vision-preview'; preview.alt = '';
preview.hidden = true; preview.style.cssText = 'max-width:min(100%,430px);max-height:320px;object-fit:contain;margin:12px 0;border-radius:12px';
const fileDetail = document.createElement('p'); fileDetail.className = 'help';
const questionLabel = document.createElement('label');
const question = document.createElement('textarea'); question.id = 'studio-vision-question'; question.maxLength = 4000;
question.rows = 2;
const reviewButton = document.createElement('button'); reviewButton.type = 'button'; reviewButton.id = 'studio-vision-review';
const reviewBox = document.createElement('div'); reviewBox.id = 'studio-vision-review-box'; reviewBox.hidden = true;
const reviewDetail = document.createElement('pre'); reviewDetail.id = 'studio-vision-request-detail';
reviewDetail.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere';
const sendButton = document.createElement('button'); sendButton.id = 'studio-vision-send';
sendButton.type = 'button'; sendButton.disabled = true;
reviewBox.append(reviewDetail, sendButton);
const clearButton = document.createElement('button'); clearButton.type = 'button'; clearButton.className = 'secondary';
clearButton.id = 'studio-vision-clear';
const status = document.createElement('p'); status.id = 'studio-vision-status'; status.setAttribute('role','status');
status.setAttribute('aria-live','polite'); status.className = 'help';
label.append(picker); questionLabel.append(question);
panel.append(title, help, connectionActions, label, preview, fileDetail, questionLabel, reviewButton, clearButton, reviewBox, status);
$('studio-compose').after(panel);
const quick = document.createElement('button'); quick.type = 'button'; quick.id = 'studio-vision-open';
quick.className = 'secondary';
$('nexus-zen-suggestions')?.append(quick);
quick.addEventListener('click', () => {panel.open = true;picker.focus()});
const MAX_IMAGE = 1500000, MAX_SIDE = 4096, MAX_PIXELS = 8000000;
let epoch = 0, image = null, pending = null, controller = null, sending = false, reading = false;
const msg = (en, persian) => {status.textContent = words(en,persian)};
const fingerprint = () => {
 const s = window.NexusStudioUI.selection();
 return s ? {projectId:s.projectId,threadId:s.threadId,head:s.head,revision:s.revision,branchBase:s.branchBase} : null;
};
const same = (a,b) => Boolean(a&&b&&a.projectId===b.projectId&&a.threadId===b.threadId&&
 a.head===b.head&&a.revision===b.revision&&a.branchBase===b.branchBase);
const chosenOrigin = () => {
 const u = new URL($('gateway').value.trim() || location.origin);
 if ((u.protocol!=='https:' && !(u.protocol==='http:' && ['127.0.0.1','[::1]'].includes(u.hostname))) ||
     u.username || u.password || u.search || u.hash || !['','/'].includes(u.pathname))
   throw Error('gateway-url');
 return u.origin;
};
function refresh(){
 const blocked = sending || reading || window.NexusStudioUI.uiStatus().busy;
 picker.disabled = blocked;
 question.disabled = blocked;
 checkButton.disabled = blocked;
 reviewButton.disabled = blocked || !image || !question.value.trim();
 clearButton.disabled = blocked;
 sendButton.disabled = blocked || !pending;
}
function cancel(){
 epoch++;
 controller?.abort(); controller = null;
 pending = null; reviewBox.hidden = true; sending = false;
 refresh();
}
function clear(){
 cancel();image = null;reading = false;question.value = '';picker.value = '';
 preview.removeAttribute('src');preview.hidden = true;fileDetail.textContent = '';status.textContent = '';
 refresh();document.dispatchEvent(new Event('nexus-studio-media-state'));
}
function relabel(){
 title.textContent = words('Analyze an image with AI (optional)','تحلیل تصویر با هوش مصنوعی (اختیاری)');
 help.textContent = words('Select one image and write a question. Your image stays on this device until you explicitly approve sending it to your configured model provider. An AI model is not bundled here.',
 'یک تصویر و سؤال انتخاب کن. تا پیش از تأیید صریح، تصویر روی دستگاه می‌ماند. مدل واقعی باید از قبل روی سرور پیکربندی شده باشد.');
 label.firstChild && (label.firstChild.nodeType===3) && label.firstChild.remove();
 label.insertBefore(document.createTextNode(words('Choose PNG or JPEG (up to 1.5 MB)','انتخاب PNG یا JPEG (تا ۱٫۵ مگابایت)')),picker);
 questionLabel.firstChild && (questionLabel.firstChild.nodeType===3) && questionLabel.firstChild.remove();
 questionLabel.insertBefore(document.createTextNode(words('Question about the image','پرسش دربارهٔ تصویر')),question);
 question.placeholder = words('What is visible in this image?','در این تصویر چه دیده می‌شود؟');
 checkButton.textContent = words('Check vision connection (no image sent)','بررسی اتصال بینایی (بدون ارسال تصویر)');
 settingsButton.textContent = words('Model connection settings','تنظیمات اتصال مدل');
 reviewButton.textContent = words('Review image and provider','بازبینی تصویر و ارائه‌دهنده');
 clearButton.textContent = words('Remove image and clear','حذف تصویر و پاک‌سازی');
 sendButton.textContent = words('Send image to provider','ارسال تصویر به ارائه‌دهنده');
 quick.textContent = words('Image','تصویر');
}
const formatDigest = bytes => Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
function readAsDataURL(file){
 return new Promise((resolve,reject)=>{
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reader.onabort = () => reject(Error('read-failed'));
  reader.readAsDataURL(file);
 });
}
picker.addEventListener('change',async () => {
 const f = picker.files?.[0];cancel();image = null;fileDetail.textContent = '';
 preview.removeAttribute('src');preview.hidden = true;status.textContent = '';
 if (!f) {refresh();return}
 if (!['image/png','image/jpeg'].includes(f.type) || !f.size || f.size > MAX_IMAGE){
  picker.value = '';msg('Please select a PNG/JPEG no larger than 1.5 MB.','فقط PNG/JPEG کوچک‌تر از ۱٫۵ مگابایت پذیرفته می‌شود.');refresh();return;
 }
 const current = ++epoch; reading = true;refresh();
 try {
  const [bytes,url] = await Promise.all([f.arrayBuffer(),readAsDataURL(f)]);
  if (current!==epoch) return;
  const b64 = String(url).split(',')[1];
  if (!b64 || !String(url).startsWith('data:'+f.type+';base64,')) throw Error('invalid-image');
  preview.src = String(url);await preview.decode();
  if (current!==epoch) return;
  const width = preview.naturalWidth, height = preview.naturalHeight;
  if (!width || !height || width>MAX_SIDE || height>MAX_SIDE || width*height>MAX_PIXELS) throw Error('image-dimensions');
  const digest = formatDigest(await crypto.subtle.digest('SHA-256',bytes));
  if (current!==epoch) return;
  image = {mime:f.type,base64:b64,bytes:f.size,width,height,digest,filename:f.name};
  preview.hidden = false;
  fileDetail.textContent = f.name + ' · ' + width + '×' + height + ' · ' + f.size + ' bytes · SHA-256: ' + digest;
  msg('Image ready locally; no upload has happened.','تصویر روی دستگاه آماده است و هنوز ارسال نشده.');
 } catch {
  if(current===epoch){image=null;preview.removeAttribute('src');preview.hidden=true;picker.value='';
   msg('Image could not be decoded safely.','تصویر به شکل ایمن قابل بازخوانی نیست.')}
 } finally {if(current===epoch){reading=false;refresh();document.dispatchEvent(new Event('nexus-studio-media-state'))}}
});
clearButton.addEventListener('click',()=>{if(!clearButton.disabled){clear();msg('Image and question removed from this tab.','تصویر و پرسش از این تب پاک شدند.')}});
settingsButton.addEventListener('click',()=>{
 const settings=$('studio-model-settings');if(!settings)return;
 if(document.documentElement.classList.contains('studio-focus-mode')&&
    !document.documentElement.classList.contains('nexus-chat-options-open'))$('nexus-zen-more')?.click();
 settings.open=true;settings.scrollIntoView({block:'nearest'});$('gateway').focus({preventScroll:true});
});
question.addEventListener('input',()=>{cancel();refresh()});
checkButton.addEventListener('click',async()=>{
 if(checkButton.disabled)return;
 cancel();const current=++epoch;
 let origin;
 try{origin=chosenOrigin()}catch{
  msg('Open Model connection settings and enter a valid HTTPS gateway.','تنظیمات اتصال مدل را باز کن و درگاه HTTPS معتبر وارد کن.');return;
 }
 const abort=new AbortController();controller=abort;
 const timer=setTimeout(()=>abort.abort(),10000);
 try{
  const response=await fetch(origin+'/studio-api/vision-status',
   {credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal});
  if(!response.ok)throw Error('status-'+response.status);
  const body=await response.text();if(body.length>8000)throw Error('status-too-large');
  const info=JSON.parse(body);
  if(current!==epoch)return;
  if(info.authority!=='none'||typeof info.configured!=='boolean')throw Error('invalid-status');
  if(!info.configured){
   if(info.reason==='limit-reached')
    msg('The vision attempt limit for this server process has been reached. Operator action is required; no image was sent.',
     'سقف تلاش‌های تحلیل تصویر در این فرایند سرور تکمیل شده است. به اقدام اپراتور نیاز است؛ تصویری ارسال نشد.');
   else if(info.reason==='limit-unconfigured')
    msg('The operator has not configured a bounded vision request limit. No image was sent.',
     'سقف محدود درخواست‌های بینایی توسط اپراتور پیکربندی نشده است. تصویری ارسال نشد.');
   else
    msg('Gateway reached. Vision is not enabled or no model is configured; no image was sent.',
     'درگاه در دسترس است؛ مدل بینایی فعال یا پیکربندی نشده است. تصویری ارسال نشد.');
  }else if(typeof info.model==='string'&&info.model.trim()&&typeof info.provider_host==='string'&&info.provider_host.trim()){
   msg('Gateway reports '+info.model+' at '+info.provider_host+' configured. No image was sent; real vision quality is not verified.',
    'درگاه پیکربندی مدل '+info.model+' را گزارش می‌کند. تصویری ارسال نشد و کیفیت تحلیل هنوز تأیید نشده است.');
  }else throw Error('invalid-status');
 }catch{
  if(current===epoch)msg('Cannot check the gateway. Review its URL, availability and permitted browser origin. No image was sent.',
   'بررسی درگاه ممکن نیست. آدرس، دسترسی و مجوز اتصال مرورگر را بررسی کن. تصویری ارسال نشد.');
 }finally{clearTimeout(timer);if(current===epoch){controller=null;refresh()}}
});
reviewButton.addEventListener('click',async () => {
 if(!image || reading || sending || !question.value.trim() || window.NexusStudioUI.uiStatus().busy)return;
 cancel();
 if(window.NexusStudioUI.uiStatus().archived){
  msg('Open an active conversation first.','ابتدا یک گفتگوی فعال باز کن.');return;
 }
 if(!window.NexusStudioUI.uiStatus().threadReady && !window.NexusStudioUI.startConversation()){
  msg('Start a conversation first.','ابتدا گفتگو را آغاز کن.');return;
 }
 if($('message').value.trim()){
  msg('Keep the main message as a draft or clear it before saving the image answer.','پیام اصلی را به‌عنوان پیش‌نویس نگه دار یا پیش از ثبت پاسخ تصویر آن را پاک کن.');return;
 }
 const current = ++epoch;
 const state = fingerprint(), origin = (()=>{try{return chosenOrigin()}catch{return null}})();
 if(!origin){msg('Configure a secure model gateway first.','ابتدا درگاه مدل امن را تنظیم کن.');return}
 const abort = new AbortController();controller=abort;
 const timer = setTimeout(()=>abort.abort(),10000);
 try {
  const response = await fetch(origin+'/studio-api/vision-status',
    {credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal});
  if(!response.ok)throw Error('status-'+response.status);
  const content = await response.text();if(content.length>8000)throw Error('status-too-large');
  const info = JSON.parse(content);
  if(current!==epoch || !same(state,fingerprint()))return;
  if(!info.configured || !/^[a-f0-9]{64}$/.test(info.configuration_id) ||
     typeof info.model!=='string' || typeof info.provider_host!=='string')
    throw Error('vision-not-configured');
  pending = {origin,selection:state,image,question:question.value.trim(),configuration_id:info.configuration_id,model:info.model};
  reviewDetail.textContent =
   words('Provider: ','ارائه‌دهنده: ')+info.provider_host+'\n'+
   words('Model: ','مدل: ')+info.model+'\n'+
   words('Gateway: ','درگاه: ')+origin+'\n'+
   words('Question: ','سؤال: ')+pending.question+'\n'+
   words('Image: ','تصویر: ')+image.filename+' ('+image.mime+', '+image.bytes+' bytes, '+image.width+'×'+image.height+')\n'+
   'SHA-256: '+image.digest+'\n'+
   words('The complete image, not just this preview, will be sent. No image bytes are saved to chat history.',
    'کل دادهٔ تصویر ارسال می‌شود، نه فقط پیش‌نمایش. بایت‌های تصویر در تاریخچهٔ گفتگو ذخیره نمی‌شوند.');
  reviewBox.hidden=false;
  msg('Your image and question will be sent to the provider shown. Its retention policy may apply.','تصویر و سؤال به ارائه‌دهندهٔ نمایش‌داده‌شده ارسال می‌شوند و تابع سیاست نگه‌داری او هستند.');
 }catch{
  if(current===epoch)msg('Vision is unavailable. Check the configured provider; nothing was uploaded.',
   'تحلیل تصویر در دسترس نیست. تنظیمات ارائه‌دهنده را بررسی کن؛ تصویری ارسال نشد.');
 }finally{clearTimeout(timer);if(current===epoch){controller=null;refresh()}}
});
sendButton.addEventListener('click',async () => {
 if(!pending || sending || window.NexusStudioUI.uiStatus().busy)return;
 const task = pending;
 if(!same(task.selection,fingerprint()) || task.image!==image || task.question!==question.value.trim() ||
    task.origin!==chosenOrigin()){
  cancel();msg('The reviewed context changed. Review again.','اطلاعات تغییر کرده؛ دوباره بازبینی کن.');return;
 }
 const current = ++epoch, abort = new AbortController();controller=abort;sending=true;
 refresh();
 const timer = setTimeout(()=>abort.abort(),50000);
 try{
  const response=await fetch(task.origin+'/studio-api/vision',{
   method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{'content-type':'application/json','authorization':'Bearer '+$('gateway-token').value},
   body:JSON.stringify({consent:true,configuration_id:task.configuration_id,prompt:task.question,
    mime_type:task.image.mime,image_base64:task.image.base64,max_output_tokens:1024}),
   signal:abort.signal
  });
  if(!response.ok)throw Error('model-'+response.status);
  const content=await response.text();if(content.length>30000)throw Error('reply-capacity');
  const output=JSON.parse(content);
  if(current!==epoch || !same(task.selection,fingerprint()))return;
  if(output.origin!=='model' || output.modality!=='image-and-text' || output.authority!=='none' ||
     output.model!==task.model || typeof output.text!=='string' || !output.text.trim() || output.text.length>24000)
    throw Error('bad-vision-reply');
  const prompt=task.question, answer=output.text, selection=task.selection;
  // Revoke and erase raw image before updating text-only chat state.
  clear();
  if(window.NexusStudioUI.appendVisionResult({prompt,answer,selection})){
   msg('Image analysis added to this temporary chat. Save the conversation explicitly if wanted.',
       'تحلیل تصویر به گفتگوی موقت افزوده شد. در صورت نیاز گفتگو را جداگانه ذخیره کن.');
   if(output.truncated)msg('The model reached its output limit.','پاسخ به سقف طول رسیده است.');
  }else msg('The conversation changed, so the reply was not saved.','گفتگو تغییر کرده و پاسخ ذخیره نشد.');
 }catch{
  if(current===epoch)msg('Image request failed; the provider may have received it. Review again before retrying.',
    'درخواست ناموفق بود؛ ممکن است تصویر به ارائه‌دهنده رسیده باشد. پیش از تلاش مجدد بازبینی کن.');
 }finally{
  clearTimeout(timer);
  if(current===epoch){sending=false;controller=null;pending=null;reviewBox.hidden=true;refresh()}
 }
});
document.addEventListener('nexus-studio-state',()=>{
 const s=fingerprint();
 if(pending && !same(s,pending.selection))cancel();
 refresh();
});
document.addEventListener('nexus-studio-private-clear',clear);
for(const id of ['gateway','gateway-token','model-engine']){
 $(id)?.addEventListener('input',cancel);
 $(id)?.addEventListener('change',cancel);
}
$('language').addEventListener('change',()=>queueMicrotask(relabel));
relabel();refresh();
window.NexusStudioVision=Object.freeze({clear,cancel,open:()=>{panel.open=true;picker.focus()},hasTransientWork:()=>Boolean(image||reading||sending)});
})();
/* Read completed answers through the browser's local voice service. */
(() => {
'use strict';
const words = (en, fa) => document.documentElement.lang === 'fa' ? fa : en;
const panel = document.createElement('section');
panel.id = 'studio-playback';
panel.className = 'message assistant';
panel.hidden = true;
const label = document.createElement('label');
const voiceLabel = document.createElement('span');
const voices = document.createElement('select');
voices.id = 'studio-playback-voice';
label.append(voiceLabel, voices);
const makeButton = id => {
 const control = document.createElement('button');
 control.id = id;
 control.type = 'button';
 control.className = 'secondary';
 return control;
};
const pause = makeButton('studio-playback-pause');
const close = makeButton('studio-playback-stop');
const status = document.createElement('p');
status.id = 'studio-playback-status';
status.setAttribute('role', 'status');
panel.append(label, pause, close, status);
document.getElementById('messages').after(panel);

let current = null, trigger = null;
function split(text) {
 const parts = [];
 const segments = typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text):null;
 for (let offset = 0; offset < text.length;) {
  let end = Math.min(offset + 240, text.length);
  if (end < text.length) {
   const windowText=text.slice(offset,end);
   const sentence=[...windowText.matchAll(/[.?!؟。！…]\s|\n/gu)].at(-1)?.index;
   const separator=sentence>=80?sentence:windowText.search(/\s+\S*$/);
   if (separator >= 80) end = offset + separator + 1;
   const boundary=segments?.containing(end)?.index;
   if(boundary>offset)end=boundary;
   else if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
  }
  const part = text.slice(offset, end);
  if (part.trim()) parts.push(part);
  offset = end;
 }
 return parts;
}

function stop(restoreFocus = false) {
 if (panel.hidden && !current) return;
 const session = current;
 const origin = trigger;
 current = null;
 trigger = null;
 panel.hidden = true;
 status.textContent = '';
 voices.replaceChildren();
 try { session?.engine.cancel(); } catch {}
 if (restoreFocus && origin?.isConnected) {
  const menu=origin.closest('details');if(menu)menu.open=true;
  origin.focus({preventScroll:true});
 }
}
function update(session, message) {
 pause.disabled = !(session?.utterance || session?.paused);
 voices.disabled = !session?.choices.length;
 label.hidden = !session?.choices.length;
 pause.textContent = session?.paused ? words('Resume', 'ادامهٔ پخش') : words('Pause', 'مکث');
 status.textContent = message;
}
function failed(session) {
 if (current !== session) return;
 session.utterance = null;
 session.paused = false;
 try { session.engine.cancel(); } catch {}
 update(session, words('Playback stopped. Choose a local voice or try again.', 'پخش متوقف شد. صدای محلی دیگری انتخاب کن یا دوباره تلاش کن.'));
}
function next(session) {
 if (current !== session || session.paused) return;
 if (session.index === session.parts.length) {
  session.utterance = null;
  update(session, words('Finished reading.', 'خواندن پاسخ تمام شد.'));
  return;
 }
 try {
  const voice = session.choices[Number(voices.value)];
  if (voice?.localService !== true) throw Error('local-voice-unavailable');
  const utterance = new window.SpeechSynthesisUtterance(session.parts[session.index]);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  session.utterance = utterance;
  utterance.onend = () => {
   if (current !== session || session.utterance !== utterance) return;
   session.utterance = null;
   session.index++;
   next(session);
  };
  utterance.onerror = () => { if (session.utterance === utterance) failed(session); };
  update(session, words('Reading', 'در حال خواندن')+' · '+(session.index + 1)+'/'+session.parts.length);
  session.engine.speak(utterance);
 } catch { failed(session); }
}
function start(text, origin, {passive=false}={}) {
 stop();
 trigger = origin;
 panel.hidden = false;
 panel.setAttribute('aria-label', words('Answer playback', 'پخش پاسخ'));
 voiceLabel.textContent = words('Local voice', 'صدای محلی');
 close.textContent = words('Stop', 'توقف');
 const engine = window.speechSynthesis;
 let choices = [];
 try { choices = engine?.getVoices().filter(voice => voice.localService === true).slice(0, 100) || []; } catch {}
 const parts = split(text);
 if (!choices.length || !parts.length || typeof window.SpeechSynthesisUtterance !== 'function') {
  update(null, words('No local playback voice is available.', 'صدای محلی برای پخش در دسترس نیست.'));
  if(!passive){panel.scrollIntoView({block:'nearest'});close.focus({preventScroll:true});}
  return;
 }
 document.dispatchEvent(new Event('nexus-studio-playback-start'));
 const ui=document.documentElement.lang.toLowerCase().split('-')[0];
 const sample=text.slice(0,1500);
 const arabic=(sample.match(/\p{Script=Arabic}/gu)||[]).length;
 const letters=(sample.match(/\p{L}/gu)||[]).length;
 const preferred=arabic>=4&&arabic>letters/2?(/[پچژگکی]/u.test(sample)?'fa':'ar'):ui;
 const find=code=>choices.findIndex(voice=>voice.lang.toLowerCase().split(/[-_]/)[0]===code);
 const match=find(preferred)>=0?find(preferred):find(ui);
 choices.forEach((voice, index) => {
  const option = document.createElement('option');
  option.value = String(index);
  option.textContent = voice.name + ' · ' + voice.lang;
  voices.append(option);
 });
 voices.value = String(Math.max(0, match));
 const session = {engine, choices, parts, index:0, paused:false, utterance:null};
 current = session;
 try { if(engine.paused)engine.resume(); next(session); } catch { failed(session); }
 if(!passive){panel.scrollIntoView({block:'nearest'});(pause.disabled ? close : pause).focus({preventScroll:true});}
}
pause.onclick = () => {
 const session = current;
 if (!session) return;
 try {
  if (session.paused) {
   session.paused = false;
   session.engine.resume();
   if (!session.utterance) next(session);
   else update(session, words('Reading', 'در حال خواندن')+' · '+(session.index + 1)+'/'+session.parts.length);
  } else {
   session.paused = true;
   session.engine.pause();
   update(session, words('Paused.', 'پخش متوقف موقت است.'));
  }
 } catch { failed(session); }
};
voices.onchange = () => {
 const session = current;
 if (!session) return;
 session.utterance = null;
 session.paused = false;
 session.index = 0;
 try {
  session.engine.cancel();
  if(session.engine.paused)session.engine.resume();
  next(session);
 } catch { failed(session); }
};
close.onclick = () => stop(true);
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if(document.hidden)stop(); });
globalThis.NexusSpeechPlayback = Object.freeze({start, stop});
})();
/* Speech goes to the browser's recognition service only after explicit opt-in. */
(() => {
'use strict';
const message = document.getElementById('message');
const actions = document.getElementById('nexus-zen-suggestions');
const button = (id) => {
  const element = document.createElement('button');
  element.id = id;
  element.type = 'button';
  element.className = 'secondary';
  return element;
};
const toggle = button('studio-voice-toggle');
toggle.dataset.en = 'Dictate';
toggle.dataset.fa = 'دیکته';
toggle.setAttribute('aria-expanded', 'false');
const panel = document.createElement('section');
panel.id = 'studio-voice-panel';
panel.hidden = true;
toggle.setAttribute('aria-controls', panel.id);
const note = document.createElement('p');
const status = document.createElement('p');
status.setAttribute('role', 'status');
const start = button('studio-voice-start');
const stop = button('studio-voice-stop');
const close = button('studio-voice-close');
panel.append(note, start, stop, close, status);
document.getElementById('studio-compose').after(panel);
actions.append(toggle);

const words = (en, fa) => NexusLocales.label(document.documentElement.lang,en,fa);
const recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const ui = window.NexusStudioUI;
let current = null;
let context = null;
function captureContext() {
  const {projectId, threadId} = ui.selection();
  return {projectId, threadId, draft: message.value, lang: document.documentElement.lang};
}
function contextStillOpen() {
  const now = captureContext();
  const state = ui.uiStatus();
  return context && now.projectId === context.projectId && now.threadId === context.threadId &&
    now.draft === context.draft && now.lang === context.lang && !state.busy && !state.archived;
}
function finish() {
  const session = current;
  current = null;
  if (session) clearTimeout(session.timer);
  start.disabled = !recognition();
  stop.hidden = true;
  stop.disabled = false;
  return session;
}
function hide() {
  const session = finish();
  context = null;
  status.textContent = '';
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  try { session?.engine.abort(); } catch {}
}
function show() {
  const state = ui.uiStatus();
  if (state.busy || state.archived) return;
  context = captureContext();
  note.textContent = words(
    'Your browser may send microphone audio to its speech service. Review the text before sending it.',
    'مرورگر ممکن است صدای میکروفون را به سرویس تشخیص گفتار خود بفرستد. متن را پیش از ارسال بازبینی کن.');
  start.textContent = words('Allow microphone and start', 'اجازهٔ میکروفون و شروع');
  stop.textContent = words('Finish dictation', 'پایان دیکته');
  close.textContent = words('Close', 'بستن');
  finish();
  if (start.disabled) status.textContent = words('Dictation is unavailable in this browser.', 'دیکته در این مرورگر در دسترس نیست.');
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  (start.disabled ? close : start).focus();
}
toggle.onclick = () => panel.hidden ? show() : hide();
close.onclick = () => { hide(); toggle.focus(); };
panel.addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); close.click(); }
});
start.onclick = () => {
  const Engine = recognition();
  if (!Engine || current || !contextStillOpen()) return;
  const separator = /\S$/.test(message.value) ? ' ' : '';
  const room = message.maxLength - message.value.length - separator.length;
  if (room <= 0) {
    status.textContent = words('The message is full.', 'کادر پیام پر است.');
    return;
  }
  const fail = (session) => {
    if (current !== session) return;
    finish();
    status.textContent = words('Dictation stopped. Check microphone permission and speech service availability.',
      'دیکته متوقف شد. مجوز میکروفون و دسترسی به سرویس گفتار را بررسی کن.');
    try { session.engine.abort(); } catch {}
  };
  let engine;
  try { engine = new Engine(); } catch {
    status.textContent = words('The speech service is unavailable.', 'سرویس گفتار در دسترس نیست.');
    return;
  }
  const session = {engine, text:'', timer:null};
  window.NexusSpeechPlayback?.stop();
  current = session;
  engine.lang = document.documentElement.lang === 'fa' ? 'fa-IR' : document.documentElement.lang;
  engine.continuous = true;
  engine.interimResults = false;
  engine.onstart = () => {
    if (current === session && contextStillOpen()) return;
    if (current === session) hide();
    else {
      try { engine.abort(); } catch {}
    }
  };
  engine.onresult = ({resultIndex, results}) => {
    if (current !== session || !contextStillOpen()) return;
    for (let i = resultIndex; i < results.length && session.text.length < room; i += 1) {
      const text = results[i].isFinal ? results[i][0]?.transcript?.trim() : '';
      if (text) session.text = [session.text, text].filter(Boolean).join(' ').slice(0, room);
    }
  };
  engine.onerror = () => fail(session);
  engine.onend = () => {
    if (current !== session) return;
    if (!contextStillOpen()) { hide(); return; }
    finish();
    // The textarea limit counts UTF-16 code units. Drop a trailing half-surrogate.
    const text = session.text.replace(/[\uD800-\uDBFF]$/, '');
    if (!text) {
      status.textContent = words('No speech was transcribed.', 'گفتاری به متن تبدیل نشد.');
      return;
    }
    message.value += separator + text;
    hide();
    message.dispatchEvent(new Event('input', {bubbles:true}));
    message.focus();
  };
  start.disabled = true;
  stop.hidden = false;
  status.textContent = words('Listening…', 'در حال شنیدن…');
  session.timer = setTimeout(() => stop.click(), 45000);
  try { engine.start(); } catch { fail(session); }
};
stop.onclick = () => {
  const session = current;
  if (!session) return;
  clearTimeout(session.timer);
  stop.disabled = true;
  session.timer = setTimeout(hide, 3000);
  try { session.engine.stop(); } catch { hide(); }
};
for (const event of ['nexus-studio-private-clear', 'nexus-studio-chat-layout', 'nexus-studio-open-chat', 'nexus-studio-playback-start']) {
  document.addEventListener(event, hide);
}
const cancelStale = () => { if (!panel.hidden && !contextStillOpen()) hide(); };
message.addEventListener('input', cancelStale);
document.addEventListener('nexus-studio-state', cancelStale);
document.getElementById('language').addEventListener('change', hide);
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
window.addEventListener('pagehide', hide);
toggle.textContent = words(toggle.dataset.en, toggle.dataset.fa);
})();
(()=>{'use strict';
const $=id=>document.getElementById(id);
// Accept only fixed examples. No arbitrary URL text, storage or submission.
const sample=/^#lang=(en|fa|ar|es|de|fr|nl)&example=(course|reply|week)$/.exec(location.hash);
if(sample){
 const drafts={
 "en": [
  "I can take a live workshop with feedback or watch a recording on my own schedule. I work changing shifts. What one question could change my choice, and why?",
  "I can’t take on another project this month. Write a warm two-sentence reply that says no without promising a future date.",
  "I have 15 minutes each evening to practise spoken English. Give me a seven-day plan with a concrete task for tonight and a way to check progress."
 ],
 "fa": [
  "بین کارگاه زنده با امکان بازخورد و دورهٔ ضبط‌شده با زمان آزاد مرددم. ساعت کاری‌ام متغیر است. چه سؤالی می‌تواند انتخابم را عوض کند و چرا؟",
  "این ماه نمی‌توانم پروژهٔ دیگری قبول کنم. در دو جمله، صمیمانه و محترمانه پیشنهاد را رد کن و برای آینده قولی نده.",
  "هر شب ۱۵ دقیقه برای تمرین مکالمهٔ انگلیسی وقت دارم. یک برنامهٔ هفت‌روزه بده که تمرین امشب و راه سنجش پیشرفتم مشخص باشد."
 ],
 "ar": [
  "أعمل في مناوبات متغيرة وأحتار بين ورشة مباشرة تتيح لي تلقي الملاحظات ودورة مسجلة أشاهدها في وقتي. ما السؤال الذي قد يغيّر اختياري ولماذا؟",
  "لا أستطيع قبول مشروع آخر هذا الشهر. اكتب ردًا ودودًا من جملتين أرفض فيه العرض دون وعد بموعد لاحق.",
  "لديّ ١٥ دقيقة كل مساء لممارسة المحادثة بالإنجليزية. ضع خطة لسبعة أيام تتضمن تمرين الليلة وطريقة لقياس التقدم."
 ],
 "de": [
  "Ich arbeite im Schichtdienst. Live-Workshop mit Feedback oder Aufzeichnung mit flexiblen Zeiten? Welche Frage könnte meine Wahl ändern und warum?",
  "Diesen Monat kann ich kein weiteres Projekt übernehmen. Formuliere eine freundliche Absage in zwei Sätzen, ohne einen späteren Termin zu versprechen.",
  "Ich habe jeden Abend 15 Minuten, um Englisch zu sprechen. Erstelle einen Plan für sieben Tage mit einer Übung für heute Abend und einer Möglichkeit, meinen Fortschritt zu messen."
 ],
 "fr": [
  "Mes horaires varient. J’hésite entre un atelier en direct avec des retours et un cours enregistré à suivre à mon rythme. Quelle question pourrait changer mon choix et pourquoi ?",
  "Je ne peux pas accepter de nouveau projet ce mois-ci. Rédige un refus chaleureux en deux phrases sans promettre de date ultérieure.",
  "J’ai 15 minutes chaque soir pour pratiquer l’anglais oral. Propose un programme sur sept jours avec un exercice pour ce soir et une façon de mesurer mes progrès."
 ],
 "es": [
  "Trabajo por turnos. Dudo entre un taller en directo con comentarios del profesor y un curso grabado a mi ritmo. ¿Qué pregunta podría cambiar mi decisión y por qué?",
  "Este mes no puedo aceptar otro proyecto. Redacta una respuesta amable de dos frases para rechazarlo sin prometer una fecha futura.",
  "Tengo 15 minutos cada noche para practicar inglés oral. Prepara un plan de siete días con un ejercicio para esta noche y una forma de medir mi progreso."
 ],
 "nl": [
  "Ik werk wisselende diensten. Ik twijfel tussen een liveworkshop met feedback en een opname die ik zelf kan inplannen. Welke vraag kan mijn keuze veranderen en waarom?",
  "Ik kan deze maand geen nieuw project aannemen. Schrijf een vriendelijke afwijzing in twee zinnen zonder een latere datum te beloven.",
  "Ik heb elke avond 15 minuten om Engels te spreken. Maak een zevendaags plan met een oefening voor vanavond en een manier om mijn voortgang te meten."
 ]
};
 const box=$('message');
 if(box && !box.value){
  box.value=drafts[sample[1]][['course','reply','week'].indexOf(sample[2])];
  box.dispatchEvent(new Event('input',{bubbles:true}));
 }
 try{history.replaceState(null,'',location.pathname+location.search+'#lang='+sample[1])}catch{}
}
// The same three examples stay usable on an installed device with no network.
// Never derive a link, an example or clipboard contents from the chat draft.
const samples={
 "en": {
  "label": "Examples without chat quota",
  "course": "Choose a course",
  "reply": "Decline politely",
  "week": "Plan a week",
  "explain": "With equal weights, the recording wins 12–11. Give benefit twice the weight and the live workshop wins 16–15. Replace the sample scores with your own.",
  "replyText": "Thank you for thinking of me for this project. My schedule is full this month, so I’ll have to pass.",
  "lead": "Each evening, spend 3 minutes preparing, 10 speaking and 2 reviewing. Count pauses longer than three seconds during your final minute.",
  "days": [
   "Talk about your morning for one minute. Write down your pause count.",
   "Describe your room without naming the objects. Try again with their names.",
   "Order a meal. Play both the customer and the server.",
   "Retell yesterday’s events using three time phrases.",
   "Explain a route from memory, then give a shorter version.",
   "Compare two courses and say which you would take and why.",
   "Repeat the first task without notes. Compare your pause counts and choose one phrase to practise next."
  ],
  "copyText": "Copy text",
  "done": "Copied",
  "library": "Free examples to copy"
 },
 "fa": {
  "label": "نمونه‌های بدون سهمیهٔ چت",
  "course": "انتخاب کلاس",
  "reply": "نه گفتن محترمانه",
  "week": "برنامهٔ هفتگی",
  "explain": "با وزن برابر، درس ضبط‌شده ۱۲ به ۱۱ جلو می‌افتد. اگر اهمیت «فایده» را دو برابر کنی، کارگاه زنده ۱۶ به ۱۵ برنده می‌شود. حالا امتیازهای خودت را وارد کن.",
  "replyText": "ممنون که برای این پروژه به من فکر کردید. این ماه برنامه‌ام پر است و نمی‌توانم پروژهٔ دیگری بپذیرم.",
  "lead": "هر شب ۳ دقیقه آماده شو، ۱۰ دقیقه حرف بزن و ۲ دقیقه مرور کن. در دقیقهٔ آخر صحبت، مکث‌های طولانی‌تر از سه ثانیه را بشمار.",
  "days": [
   "یک دقیقه از کارهای صبحت بگو. تعداد مکث‌ها را یادداشت کن.",
   "وسایل اتاقت را بدون نام بردن توصیف کن. بعد با اسمشان تکرار کن.",
   "غذا سفارش بده. هم نقش مشتری را بازی کن و هم نقش پیشخدمت را.",
   "با سه عبارت زمانی اتفاق‌های دیروز را تعریف کن.",
   "مسیری را از حافظه توضیح بده. بار دوم کوتاه‌تر بگو.",
   "دو کلاس را مقایسه کن و بگو کدام را انتخاب می‌کنی و چرا.",
   "تمرین شب اول را بدون یادداشت تکرار کن. تعداد مکث‌ها را مقایسه و یک عبارت برای تمرین بعدی انتخاب کن."
  ],
  "copyText": "کپی متن",
  "done": "کپی شد",
  "library": "نمونه‌های رایگان و قابل کپی"
 },
 "ar": {
  "label": "أمثلة بلا استهلاك حصة الدردشة",
  "course": "اختيار دورة",
  "reply": "رفض بلطف",
  "week": "خطة أسبوعية",
  "explain": "عند تساوي الأوزان يتقدم الدرس المسجّل بفارق ١٢ مقابل ١١. ضاعف وزن الفائدة فتتقدم الورشة المباشرة بنتيجة ١٦ مقابل ١٥. جرّب درجاتك الخاصة.",
  "replyText": "أشكركم على ترشيحي لهذا المشروع. جدول أعمالي ممتلئ هذا الشهر، لذا أعتذر عن قبول العرض.",
  "lead": "خصّص كل مساء ٣ دقائق للتحضير و١٠ للكلام ودقيقتين للمراجعة. في الدقيقة الأخيرة من الكلام احسب عدد مرات التوقف لأكثر من ثلاث ثوانٍ.",
  "days": [
   "تحدث عن صباحك لدقيقة وسجّل عدد مرات التوقف.",
   "صف أغراض غرفتك دون تسميتها ثم كرر الوصف مع ذكر أسمائها.",
   "اطلب وجبة ومثّل دور الزبون ودور النادل.",
   "احكِ أحداث الأمس مستخدمًا ثلاث عبارات زمنية.",
   "اشرح طريقًا من الذاكرة ثم اختصر الشرح.",
   "قارن بين دورتين واذكر أيهما تختار ولماذا.",
   "كرّر تمرين الليلة الأولى دون ملاحظات. قارن عدد مرات التوقف واختر عبارة لتتدرب عليها لاحقًا."
  ],
  "copyText": "نسخ النص",
  "done": "تم النسخ",
  "library": "نماذج مجانية للنسخ"
 },
 "de": {
  "label": "Beispiele ohne Chatkontingent",
  "course": "Kurs wählen",
  "reply": "Höflich absagen",
  "week": "Woche planen",
  "explain": "Bei gleicher Gewichtung gewinnt die Aufzeichnung mit 12 zu 11. Zählt der Nutzen doppelt, gewinnt der Live-Workshop mit 16 zu 15. Teste deine eigenen Werte.",
  "replyText": "Vielen Dank, dass Sie für dieses Projekt an mich gedacht haben. Diesen Monat bin ich ausgebucht und muss leider absagen.",
  "lead": "Nimm dir jeden Abend 3 Minuten zum Vorbereiten, 10 zum Sprechen und 2 für den Rückblick. Zähle in der letzten Sprechminute die Pausen über drei Sekunden.",
  "days": [
   "Erzähle eine Minute von deinem Morgen. Notiere die Zahl der Pausen.",
   "Beschreibe Dinge in deinem Zimmer, erst ohne und dann mit ihren Namen.",
   "Bestelle etwas zu essen. Spiele den Gast und die Bedienung.",
   "Erzähle mit drei Zeitangaben, was gestern passiert ist.",
   "Erkläre einen Weg aus dem Gedächtnis. Fasse dich beim zweiten Mal kürzer.",
   "Vergleiche zwei Kurse und begründe deine Wahl.",
   "Wiederhole die erste Aufgabe ohne Notizen. Vergleiche die Pausenzahlen und wähle einen Ausdruck zum Weiterüben."
  ],
  "copyText": "Text kopieren",
  "done": "Kopiert",
  "library": "Kostenlose Vorlagen zum Kopieren"
 },
 "fr": {
  "label": "Exemples sans utiliser le quota",
  "course": "Choisir un cours",
  "reply": "Refuser avec tact",
  "week": "Planifier la semaine",
  "explain": "À poids égaux, le cours enregistré gagne 12 à 11. Doublez le poids du bénéfice et l’atelier en direct gagne 16 à 15. Essayez vos propres notes.",
  "replyText": "Merci d’avoir pensé à moi pour ce projet. Mon agenda est complet ce mois-ci, je dois donc décliner votre proposition.",
  "lead": "Chaque soir, préparez-vous pendant 3 minutes, parlez pendant 10 minutes et consacrez 2 minutes au bilan. Pendant la dernière minute de parole, comptez les pauses de plus de trois secondes.",
  "days": [
   "Racontez votre matinée en une minute. Notez le nombre de pauses.",
   "Décrivez des objets de votre chambre sans les nommer, puis en les nommant.",
   "Commandez un repas. Jouez le rôle du client puis du serveur.",
   "Racontez votre journée d’hier avec trois repères temporels.",
   "Décrivez un trajet de mémoire, puis résumez-le.",
   "Comparez deux cours et justifiez votre choix.",
   "Reprenez la première tâche sans notes. Comparez le nombre de pauses et choisissez une expression à retravailler."
  ],
  "copyText": "Copier le texte",
  "done": "Copié",
  "library": "Modèles gratuits à copier"
 },
 "es": {
  "label": "Ejemplos sin gastar cuota",
  "course": "Elegir un curso",
  "reply": "Rechazar con tacto",
  "week": "Planear la semana",
  "explain": "Con pesos iguales, la clase grabada gana 12 a 11. Duplica el peso del beneficio y el taller en directo gana 16 a 15. Prueba tus propias puntuaciones.",
  "replyText": "Gracias por pensar en mí para este proyecto. Este mes tengo la agenda llena, así que debo rechazar la propuesta.",
  "lead": "Dedica cada tarde 3 minutos a prepararte, 10 a hablar y 2 a repasar. Durante el último minuto de conversación, cuenta las pausas de más de tres segundos.",
  "days": [
   "Habla de tu mañana durante un minuto. Anota el número de pausas.",
   "Describe los objetos de tu habitación sin nombrarlos y luego con sus nombres.",
   "Pide comida. Interpreta tanto al cliente como al camarero.",
   "Cuenta lo que hiciste ayer con tres expresiones de tiempo.",
   "Explica una ruta de memoria y luego resúmela.",
   "Compara dos cursos y explica cuál elegirías y por qué.",
   "Repite el primer ejercicio sin notas. Compara el número de pausas y elige una expresión para seguir practicando."
  ],
  "copyText": "Copiar texto",
  "done": "Copiado",
  "library": "Ejemplos gratuitos para copiar"
 },
 "nl": {
  "label": "Voorbeelden zonder chatverbruik",
  "course": "Een cursus kiezen",
  "reply": "Vriendelijk afwijzen",
  "week": "Een week plannen",
  "explain": "Bij gelijke gewichten wint de opname met 12 tegen 11. Tel het voordeel dubbel en de live workshop wint met 16 tegen 15. Probeer je eigen scores.",
  "replyText": "Bedankt dat je voor dit project aan mij hebt gedacht. Mijn agenda zit deze maand vol, dus ik moet helaas afzeggen.",
  "lead": "Neem elke avond 3 minuten om je voor te bereiden, 10 om te spreken en 2 om terug te kijken. Tel in de laatste spreekminuut de pauzes langer dan drie seconden.",
  "days": [
   "Vertel een minuut lang over je ochtend. Schrijf het aantal pauzes op.",
   "Beschrijf voorwerpen in je kamer eerst zonder en daarna met hun naam.",
   "Bestel een maaltijd. Speel zowel de gast als de ober.",
   "Vertel met drie tijdsaanduidingen wat je gisteren deed.",
   "Beschrijf een route uit je hoofd. Vertel het daarna korter.",
   "Vergelijk twee cursussen en leg je keuze uit.",
   "Herhaal de eerste oefening zonder aantekeningen. Vergelijk het aantal pauzes en kies een uitdrukking om verder te oefenen."
  ],
  "copyText": "Tekst kopiëren",
  "done": "Gekopieerd",
  "library": "Gratis voorbeelden om te kopiëren"
 }
};
const menu=$('studio-compose-actions'),status=$('studio-public-first-run');
if(!status||!menu)return;
const lang=()=>Object.hasOwn(samples,document.documentElement.lang)?document.documentElement.lang:'en';
const launcher=(id,parent)=>{
 const button=document.createElement('button');
 button.type='button';button.className='secondary';button.id=id;
 button.onclick=()=>{
  menu.open=false;
  const code=lang(),t=samples[code];
  const {dialog,show}=pilotDialog(t.label);
  const choice=document.createElement('select'),result=document.createElement('p');
  choice.setAttribute('aria-label',t.label);
  result.style.whiteSpace='pre-line';result.style.overflowWrap='anywhere';
  result.setAttribute('role','status');
  for(const key of ['course','reply','week'])choice.add(new Option(t[key],key));
  choice.value=sample?.[2]||'reply';
  const copy=document.createElement('button'),more=document.createElement('a');
  copy.type='button';copy.className='secondary';more.textContent=t.library;
  more.target='_blank';more.rel='noopener noreferrer';more.style.display='block';
  more.style.paddingBlock='12px';more.style.color='#d3b4ff';
  let version=0;
  choice.onchange=()=>{
   version++;copy.textContent=t.copyText;
   const key=choice.value;
   result.textContent=key==='course'?t.explain:key==='reply'?t.replyText:
    [t.lead,...t.days.map((d,i)=>(i+1).toLocaleString(code)+'. '+d)].join('\n');
   more.hidden=navigator.onLine===false;
   more.style.display=more.hidden?'none':'block';
   more.href='https://merikation-ai.onrender.com/'+(key==='course'?'start/#'+code:
    (code==='en'?'':code+'/')+'examples/#'+key);
   more.textContent=key==='course'?t.course:t.library;
  };
  copy.onclick=async()=>{
   const at=version;
   try{
    await navigator.clipboard.writeText(result.textContent);
    if(version===at)copy.textContent=t.done;
   }catch{
    if(version!==at||!dialog.open)return;
    const selection=window.getSelection(),range=document.createRange();
    range.selectNodeContents(result);selection.removeAllRanges();selection.addRange(range);
   }
  };
  choice.onchange();dialog.append(choice,result,copy,more);show();
 };
 parent.append(button);return button;
};
const inline=launcher('studio-free-examples',status);
const extra=launcher('studio-menu-examples',menu.querySelector('.studio-compose-action-panel'));
const relabel=()=>{inline.textContent=extra.textContent=samples[lang()].label};
document.addEventListener('nexus-studio-language',relabel);relabel();
})();
