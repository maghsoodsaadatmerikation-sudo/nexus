'use strict';
(function(){
const T=NexusTable;let epoch=0,file=null,analysis=null,sourceStamp=null,summary='';
Object.assign(EN,{undoRemoval:'Undo last removal',undoDone:'Last removal restored in this tab. Save explicitly to retain it.',sourceNoMatch:'No whole-token source match was found.',sourceLimited:'Source search stopped at its 12,000-passage limit; some content was not searched.',capabilitiesTitle:'Capability status & shortcuts',shortcutsHelp:'Ctrl/Cmd+Enter in the message box prepares a model request when configured, otherwise opens the local guide. Ctrl/Cmd+Shift+S saves an unlocked archive. Escape stops pending work. Tools never send data merely from a shortcut.',capLocal:'Available locally: project history, encrypted archives, versioned writing, bounded table analysis, charts, code lab and sky calculations.',capRemote:'Public research requires an explicitly approved query and provider availability.',capModelReady:'Model configuration checked; each send still requires review.',capModelMissing:'Generative model is not active/checked. Local guide is non-generative. Images, live voice, background scheduling and authenticated app actions are not supplied by these tools.',dataTitle:'Integrated local data analysis',dataHelp:'Read CSV, TSV, flat JSON or Excel locally, up to 1 MiB and 40 columns. Excel reads the visible first worksheet with a header row, up to 2,000 data rows and 5,000 cells. Formulas are refused. Produces descriptive summaries, missing/invalid counts, pairwise Pearson correlations and group means/counts. These are approximate numerical summaries, not causal conclusions. Files and reports are not sent to a model automatically. Group previews show up to 12 groups; JSON exports include all groups and identify the selected measure. Large integer JSON identifiers retain their digits; nonzero values that underflow to zero are excluded from numerical summaries.',dataFile:'Temporary local dataset',dataSource:'Or choose an applied project source',dataRun:'Analyze selected data',dataGroup:'Group by (optional)',dataMetric:'Numeric column (optional)',dataChart:'Send grouped data to chart',dataCopy:'Copy summary into selected writing document',dataExport:'Export analysis JSON',dataNone:'None',dataFileOption:'Use temporary local file',dataWorking:'Analyzing locally…',dataDuplicateFields:"Analysis unavailable: duplicate JSON field names. Give each field in an object a unique name, then try again.",dataFailed:'Analysis unavailable. Check source selection, scalar CSV/JSON shape, numeric/chart bounds and capacity.',dataReady:'Analysis ready locally. The source hash identifies bytes, not truth. In chat, type Data: Help.',dataEmpty:'Select a dataset, then analyze. No upload or code execution is performed.'});
Object.assign(FA,{undoRemoval:'بازگردانی آخرین حذف',undoDone:'آخرین حذف در این برگه بازگردانده شد؛ برای نگهداری، خودت ذخیره کن.',sourceNoMatch:'تطبیق واژگانی در منابع پیدا نشد.',sourceLimited:'جست‌وجو پس از ۱۲٬۰۰۰ بخش متنی متوقف شد؛ بخشی از محتوا جست‌وجو نشده است.',capabilitiesTitle:'وضعیت قابلیت‌ها و میان‌برها',shortcutsHelp:'Ctrl/Cmd+Enter در کادر پیام، با مدل پیکربندی‌شده درخواست را آماده می‌کند و در غیر این صورت راهنمای محلی را اجرا می‌کند. Ctrl/Cmd+Shift+S آرشیو باز را ذخیره می‌کند. Escape کار در انتظار را متوقف می‌کند. میان‌بر به‌تنهایی داده‌ای ارسال نمی‌کند.',capLocal:'قابل استفادهٔ محلی: تاریخچه، آرشیو رمزگذاری‌شده، نوشتهٔ نسخه‌دار، تحلیل محدود داده، نمودار، آزمایشگاه کد و محاسبهٔ آسمان.',capRemote:'پژوهش عمومی به درخواست تأییدشده و در دسترس بودن ارائه‌دهنده نیاز دارد.',capModelReady:'پیکربندی مدل بررسی شده؛ هر ارسال همچنان نیاز به بازبینی دارد.',capModelMissing:'مدل مولد فعال یا بررسی نشده است؛ راهنمای محلی مولد نیست. تولید تصویر، صدای زنده، زمان‌بندی پس‌زمینه و اقدام در برنامه‌های متصل جزو این ابزارها نیستند.',dataTitle:'تحلیل یکپارچهٔ محلی داده',dataHelp:'CSV، TSV، JSON تخت یا Excel را محلی بخوان؛ تا ۱ میبی‌بایت و ۴۰ ستون. در Excel فقط برگهٔ اولِ نمایان با عنوان ستون، تا ۲٬۰۰۰ ردیف داده و ۵٬۰۰۰ سلول خوانده می‌شود. فرمول پذیرفته نمی‌شود. خلاصهٔ توصیفی، شمار دادهٔ خالی و نامعتبر، همبستگی پیرسون زوجی و تعداد یا میانگین گروه‌ها ساخته می‌شود. اعداد تقریبی‌اند و نتیجهٔ علّی نیستند. فایل و گزارش خودکار به مدل فرستاده نمی‌شوند. پیش‌نمایش تا ۱۲ گروه را نشان می‌دهد؛ خروجی JSON همهٔ گروه‌ها و نام ستون عددی انتخاب‌شده را شامل می‌شود. رقم‌های شناسه‌های صحیحِ بزرگ JSON حفظ می‌شوند؛ مقادیر ناصفری که به‌علت کوچکی به صفر تبدیل می‌شوند در خلاصهٔ عددی محاسبه نمی‌شوند.',dataFile:'مجموعه‌دادهٔ محلیِ موقت',dataSource:'یا یک منبع اعمال‌شدهٔ پروژه را انتخاب کن',dataRun:'تحلیل دادهٔ انتخاب‌شده',dataGroup:'گروه‌بندی — اختیاری',dataMetric:'ستون عددی — اختیاری',dataChart:'فرستادن دادهٔ گروه‌بندی‌شده به نمودار',dataCopy:'کپی خلاصه در سند نوشتاریِ انتخاب‌شده',dataExport:'خروجی JSON تحلیل',dataNone:'هیچ‌کدام',dataFileOption:'استفاده از فایل محلی موقت',dataWorking:'در حال تحلیل محلی…',dataDuplicateFields:"تحلیل در دسترس نیست: نام فیلدهای JSON تکراری است. در هر شیء، برای هر فیلد نامی یکتا بگذار و دوباره تلاش کن.",dataFailed:'تحلیل در دسترس نیست؛ انتخاب منبع، ساختار تخت CSV یا JSON، محدودیت عدد و نمودار و ظرفیت را بررسی کن.',dataReady:'تحلیل محلی آماده شد؛ هش منبع فقط هویت بایت‌ها را مشخص می‌کند، نه درستی داده را. در گفتگو بنویس «داده: راهنما».',dataEmpty:'داده را انتخاب و تحلیل کن؛ فایل ارسال و کدی اجرا نمی‌شود.'});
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

// Explicit local chat commands use the already calculated report, not file
// contents or chat history. Numbers are approximate, as in the data panel.
const isDataCommand=input=>/^(?:data|داده)\s*[:：]/i.test(input.trim());
function dataAnswer(input,fa,read){
 if(!isDataCommand(input))return;
 const say=(en,pe)=>fa?pe:en;
 const help=say('Analyze a CSV, TSV, flat JSON or Excel file in Data analysis first. Then type Data: Summary, Data: Columns, Data: Column [2], Data: Correlation [1] [2] or Data: Groups (select grouping in the data panel). These commands stay local. Results are included in this chat; do not share private results in later online requests.',
 'ابتدا فایل CSV، TSV، JSON تخت یا Excel را در تحلیل داده بررسی کن. سپس بنویس «داده: خلاصه»، «داده: ستون‌ها»، «داده: ستون [۲]»، «داده: همبستگی [۱] [۲]» یا «داده: گروه‌ها» (گروه را در پنل داده انتخاب کن). این دستورها محلی‌اند. نتیجه در همین گفتگو ثبت می‌شود؛ نتایج خصوصی را در درخواست آنلاین بعدی به اشتراک نگذار.');
 const q=input.trim().replace(/^(?:data|داده)\s*[:：]/i,'').trim()
 .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ').replace(/[؟?!.]+$/,'').trim();
 if(/^(?:help|راهنما)$/i.test(q))return help;
 const all=/^(?:summary|خلاصه(?: کن)?)$/i.test(q),cols=/^(?:columns|ستون ها|ستونها)$/i.test(q);
 const col=/^(?:column|ستون) \[(\d{1,2})\]$/i.exec(q);
 const pair=/^(?:correlation|همبستگی) \[(\d{1,2})\] \[(\d{1,2})\]$/i.exec(q);
 const grouped=/^(?:groups|گروه ها|گروهها)$/i.test(q);
 if(!all&&!cols&&!col&&!pair&&!grouped)return help;
 const result=read(grouped);
 if(!result)return say('No current local analysis in this regular project chat. Analyze the selected dataset again in Data analysis.','تحلیل محلیِ فعالی در این گفتگوی عادی پروژه وجود ندارد. دادهٔ انتخاب‌شده را در پنل تحلیل داده دوباره تحلیل کن.');
 const {report,grouping}=result;
 // Inert, bounded labels; avoid newline/bidi control spoofing in citations.
 const label=x=>String(x).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu,' ').slice(0,160);
 const stats=report.column_stats,head=say('Local descriptive analysis','تحلیل توصیفی محلی')+' · '+label(report.source.name)+
 (report.worksheet?' · '+say('Worksheet: ','برگه: ')+label(report.worksheet.name):'')+'\nSHA-256 '+report.source.sha256;
 const finish=lines=>[head,...lines,say('Approximate statistics; source hash identifies bytes, not truth. Correlation is not causation.','آمار تقریبی است؛ هش منبع هویت بایت‌ها را نشان می‌دهد، نه درستی داده را. همبستگی به معنای علیت نیست.')].join('\n\n');
 const name=i=>'['+(i+1)+'] '+label(stats[i].name),type=c=>c.type==='numeric'?say('numeric','عددی'):say('categorical','طبقه‌ای');
 const detail=i=>{const c=stats[i],s=c.summary;return name(i)+' · '+type(c)+'\n'+say('Missing: ','خالی: ')+c.missing+' / '+report.rows+
 (s?' · '+say('Invalid numeric: ','عدد نامعتبر: ')+c.invalid_numeric+' · n='+s.count+'\n'+say('Mean: ','میانگین: ')+format(s.mean)+' · '+say('Median: ','میانه: ')+format(s.median)+'\n'+say('Min: ','کمینه: ')+format(s.min)+' · '+say('Max: ','بیشینه: ')+format(s.max)+' · '+say('Sample SD: ','انحراف معیار نمونه: ')+format(s.sample_stddev):
 ' · '+say('Distinct incl. missing: ','مقادیر متمایز با خالی: ')+c.distinct+' · '+say('Numeric cells: ','سلول عددی: ')+c.numeric_count)};
 if(all)return finish([say('Rows: ','ردیف: ')+report.rows+' · '+say('Columns: ','ستون: ')+report.columns+' · '+say('Numeric: ','عددی: ')+stats.filter(c=>c.type==='numeric').length,
 say('Missing cells: ','سلول خالی: ')+stats.reduce((n,c)=>n+c.missing,0)+' · '+say('Invalid cells in numeric columns: ','سلول نامعتبر در ستون‌های عددی: ')+stats.reduce((n,c)=>n+c.invalid_numeric,0),
 say('Use Data: Columns, then select a column number.','«داده: ستون‌ها» را بنویس و سپس شمارهٔ ستون را انتخاب کن.')]);
 if(cols)return finish([stats.map((c,i)=>name(i)+' · '+type(c)+' · '+say('missing: ','خالی: ')+c.missing).join('\n')]);
 if(col||pair){
  const i=Number((col||pair)[1])-1,j=pair?Number(pair[2])-1:-1;
  if(!stats[i]||pair&&(!stats[j]||i===j))return finish([say('Choose valid, distinct column numbers from Data: Columns.','شماره‌های معتبر و متمایز را از «داده: ستون‌ها» انتخاب کن.')]);
  if(col)return finish([detail(i)]);
  const a=stats[i].name,b=stats[j].name,r=report.correlations.find(c=>c.left===a&&c.right===b||c.left===b&&c.right===a);
  return finish([name(i)+' / '+name(j),r?say('Pearson r: ','پیرسون r: ')+format(r.pearson_r)+' · '+say('Complete pairs: ','زوج کامل: ')+r.pairs+
   (r.pearson_r===null?'\n'+say('Undefined (zero variance or numeric limit).','تعریف‌نشده (واریانس صفر یا محدودیت عددی).'):''):
   say('Unavailable: requires two numeric columns and at least three complete pairs.','در دسترس نیست: دو ستون عددی و حداقل سه زوج کامل لازم است.')]);
 }
 if(!grouping?.group_by)return finish([say('Select a grouping column in Data analysis first.','ابتدا ستون گروه‌بندی را در تحلیل داده انتخاب کن.')]);
 const groups=grouping.groups.slice(0,T.GROUP_PREVIEW_LIMIT);
 return finish([say('Group by: ','گروه‌بندی: ')+label(grouping.group_by)+' · '+say('Metric: ','معیار: ')+(grouping.metric===null?say('count','تعداد'):label(grouping.metric))+' ('+groups.length+'/'+grouping.group_count+')',
 groups.map(g=>(g.missing?say('(missing)','(خالی)'):JSON.stringify(label(g.label)))+': n='+g.count+(grouping.metric===null?'':' · '+say('Mean: ','میانگین: ')+format(g.metric_mean)+' · numeric n='+g.numeric_n)).join('\n')]);
}
function currentChatAnalysis(grouped){
 if(!analysis||!sourceStamp||!projectId||sourceStamp.project!==projectId)return null;
 const chosen=$('data-source').value;
 if(chosen!==(sourceStamp.id||''))return null;
 if(sourceStamp.id){const source=p()?.sources.find(s=>s.id===sourceStamp.id);if(!source||source.text!==sourceStamp.text||source.name!==analysis.report.source.name)return null}
 else if(!file||file.name!==analysis.report.source.name)return null;
 if(!grouped)return {report:analysis.report};
 const group=Number($('data-group').value),metric=Number($('data-metric').value);
 return {report:analysis.report,grouping:T.groupReport(analysis.table,group,metric)};
}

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
 if(event.key==='Enter'&&!event.shiftKey&&event.target===$('message')){event.preventDefault();if(busy||event.repeat)return;(isDataCommand($('message').value)||!modelInfo?.configured?$('guide'):$('prepare')).click()}
 if(event.shiftKey&&event.key.toLowerCase()==='s'){event.preventDefault();if(!$('save').disabled)$('save').click()}
});
window.NexusQualityUI=Object.freeze({cancel,clear,render,refreshStatus:capabilities,hasTransientWork:()=>Boolean(file||analysis),isChatCommand:isDataCommand,chatAnswer:(input,fa,allow)=>dataAnswer(input,fa,grouped=>allow?currentChatAnalysis(grouped):null)});applyLanguage();
})();
