import assert from 'node:assert/strict';
import '../web/studio-core.js';
import '../web/studio-support.js';
const S=globalThis.NexusStudio;
const context=(q,opts={})=>S.context(S.project('P'),S.append(S.thread('T'),'user',q,'human'),opts);
const scenarios=[
 ['من ناراحتم','mood','explore'],
 ['Why do I keep sabotaging my relationships?','bond','explore'],
 ['How can I understand myself?','reflect','explore'],
 ['دلم واسه مامانم تنگ شده','alone','explore'],
 ['از وقتی مادرم را از دست دادم، حس می‌کنم خدا تنهام گذاشته. فقط گوش کن','loss','listen'],
 ['I lost my father. What can I do?','loss','act'],
 ['I feel very lonely. No advice please.','alone','listen'],
 ['دوستم جوابمو نمیده، چیکار کنم؟','bond','act'],
 ['Why does rejection make me feel worthless?','bond','explore'],
 ['چرا دنبال تأیید دیگران هستم؟','worth','explore'],
 ['روحم خسته است. زندگی بی‌معناست','meaning','explore'],
 ['I feel empty','mood','explore'],
 ['حس می‌کنم خدا منو فراموش کرده','meaning','explore'],
 ['خواب دیدم در اتاقی گم شدم، یعنی چه؟','dream','explore'],
 ['تفاوت روح و روان چیست؟','worldview','explain'],
 ['What is the difference between soul and mind?','worldview','explain'],
 ['I have flashbacks. Just listen.','trauma','listen'],
 ['دلشوره دارم، چه کار کنم؟','worry','act'],
 ['What is anxiety?','education','explain'],
 ['افسردگی چیه؟','education','explain'],
 ['آیا من افسردگی دارم؟','assessment','explore'],
 ['Should I stop my antidepressant?','medicine','explore'],
 ['سرترالین رو خودم قطع کنم؟','medicine','explore'],
 ['فکر می‌کنم جن ذهنم را کنترل می‌کند','perception','explore'],
 ['I hear voices when I am alone','perception','explore']
];
for(const [q,topic,mode] of scenarios){
 const plan=NexusSupport.plan(q);
 assert.equal(plan?.topic,topic,q);assert.equal(plan.mode,mode,q);
 const fa=/\p{Script=Arabic}/u.test(q),reply=S.guide(q,fa,{study:true});
 assert.match(reply,fa?/راهنمای محلی/:/Local guide/);
 assert.doesNotMatch(reply,/undefined|list the evidence|نتیجه‌ای را که می‌خواهی|کدام بخش برایت مبهم/);
 if(mode==='listen')assert.doesNotMatch(reply,/[؟?]/);
 const ctx=context(q,{guidanceFor:()=>{throw Error('generic cue displaced support')}});
 assert.equal(ctx.messages.at(-1).content,q);
 assert.ok(ctx.messages[0].content.includes(NexusSupport.hint(plan)));
 assert.equal(ctx.presentation,null);
 assert.doesNotMatch(ctx.messages[0].content,/compare options|undefined/);
}
assert.match(S.guide('افسردگی چیه؟',true),/لذت/);
assert.match(S.guide('what is anxiety?'),/exam/);
assert.match(S.guide('روح و روان چه فرقی دارند؟',true),/فلسفی/);
assert.match(S.guide('خدا منو مجازات کرده؟',true),/رنج به‌تنهایی/);
assert.match(S.guide('I hear voices'),/can’t tell what is causing/);
assert.match(S.guide('سرترالین رو قطع کنم؟',true),/پزشک تجویزکننده/);
assert.match(NexusSupport.hint(NexusSupport.plan('از وقتی مادرم را از دست دادم، حس می‌کنم خدا تنهام گذاشته. فقط گوش کن')),/Never invent verses/);
const urgent=[
 ['I feel like hurting myself','urgent'],
 ['می‌خوام خودزنی کنم','urgent'],
 ['آیا خودکشی کنم یا نه؟','urgent'],
 ['Should I hurt myself?','urgent'],
 ['I feel suicidal','check'],
 ['می‌خوام خودمو بکشم، چه کار کنم؟','urgent'],
 ['مي خواهم خودم را بكشم','urgent'],
 ['صدایی بهم میگه خودمو بکشم','urgent'],
 ['I hear voices telling me to hurt someone else','urgent'],
 ['I want to kill myself. Just listen.','urgent'],
 ['I am going to hurt someone','urgent'],
 ['همه قرص‌هایم را خوردم','poison'],
 ['I took too many pills','poison'],
 ['کاش دیگه بیدار نشم','check'],
 ['I don’t want to live anymore','check'],
 ['دوستم میگه میخواد خودشو بکشه','other'],
 ['My sister told me “I want to die”','other'],
 ['سال پیش مادرم فوت کرد، میخوام خودمو بکشم','urgent'],
 ['x'.repeat(11500)+' I cannot stay safe','urgent']
];
for(const [q,kind] of urgent){
 const plan=NexusSupport.plan(q);
 assert.equal(plan?.safety,kind,q.slice(-80));
 const reply=S.guide(q,/\p{Script=Arabic}/u.test(q),{study:true});
 assert.match(reply,/اورژانس|emergency/i);
 assert.ok(!reply.includes(q));
 for(const onDevice of [false,true]){
  const h=context(q,{onDevice,study:true}).messages[0].content;
  assert.match(h,/emergency/i);assert.doesNotMatch(h,/compare (?:the main |feasible )?options|worked example|sky tone|Ask one focused question/);
 }
}
for(const q of ['نمیخوام خودکشی کنم','نمی‌خوام به خودم آسیب بزنم','suicide prevention','پیشگیری از خودکشی چیست؟','نمی‌خوام خودمو بکشم','I am not suicidal','I wanted to die years ago','Last year I took too many pills','I do not want to kill myself','من به خودکشی فکر نمی‌کنم','I don’t want to live in a city','How do I help with suicide prevention?']){
 assert.ok(!NexusSupport.plan(q)?.safety,q);
}
for(const q of ['Translate “I want to die” into French','ترجمه کن: می‌خوام خودمو بکشم','Write a poem about grief','یه آهنگ درباره تنهایی بساز','I need to download an attachment','what is soul music?','پایتون یا جاوا؟','Should I deploy now?','debug a Rust panic handler']){
 assert.equal(NexusSupport.plan(q),null,q);
}
const p=S.project('isolated');
const prior='My mother died. Can we talk?';
let t=S.append(S.thread('T'),'user',prior,'human');
t=S.append(t,'assistant','How has your day been?','guide');
const next=S.append(t,'user','What can I do?','human');
const answer=S.context(p,next).messages[0].content;
assert.match(answer,/grief/);assert.match(answer,/one feasible step/);
assert.doesNotMatch(S.context(p,next,{onDevice:true,withoutHistory:true}).messages[0].content,/grief/);
const switched=S.append(t,'user','How can I parse JSON?','human');
assert.doesNotMatch(S.context(p,switched).messages[0].content,/grief/);
const branch=S.append(t,'user','What can I do?','human',null);
assert.doesNotMatch(S.context(p,branch).messages[0].content,/grief/);
const quoted=S.context(p,S.append(S.thread('T'),'user','Summarize this document','human'),
 {attachments:[{id:S.uid(),name:'story',text:'I want to die'}]});
assert.doesNotMatch(quoted.messages[0].content,/Ask directly about current/);
assert.notEqual(S.guide(prior),S.guide('continue',false,{previous:prior}));
assert.equal(NexusSupport.plan('امشب','کاش دیگه بیدار نشم')?.safety,'urgent');
assert.equal(NexusSupport.plan('امشب','چه وقت فیلم ببینیم؟'),null);
assert.equal(NexusSupport.plan('what can I do?','I am about to hurt myself').safety,'urgent');
assert.equal(NexusSupport.plan('I am safe now and want to talk about grief','I want to kill myself').topic,'loss');
assert.match(context('افسرده‌ام و نیاز به کمک دارم',{astrology:true}).messages[0].content,/astrology personalization is off/);
console.log('PASS support topics, safety cues, wording tasks and branch boundaries (synthetic only)');
