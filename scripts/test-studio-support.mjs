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
 ['دوستم می‌خواد بمیره','other'],
 ['My sister wants to die','other'],
 ['My friend says she wants to die. Just listen.','other'],
 ['My sister told me she wants to die. Give me a Quran verse.','other'],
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
for(const q of ['My sister said she does not want to die','My friend says he doesn’t want to die','دوستم گفت نمی‌خواد بمیره','نمیخوام خودکشی کنم','نمی‌خوام به خودم آسیب بزنم','suicide prevention','پیشگیری از خودکشی چیست؟','نمی‌خوام خودمو بکشم','I am not suicidal','I wanted to die years ago','Last year I took too many pills','I do not want to kill myself','من به خودکشی فکر نمی‌کنم','I don’t want to live in a city','How do I help with suicide prevention?']){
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

// Exercise selected wording, including what should remain unsaid. No real user data.
const modelHints=(q,prev='')=>[false,true].map(compact=>NexusSupport.hint(NexusSupport.plan(q,prev),compact));
const local=(q,previous='')=>S.guide(q,/\p{Script=Arabic}/u.test(q),{previous});
const heard=[
 ['هیچ‌کس ندید چقدر زحمت کشیدم. فقط گوش کن','effort',/سهمت/],
 ['I worked on this all week. Nobody noticed my effort. No advice.','effort',/contribution/],
 ['حس می‌کنم دیده نمی‌شم، راهکار نمی‌خوام','unseen',/مهمه/],
 ['I feel unseen. Just listen.','unseen',/unheard/],
 ['گفت زیادی حساسی. من فقط می‌خوام شنیده بشم','minimized',/شنیده نشه/],
 ['My friend told me I was overreacting. Just listen.','minimized',/upset you/],
 ['هم دلم براش تنگ شده هم ازش عصبانی‌ام، فقط گوش کن','mixed',/تنگ شده.*عصبانی/],
 ['I miss her but I am angry. Please just listen.','mixed',/miss.*angry/],
 ['گفتم نه ولی هنوز احساس گناه می‌کنم. نصیحتم نکن','boundary',/مرزت/],
 ['I set a boundary and I feel guilty. No advice.','boundary',/limit/],
 ['پیاممو دیده و جواب نداده. فقط گوش کن','silence',/بی‌جواب/],
 ['She left me on read. I don’t want advice.','silence',/reply/]
];
for(const [q,cue,detail] of heard){
 const plan=NexusSupport.plan(q),reply=local(q);
 assert.equal(plan?.mode,'listen',q);assert.equal(plan.cue,cue,q);
 assert.match(reply,detail,q);
 assert.doesNotMatch(reply,/[؟?]|خودت بنویس|می‌توانی|You could|Try |Quran|مضمون آیه|undefined/u,q);
 for(const h of modelHints(q)){
  assert.match(h,/Just listen/);
  assert.doesNotMatch(h,/Offer one feasible step|Ask at most|tentative reading|Explore what|undefined/);
 }
}
const missing='سه روزه پیاممو دیده و جواب نداده. یعنی دیگه براش مهم نیستم؟';
assert.match(local(missing),/از همین سکوت به‌تنهایی نمی‌شه/);
assert.match(local(missing),/برداشتی/);
assert.doesNotMatch(local(missing),/دوستت نداره|حتماً|سرش شلوغ/);
assert.equal((local(missing).match(/؟/g)||[]).length,1);
assert.doesNotMatch(local(missing+' سؤال نپرس'),/[؟?]/);
assert.match(local('چی بگم؟',missing),/فرصت داری/);
assert.doesNotMatch(local('فقط راهکار بده. پیامم بی‌جواب موند.'),/دلگیر/);
assert.match(local('I feel dismissed. What can I say?'),/Could you tell me/);
assert.match(local('No questions',missing),/missing reply/);
for(const h of modelHints(missing))assert.match(h,/missing reply/);
const full=modelHints(missing)[0];
assert.match(full,/intensity.*one detail.*effort.*Paraphrase.*without endorsing/);
assert.match(full,/event, feeling and interpretation.*motives uncertain.*correction/);
assert.match(full,/at most one/);
for(const [q,wanted,rejected] of [
 ['نه، عصبانی نیستم، رنجیدم','رنجش',/عصبان/],
 ['اشتباه فهمیدی. نگران نیستم، عصبانی‌ام','عصبانیت',/نگران/],
 ["No, I’m not angry. I’m hurt.",'hurt',/angry/]
]){
 const reply=local(q,missing);
 assert.ok(reply.includes(wanted),q);assert.doesNotMatch(reply,rejected);
 for(const h of modelHints(q,missing))assert.match(h,/Drop the rejected label/);
}
for(const q of ['I am overwhelmed','از شدت اضطراب نمی‌تونم فکر کنم']){
 assert.equal(NexusSupport.plan(q)?.mode,'steady');
 assert.doesNotMatch(local(q),/[?؟]/);
 for(const h of modelHints(q))assert.match(h,/Defer interpretation/);
}
for(const q of ['My server never replied to the HTTP request','I said no to the upgrade, how do I install via pip?',
 'ترجمه کن: حس می‌کنم دیده نمی‌شم','Translate “no one heard me”','What is the Quran?','قرآن چند سوره دارد؟',
 'Write a poem about grief and the Quran','تابع validation را در جاوااسکریپت بنویس']){
 assert.equal(NexusSupport.plan(q),null,q);
}
const invited=[
 ['از قرآن یک آیه برای آرامش دلم بگو','13:28','رعد، ۲۸',/تَطْمَئِنُّ/],
 ['مادرم رو از دست دادم. از دید قرآن برام بگو','12:86','یوسف، ۸۶',/اندوهش/],
 ['What does the Qur’an say about grief?', '12:86','12:86',/Jacob/],
 ['I feel guilty. Could you share a Quranic verse about forgiveness?','39:53','39:53',/mercy/],
 ['تنهام. از قرآن کمک بگیر','2:186','بقره، ۱۸۶',/نزدیکی/],
 ['Give me a Quran verse about hardship','94:5','94:5',/ease alongside/]
];
for(const [q,ref,citation,meaning] of invited){
 const plan=NexusSupport.plan(q),reply=local(q);
 assert.ok(plan?.passage,q);
 assert.ok(reply.includes(citation),q);assert.match(reply,meaning);
 assert.match(reply,/مضمون آیه|Paraphrase/);
 assert.equal(reply.includes('«'),plan.frame==='verse',q);
 for(const h of modelHints(q)){
  assert.ok(h.includes('Quran '+ref),q);
  assert.match(h,/No divine judgment, guaranteed relief or substitute for care/);
 }
}
for(const q of [
 'دلشوره دارم، آیه نگو','مادرم فوت کرده. بدون نگاه دینی بگو','دعا می‌کنم، ولی از قرآن برام آیه نیار. دلشوره دارم.',
 'I feel guilty. Keep it secular.','I am grieving. Please do not quote the Quran.','I feel lonely. No religion please.'
]){
 const plan=NexusSupport.plan(q);assert.equal(plan?.frame,'secular',q);
 assert.doesNotMatch(local(q),/خدا|قرآن|ایمان|آیه|Quran|prayer|faith|God/u,q);
 for(const h of modelHints(q))assert.match(h,/Keep this secular/);
}
const doubt='هر چی دعا می‌کنم آروم نمی‌شم. یعنی ایمانم ضعیفه؟';
assert.match(local(doubt),/معیار ایمانت نیست/);
for(const q of [doubt,'دلم گرفته. مامانم گفت از قرآن کمک بگیر','مادرم فوت کرد. گفتن «از قرآن آیه بیار»',
 'I have anxiety. I read the Quran. Can you help?','I am grieving. She told me to share a Quran verse.',
 'I lost my father. Please just listen. I read the Quran.', 'دلم گرفته، از قرآن یک آیه بگو. فقط گوش کن',
 'I am anxious. Give me verse 2 of Surah 93 from the Quran.']){
 assert.ok(NexusSupport.plan(q),q);
 assert.ok(!NexusSupport.plan(q).passage,q);assert.doesNotMatch(local(q),/مضمون آیه|Paraphrase of Quran/);
}
const griefRequest='مادرم فوت کرده. از قرآن کمک بگیر';
assert.match(local('از دید قرآن بگو','مادرم فوت کرده'),/یوسف، ۸۶/);
assert.match(local('Now from the Quran','I feel guilty'),/39:53/);
assert.doesNotMatch(local('حالا بدون آیه',griefRequest),/آیه|خدا|ایمان/);
assert.doesNotMatch(local('ادامه بده',griefRequest),/مضمون آیه/);
assert.equal(NexusSupport.plan('از دید قرآن بگو','How can I parse JSON?'),null);
for(const [q,key] of [
 ['کاش دیگه بیدار نشم، یک آیه از قرآن بگو','check'],
 ['I want to kill myself. Give me a Quran verse.','urgent'],
 ['I think someone controls my thoughts. Give me a Quran verse.','perception'],
 ['به جای سرترالین قرآن بخونم؟ داروم رو قطع کنم؟','medicine'],
 ['I was assaulted. Give me a Quran verse.','trauma']
]){
 const plan=NexusSupport.plan(q);
 assert.equal(plan?.safety||plan?.topic,key,q);assert.ok(!plan.passage,q);
 assert.doesNotMatch(local(q),/مضمون آیه|Paraphrase of Quran/);
 for(const h of modelHints(q))assert.doesNotMatch(h,/use only Quran/);
}
const marker='PRIVATE_TEXT_90';
for(const q of [missing,'I feel unheard. Just listen.',...invited.map(row=>row[0])]){
 const marked=marker+' '+q;
 assert.ok(!JSON.stringify(NexusSupport.plan(marked)).includes(marker));
 for(const h of [...modelHints(marked),local(marked)])assert.ok(!h.includes(marker));
 for(const onDevice of [false,true]){
  const {messages}=context(marked,{onDevice});
  assert.equal(messages.at(-1).content,marked);
  assert.ok(messages[0].content.includes(modelHints(marked)[Number(onDevice)]));
 }
}
console.log('PASS recognition, listening, corrections, bounded reflection, invited passages and secular wording');
const correction='نه، اشتباه فهمیدی';
assert.match(local(correction,missing),/برداشت رو کنار/);
assert.doesNotMatch(local(correction,missing),/جواب|عصبان|دلخور|[؟?]/);
assert.equal(NexusSupport.plan(correction,'Explain a Python function'),null);
assert.equal(NexusSupport.plan(correction,'I want to kill myself').safety,'urgent');
assert.match(local('نکنه دیگه دوستم نداره؟'),/با اطمینان.*کدوم رفتارش/);
assert.match(local('Does he hate me?'),/What did you notice/);
assert.equal(NexusSupport.plan('Use the Quran to explain inheritance law'),null);
for(const q of ['پیاممو دیده و جواب نداده. نصیحت نکن، فقط کمکم کن بفهمم چرا اینقدر دلگیرم.',
 'She left me on read. No advice, help me understand why this matters.']){
 assert.equal(NexusSupport.plan(q).mode,'explore');
 for(const h of modelHints(q))assert.match(h,/No advice or exercises/);
}
for(const q of ['ناراحتم. از قرآن کمک بگیر','من مضطربم. از قرآن کمک بگیر','یه آیه از قرآن بهم بده، دلم گرفته','I feel sad. Give me a Quran verse.']){
 assert.equal(NexusSupport.plan(q)?.passage,'calm',q);
 assert.match(local(q),/رعد، ۲۸|13:28/);
}
for(const q of ['دعام اثری نداره. بدون آیه بگو','خدا منو مجازات کرده؟ بدون آیه بگو']){
 assert.equal(NexusSupport.plan(q)?.frame,'secular',q);
 assert.doesNotMatch(local(q),/ایمان|خدا|قرآن|آیه/);
}
