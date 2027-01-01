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
 const localGuideAction=document.createElement('button');
 localGuideAction.type='button';localGuideAction.className='secondary';localGuideAction.id='studio-compose-local-guide';
 localGuideAction.hidden=true;
 localGuideAction.onclick=()=>{
 if(localGuideAction.hidden||localGuideAction.disabled)return;
 select.value=select.value==='guide'?'model':'guide';
 select.dispatchEvent(new Event('change'));
 actions.open=false;$('message').focus({preventScroll:true});
 };
const send=document.createElement('button');send.type='button';send.id='studio-compose-send';
const directRevoke=document.createElement('button');directRevoke.type='button';directRevoke.className='secondary';directRevoke.hidden=true;
let reviewPublic=false;
directRevoke.onclick=()=>{
 if(window.NexusStudioUI.publicChatState().selected)reviewPublic=!reviewPublic;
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
function localHighlights(source){
 if(source.length>60000)return [];
 const sentences=sections(source);
 const seen=new Set(),freq=new Map(),rows=[];
 const stop=new Set('the this that and for with from are was were have has about which would their they you در برای است این شده بود که های هایش اما یک به از را کرد میشود میکند'.split(' '));
 for(const text of sentences){
 const key=text.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,'').replace(/[\u064b-\u065f]/gu,'').replace(/\s+/gu,' ').replace(/[.?!؟。！？।]+$/u,'');
 if(seen.has(key))continue;
 seen.add(key);
 const terms=new Set((key.match(/[\p{L}\p{M}\p{N}]{2,}/gu)||[]).filter(term=>!stop.has(term)));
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
function sections(s){
 return s.split(/\n+|(?<=[.!?؟])\s+|(?<=[。！？।])/u).map(x=>x.trim()).filter(Boolean);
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
const reviewButton=document.createElement('button');
reviewButton.type='button';reviewButton.className='secondary';reviewButton.id='studio-review-open';
reviewButton.setAttribute('aria-haspopup','dialog');
reviewButton.onclick=()=>{actions.open=false;NexusReview.open()};
actionPanel.append(attach,toolsButton,compareLocal,reviewButton,labButton,highlights,localGuideAction,study,directRevoke,save,storage,mode);
const disclosure=document.createElement('p');
disclosure.id='public-send-disclosure';disclosure.className='help';disclosure.hidden=true;
const transferNotice=Object.freeze({
 en:'Send shares your text and recent online messages with OpenRouter.',
 fa:'با ارسال، متن و پیام‌های آنلاین اخیر این گفتگو به OpenRouter می‌روند.',
 es:'Al enviar, compartes el texto y los mensajes recientes en línea con OpenRouter.',
 fr:'L’envoi transmet votre texte et les messages en ligne récents à OpenRouter.',
 de:'Beim Senden erhält OpenRouter deinen Text und die letzten Online-Nachrichten.',
 nl:'Bij verzenden ontvangt OpenRouter je tekst en recente online berichten.',
 ar:'عند الإرسال، يصل نصك ورسائلك الأخيرة عبر الإنترنت إلى OpenRouter.',
 'zh-Hans':'发送时，你的文本和近期在线对话将与 OpenRouter 共享。',
 hi:'भेजने पर आपका टेक्स्ट और हाल के ऑनलाइन संदेश OpenRouter से साझा होंगे।'
});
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
const quickGuide=localGuideAction.cloneNode();
quickGuide.id='studio-quick-guide';
quickGuide.onclick=()=>{if(!quickGuide.hidden&&select.value==='model')localGuideAction.click()};
box.append(row,previousAnswer,quickGuide,disclosure,switchOnline);
$('branch-notice').after(box);

/* Discover capability from a typed request; proposal only, never execute. */
const suggestions=document.createElement('div');suggestions.id='nexus-zen-suggestions';
attach.after(suggestions);
const offer=document.createElement('div');offer.id='nexus-zen-offer';offer.hidden=true;offer.setAttribute('role','status');box.after(offer);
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
// Exact handoff only.
const naturalRoutes=[
 ['music',/^(?:(?:compose|create|make) (?:a |an )?(?:(?:cinematic|original) )?(?:song|melody|instrumental)|(?:یک )?(?:آهنگ|اهنگ|ملودی|موسیقی)(?: سینمایی)? (?:بساز|تولید کن)|(?:compón|compon|crea) (?:una )?(?:canción|melodía)|(?:compose|crée) (?:une )?(?:chanson|mélodie)|(?:komponiere|erstelle) (?:ein(?:e)? )?(?:lied|melodie)|(?:ألف|أنشئ|اصنع) (?:أغنية|لحن)|(?:componeer|maak) (?:een )?(?:lied|melodie)|(?:创作|生成|制作)(?:一首)?(?:歌曲|音乐|旋律)|(?:एक )?(?:गाना|गीत|धुन) (?:बनाओ|बनाएँ|बनाएं))$/iu],
 ['chart',/^(?:(?:create|make|draw|plot) (?:a )?(?:chart|graph)|(?:یک )?نمودار (?:بساز|رسم کن|بکش)|(?:crea|dibuja) (?:un )?gráfico|(?:crée|trace) (?:un )?graphique|(?:erstelle|zeichne) (?:ein )?diagramm|(?:ارسم|أنشئ) (?:مخطط(?:ًا)?|رسم(?:اً)? بياني(?:اً)?)|(?:maak|teken) (?:een )?grafiek|(?:创建|绘制|生成)(?:一个)?图表|(?:एक )?चार्ट (?:बनाओ|बनाएँ|बनाएं))$/iu],
 ['data',/^(?:analy[sz]e (?:this |the )?(?:csv|tsv|json|dataset|spreadsheet)(?: file)?|(?:این )?(?:فایل )?(?:csv|tsv|json|اکسل|داده ها|جدول) (?:را |رو )?تحلیل کن|analiza (?:este |el )?(?:csv|archivo csv)|analyse (?:ce |le )?(?:csv|fichier csv)|analysiere (?:diese? |den )?(?:csv|csv-datei)|حلل (?:هذا )?(?:ملف )?csv|analyseer (?:dit |het )?(?:csv|csv-bestand)|分析(?:这个|此)?(?:csv|数据表)(?:文件)?|(?:इस )?(?:csv|डेटा) का विश्लेषण (?:करो|करें))$/iu]
];
function routeResult(command,query=''){
 const route=routes.find(row=>row[0]===command);
 return route?{route,query}:null;
}
function intent(value){
 const message=value.trim();
 const slash=/^\/([a-z-]+)(?:\s|$)/i.exec(message);
 if(slash){
 const command=slash[1].toLowerCase();
 const route=routes.find(x=>x[0]===command||(x[5]||'').split(' ').includes(command));
 return route?{route,query:message.slice(slash[0].length).trim()}:null;
 }
 const search=explicitResearch.exec(message)||/^(?:busca en (?:la )?web|recherche sur le web|suche im web nach|ابحث في الويب عن|zoek op het web naar|在网上搜索|在网络上搜索|वेब पर खोजें)\s*(.+)$/iu.exec(message);
 if(search&&search[1].trim())return routeResult('research',search[1].trim());
 const reminder=/^(?:remind me (?:to )?|set (?:a )?reminder(?: for)?\s+|یادآوری کن\s+)(.+)$/i.exec(message);
 if(reminder)return routeResult('remind',reminder[1]);
 if(/^(?:please )?run (?:this )?javascript[.!]?$/i.test(message)||reviewedJavaScript(message)!==null)return routeResult('code');
 if(message.length>180||/[?؟？\r\n]/u.test(message)||window.NexusStudio.asksForChoice(message))return null;
 const s=message.normalize('NFC').toLowerCase().replace(/[\s\u200c]+/g,' ').replace(/[.!！。।]+$/u,'').trim().replace(/^(?:please|لطفا|لطفاً) /u,'');
 for(const [command,pattern] of naturalRoutes)if(pattern.test(s)||pattern.test(s.replace(/[يى]/g,'ی').replace(/ك/g,'ک')))return routeResult(command);
 if(/^(?:بررسی|نمایش) وضعیت انتشار (?:در )?رندر$/u.test(s))return routeResult('render');
 const name=s.replace(/^(?:(?:open|launch|abre|ouvre|öffne|افتح|باز کن|برو به) +|打开 *|(?:ابزار|بخش|پنل) )/u,'')
  .replace(/(?: (?:را|رو) باز کن| खोलो| खोलें)$/u,'');
 if(name===s)return null;
 const target=searchText(name.replace(/^(?:the |el |la |le |die |das |den |de |het )/u,'').replace(/ tool$/u,''));
 if(target==='writing canvas')return routeResult('write');
 if(/^(?:github (?:pull requests?|branches?|files?|readme)|render (?:deployments?|deploys|deployment status))$/.test(target))return routeResult(target.split(' ')[0]);
 const matches=routes.filter(([command,,en,fa,,aliases])=>
  [command,en,fa,words(en,fa),...(aliases||'').split(' ')].some(v=>v&&searchText(v)===target));
 return matches.length===1?{route:matches[0],query:''}:null;
}
// Fenced JS only.
function reviewedJavaScript(message){
 const source=/^(?:\/code|(?:please\s+)?run javascript)\s*:?\s*\r?\n```(?:javascript|js)\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(message.trim());
 if(!source||!source[1].trim()||source[1].length>100000)return null;
 return source[1];
}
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
// Events never authorize.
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
// User consent only.
function suggestion(message){
 return window.NexusStudioFocus?.isFocused()?intent(message):null;
}
const toolLabel=(en,fa,action)=>/^(en|fa)$/.test(document.documentElement.lang)?words(action+' '+en,(action==='Open'?'بازکردن ':'بازبینی ')+fa):words('Tools','ابزارها')+' · '+words(en,fa);
function offerTool(message,result){
 const [,panel,en,fa,field]=result.route;
 clearOffer();offeredDraft=message;offer.hidden=false;
 const p=document.createElement('p');
 p.textContent=words('Open '+en+' to review its inputs.','برای بازبینی ورودی‌ها، '+fa+' را باز کن.');
 const boundary=document.createElement('p');boundary.className='help';
 boundary.textContent=toolBoundary(result.route[0]);
 const open=document.createElement('button');open.type='button';open.textContent=toolLabel(en,fa,'Open');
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
 const current=$('message').value===message;
 clearOffer();
 const state=window.NexusStudioUI.uiStatus();
 if(!current||state.busy||state.archived)return;
 if(!state.threadReady&&!window.NexusStudioUI.startConversation()){
  refresh();return;
 }
 if(select.value==='guide'){$('guide').click();refresh();return}
 refresh();run({routeTools:false});
 });
 offer.append(p,boundary,open,proceed,dismiss);
}

// Local until opt-in.
const independentEntry=window.location?.hash==='#lang=en';
let running=false,temporaryModel=false,lastModelChoices='',chosenMode=independentEntry;
if(independentEntry)select.value='guide';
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
// No late send.
function keepLocalDraft(mode,availability,text,hasFiles){
 return mode==='guide'&&availability.kind==='public'&&(text.length>0||hasFiles);
}
function exactCalc(input){
 if(typeof input!=='string'||Array.from(input).length>160)return null;
 const x='۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫−×÷',y='01234567890123456789.-*/';
 const s=Array.from(input,c=>x.includes(c)?y[x.indexOf(c)]:c).join('').replace(/[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/gu,' ');
 const n='([+-]?[0-9]{1,32}(?:\\.[0-9]{1,32})?)';
 const m=new RegExp('^ *'+n+' *([+*/-]) *'+n+' *=? *(?![\\s\\S])').exec(s);
 const p=m?null:new RegExp('^ *'+n+' *[%٪] *(?:(?:of|از) *'+n+')? *=? *(?![\\s\\S])').exec(s);
 if(!m&&!p)return null;
 const parse=v=>{const [i,f='']=v.split('.');return [BigInt(i+f),10n**BigInt(f.length)]};
 const [a,b]=parse((m||p)[1]),[c,d]=parse(m?m[3]:p[2]??'1');
 let u,v;
 switch(m?.[2]){case '+':u=a*d+c*b;v=b*d;break;case '-':u=a*d-c*b;v=b*d;break;case '*':u=a*c;v=b*d;break;case '/':u=a*d;v=b*c;break;default:u=a*c;v=100n*b*d}
 if(!v)return {kind:'undefined'};
 const [r,t]=reduceFraction(u,v);return {kind:'exact',value:String(r)+(t===1n?'':'/'+t)};
}
function reduceFraction(u,v){
 if(v<0n){u=-u;v=-v}let g=u<0n?-u:u,h=v;while(h)[g,h]=[h,g%h];return [u/g,v/g];
}
function faKey(x){return x.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/ي/g,'ی').replace(/ك/g,'ک')}
function exactStory(input){
 if(typeof input!=='string'||input.length>320||/[\r\n]/.test(input))return null;
 return faKey(input.trim()).replace(/‌/g,' ').replace(/[ \t]+/g,' ');
}
function localCapacity(input){
 const q=exactStory(input);if(q===null)return null;
 const fa=/^(?:در (?:یک )?(?:کارگاه|کلاس|سالن|جلسه|اتاق)(?: فرضی)? )?از ([0-9]{1,9}) (صندلی|جایگاه|بلیت)[،,] ?([0-9]{1,9})(?: \2)? (?:رزرو|اشغال) شده(?: است| اند)?\. چند درصد (?:از )?ظرفیت (?:باقی مانده(?: است)?|آزاد است|خالی است)(?: و این عدد چه معنایی دارد)?[؟?](?: (?:در دو جمله توضیح بده|در دو جمله پاسخ بده)\.?)?$/u.exec(q);
 const en=/^(?:(?:A|The) (?:fictional )?(?:workshop|class|hall|meeting|room) has |There are )([0-9]{1,9}) (seats|places|slots|tickets)(?:,? and |, )([0-9]{1,9})(?: \2)? (?:is|are|was|were|has been|have been) (?:booked|reserved|occupied)\. What percentage (?:of (?:the )?capacity )?(?:remains?|is|are) (?:available|remaining|free|unbooked)(?: and what does that mean)?\?(?: Answer in two sentences\.?)?$/i.exec(q);
 const m=fa||en;if(!m)return null;
 const total=BigInt(m[1]),used=BigInt(m[3]);if(total<=0n||used>total)return null;
 const remaining=total-used,[num,den]=reduceFraction(100n*remaining,total);
 const unit=fa?{'صندلی':'seats','جایگاه':'places','بلیت':'tickets'}[m[2]]:m[2].toLowerCase();
 return {total,remaining,num,den,unit,language:fa?'fa':'en'};
}
const localPercentDigits=s=>String(s).replace(/[0-9]/g,x=>'۰۱۲۳۴۵۶۷۸۹'[Number(x)]).replace(/\./g,'٫');
function percentText(r,fa){
 const decimal=(n,d,scale)=>{const a=n*scale/d;return String(a/scale)+(a%scale?'.'+String(a%scale).padStart(String(scale).length-1,'0').replace(/0+$/,''):'')};
 const fixed=10000n%r.den===0n,exact=fixed?decimal(r.num,r.den,10000n):'('+r.num+'/'+r.den+')';
 const rounded=decimal((r.num*200n+r.den)/(2n*r.den),100n,100n);
 return fa?localPercentDigits(exact)+'٪'+(!fixed?' (تقریباً '+localPercentDigits(rounded)+'٪)':''):
 exact+'%'+(!fixed?' (approximately '+rounded+'%)':'');
}
function capacityReply(r,fa){
 const percent=percentText(r,fa),local=localPercentDigits;
 const unitFa={seats:'صندلی',places:'جایگاه',slots:'جایگاه',tickets:'بلیت'}[r.unit];
 if(fa)return 'محاسبهٔ دقیق روی دستگاه: '+percent+' ظرفیت باقی مانده است. یعنی از مجموع '+local(r.total)+' '+unitFa+'، '+local(r.remaining)+' '+unitFa+' هنوز آزاد است.';
 const all=r.total===1n?r.unit.slice(0,-1):r.unit;
 return 'Exact local calculation: '+percent+' of capacity remains available. This means '+r.remaining+' of '+r.total+' '+all+' '+(r.remaining===1n?'is':'are')+' available.';
}
function localChange(input){
 const q=exactStory(input)?.replace(/٫/g,'.');if(!q)return null;
 const n=String.raw`(\d{1,9}(?:\.\d{1,4})?)`;
 const fa=new RegExp('^درصد تغییر از '+n+' به '+n+' چقدر است[؟?]$').exec(q)||
  new RegExp('^مقدار از '+n+' به '+n+' تغییر کرده است\\. درصد تغییر چقدر است[؟?]$').exec(q);
 const en=new RegExp('^What is the percentage change from '+n+' to '+n+'\\?$','i').exec(q)||
  new RegExp('^A value changes from '+n+' to '+n+'\\. What is the percentage change\\?$','i').exec(q);
 const m=fa||en;if(!m)return null;
 const scaled=value=>{const [a,b='']=value.split('.');return BigInt(a+b.padEnd(4,'0'))};
 const before=scaled(m[1]),after=scaled(m[2]);if(!before)return {undefined:true,language:fa?'fa':'en'};
 const delta=after-before,dir=delta<0n?-1:delta>0n?1:0,[num,den]=reduceFraction(100n*(delta<0n?-delta:delta),before);
 return {num,den,dir,language:fa?'fa':'en'};
}
function changeReply(r,fa){
 if(r.undefined)return fa?'محاسبهٔ دقیق روی دستگاه: تعریف‌نشده. مقدار اولیه صفر است.':'Exact local calculation: undefined. The original value is zero.';
 const p=percentText(r,fa);
 return fa?'محاسبهٔ دقیق روی دستگاه: '+p+' '+(r.dir>0?'افزایش':r.dir<0?'کاهش':'تغییر')+'. مبنا مقدار اولیه است.':
 'Exact local calculation: '+p+' '+(r.dir>0?'increase':r.dir<0?'decrease':'change')+'. The original value is the baseline.';
}
function localChain(input){
 const q=exactStory(input)?.replace(/[٫−×÷]/g,c=>'.-*/'['٫−×÷'.indexOf(c)]);
 const prefix=/^(chain:|زنجیره:)/i.exec(q||'');if(!prefix)return null;
 const parts=q.slice(prefix[0].length).split(/[;؛]/).map(s=>s.trim());
 if(parts.length<3||parts.length>7)return null;
 const number='(\\d{1,9}(?:\\.\\d{1,4})?)';
 if(!new RegExp('^[+-]?'+number+'$').test(parts[0]))return null;
 const step=new RegExp('^([+*/-]) *'+number+' *([%٪]?)$');
 const rows=parts.slice(1).map(s=>step.exec(s));
 if(rows.some(m=>!m||m[3]&&!['+','-'].includes(m[1])))return null;
 const parse=s=>{const [a,b='']=s.split('.');return reduceFraction(BigInt(a+b),10n**BigInt(b.length))};
 let [a,b]=parse(parts[0]);const trace=[[a,b]],language=prefix[1]==='زنجیره:'?'fa':'en';
 for(const [i,m] of rows.entries()){
  const [,op,value,pct]=m,[c,d]=parse(value),sign=op==='-'?-1n:1n;
  if(op==='/'&&!c)return {trace,language,undefinedAt:i+1};
  [a,b]=reduceFraction(...(pct?[a*(100n*d+sign*c),b*100n*d]:op==='*'?[a*c,b*d]:op==='/'?[a*d,b*c]:[a*d+sign*b*c,b*d]));
  trace.push([a,b]);
 }
 return {trace,language};
}
function chainReply(r,fa){
 const values=r.trace.map(([a,b])=>String(a)+(b===1n?'':'/'+b));
 const end=values.at(-1),trace=values.join(' → ');
 return fa?'زنجیرهٔ دقیق روی دستگاه: '+localPercentDigits(trace)+(r.undefinedAt?'. تعریف‌نشده؛ تقسیم بر صفر در گام '+localPercentDigits(r.undefinedAt)+'.':'. مقدار نهایی: '+localPercentDigits(end)+'.'):
 'Exact local chain: '+trace+(r.undefinedAt?'. Undefined: division by zero at step '+r.undefinedAt+'.':'. Final value: '+end+'.');
}
function localAlgebra(q){
 if(typeof q!=='string'||q.length>256||/[\r\n]/.test(q))return null;
 const trim=s=>s.replace(/^[ \t]+|[ \t]+$/g,'');q=trim(q);
 const prefix=/^(algebra:|جبر:)/.exec(q);if(!prefix)return null;
 const x='۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫−×',y='01234567890123456789.-*';
 const sides=Array.from(q.slice(prefix[0].length),c=>x.includes(c)?y[x.indexOf(c)]:c).join('').split('=');if(sides.length!==2)return null;
 const n='[0-9]{1,12}(?:\\.[0-9]{1,12}|/[0-9]{1,12})?',re=new RegExp('[ \\t]*(?:('+n+')[ \\t]*\\*?[ \\t]*x|(x)|('+n+'))[ \\t]*','y');
 const bounded=(a,b)=>{if(!b)throw 0;const r=reduceFraction(a,b),l=1n<<192n;if(r[0]<=-l||r[0]>=l||r[1]>=l)throw 0;return r};
 const add=([a,b],[c,d],sign=1n)=>bounded(a*d+sign*c*b,b*d);
 let seen=false;
 try{
 const values=sides.map(s=>{s=trim(s);let i=0,k=0,a=[0n,1n],b=[0n,1n];while(i<s.length){
  const sign=/^[+-][ \t]*/.exec(s.slice(i));if(k&&!sign)throw 0;if(sign)i+=sign[0].length;
  re.lastIndex=i;const m=re.exec(s);if(!m||k++>=16)throw 0;i=re.lastIndex;
  const num=m[1]||m[3]||'1',[u,v]=num.split('/'),[w,f='']=u.split('.');
  const z=bounded(BigInt(w+f)*(sign?.[0][0]==='-'?-1n:1n),v?BigInt(v):10n**BigInt(f.length));
  if(m[3])b=add(b,z);else{seen=true;a=add(a,z)}
 }if(!k)throw 0;return [a,b]});
 if(!seen)return null;
 const [[a,b],[c,d]]=values,[u,v]=add(a,c,-1n),[w,t]=add(d,b,-1n);
 if(!u)return {status:w?'no_solution':'all_real',value:null};
 const [r,z]=bounded(w*v,t*u);return {status:'unique',value:String(r)+(z===1n?'':'/'+z)};
 }catch{return null}
}
function localLogic(q){
 if(typeof q!=='string'||q.length>512||/[\r\n]/.test(q))return null;
 const trim=s=>s.replace(/^[ \t]+|[ \t]+$/g,'');
 q=trim(q);const prefix=/^(logic:|منطق:)/.exec(q);if(!prefix)return null;
 const parts=q.slice(prefix[0].length).replaceAll('⊨','|=').split('|=');
 if(parts.length!==2)return null;
 const premises=trim(parts[0])?parts[0].split(';'):[];
 if(premises.length>8)return null;
 try{
 const tokens=[...premises,parts[1]].map(f=>{
  f=trim(f.replace(/[¬∧∨→]/g,c=>({'¬':'!','∧':'&','∨':'|','→':'->'})[c]));
  const re=/[ \t]*(->|[A-Z!&|()])/y,t=[];let i=0;
  while(i<f.length){re.lastIndex=i;const m=re.exec(f);if(!m||t.length>=128)throw 0;t.push(m[1]);i=re.lastIndex}
  return t;
 });
 const atoms=[...new Set(tokens.flat().filter(t=>/^[A-Z]$/.test(t)))].sort();
 if(atoms.length>8)return null;
 const rows=2**atoms.length,full=(1n<<BigInt(rows))-1n,masks=new Map();
 atoms.forEach((a,i)=>{let b=0n;for(let j=0;j<rows;j++)if(j&(1<<(atoms.length-i-1)))b|=1n<<BigInt(j);masks.set(a,b)});
 const values=tokens.map(t=>{
  let i=0;const take=x=>t[i]===x?(i++,true):false;
  function unary(d){
  if(d>16)throw 0;
  if(take('!'))return full^unary(d+1);
  if(take('(')){const x=implies(d+1);if(!take(')'))throw 0;return x}
  if(!masks.has(t[i]))throw 0;return masks.get(t[i++]);
  }
  function fold(d,op,next){let x=next(d);while(take(op))x=op==='&'?x&next(d):x|next(d);return x}
  const and=d=>fold(d,'&',unary),or=d=>fold(d,'|',and);
  function implies(d){const x=or(d);if(!take('->'))return x;if(d>=16)throw 0;return (full^x)|implies(d+1)}
  const x=implies(0);if(i!==t.length)throw 0;return x;
 });
 const valid=values.slice(0,-1).reduce((a,b)=>a&b,full),bad=valid&(full^values.at(-1));
 let count=0;for(let b=valid;b;b&=b-1n)count++;
 let row=0;if(bad)while(!(bad&(1n<<BigInt(row))))row++;
 return {status:!valid?'inconsistent_premises':bad?'not_entailed':'entailed',premise_models:count,counterexample:bad?atoms.map((a,i)=>[a,Boolean(row&(1<<(atoms.length-i-1)))]):null};
 }catch{return null}
}
function localReference(input,fa){
 if(/^(?:chain:|زنجیره:)/i.test(input.trim()))return fa?
  'قالب زنجیره: «زنجیره: ۱۰۰؛ +۲۰٪؛ -۲۰٪». دو تا شش عمل؛ درصد فقط با جمع یا تفریق.':
  'Chain format: chain: 100; +20%; -20%. Use 2–6 operations; percentages only with + or -.';
 if(input.length>180)return;
 const key=s=>faKey(s.toLowerCase()).replace(/[\u064B-\u065F]/gu,'').replace(/[\s‌]+/g,' ').trim();
 const q=key(input).replace(/[?؟.]+$/,'').trim();
 const say=(en,persian)=>fa?persian:en;
 const label=s=>say('Offline reference · ','دانش آفلاین · ')+s;
 if(fa&&/^(?:راهنما|قابلیت های محلی|چه کاری می توانی انجام بدهی)$/.test(q))return   'ابزارهای محلی: «۲۵ درصد از ۸۰ چقدر است؟»، «۲x=۷ را حل کن»، «زنجیره: ۱۰۰؛ +۲۰٪؛ -۲۰٪»، سپس «حالا ۱۰٪ کم کن». متن را با «متن: …» بده؛ بعد بپرس یا بنویس «خلاصه کن»، «تعداد واژه‌ها»، «نمایش اعداد»، «کارهای ثبت‌شده»، «مهلت‌های ثبت‌شده» یا «نمایش متن». برای کار و مهلت، برچسب «کار:» و «مهلت:» بگذار. برای اطلاعات ثابت: «دانش آفلاین»؛ برای سند ذخیره‌شده: «سند: راهنما»؛ برای فهرست: «آمار: ۲، ۹، ۴، ۶» و سپس «میانه‌اش چنده؟»؛ برای گزارش آماری: «داده: راهنما». این راهنما پاسخ مولد یا جست‌وجوی آنلاین نیست.';
 if(/^(offline knowledge|دانش آفلاین)$/.test(q))return label(say(
  'Try “What is the capital of Canada?”, “Atomic number of oxygen?” or “Which planet is closest to the Sun?”',
  'بپرس «پایتخت کانادا کجاست؟»، «عدد اتمی اکسیژن چند است؟» یا «نزدیک‌ترین سیاره به خورشید کدام است؟»'));
 const table=x=>x.split("\n").map(r=>r.split("|"));
 const places=table(`Iran|ایران|Tehran|تهران
Canada|کانادا|Ottawa|اتاوا
France|فرانسه|Paris|پاریس
Japan|ژاپن|Tokyo|توکیو
Australia|استرالیا|Canberra|کانبرا
Italy|ایتالیا|Rome|رم
Germany|آلمان|Berlin|برلین
Spain|اسپانیا|Madrid|مادرید
Portugal|پرتغال|Lisbon|لیسبون
Brazil|برزیل|Brasília|برازیلیا
Argentina|آرژانتین|Buenos Aires|بوئنوس آیرس
Mexico|مکزیک|Mexico City|مکزیکوسیتی
the United States|آمریکا|Washington, D.C.|واشینگتن دی‌سی
the United Kingdom|بریتانیا|London|لندن
Ireland|ایرلند|Dublin|دوبلین
India|هند|New Delhi|دهلی نو
China|چین|Beijing|پکن
South Korea|کره جنوبی|Seoul|سئول
Russia|روسیه|Moscow|مسکو
Türkiye|ترکیه|Ankara|آنکارا
Iraq|عراق|Baghdad|بغداد
Pakistan|پاکستان|Islamabad|اسلام‌آباد
Armenia|ارمنستان|Yerevan|ایروان
Azerbaijan|جمهوری آذربایجان|Baku|باکو
Georgia|گرجستان|Tbilisi|تفلیس
Uzbekistan|ازبکستان|Tashkent|تاشکند
Tajikistan|تاجیکستان|Dushanbe|دوشنبه
the United Arab Emirates|امارات متحده عربی|Abu Dhabi|ابوظبی
Qatar|قطر|Doha|دوحه
Oman|عمان|Muscat|مسقط
Saudi Arabia|عربستان سعودی|Riyadh|ریاض
Egypt|مصر|Cairo|قاهره
Greece|یونان|Athens|آتن
Austria|اتریش|Vienna|وین
Sweden|سوئد|Stockholm|استکهلم
Norway|نروژ|Oslo|اسلو
Finland|فنلاند|Helsinki|هلسینکی
Denmark|دانمارک|Copenhagen|کپنهاگ
Belgium|بلژیک|Brussels|بروکسل
Poland|لهستان|Warsaw|ورشو
New Zealand|نیوزیلند|Wellington|ولینگتون
Thailand|تایلند|Bangkok|بانکوک`);
 const capital=/^(?:(?:what is |what's |where is )?(?:the )?capital(?: city)? of (.+)|پایتخت (.+?)(?: کجاست| کدام است| چیست| کدام شهر است| چیه| کجاس)?)$/.exec(q);
 const reverse=/^(?:which country has (.+) as its capital|(.+) پایتخت کدام کشور است)$/.exec(q);
 if(capital||reverse){
  const m=capital||reverse,term=m[1]||m[2];
  const aliases=new Map([['usa','the united states'],['us','the united states'],['uk','the united kingdom'],['turkey','türkiye'],['uae','the united arab emirates'],['ایالات متحده آمریکا','آمریکا'],['امارات','امارات متحده عربی']]);
  const name=capital?aliases.get(term)||term:term;
  for(const [country,c,city,t] of places){
   const names=capital?[country,c,country.replace(/^the /,'')]:[city,t];
   if(names.some(v=>key(v)===name))return label(say(city+' is the capital of '+country+'.','پایتخت '+c+'، '+t+' است.'));
  }
  return label(say('No matching capital in this list.','در فهرست پایتخت‌ها پیدا نشد.'));
 }
 const elements=table(`1|H|Hydrogen|هیدروژن
2|He|Helium|هلیوم
3|Li|Lithium|لیتیم
4|Be|Beryllium|بریلیم
5|B|Boron|بور
6|C|Carbon|کربن
7|N|Nitrogen|نیتروژن
8|O|Oxygen|اکسیژن
9|F|Fluorine|فلوئور
10|Ne|Neon|نئون
11|Na|Sodium|سدیم
12|Mg|Magnesium|منیزیم
13|Al|Aluminium|آلومینیوم
14|Si|Silicon|سیلیسیم
15|P|Phosphorus|فسفر
16|S|Sulfur|گوگرد
17|Cl|Chlorine|کلر
18|Ar|Argon|آرگون
19|K|Potassium|پتاسیم
20|Ca|Calcium|کلسیم
21|Sc|Scandium|اسکاندیم
22|Ti|Titanium|تیتانیوم
23|V|Vanadium|وانادیم
24|Cr|Chromium|کروم
25|Mn|Manganese|منگنز
26|Fe|Iron|آهن
27|Co|Cobalt|کبالت
28|Ni|Nickel|نیکل
29|Cu|Copper|مس
30|Zn|Zinc|روی
35|Br|Bromine|برم
36|Kr|Krypton|کریپتون
47|Ag|Silver|نقره
50|Sn|Tin|قلع
53|I|Iodine|ید
54|Xe|Xenon|زنون
78|Pt|Platinum|پلاتین
79|Au|Gold|طلا
80|Hg|Mercury|جیوه
82|Pb|Lead|سرب
92|U|Uranium|اورانیوم`);
 const el=/^(?:(?:what is |what's )?(?:the )?(?:atomic number|(?:chemical )?symbol) of (.+)|(?:element |which element has atomic number )(\d+)|(?:عدد اتمی|نماد شیمیایی|نماد) (.+?)(?: چند است| چندست| چنده| چیست| کدام است| چیه)?|عنصر (?:شماره |با عدد اتمی )?(\d+)(?: چیست| کدام است)?)$/.exec(q);
 if(el){
  const term=el.slice(1).find(Boolean);
  for(const [num,s,en,pe] of elements){const n=+num;
   const symbol=key(s)===term&&new RegExp('(?:^|\\s)'+s+'(?=\\s|[?؟.]|$)').test(input);
   if(symbol||[String(n),key(en),key(pe)].includes(term)||(n===13&&term==='aluminum')||(n===3&&term==='لیتیوم'))
    return label(say(en+' ('+s+') has atomic number '+n+'.','عدد اتمی '+pe+' ('+s+') برابر '+n+' است.'));
  }
  return label(say('No matching element in this list.','در فهرست عناصر پیدا نشد.'));
 }
 const planets=table(`Mercury|عطارد
Venus|زهره
Earth|زمین
Mars|مریخ
Jupiter|مشتری
Saturn|زحل
Uranus|اورانوس
Neptune|نپتون`);
 if(/^(?:how many planets are (?:there )?in (?:the|our) solar system|منظومه شمسی چند سیاره دارد|ترتیب سیارات منظومه شمسی|planets in order from the sun)$/.test(q))
  return label(say('8 planets in order from the Sun: ','۸ سیاره به ترتیب از خورشید: ')+planets.map(p=>p[fa?1:0]).join(fa?'، ':', '));
 const order=/^(?:(?:what|which) (?:is the )?(first|second|third|fourth|fifth|sixth|seventh|eighth) planet from the sun|(اولین|دومین|سومین|چهارمین|پنجمین|ششمین|هفتمین|هشتمین) سیاره از خورشید(?: چیست| کدام است)?)$/.exec(q);
 if(order){
  const i=order[1]?'first second third fourth fifth sixth seventh eighth'.split(' ').indexOf(order[1]):'اولین دومین سومین چهارمین پنجمین ششمین هفتمین هشتمین'.split(' ').indexOf(order[2]);
  return label(planets[i][fa?1:0]);
 }
 if(/^(?:(?:which|what) planet is closest to the sun|نزدیک ترین سیاره به خورشید (?:کدام است|چیست))$/.test(q))return label(planets[0][fa?1:0]);
 if(/^(?:(?:what|which) is the largest planet in (?:the|our) solar system|بزرگ ترین سیاره منظومه شمسی (?:کدام است|چیست))$/.test(q))return label(planets[4][fa?1:0]);
}
// Suggest, never save.
function documentAnswer(input,fa,read,path){
 const m=/^(?:document|سند)\s*(\+?)[:：]/i.exec(input.trim());
 if(!m)return;
 const say=(en,pe)=>fa?pe:en;
 const question=input.trim().slice(m[0].length).trim();
 const command=question.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ').replace(/[؟?!.]+$/,'').trim();
 const task=faTextOperation(command)||enTextOperation(command);
 const edit=/^(grammar|rewrite) \[(\d{1,3})\]$/i.exec(command);
 const help=/^(?:help|راهنما)$/i.test(command);
 if(help)return say('Select a document in the writing canvas, save a version and return to chat. Try Document: Summary, Document: Word count, Document: Show sections, Document: Labeled tasks or Document: Labeled deadlines. For an English editing suggestion, Document: Grammar [2] or Document: Rewrite [2]. Nothing is saved or sent by these commands.','سند را در ویرایشگر انتخاب و یک نسخه ذخیره کن؛ سپس در گفتگو بنویس «سند: خلاصه کن»، «سند: تعداد واژه‌ها»، «سند: نمایش متن»، «سند: کارهای ثبت‌شده» یا «سند: مهلت‌های ثبت‌شده». پیشنهاد ویرایش انگلیسی: Document: Grammar [2] یا Document: Rewrite [2]. این دستورها سند را تغییر نمی‌دهند و ارسال نمی‌کنند.');
 if(m[1]&&(task||edit))return say('Use Document: without + for document-only operations.','برای عملیات فقط روی سند، «سند:» را بدون + بنویس.');
 const source=read();
 if(!source)return say('Use a regular chat and save any document edits first.','از گفت‌وگوی عادی استفاده کن و تغییرات سند را ذخیره کن.');
 const selected=source.selected,version=selected?.versions.at(-1);
 if(task||edit){
  if(!version?.text.trim())return say('Select a document and save a text version first.','ابتدا سند را انتخاب کن و یک نسخهٔ متنی ذخیره کن.');
  const header=selected.title+' · '+say('version ','نسخهٔ ')+selected.versions.length+' · '+version.id.slice(0,8);
  if(task)return header+'\n\n'+boundedTextTask(version.text,task,fa);
  if(version.text.length>24000)return header+'\n\n'+say('Use a shorter passage (up to 24,000 characters).','متن کوتاه‌تر (حداکثر ۲۴ هزار نویسه) بده.');
  const rows=textTaskRows(version.text);
  const row=rows.length<=400&&rows.find(x=>x.i+1===Number(edit[2]));
  if(!row)return header+'\n\n'+say('Choose a section number from Document: Show sections (up to 400 sections).','یک شماره از «سند: نمایش متن» انتخاب کن (حداکثر ۴۰۰ بخش).');
  if(!/^[\p{Script=Latin}\p{M}\p{N}\s.,:;!?%()'’\-–—]+$/u.test(row.text)||row.text.length>2000||!/\p{Script=Latin}/u.test(row.text))return header+'\n\n'+say('Editing suggestions require a plain English section of up to 2,000 characters.','پیشنهاد ویرایش فقط برای بخش انگلیسی ساده تا ۲ هزار نویسه است.');
  const proposal=(edit[1].toLowerCase()==='grammar'?grammarLocalProse:rewriteLocalProse)(row.text);
  return header+'\n\n'+say('Editing suggestion only — document unchanged','فقط پیشنهاد ویرایش — سند بدون تغییر')+'\n['+(row.i+1)+'] '+row.text+'\n\n'+proposal;
 }
 const tokens=s=>faKey(s.toLowerCase()).replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+/gu)||[];
 const stop=new Set(tokens('a an the and is are does did do was were what who when where why how in to at about of for on from this that با و یا از تا به در چه کدام آیا را چگونه کجا چرا چیست است بود شده شود می که برای درباره این آن'));
 const keys=[...new Set(tokens(question).filter(w=>!stop.has(w)))];
 if(!keys.length||keys.length>24||question.length>400)return say('Use 1–24 keywords.','بین ۱ تا ۲۴ کلیدواژه بنویس.');
 if(!version?.text.trim())return say('Select a document and save a text version first.','ابتدا سند را انتخاب کن و یک نسخهٔ متنی ذخیره کن.');
 const hits=[],seen=new Set;
 for(const [index,line] of version.text.split(/\r\n?|\n/).entries()){
  for(const part of line.matchAll(/.+?(?:[.!?؟。](?=\s)|$)/gu)){
   const raw=part[0],sentence=raw.trim();
   if(!sentence)continue;
   const matches=[];
   for(const t of raw.matchAll(/[\p{L}\p{M}\p{N}]+/gu)){
    const word=tokens(t[0])[0];
    if(keys.includes(word))matches.push([word,t.index,t.index+t[0].length]);
   }
   if(!matches.length)continue;
   const counts=new Map;
   let left=0,best=0,start=0,end=0;
   for(const [word,,last] of matches){
    counts.set(word,(counts.get(word)||0)+1);
    while(counts.size&&(last-matches[left][1]>380||counts.get(matches[left][0])>1)){
     const key=matches[left++][0],n=counts.get(key)-1;
     if(n)counts.set(key,n);else counts.delete(key);
    }
    if(!counts.size)continue;
    const first=matches[left][1];
    if(counts.size>best||counts.size===best&&last-first<end-start){
     best=counts.size;start=first;end=last;
    }
   }
   if(best*2<=keys.length)continue;
   const lo=Math.max(0,start-100),hi=Math.min(raw.length,Math.max(end+100,lo+360));
   const excerpt=raw.slice(lo,hi).trim();
   if(seen.has(excerpt))continue;
   seen.add(excerpt);
   hits.push({score:best,span:end-start,line:index+1,offset:part.index+lo+raw.slice(lo,hi).search(/\S/u)+1,
    quote:(lo?'…':'')+excerpt+(hi<raw.length?'…':'')});
  }
 }
 if(!hits.length)return say('No clear match in the selected document.','در سند انتخاب‌شده بخش مرتبطی پیدا نشد.');
 hits.sort((a,b)=>b.score-a.score||a.span-b.span);
 const header=selected.title+' · '+say('version ','نسخهٔ ')+selected.versions.length+' · '+version.id.slice(0,8);
 const result=hits.slice(0,3).map(h=>say('Line ','سطر ')+h.line+' · '+say('column ','ستون ')+h.offset+' · '+h.score+'/'+keys.length+'\n«'+h.quote+'»');
 if(m[1]){
  const notes=noteAnswer([...path().slice(0,-1),{role:'user',text:'Ask: '+question}],fa);
  result.push(say('Chat notes','یادداشت‌های گفت‌وگو')+'\n'+notes);
 }
 return [header,...result].join('\n\n');
}
// No echo or tools.
function rewriteLocalProse(s){
  if(!s||s.length>2000)return 'Use Rewrite: followed by up to 2,000 characters.';
  const words=new Map([
   ['in order to','to'],['due to the fact that','because'],['prior to','before'],
   ['subsequent to','after'],['at the present time','now'],['in the event that','if'],
   ['make a decision','decide'],['made a decision','decided'],['in spite of the fact that','although'],
   ['utilize','use'],['utilizes','uses'],['utilized','used'],['utilizing','using'],
   ['on a daily basis','daily'],['on a weekly basis','weekly']
  ]);
  if(/["“”‘`<>@/]|(?:^|\W)'|(?:'|’)(?:\W|$)/.test(s))return 'Please send plain prose without quotations, links or code.';
  const pattern=new RegExp('(?<![\\w-])(?:'+[...words.keys()].join('|')+')(?![\\w-])','gi');
  const result=s.replace(pattern,(token,i)=>{
   const lower=token.toLowerCase(),value=words.get(lower);
   if(token!==lower&&(i!==0&&!/[.!?] $/.test(s.slice(0,i))||token.slice(1)!==lower.slice(1)))return token;
   return token===lower?value:value[0].toUpperCase()+value.slice(1);
  });
  return result===s?'No supported wording change found. The text is unchanged.':'Plain English\n'+result;
 }
