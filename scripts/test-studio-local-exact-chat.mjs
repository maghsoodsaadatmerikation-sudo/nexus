import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
await import('../web/studio-core.js');
const S=globalThis.NexusStudio;
const src=fs.readFileSync(new URL('../web/studio-app.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const localExactTurn='),src.indexOf('function prepare(regenerate='));
let count=0;
function run(name,opts={},expected='local'){
 let installed=0, fallback=0, blocked=0, statusCalls=0, result;
 const thread=opts.thread??S.thread('test');
 const values={message:{value:opts.input??'۲۵٪ از ۸۰'},'sky-tone':{checked:true}};
 const context={
 S, $:id=>values[id]??{checked:opts.checked===id}, chat:()=>thread,
 busy:false, profileDirty:false, attachmentLoading:false, pending:null, activeAnswer:null,
 branchBase:undefined, answerLanguage:'auto', chatAttachments:[],
 publicReplies:new Map(),publicChatInfo:{configuration_id:'test'},
 directChatKey:()=>opts.noKey?null:'key',
 forms:()=>Boolean(opts.forms),usePublicChat:()=>true,hasChatMaterials:()=>Boolean(opts.materials),
 NexusSupport:{plan:()=>opts.safety?{safety:true}:null},
 publicChatReady:()=>!opts.notReady,publicChatBlocked:()=>{blocked++},
 status:()=>{statusCalls++},installThread:t=>{installed++;result=t;return !opts.installFailure},
 candidate:()=>{fallback++;throw new Error('ordinary dispatch sentinel')}
 };
 Object.assign(context,opts.context??{});
 let error;
 try{vm.runInNewContext(code+'\npreparePublicChat('+Boolean(opts.regenerate)+','+(!opts.review)+');',context)}
 catch(e){error=e}
 if(expected==='local'){assert.equal(installed,1);assert.equal(fallback,0);assert.ifError(error);
 assert.equal(S.path(result).at(-1).origin,'guide');assert.equal(S.path(result).at(-1).model_receipt,undefined);if(opts.expectedText)assert.equal(S.path(result).at(-1).text,opts.expectedText)}
 else if(expected==='fallback'){assert.equal(installed,0);assert.equal(fallback,1);assert.equal(error?.message,'ordinary dispatch sentinel')}
 else if(expected==='blocked'){assert.equal(installed,0);assert.equal(fallback,0);assert.equal(blocked+statusCalls,1);assert.ifError(error)}
 count++;console.log('PASS '+name)
}
run('actual public entry default settings',{expectedText:'محاسبهٔ دقیق روی دستگاه: 20'});
run('exact English',{input:'1/3',expectedText:'Exact local calculation: 1/3'});
run('exact large integer',{input:'99999999999999999999999999999999 + 1',expectedText:'Exact local calculation: 100000000000000000000000000000000'});
run('decimal fraction',{input:'0.1+0.2',expectedText:'Exact local calculation: 3/10'});
run('zero division',{input:'1/0',expectedText:'Exact local calculation: Undefined (division by zero)'});
run('mixed unsupported input',{input:'2+3+4'},'fallback');
run('explicit non supported language',{context:{answerLanguage:'de'}},'fallback');
run('failed save never transmits',{installFailure:true});
run('ordinary prompt',{input:'Explain photosynthesis'},'fallback');
run('explicit review',{review:true},'fallback');
run('project or direct route restrictions',{noKey:true},'fallback');
run('unsaved settings',{forms:true},'fallback');
run('attachment transient',{materials:true},'fallback');
run('study mode',{checked:'study-mode'},'fallback');
run('safety',{safety:true},'fallback');
run('existing history',{thread:S.append(S.thread('test'),'user','Hi','human')},'fallback');
run('pending request',{context:{pending:{}}},'fallback');
run('branch edit',{context:{branchBase:null}},'fallback');
run('memory',{checked:'use-memory'},'blocked');
run('regeneration',{regenerate:true},'blocked');
run('unavailable gateway',{notReady:true},'blocked');
console.log('Total: '+count)
function contextTest(){
 let thread=S.thread('test'), sent=0, shown=0;const draft={value:'۲+۳'},elements={'message':draft};
 const ctx={S,TextEncoder,$:id=>elements[id]??(elements[id]={checked:false}),chat:()=>thread,
 busy:false,profileDirty:false,attachmentLoading:false,pending:null,activeAnswer:null,
 branchBase:undefined,answerLanguage:'auto',chatAttachments:[],publicReplies:new Map(),
 publicChatInfo:{configuration_id:'mock-config',model:'mock:free',provider_host:'mock',max_input_bytes:4096,max_messages:6},
 publicChatReady:()=>true,directChatKey:()=> 'key',forms:()=>false,usePublicChat:()=>true,
 hasChatMaterials:()=>false,NexusSupport:{plan:()=>null},NexusLocales:{taskHint:()=>null,label:(_l,e)=>e},
 installThread:t=>{thread=t;return true},candidate:()=>S.append(thread,'user',draft.value,'human'),
 stop:()=>{ctx.pending=null},showPrivacy:()=>{},directEligible:()=>Boolean(ctx.pending?.directKey),
 dispatchModel:()=>{sent++},controls:()=>{shown++},clearModelReview:()=>{},pilotWords:e=>e,
 status:()=>{},revision:0,projectId:'project',threadId:'thread',language:'en'};
 const sandbox=vm.createContext(ctx);
 vm.runInContext(code+'\npreparePublicChat(false,true);',sandbox);
 assert.equal(sent,0);assert.equal(S.path(thread).at(-1).origin,'guide');
 draft.value='Explain that result';
 vm.runInContext('preparePublicChat(false,true);',sandbox);
 assert.equal(sent,0);assert.equal(shown,1);assert.equal(ctx.pending.directKey,null);
 assert.equal(ctx.pending.body.messages.length,3);
 assert.equal(ctx.pending.body.messages[0].content,'۲+۳');
 assert.match(ctx.pending.body.messages[1].content,/5$/);
 assert.equal(elements['request-review'].hidden,false);
 console.log('PASS local history requires explicit review rather than direct dispatch');
 // No provenance in a new tab: the previously local pair must not leave the device.
 ctx.pending=null; shown=0; const second=vm.createContext({...ctx});
 vm.runInContext(code+'\npreparePublicChat(false,true);',second);
 assert.equal(second.pending.body.messages.length,1);
 console.log('PASS local history without tab provenance remains local');
}
contextTest();
