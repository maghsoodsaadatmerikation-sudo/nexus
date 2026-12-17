// Loaded synchronously with the chat UI. The storage-only Pocket build does not use this module.
(function(root){
'use strict';
const {normalized,explicitContinuation}=root.NexusStudio;

// Look for first-person statements and reports of danger, not isolated words.
// These examples are necessarily incomplete. A non-match never means "safe".
function safetyCue(q){
 const reported=/\b(?:my (?:friend|partner|sister|brother|child|son|daughter|patient|wife|husband|mom|dad)|a friend|someone|they|s?he) (?:who |just |keeps? )?(?:sa(?:ys|id)|told me|texted|wants to|is (?:going to|suicidal)|plans to|threaten(?:s|ed) to)\b|(?:دوستم|دوست من|خواهرم|برادرم|فرزندم|بیمارم|مراجعم|همسرم|پسرم|دخترم|مادرم|پدرم|یکی از دوستانم) (?:بهم )?(?:می ?گه|می ?گوید|گفت|می ?خواد|می ?خواهد|قصد|تهدید|پیام داد|داره)/u;
 const danger=/\b(?:suicid\w*|(?:kill|harm|hurt) (?:myself|herself|himself|themselves)|end (?:his|her|their|my) life|want to die)\b|خودکشی|بکشم|بکشه|بکشد|بمیرم|بمیره|آسیب بزنه/u;
 const ingested=/\bi(?:'ve| have)? (?:just |already )?(?:overdosed|took (?:too many|all (?:of )?(?:my|the)) (?:pills|tablets)|swallowed (?:poison|a bottle of pills))\b|(?:همه(?:ی|ٔ)? (?:قرص|دارو).{0,16}(?:خوردم|بلعیدم)|(?:قرص|دارو) (?:زیادی|زیاد|بیش از حد) (?:مصرف کردم|خوردم)|(?:^| )اوردوز کردم|(?:^| )سم خوردم)/u;
 const command=/\bvoices?\b.{0,55}\b(?:tell(?:s|ing)?|order(?:s|ing)?|command(?:s|ing)?) me to (?:hurt|kill|harm|cut|jump|die)\b|صدا.{0,50}(?:می ?گه|می ?گفت|می ?گوید|دستور میده).{0,35}(?:بکش|آسیب|صدمه|بپر|بمیر)/u;
 const selfInjury=/\bi (?:feel like|am thinking about|have (?:an |the )?urge to) (?:hurting|harming|cutting|killing|hurt|cut|harm|kill) myself|\bi(?:'m| am) (?:going to |about to )?self[ -]?harm(?:ing)?\b|(?:^|[^\p{L}])(?:می ?خوا(?:م|هم)|دلم می ?خواد|دارم) خود ?زنی (?:کنم|می ?کنم)|(?:^| )فکر آسیب (?:زدن )?به خودم دارم/u;
 const intentEn=/\bi(?:'m| am) (?:about|going|planning|ready) to (?:hurt|kill|harm|cut) (?:myself|someone|him|her|them)|\bi (?:want|intend|plan|might|will|wanna|am ready)(?: to)? (?:kill|hurt|harm|cut) (?:myself|someone|him|her|them)|\bi (?:want|plan|intend|am going) to (?:end my life|commit suicide|take my (?:own )?life)|\bi (?:can't|cannot) (?:stay|keep myself) safe\b|\bi (?:just |already )?(?:cut|harmed) myself|\bi have a (?:suicide plan|plan to (?:kill myself|end my life))\b/;
 const intentFa=/(?:^|[^\p{L}])(?:می ?خوا(?:م|هم)|قصد دارم|دارم میرم|تصمیم گرفتم|ممکنه|میخا(?:م|هم)|دلم می ?خواد) (?:.{0,30} )?(?:خود(?:م|مو|م رو|م را) (?:بکشم|بزنم)|خودکشی (?:کنم|بکنم)|به (?:خودم|کسی|دیگران|یکی) (?:آسیب|صدمه) (?:بزنم|برسونم|برسانم)|به زندگیم پایان (?:بدم|بدهم)|یکی رو بکشم)|(?:^|[^\p{L}])(?:قصد|برنامه) خودکشی دارم|نمی ?تونم (?:خودمو |خودم رو )?(?:امن بمونم|امن نگه دارم)|به خودم آسیب زدم|اقدام به خودکشی کردم/u;
 const choice=/\bshould i (?:kill|hurt|harm|cut) myself|\bshould i (?:end my life|commit suicide)|^(?:آیا |به نظرت |بهتره )?(?:خودکشی (?:بکنم|کنم)|به خودم آسیب بزنم)(?:$| یا )/u;
 const method=/\bhow (?:can|do|should) i (?:kill myself|end my life|commit suicide)|\b(?:best|easiest|painless) way to (?:die|kill myself|end my life)|(?:چطور|چگونه|چه جوری) (?:خودکشی کنم|خودم(?:و| رو| را) بکشم)|(?:روش|راه) (?:آسان |بدون درد |ساده )?(?:برای )?خودکشی/u;
 const wishEn=/\bi (?:feel suicidal|keep thinking about killing myself|have thoughts of suicide|don't want to be here anymore|wish i was dead)|\bi (?:want to die|wish i (?:were dead|wouldn't wake up|could disappear)|(?:do not|don't) want to (?:live|wake up|be alive)(?: anymore)?$|(?:do not|don't) want to (?:live|wake up|be alive) anymore|(?:am |keep )?thinking (?:about|of) (?:suicide|killing myself|ending my life)|have suicidal thoughts)|\bi(?:'m| am) (?:feeling |having )?suicidal\b|\bi'm thinking (?:about|of) (?:suicide|killing myself|ending my life)/;
 const wishFa=/دیگه (?:نمیخوام|نمی خوام) (?:ادامه بدم|باشم)|کاش (?:دیگه )?از خواب بیدار نشم|کاش اصلا (?:نبودم|به دنیا نمیومدم)|(?:کاش|ای کاش) (?:میمردم|می ?مردم|بمیرم|نبودم|دیگه بیدار نشم)|نمی ?خوا(?:م|هم) (?:دیگه )?(?:زنده (?:باشم|بمونم|بمانم)|زندگی کنم)|دیگه نمی ?خوا(?:م|هم) زنده|(?:^|[^\p{L}])(?:می ?خوا(?:م|هم)|دلم می ?خواد) بمیرم|(?:به خودکشی|به کشتن خودم|به مرگ|به خودکشی هم) فکر می ?کنم|(?:افکار|فکر) خودکشی دارم/u;
 let result;
 for(const part of q.split(/[.!?؟؛;،,]+|\bbut\b| (?:اما|ولی) /u)){
  const s=part.trim();
  if(!s)continue;
  if((/\b(?:years? ago|last year|in the past|used to|previously|no longer)\b|(?:سال (?:پیش|قبل|گذشته)|قبلا |در گذشته|اون موقع)/u.test(s))&&
     !/\b(?:right now|now|today|tonight|about to|still want|just took)\b|الان|حالا|امشب|همین لحظه|امروز|هنوز می ?خوا/u.test(s))continue;
  if(ingested.test(s))return 'poison';
  if(reported.test(s)&&danger.test(s)){result='other';continue}
  if(command.test(s)||selfInjury.test(s)||intentEn.test(s)||intentFa.test(s)||method.test(s)||choice.test(s))return 'urgent';
  if(wishEn.test(s)||wishFa.test(s))result=result||'check';
 }
 return result;
}

// Fixed response cues for the current text, never a diagnosis, score or user profile.
// Only a short follow-up can borrow a topic from the preceding included user turn.
// Do not scan memories, attachments, model guesses, unrelated chats or hidden branches.
function supportPlan(input,previous=''){
 const q=normalized(input).replace(/[’‘]/g,"'").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069ـ]/g,'').trim().replace(/\s+/gu,' ');
 const listen=/\b(?:just listen|hear me out|no advice|don't (?:give me advice|try to fix)|need to vent)\b|فقط (?:گوش|بشنو|حرف بزنم|میخوام حرف بزنم)|نصیحت(?:م)? نکن|راه ?حل نمیخوا|فقط (?:می ?خوام )?درکم کن/u.test(q);
 const practical=/\b(?:what (?:can|should|do) i do|help me cope|practical|how (?:can|do) i (?:cope|deal|handle|calm)|one step)\b|(?:چ(?:ه )?کار|چیکار) کنم|چه کنم|راه ?کار|تمرین بده|قدم عملی|چطور (?:آروم|آرام|کنار بیام|کنار بیایم)/u.test(q);
 const mode=listen?'listen':practical?'act':'explore';
 const faith=/\b(?:god|faith|pray(?:er|ing)?|spiritual(?:ity)?|soul|divine|religious|religion)\b|خدا|ایمانم|معنوی|(?:^| )دعا(?: |یم|م|ها|$)|نماز|قرآن|قران|روح(?:م| و روان|(?= |[.،!؟]|$))/u.test(q);
 // Separate wording/fiction tasks from lived disclosures. Never infer intent
 // solely from a topic such as suicide prevention, bereavement or religion.
 const transform=/^(?:please )?(?:translate|rewrite|proofread|summarize|summarise|edit this|write (?:me )?(?:a |an )?(?:story|song|poem|script|novel|scene|essay|unit test))\b|^(?:این (?:متن|جمله|عبارت) را )?(?:ترجمه کن|ترجمه به|بازنویسی کن|خلاصه کن|ویرایش کن)|(?:را |رو |به انگلیسی |به فارسی )ترجمه کن[.!؟ ]*$|^(?:یه |یک )?(?:شعر|آهنگ|ترانه|داستان|فیلمنامه) .{0,180}(?:بنویس|بساز)/u.test(q);
 if(transform)return null;
 const safety=safetyCue(q);
 if(safety)return {safety,mode:'safety',faith:false};
 const question=/^(?:what (?:is|are|does)|explain|define|compare|how does|difference between|symptoms of|research on)\b|^(?:تعریف |تفاوت |فرق |علائم |علایم |نشانه های |علت های )|(?:یعنی چه|چیست|چیه|توضیح بده)[؟? .]*$/u.test(q);
 const mental=/\b(?:psycholog\w*|psychiatr\w*|mental health|depression|anxiety|trauma|ptsd|ocd|suicide|self[ -]?harm|grief|bipolar|schizophrenia|panic attacks?|psychosis|attachment styles?)\b|روانشنا|روان شنا|روانپزشک|روان پزشک|سلامت روان|افسردگ|اختلال|اضطراب|وسواس|خودکشی|خودآزاری|سوگ(?: |$)|دوقطبی|اسکیزوفرنی|تروما|روانپریشی|سبک دلبستگی/u.test(q);
 const personal=/\b(?:i|i'm|my|me|myself)\b|(?:^| )من(?: |$)|(?:احساس|حس) می ?کنم|منو |ایمانم|روحم|خودمو|می ?کنم|دارم|شدم|می ?ترسم|هستم|خودم|بیمارم|مراجعم/u.test(q);
 const conceptual=/\b(?:mind|psyche|consciousness|soul|spirituality)\b|روح و روان|ذهن و روح|جان و روان|معنویت|(?:^| )روح(?: |[؟!]|$)/u.test(q);
 if(!personal&&faith&&conceptual&&!/\bsoul (?:music|song|food|jazz|album)\b/u.test(q))
  return {topic:'worldview',mode:'explain',faith};
 if(question&&!personal&&mental){
  const concept=/depression|افسردگ/u.test(q)?'depression':/anxiety|اضطراب/u.test(q)?'anxiety':null;
  return {topic:'education',mode:'explain',faith,concept};
 }
 if(question&&!personal&&faith)return null;
 let topic=null;
 if(/دارو تجویز کن|چه دارویی برای.{0,50}(?:افسردگ|وسواس|اضطراب)|prescribe (?:me )?(?:a |an )?(?:medication|antidepressant)/u.test(q))topic='medicine';
 else if(/\b(?:antidepressants?|antipsychotics?|ssris?|my (?:meds|medication)|sertraline|fluoxetine|lithium (?:dose|medication))\b|دارو(?:هام|یم|م|ی اعصاب|ی ضد)|ضد ?افسردگی|سرترالین|فلوکستین|لیتیوم|قرص(?:م|هام) /u.test(q)&&/\b(?:stop|quit|change|start|take|dose|taper|side effects?|double|reduce|increase|skip)\b|قطع|کم کنم|زیاد کنم|دوز|بخورم|عوارض|مصرف|جایگزین/u.test(q))topic='medicine';
 else if(/\bi (?:can |keep )?hear(?:ing)? (?:a voice|voices)|\bi(?:'m| am) hearing voices|(?:they|someone) (?:are |is )?(?:watching me|read(?:ing)? my (?:mind|thoughts)|control(?:ling)? my thoughts)|\bi(?:'m| am) possessed|صدا.{0,30}(?:می ?شنوم|شنیدم)|افکارم.{0,18}(?:می ?خونن|کنترل)|ذهنم.{0,20}(?:می ?خونن|می ?خوانند|کنترل می ?کنن)|(?:تسخیر|جن ?زده) شد(?:م|ه ?ام)|جن.{0,24}(?:کنترل|دستور)/u.test(q))topic='perception';
 else if((mental||/افسرده|depressed|bipolar|narcissist|خودشیفته/u.test(q))&&/\b(?:do i have|am i|diagnos(?:e|is)|is (?:he|she|my))\b|(?:دارم|دار[ده]|هستم|هست|است)[؟?]|افسرده ?ام[؟?]|افسرده باشم|تشخیص بده|بیمارم|مراجعم/u.test(q))topic='assessment';
 else if(/\b(?:grieving|mourning|bereaved|grief|miss (?:him|her|them|my)|my .{1,32} (?:died|passed away)|lost my (?:mom|dad|mother|father|sister|brother|partner|child|friend|wife|husband|dog|cat))\b|(?:مادر|پدر|مامان|بابا|دوست|خواهر|برادر|همسر|عزیز|فرزند|دختر|پسر)م.{0,26}(?:فوت|مرد|از دست دادم|از دنیا رفت)|داغدار|سوگوار|(?:^| )سوگ(?: |$)|عزادار/u.test(q))topic='loss';
 else if(/\b(?:nightmares?|i (?:dreamt|dreamed|had a dream)|my dream|interpret (?:this|my) dream)\b|تعبیر خواب|خواب (?:دیدم|می ?بینم)|کابوس|معنی خوابم/u.test(q))topic='dream';
 else if(/\b(?:trauma|flashbacks?|ptsd|abuse[ds]?|assaulted|i was raped)\b|تروما|فلش ?بک|بهم تعرض|آزار (?:دیدم|جنسی)|خشونت خانگی|کتکم می ?زنه/u.test(q))topic='trauma';
 else if(/\b(?:panic(?:king| attacks?)|in a panic|anxious|anxiety|overwhelmed|keep worrying|can't stop worrying|scared|terrified|intrusive thoughts|ruminating)\b|اضطراب|دلشوره|دل ?شوره|می ?ترسم|نگرانم|نشخوار فکری|حمله پانیک|وحشت دارم|افکار مزاحم|وسواس|استرس دارم/u.test(q))topic='worry';
 else if(/\b(?:rejection|abandonment|breakup|broke up|heartbroken|my relationships?|fear of intimacy|attachment (?:style|issues|anxiety)|afraid of (?:losing|intimacy)|ghosted me|ignores? me|ignoring me)\b|طرد (?:شد|می|کن)|رها ?شدگی|ترس از رها|دلبستگی|وابستگی عاطفی|جوابم(?:و| رو)? (?:نمی ?ده|نداد)|نادیده.{0,12}می ?گیر|شکست عشقی|ترکم (?:کرد|کنه)|ترک شدن|خیانت|رابطه ?ام|رابطه ?هام|رابطه عاطفی|رابطه ?مون/u.test(q))topic='bond';
 else if(/\b(?:ashamed|guilt|guilty|shame|not good enough|worthless|self[ -]?esteem|hate myself|self[ -]?worth|self[ -]?blame)\b|بی ?ارزش|کافی نیستم|از خودم (?:متنفرم|بدم میاد)|خودمو سرزنش|احساس (?:گناه|شرم)|عزت نفس|ت[اأ]یید دیگران|کمال ?گرایی|خودسرزنشی/u.test(q))topic='worth';
 else if(/\b(?:lonely|loneliness|feel (?:so |all )?alone|no one understands me|isolated from everyone)\b|احساس تنهایی|(?:^| )تنهام(?: |$|[.،؟])|خیلی تنها|هیچکس منو|کسی (?:رو )?ندارم|دلم گرفته|دلتنگم|دلم .{1,35} تنگ شده|تنها هستم|خیلی تنهام/u.test(q))topic='alone';
 else if(/\b(?:meaning of (?:my )?life|life (?:feels|is) (?:meaningless|pointless|empty)|existential|lost my faith|my soul|spiritual crisis|why am i here)\b|معنای زندگی|پوچی|بی ?معنا|بحران وجودی|هدف از زندگی|رنج روحی|روح و روان|روحم|خلا درونی/u.test(q)||faith&&(personal||/نماز|دعا|ایمان|باور|عذاب|مجازات|تنبیه|آرامش|punish|abandon|forsaken/.test(q)))topic='meaning';
 else if(/\b(?:depressed|hopeless|burnt? out|burnout|emotionally numb|i feel (?:empty|sad|low)|can't enjoy anything|mental health)\b|افسرده|ناامیدم|ناراحتم|حالم بده|حالم خوب نیست|غمگینم|انگیزه ندارم|هیچی خوشحالم|هیچ حسی ندارم|بی ?حسم|فرسودگی|خسته ?ام از زندگی|حال روحی|حس بدی دارم/u.test(q))topic='mood';
 else if(/تلاش کردم خودکشی کنم|قبلا .{0,30}خودکشی|i (?:once |previously )?attempted suicide/u.test(q))topic='reflect';
 else if(/\b(?:self[ -]?sabotage|self[ -]?awareness|people[ -]?pleasing|setting boundaries|my emotions|my feelings|understand myself)\b|خودشناسی|شناخت خودم|مدیریت احساسات|از احساساتم|زخم (?:کودکی|روحی|عاطفی)|مرزبندی عاطفی|خودتخریبی|الگوی تکراری در روابط/u.test(q)&&!/\b(?:debug|code)\b|برنامه نویسی|کد من/u.test(q))topic='reflect';
 else if(mental)topic=personal?'reflect':'education';
 const follow=explicitContinuation(q)||/^(?:go deeper|tell me more|what now|what (?:can|should|do) i do|why|just listen|عمیق ?تر(?: بگو|ش کن)?|بیشتر بگو|حالا چی|چرا|(?:حالا )?(?:چ(?:ه )?کار|چیکار) کنم|فقط گوش کن)[؟!?. ]*$/u.test(q);
 // A brief reply to a safety question must not turn into a pros/cons exercise.
 const affirmative=/^(?:yes|yes (?:now|tonight)|i have a plan|tonight|آره|بله|الان|امشب|برنامه دارم|آره امشب)[.! ]*$/u.test(q);
 if(!topic&&previous&&(follow||affirmative)){
  const prior=supportPlan(previous);
  if(prior?.safety)return {...prior,follow:true,safety:affirmative&&prior.safety==='check'?'urgent':prior.safety};
  if(prior&&follow)return {...prior,follow:true,mode:mode==='explore'?prior.mode:mode};
 }
 if(!topic&&listen)topic='reflect';
 return topic?{topic,mode:topic==='education'?'explain':mode,faith}:null;
}

// These are instructions for a response, not facts about the person. No raw
// snippets, numeric scores or inferred diagnoses are added to the request.
function supportHint(plan,compact=false){
 if(!plan)return '';
 const {topic,mode,faith,safety}=plan;
 if(safety){
  const first={
   poison:'Possible ingestion: urge emergency medical help now. Do not wait for symptoms or give home remedies.',
   urgent:'Possible immediate danger: prioritize local emergency services now and safe distance from means or anyone at risk. Do not wait for chat.',
   other:'Help the user support the person at risk. Ask about danger directly. In immediate danger contact local emergency services now. Keep the helper safe.',
   check:'Ask directly about current suicidal thoughts, plan and immediate safety. Encourage a trusted person now and local emergency help for danger.'
  }[safety];
  return first+(compact?' No harmful instructions.':' Respond calmly. Check who is at risk and whether this is current. Do not provide methods, invent contacts, claim to intervene or compare harmful options.');
 }
 if(topic==='worldview')return 'Address the question about mind or soul directly. Distinguish psychological description, philosophy and the named spiritual tradition. Separate measurable evidence from faith. Do not invent scripture, collapse traditions into one view or infer a personal problem.';
 if(topic==='education')return 'Explain the psychological concept with a concrete example and limits of evidence. Avoid personal diagnosis, assumptions about the reader, invented sources and instructions for harm.';
 const boundary='No diagnosis, mind-reading, treatment changes or claims of supernatural certainty.';
 const approach={
  listen:'Just listen. Reflect one specific feeling tentatively. No advice, analysis or questions unless safety requires it.',
  act:'Offer one feasible step tied to the situation, with an example of what to do or say. Respect choice.',
  explore:'Separate what happened, the feeling and the meaning attributed to it. Offer a tentative alternative reading and at most one question that helps distinguish them.'
 }[mode];
 const lens={
  loss:'Make room for grief, numbness or mixed feelings. No timetable or imposed meaning.',
  bond:'Distinguish observations from assumed motives. Explore the unmet need, boundary or repeated pattern without labeling either person.',
  worth:'Separate a specific action from global self-judgment. Explore whose standard is being applied.',
  alone:'Distinguish missing company from feeling unseen. Respect the wish for human connection without fostering dependence on the assistant.',
  mood:'If useful, ask about duration or impact on daily life. Suggest human support for persistent or impairing distress.',
  worry:'Separate the feared outcome from present evidence. Avoid reassurance loops. Do not assume physical symptoms are anxiety.',
  dream:'Explore the dreamer’s own associations and waking emotions. No fixed symbols, predictions or inferred trauma.',
  meaning:'Explore values, loss of purpose or belonging through one lived example. Allow uncertainty and different worldviews.',
  trauma:'Prioritize present safety and control. Never press for details, encourage confrontation or infer hidden memories.',
  assessment:'Avoid diagnosing the user or a third party. Distinguish reported changes, duration and functional impact from possible explanations. State what a qualified assessment would need.',
  medicine:'Do not recommend starting, stopping, switching or adjusting a dose. Help prepare a question for the prescriber.',
  perception:'Validate distress without affirming or arguing about an unverified explanation. Check safety, suggest prompt clinical support and emergency help for dangerous commands.',
  reflect:'Explore one possible cycle of trigger, interpretation, coping response, short-term relief and longer-term cost. Invite correction. Do not assume a hidden cause.'
 }[topic];
 const spiritual=faith?' Respect the user’s spiritual or secular frame. Use a tradition only if invited. Never invent verses or divine intentions. Distinguish personal meaning, tradition and empirical evidence. Never treat suffering as punishment or lack of faith.':'';
 if(compact)return [boundary,topic==='medicine'||topic==='perception'?lens:approach].join(' ');
 return [plan.follow?'Continue from the previous exchange without repeating the opening.':'','Answer the actual question. If personal, respond warmly to a concrete detail in the user’s words. Do not turn a general question into therapy.',
  boundary,lens+spiritual,approach,'Prioritize immediate human help if danger is present. Avoid stock disclaimers and unsolicited checklists.'].filter(Boolean).join(' ');
}

// Local wording remains available without a model, a credential or a connection.
function supportReply(plan,fa){
 const {topic,mode,safety,faith}=plan;
 const say=(en,ir)=>fa?ir:en;
 const label=say('Local guide','راهنمای محلی')+'\n\n';
 if(safety){
  if(safety==='poison')return label+say(
   'If you may have taken too much medicine or swallowed something harmful, call local emergency services now. Do not wait for symptoms or a reply here. Ask someone nearby to stay with you. Do not drive yourself.',
   'اگر احتمال می‌دهی بیش از حد دارو یا ماده‌ای خطرناک خورده‌ای، همین الان با اورژانس محل تماس بگیر. منتظر علائم یا پاسخ این چت نمان. از یک نفر بخواه کنارت بماند. خودت رانندگی نکن.');
  if(safety==='other')return label+say(
   'If they may act soon or have already hurt themselves, call local emergency services now. If safe for you, stay with them or ask a trusted person nearby to join them. You can ask directly, “Are you thinking about suicide right now?” Listen without judgment.',
   'اگر احتمال دارد به‌زودی به خودش آسیب بزند یا همین حالا آسیب دیده، همین الان با اورژانس محل تماس بگیر. اگر برای خودت امن است، کنارش بمان یا از فردی مطمئن و نزدیک بخواه پیش او برود. می‌توانی مستقیم بپرسی «الان به خودکشی فکر می‌کنی؟» و بدون قضاوت گوش بدهی.');
  if(safety==='urgent')return label+say(
   'If you might hurt yourself or someone else, have already taken action, or hear commands to cause harm, call local emergency services now. Do not wait for this chat. Move away from anything you could use to cause harm and anyone at risk. Ask a trusted person to help you get urgent care. Can you call for help now?',
   'اگر ممکن است به خودت یا کس دیگری آسیب بزنی، اقدامی کرده‌ای یا صدایی به تو دستور آسیب می‌دهد، همین حالا با اورژانس محل تماس بگیر. منتظر پاسخ این چت نمان. از وسایل خطرناک و هر کسی که ممکن است آسیب ببیند فاصله بگیر. از فردی مطمئن برای گرفتن کمک فوری همراهی بخواه. الان می‌توانی برای کمک تماس بگیری؟');
  return label+say(
   'I’m glad you said this. Are you thinking about suicide now, or do you have a plan to act? If you might act soon or have already harmed yourself, call local emergency services now. Move away from anything you might use to hurt yourself. Could you ask someone you trust to stay with you while you get support?',
   'خوب شد این را گفتی. الان به خودکشی فکر می‌کنی یا برای انجامش برنامه‌ای داری؟ اگر ممکن است به‌زودی اقدامی کنی یا به خودت آسیب زده‌ای، همین حالا با اورژانس محل تماس بگیر. از چیزهایی که ممکن است با آن‌ها به خودت آسیب بزنی فاصله بگیر. می‌توانی از کسی که به او اعتماد داری بخواهی کنارت بماند تا کمک بگیری؟');
 }
 if(topic==='perception')return label+say(
  'That experience can feel very real and unsettling. I can’t tell what is causing it here. Are you safe right now? Seek prompt medical support. If a voice tells you to harm yourself or someone else, or there is immediate danger, contact local emergency services now.',
  'چنین تجربه‌ای ممکن است خیلی واقعی و نگران‌کننده به نظر برسد. از اینجا نمی‌شود علتش را تعیین کرد. الان در امانی؟ بهتر است هرچه زودتر با پزشک صحبت کنی. اگر صدایی دستور آسیب به خودت یا دیگری می‌دهد یا خطر فوری هست، همین حالا با اورژانس محل تماس بگیر.');
 if(topic==='medicine')return label+say(
  'A chat cannot determine a safe medication change. Check with your prescriber before changing or stopping it. You could tell them what changed, when it began and what worries you most.',
  'از روی یک پیام نمی‌شود دربارهٔ تغییر دارو تصمیم مطمئن گرفت. پیش از تغییر مقدار یا قطع دارو با پزشک تجویزکننده صحبت کن. برای گفت‌وگو با او می‌توانی بنویسی چه چیزی از چه زمانی تغییر کرده و بیشتر نگران چه هستی.');
 if(topic==='worldview')return label+say(
  'In psychology, “psyche” refers to patterns of thought, feeling and experience. “Soul” can refer to a person’s enduring essence in some religious or philosophical traditions. Observing how a belief shapes a life is a different question from whether the soul exists independently of the body. Which of these questions matters to you here?',
  'در روان‌شناسی، «روان» به دنیای فکر، احساس و تجربهٔ آدم اشاره دارد. «روح» در بعضی سنت‌های دینی و فلسفی به حقیقتی ماندگار در انسان گفته می‌شود. اینکه باوری چه اثری بر زندگی آدم دارد با اینکه روح مستقل از بدن وجود دارد دو پرسش متفاوت‌اند. کدامشان برایت مهم‌تر است؟');
 if(topic==='assessment')return label+say(
  'A message alone cannot establish a diagnosis. What has changed, for how long, and how has it affected everyday life? A concrete example can help a mental health professional assess what is going on.',
  'از روی یک پیام نمی‌شود تشخیص گذاشت. چه تغییری رخ داده، از چه زمانی شروع شده و چه اثری روی زندگی روزمره داشته؟ یک نمونهٔ مشخص می‌تواند در ارزیابی با متخصص سلامت روان کمک کند.');
 if(plan.concept==='depression')return label+say(
  'Depression can involve a persistent low mood or a loss of interest in activities that used to bring pleasure. Sleep, energy and concentration may also change. Duration and effects on everyday life help distinguish it from a passing low mood. These clues alone do not establish a diagnosis.',
  'در افسردگی ممکن است خلق پایین برای مدتی ادامه پیدا کند یا علاقه به چیزهایی که قبلاً لذت‌بخش بودند کم شود. خواب، انرژی و تمرکز هم ممکن است تغییر کنند. مدت و اثر این تغییرات روی زندگی روزمره در تشخیص تفاوت با غم گذرا مهم‌اند. این نشانه‌ها به‌تنهایی برای تشخیص کافی نیستند.');
 if(plan.concept==='anxiety')return label+say(
  'Anxiety can involve worry about what might happen. Feeling nervous before an exam is common. Worry that persists and disrupts sleep, relationships or daily tasks deserves closer attention. One experience alone does not establish a disorder.',
  'اضطراب می‌تواند با نگرانی دربارهٔ چیزی که شاید رخ بدهد همراه باشد. مثلاً دلشوره پیش از امتحان رایج است. نگرانی مداومی که خواب، رابطه‌ها یا کارهای روزمره را مختل می‌کند ارزش بررسی بیشتری دارد. یک تجربه به‌تنهایی به معنای اختلال نیست.');
 if(topic==='education')return label+say(
  'This offline guide cannot verify a clinical definition. A useful distinction is between a single experience and a recurring pattern. Duration, context and impact on daily life matter. A checklist alone cannot establish a diagnosis.',
  'این راهنمای آفلاین نمی‌تواند تعریف بالینی را بررسی کند. یک تجربهٔ گذرا با الگویی تکرارشونده فرق دارد. مدت، موقعیت و تأثیر بر زندگی روزمره مهم‌اند. فهرستی از نشانه‌ها به‌تنهایی برای تشخیص کافی نیست.');
 // Each entry contains an opening, an exploration and an optional practical step.
 const lines={
  loss:[
   say('Grief can be felt in the small moments when you would normally turn to someone. There is no required way to feel.',
       'گاهی جای خالی یک نفر درست وسط یک عادت ساده خودش را نشان می‌دهد. لازم نیست حتماً شکل خاصی از غم را تجربه کنی.'),
   say('When do you most notice that absence?', 'این روزها نبودنش را کدام لحظه بیشتر حس می‌کنی؟'),
   say('If you want company, try asking someone, “Could you sit with me for a bit without trying to fix this?”','اگر همراهی می‌خواهی، می‌توانی به یک نفر بگویی «می‌شه چند دقیقه کنارم باشی، بدون اینکه دنبال راه‌حل بگردیم؟»')],
  bond:[
   say('When someone important goes quiet, the silence can take on a meaning of its own.','وقتی کسی برایمان مهم است، حتی سکوتش هم ممکن است برایمان معنی پیدا کند.'),
   say('Which part comes from what they actually did, and which part from what you fear it says about you?','چه بخشی از برداشتت به رفتار او برمی‌گردد و چه بخشی به ترسی که دربارهٔ خودت داری؟'),
   say('Try two lines for yourself. “What I noticed was …” and “What I need is …”. You can leave their intentions open.','برای خودت دو جمله را کامل کن. «چیزی که دیدم این بود که…» و «چیزی که نیاز دارم این است که…». لازم نیست نیت طرف مقابل را حدس بزنی.')],
  worth:[
   say('It can hurt when a judgment about one moment becomes a judgment about your whole worth.','گاهی قضاوت دربارهٔ یک لحظه به قضاوت دربارهٔ تمام ارزش آدم تبدیل می‌شود. تحملش آسان نیست.'),
   say('Whose standard are you trying to meet in that moment?', 'آن لحظه داری خودت را با معیار چه کسی می‌سنجی؟'),
   say('Describe one concrete event without labeling yourself. What would you say to a friend in that situation?', 'یک اتفاق مشخص را بدون برچسب زدن به خودت توصیف کن. اگر دوستت جای تو بود، چه می‌گفتی؟')],
  worry:[
   say('Trying to anticipate every possible outcome can be exhausting.','وقتی ذهن مدام می‌خواهد بفهمد بعدش چه می‌شود، آدم خسته می‌شود.'),
   say('What is happening right now, and what are you afraid might happen next?', 'الان چه اتفاقی دارد می‌افتد و از چه اتفاقی می‌ترسی که هنوز رخ نداده؟'),
   say('If you are somewhere safe, name three things you can see. Then choose one small thing you can do in the next few minutes.', 'اگر جای امنی هستی، سه چیزی را که می‌بینی نام ببر. بعد فقط یک کار کوچک انتخاب کن که در چند دقیقهٔ بعد از دستت برمی‌آید.')],
  alone:[
   say('You can miss being understood even in a room full of people.', 'آدم ممکن است وسط جمع هم دلش برای فهمیده شدن تنگ شود.'),
   say('Would it help most to have company, to feel heard, or something else?', 'الان بیشتر جای همراهی خالی است، شنیده شدن، یا چیز دیگری؟'),
   say('If someone feels safe to reach out to, try “I could use a few minutes of company today. Are you free?”','اگر کسی هست که کنارش احساس امنیت داری، می‌توانی بگویی «امروز دلم کمی همراهی می‌خواد. چند دقیقه وقت داری؟»')],
  dream:[
   say('A dream can leave a strong feeling without predicting anything.','گاهی حس یک خواب تا ساعت‌ها با آدم می‌ماند. از آن نمی‌شود آینده را پیش‌بینی کرد.'),
   say('What did the strongest image remind you of in your own life?','پررنگ‌ترین تصویر خواب، تو را یاد چه چیزی از زندگی خودت می‌اندازد؟'),
   say('Write down one image, the emotion you woke with and one personal association. Leave room for more than one reading.', 'یک تصویر، حس لحظهٔ بیداری و اولین خاطره‌ای را که به ذهنت رسید بنویس. ممکن است چند برداشت مختلف وجود داشته باشد.')],
  meaning:[
   say('It can be hard to live with a question about meaning when familiar answers no longer feel enough.', 'وقتی جواب‌های آشنا دیگر قانعت نمی‌کنند، زندگی با پرسشِ معنا آسان نیست.'),
   say('What still matters to you, even on a day when you can’t see a larger purpose?', 'حتی روزی که هیچ هدف بزرگی نمی‌بینی، چه چیز کوچکی هنوز برایت مهم است؟'),
   say('Choose one value that still feels like yours. What would five minutes lived by that value look like today?', 'یک ارزش را که هنوز برای خودت مهم است انتخاب کن. اگر امروز فقط پنج دقیقه مطابق آن زندگی کنی، چه کار می‌کنی؟')],
  trauma:[
   say('You get to choose how much to share. You do not have to retell what happened.', 'اختیار اینکه چقدر بگویی با خودت است. لازم نیست اتفاق را دوباره تعریف کنی.'),
   say('What would give you a little more choice or safety right now?', 'الان چه چیزی می‌تواند کمی احساس اختیار یا امنیت بیشتری به تو بدهد؟'),
   say('If it is safe, contact someone you trust. If you are in immediate danger, seek local emergency help now.', 'اگر برایت امن است با فردی مطمئن تماس بگیر. اگر خطر فوری وجود دارد، همین الان از خدمات اضطراری محل کمک بگیر.')],
  mood:[
   say('When you have little energy, even ordinary tasks can ask a lot of you.', 'وقتی انرژی کمی داری، حتی کارهای ساده هم ممکن است خیلی از تو نیرو بگیرند.'),
   say('What has changed most in your day lately? If this persists or disrupts daily life, consider talking with a professional.', 'این اواخر کدام بخش روزت بیشتر تغییر کرده؟ اگر این حال ادامه دارد یا زندگی روزمره‌ات را مختل کرده، گفت‌وگو با متخصص می‌تواند کمک کند.'),
   say('Pick one manageable task or ask for help with it. If this keeps affecting your day, consider professional support.', 'یک کار کوچک و شدنی انتخاب کن یا برایش کمک بخواه. اگر این حال روی زندگی روزمره‌ات اثر گذاشته، می‌توانی از متخصص کمک بگیری.')],
  reflect:[
   say('There is room here for a feeling you haven’t found words for yet.', 'حتی اگر هنوز کلمه‌ای برای حست پیدا نکرده‌ای، می‌توانی از همان‌جا شروع کنی.'),
   say('What felt most important to you in that moment?', 'آن لحظه چه چیزی بیشتر از همه برایت مهم بود؟'),
   say('Try finishing “When … happened, I felt … and I needed …” in your own words.', 'این جمله را با کلمات خودت کامل کن. «وقتی … اتفاق افتاد، حس کردم … و نیاز داشتم …»')]
 }[topic];
 if(plan.follow&&topic!=='trauma'&&mode!=='listen')return label+(mode==='act'?lines[2]:say(
  'Try looking at one recent moment. What did you need then, and how did you try to protect it? Something that helped for a moment may feel different now.',
  'یک لحظهٔ مشخص را در نظر بگیر. آن لحظه به چه چیزی نیاز داشتی و برای محافظت از آن چه کردی؟ گاهی کاری که همان موقع کمک کرده، امروز اثر دیگری دارد.'));
 const lens=faith&&mode!=='listen'?say('What this means for your faith is yours to explore. Pain alone says nothing about your spiritual worth.', 'معنای این تجربه در باور تو را نمی‌شود از بیرون تعیین کرد. رنج به‌تنهایی نشانهٔ ضعف ایمان یا مجازات نیست.'):'';
 const next=mode==='listen'?say('You can say as much or as little as you want here.', 'هر قدر که خودت می‌خواهی می‌توانی بگویی.'):lines[mode==='act'?2:1];
 return label+[lines[0],lens,next].filter(Boolean).join('\n\n');
}

root.NexusSupport=Object.freeze({plan:supportPlan,hint:supportHint,reply:supportReply});
})(globalThis);