function grammarLocalProse(s){
  if(!s||s.length>2000)return 'Use Grammar: followed by up to 2,000 characters.';
  if(/["“”‘`<>@/{}]|(?:^|\W)'|(?:'|’)(?:\W|$)/.test(s))return 'Please send plain prose without quotations, links or code.';
  const changes=new Set();
  const fix=(a,b,why)=>{
   if(a!==b)changes.add(a+' → '+b+' ('+why+')');
   return b;
  };
  const verbs=new Map('goes:go went:go has:have does:do studies:study reads:read writes:write works:work makes:make needs:need likes:like arrives:arrive teaches:teach plays:play wants:want'.split(' ').map(x=>x.split(':')));
  const result=s.replace(/(^|[.!?]\s+)(I|[Hh]e|[Ss]he|[Ii]t|[Tt]hey|[Ww]e|[Yy]ou) (am|is|are|has|have|do|does|don['’]t|doesn['’]t|can|could|will|would|may|might|must|should|did)(?![\w'’-])( not)?( [a-z]+(?![\w'’-]))?/g,
   (_,start,subject,aux,neg='',next='')=>{
    const third=/^(he|she|it)$/i.test(subject);
    let form=aux;
    if(/^(am|is|are)$/.test(aux))form=subject==='I'?'am':third?'is':'are';
    if(/^ha/.test(aux))form=third?'has':'have';
    if(/^do/.test(aux))form=(third?'does':'do')+aux.replace(/^does|^do/,'');
    if(!/^(am|is|are|has|have)$/.test(form)&&verbs.has(next.slice(1))&&!(/^(do|does|did)$/.test(form)&&!neg&&/^ (studies|plays|works|needs|likes|reads|wants)$/.test(next)))
     next=' '+fix(next.slice(1),verbs.get(next.slice(1)),'base verb after '+form);
    return start+subject+' '+fix(aux,form,'agreement with '+subject)+neg+next;
   }).replace(/\b([Aa]n?) (hour|honest|honor|honour|apple|artist|editor|engineer|idea|example|umbrella|university|useful|European|one-time|teacher|writer|student|book|project|report)\b(?!-)/g,(_,a,w)=>{
    const vowel=/^(hour|hon|apple|artist|editor|engineer|idea|example|umbrella)/.test(w);
    return fix(a,a[0]+(vowel?'n':''),'initial sound of '+w)+' '+w;
   });
  if(!changes.size)return 'No issue found by these limited grammar rules.';
  return 'Suggested correction\n'+result+'\n\n'+[...changes].slice(0,8).join('\n')+(changes.size>8?'\nMore changes in the suggestion.':'');
 }
function englishDesk(path){
 let q=path.at(-1).text.trim();
 const transform=/^(?:check |fix )?grammar\b/i.test(q)?grammarLocalProse:rewriteLocalProse;
 const edit=/^(?:(?:check |fix )?grammar|rewrite|rephrase|simplify)(?:\s*:\s*([\s\S]*)| \[(\d{1,3})\])$/i.exec(q);
 if(edit&&!edit[2])return transform(edit[1]);
 const replies=[];
 let pos=path.length-1;
 while(/^(yes|no|unsure)[.!]?$/i.test(q)){
  const turn=path[pos-1];
  if(replies.length>=8||turn?.role!=='assistant'||!turn.text.startsWith('Is this true: “')||path[pos-2]?.role!=='user')return;
  replies.unshift({turn,value:q.toLowerCase().replace(/[.!]$/,'')});
  pos-=2;
  q=path[pos].text.trim();
 }
 const check=/^(check:|can we conclude that)\s*(.+?)[?.]?$/i.exec(q);
 if(replies.length&&!check)return;
 const help='I work on this device. Try “Text: Ada is a poet. Every poet is a writer.” Ask “Would Ada count as a writer?” then “Why?” or “And Lee?” Try “Show notes”, “Correct [1]: Lee is a poet.” or “Undo correction”. Try “Show numbers” to quote sections with digits. Try “What is 25 percent of 80?” or “Solve 2x+3=7”. After a local calculation, try “Now add 10%”. For a saved writing-canvas document, try “Document: Help”. For a list, try “Stats: 2, 9, 4, 6” then “Range?”. For a local dataset report, try “Data: Help”.';
 if(/^(?:hi|hello|hey|help|what can you do|how do you work)[!?. ]*$/i.test(q))return help;
 function natural(s){
  if(s.length>400||!/^([a-z]+\s|isn['’]t )/i.test(s))return s;
  return s.replace(/\s+/g,' ').replace(/[?.!]$/,'').trim()
   .replace(/^(?:based on|according to|from) (?:my|our|these|the) (?:notes|text|passage),? /i,'')
   .replace(/^(?:would|could|can) you (?:please )?(?:consider|call) ([a-z][\w-]{0,31}) (an? .+)$/i,'Is $1 $2')
   .replace(/^(?:(?:can|could|would) you (?:please )?|please )(?:(?:tell me|check|confirm) )?(?=(?:if|whether|is|what|how|which|give|sum|explain|show|does|would|why|who|when|where)\b)/i,'')
   .replace(/^(?:does|would) ([a-z][\w-]{0,31}) (?:count|qualify) as (an? .+)$/i,'Is $1 $2')
   .replace(/^and ([a-z][\w-]{0,31})$/i,'What about $1')
   .replace(/^what makes ([a-z][\w-]{0,31}) (an? .+)$/i,'Why is $1 $2')
   .replace(/^(?:how did you (?:reach that conclusion|work that out)|why do you think so|explain (?:that|your answer))$/i,'Why')
   .replace(/^which comes (earlier|later)(?=[,: ]|$)/i,(_,r)=>'Which comes '+(r.toLowerCase()==='earlier'?'first':'last'))
   .replace(/^(?:give me (?:a )?(?:quick |short |brief )?summary|sum (?:this|it) up|summari[sz]e)(?: of (?:my notes|this|the text)| (?:my notes|this|the text))?$/i,'Summary')
   .replace(/^(?:what are|show me) (?:my|the) (deadlines|action items)$/i,'$1')
   .replace(/^how many words (?:are there|are in (?:my notes|the text|this passage))$/i,'Word count');
 }
 if(!/[:：]/.test(q)&&!/^if /i.test(q))q=natural(q).replace(/^(?:if|whether) ([a-z][\w-]{0,31}) is /i,'Is $1 ');
 const command=/^(summari[sz]e(?: this| the text)?|summary|action items|list (?:the )?action items|deadlines|show numbers|word count|count words)(?:\s*:\s*([\s\S]+)|[?.!]?)$/i.exec(q);
 const text=/^text\s*(\+?)[:：]\s*/i;
 const direct=/^(?:explain|isn['’]t|who|what|when|where|why|which|how|did|does|do|can|will|was|were|is|are|could|would|please|show)\b/i.test(q);
 if(!edit&&!command&&((!direct&&!check)||q.length>400||/^is it true that /i.test(q)))return;
 let source=command?.[2]?.trim();
 if(!source){
  let base=false,parts=[],size=0;
  for(let i=path.length-2;i>=0;i--){
   const turn=path[i];
   if(turn.role!=='user')continue;
   const line=turn.text.trim(),match=text.exec(line);
   if(/^متن\s*\+?[:：]/.test(line))break;
   if(!match)continue;
   const part=line.slice(match[0].length).trim();
   if(!part)return 'Please supply a nonempty Text: passage.';
   size+=part.length+1;
   if(size>24001)return 'Please start a shorter Text: passage (up to 24,000 characters).';
   parts.push(part);
   if(!match[1]){base=true;break}
  }
  if(!base)return edit||command||check?.[1].toLowerCase()==="check:"?'Paste a passage after “Text:” or after the command and a colon.':undefined;
  source=parts.reverse().join('\n');
 }
 if(source.length>24000)return 'Please use at most 24,000 characters.';
 const op=command?.[1].toLowerCase()||'';
 if(op==='show numbers')return boundedTextTask(source,'digits',false);
 if(op.includes('word')||op==='count words'){
  const n=(source.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]).length;
  return n+' word'+(n===1?'':'s')+'.';
 }
 const rows=sections(source);
 if(rows.length>400)return 'Please split the passage into fewer than 401 sentences.';
 const anchors=new Map();
 const quote=i=>'['+(i+1)+'] '+rows[i];
 function show(title,ids){
  if(anchors.size)ids=[...new Set(ids.flatMap(i=>anchors.has(i)?[anchors.get(i),i]:[i]))];
  let out=title;
  for(const [k,i] of ids.entries()){
   const line=quote(i);
   if(k===8||out.length+line.length>3600)return out+'\nMore text omitted. Narrow the passage.';
   out+='\n'+line;
  }
  return out;
 }
 if(edit){
  const i=Number(edit[2])-1;
  return rows[i]?show(transform(rows[i]),[i]):'Use a sentence number from Show notes.';
 }
 if(/^show notes[.!?]?$/i.test(q))return show('Current notes',rows.map((_,i)=>i));
 // Replace facts only.
 const goal=check&&(check[1].toLowerCase()==='check:'||rows.some(r=>/^if /i.test(r)))?check[2].toLowerCase().replace(/\s+/g,' ').trim():'';
 if(goal||/^what if\b/i.test(q)){
  const hint='Use short statements and rules, for example “Text: The draft is ready. If the draft is ready and the editor is free, review starts.” Then ask “What if the editor is free?”';
  const clean=s=>s.toLowerCase().replace(/\s+/g,' ').replace(/[.?]$/,'').trim();
  const atom=s=>s.length<=64&&/^[a-z][a-z0-9-]*(?: [a-z0-9-]+){0,8}$/.test(s)&&
   !/\b(?:and|or|if|unless|then|maybe|might|could|possibly|probably|never|neither|nor|except|without|only|may|would|should)\b/.test(s)&&
   (!/\bnot\b/.test(s)||/^.+ (?:is|are) not .+$/.test(s)&&s.split(/\bnot\b/).length===2);
  const input=clean(q).replace(/^what if(?: |$)/,''),remove=input.startsWith('we remove ');
  const assumed=remove?input.slice(10):input;
  if(goal?!atom(goal):(!/^what if\s/i.test(q)||!atom(assumed)))return hint;
  if(rows.length>64)return 'Use at most 64 statements for a scenario.';
  const facts=new Map(),rules=[];
  for(const [i,row] of rows.entries()){
   const line=clean(row);
   if(/[?!]$/.test(row))return hint;
   const m=/^if (.+?), (?:then )?(.+)$/.exec(line);
   if(!m){
    if(!atom(line))return hint;
    if(!facts.has(line))facts.set(line,[i]);
    continue;
   }
   const needs=m[1].split(' and ');
   if(needs.length>3||!needs.every(atom)||!atom(m[2]))return hint;
   rules.push({needs,out:m[2],i});
  }
  if(!rules.length)return 'Add an explicit “If …, then …” rule to test a scenario.';
  function close(seed){
   const proof=new Map(seed);
   let changed=true;
   while(changed){
    changed=false;
    for(const {needs,out,i} of rules){
     if(proof.has(out)||!needs.every(x=>proof.has(x)))continue;
     proof.set(out,[...new Set([...needs.flatMap(x=>proof.get(x)),i])]);
     changed=true;
    }
   }
   return proof;
  }
  const opposite=x=>x.replace(/\b(is|are)( not)? /,(_,v,n)=>v+(n?' ':' not '));
  if(goal){
   const answers=[],skip=new Set(),outputs=new Set(rules.map(r=>r.out));
   const other=x=>opposite(x)===x?null:opposite(x);
   const cite=ids=>[...new Set(ids.filter(i=>typeof i==='number'))];
   const trail=()=>answers.length?'\nFor this check: '+answers.join(', ')+'.':'';
   for(let step=0;step<=8;step++){
    const known=close(facts);
    for(const [k,why] of known)if(known.has(other(k)))
     return show('Conflicting evidence for “'+k+'”.'+trail(),cite([...why,...known.get(other(k))]));
    const proved=known.has(goal),proof=known.get(goal)||known.get(other(goal));
    if(proof)return show((proved?'Supported: ':'The opposite is supported: ')+(proved?goal:other(goal))+'.'+trail(),cite(proof));
    const possible=new Map(facts);
    for(const {needs} of rules)for(const k of needs)
     if(!outputs.has(k)&&!known.has(k)&&!known.has(other(k))&&!skip.has(k))possible.set(k,[k]);
    const options=close(possible),route=options.get(goal)||options.get(other(goal));
    const need=route?.find(x=>typeof x==='string');
    if(!need||step===8)return 'Undetermined. The available facts and rules do not settle “'+goal+'”.'+trail();
    const prompt='Is this true: “'+need+'”?\nReply Yes, No or Unsure. Answers apply only to this check.';
    const question=show(prompt+trail(),cite(route));
    if(step===replies.length)return question;
    const {turn,value}=replies[step];
    if(turn.origin!=='guide'||turn.text!==question)return 'Start a new check with “Check: …”.';
    if(value==='yes')facts.set(need,[]);
    if(value==='no'&&other(need))facts.set(other(need),[]);
    if(value!=='yes'){skip.add(need);if(other(need))skip.add(other(need))}
    answers.push('“'+need+'” = '+value);
   }
  }
  const baseline=close(facts),seed=new Map(facts);
  if(remove&&!seed.has(assumed))return 'You can remove only an explicit fact from the current text.';
  const displaced=remove?assumed:opposite(assumed);
  const replaced=displaced!==assumed&&seed.has(displaced);
  if(remove||replaced)seed.delete(displaced);
  if(!remove)seed.set(assumed,[]);
  const trial=close(seed);
  for(const [label,map] of [['Original notes',baseline],['Scenario',trial]]){
   for(const [k,path] of map){
    const other=opposite(k);
    if(k!==other&&map.has(other))return show(label+' conflict: “'+k+'” and “'+other+'”.',[...new Set([...path,...map.get(other)])]);
   }
  }
  const title=remove?'Remove “'+assumed+'”':(replaced?'Replace “'+displaced+'” with ':'Assume ')+'“'+assumed+'”';
  const ids=new Set(),changes=[];
  const outputs=new Set(rules.map(r=>r.out));
  for(const out of new Set([...trial.keys(),...baseline.keys()])){
   if(!outputs.has(out))continue;
   const before=baseline.has(out),after=trial.has(out);
   if(before===after){
    if(remove&&out===assumed&&after){
     trial.get(out).forEach(i=>ids.add(i));
     changes.push(out+' — still supported by a rule');
    }
    continue;
   }
   if(!remove&&out===assumed)continue;
   const proof=(after?trial:baseline).get(out);
   proof.forEach(i=>ids.add(i));
   changes.push(out+' — '+(after?'now supported':'no longer supported')+' '+proof.map(i=>'['+(i+1)+']').join(' '));
  }
  if(changes.length>8||ids.size>8)return 'Please narrow the scenario to eight changes and eight supporting statements.';
  return show(title+'. Original notes unchanged.\n'+(changes.join('\n')||'No change in supported rule conclusions.')+
   (changes.some(s=>s.includes('no longer supported'))?'\nLoss of support does not prove the opposite.':''),[...ids]);
 }
 if(op.startsWith('summ')){
  const picks=localHighlights(source).filter(s=>rows.includes(s));
  return show('Extractive summary',picks.length?picks.map(s=>rows.indexOf(s)).filter(i=>i>=0):rows.map((_,i)=>i).slice(0,2));
 }
 if(command){
  const cue=op==='deadlines'?/\b(?:due|deadline|no later than|by (?:next |the |end of |[0-9]+|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))\b/i:
   /\b(?:must|shall|needs? to|has to|have to|will|please|to[- ]do|action item|assigned to|due|deadline)\b|^\s*(?:[-*] )?(?:send|review|prepare|submit|call|schedule|finish|confirm)\b/i;
  const ids=rows.flatMap((s,i)=>cue.test(s)?[i]:[]);
  return ids.length?show('Possible matches from your text',ids):'No explicit matches found in this text.';
 }
 function phrasing(raw){
  if(raw.length>400)return raw;
  return raw.replace(/\s+/g,' ').replace(/[?.!]$/,'').trim()
   .replace(/^(?:can (?:we|i) conclude that|does it follow that|is it correct that|do (?:we|you) know (?:if|whether)|whether|if) ([a-z][\w-]{0,31}) is /i,'Is $1 ')
   .replace(/^isn['’]t ([a-z][\w-]{0,31}) (an? .+)$/i,'Is $1 $2')
   .replace(/^why is /i,'Is ')
   .replace(/^how about /i,'What about ')
   .replace(/^does ([a-z][\w-]{0,31}) (?:come|happen|occur) (before|after) /i,'Is $1 $2 ')
   .replace(/^does ([a-z][\w-]{0,31}) precede /i,'Is $1 before ')
   .replace(/^does ([a-z][\w-]{0,31}) follow /i,'Is $1 after ')
   .replace(/^does ([a-z][\w-]{0,31}) weigh (more|less) than /i,(_,x,r)=>'Is '+x+(r.toLowerCase()==='more'?' heavier':' lighter')+' than ');
 }
 const prior=[];
 for(let i=path.length-2;i>=0&&prior.length<16;i--){
  if(path[i].role!=='user')continue;
  const s=path[i].text.trim();
  if(/^(?:text|متن)\s*\+?[:：]/i.test(s))break;
  prior.push(phrasing(natural(s)));
 }
 const explain=/^(?:why|how do you know|show (?:me )?the evidence)[?.!]?$/i;
 const why=explain.test(q);
 if(why||/^what about /i.test(phrasing(q)))while(prior.length&&explain.test(prior[0]))prior.shift();
 const reasonRequested=/^why is /i.test(q);
 const question=(why?prior.shift():phrasing(q))?.replace(/^are they (an? )/i,'Is they $1');
 if(!question)return 'Ask a comparison or category question about this text first.';
 // Path ≠ direct cause.
 const cq=question.toLowerCase();
 const reason=/^why (was|were) (.+) ([a-z]+ed)$/.exec(cq);
 const upstream=reason?[cq,reason[2]+' '+reason[1]+' '+reason[3]]:/^what (?:caused|led to|triggered) (.+)$/.exec(cq)||/^why did (.+) (?:happen|occur)$/.exec(cq);
 const downstream=/^what did (.+) (?:cause|trigger|lead to)$/.exec(cq);
 const link=/^did (.+?) (?:cause|trigger|lead to) (.+)$/.exec(cq);
 const passive=/^(?:was|were) (.+?) caused by (.+)$/.exec(cq);
 if(upstream||downstream||link||passive){
  function event(s){
   const key=s.replace(/^(?:a|an|the) /,'');
   if(!/^[a-z0-9][a-z0-9-]*(?: [a-z0-9][a-z0-9-]*){0,5}$/.test(key)||key.length>72||
      /\b(?:not|no|never|possibly|potentially|apparently|alleged|suspected|presumably|sometimes|probably|likely|perhaps|may|might|could|would|should|can|if|unless|and|or|but|because|caused|causes|triggered|led|before|after|allegedly|reportedly|only|either|neither|nor)\b/.test(key))return '';
   return key;
  }
  const back=!!upstream;
  const start=event(upstream?.[1]||downstream?.[1]||link?.[1]||passive[2]);
  const end=link||passive?event(link?.[2]||passive[1]):null;
  if(!start||end==='')return 'Use short event names and ask about one link at a time.';
  const graph=new Map();
  for(const [i,row] of rows.entries()){
   const line=row.toLowerCase().replace(/\s+/g,' ').replace(/\.$/,'');
   const rev=/^(.+?) ((?:was|were) (?:not )?caused by|resulted from|(?:was|were) due to|because of|because) (.+)$/.exec(line);
   const m=rev||/^(.+?) (caused|led to|triggered|did not cause|didn['’]t cause) (.+)$/.exec(line);
   if(!m)continue;
   const a=event(m[rev?3:1]),b=event(m[rev?1:3]);
   if(!a||!b)continue;
   const [u,v]=back?[b,a]:[a,b];
   if(!graph.has(u))graph.set(u,new Map());
   const edges=graph.get(u);
   if(!edges.has(v))edges.set(v,{});
   edges.get(v)[/not|didn/.test(m[2])?'denied':'stated']??=i;
  }
  const pending=[[start,[start],[]]],lines=[],ids=[];
  const seen=new Set([start]);
  let deniedLink,disputed;
  const direct=[];
  for(const [x,names,path] of pending){
   for(const [y,{stated,denied}] of graph.get(x)||[]){
    if(denied!==undefined){
     if(stated!==undefined){
      if(!end||x===start&&y===end)return show('Contradictory claims about the same link.',[stated,denied]);
      disputed??=[stated,denied];
     }else if(x===start&&y===end)deniedLink=denied;
     continue;
    }
    const proof=[...path,stated],chain=back?[y,...names]:[...names,y];
    if(names.includes(y)){
     if(!end)return show('The notes describe a loop. No unique starting point follows.',proof);
     continue;
    }
    if(end===y){
     if(proof.length>8)return 'Please narrow the chain to eight links.';
     if(deniedLink!==undefined)return show('Your notes deny the link but also describe an indirect path. Check both claims.\n'+chain.join(' → '),[deniedLink,...proof]);
     return show((path.length?'Your notes connect these events indirectly. They do not establish a direct cause.':'Your notes state a direct link.')+'\n'+chain.join(' → '),proof);
    }
    if(!end){
     if(x===start)direct.push(y);
     if(ids.length===8)return show('First eight links in your notes\n'+lines.join('\n'),ids);
     lines.push('['+(stated+1)+'] '+(back?y+' → '+x:x+' → '+y));
     ids.push(stated);
    }
    if(!seen.has(y)){seen.add(y);pending.push([y,chain,proof])}
   }
  }
  if(deniedLink!==undefined)return show('Your notes explicitly deny this link.',[deniedLink]);
  if(disputed)return show('No clear path. The notes disagree on a reachable link.',disputed);
  if(!ids.length)return 'I found no explicit causal path in your notes. Event order alone is insufficient.';
  if(reason)return show('Your notes say '+reason[2]+' '+reason[1]+' '+reason[3]+' because of '+direct.join(' and ')+'.\n'+lines.join('\n'),ids);
  const label=back?'The stated cause'+(direct.length>1?'s of ':' of '):'The stated effect'+(direct.length>1?'s of ':' of ');
  return show(label+start+(direct.length>1?' are ':' is ')+direct.join(' and ')+'.\nLinks from your notes\n'+lines.join('\n'),ids);
 }
 // Local one-way rule.
 const term=s=>/^[a-z][\w-]{0,31}(?: [a-z][\w-]{0,31}){0,2}$/.test(s)&&
  !/\b(?:a|an|the|not|never|or|and|maybe|no|if|unless|but|is|only|sometimes|every|either|neither|nor|except|who|with|without)\b/.test(s);
 const definitions=new Map();
 const lookup=/^what does (?:an? )?(.+) mean$/i.exec(question)||/^what is an? (.+)$/i.exec(question);
 const reportFor=s=>/^who (?:qualifies|counts) as (an?) (.+)$/i.exec(s)||/^explain (?:whether|why) ([a-z][\w-]{0,31}) (?:qualifies as|is) (an?) (.+)$/i.exec(s);
 const about=/^what about ([a-z][\w-]{0,31})$/i,follow=about.exec(question);
 const report=reportFor(follow?prior.find(s=>!about.test(s)&&!explain.test(s))||'':question);
 let person=follow?.[1]||(report?.length===4&&report[1]);
 if(/^who is /i.test(question)||report||lookup||/^(?:is |what about )/i.test(question)){
  for(const [i,row] of rows.entries()){
   const m=/^(?:an? )?(.+?) (?:means|is defined as) an? (.+)$/.exec(row.toLowerCase().replace(/\s+/g,' ').replace(/\.$/,''));
   if(!m||!term(m[1]))continue;
   const parts=[...new Set(m[2].split(/ and an? /))].sort();
   if(parts.length>3||!parts.every(term))continue;
   const prior=definitions.get(m[1]);
   if(prior&&prior.parts.join('|')!==parts.join('|'))
    return show('Different definitions of “'+m[1]+'”. Start a new Text block with one meaning.',[prior.i,i]);
   if(!prior)definitions.set(m[1],{parts,i,roles:row.replace(/\s+/g,' ').replace(/^.*? (?:means|is defined as) /i,'').replace(/\.$/,'').split(/ and /i)});
  }
 }
 if(lookup){
  const found=definitions.get(lookup[1].toLowerCase());
  if(found)return show('Your definition',[found.i]);
  if(/^what does /i.test(question))return 'No definition found in these notes. Try “Text+: A mentor means a teacher and a volunteer.”';
 }
 const membership=/^is ([a-z][\w-]{0,31}) (an?) (.+?)[?.]?$/i;
 let query=membership.exec(question);
 if(follow){
  const previous=prior.find(s=>!about.test(s)&&!explain.test(s))||'';
  query=membership.exec(previous.replace(/^who is (an? )/i,'Is '+follow[1]+' $1'));
  if(query)query[1]=follow[1];
 }
 const profile=/^what (?:do (?:we|you) know|can you tell me) about ([a-z][\w-]{0,31})$/i.exec(question);
 const who=/^who is (an?) (.+)$/i.exec(question);
 const facts=[],subjects=new Set(),unresolved=[];
 const pronoun=/^(?:he|she|they|it)$/i;
 let focus,blocked=false;
 const bind=word=>focus&&!blocked&&subjects.size===1&&(!focus.word||word.toLowerCase()===focus.word);
 const clarify='Which name does the pronoun refer to? Please repeat the question with a name.';

 if(profile||who||report||query)for(const [i,row] of rows.entries()){
  const previous=focus;
  if(row.length>400){blocked=true;continue}
  let line=cleanFact(row).replace(/\.$/,'');
  const ref=/^(he|she|it|they) /i.exec(line)?.[1].toLowerCase();
  if(ref){
   if(!bind(ref)){if(/ (?:is|are|aren['’]t|as) (?:also |not |both )?an? /i.test(line))unresolved.push(i);blocked=true;continue}
   line=line.slice(ref.length+1);
   if(ref==='they'){
    if(!/^(?:are|aren['’]t|work as|serve as|volunteer as) /i.test(line)){blocked=true;continue}
    line=line.replace(/^are /i,'is ').replace(/^aren['’]t /i,'is not ').replace(/^(work|serve|volunteer) as /i,'$1s as ');
   }
   line=previous.name+' '+line;
  }
  focus=null;
  const match=/^([a-z][\w-]{0,31})(?:, (an? [^,]+),)? (?:also )?(is|works as|serves as|volunteers as) (.+)$/i.exec(line);
  if(!match||/^(?:they|i|you|we|who|he|she|it|this|that|there|someone|everyone|nobody|what|each|every|no|one|either|neither)$/i.test(match[1])){
   if(!/ (?:is synonymous with|~) /.test(line)&&!/^(?:every|each|no) .+ is an? /i.test(line)&&!/^an? .+ (?:means|is defined as) an? /i.test(line))blocked=true;
   continue;
  }
  const [,name,extra,verb,tail]=match;
  const parts=tail.replace(/^(?:also|both) /i,'').replace(/, (?:and )?(?=an? )/gi,' and ').replace(/, but /gi,' but ').split(/ (?:and|but) /i);
  if(parts.length>3||parts.length>1&&/^not /i.test(parts[0])&&!(parts.length===2&&/ but /i.test(tail)))continue;
  if(extra)parts.unshift(extra);
  const items=parts.map((p,j)=>{
   const m=/^(not )?an? (.+)$/i.exec(j?p.replace(/^(?:is |works as |serves as |volunteers as )(?:also )?/i,''):p);
   if(!m||m[1]&&verb.toLowerCase()!=='is')return;
   const role=m[2].toLowerCase();
   if(term(role)&&!/\b(?:as|from|at|in|to|on|for|by|until|when|today|now|formerly|possibly|probably|allegedly|perhaps|once|may|might|was|could|seems|would|should|must|still|also|both)\b/.test(role))
    return {name,key:name.toLowerCase(),role:(m[1]?'!':'')+role,label:m[0].toLowerCase(),i};
  });
  if(items.every(Boolean)){
   facts.push(...items);
   subjects.add(name.toLowerCase());
   focus={name,word:ref,index:ref?previous.index:i};
   if(ref)anchors.set(i,previous.index);
  }else blocked=true;
 }
 if(profile)profile[1]=({__proto__:null,her:'she',him:'he',them:'they'})[profile[1].toLowerCase()]||profile[1];
 const target=query||profile;
 if(target&&pronoun.test(target[1])){
  if(!bind(target[1]))return clarify;
  target[1]=focus.name;
 }
 if(unresolved.length){
  const i=unresolved[0];
  return show('Which name does “'+rows[i].split(/\s/)[0]+'” refer to? Rewrite this sentence with a name using “Correct ['+(i+1)+']: …”.',[i]);
 }
 if(profile){
  const found=facts.filter(f=>f.key===profile[1].toLowerCase());
  if(!found.length)return 'No explicit roles found for '+profile[1]+'.';
  const unique=[...new Map(found.map(f=>[f.role,f])).values()];
  const lines=unique.map(f=>f.name+' is '+f.label+'.');
  if(lines.length>8)return 'Ask about a specific role to narrow the answer.';
  const conflict=found.some(f=>found.some(g=>g.role==='!'+f.role));
  return show((conflict?'The notes conflict. ':'')+lines.join(' '),[...new Set(unique.map(f=>f.i))]);
 }
 if(report&&pronoun.test(person)){
  if(!bind(person))return clarify;
  person=focus.name;
 }
 if(report||who){
  const [article,category]=(report||who).slice(-2),role=category.toLowerCase(),def=definitions.get(role);
  if(who&&!term(role))return 'Ask about one role at a time.';
  if(!who&&!def)return 'Define the role first. Try “Text+: A mentor means a teacher and a volunteer.”';
  const names=new Map();
  if(person)names.set(person.toLowerCase(),person);
  else for(const f of facts)if(!names.has(f.key))names.set(f.key,f.name);
  if(!names.size)return 'Add facts about named people, for example “Text+: Ada is a teacher.”';
  if(names.size>5)return 'For more than five names, ask about one person. Try “Explain whether Ada qualifies as a mentor.”';
  const refs=new Set(who?[]:[def.i]),lines=[];
  for(const name of names.values()){
   const result=assess(['',name,article,category],true);
   if(typeof result==='string')return result;
   for(const i of result.ids)refs.add(i);
   if(result.line)lines.push(result.line);
  }
  if(refs.size>8)return 'Too much evidence for one reply. Ask about one person or shorten the chain of rules.';
  if(who)return lines.length?show(lines.join(' '),[...refs]):'I found no confirmed match for “'+category+'” in these notes.';
  return show('Under your definition, '+article.toLowerCase()+' '+category+' must be '+def.roles.join(' and ')+'. '+lines.join(' '),[...refs]);
 }
 function cleanFact(row){return row.replace(/\s+/g,' ').replace(/ isn['’]t /i,' is not ')}
 if(query&&term(query[3].toLowerCase()))return assess(query,false);
 function assess(query,report){
  const [,name,article,category]=query,goal=category.toLowerCase();
  const known=new Map(),edges=[];
  const flip=k=>k.startsWith('!')?k.slice(1):'!'+k;
  function imply(a,b,i){
   edges.push([a,b,i],[flip(b),flip(a),i]);
  }
  for(const f of facts)if(f.key===name.toLowerCase()&&!known.has(f.role))known.set(f.role,[f.i]);
  for(const [i,row] of rows.entries()){
   const line=cleanFact(row).toLowerCase().replace(/^each /,'every ');
   const alias=/^(?:an? )?(.+?) (?:is synonymous with|~) (?:an? )?(.+?)\.?$/.exec(line);
   if(alias&&term(alias[1])&&term(alias[2])){
    imply(alias[1],alias[2],i);imply(alias[2],alias[1],i);
   }
   const rule=/^(every|no) (.+?) is an? (.+?)\.?$/.exec(line);
   if(rule&&term(rule[2])&&term(rule[3]))imply(rule[2],(rule[1]==='no'?'!':'')+rule[3],i);
  }
   if(definitions.size>32)return 'Please use at most 32 definitions per Text block.';
   const joins=[];
   for(const [key,{parts,i}] of definitions){
    for(const part of parts)imply(key,part,i);
    joins.push([parts,key,i]);
    for(const part of parts)joins.push([[flip(key),...parts.filter(p=>p!==part)],flip(part),i]);
   }
   function close(map){
    let changed=true;
    while(changed){
     changed=false;
     for(const [k,proof] of map)for(const [a,b,i] of edges)
      if(a===k&&!map.has(b))map.set(b,[...new Set([...proof,i])]);
     for(const [needs,out,i] of joins)if(!map.has(out)&&needs.every(x=>map.has(x))){
      map.set(out,[...new Set([...needs.flatMap(x=>map.get(x)),i])]);
      changed=true;
     }
    }
    return map;
   }
   close(known);
   for(const [k,proof] of known)if(known.has(flip(k))){
    if(report)return {line:'The notes conflict about '+name+' on “'+k.replace(/^!/,'')+'”, so I cannot decide.',ids:[...proof,...known.get(flip(k))]};
    return show('Conflicting categories for '+name+'. Check these statements.',[...new Set([...proof,...known.get(flip(k))])]);
   }
   const yes=known.get(goal),proof=yes||known.get('!'+goal);
   if(who)return yes?{line:name+' is '+article.toLowerCase()+' '+category+'.',ids:yes}:{ids:[]};
   if(report){
    const {parts,roles}=definitions.get(goal);
    const title=p=>roles.find(r=>r.toLowerCase().replace(/^an? /,'')===p)||p;
    const present=parts.filter(p=>known.has(p)),absent=parts.find(p=>known.has('!'+p));
    const missing=parts.filter(p=>!known.has(p));
    if(yes){
     const intro=proof.includes(definitions.get(goal).i)?'As '+(roles.length===2?'both ':'')+roles.join(' and ')+', ':'';
     return {line:intro+name+' qualifies as '+article.toLowerCase()+' '+category+'.',ids:proof};
    }
    if(absent)return {line:name+' is not '+title(absent)+', so the requirement is not met.',ids:known.get('!'+absent)};
    const excluded=proof||close(new Map([[goal,[]]])).get('!'+goal);
    if(excluded)return {line:'The notes exclude '+name+' from the role of '+category+'.',ids:excluded};
    return {line:(present.length?'The notes identify '+name+' as '+present.map(title).join(' and ')+'. ':'')+'I still need to know whether '+name+' is '+missing.map(title).join(' and ')+'.',ids:present.flatMap(p=>known.get(p))};
   }
   if(!proof){
    // Self-exclusion ⇒ empty.
    const impossible=close(new Map([[goal,[]]])).get('!'+goal);
    if(impossible)return show('No. These rules exclude every member of “'+category+'”.',[...new Set(impossible)]);
    const def=definitions.get(goal);
    if(def){
     const missing=def.parts.filter(x=>!known.has(x));
     return show('Undetermined for '+name+'. Missing evidence for '+missing.join(', ')+'.',[def.i]);
    }
    return 'The text does not establish whether '+name+' belongs to the category “'+category+'”.';
   }
   if(proof.length>8)return 'Please shorten the chain to eight steps.';
   if((why||reasonRequested&&yes)&&proof.some(i=>joins.some(j=>j[2]===i))){
    const def=definitions.get(goal);
    if(yes&&def&&proof.includes(def.i))
     return show(name+' meets every requirement for “'+category+'” in your definition: '+def.parts.join(' and ')+'.',proof);
    return show('Your facts and definitions support this conclusion about '+name+': '+(yes?'':'not ')+category+'.',proof);
   }
   if(why||reasonRequested&&yes){
    let label=yes?goal:'!'+goal;
    const steps=[];
    for(const i of [...proof].reverse()){
     steps.unshift('['+(i+1)+'] '+label.replace(/^!/,'not '));
     if(i!==proof[0])label=edges.find(([,b,j])=>b===label&&j===i)[0];
    }
    return show(name+' — '+steps.join(' → '),proof);
   }
   return show((/^isn['’]t /i.test(q)?'':yes?'Yes. ':'No. ')+name+(yes?' is ':' is not ')+article.toLowerCase()+' '+category+' according to your text.',proof);
 }
 const pair=/^(?:who|which) (?:is|comes) (older|younger|taller|shorter|heavier|lighter|first|last)(?:,|:)? ([a-z][\w-]{0,31}) (?:or|and) ([a-z][\w-]{0,31})$/i.exec(question);
 const relation=pair?.[1].toLowerCase();
 const dimension=relation==='first'?'before':relation==='last'?'after':relation+' than';
 const order=pair?['',pair[2].toLowerCase(),dimension,pair[3].toLowerCase()]:
 /^is ([a-z][\w-]{0,31}) (before|after|older than|younger than|taller than|shorter than|heavier than|lighter than) ([a-z][\w-]{0,31})$/i.exec(question.toLowerCase());
 if(why&&!query&&!order)return 'I can explain a previous comparison or category question from this text.';
 if(order){
  const [,a,rel,b]=order,types=['before','after','older than','younger than','taller than','shorter than','heavier than','lighter than'];
  const inverse=types[types.indexOf(rel)^1],edges=[];
  for(const [i,row] of rows.entries()){
   const m=/^([a-z][\w-]{0,31}) is ([a-z ]+) ([a-z][\w-]{0,31})\.?$/.exec(row.toLowerCase().replace(/\s+/g,' ')
    .replace(/ (?:comes|happens|occurs) (before|after) /,' is $1 ')
    .replace(/ precedes /,' is before ').replace(/ follows /,' is after ')
    .replace(/ weighs more than /,' is heavier than ').replace(/ weighs less than /,' is lighter than '));
   if(m&&m[2]===rel)edges.push([m[1],m[3],i]);
   if(m&&m[2]===inverse)edges.push([m[3],m[1],i]);
  }
  function reach(start){
   const seen=new Map([[start,[]]]);
   for(const [x,proof] of seen)for(const [u,v,i] of edges)
    if(u===x&&!seen.has(v))seen.set(v,[...proof,i]);
   return seen;
  }
  const left=reach(a),right=reach(b),yes=left.get(b),no=right.get(a);
  if(a===b)return 'Compare two different names.';
  // Reject nested cycles.
  const active=new Set(),done=new Set();
  function cycle(x){
   if(active.has(x))return [];
   if(done.has(x))return;
   active.add(x);
   for(const [u,v,i] of edges)if(u===x){
    const chain=cycle(v);
    if(chain)return [i,...chain];
   }
   active.delete(x);
   done.add(x);
  }
  const conflict=cycle(a)||cycle(b);
  if(conflict)return show('Conflicting order in your text',conflict);
  if(!yes&&!no)return 'The text does not establish this order.';
  if((yes||no).length>8)return 'Please shorten the chain to eight steps.';
  if(why){
   const proof=yes||no;
   const chain=[yes?a:b,...proof.map(i=>edges.find(e=>e[2]===i)[1])];
   const names=proof.flatMap(i=>rows[i].split(/[^a-z0-9_-]+/i));
   const display=x=>names.find(w=>w.toLowerCase()===x)||x;
   return show('Following “'+rel+'” in your notes gives '+chain.map(display).join(' → ')+'.',proof);
  }
  if(pair){
   const [winner,other]=yes?[pair[2],pair[3]]:[pair[3],pair[2]];
   const verb=['first','last'].includes(relation)?' comes '+dimension:' is '+dimension;
   return show(winner+verb+' '+other+' according to your text.',yes||no);
  }
  return show(yes?'Yes, according to your text.':'No, the text supports the reverse order.',yes||no);
 }
 const skip=new Set('a an the this that what which when where why how who many much is are was were do did does can will to from about for in at on of by my our it and'.split(' '));
 // Hints only.
 const synonyms=new Map();
 for(const group of ['purchase buy bought purchased','begin start began started','finish end finished ended','location place','cost price','assist help','postpone delay postponed delayed','arrive reach arrived reached','error mistake','require need','use utilize']){
  const list=group.split(' ');
  for(const word of list)synonyms.set(word,list[0]);
 }
 const terms=s=>new Set((s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>!skip.has(w)).map(w=>synonyms.get(w)||(w.length>4?w.replace(/(?:ies|s)$/g,m=>m==='ies'?'y':''):w)));
 const keys=[...terms(question)];
 if(!keys.length||keys.length>24)return 'Ask about a specific name or topic in the passage.';
 const hits=rows.map((s,i)=>{
  const set=terms(s);
  return {i,n:keys.filter(k=>set.has(k)).length};
 }).sort((a,b)=>b.n-a.n||a.i-b.i);
 if(!hits.length||hits[0].n<Math.ceil(keys.length*0.75))return 'I could not find enough matching words in your text. Try the wording used in the passage.';
 const ids=hits.filter(h=>h.n===hits[0].n).map(h=>h.i);
 return show('Matching passages from your text',ids);
}
function reviseNotes(path){
 const edit=/^(?:correct\b.*:|undo correction[.!]?$)/i;
 const last=path.length-1,request=path[last].text.trim();
 let start=last,needed=false;
 for(;start>=0;start--){
  if(path[start].role!=='user')continue;
  const s=path[start].text.trim();
  if(/^(?:text|متن)\s*[:：]/i.test(s))break;
  if(edit.test(s))needed=true;
 }
 if(!needed)return path;
 const current=edit.test(request);
 if(start<0||!/^text\s*[:：]/i.test(path[start].text.trim()))return current?'Start with Text: …':path;
 const rows=[],stack=[];
 let cut=start,bytes=0,snapshot;
 for(let i=start;i<last+Number(current);i++){
  if(path[i].role!=='user')continue;
  const line=path[i].text.trim(),label=/^text\s*\+?[:：]\s*/i.exec(line);
  if(label){
   const part=line.slice(label[0].length);
   if(!part||part.length>24000)return 'Start a new, shorter Text: passage.';
   bytes+=part.length+1;
   rows.push(...sections(part));
   if(bytes>24001||rows.length>400)return 'Start a new Text: passage with at most 400 sentences and 24,000 characters.';
   continue;
  }
  if(!edit.test(line))continue;
  const m=/^correct \[([1-9]\d{0,2})\]:[ \t]*(.{1,300})$/i.exec(line);
  const undo=/^undo correction[.!]?$/i.test(line);
  const [k,value]=undo?(stack.at(-1)||[]):[Number(m?.[1])-1,m?.[2].trim()];
  if(!rows[k]||!value||/[.!?]\s|[\r\n]/.test(value)||bytes+value.length-rows[k].length>24001){
   if(i===last)return undo?'Nothing to undo in these notes.':'Use an existing number and one sentence, e.g. Correct [2]: Ada is a teacher. (300 characters maximum).';
   continue;
  }
  const clip=s=>s.length>350?s.slice(0,349)+'…':s;
  const reply='Updated ['+(k+1)+'] from “'+clip(rows[k])+'” to “'+clip(value)+'”\nAsk again to check the result.';
  if(i===last)return reply;
  const ack=path[i+1];
  if(ack?.role!=='assistant'||ack.origin!=='guide'||ack.text!==reply)continue;
  if(undo)stack.pop();else stack.push([k,rows[k]]);
  bytes+=value.length-rows[k].length;
  rows[k]=value;
  cut=i; snapshot=rows.join("\n");
 }
 return cut===start?path:[{role:"user",text:"Text: "+snapshot},...path.slice(cut+1)];
}
function followOperation(input){
 const q=exactStory(input)?.replace(/٫/g,'.').replace(/[.!?؟]$/,'');if(!q)return null;
 const en=/^(?:now|then) (add|subtract|multiply by|divide by) (\d{1,9}(?:\.\d{1,4})?)( ?(?:%|percent))?$/i.exec(q);
 const fa=/^(?:حالا|سپس) (\d{1,9}(?:\.\d{1,4})?)( درصد| ?[%٪])? (اضافه کن|کم کن)$/.exec(q);
 const product=/^(?:حالا|سپس) (?:در (\d{1,9}(?:\.\d{1,4})?) ضرب کن|بر (\d{1,9}(?:\.\d{1,4})?) تقسیم کن)$/.exec(q);
 if(!en&&!fa&&!product)return null;
 const op=en?({'add':'+','subtract':'-','multiply by':'*','divide by':'/'})[en[1].toLowerCase()]:
 fa?(fa[3]==='اضافه کن'?'+':'-'):product[1]?'*':'/';
 const pct=Boolean(en?.[3]||fa?.[2]);if(pct&&!['+','-'].includes(op))return null;
 const [a,b='']=(en?.[2]||fa?.[1]||product[1]||product[2]).split('.');
 return {op,pct,c:BigInt(a+b),d:10n**BigInt(b.length)};
}
function continueExact(path,fa,strict=false){
 const last=path.length-1,command=followOperation(path[last]?.text);if(!command)return;
 const reopen=strict?null:fa?'برای ادامه، ابتدا یک محاسبهٔ دقیق جدید انجام بده. فقط نتیجهٔ معتبرِ پیام قبلی قابل استفاده است.':'Start a new exact calculation first. I can only continue the immediately preceding verified calculation.';
 const human=n=>n?.role==='user'&&n.origin==='human'&&!n.attached_files?.length;
 const guide=n=>n?.role==='assistant'&&n.origin==='guide'&&!n.model_receipt;
 const safe=n=>!window.NexusStudioUI.isSafetyPrompt(n.text);
 const steps=[];let i=last,op=command;
 while(op){
  if(steps.length>=6||!human(path[i])||!safe(path[i]))return reopen;
  steps.unshift([op,i===last?null:path[i+1]]);i-=2;op=followOperation(path[i]?.text);
 }
 const base=path[i],reply=path[i+1];if(!human(base)||!guide(reply)||!safe(base))return reopen;
 const original=base.text,localized=localizedMath(original);
 const normalized=localized?.expression||naturalMath(original)?.value||original;
 const scalar=exactCalc(normalized),chain=scalar?null:localChain(normalized);
 let value;
 if(scalar?.kind==='exact'){const [a,b='1']=scalar.value.split('/');value=[BigInt(a),BigInt(b)];}
 else if(chain&&!chain.undefinedAt)value=chain.trace.at(-1);
 else return reopen;
 if(localized?localized.answer!==reply.text:!['en','fa'].some(l=>solveLocal(original,l)===reply.text))return reopen;
 const format=([a,b])=>String(a)+(b===1n?'':'/'+b);
 for(const [operation,ack] of steps){
  if(!value)return reopen;
  const [a,b]=value,{op,c,d,pct}=operation,sign=op==='-'?-1n:1n;
  if(pct&&(a<0n||op==='-'&&c>100n*d))return reopen;
  const next=op==='/'&&!c?null:reduceFraction(...(pct?[a*(100n*d+sign*c),b*100n*d]:op==='*'?[a*c,b*d]:op==='/'?[a*d,b*c]:[a*d+sign*b*c,b*d]));
  if(next&&next.some(n=>n>=(1n<<512n)||n<=-(1n<<512n)))return reopen;
  const render=f=>{
   const trace=format(value)+' → '+(next?format(next):f?'تعریف‌نشده':'undefined');
   return f?'ادامهٔ دقیق روی دستگاه: '+localPercentDigits(trace)+(next?'. مقدار نهایی: '+localPercentDigits(format(next))+'.':'. تقسیم بر صفر.'):
    'Exact local continuation: '+trace+(next?'. Final value: '+format(next)+'.':'. Division by zero.');
  };
  if(ack===null)return render(fa);
  if(!guide(ack)||![render(false),render(true)].includes(ack.text))return reopen;
  value=next;
 }
}
function closestPassages(body,query,fa){
 const say=(en,pe)=>fa?pe:en;
 const words=s=>new Set(s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+/gu));
 const keys=words(query);
 for(const w of words('the a an is was are did do does what when who where how why of in to for on and at which از به را در و چه کی کجا چرا چگونه است بود شد می برای با که زمانی تاریخی کسی چند چقدر کدام چیست کجاست'))keys.delete(w);
 let best=0,count=0,rows=[];
 if(keys.size&&keys.size<=32){
  let i=0;
  for(const line of sections(body)){
   i++;const set=words(line);let score=0;
   for(const key of keys)if(set.has(key))score++;
   if(!score||score<best)continue;
   if(score>best){best=score;count=0;rows=[]}
   count++;if(rows.length<3)rows.push('['+i+'] '+line.trim());
  }
 }
 if(!best||best*2<=keys.size)return say('No clear match. Try keywords from the text.','بخش مرتبطی پیدا نشد. واژه‌های متن را امتحان کن.');
 const clip=(s,n)=>s.slice(0,n)+(s.length>n?'…':'');
 if(count===1)return say('Closest passage ','نزدیک‌ترین بخش ')+clip(rows[0],900);
 return say('Equally relevant passages: ','بخش‌های هم‌امتیاز: ')+count+
  (count>3?say(' (showing the first 3)',' (نمایش ۳ بخش نخست)'):'')+
  say('. Refine your question.\n','؛ پرسش را مشخص‌تر کن.\n')+rows.map(x=>clip(x,450)).join('\n');
}
function faNotePart(input,follow){
 const q=exactStory(input);if(!q||q.length>100)return null;
 const m=follow?/^(?:و|حالا) (.{1,64})[؟?]$/.exec(q):/^(?:پرسش\s*[:：]\s*)?(.{1,64}) (کجاست|کجا است|چه زمانی است)[؟?]$/.exec(q);
 if(!m||!/^\p{L}+(?: \p{L}+){0,3}$/u.test(m[1])||
  /(?:^| )(?:و|حالا|این|آن|او|اینجا|آنجا|چی|کجا|چرا|کی|چند|کجاست|است|را|کن|بگو|چه)(?: |$)/u.test(m[1]))return null;
 return {subject:m[1],kind:m[2]};
}
function continueNote(path,body){
 const last=path.length-1,steps=[];let i=last,part=faNotePart(path[i]?.text,true);
 const repair='پرسش کامل فارسی دربارهٔ متن بنویس؛ برای نمونه «جلسه کجاست؟» یا «جلسه چه زمانی است؟».';
 const human=n=>n?.role==='user'&&n.origin==='human'&&!n.attached_files?.length&&!window.NexusStudioUI.isSafetyPrompt(n.text);
 const guide=n=>n?.role==='assistant'&&n.origin==='guide'&&!n.model_receipt;
 const evidence=s=>/^(?:نزدیک‌ترین بخش |بخش‌های هم‌امتیاز: )/.test(s);
 while(part){
  if(steps.length>=4||!human(path[i]))return repair;
  steps.unshift([part.subject,i===last?null:path[i+1]]);i-=2;part=faNotePart(path[i]?.text,true);
 }
 const base=path[i],reply=path[i+1],original=faNotePart(base?.text,false);
 if(!original||!human(base)||!guide(reply))return repair;
 const previous=closestPassages(body,base.text.trim().replace(/^پرسش\s*[:：]\s*/,''),true);
 if(!evidence(previous)||previous!==reply.text)return repair;
 for(const [subject,ack] of steps){
  const question=subject+' '+original.kind+'؟',result=closestPassages(body,question,true);
  const answer='پرسش ادامه‌یافته: '+question+'\n'+result;
  if(ack===null)return answer;
  if(!guide(ack)||!evidence(result)||ack.text!==answer)return repair;
 }
}
function faTextOperation(command){
 if(command==='نمایش اعداد')return 'digits';
 return /^(?:خلاصه|خلاصه کن|(?:این )?متن را خلاصه کن)$/.test(command)?'summary':
  /^(?:تعداد (?:واژه|کلمه) ها|تعداد (?:واژه|کلمه|کلمات)|شمارش (?:واژه|کلمه) ها|شمارش کلمات|چند (?:کلمه|واژه) دارد)$/.test(command)?'count':
  /^(?:کارهای ثبت شده|اقدام های ثبت شده)$/.test(command)?'tasks':
  /^(?:مهلت های ثبت شده|موعدهای ثبت شده)$/.test(command)?'deadlines':
  /^(?:نمایش متن|متن را نشان بده)$/.test(command)?'show':null;

}
function enTextOperation(command){
 if(/^show numbers$/i.test(command))return 'digits';
 return /^(?:summary|summari[sz]e(?: (?:the )?document)?)$/i.test(command)?'summary':
  /^(?:word count|count words)$/i.test(command)?'count':
  /^(?:show (?:text|sections|document)|display text)$/i.test(command)?'show':
  /^(?:labeled tasks|action items|tasks)$/i.test(command)?'tasks':
  /^(?:labeled deadlines|deadlines)$/i.test(command)?'deadlines':null;
}
function textTaskRows(source){return sections(source).map((text,i)=>({text,i}));}
function boundedTextTask(source,op,fa){
 const say=(en,pe)=>fa?pe:en;
 if(source.length>24000)return say('Use a shorter passage (up to 24,000 characters).','متن کوتاه‌تر (حداکثر ۲۴ هزار نویسه) بده.');
 if(op==='count'){
  const n=String((source.replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+(?:[\u200c'’-][\p{L}\p{N}]+)*/gu)||[]).length);
  return say('Word and number tokens: '+n,'تعداد واژه‌ها و عددها: '+localPercentDigits(n));
 }
 const rows=textTaskRows(source);
 if(rows.length>400)return say('Split the text into fewer than 401 sections.','متن را به کمتر از ۴۰۱ بخش تقسیم کن.');
 let result=rows,heading=say('Current text','متن فعلی');
 if(op==='summary'){
  const picks=localHighlights(source);result=picks.map(text=>rows.find(r=>r.text===text)).filter(Boolean);
  if(!result.length)result=rows.slice(0,2);
  heading=say('Extractive summary (not a rewrite)','خلاصهٔ گزیده‌ای از متن (نه بازنویسی)');
 }else if(op==='digits'){
  result=rows.filter(r=>/\p{Nd}/u.test(r.text));
  if(!result.length)return say('No digits found.','رقمی پیدا نشد.');
  heading=say('Sections with digits','بخش‌های دارای رقم');
 }else if(op==='tasks'||op==='deadlines'){
  const label=op==='tasks'?/^(?:کار|اقدام|task|action)\s*[:：]\s*\S/i:/^(?:مهلت|موعد|deadline|due)\s*[:：]\s*\S/i;
  result=rows.filter(x=>label.test(x.text.replace(/^[-*•] +/,'')));
  heading=op==='tasks'?say('Explicitly labeled tasks','کارهای صریحاً برچسب‌خورده'):say('Explicitly labeled deadlines','مهلت‌های صریحاً برچسب‌خورده');
  if(!result.length)return say('No explicitly labeled '+(op==='tasks'?'task':'deadline')+' found. No commitment or date inferred.','هیچ '+(op==='tasks'?'کار':'مهلت')+' صریحاً برچسب‌خورده‌ای پیدا نشد. این ابزار از متن، تعهد یا زمان تازه حدس نمی‌زند.');
 }
 let out=heading;
 for(const [k,row] of result.entries()){
  const line='['+(row.i+1)+'] '+row.text;
  if(k===8||out.length+line.length>3600)return out+'\n'+say('More sections remain; narrow the passage.','بخش‌های بیشتری باقی مانده است؛ متن را کوتاه‌تر کن.');
  out+='\n'+line;
 }
 return out;
}
function faNoteTask(path){
 const current=path.at(-1),raw=current?.text?.trim();
 if(!raw||current.role!=='user'||current.origin!=='human'||current.attached_files?.length)return;
 const colon=raw.search(/[:：]/),command=(colon<0?raw:raw.slice(0,colon)).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ').replace(/[؟?!.]+$/,'').trim();
 const op=faTextOperation(command);
 if(!op)return;
 const need='ابتدا متن را با «متن: …» بفرست یا پس از همین دستور و دونقطه وارد کن.';
 const limit='متن کوتاه‌تر (حداکثر ۲۴ هزار نویسه) بده.';
 let source=colon<0?'':raw.slice(colon+1).trim();
 if(colon>=0&&!source)return need;
 if(colon<0){
  const parts=[];let base=false,size=0;
  for(let i=path.length-2;i>=0;i--){
   const n=path[i],m=n.role==='user'&&/^(?:text|متن)\s*(\+?)[:：]\s*/i.exec(n.text.trim());
   if(!m)continue;
   if(n.origin!=='human'||n.attached_files?.length)return need;
   const part=n.text.trim().slice(m[0].length).trim();
   if(!part)return need;
   size+=part.length+(parts.length?1:0);if(size>24000)return limit;
   parts.push(part);if(!m[1]){base=true;break}
  }
  if(!base)return need;source=parts.reverse().join('\n');
 }
 return boundedTextTask(source,op,true);
}
function noteAnswer(path,fa){
 const lastTurn=path.at(-1);
 if(lastTurn?.role==='user'&&!lastTurn.attached_files?.length&&(statQuestion(lastTurn.text)||rateQuestion(lastTurn.text))){
  const reply=exactFollow(path.slice(0,-1),lastTurn.text,fa?'fa':'en');if(reply)return reply;
 }
 const continuation=continueExact(path,fa);if(continuation)return continuation;
 if(fa){const task=faNoteTask(path);if(task)return task;}
 if(!fa){
  path=reviseNotes(path);
  if(typeof path==='string')return path;
  const found=englishDesk(path);
  if(found)return found;
 }
const q=path.at(-1).text.trim(),label=/^(?:text|متن)\s*(\+?)[:：]\s*/i;
const ask=/^(?:ask|پرسش|سوال|سؤال)\s*[:：]\s*/i;
const source=label.test(q);
const prove=/^(?:prove|اثبات)\s*[:：]\s*/i.exec(q)?.[0];
const question=/^(?:آیا |is it true that )/i.exec(q)?.[0];
const natural=fa&&q.length<=200&&!/[\r\n]/.test(q)&&/[؟?]$/.test(q)&&
 /(?:^|\s)(?:کجا|کی|چه کسی|چه زمانی|چند|چقدر|چرا|چگونه|کدام|چیست|کجاست)(?=\s|[؟?]|$)/u.test(q);
const follow=fa&&faNotePart(q,true);
if(!source&&!prove&&!question&&!ask.test(q)&&!natural&&!follow)return;
const say=(en,faText)=>fa?faText:en;
let body='',base=false;
for(let i=path.length-1;i>=0;i--){
const n=path[i],s=n.role==='user'&&n.text.trim(),m=s&&label.exec(s);
if(!m)continue;
body=s.slice(m[0].length)+'\n'+body;
if(body.length>24001)return say('Start a shorter Text:','متن کوتاه‌تر بده.');
if(!m[1]){base=!!s.slice(m[0].length).trim();break}
}
if(!base||!body.trim())return question||natural&&!ask.test(q)&&!prove?undefined:say('Start with Text: …','ابتدا بنویس «متن: …»');
if(follow)return continueNote(path,body);
if(source)return say('Ask a question, or try “Summarize”, “Action items” or “Deadlines”. You can also use Ask: keywords, Text+: more notes, or Prove: a claim.','پرسش: … یا «جلسه کجاست؟»، سپس «و کارگاه؟». همچنین «خلاصه کن»، «تعداد واژه‌ها»، «نمایش متن»، «کارهای ثبت‌شده» و «مهلت‌های ثبت‌شده». برای استدلال: اثبات: … • متن+: الف ~ ب (هم‌معنی)، !الف (نفی).');
 if(prove||question){
const rows=body.split(/[;؛\n]|\.(?=\s|$)/).map(s=>s.trim()).filter(Boolean);
const atom=s=>s&&s.length<=48&&/^!?[\p{L}\p{N}_ ‌]+$/u.test(s);
const natural=!/->|→/.test(body)&&rows.some(s=>/^if\s/i.test(s));
const flip=x=>x.startsWith('!')?x.slice(1):'!'+x;
const alias=/~| هم‌معنی است با | is synonymous with /i;
const normal=s=>(natural?s.toLowerCase():s).trim().replace(/\s+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/^!\s+/,'!').replace(/^(.+) نیست$/,'!$1 است').replace(/^(.+) is not (\w+)$/,'!$1 is $2');
const goal=normal(q.slice((prove||question).length).replace(/[?؟.]$/,'')),known=new Map;
const rules=rows.map(s=>{
if(s.length>200)return [''];
if(alias.test(s)){
const r=s.split(alias).map(normal);
return r.length===2&&!r.some(x=>x.startsWith('!'))?r:[''];
}
if(!/^(if|اگر)\s/i.test(s))return s.split(/->|→/).map(normal);
const m=/^if\s+([^,]+),\s*(?:then\s+)?(.+)$/i.exec(s)||/^اگر\s+([^،,]+)[،,]\s*(?:آنگاه\s+)?(.+)$/.exec(s);
return m&&!m.slice(1).some(x=>/^(?:if|then|اگر|آنگاه)(?:\s|$)/i.test(x.trim()))?m.slice(1).map(normal):[''];
});
if(!atom(goal)||!rows.length||rows.length>48||rules.some(r=>r.length>2||!r.every(atom)))return say('Use Text: A; A -> B','نمونه متن: الف؛ الف → ب');
const edges=[];
for(const [i,[a,b]] of rules.entries()){
if(!b){if(!known.has(a))known.set(a,[i]);continue}
edges.push([a,b,i]);
if(alias.test(rows[i]))edges.push([b,a,i],[flip(a),flip(b),i],[flip(b),flip(a),i]);
}
for(const [x,path] of known)for(const [a,b,i] of edges)if(a===x&&!known.has(b))known.set(b,[...path,i]);
const cite=x=>known.get(x).map(i=>'['+(i+1)+'] '+rows[i]).join('\n');
for(const x of known.keys())if(known.has(flip(x)))return say('Conflict','تناقض')+'\n'+cite(x)+'\n↔\n'+cite(flip(x));
return known.has(goal)?say('Proof from text','اثبات از متن')+'\n'+cite(goal):say('Not derived.','نتیجه به دست نیامد.')+(known.has(flip(goal))?say(' Opposite supported:',' شواهد خلاف آن:')+'\n'+cite(flip(goal)):'');
}
return closestPassages(body,q.replace(ask,''),fa);
}
function localizedMath(input){
 if(typeof input==='string'&&input.length<=100&&!/[\r\n]/.test(input)){
  const q=input.trim().replace(/[०-९０-９＋－＊／]/gu,c=>String.fromCharCode(c.charCodeAt(0)-(c>'९'?0xfee0:0x966-48)));
  const m=/^(?:(?:¿?cuánto es|combien font|wie viel ist|hoeveel is|احسب|كم يساوي) +|计算 *|算一下 *)([0-9٠-٩۰-۹]+ *[+*/×÷−-] *[0-9٠-٩۰-۹]+) *[?؟？。]?$/iu.exec(q)
   ||/^([0-9]+ *[+*/×÷−-] *[0-9]+) *(?:कितना है|等于多少)[?？।]?$/u.exec(q);
  if(m){
   const r=exactCalc(m[1]);
   if(r?.kind==='exact')return {expression:m[1],answer:m[1]+' = '+r.value};
  }
 }
}
function exactOffer(input,state){
 const ui=window.NexusStudioUI;
 if((select.value!=='guide'&&(reviewPublic||!ui.publicChatState().selected))||
 state.busy||state.answering||state.pendingReview||state.unsavedForms||state.unsavedLocalMedia||
 state.archived||state.hasChatAttachments||state.attachmentLoading||
 ['use-memory','use-sources','use-related-chats','use-astrology','astro-historical','study-mode'].some(id=>$(id).checked))return null;
 const language=$('answer-language').value;

 const {projectId,threadId,head,branchBase}=ui.selection();
 if(branchBase!==undefined||(head!==null&&!statQuestion(input)&&!rateQuestion(input)&&!followOperation(input)))return null;
 const project=ui.snapshot().projects.find(p=>p.id===projectId);
 if(project?.instructions.trim()||project?.threads.find(t=>t.id===threadId)?.isolated)return null;
 const localized=head===null&&localizedMath(input);
 if(localized&&!ui.isSafetyPrompt(input))return localized.answer;
 if(!['auto','en','fa'].includes(language))return null;
 return head===null?solveLocal(input,language):exactFollow(ui.activePath(),input,language);
}
function naturalMath(input){
 const q=exactStory(input);if(!q||/[\u0000-\u001f\u007f]/.test(q))return null;
 const fa=/[آ-ی]/.test(q),lang=fa?'fa':'en',plain=q.replace(/[?؟.!]$/,'').trim();
 const m=fa?/^(?:معادله )?(.+) را حل کن$/.exec(plain):/^(?:please )?solve (?:the equation )?(.+)$/i.exec(plain);
 if(m){const value=(fa?'جبر: ':'algebra: ')+m[1];return localAlgebra(value)?{value,lang}:null}
 const chain=fa?/^از ([+-]?\d{1,9}(?:[.٫]\d{1,4})?) شروع کن[،,؛;] ?(\d{1,9}(?:[.٫]\d{1,4})?)(?: درصد| ?[%٪]) (اضافه|کم) کن[،,؛;] ?سپس (\d{1,9}(?:[.٫]\d{1,4})?)(?: درصد| ?[%٪]) (اضافه|کم) کن$/.exec(plain):
 /^start with ([+-]?\d{1,9}(?:\.\d{1,4})?), (increase|decrease) by (\d{1,9}(?:\.\d{1,4})?) ?(?:%|percent), then (increase|decrease) by (\d{1,9}(?:\.\d{1,4})?) ?(?:%|percent)$/i.exec(plain);
 if(chain){
  const [base,a,b,c,d]=chain.slice(1), sign=w=>/^(?:اضافه|increase)$/i.test(w)?'+':'-';
  const value=(fa?'زنجیره: ':'chain: ')+base+'; '+(fa?sign(b)+a:sign(a)+b)+'%; '+(fa?sign(d)+c:sign(c)+d)+'%';
  const result=localChain(value);return result?.trace.every(([n])=>n>=0n)?{value,lang}:null;
 }
 const request=fa?/^(?:حساب کن (.+)|(.+?) (?:چقدر است|چند است|چقدر می شود|چند می شود|چقدر می ?شه|چند می ?شه|چنده|چقدره|را حساب کن))$/.exec(plain):
 /^(?:please )?(?:calculate|what is|what's|how much is) (.+)$/i.exec(plain);
 if(!request)return null;
 const value=(request[1]||request[2]).replace(/ percent of /gi,'% of ').replace(/ درصد از /g,'٪ از ')
  .replace(/ divided by /gi,' / ').replace(/ times /gi,' * ').replace(/ plus /gi,' + ').replace(/ minus /gi,' - ')
  .replace(/ ضرب در | ضربدر /g,' * ').replace(/ تقسیم بر /g,' / ').replace(/ به علاوه /g,' + ').replace(/ منهای /g,' - ');
 return exactCalc(value)?{value,lang}:null;
}
function statQuestion(text){
 const q=exactStory(text);
 const m=q&&/^(?:(?:and |what about |what is (?:the )?)?(mean|average|sum|median|minimum|maximum|range|count|stats)|(?:و )?(میانگین|میانه|مجموع|کمترین|بیشترین|دامنه|تعداد|آمار)(?: ?(?:اش|ش))?(?: (?:چنده|چند است|چقدر است|چی))?)[?؟]?$/i.exec(q);
 return m&&(m[1]||m[2]).toLowerCase();
}
function rateQuestion(input){
 const q=exactStory(input);
 return q&&/^(?:چرا|چطور حساب کردی|چقدر تغییر کرد|تغییر نسبی چقدر است|why|how did you calculate (?:it|that)|relative change|how much did it change)[؟?!.]?$/i.test(q)?q:null;
}
function exactFollow(path,input,lang){
 if(rateQuestion(input))return listFollow(path,input,lang,rateQuestion,ratePair);
 if(!followOperation(input))return listFollow(path,input,lang);
 const fa=lang==='fa'||lang==='auto'&&/[آ-ی]/.test(input);
 const answer=continueExact([...path.slice(-12),{role:'user',origin:'human',text:input}],fa,true);
 return answer?.length<=240?answer:null;
}
function listFollow(path,input,lang,question=statQuestion,solve=listStats){
 const key=question(input),ui=window.NexusStudioUI;
 if(!key||ui.isSafetyPrompt(input))return null;
 const steps=[];
 for(let i=path.length-1;i>0&&steps.length<6;i-=2){
  const u=path[i-1],r=path[i];
  if(u?.role!=='user'||u.origin!=='human'||u.attached_files?.length||ui.isSafetyPrompt(u.text)||
   r?.role!=='assistant'||r.origin!=='guide'||r.model_receipt)return null;
  const op=question(u.text);
  steps.push([op,r.text]);
  if(op)continue;
  if(!steps.every(([k,reply])=>['en','fa'].some(l=>solve(u.text,l,k)===reply)))return null;
  const answer=solve(u.text,lang,key);
  return answer?.length<=240?answer:null;
 }
 return null;
}
function listStats(input,language,op){
 const q=exactStory(input)?.replace(/(?:[,،])? (?:and|و) (?=[+−\d-])/gi,';');if(!q)return null;
 const m=/^(?:(?:what is (?:the )?|calculate (?:the )?)?(mean|average|median|sum|stats|minimum|maximum|range|count)(?: of)?|(میانگین|میانهٔ?|مجموع|آمار|کمترین|بیشترین|دامنه|تعداد)(?: اعداد)?)(?: *: *| )([+\-−\d][\d.,،;؛٫ +−-]*?)(?: (?:چند است|چقدر است|را حساب کن))?[?؟]?$/i.exec(q);
 if(!m)return null;
 const list=m[3].replace(/٫/g,'.').replace(/−/g,'-');
 if(/,\d{3}(?![\d.])/.test(list))return null;
 const parts=list.split(/ *[,،;؛] */);
 if(parts.length<2||parts.length>40||!parts.every(s=>/^[+-]?\d{1,12}(?:\.\d{1,6})?$/.test(s)))return null;
 const scale=1000000n,values=parts.map(s=>{
  const [whole,f='']=s.split('.');
  return BigInt(whole+f.padEnd(6,'0'));
 }).sort((a,b)=>a<b?-1:a>b?1:0);
 const n=values.length,k=n>>1,total=values.reduce((a,b)=>a+b);
 function fmt(v,d=1n){
  const [a,b]=reduceFraction(v,scale*d);
  if(100000000n%b)return a+'/'+b;
  const s=String((a<0n?-a:a)*100000000n/b).padStart(9,'0');
  return (a<0n?'-':'')+s.slice(0,-8)+('.'+s.slice(-8)).replace(/0+$/,'').replace(/\.$/,'');
 }
 const labels=language==='fa'||(language==='auto'&&(op?/[آ-ی]/.test(op):m[2]))?['مجموع','میانگین','میانه','تعداد','کمترین','بیشترین','دامنه']:['Sum','Mean','Median','Count','Minimum','Maximum','Range'];
 const i=({sum:0,مجموع:0,mean:1,average:1,میانگین:1,median:2,میانه:2,count:3,تعداد:3,minimum:4,کمترین:4,maximum:5,بیشترین:5,range:6,دامنه:6})[(op||m[1]||m[2]).toLowerCase().replace('ٔ','')];
 const out=[fmt(total),fmt(total,BigInt(n)),fmt(values[k]+values[(n-1)>>1],2n),n,fmt(values[0]),fmt(values.at(-1)),fmt(values.at(-1)-values[0])];
 return (i===undefined?[0,1,2,3]:i===3?[3]:[i,3]).map(j=>labels[j]+': '+out[j]).join(' · ');
}
function reports(q){
 if(q.length>1800||!/^بررسی منابع(?:\r?\n|$)/.test(q))return;
 const rows=q.trim().split(/\r?\n/).slice(1),m=new Map,first=new Map;
 function label(x,i,row){
  const key=(i===2?2+faKey(row[1])+'|':i)+faKey(x);
  if(!first.has(key))first.set(key,x);
  return first.get(key);
 }
 if(!rows.length||rows.length>12||rows.some(l=>{
  if(!l.includes('|'))l=l.replace(/^[^:]+:/,x=>x.replace(/ درباره(?:ٔ|‌ی)? /g,'|').replace(':','|'));
  const [s,k,v,...rest]=l.split('|').map(x=>x.trim()).map(label);
  if(rest.length||![s,k,v].every(x=>x&&x.length<=60))return true;
  if(!m.has(k))m.set(k,new Map);
  const a=m.get(k);
  if(!a.has(v))a.set(v,new Set);
  a.get(v).add(s);
 }))return '۱ تا ۱۲ سطر مثل «الف درباره جمعه: باز»\nمنبع اصلی | موضوع | ادعا';
 return [...m].map(([k,a])=>{
  const src=[...a.values()].flatMap(s=>[...s]),ids=new Set(src),multi=[...ids].filter(x=>src.filter(y=>x===y).length>1);
  return k+' — '+(a.size<2?ids.size>1?'توافق':'تک‌منبعی':'تفاوت متن'+(ids.size>1?' بین منابع':'')+(multi.length?'؛ چند روایت از '+multi.join('، '):'')+'؛ اصل و تاریخ را بررسی کن')+'\n'+[...a].map(([v,s])=>v+' ← '+[...s].join('، ')).join('\n');
 }).join('\n')+'\nمقایسهٔ متن است. صحت و استقلال منابع نامعلوم است.';
}
function ratePair(input,language,op){
 if(!['auto','en','fa'].includes(language))return;
 const q=exactStory(input);if(!q)return;
 const m=/^(?:کدام (?:نرخ )?(?:بیشتر|بالاتر) است[؟،:]? )?(\d{1,7}) از (\d{1,7}) (?:یا|در برابر) (\d{1,7}) از (\d{1,7})[؟?]?$/.exec(q)
 ||/^(?:which (?:rate )?is higher[:,]? )?(\d{1,7}) (?:out )?of (\d{1,7}) (?:vs\.?|or|versus) (\d{1,7}) (?:out )?of (\d{1,7})\??$/i.exec(q);
 if(!m)return;
 const [x,a,y,b]=m.slice(1).map(Number);
 if(!a||!b||x>a||y>b)return;
 const fa=language==='fa'||language==='auto'&&/[آ-ی]/.test(op||q),d=x*b-y*a;
 const fmt=(n,digits=6)=>n.toLocaleString(fa?'fa-IR':'en-US',{maximumSignificantDigits:digits});
 let digits=6;
 while(d&&digits<16&&fmt(100*x/a,digits)===fmt(100*y/b,digits))digits++;
 const pct=(x,a)=>fmt(100*x/a,digits)+(fa?'٪':'%');
 if(op){
  if(/^(why|چرا|چطور|how did)/i.test(op)){
   const eq=(n,t)=>'\u2066'+fmt(n,7)+' ÷ '+fmt(t,7)+' × '+fmt(100)+' ≈ '+pct(n,t)+'\u2069';
   return eq(x,a)+'\n'+eq(y,b)+(fa?'\nهر تعداد را بر کل گروه خودش تقسیم می‌کنیم.':'\nEach count is divided by its own group size.');
  }
  if(!x)return fa?'نرخ اول صفر است و تغییر نسبی تعریف نمی‌شود.':'Relative change is undefined because the first rate is zero.';
  if(!d)return fa?'تغییر نسبی صفر است.':'Relative change is zero.';
  const change=fmt(Math.abs(d)*100/(b*x));
  return fa?'نرخ دوم نسبت به اول حدود '+change+'٪ '+(d>0?'کمتر':'بیشتر')+' است.':
   'The second rate is about '+change+'% '+(d>0?'lower':'higher')+' than the first.';
 }
 const pair=pct(x,a)+(fa?' و ':' vs ')+pct(y,b)+'. ';
 if(!d)return pair+(fa?'نرخ‌ها برابرند.':'Equal rates.');
 const gap=fmt(Math.abs(d)*100/(a*b));
 return pair+(fa?'نرخ '+(d>0?'اول':'دوم')+' حدود '+gap+' واحد درصد بیشتر است.':
  (d>0?'First':'Second')+' rate is higher by about '+gap+' percentage point'+(Math.abs(d)*100===a*b?'':'s')+'.');
}
function causalFa(input){
 const q=exactStory(input);if(!q)return;
 const sale=/^چرا بعد از تغییر (رنگ|متن|اندازه) دکمه،? خرید بیشتر شد؟ (?:همان روز|هم ?زمان) (تخفیف|تبلیغات) هم شروع شد\. (?:در سه جملهٔ? فارسی بگو آیا اثر \1 قطعی است، چه توضیح دیگری هست و )?چطور اثر \1 را جدا بسنجیم[.؟]$/.exec(q);
 if(sale)return 'اثر '+sale[1]+' دکمه قطعی نیست. '+sale[2]+' هم ممکن است خرید را بیشتر کرده باشد. هم‌زمان کاربران را تصادفی به دو گروه تقسیم کن، فقط '+sale[1]+' دکمه را تغییر بده و نسبت خریداران به کاربران هر گروه را مقایسه کن.';
 const m=/^(?:چرا بعد از تغییر عنوان خبرنامه تعداد باز شدن ایمیل بیشتر شد؟ هم ?زمان )?تعداد گیرنده ?ها از (\d{1,7}) به (\d{1,7}) و تعداد بازکنندگان از (\d{1,7}) به (\d{1,7}) رسید\. (?:در سه جملهٔ? فارسی )?(?:نرخ ?ها را حساب کن و بگو آیا عنوان بهتر شده و چطور اثرش را جدا بسنجیم|اثر عنوان را چطور بسنجیم|نرخ باز شدن را مقایسه کن)[.؟]$/.exec(q);
 const r=/^(?:اول )?از (\d{1,7}) نفر،? (\d{1,7}) نفر (خرید|ثبت ?نام|کلیک) کردند[.،؛]? (?:و )?(?:بعد )?از (\d{1,7}) نفر،? (\d{1,7}) نفر(?: \3 کردند)?[.،؛]? (?:نرخ ?ها را مقایسه کن|نرخ بهتر شد|کدام نرخ بالاتر است)[؟?.!]?$/.exec(q);
 if(!m&&!r)return;
 const [a,b,x,y]=(r?[r[1],r[4],r[2],r[5]]:m.slice(1)).map(Number);
 if(!a||!b||x>a||y>b)return;
 const digits=x*b!==y*a&&Math.abs(x/a-y/b)<.00001?15:7;
 const pct=(n,d)=>(100*n/d).toLocaleString('fa-IR',{maximumSignificantDigits:digits})+'٪';
 const trend=d=>d?' '+(d>0?'افزایش':'کاهش')+' یافت':' ثابت ماند';
 const rates='نرخ '+(r?r[3]:'باز شدن')+' از حدود '+pct(x,a)+' به '+pct(y,b)+' رسید. ';
 if(r)return rates+'تعداد'+trend(y-x)+' و نرخ'+trend(y*a-x*b)+'.';
 return rates+'نرخ'+trend(y*a-x*b)+' اما اثر عنوان مشخص نیست. گیرندگان را تصادفی به دو گروه تقسیم کن و نرخ باز شدن یک پیام را با دو عنوان و زمان ارسال یکسان مقایسه کن.';
}
function conditionalFa(q){
 if(q.length>320)return;
 const m=/^اگر ([^ .]+ [^ .]+) (باشد|شود)،? ([^ .]+ [^ .]+) (است|می‌شود)\. ([^ .]+ [^ .]+) است\. آیا (?:حتماً? )?([^ .]+ [^ .]+)( است| شده است| شده)؟(?: (?:در دو جملهٔ? (?:کوتاه )?(?:فارسی )?)?دلیل و یک احتمال دیگر را بگو\.?)?$/u.exec(q.trim());
 if(!m)return;
 const [,a,v,b,w,x,y,end]=m,extra=m[0].includes('احتمال');
 if(a.split(" ")[0]===b.split(" ")[0]||![a,b].every(s=>/^[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی]{2,18} (?:باز|بسته|قطع|وصل|روشن|خاموش|فعال|غیرفعال|خیس|خشک|گرم|سرد|سبز|قرمز)$/.test(s)))return;
 const forward=x===a&&y===b;
 if(forward?end!==' است'||v!=='باشد'||w!=='است':!(x===b&&y===a))return;
 const r=localLogic(forward?'logic: A->B; A |= B':'logic: A->B; B |= A');
 if(r?.status==='entailed'&&!extra)return 'بله، طبق فرض مسئله چون '+a+' است، '+b+' است.';
 if(r?.status==='not_entailed'){
  const lamp=/^(چراغ|لامپ|تلویزیون) خاموش$/.test(b)&&a==='برق قطع';
  if(!extra||lamp)return 'لزوماً نه، چون شرط داده‌شده فقط یک‌طرفه است. '+(lamp?'ممکن است برق وصل باشد و کلید '+b+' باشد.':'ممکن است '+b+' باشد ولی '+a+' نباشد.');
 }
}
function solveLocal(input,language){
 const ui=window.NexusStudioUI;
 if(typeof input!=='string')return null;
 const stats=ratePair(input,language)||listStats(input,language)||(['auto','fa'].includes(language)&&(reports(input)||causalFa(input)||conditionalFa(input)));
 if(stats)return ui.isSafetyPrompt(input)?null:stats;
 const original=input,natural=naturalMath(input);
 if(natural){input=natural.value;if(language==='auto')language=natural.lang;}
 const result=exactCalc(input),logic=result?null:localLogic(input),algebra=result||logic?null:localAlgebra(input),capacity=result||logic||algebra?null:localCapacity(input),change=result||logic||algebra||capacity?null:localChange(input),chain=result||logic||algebra||capacity||change?null:localChain(input);if((!result&&!logic&&!algebra&&!capacity&&!change&&!chain)||ui.isSafetyPrompt(original))return null;
 if(capacity||change||chain){const r=capacity||change||chain;return (capacity?capacityReply:change?changeReply:chainReply)(r,language==='fa'||(language==='auto'&&r.language==='fa'))}
 const fa=language==='fa'||(language==='auto'&&/[۰-۹٠-٩]|از|٪/u.test(input));
 if(algebra){
 const f=language==='fa'||(language==='auto'&&input.trimStart().startsWith('جبر:'));
 return (f?'جبر دقیق روی دستگاه: ':'Exact local algebra: ')+(algebra.status==='unique'?'x = '+algebra.value:algebra.status==='all_real'?(f?'هر x حقیقی جواب است.':'Every real x is a solution.'):(f?'بدون جواب حقیقی.':'No real solution.'));
 }
 if(logic){
 const f=language==='fa'||(language==='auto'&&input.trimStart().startsWith('منطق:'));
 const prefix=f?'منطق نمادین روی دستگاه: ':'Local symbolic logic: ';
 return prefix+(logic.status==='entailed'?(f?'نتیجه لازم می‌آید.':'Entailed.'):logic.status==='inconsistent_premises'?(f?'مقدمات ناسازگارند.':'Inconsistent premises.'):(f?'نتیجه لازم نمی‌آید. مثال نقض: ':'Not entailed. Counterexample: ')+logic.counterexample.map(([a,v])=>a+'='+Number(v)).join(', '));
 }
 return (fa?'محاسبهٔ دقیق روی دستگاه':'Exact local calculation')+': '+(result.kind==='exact'?result.value:fa?'تعریف‌نشده (تقسیم بر صفر)':'Undefined (division by zero)');
}
function dispatchExact(input){
 const ui=window.NexusStudioUI;
 let result=exactOffer(input,ui.uiStatus());if(!result)return false;
 if(!ui.uiStatus().threadReady&&!ui.startConversation())return true;
 result=exactOffer(input,ui.uiStatus());if(!result)return true;
 if(!ui.commitLocalCalculation(input,result)){
  $('status').textContent=words('Could not add the local answer. Your draft is intact.',
   'پاسخ محلی ثبت نشد. پیش‌نویس شما محفوظ است.');
 }
 return true;
}
function needsModelSetup(){
 if(select.value!=='model'||window.NexusStudioUI.publicChatState().selected)return false;
 const availability=window.NexusStudioUI.modelAvailability();
 return availability.kind==='device'?!availability.configured:
 availability.kind==='gateway'&&!$('gateway-token').value.trim();
}
function refresh(){
 const state=window.NexusStudioUI.uiStatus();
 if(!state)return;
 const draft=$('message').value;
 const publicState=window.NexusStudioUI.publicChatState();
 const publicRoute=publicState.selected;
 if(temporaryModel&&!state.hasChatAttachments){select.value='guide';temporaryModel=false;chosenMode=true}
 const availability=window.NexusStudioUI.modelAvailability();
 if(publicRoute&&!chosenMode&&!temporaryModel)select.value='model';
 const canDefaultToModel=availability.configured&&(availability.kind!=='public'||availability.remainingRequests>0);
 const retained=!publicRoute&&!chosenMode&&!temporaryModel&&canDefaultToModel&&
 keepLocalDraft(select.value,availability,draft,state.hasChatAttachments);
 if(!chosenMode&&!temporaryModel&&canDefaultToModel&&!retained)select.value='model';
 switchOnline.hidden=!(retained||publicRoute&&publicState.ready&&select.value==='guide'&&!independentEntry)||state.busy||state.attachmentLoading||state.hasChatAttachments||state.archived||state.pendingReview;
 switchOnline.textContent=words('Online chat ready · Switch to OpenRouter','چت آماده است · تغییر به OpenRouter');
 const direct=select.value==='model'&&window.NexusStudioUI.directChatAllowed?.();
 const online=select.value==='model'&&publicRoute;
 if(independentEntry&&select.value==='guide'&&$('studio-public-first-run'))
  $('studio-public-first-run').hidden=true;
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
 if(offeredDraft!==null&&(draft!==offeredDraft||state.archived))clearOffer();
 if(workflowState&&!retainedWorkflow())clearWorkflow();
 const model=select.value==='model',ready=!state.busy&&!state.attachmentLoading&&(!state.threadReady||!state.archived);
 $('message').placeholder=independentEntry&&!model&&locale==='en'?'Try “Help” or “Summarize: …”':words('Write a message…','پیامت را بنویس…');
 actionToggle.setAttribute('aria-label',words('Add to conversation','افزودن به گفتگو'));
 actionToggle.title=actionToggle.getAttribute('aria-label');
 highlights.hidden=!draft.trim()||state.busy;
 highlights.textContent=words('Key sentences offline','جمله‌های کلیدی آفلاین');
 labButton.textContent=words('Code and tests','کد و آزمون‌ها');
 reviewButton.textContent=words('Check a claim, plan or draft','بررسی شواهد، برنامه یا متن');
 reviewButton.disabled=!ready;
 compareLocal.textContent=words('Compare choices offline','مقایسهٔ آفلاین');
 toolsButton.textContent=words('Tools','ابزارها');
 attach.textContent=words('Attach files','پیوست فایل');
 attach.disabled=state.busy||state.attachmentLoading||state.archived;
 $('stop').hidden=!state.busy||(state.answering&&window.NexusStudioFocus?.isFocused());
 heading.textContent=model?words('AI model options','گزینه‌های مدل هوش مصنوعی'):words('Response settings','تنظیمات پاسخ');
 box.setAttribute('aria-label',words('Conversation actions','گزینه‌های گفتگو'));
 select.setAttribute('aria-label',words('Choose how to respond','روش پاسخ را انتخاب کن'));
 for(const b of suggestions.children)b.textContent=words(b.dataset.en,b.dataset.fa);
 const privateChat=/^\/temporary$/i.test(draft.trim());
 const tool=suggestion(draft);
 const planning=isWorkflowRequest(draft);
 const memory=memoryCommand(draft);
 send.textContent=memory?memory.edit?words('Review memory correction','بازبینی اصلاح حافظه'):memory.remove?words('Review memory removal','بازبینی حذف یادداشت'):words('Review memory note','بازبینی یادداشت حافظه'):planning?words('Review workflow','بازبینی گردش‌کار'):privateChat?words('Start temporary chat','شروع گفتگوی موقت'):tool?toolLabel(tool.route[2],tool.route[3],'Review'):needsModelSetup()?words('Set up AI','راه‌اندازی مدل'):model&&(online?reviewPublic:!direct&&availability.kind!=='device')?words('Review and send','بازبینی و ارسال'):words('Send','ارسال');
 if(independentEntry&&!model&&locale==='en'&&!memory&&!planning&&!privateChat&&!tool)send.textContent='Send locally';
 if(state.answering)send.textContent=words('Stop','توقف');
 const dataCommand=window.NexusQualityUI?.isChatCommand(draft);
 if(dataCommand&&!state.answering)send.textContent=words('Analyze locally','تحلیل روی دستگاه');
 const exact=!memory&&!planning&&!privateChat&&!tool&&!dataCommand&&exactOffer(draft,state);
 if(exact)send.textContent=words('Calculate locally','محاسبه روی دستگاه');
 const review=NexusReview.command(draft);
 if(review&&!state.answering)send.textContent=words('Check on device','بررسی روی دستگاه');
 const needsOnline=!review&&online&&!publicState.ready&&!exact&&!dataCommand&&!memory&&!planning&&!privateChat&&!tool&&!window.NexusStudioUI.isSafetyPrompt(draft);
 const waiting=needsOnline&&publicState.checking;
 if(waiting)send.textContent=words('Checking online…','در حال بررسی اتصال…');
 send.disabled=state.answering?false:waiting||!ready||!window.NexusStudio.hasChatText(draft);
 send.setAttribute('aria-label',send.textContent);
 select.disabled=state.busy;
 select.options[0].textContent=words('Local guide · not AI','راهنمای محلی (غیرمولد)');
 select.options[0].hidden=publicRoute&&select.value!=='guide';
 localGuideAction.hidden=!publicRoute;
 localGuideAction.disabled=state.busy||state.attachmentLoading||state.archived;
 localGuideAction.textContent=select.value==='guide'?words('Use online chat','استفاده از گفتگوی آنلاین'):
 words('Use local guide (not AI)','استفاده از راهنمای محلی (غیرمولد)');
 quickGuide.hidden=!needsOnline||!ready||state.pendingReview||state.hasChatAttachments;
 quickGuide.textContent=localGuideAction.textContent;
 select.options[1].textContent=availability.kind==='device'?words('On-device AI','مدل روی دستگاه'):
 publicRoute?words('Online · OpenRouter','آنلاین · OpenRouter'):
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
 publicRoute?words('Check online chat','بررسی گفتگوی آنلاین'):
 words('Check gateway settings','بررسی تنظیمات درگاه');
 modelState.textContent=!model?'':publicRoute?
 publicState.checking?words('Checking online chat…','در حال بررسی گفتگوی آنلاین…'):
 publicState.ready?words('Online text chat via OpenRouter','گفتگوی متنی آنلاین از طریق OpenRouter'):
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
 const pendingDraft=Boolean($('message').value.trim());
 save.disabled=state.busy||(state.vaultUnlocked&&(state.unsavedForms||pendingDraft));
 config.hidden=!model;
 config.disabled=state.busy;
 config.textContent=words('Model settings','تنظیمات مدل');
 privacy.textContent=model&&publicRoute?
 words('Send shares this message and recent online turns with OpenRouter.','با ارسال، این پیام و پیام‌های آنلاین اخیر همین گفتگو به OpenRouter می‌روند.'):
 model&&availability.kind==='device'?
 words('Text stays on this device during generation. Loading the model requires separate download consent.',
    'متن هنگام تولید پاسخ روی همین دستگاه می‌ماند. بارگذاری مدل نیاز به تأیید جداگانهٔ دانلود دارد.'):
 model?
 words('The review shows what will be sent and where. The provider may charge for use.',
    'پیش‌نمایش، متن ارسالی و مقصد را نشان می‌دهد. ارائه‌دهنده ممکن است هزینه بگیرد.'):
 words('Local guide only — not generative AI. It cannot read attached files or contact a provider. Try “Offline knowledge” or send “Text: …” then “Ask: …”. “Document: …” quotes the selected saved document into chat.',
    'فقط راهنمای محلی است، نه هوش مصنوعی مولد؛ فایل پیوست نمی‌خواند یا با ارائه‌دهنده تماس نمی‌گیرد. «دانش آفلاین» را امتحان کن یا اول «متن: …» و سپس «پرسش: …» را بفرست. «سند: …» بخشی از سند ذخیره‌شده را در گفت‌وگو نقل می‌کند.');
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
 const state=window.NexusStudioUI.uiStatus();
 if(running||!state||state.busy||state.attachmentLoading||(state.threadReady&&state.archived)||
  !window.NexusStudio.hasChatText($('message').value))return;
 const message=$('message').value;
 if(NexusReview.command(message)){NexusReview.open();return}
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
 if(window.NexusQualityUI?.isChatCommand(message)){
  clearOffer();closeDirectory();
  if(!state.threadReady&&!window.NexusStudioUI.startConversation()){refresh();return}
  $('guide').click();refresh();return;
 }
 const tool=routeTools?suggestion(message):null;
 if(tool?.route[0]==='tools'){clearOffer();showDirectory();return}
 if(tool){closeDirectory();offerTool(message,tool);return}
 if(dispatchExact(message)){refresh();return}
 const publicState=window.NexusStudioUI.publicChatState();
 if(select.value==='model'&&publicState.selected&&!publicState.ready){
 if(window.NexusStudioUI.showSafetyNote(message))return;
 if(!publicState.checking)window.NexusStudioUI.showPublicUnavailable();
 refresh();return;
 }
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
 if(window.NexusStudioUI.publicChatState().selected)void window.NexusStudioUI.checkPublicChat();
 else $('check-model').click();
});
modelSelect.addEventListener('change',()=>{
 if(!window.NexusStudioUI.selectModelSlot?.(modelSelect.value))refresh();
 else {clearOffer();closeDirectory();refresh()}
});
select.addEventListener('change',()=>{
 chosenMode=true;temporaryModel=false;clearOffer();closeDirectory();
 if(select.value!=='model')window.NexusStudioUI.revokeDirectChat?.();
 else if(independentEntry&&window.NexusStudioUI.publicChatState().selected)void window.NexusStudioUI.checkPublicChat();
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
 event.stopPropagation();
 if(!event.repeat)run();
 }
});
document.addEventListener('nexus-studio-language',()=>{if(!directory.hidden)showDirectory(directorySearch.value);refresh()});
document.addEventListener('nexus-studio-state',refresh);
document.addEventListener('nexus-studio-chat-layout',refresh);
document.addEventListener('nexus-studio-open-chat',()=>{
 clearOffer();closeDirectory();
 if(!independentEntry&&select.value==='guide'){temporaryModel=true;select.value='model'}
 $('chat-file-panel').open=true;refresh();
 $('message').focus({preventScroll:true});
});
window.NexusStudioCompose={exactFollow,listFollow,solveLocal,localReference,noteAnswer,documentAnswer,refresh,mode:()=>select.value,catalog:()=>catalog,useDevice:()=>{select.value='model';temporaryModel=false;refresh()}};
refresh();
})();
