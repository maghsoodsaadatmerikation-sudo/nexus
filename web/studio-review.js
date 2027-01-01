/* Guided reviews. All work stays in this dialog until the user explicitly
 * stages a plain chat draft. No history access, persistence or network I/O. */
(()=>{
'use strict';
const kinds=['evidence','plan','revision','pairs'];
const shortcuts=[
 /^(?:check evidence|بررسی شواهد)$/i,
 /^(?:check plan|بررسی برنامه)$/i,
 /^(?:check drafts|بررسی نسخه[ ‌]?ها|مقایسه پیش[ ‌]?نویس[ ‌]?ها)$/i,
 /^(?:check corrections|بررسی اصلاح[ ‌]?ها)$/i
];
function command(input){
 const q=input.trim();
 if(/^\/review$|^بررسی روی دستگاه$|^review offline$/i.test(q))return 'evidence';
 return kinds[shortcuts.findIndex(re=>re.test(q))];
}
const token=s=>s.trim().replace(/[يك۰-۹٠-٩]/gu,c=>c==='ي'?'ی':c==='ك'?'ک':String(c.charCodeAt(0)&15))
 .replace(/[\s‌]+/gu,'_');
const distinct=items=>[...new Set(items)];
const valid=s=>/^[\p{L}\p{N}_]{1,24}$/u.test(s)&&/[\p{L}\p{N}]/u.test(s);
function ordered(rows,fail){
 const result=[],seen=new Set();
 while(result.length<rows.length){
  const next=rows.find(r=>!seen.has(r.name)&&r.deps.every(p=>seen.has(p)));
  if(!next)fail('Remove the circular dependency.','وابستگی دوری را حذف کن.');
  result.push(next);seen.add(next.name);
 }
 return result;
}
function graphReview(rows,plan,t,fail,previous,observed){
 const ids=rows.map(r=>r.name);
 if(ids.some(n=>!valid(n))||distinct(ids).length!==ids.length)
  fail('Give each row a different short name. Use up to 24 letters, numbers or spaces.',
       'برای هر ردیف نام متفاوتی تا ۲۴ حرف، عدد یا فاصله وارد کن.');
 const order=ordered(rows,fail);
 const labels=values=>values.join(t(', ','، '))||t('none','هیچ‌کدام');
 const lines=[],draft=[plan?t('Plan review','بررسی برنامه'):t('Evidence review','بررسی شواهد')];
 const suffix=r=>r.deps.length?' <- '+r.deps.join(' '):'';
 if(plan){
  const stopped=rows.filter(r=>r.stop).map(r=>r.name);
  if(!stopped.length)fail('Choose a step that might stop.','یک مرحله را برای توقف فرضی انتخاب کن.');
  const blocked=[],free=[],conflicts=[],missing=[],ok=new Set();
  const reports=rows.filter(r=>r.status);
  for(const r of rows)draft.push(t('step: ','مرحله: ')+r.name+suffix(r));
  draft.push(t('what if: ','اگر متوقف شود: ')+stopped.join(' '));
  if(reports.length){
   draft.push(t('observed: ','زمان گزارش: ')+observed);
   const tags={done:t('done','انجام شده'),running:t('running','در حال انجام'),
    failed:t('failed','ناموفق'),pending:t('pending','در انتظار'),cancelled:t('cancelled','لغو شده')};
   for(const r of reports)draft.push(tags[r.status]+': '+r.name);
  }
  for(const r of order){
   if(!r.stop)(r.deps.some(p=>stopped.includes(p)||blocked.includes(p))?blocked:free).push(r.name);
   // A hypothetical failure never changes the reported observations.
   if(!r.status)missing.push(r.name);
   else if(['running','done'].includes(r.status)&&r.deps.some(p=>!ok.has(p)))conflicts.push(r.name);
   else if(r.status==='done')ok.add(r.name);
  }
  lines.push(t('Assumed stopped','توقف فرضی')+' · '+labels(stopped),
   t('Blocked by that assumption','متوقف در این فرض')+' · '+labels(blocked),
   t('Outside this dependency','خارج از این وابستگی')+' · '+labels(free));
  if(reports.length){
   lines.push(t('Progress reported with unmet prerequisites','گزارش پیشرفت با پیش‌نیاز حل‌نشده')+' · '+labels(conflicts));
   if(missing.length)lines.push(t('No report','بدون گزارش')+' · '+labels(missing));
  }
  lines.push(t('No step was run or independently verified.','هیچ مرحله‌ای اجرا یا مستقلاً تأیید نشد.'));
  const next=conflicts.length?t('Check the reported progress of ','وضعیت این مرحله را دوباره بررسی کن · ')+conflicts[0]:
   blocked.length?t('Find a fallback for ','برای این مرحله جایگزین پیدا کن · ')+blocked[0]:
   t('Check whether any dependencies are missing.','ببین پیش‌نیازی از قلم افتاده است یا نه.');
  return {draft,lines,next};
 }
 const signature=JSON.stringify(rows.map(r=>[r.name,[...r.deps].sort()]).sort(([a],[b])=>a<b?-1:1));
 const comparable=previous?.signature===signature;
 const unresolved=new Map(),origins=new Map(),affected=new Set();
 const conflicts=[],gaps=[];
 for(const r of rows){
  r.sources=r.groups.flatMap((list,i)=>list.trim()?list.split(/[,،]/u).map(x=>['+','-','?'][i]+token(x)):[]);
  if(r.sources.length>6||r.sources.some(x=>!valid(x.slice(1))))
   fail('Use up to six short source names per claim, separated by commas.','برای هر ادعا حداکثر شش نام کوتاه منبع با ویرگول جدا کن.');
  draft.push(r.name+': '+(r.sources.join(' ')||'?')+suffix(r));
 }
 for(const r of order){
  const tokens=distinct(r.sources).sort(),families=distinct(tokens.map(x=>x.slice(1)));
  const [yes,no,unsure]=['+','-','?'].map(k=>tokens.some(x=>x[0]===k));
  const state=yes&&no?t('conflict','متناقض'):unsure?t('uncertain','نامشخص'):
   yes?t('support','موافق'):no?t('opposition','مخالف'):t('missing','بدون شاهد');
  const roots=distinct(r.deps.flatMap(p=>unresolved.get(p)));
  const gap=!yes||no||unsure;
  if(yes&&no)conflicts.push(r.name);
  if(gap)gaps.push(r.name);
  unresolved.set(r.name,gap?[...roots,r.name]:roots);
  origins.set(r.name,JSON.stringify(tokens));
  if(comparable&&(previous.origins.get(r.name)!==origins.get(r.name)||r.deps.some(p=>affected.has(p))))affected.add(r.name);
  lines.push(r.name+' — '+families.length+t(families.length===1?' origin':' origins',' منشأ')+' · '+state+
   (roots.length?t(' · depends on unresolved ',' · وابسته به بررسی ')+labels(roots):''));
 }
 if(comparable)lines.push(t('Recheck in order','بازبینی به‌ترتیب')+' · '+labels([...affected]));
 else if(previous)lines.push(t('Dependencies or names changed. Reviewed from scratch.','نام یا وابستگی عوض شده است. بررسی از نو انجام شد.'));
 lines.push(t('Truth and independence are unverified.','درستی و استقلال منابع تأیید نشده است.'));
 const next=conflicts.length?t('Resolve the conflicting reports on ','اصل گزارش‌های متناقض را مقایسه کن · ')+conflicts[0]:
  gaps.length?t('Check the evidence for ','شواهد این مورد را بررسی کن · ')+gaps[0]:
  t('Verify the original sources before deciding.','قبل از تصمیم، اصل منابع را بررسی کن.');
 return {lines,draft,next,previous:{signature,origins}};
}
function writingReview(values,pairs,t,fail){
 const rules=[values.include,values.exclude].map(s=>s.trim());
 if(!rules.some(Boolean)||rules[0]===rules[1])fail('Set a required or unwanted phrase. Use different phrases.',
  'حداقل یک عبارت لازم یا ممنوع وارد کن. دو عبارت باید متفاوت باشند.');
 const texts=values.texts.map(s=>s.trim());
 if(!pairs&&texts.length===3&&!texts[2])texts.pop();
 if(texts.some(x=>!x))fail('Fill in both versions of each text.','هر دو نسخهٔ متن را وارد کن.');
 if(pairs&&distinct(texts).length!==texts.length)fail('Use four different texts.','چهار متن متفاوت وارد کن.');
 if([...rules,...texts].some(s=>/[\r\n\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(s)))
  fail('Use one line in each field.','در هر کادر فقط یک سطر بنویس.');
 const lines=[],draft=[pairs?t('Correction review','بررسی اصلاح‌ها'):t('Revision review','بررسی نسخه‌ها')];
 if(rules[0])draft.push(t('include: ','باشد: ')+rules[0]);
 if(rules[1])draft.push(t('exclude: ','نباشد: ')+rules[1]);
 texts.forEach((s,i)=>draft.push((!pairs?t('draft: ','نسخه: '):i%2?t('after: ','بعد: '):t('before: ','قبل: '))+s));
 const defects=text=>rules.filter((x,i)=>x&&text.includes(x)!==(i===0));
 const join=a=>a.map(s=>'«'+s+'»').join(t(', ','، '));
 let next;
 if(pairs){
  const fixed=[0,2].map(i=>defects(texts[i+1]).length?[]:defects(texts[i]));
  const shared=fixed[0].filter(x=>fixed[1].includes(x));
  lines.push(t('Fully improved pairs','جفت‌های کاملاً اصلاح‌شده')+' · '+fixed.filter(x=>x.length).length+'/2',
   t('No rule was saved or applied.','هیچ قاعده‌ای ذخیره یا اعمال نشد.'));
  next=shared.length?t('Review this shared fix','اصلاح مشترک برای بررسی شما')+' · '+join(shared):
   t('No consistent fix. Check the two examples separately.','اصلاح مشترکی پیدا نشد. دو مثال را جداگانه بررسی کن.');
 }else{
  let best=0,remaining=defects(texts[0]),checked=1;
  for(let i=1;i<texts.length&&remaining.length;i++){
   checked++;const current=defects(texts[i]);
   if(current.some(x=>!remaining.includes(x))){lines.push(t('Stopped at a new defect in draft ','نقض شرط قبلی در نسخهٔ ')+(i+1));break}
   if(current.length===remaining.length){lines.push(t('No progress in draft ','بدون پیشرفت در نسخهٔ ')+(i+1));break}
   best=i;remaining=current;
  }
  if(checked<texts.length)lines.push(t('Unchecked drafts','نسخه‌های بررسی‌نشده')+' · '+texts.slice(checked).map((_,i)=>checked+i+1).join(', '));
  if(remaining.length)lines.push(t('Unmet conditions','شرط‌های برآورده‌نشده')+' · '+join(remaining));
  next=t('Retained draft','نسخهٔ منتخب بر اساس شرط‌ها')+' · '+(best+1);
 }
 lines.push(t('Only exact, case-sensitive wording was checked.','فقط عین عبارت‌ها با رعایت بزرگی و کوچکی حروف بررسی شد.'));
 return {draft,lines,next};
}
function open(){
 const ui=window.NexusStudioUI,msg=document.getElementById('message');
 if(!msg||document.getElementById('studio-review')||ui.uiStatus().busy)return;
 const initial=msg.value,started=command(initial),selection=JSON.stringify(ui.selection());
 const fa=started&&!initial.trim().startsWith('/')?/[آ-ی]/.test(initial):document.documentElement.lang==='fa';
 const t=(en,faText)=>fa?faText:en;
 const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const button=(label,fn)=>{const b=make('button',label);b.type='button';b.className='secondary';b.onclick=fn;return b};
 const label=(title,field)=>{const l=make('label',title);l.append(field);return l};
 const select=entries=>{
  const s=make('select');
  for(const [key,title] of entries)s.add(new Option(title,key));
  return s;
 };
 const field=(title,limit,parent,multi=false)=>{
  const el=make(multi?'textarea':'input');el.dir='auto';el.maxLength=limit;el.autocomplete='off';
  el.spellcheck=false;if(multi)el.rows=2;
  parent.append(label(title,el));return el;
 };
 const dialog=make('dialog');dialog.id='studio-review';dialog.className='pilot-dialog';
 dialog.lang=fa?'fa':'en';dialog.dir=fa?'rtl':'ltr';
 const close=button(t('Close','بستن'),()=>dialog.close());
 const title=make('h2',t('Check on device','بررسی روی دستگاه'));
 title.id='studio-review-title';dialog.setAttribute('aria-labelledby',title.id);
 const top=make('header');top.append(title,close);
 const tabs=select([
  ['evidence',t('Claims and sources','ادعاها و منابع')],
  ['plan',t('What if a step stops?','اگر یک مرحله متوقف شود چه می‌شود؟')],
  ['revision',t('Compare drafts','مقایسهٔ نسخه‌های متن')],
  ['pairs',t('Check a repeated correction','بررسی یک اصلاح در دو مثال')]
 ]);
 tabs.id='studio-review-kind';tabs.value=started||'evidence';
 const note=make('p',t('No quota used. Closing clears this form. Your chat draft stays intact.',
                        'بدون مصرف سهمیه. با بستن پنجره، فرم پاک می‌شود و پیش‌نویس چت می‌ماند.'));
 const sample=button(t('Try an example','امتحان با نمونه'),()=>forms.get(tabs.value).example());
 sample.id='studio-review-example';
 const content=make('section'),out=make('section'),result=make('div'),detail=make('div');
 out.hidden=true;out.tabIndex=-1;out.id='studio-review-result';out.setAttribute('role','status');
 const check=button(t('Check on device','بررسی روی دستگاه'),run);
 check.className='';check.id='studio-review-run';
 const copyLabel=t('Copy result','کپی نتیجه');
 const copy=button(copyLabel,async()=>{
  if(copy.hidden||!dialog.open)return;
  const current=version;
  const report=[result.textContent,...[...detail.children].map(line=>line.textContent)].join('\n');
  try{
   await navigator.clipboard.writeText(report);
   if(dialog.open&&!out.hidden&&current===version)copy.textContent=t('Copied','کپی شد');
  }catch{if(current===version)copy.textContent=t('Select the text to copy','متن را برای کپی انتخاب کن')}
 });
 let version=0;
 const stage=button(t('Insert inputs in chat','درج ورودی‌ها در چت'),stageDraft);
 stage.id='studio-review-stage';stage.hidden=true;
 const privacy=make('p'),forms=new Map();
 out.append(result,detail,copy,privacy,stage);
 dialog.append(top,note,label(t('What would you like to check?','چه چیزی را بررسی می‌کنی؟'),tabs),sample,content,check,out);
 const invalid=(en,persian)=>{throw new RangeError(t(en,persian))};
 let draft='';
 function clearResult(){
  version++;copy.hidden=true;copy.textContent=copyLabel;out.hidden=true;draft='';result.replaceChildren();detail.replaceChildren();stage.hidden=true;privacy.textContent='';
 }
 function graphForm(plan){
  const area=make('div'),list=make('div'),items=[];
  const names=plan?t(['Research','Draft','Publish','Design'],['پژوهش','نگارش','انتشار','طراحی']):
   t(['Sales','Profit','Quality'],['فروش','سود','کیفیت']);
  const hint=make('p',plan?t('Mark a hypothetical interruption. Report current progress separately if known.',
   'توقف احتمالی را علامت بزن. اگر وضعیت فعلی را می‌دانی، آن را جداگانه وارد کن.'):
   t('Separate sources with commas. Give copies the same source name. Leave unknown evidence blank.',
     'منابع را با ویرگول جدا کن. برای بازنشرها نام منبع اصلی را تکرار کن. اگر شاهدی نداری کادرها را خالی بگذار.'));
  const add=button(plan?t('Add step','افزودن مرحله'):t('Add claim','افزودن ادعا'),()=>addRow().name.focus());
  area.append(hint,list,add);
  let previous;
  function refresh(){
   add.disabled=items.length>=6;
   for(const [i,row] of items.entries())row.legend.textContent=(plan?t('Step ','مرحلهٔ '):t('Claim ','ادعای '))+(i+1);
   for(const row of items){
    row.remove.hidden=items.length===1;
    row.parents.hidden=items.length===1;
    for(const [other,control] of row.inputs){
     if(!items.includes(other)){control.parentElement.remove();row.inputs.delete(other)}
    }
    for(const other of items){
     if(other===row)continue;
     if(!row.inputs.has(other)){
      const choice=make('input');choice.type='checkbox';
      const l=make('label');l.append(choice,make('span'));row.parents.append(l);
      row.inputs.set(other,choice);
     }
     row.inputs.get(other).nextSibling.textContent=other.name.value.trim()||other.legend.textContent;
    }
   }
   clearResult();
  }
  function addRow(){
   const block=make('fieldset'),legend=make('legend');block.append(legend);
   const name=field(plan?t('Step name','نام مرحله'):t('Short claim name','نام کوتاه ادعا'),24,block);
   const row={block,legend,name,inputs:new Map()};
   items.push(row);
   if(plan){
    row.stop=make('input');row.stop.type='checkbox';
    const stop=make('label');stop.append(row.stop,make('span',t('Assume this step stops','فرض کن این مرحله متوقف شود')));
    row.status=select([['',t('Unknown','نامعلوم')],['done',t('Done','انجام شده')],['running',t('In progress','در حال انجام')],
     ['pending',t('Pending','در انتظار')],['failed',t('Failed','ناموفق')],['cancelled',t('Cancelled','لغو شده')]]);
    block.append(stop,label(t('Current status (optional)','وضعیت فعلی (اختیاری)'),row.status));
   }else{
    row.groups=[t('Supporting sources','منابع موافق'),t('Opposing sources','منابع مخالف'),t('Uncertain sources','منابع نامطمئن')]
     .map(s=>field(s,160,block));
   }
   row.parents=make('details');row.parents.append(make('summary',t('Depends on…','وابسته به…')));
   row.remove=button(t('Remove','حذف'),()=>{
    if(items.some(other=>other.inputs.get(row)?.checked)){
     clearResult();result.append(make('strong',t('Remove links to this row first.','اول وابستگی‌های دیگر به این ردیف را بردار.')));
     out.hidden=false;out.focus();return;
    }
    items.splice(items.indexOf(row),1);block.remove();refresh();changed();add.focus();
   });
   block.append(row.parents,row.remove);list.append(block);
   name.addEventListener('input',refresh);
   refresh();return row;
  }
  addRow();
  function example(){
   for(const r of items.splice(names.length))r.block.remove();
   while(items.length<names.length)addRow();
   names.forEach((v,i)=>{items[i].name.value=v});
   items[1].inputs.get(items[0]).checked=true;items[1].parents.open=true;
   if(plan){
    items[0].stop.checked=true;items[2].inputs.get(items[1]).checked=true;
    items[0].status.value='pending';items[1].status.value='done';
   }else{
    items[0].groups[0].value=t('Store, Store','فروشگاه، فروشگاه');
    items[0].groups[1].value=t('Ledger','دفتر');
    items[1].groups[0].value=t('Audit','حسابرسی');
   }
   previous=undefined;refresh();changed();run();
  }
  return {area,example,review(){
   const rows=items.map(r=>({name:token(r.name.value),stop:r.stop?.checked,status:r.status?.value,
    groups:r.groups?.map(g=>g.value),deps:[...r.inputs].filter(([,box])=>box.checked).map(([dep])=>token(dep.name.value))}));
   const report=graphReview(rows,plan,t,invalid,previous,Math.floor(Date.now()/1000));
   previous=report.previous;
   return report;
  }};
 }
 function writingForm(pairs){
  const area=make('div');
  area.append(make('p',t('Use one line per field. Matching is literal and case-sensitive.',
    'هر کادر را در یک سطر بنویس. عین عبارت و بزرگی و کوچکی حروف ملاک است.')));
  const include=field(t('Required phrase','عبارت لازم'),200,area),exclude=field(t('Unwanted phrase','عبارت ممنوع'),200,area);
  const names=pairs?t(['First original','First correction','Second original','Second correction'],['متن اول','اصلاح اول','متن دوم','اصلاح دوم']):
   t(['First draft','Second draft','Third draft (optional)'],['نسخهٔ اول','نسخهٔ دوم','نسخهٔ سوم (اختیاری)']);
  const texts=names.map(s=>field(s,800,area,true));
  if(!started&&initial.trim()&&initial.length<=800&&!/[\r\n]/.test(initial)){
   const use=button(t('Use chat draft as first text','استفاده از پیش‌نویس چت برای متن اول'),()=>{
    if(msg.value!==initial||texts[0].value||!dialog.open)return;
    texts[0].value=initial;use.hidden=true;changed();texts[0].focus();
   });
   use.className='secondary use-chat-draft';texts[0].parentElement.before(use);
   area.addEventListener('input',()=>{use.hidden=Boolean(texts[0].value)});
  }
  return {area,example(){
   include.value=t('delivery','تحویل');exclude.value=t('guaranteed','قطعی');
   const examples=t(['Expected tomorrow','Expected delivery tomorrow','Expected Monday','Expected delivery Monday'],
    ['احتمالاً فردا','تحویل احتمالی فردا','احتمالاً شنبه','تحویل احتمالی شنبه']);
   texts.forEach((x,i)=>{x.value=!pairs&&i===2?'':examples[i]});
   const use=area.querySelector('.use-chat-draft');if(use)use.hidden=true;
   changed();run();
  },review(){
   return writingReview({include:include.value,exclude:exclude.value,texts:texts.map(x=>x.value)},pairs,t,invalid);
  }};
 }
 function changed(){
  clearResult();
  sample.hidden=!!content.querySelector('input:checked')||
   [...content.querySelectorAll('input:not([type=checkbox]),textarea,select')].some(el=>el.value);
 }
 function choose(){
  const key=tabs.value;
  if(!forms.has(key))forms.set(key,kinds.indexOf(key)<2?graphForm(key==='plan'):writingForm(key==='pairs'));
  content.replaceChildren(forms.get(key).area);
  changed();dialog.scrollTop=0;
 }
 function safeToStage(){
  const s=ui.uiStatus();
  return document.getElementById('studio-compose-mode').value==='model'&&ui.publicChatState().selected&&
   !['use-memory','use-sources','use-related-chats','use-astrology','astro-historical','study-mode'].some(id=>document.getElementById(id).checked)&&
   ui.selection().branchBase===undefined&&(!initial||started)&&msg.value===initial&&selection===JSON.stringify(ui.selection())&&
   !s.busy&&!s.pendingReview&&!s.attachmentLoading&&!s.hasChatAttachments&&!s.archived&&!s.unsavedForms&&!s.unsavedLocalMedia;
 }
 function run(){
  clearResult();
  try{
   const report=forms.get(tabs.value).review();
   draft=report.draft.join('\n');
   result.append(make('strong',report.next));copy.hidden=false;
   for(const line of report.lines)detail.append(make('p',line));
   const fits=draft.length<=(tabs.value==='evidence'?1750:3750)&&new TextEncoder().encode(JSON.stringify(draft)).length<=7100;
   stage.hidden=!fits||!safeToStage();
   privacy.textContent=!fits?t('Shorten the inputs to use them in chat.','برای درج در چت، ورودی‌ها را کوتاه‌تر کن.'):
    stage.hidden?'':
    t('Optional. Insert the source inputs only. Sending online later shares them with the model.',
      'درج اختیاری است. فقط ورودی‌ها به کادر چت می‌روند. با ارسال آنلاین، مدل آن‌ها را می‌بیند.');
  }catch(e){
   if(!(e instanceof RangeError))throw e;
   result.append(make('strong',e.message));
  }
  out.hidden=false;out.focus({preventScroll:true});out.scrollIntoView({block:'nearest'});
 }
 function stageDraft(){
  if(!draft||!dialog.open||stage.hidden||!safeToStage()){clearResult();return}
  msg.value=draft;msg.dispatchEvent(new Event('input',{bubbles:true}));dialog.close();msg.focus();
 }
 function clear(){
  document.removeEventListener('nexus-studio-private-clear',clear);
  document.removeEventListener('nexus-studio-language',clear);
  forms.clear();clearResult();dialog.remove();
 }
 tabs.onchange=choose;
 content.oninput=content.onchange=changed;
 dialog.addEventListener('close',clear,{once:true});
 document.addEventListener('nexus-studio-private-clear',clear);
 document.addEventListener('nexus-studio-language',clear);
 choose();document.body.append(dialog);dialog.showModal();
}
window.NexusReview=Object.freeze({command,open});
})();
