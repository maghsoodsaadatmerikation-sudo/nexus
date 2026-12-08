/* Browser-only, deterministic tools for a portable offline HTML workspace.
 * No fetch, server, generative model, storage or filesystem access. */
(function(root){'use strict';
const encoder=new TextEncoder(),MAX=16384;
function fail(){throw Error('unsupported-or-invalid-input')}
function normalizeDigits(value){
 return value.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x06f0))
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/٫/g,'.');
}
const patterns=[
 [/^(?:please\s+)?(?:analyze|analyse|calculate (?:the )?mean of|find (?:the )?average of)\s+(.+)$/isu,'analyze'],
 [/^(?:please\s+)?(?:make|create|generate) (?:a )?(?:data )?report (?:for|from|on)\s+(.+)$/isu,'report'],
 [/^میانگین\s+(.+?)\s+را (?:حساب|محاسبه) کن$/su,'analyze'],
 [/^(?:اعداد\s+)?(.+?)\s+را تحلیل کن$/su,'analyze'],
 [/^(?:از|برای)\s+(.+?)\s+گزارش (?:بساز|تهیه کن)$/su,'report']
];
const aliases={analyze:'analyze',report:'report',document:'document',read:'read','تحلیل':'analyze','گزارش':'report','سند':'document','خواندن':'read'};
const followups=new Set(['make a report from this data','make a report from the same data','report on the same data','از همین داده‌ها گزارش بساز','از همین داده ها گزارش بساز','از همین داده‌ها گزارش تهیه کن']);
function parse(message){
 if(typeof message!=='string'||!message.trim()||encoder.encode(message).length>MAX)fail();
 const index=message.search(/[:：]/u);
 let kind,body;
 if(index>=0){kind=aliases[message.slice(0,index).trim().toLowerCase()];body=message.slice(index+1).trim()}
 else{
  const q=message.trim().replace(/[؟?!]+$/u,'');
  for(const [pattern,type] of patterns){const match=q.match(pattern);if(match){kind=type;body=match[1].trim();break}}
 }
 if(!['analyze','report','document','read'].includes(kind)||!body)fail();
 let notes=null;
 if(index>=0&&['analyze','report'].includes(kind)){
  const marker=/\r?\n[ \t]*(?:notes|یادداشت)[ \t]*[:：]/iu.exec(body);
  if(marker){
   notes=body.slice(marker.index+marker[0].length).trim();
   body=body.slice(0,marker.index).trim();
   if(!notes||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(notes))fail();
  }
 }
 return {kind,body,notes};
}
function statistics(body){
 const parts=normalizeDigits(body).split(/[,،;\s]+/u);
 if(!parts.length||parts.length>5000||parts.some(p=>!(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u).test(p)))fail();
 const values=parts.map(Number);
 if(values.some(v=>!Number.isFinite(v)))fail();
 let min=values[0],max=values[0],scale=0;
 for(const v of values){min=Math.min(min,v);max=Math.max(max,v);scale=Math.max(scale,Math.abs(v))}
 let sum=0,correction=0;
 if(scale)for(const v of values){const y=v/scale-correction,t=sum+y;correction=(t-sum)-y;sum=t}
 const mean=scale?Math.min(max,Math.max(min,(sum/values.length)*scale)):0;
 if(!Number.isFinite(mean))fail();
 return {kind:'statistics',count:values.length,min,max,mean};
}
function escapeHtml(value){return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function artifact(title,body){
 if(!body.trim()||encoder.encode(body).length>32768||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body))fail();
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+escapeHtml(title)+'</title><style>body{font:16px/1.6 system-ui;max-width:760px;margin:32px auto;padding:16px}p{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><h1 dir="auto">'+escapeHtml(title)+'</h1><p dir="auto">'+escapeHtml(body)+'</p></body></html>';
 return {kind:'artifact',artifact:{filename:'document.html',mime:'text/html; charset=utf-8',bytes:Array.from(encoder.encode(html))}};
}
// Same explicit labeled-data format as the local server. Validate every
// dataset before returning any result. No model or network dependency.
function groupHeader(lines){
 const intro=lines[0].trim();
 if(/^(?:compare datasets|مقایسه داده‌ها|مقایسه داده ها)[ \t]*[:：]?$/iu.test(intro))return true;
 if(lines.length<2)return false;
 return /^(?:please\s+)?(?:compare|calculate|show) (?:the )?(?:descriptive )?(?:statistics|means|averages)(?: of (?:these|the following) datasets)?[؟?!:.：]?$/iu.test(intro)||
  /^(?:لطفا\s+|لطفاً\s+)?(?:آمار توصیفی|میانگین)[ \t]+(?:این داده‌ها|این داده ها|گروه‌ها|گروه ها|این گروه‌ها|این گروه ها)[ \t]+(?:را مقایسه کن|را حساب کن|رو حساب کن|رو مقایسه کن)[؟?!:.：]?$/u.test(intro);
}
function grouped(message){
 const lines=message.trim().split(/\r?\n/u);
 if(!groupHeader(lines))return null;
 if(lines.length<3||lines.length>7)fail();
 const labels=[],steps=[];
 let count=0;
 for(const line of lines.slice(1)){
  const m=/^([^:：]{1,120})[:：][ \t]*(.+)$/u.exec(line);
  if(!m)fail();
  const label=m[1].trim();
  if(!label||encoder.encode(label).length>240||/[\u0000-\u001f\u007f-\u009f]/u.test(label)||labels.includes(label))fail();
  const output=statistics(m[2].trim());
  count+=output.count;if(count>5000)fail();
  labels.push(label);
  steps.push({index:steps.length,intent:'analyze_data',depends_on:[],state:'succeeded',output});
 }
 return {kind:'workflow',execution_engine:'browser_deterministic',dataset_labels:labels,steps,summary:{total:steps.length,succeeded:steps.length,failed:0,unavailable:0,blocked:0,ready:0,waiting:0,all_planned_steps_succeeded:true}};
}
function run(message,history=[]){
 if(typeof message!=='string'||encoder.encode(message).length>MAX)fail();
 const groups=grouped(message);if(groups)return groups;
 let request;
 if(followups.has(message.trim().toLowerCase().replace(/[؟?! .]+$/u,''))){
  if(!Array.isArray(history)||history.length<2||history.length>16||history.length%2)fail();
  const previous=history[history.length-2];
  if(previous?.role!=='user')fail();
  request=parse(previous.content);
  if(!['analyze','report'].includes(request.kind))fail();
  request.kind='report';
 }else request=parse(message);
 const steps=[];
 const add=(intent,output,depends_on=[])=>steps.push({index:steps.length,intent,depends_on,state:'succeeded',output});
 if(['analyze','report'].includes(request.kind)){
  const s=statistics(request.body);add('analyze_data',s);
  const stats='Count: '+s.count+'\nMinimum: '+s.min+'\nMaximum: '+s.max+'\nMean: '+s.mean;
  if(request.notes!==null){
   add('read_file',{kind:'text',content:request.notes,bytes:encoder.encode(request.notes).length});
   if(request.kind==='report')add('document_export',artifact('Data report','Step 1 (AnalyzeData)\n'+stats+'\n\nStep 2 (ReadFile)\n'+request.notes+'\n\n'),[0,1]);
  }else if(request.kind==='report')add('document_export',artifact('Data report',stats),[0]);
 }else if(request.kind==='document')add('document_export',artifact('Document',request.body));
 else add('read_file',{kind:'text',content:request.body,bytes:encoder.encode(request.body).length});
 return {kind:'workflow',execution_engine:'browser_deterministic',steps,summary:{total:steps.length,succeeded:steps.length,failed:0,unavailable:0,blocked:0,ready:0,waiting:0,all_planned_steps_succeeded:true}};
}
// Narrow browser-first boundary for the shared live shell.
// Unsupported requests return null; recognized but invalid data throws.
// Never retry a failed server request here or dispatch an external action.
function browserFirst(message,history=[]){
 if(typeof message!=='string')return null;
 const q=message.trim();
 const group=groupHeader(q.split(/\r?\n/u));
 const numeric=/^(?:analyze|تحلیل)[ \t]*[:：]/iu.test(q);
 if(!group&&!numeric){
  // Only fully numeric, single-line natural mean requests qualify here.
  // Leave conceptual questions and mixed input to the existing server policy.
  if(/[\r\n]/u.test(q)||encoder.encode(q).length>MAX)return null;
  const mean=/^(?:please\s+)?(?:calculate (?:the )?mean of|find (?:the )?average of)\s+(.+?)[؟?!]*$/iu.exec(q)||
   /^میانگین\s+(.+?)\s+را (?:حساب|محاسبه) کن[؟?!]*$/u.exec(q);
  if(!mean)return null;
  const parts=normalizeDigits(mean[1].trim()).split(/[,،;\s]+/u);
  if(!parts.every(p=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(p)))return null;
 }
 // Preserve server-side handling of compound notes and all other intents.
 if(numeric&&/[\r\n]/u.test(q))return null;
 return run(q,history);
}
// Only fixed, status-bound protocol codes cross the UI error boundary.
const responseErrors=new Map([
 ['400',new Set(['invalid_request','invalid_length','missing_numeric_context','model_not_configured'])],
 ['403',new Set(['forbidden'])],
 ['413',new Set(['input_limit'])],
 ['415',new Set(['invalid_content_type'])],
 ['503',new Set(['core_unavailable','model_unavailable','grounding_unavailable','research_disabled',
  'encyclopedia_search_disabled','scientific_search_disabled','encyclopedia_search_unavailable',
  'scientific_search_unavailable','comparison_unavailable','group_statistics_unavailable',
  'scenario_analysis_unavailable','weighted_comparison_unavailable'])]
]);
function knownResponseError(status,code){
 return typeof code==='string'&&responseErrors.get(String(status))?.has(code)===true;
}
// Match the local server's response limit. Read decoded HTTP body bytes,
// not Content-Length (which may describe compressed or inaccurate metadata).
async function boundedResponse(response,limit,signal){
 if(!response.body)throw Error('invalid_response');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='',done=false;
 try{
  while(!signal.aborted){
   const part=await reader.read();
   if(signal.aborted)throw Error('cancelled');
   if(part.done){done=true;return JSON.parse(raw+decoder.decode())}
   bytes+=part.value.byteLength;
   if(bytes>limit)throw Error('invalid_response');
   raw+=decoder.decode(part.value,{stream:true});
  }
  throw Error('cancelled');
 }finally{
  if(!done)void reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
async function transport(fetcher,path,options={},timeout=240000,controller=new AbortController()){
 let expired=false;
 const timer=setTimeout(()=>{expired=true;controller.abort()},timeout);
 try{
  if(controller.signal.aborted)throw Error('cancelled');
  const response=await fetcher(path,{...options,signal:controller.signal});
  if(controller.signal.aborted){void response.body?.cancel().catch(()=>{});throw Error('cancelled')}
  if(!response.ok){
   let code='rejected';
   try{
    const value=await boundedResponse(response,512,controller.signal);
    if(value&&typeof value==='object'&&Object.keys(value).length===1&&knownResponseError(response.status,value.error))code=value.error;
   }catch{/* Unknown, oversized or malformed errors remain generic. */}
   const rejection=Error(code);rejection.protocolRejected=true;throw rejection;
  }
  try{
   const value=await boundedResponse(response,path==='/api/status'?8192:2000000,controller.signal);
   if(controller.signal.aborted)throw Error('cancelled');
   return value;
  }catch{throw Error('invalid_response')}
 }catch(error){
  if(expired)throw Error('timeout');
  if(controller.signal.aborted)throw Error('cancelled');
  if(error?.protocolRejected===true||error?.message==='invalid_response')throw error;
  throw Error('connection');
 }finally{clearTimeout(timer)}
}
root.NexusPocket=Object.freeze({run,browserFirst,transport});
})(globalThis);
