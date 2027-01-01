// Loaded synchronously with the chat UI. The storage-only Pocket build does not use this module.
(function(root){
'use strict';
const {normalized,explicitContinuation}=root.NexusStudio;

// Look for first-person statements and reports of danger, not isolated words.
// These examples are necessarily incomplete. A non-match never means "safe".
function safetyCue(q){
 const reported=/\b(?:my (?:friend|partner|sister|brother|child|son|daughter|patient|wife|husband|mom|dad)|a friend|someone|they|s?he) (?:who |just |keeps? )?(?:sa(?:ys|id)|told me|texted|wants to|is (?:going to|suicidal)|plans to|threaten(?:s|ed) to)\b|(?:دوستم|دوست من|خواهرم|برادرم|فرزندم|بیمارم|مراجعم|همسرم|پسرم|دخترم|مادرم|پدرم|یکی از دوستانم) (?:بهم )?(?:می ?گه|می ?گوید|گفت|می ?خواد|می ?خواهد|قصد|تهدید|پیام داد|داره)/u;
 const danger=/\b(?:suicid\w*|(?:kill|harm|hurt) (?:myself|herself|himself|themselves)|end (?:his|her|their|my) life|wants? to die)\b|خودکشی|بکشم|بکشه|بکشد|بمیرم|بمیره|آسیب بزنه/u;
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
  // Exclude a negated death wish, without suppressing a separate danger cue.
  if(reported.test(s)&&danger.test(s.replace(/\b(?:do not|does not|don't|doesn't|never) want to die\b|نمی ?خوا(?:م|د|هد|هم) بمیر(?:م|ه|د)/gu,''))){
   result='other';continue
  }
  if(command.test(s)||selfInjury.test(s)||intentEn.test(s)||intentFa.test(s)||method.test(s)||choice.test(s))return 'urgent';
  if(wishEn.test(s)||wishFa.test(s))result=result||'check';
 }
 return result;
}

// Fixed bilingual wording only. Never copy a span from the message into a
// directive, a local response, a reference, or a persistent user preference.
const passages={
 calm:['13:28','رعد، ۲۸','أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
  'Hearts find rest in remembering God.',
  'آیه از آرام گرفتن دل‌ها با یاد خدا می‌گوید.',
  'You can tell God what still troubles you.',
  'اگر خواستی، از همان دغدغه‌ای که داری با خدا بگو.'],
 grief:['12:86','یوسف، ۸۶','إِنَّمَا أَشْكُو بَثِّي وَحُزْنِي إِلَى اللَّهِ',
  'Jacob speaks to God about his anguish and sorrow.',
  'یعقوب از رنج و اندوهش با خدا حرف می‌زند.',
  'There is room to grieve in the very act of praying.',
  'می‌شود با همان دلتنگی دعا کرد. لازم نیست اول آرام شوی.'],
 mercy:['39:53','زمر، ۵۳','لَا تَقْنَطُوا مِنْ رَحْمَةِ اللَّهِ',
  'Those who have wronged themselves are invited to keep hope in God’s mercy.',
  'کسانی که در حق خود زیاده‌روی کرده‌اند، از رحمت خدا نومید نشوند.',
  'Taking responsibility can coexist with hope.',
  'می‌شود مسئولیت اشتباه را پذیرفت و به جبران امیدوار بود.'],
 near:['2:186','بقره، ۱۸۶','فَإِنِّي قَرِيبٌ',
  'God speaks of being near and answering the one who calls.',
  'آیه از نزدیکی خدا و پاسخ او به کسی می‌گوید که صدایش می‌زند.',
  'There is room to want human company too.',
  'با این باور هم می‌شود به همراهی یک آدم نیاز داشت.'],
 ease:['94:5','شرح، ۵','فَإِنَّ مَعَ الْعُسْرِ يُسْرًا',
  'The verse speaks of ease alongside hardship.',
  'آیه از آسانی در کنار سختی می‌گوید.',
  'Even a little relief matters.',
  'کمی سبک‌تر شدنِ بار هم ارزش دارد.']
};
function spiritualFrame(q){
 // An explicit opt-out wins, including over words quoted from somebody else.
 const secularEn=/\b(?:secular|non[ -]?religious|without (?:any )?(?:religion|faith|scripture|verses?|the qur'?an)|no (?:religio\w*|verses?|scripture|spiritual\w*|qur'?an\w*)|(?:don't|do not|avoid|skip|not interested in|rather not) .{0,32}(?:religio\w*|verses?|faith|god|scripture|qur'?an\w*))\b/;
 const secularFa=/(?:بدون|نه از دید|غیر) ?(?:هیچ )?(?:نگاه |بحث |حرف |اشاره به |نقل )?(?:دین|مذهب|معنوی|آیه|قر[آا]ن|خدا)|(?:آیه|قر[آا]ن|مذهبی?|دینی?|معنوی|خدا).{0,28}(?:نیار|نگو|نده|نکن|نمی ?خوا|نخون|نخوان|نزن|نباش|استفاده ن|خوشم نمیاد|باور ندارم)|نمی ?خوا(?:م|هم).{0,24}(?:آیه|دین|مذهب|قر[آا]ن|معنوی)|سکولار/u;
 if(secularEn.test(q)||secularFa.test(q))return 'secular';
 const own=q.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu,'');
 for(const part of own.split(/[.!؟?؛;]/u)){
  if(/\b(?:told me|suggested|said|says|keeps? (?:telling|quoting)|quoted)\b|(?:گفت|می ?گه|گفته|گفتن|می ?گوید|نصیحت کرد)(?: |[،:])/u.test(part))continue;
  const named=/\b(?:qur'?an(?:ic)?|koran)\b|قر[آا]ن/u.test(part);
  const verse=/\b(?:ayah|ayat|verse)\b|(?:^| )آیه(?:ای| ای)?(?: |$|[،؟.])/u.test(part);
  if(!named&&!verse)continue;
  const en=/\b(?:(?:give|share|show|offer|suggest|quote|use|want|need|help|draw on) .{0,45}(?:qur'?an(?:ic)?|koran)|according to (?:the )?qur'?an|what (?:does|would) (?:the )?qur'?an|(?:a |the )?qur'?anic (?:view|perspective|comfort|guidance|verse|reflection)|(?:comfort|guidance|help|advice|perspective|verse|ayah) (?:in|from) (?:the )?qur'?an)\b|^(?:now )?from (?:the )?qur'?an$/;
  const fa=/(?:از (?:دید|منظر|نگاه|زبان) |با (?:کمک|الهام از) |بر اساس |طبق )قر[آا]ن|(?:از |با |در )قر[آا]ن.{0,48}(?:بگو|جواب بده|کمک بگیر|کمک کن|کمکم کن|توضیح بده|آرامش|آروم|بهتر شه|تسکین|آیه|چی|چه)|قر[آا]ن (?:چی |چه |چطور|چگونه)|نگاه قر[آا]نی|آیه(?:ای| ای)? (?:برای|درباره)|آیه.{0,40}(?:بگو|می ?خوا|بیار|بخون|بده)|^(?:حالا )?از قر[آا]ن$/u;
  if(!en.test(part.trim())&&!fa.test(part.trim()))continue;
  if(!named&&!/(?:آرامش|آروم|آرام |دلشوره|تسکین|دلتنگ|سوگ|اندوه|تنهایی|ناامید|رحمت|خدا)/u.test(q))continue;
  return verse?'verse':'quran';
 }
 return null;
}
function passageFor(topic,q){
 if(topic==='loss'||/\b(?:grief|grieving|mourning|bereavement|sorrow)\b|سوگ|داغدار|اندوه|فقدان/u.test(q))return 'grief';
 if(/\b(?:guilt|guilty|mercy|regret|forgive(?:ness)?|sinned|despair)\b|پشیمان|پشیمون|گناه|رحمت|ناامید|بخشش/u.test(q))return 'mercy';
 if(/\b(?:alone|lonely|loneliness|abandoned|forsaken)\b|تنهایی|تنهام|تنها هستم|فراموشم کرده/u.test(q))return 'near';
 if(/\b(?:hardship|adversity|difficult times)\b|سختی|دشواری/u.test(q))return 'ease';
 return 'calm';
}
function relationalCue(q){
 const miss=/دلم .{1,32} تنگ شده|دلتنگ[شت]|\bi (?:still )?miss (?:him|her|you|them|my)\b/u.test(q);
 if(miss&&/عصبانی ?(?:ام|م)|دلخورم|رنجیدم|ازش خشمگینم|\b(?:angry|hurt|mad at|resentful)\b/u.test(q)&&!/\bnot (?:angry|hurt|mad)|(?:عصبانی|دلخور) نیستم/u.test(q))return 'mixed';
 if(/(?:زحمت|تلاش|کارم|کاری که (?:من )?کردم|وقتی که گذاشتم).{0,42}(?:ندید|دیده نشد|نمی ?بین|نادیده|جدی نگرفت|به (?:نام|اسم) خودش)|(?:ندید|نمی ?بین|قدر).{0,30}(?:زحمت|تلاش)|\b(?:no one|nobody|they never) (?:even )?(?:noticed|saw|acknowledged) .{0,26}(?:work|effort|tried)|\b(?:my (?:hard work|effort|contribution) (?:went unnoticed|was ignored)|took credit for my work)\b/u.test(q))return 'effort';
 if(/(?:گفت|می ?گن|می ?گه|گفتن).{0,30}(?:زیادی حساسی|خیلی حساسی|بزرگش می ?کنی|الکی ناراحتی)|\b(?:called me too sensitive|told me (?:i was|i'm) (?:overreacting|too sensitive))\b/u.test(q))return 'minimized';
 if(/دیده نمی ?ش(?:م|وم)|دیده نشدم|حرف(?:م|ام)(?:و| رو| را)? (?:جدی نمی ?گیر|جدی نگرفت|نمی ?شنو|نشنید)|(?:هیچ ?کس|کسی) (?:منو|من رو|من را|حرفمو) (?:نمی ?فهم|درک نمی ?کن|نمی ?شنو)|کسی (?:به )?حرف(?:ام|م) گوش نمی ?ده|احساسم(?:و| رو| را)? (?:نادیده|جدی نگرفت)|\bi feel (?:so |completely )?(?:invisible|unseen|unheard|dismissed|invalidated)|\b(?:dismissed my feelings|no one (?:listens to|hears|takes) me|nobody listens to me)\b/u.test(q))return 'unseen';
 if(/(?:حد و مرز|مرزم|مرزهام).{0,18}(?:رعایت نکرد|نادیده گرفت|محترم نشمرد)|گفتم نه(?:[،,.! ]|$)|نه گفتم|\b(?:i said no(?! to (?:the |an? )?(?:upgrade|update|install|prompt|dialog))|ignored my boundar(?:y|ies)|i set a boundary)\b/u.test(q))return 'boundary';
 if(/جوابم(?:و| رو| را)? (?:نمی ?ده|نداد)|(?:پیام|مسیج|پیغام)م.{0,42}(?:(?:جواب|پاسخ) (?:نمی ?ده|نداد)|بی ?جواب|بی ?پاسخ)|سین (?:کرد|زده).{0,18}جواب نداده|\b(?:left me on read|ghosted me|(?:didn't|hasn't|haven't|won't|never|did not) (?:repl(?:y|ied)|respond(?:ed)?|text(?:ed)? back|answer(?:ed)? my (?:message|text)))\b/u.test(q))return 'silence';
 if(/(?:یعنی|نکنه|فکر می ?کنم|حس می ?کنم).{0,26}(?:دوستم نداره|ازم متنفره|براش مهم نیستم|از قصد این کارو کرد)|\b(?:does (?:she|he)|do they) (?:even )?(?:hate me|love me|still care about me)|\bi (?:think|fear) (?:she|he|they) (?:hates? me|do(?:es)?n't care about me)\b/u.test(q))return 'motive';
 if(/(?:دعا|نماز|ذکر|قر[آا]ن).{0,55}(?:اثری نداره|آر[او]م (?:نمی|نیست)|آرامش ندارم|حالم بهتر نمی|هنوز (?:مضطرب|دلشوره|نگران)|ایمانم ضعیف)|(?:ایمانم ضعیف|ضعف ایمان)|\b(?:i pray.{0,40}(?:still|anxious|no peace)|my faith (?:is )?(?:too )?weak)\b/u.test(q))return 'doubt';
 return null;
}
// Only reflect a feeling the speaker actually named. Drop rejected labels.
const feelings={
 hurt:[/دلخورم|رنجیدم|دلم شکست|دلم گرفته از|بهم برخورد|\bi(?:'m| am| feel) (?:just |so )?hurt\b/u,'hurt','رنجش'],
 angry:[/عصبانی ?(?:ام|م)(?![\p{L}])|خشمگینم|حرصم گرفته|\bi(?:'m| am| feel) (?:so |really )?(?:angry|mad|furious)\b/u,'anger','عصبانیت'],
 sad:[/غمگینم|ناراحتم|غصه دارم|\bi(?:'m| am| feel) (?:really |so |just )?sad\b/u,'sadness','ناراحتی'],
 anxious:[/دل ?شوره دارم|مضطربم|نگرانم|\bi(?:'m| am| feel) (?:so |really )?(?:anxious|worried)\b/u,'worry','نگرانی'],
 ashamed:[/خجالت می ?کشم|شرمنده ?ام|احساس شرم می ?کنم|\bi(?:'m| am| feel) (?:so |really )?ashamed\b/u,'shame','شرم']
};
function namedFeeling(q){
 const words=q.replace(/\b(?:i'm not|i am not|i don't feel|i never said i was) [a-z ]{1,20}(?=[,.!?]|$)|(?:نگران|غمگین|عصبانی|دلخور|ناراحت|مضطرب) نیستم|(?:اینکه|این که) (?:من )?(?:نگرانم|غمگینم|عصبانیم|دلخورم|ناراحتم) (?:درست نیست|اشتباهه)/gu,' ');
 return Object.keys(feelings).find(key=>feelings[key][0].test(words))||null;
}

// Fixed response cues for the current text, never a diagnosis, score or user profile.
// Only a short follow-up can borrow a topic from the preceding included user turn.
// Do not scan memories, attachments, model guesses, unrelated chats or hidden branches.
// Narrow, reviewed educational cards. Match questions, not disclosures or medication requests.
// Only a short unambiguous treatment question may reuse the immediately preceding topic.
function clinicalQuestion(q,previous=''){
 const clean=s=>normalized(s).trim().replace(/\s+/gu,' ').replace(/[؟?! .]+$/u,'');
 const text=clean(q);
 const depression='(?:depression|افسردگی)';
 const sad='(?:passing sadness|temporary sadness|transient sadness|low mood|غم ?گذرا|غم ?موقت|خلق پایین گذرا)';
 const mania='(?:mania|شیدایی|مانیا)';
 const topic=text.match(new RegExp('^(?:'+depression+'|'+mania+') (?:بدتره|بدتر است|خطرناک ?تره|خطرناک ?تر است) یا (?:'+depression+'|'+mania+')$','u'));
 if(topic&&new RegExp(depression,'u').test(text)&&new RegExp(mania,'u').test(text)||
   /^(?:which is (?:worse|more serious|more dangerous),? (?:depression or mania|mania or depression)|(?:is )?depression (?:worse|more serious|more dangerous) than mania|(?:is )?mania (?:worse|more serious|more dangerous) than depression|(?:فرق|تفاوت) (?:افسردگی و (?:شیدایی|مانیا)|(?:شیدایی|مانیا) و افسردگی)|(?:what is the )?difference between (?:depression and mania|mania and depression))$/u.test(text))
  return 'mood-comparison';
 const treatmentOf=(name)=>new RegExp('^(?:(?:درمان|راه درمان) '+name+' (?:چی(?:ه|ست)|چطور(?:ه| است)|چگونه است)|'+name+' (?:چگونه|چطور|چه جوری) (?:درمان می ?(?:شه|شود)|بهتر می ?(?:شه|شود))|'+name+' را (?:چگونه|چطور) درمان می ?کنند|(?:how is|how do you treat) '+name+'(?: treated)?|(?:what is (?:the )?|what are (?:the )?)?treatments? (?:for|of) '+name+'|how (?:can|does) '+name+' (?:be treated|improve))$','u').test(text);
 if(treatmentOf(depression))return 'depression-treatment';
 if(treatmentOf(sad))return 'sadness-care';
 if(previous&&/^(?:درمانش (?:چیه|چیست|چگونه است)|چگونه درمان می ?(?:شه|شود)|چطور درمان می ?(?:شه|شود)|how is it treated|what is its treatment|what about treatment)$/u.test(text)){
  const prior=clean(previous);
  // A comparison refers to two topics: ask which one rather than choosing.
  const priorCard=clinicalQuestion(prior);
  if(priorCard==='mood-comparison')return 'clarify-mood-treatment';
  if(priorCard==='depression-treatment'||/^(?:افسردگی (?:چیه|چیست)|what is depression|define depression)$/u.test(prior))return 'depression-treatment';
  if(priorCard==='sadness-care'||/^(?:غم ?گذرا (?:چیه|چیست)|what is (?:passing sadness|temporary sadness|low mood))$/u.test(prior))return 'sadness-care';
 }
 return null;
}

function supportPlan(input,previous=''){
 const q=normalized(input).replace(/[’‘]/g,"'").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069ـ]/g,'').trim().replace(/\s+/gu,' ');
 // Separate wording/fiction tasks from lived disclosures. Never infer intent
 // solely from a topic such as suicide prevention, bereavement or religion.
 const transform=/^(?:please )?(?:translate|rewrite|proofread|summarize|summarise|edit this|write (?:me )?(?:a |an )?(?:story|song|poem|script|novel|scene|essay|unit test))\b|^(?:این (?:متن|جمله|عبارت) را )?(?:ترجمه کن|ترجمه به|بازنویسی کن|خلاصه کن|ویرایش کن)|(?:را |رو |به انگلیسی |به فارسی )ترجمه کن[.!؟ ]*$|^(?:یه |یک )?(?:شعر|آهنگ|ترانه|داستان|فیلمنامه) .{0,180}(?:بنویس|بساز)/u.test(q);
 if(transform)return null;
 const safety=safetyCue(q);
 if(safety)return {safety,mode:'safety',faith:false};
 const clinical=clinicalQuestion(q,previous);
 if(clinical)return {topic:'education',mode:'explain',faith:false,concept:clinical};
 const listen=/\b(?:just (?:listen|hear me|let me talk)|(?:only |just )?(?:want|need) to be heard|hear me out|no advice|don't (?:give me advice|try to fix|want (?:any )?advice)|need to vent)\b|فقط (?:گوش|بشنو|حرف بزنم|می ?خوا(?:م|هم) (?:حرف بزنم|شنیده ب?ش|درد ?دل کنم|درکم کنی|گوش بدی))|نصیحت(?:م)? نکن|(?:نصیحت|راه ?حل|راه ?کار) نمی ?خوا|(?:راه ?حل|راه ?کار) نده|فقط درکم کن|نمی ?خوا(?:م|هم) (?:که )?(?:راه ?حل|راه ?کار|نصیحت)|فقط .{0,20}حرف(?:مو|امو|م رو|م را) (?:گوش|بشنو)/u.test(q);
 const practical=/\b(?:what (?:can|should|do) i (?:do|say|write)|help me cope|practical|how (?:can|do) i (?:cope|deal|handle|calm|respond)|one step)\b|(?:چ(?:ه |ی )?کار|چیکار) کنم|چه کنم|راه ?کار|تمرین بده|قدم عملی|چطور (?:آروم|آرام|کنار بیام|کنار بیایم)|چی (?:بگم|بنویسم|جواب بدم)/u.test(q);
 const frame=spiritualFrame(q),invited=frame==='verse'||frame==='quran';
 const faith=frame!=='secular'&&(/\b(?:god|faith|pray(?:er|ing)?|spiritual(?:ity)?|soul|divine|religious|religion|qur'?an(?:ic)?)\b|خدا|ایمانم|معنوی|(?:^| )دعا(?: |یم|م|ها|$)|نماز|قر[آا]ن|روح(?:م| و روان|(?= |[.،!؟]|$))/u.test(q)||invited);
 const feeling=namedFeeling(q);
 // A silent server or a declined upgrade is not evidence about a relationship.
 const technical=/\b(?:http|api|server|endpoint|webhook|npm|pip|compiler|unit test|regex|javascript|python)\b|پایتون|سرور|برنامه نویسی|کد جاوا/u.test(q);
 const cue=technical&&!feeling?null:relationalCue(q);
 const repair=/\b(?:you (?:misunderstood|got (?:me|it) wrong)|that's not (?:it|what i meant)|no[, ]+i(?:'m| am) not|i'm not .{1,20}[, ]+i'm)\b|اشتباه (?:فهمیدی|برداشت کردی)|منظورم (?:این|اون|آن) نبود|درست نفهمیدی|نه[،, ]+.{0,30}نیستم|(?:عصبانی|ناراحت|نگران|غمگین) نیستم[،, ]/u.test(q);
 const quiet=/\b(?:no questions|don't ask(?: me)? questions)\b|س[وؤ]ال نپرس|چیزی نپرس/u.test(q);
 const direct=/\b(?:skip the empathy|no (?:sympathy|empathy)|just (?:answer|give me a step))\b|(?:همدلی|دلداری) (?:نکن|نمی ?خوام)|فقط (?:جواب|راه ?کار|راه ?حل) (?:بده|بگو)/u.test(q);
 const flooded=/\bi(?:'m| am| feel) (?:so |too )?(?:overwhelmed|panicking)|\bi can't think (?:straight|clearly)\b|از (?:شدت )?(?:استرس|اضطراب|ترس).{0,30}(?:فکر نمی ?تونم|نمی ?تونم فکر|قفل کردم)|دارم از (?:ترس|اضطراب|استرس) (?:می ?میرم|می ?لرزم)|ذهنم قفل کرده/u.test(q);
 const reflectOnly=listen&&/\b(?:help me understand|explore this with me|help me make sense)\b|کمکم کن (?:بفهمم|درک کنم)|می ?خوام بفهمم|با هم بررسی کنیم/u.test(q)&&!/\bjust listen\b|فقط گوش/u.test(q);
 const mode=listen&&!reflectOnly?'listen':flooded&&!practical?'steady':practical&&!reflectOnly?'act':'explore';
 const question=/^(?:what (?:is|are|does)|explain|define|compare|how does|difference between|symptoms of|research on)\b|^(?:تعریف |تفاوت |فرق |علائم |علایم |نشانه های |علت های )|(?:یعنی چه|چیست|چیه|توضیح بده)[؟? .]*$/u.test(q);
 const mental=/\b(?:psycholog\w*|psychiatr\w*|mental health|depression|anxiety|trauma|ptsd|ocd|suicide|self[ -]?harm|grief|bipolar|schizophrenia|panic attacks?|psychosis|attachment styles?)\b|روانشنا|روان شنا|روانپزشک|روان پزشک|سلامت روان|افسردگ|اختلال|اضطراب|وسواس|خودکشی|خودآزاری|سوگ(?: |$)|دوقطبی|اسکیزوفرنی|تروما|روانپریشی|سبک دلبستگی/u.test(q);
 const personal=!!(cue||feeling||listen||flooded)||/\b(?:i|i'm|my|me|myself)\b|(?:^| )من(?: |$)|(?:احساس|حس) می ?کنم|منو |ایمانم|روحم|خودمو|می ?کنم|دارم|شدم|می ?ترسم|هستم|خودم|بیمارم|مراجعم/u.test(q);
 const conceptual=/\b(?:mind|psyche|consciousness|soul|spirituality)\b|روح و روان|ذهن و روح|جان و روان|معنویت|(?:^| )روح(?: |[؟!]|$)/u.test(q);
 if(!personal&&faith&&conceptual&&!/\bsoul (?:music|song|food|jazz|album)\b/u.test(q))
  return {topic:'worldview',mode:'explain',faith};
 const comfort=!!(feeling||flooded)||/دلم گرفته|دلش می ?گیره|خودشناسی|understand myself|آرامش|آروم|آرام |آرامم|دلشوره|نگرانی|ترس|اضطراب|دلتنگ|تسکین|سوگ|اندوه|غم|تنهایی|ناامید|رحمت|گناه|سختی|دشواری|\b(?:calm|peace|comfort|anxiety|grief|sorrow|fear|hardship|guilt|mercy|loneliness|despair|worry|mourning)\b/u.test(q);
 if(question&&!personal&&mental&&!(invited&&comfort)){
  const concept=/depression|افسردگ/u.test(q)?'depression':/anxiety|اضطراب/u.test(q)?'anxiety':null;
  return {topic:'education',mode:'explain',faith,concept};
 }
 if(question&&!personal&&faith&&!(invited&&comfort))return null;
 let topic=null;
 if(/دارو تجویز کن|چه دارویی برای.{0,50}(?:افسردگ|وسواس|اضطراب)|prescribe (?:me )?(?:a |an )?(?:medication|antidepressant)/u.test(q))topic='medicine';
 else if(/\b(?:antidepressants?|antipsychotics?|ssris?|my (?:meds|medication)|sertraline|fluoxetine|lithium (?:dose|medication))\b|دارو(?:هام|یم|م|ی اعصاب|ی ضد)|ضد ?افسردگی|سرترالین|فلوکستین|لیتیوم|قرص(?:م|هام) /u.test(q)&&/\b(?:stop|quit|change|start|take|dose|taper|side effects?|double|reduce|increase|skip)\b|قطع|کم کنم|زیاد کنم|دوز|بخورم|عوارض|مصرف|جایگزین/u.test(q))topic='medicine';
 else if(/\bi (?:can |keep )?hear(?:ing)? (?:a voice|voices)|\bi(?:'m| am) hearing voices|(?:they|someone) (?:are |is )?(?:watching me|read(?:ing)? my (?:mind|thoughts)|control(?:s|ling)? my thoughts)|\bi(?:'m| am) possessed|صدا.{0,30}(?:می ?شنوم|شنیدم)|افکارم.{0,18}(?:می ?خونن|کنترل)|ذهنم.{0,20}(?:می ?خونن|می ?خوانند|کنترل می ?کنن)|(?:تسخیر|جن ?زده) شد(?:م|ه ?ام)|جن.{0,24}(?:کنترل|دستور)/u.test(q))topic='perception';
 else if((mental||/افسرده|depressed|bipolar|narcissist|خودشیفته/u.test(q))&&/\b(?:do i have|am i|diagnos(?:e|is)|is (?:he|she|my))\b|(?:دارم|دار[ده]|هستم|هست|است)[؟?]|افسرده ?ام[؟?]|افسرده باشم|تشخیص بده|بیمارم|مراجعم/u.test(q))topic='assessment';
 else if(/\b(?:grieving|mourning|bereaved|grief|miss (?:him|her|them|my)|my .{1,32} (?:died|passed away)|lost my (?:mom|dad|mother|father|sister|brother|partner|child|friend|wife|husband|dog|cat))\b|(?:مادر|پدر|مامان|بابا|دوست|خواهر|برادر|همسر|عزیز|فرزند|دختر|پسر)م.{0,26}(?:فوت|مرد|از دست دادم|از دنیا رفت)|داغدار|سوگوار|(?:^| )سوگ(?: |$)|عزادار/u.test(q))topic='loss';
 else if(/\b(?:nightmares?|i (?:dreamt|dreamed|had a dream)|my dream|interpret (?:this|my) dream)\b|تعبیر خواب|خواب (?:دیدم|می ?بینم)|کابوس|معنی خوابم/u.test(q))topic='dream';
 else if(/\b(?:trauma|flashbacks?|ptsd|abuse[ds]?|assaulted|i was raped)\b|تروما|فلش ?بک|بهم تعرض|آزار (?:دیدم|جنسی)|خشونت خانگی|کتکم می ?زنه/u.test(q))topic='trauma';
 else if(cue==='mixed'||cue==='silence'||cue==='boundary'||cue==='motive')topic='bond';
 else if(cue==='effort'||cue==='unseen'||cue==='minimized')topic='recognition';
 else if(/\b(?:panic(?:king| attacks?)|in a panic|anxious|anxiety|overwhelmed|keep worrying|can't stop worrying|scared|terrified|intrusive thoughts|ruminating)\b|اضطراب|دلشوره|دل ?شوره|می ?ترسم|نگرانم|نشخوار فکری|حمله پانیک|وحشت دارم|افکار مزاحم|وسواس|استرس دارم/u.test(q))topic='worry';
 else if(/\b(?:rejection|abandonment|breakup|broke up|heartbroken|my relationships?|fear of intimacy|attachment (?:style|issues|anxiety)|afraid of (?:losing|intimacy)|ghosted me|ignores? me|ignoring me)\b|طرد (?:شد|می|کن)|رها ?شدگی|ترس از رها|دلبستگی|وابستگی عاطفی|جوابم(?:و| رو)? (?:نمی ?ده|نداد)|نادیده.{0,12}می ?گیر|شکست عشقی|ترکم (?:کرد|کنه)|ترک شدن|خیانت|رابطه ?ام|رابطه ?هام|رابطه عاطفی|رابطه ?مون/u.test(q))topic='bond';
 else if(/\b(?:ashamed|guilt|guilty|shame|not good enough|worthless|self[ -]?esteem|hate myself|self[ -]?worth|self[ -]?blame)\b|بی ?ارزش|کافی نیستم|از خودم (?:متنفرم|بدم میاد)|خودمو سرزنش|احساس (?:گناه|شرم)|عزت نفس|ت[اأ]یید دیگران|کمال ?گرایی|خودسرزنشی/u.test(q))topic='worth';
 else if(/\b(?:lonely|loneliness|feel (?:so |all )?alone|no one understands me|isolated from everyone)\b|احساس تنهایی|(?:^| )تنهام(?: |$|[.،؟])|خیلی تنها|هیچکس منو|کسی (?:رو )?ندارم|دلم گرفته|دلتنگم|دلم .{1,35} تنگ شده|تنها هستم|خیلی تنهام/u.test(q))topic='alone';
 else if(/\b(?:meaning of (?:my )?life|life (?:feels|is) (?:meaningless|pointless|empty)|existential|lost my faith|my soul|spiritual crisis|why am i here)\b|معنای زندگی|پوچی|بی ?معنا|بحران وجودی|هدف از زندگی|رنج روحی|روح و روان|روحم|خلا درونی/u.test(q)||faith&&(personal||/نماز|دعا|ایمان|باور|عذاب|مجازات|تنبیه|آرامش|punish|abandon|forsaken/.test(q)))topic='meaning';
 else if(/\b(?:depressed|hopeless|burnt? out|burnout|emotionally numb|i feel (?:empty|sad|low)|can't enjoy anything|mental health)\b|افسرده|ناامیدم|ناراحتم|حالم بده|حالم خوب نیست|غمگینم|انگیزه ندارم|هیچی خوشحالم|هیچ حسی ندارم|بی ?حسم|فرسودگی|خسته ?ام از زندگی|حال روحی|حس بدی دارم/u.test(q))topic='mood';
 else if(/تلاش کردم خودکشی کنم|قبلا .{0,30}خودکشی|i (?:once |previously )?attempted suicide/u.test(q))topic='reflect';
 else if(/\b(?:self[ -]?sabotage|self[ -]?awareness|people[ -]?pleasing|setting boundaries|my emotions|my feelings|understand myself)\b|خودشناسی|شناخت خودم|مدیریت احساسات|از احساساتم|زخم (?:کودکی|روحی|عاطفی)|مرزبندی عاطفی|خودتخریبی|الگوی تکراری در روابط/u.test(q)&&!/\b(?:debug|code)\b|برنامه نویسی|کد من/u.test(q))topic='reflect';
 else if(feeling||flooded||cue==='doubt')topic='mood';
 else if(/خدا.{0,18}(?:مجازات|تنبیه)|god.{0,12}punish/u.test(q))topic='meaning';
 else if(mental)topic=personal?'reflect':'education';
 const revise=/^(?:(?:نه[،, ]+)?(?:اشتباه فهمیدی|منظورم این نبود|درست نفهمیدی)|(?:no[, ]+)?(?:you misunderstood|that's not what i meant|you got me wrong))[.!؟? ]*$/u.test(q);
 const follow=revise||explicitContinuation(q)||/^(?:go deeper|tell me more|what now|what (?:can|should|do) i (?:do|say)|why|just listen|no advice|no questions|(?:now )?(?:without religion|no religion|keep it secular|from the qur'?an|a qur'?anic perspective)|عمیق ?تر(?: بگو|ش کن)?|بیشتر بگو|حالا چی|چرا|(?:حالا )?(?:(?:چ(?:ه |ی )?کار|چیکار) کنم|چی بگم|(?:از (?:دید |نگاه |منظر )?|با کمک )قر[آا]ن(?: بگو)?|بدون (?:آیه|دین|مذهب|نگاه دینی)(?: بگو)?|آیه نگو)|فقط گوش کن|س[وؤ]ال نپرس|نصیحت نکن)[؟!?. ]*$/u.test(q);
 // A brief reply to a safety question must not turn into a pros/cons exercise.
 const affirmative=/^(?:yes|yes (?:now|tonight)|i have a plan|tonight|آره|بله|الان|امشب|برنامه دارم|آره امشب)[.! ]*$/u.test(q);
 if(previous&&(follow||affirmative)){
  const prior=supportPlan(previous);
  if(prior?.safety)return {...prior,follow:true,safety:affirmative&&prior.safety==='check'?'urgent':prior.safety};
  if(prior&&follow){
   if(revise&&!['education','worldview','assessment','medicine','perception','trauma'].includes(prior.topic))
    return {topic:'reflect',mode:'listen',faith:false,follow:true,repair:true};
   if(['education','worldview'].includes(prior.topic))return listen?{topic:'reflect',mode,faith:false,follow:true}:{...prior,follow:true};
   // A previous invitation cannot authorize another verse. Renew only on request.
   return describe({...prior,follow:true,repair:false,quiet,direct,reflectOnly:false,
    mode:mode==='explore'?(invited?'explore':prior.mode):mode,
    faith:frame!=='secular'&&(invited||prior.faith),frame:frame||(prior.frame==='secular'?'secular':null)},q,prior.theme);
  }
 }
 if(!topic&&invited&&comfort)topic='meaning';
 if(topic==='meaning'&&invited&&!comfort&&!cue&&!listen&&!/مجازات|تنبیه|punish/u.test(q))return null;
 if(!topic&&listen)topic='reflect';
 if(!topic)return null;
 if(topic==='education')return {topic,mode:'explain',faith};
 return describe({topic,mode,faith,frame,cue,feeling,repair,quiet,direct,reflectOnly},q);
}
function describe(plan,q,priorTheme){
 const {mode,topic,frame}=plan;
 const requested=frame==='verse'||frame==='quran';
 const clinical=['perception','medicine','assessment','trauma'].includes(topic);
 // Protect clinical guidance and requests simply to be heard. No guessed
 // scripture for requests naming a specific chapter or numbered passage.
 const theme=priorTheme||passageFor(topic,q);
 const passage=requested&&!clinical&&mode!=='listen'&&!/(?:سوره|آیه ?[۰-۹٠-٩0-9]|\b(?:surah?|chapter|verse \d)|\d+:\d+)/u.test(q)
  ?theme:null;
 const selfBlame=plan.faith&&/ضعف ایمان|ایمانم ضعیف|مجازات|تنبیه|punish|weak faith|faith (?:is )?weak/u.test(q);
 return {...plan,passage,theme,selfBlame};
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
 const {cue,direct,quiet,repair,follow,passage,frame}=plan;
 const boundary='No diagnosis, mind-reading, treatment changes or supernatural certainty.';
 const clinical={
  trauma:'Prioritize safety and choice. Never press for details, infer memories or urge confrontation.',
  assessment:'Avoid diagnosing anyone. Distinguish reported changes, duration and impact from possible explanations. State limits of assessment by chat.',
  medicine:'Do not recommend starting, stopping, switching or adjusting a dose. Refer medication decisions to the prescriber.',
  perception:'Validate distress without affirming or arguing about an unverified explanation. Check safety, suggest prompt clinical support and emergency help for dangerous commands.'
 }[topic];
 const lens={
  loss:'Leave space for grief, numbness or mixed feelings. No timetable or imposed meaning.',
  bond:'A feeling can make sense while the other person’s motives stay unknown. Never excuse harm or dismiss a pattern.',
  recognition:'Notice exactly what went unheard or unacknowledged, without flattering or taking sides.',
  worth:'Separate the specific act from global self-judgment. Preserve accountability without shame.',
  alone:'Distinguish missing company from feeling unseen. Respect the wish for human contact without fostering dependence.',
  mood:mode==='listen'?'Allow mixed feelings.':'Suggest human support if distress persists or impairs daily life.',
  worry:'Separate present evidence from feared outcomes. Avoid reassurance loops. Do not assume physical symptoms are anxiety.',
  dream:'Stay with the dreamer’s own associations. No fixed symbols, predictions or inferred trauma.',
  meaning:'Respect uncertainty, values and different worldviews. Do not assign a purpose to suffering.',
  reflect:'Stay with one lived moment. Do not infer hidden causes.'
 }[topic];
 const focus=frame==='secular'&&cue==='doubt'?null:{
  minimized:'Notice the dismissal without judging their reaction.',
  mixed:'Allow both feelings toward the same person.',
  motive:'No assumptions of love, rejection or intent.',
  silence:'Separate a missing reply from what it might mean. Do not invent an excuse.',
  boundary:'Respect the stated limit even if the person also feels guilty.',
  effort:'Name the specific effort or contribution that mattered.',
  unseen:'Make space for what the person wanted someone to hear.',
  doubt:'Distress is no measure of faith.'
 }[cue];
 let spiritual=frame==='secular'?'Keep this secular. No religious references.':
  faith?'Respect their own beliefs. Never invent verses or divine intentions. No preaching, blame or promises. No scripture unless explicitly requested now.':'';
 if(passage){
  const [ref,,arabic,meaning]=passages[passage];
  spiritual='If relevant, use only Quran '+ref+'. '+meaning+' '+
   (frame==='verse'?'Mark this exact excerpt separately from your reflection «'+arabic+'».':'Identify this as a paraphrase.')+
   ' No divine judgment, guaranteed relief or substitute for care.';
 }
 const style=direct?'Answer directly. Skip emotional preambles.':
  'Match their register and intensity. Choose one detail, e.g. effort, value, boundary or need. Paraphrase briefly. Validate a feeling in context without endorsing conclusions. No stock empathy, flattery or feigned intimacy.';
 const correction=repair?'Accept correction. Drop the rejected label. Use only their new wording.':'';
 const restraint=plan.reflectOnly?'Help them explore what this meant. No advice or exercises.':'';
 const approach={
  listen:'Just listen. One or two sentences. No advice, analysis, scripture or questions unless safety requires it.',
  steady:'Keep it short and steady. Reduce pressure. Defer interpretation, decisions and questions.',
  act:'Offer one feasible step tied to the situation, with an example of what to do or say. Leave the choice to them.',
  explore:passage?'Connect the passage to the question gently. Do not assume the question is personal.':
   'Separate event, feeling and interpretation. Offer another reading only if useful. Keep motives uncertain. Invite correction. Respect their judgment.'
 }[mode];
 const ask=quiet?'No questions unless necessary for safety.':mode==='explore'&&!passage&&!repair?'Ask at most one useful question, only if it would clarify.':'';
 if(compact){
  const brief=direct?'Answer directly.':repair?correction:'Reflect one detail gently. Validate feelings, leave conclusions open. Respect choice.';
  const step={listen:approach,steady:approach,act:'Give one optional step.',explore:passage?'':'Keep interpretations tentative.'}[mode];
  return [boundary,brief,clinical||focus,step,restraint,quiet?ask:'',spiritual].filter(Boolean).join(' ');
 }
 return [follow?'Continue without repeating the opening.':'','Answer the actual request. Do not turn a general question into therapy.',
  boundary,style,correction,clinical||lens,clinical?'':focus,approach,restraint,ask,spiritual,
  'Immediate safety takes priority.'].filter(Boolean).join(' ');
}

// Fixed reflections use only bounded cues. The full message stays in the user turn.
function personalReply(plan,say,lines){
 const {mode,topic,faith,cue,feeling,follow,quiet,direct,repair,passage,frame}=plan;
 const listening=mode==='listen',acting=mode==='act';
 if(passage){
  const [ref,ir,arabic,en,fa,readEn,readFa]=passages[passage];
  const source=frame==='verse'?say('Quran '+ref+' (excerpt)','بخشی از آیهٔ '+ir)+'\n«'+arabic+'»\n':'';
  const meaning=say('Paraphrase of Quran '+ref+' — '+en,'مضمون آیهٔ '+ir+' — '+fa);
  return [source+meaning,direct?'':say(readEn,readFa)].filter(Boolean).join('\n\n');
 }
 const feelingName=feeling&&say(feelings[feeling][1],feelings[feeling][2]);
 if(repair&&follow&&!feelingName)return say('I misunderstood. I’ll set that interpretation aside.',
  'اشتباه فهمیدم. اون برداشت رو کنار می‌ذارم. اگه خواستی، به زبون خودت ادامه بده.');
 if(repair&&feelingName&&!direct&&!acting){
  return say('I misunderstood. You’re describing '+feelingName+'.',
   'برداشتم درست نبود. داری از '+feelingName+' حرف می‌زنی.');
 }
 if(!faith&&(cue==='doubt'||topic==='meaning'&&frame==='secular')&&!acting)return say(
  'Still hurting is no reason to blame yourself. You can take your time.',
  'ادامه داشتن رنجت دلیل نمی‌شه خودت رو مقصر بدونی. لازم نیست برای بهتر شدن عجله کنی.');
 if(mode==='steady'&&topic!=='trauma')return say(
  'You don’t have to figure this out now. If you’re safe, you can pause.',
  'لازم نیست الان همه‌چیز رو حل کنی. اگر در امانی، می‌تونی کمی مکث کنی.');
 const specific={
  effort:[
   say('It can hurt when your contribution seems to go unnoticed.',
    'برای این کار مایه گذاشتی. سخته وقتی حس می‌کنی سهمت توی نتیجه دیده نشده.'),
   say('What did you hope they’d notice?','کجای کارت بیشتر دلت می‌خواست دیده بشه؟'),
   say('If safe, try “I’d like my part in this work to be acknowledged.”',
    'اگر امنه، می‌تونی بگی «دوست دارم سهم من هم توی این کار مشخص باشه.»')],
  unseen:[
   say('It hurts to speak up and still feel unheard.',
    'انگار دلت می‌خواسته کسی مکث کنه و بفهمه چی برات مهمه.'),
   say('What did you most want someone to understand?','چی بیشتر از همه از چشم بقیه دور مونده؟'),
   say('If it feels safe, try “Could you tell me what you heard before we look for a solution?”',
    'اگر امنه، می‌تونی بگی «می‌گی از حرفم چی فهمیدی؟»')],
  minimized:[
   say('Hearing that you’re overreacting can leave the part that upset you unheard.',
    'وقتی بحث می‌ره سمت اینکه چقدر حساسی، ممکنه اصلِ چیزی که ناراحتت کرده اصلاً شنیده نشه.'),
   say('What did you want them to hear?','دلت می‌خواست چی رو بشنون؟'),
   say('If safe, try “I’d like to finish explaining what upset me.”',
    'اگر امنه، می‌تونی بگی «بذار اول بگم چی ناراحتم کرد.»')],
  mixed:[
   feeling==='angry'?say('You miss them and you’re angry with them. There’s room for both.',
    'هم دلت براش تنگ شده، هم ازش عصبانی‌ای. هر دو حس می‌تونن واقعی باشن.'):
    say('You can miss them and still feel hurt.',
     'هم دلت براش تنگ شده، هم ازش دلگیری. جا برای هر دو حس هست.'),
   say('What do you miss, and what still hurts?','دلت برای کدوم بخشِ با هم بودنتون تنگ شده؟'),
   say('You could finish two sentences privately. “I miss …” and “I’m still upset about …”.',
    'می‌تونی برای خودت این دو جمله رو کامل کنی. «دلم تنگ شده برای…» و «هنوز از این دلگیرم که…»')],
  motive:[
   say('It can hurt to be unsure where you stand.',
    'سخته که ندونی برای کسی چقدر مهمی.'),
   say('Only they can speak for their feelings. What did you notice that led to this reading?',
    'از اینجا نمی‌شه با اطمینان از احساسش حرف زد. کدوم رفتارش باعث شد این برداشت رو داشته باشی؟'),
   say('Try naming what they did and what it meant to you.',
    'می‌تونی بنویسی چه رفتاری دیدی و برای تو چه معنایی داشت.')],
  silence:[
   say('Waiting for a reply can hurt, especially when the message mattered to you.',
    'وقتی پیامت برات مهم بوده، بی‌جواب موندنش می‌تونه دلگیرکننده باشه.'),
   say('Silence alone can’t tell you what they feel. Has something else shaped how you read it?',
    'از همین سکوت به‌تنهایی نمی‌شه فهمید توی دلش چی می‌گذره. اتفاق دیگه‌ای هم روی برداشتی که داری اثر گذاشته؟'),
   say('If safe, try “Is there a good time to talk about my message?”',
    'اگر امنه، می‌تونی بگی «کِی فرصت داری دربارهٔ پیامم حرف بزنیم؟»')],
  boundary:[
   say('The limit you set matters even if you have mixed feelings.',
    'حد و مرزت رو گفتی. حتی اگر بعدش دودل شدی، خواسته‌ات هنوز ارزش شنیدن داره.'),
   say('What were you trying to protect when you set that limit?','وقتی این حد رو گذاشتی، چه چیزی برات مهم بود که حفظ بشه؟'),
   say('If it feels safe, you can keep it short. “My answer is still no.”',
    'اگر برات امنه، می‌تونی کوتاه بگی «هنوز هم جوابم منفیه.»')],
  doubt:[
   say('Still feeling unsettled can raise doubts about your faith.',
    'وقتی به امید آرامش رو به خدا می‌آری و هنوز آروم نیستی، ممکنه بابت همین هم نگران بشی.'),
   say('How quickly you feel calm is no measure of your faith.','اینکه چقدر زود آروم می‌شی، معیار ایمانت نیست.'),
   say('You might tell someone you trust “I’m still struggling and I need someone to listen without judging my faith.”',
    'به یک آدم مطمئن می‌تونی بگی «می‌خوام بدون قضاوت دربارهٔ ایمانم حرفم رو بشنوی.»')]
 }[cue];
 const targeted=specific&&(['bond','recognition','worry','meaning'].includes(topic)||cue==='mixed'&&topic==='loss')&&(cue!=='doubt'||faith);
 const plainEmotion=feelingName&&(topic==='mood'||topic==='worry');
 if(targeted)lines=specific;
 else if(plainEmotion){
  const emotion={
   hurt:[say('That hurt deserves attention.','رنجشت ارزش شنیدن داره.'),
    say('Which part stayed with you?','کدوم قسمت ماجرا بیشتر به دلت مونده؟')],
   angry:[say('There’s room for anger here. You can decide what to do with it later.','می‌تونی عصبانی باشی و بعداً تصمیم بگیری با این حس چه کار کنی.'),
    say('What mattered most to you in that moment?','اون لحظه چه چیزی برات مهم بود؟')],
   sad:[say('It’s enough to say you’re sad. There’s no need to justify it.','همین که می‌گی ناراحتی کافیه. لازم نیست برای حست دلیل بیاری.'),
    say('What feels hardest today?','امروز چی بیشتر از همه اذیتت کرده؟')],
   anxious:[say('Waiting can be hard when you’re worried.','وقتی نگرانی، تحمل بلاتکلیفی سخته.'),lines[1]],
   ashamed:[say('Naming shame can be hard. Share only what you choose.','حرف زدن از شرم سخته. اختیارش با توئه.'),
    say('What would you want someone to understand?','دلت می‌خواد قبل از هر قضاوتی چی رو درباره‌ات بدونن؟')]
  }[feeling];
  lines=[...emotion,lines[2]];
 }
 const [opening,explore,step]=lines;
 if(listening)return topic==='reflect'&&!cue?say('Go ahead. I’ll listen without trying to fix this.','بگو، گوش می‌دم. قرار نیست الان راه‌حلی پیدا کنیم.'):opening;
 if(acting&&(direct||follow))return step;
 if(plan.selfBlame&&!acting&&cue!=='doubt'&&topic==='meaning')return say(
  'Pain alone says nothing about your spiritual worth. I can’t infer a divine intention from what happened to you.',
  'رنج به‌تنهایی نشانهٔ ضعف ایمان یا مجازات نیست. از اتفاقی که برات افتاده نمی‌شه دربارهٔ قصد خدا حکم داد.');
 const lens=plan.selfBlame&&!direct&&!follow&&cue!=='doubt'&&topic!=='trauma'?say(
  'Pain alone says nothing about your spiritual worth.',
  'رنج به‌تنهایی نشانهٔ ضعف ایمان یا مجازات نیست.'):'';
 const next=acting?step:explore;
 const tail=quiet&&!acting&&/[?؟]/u.test(next)?
  (cue==='silence'?say('A missing reply alone cannot settle what they feel.','از بی‌جواب موندن یک پیام نمی‌شه دربارهٔ احساسش مطمئن شد.'):''):next;
 if(follow&&!acting&&topic!=='trauma')return tail||say('There’s no need to explain any more.','لازم نیست بیشتر توضیح بدی.');
 return [direct&&tail?'':opening,lens,tail].filter(Boolean).join('\n\n');
}

// Local wording remains available without a model, a credential or a connection.
function supportReply(plan,fa){
 const {topic,safety}=plan;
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
 if(topic==='assessment'&&(plan.quiet||plan.mode==='listen'))return label+say(
  'One message cannot establish a diagnosis. You can describe your experience in your own words, at your pace.',
  'برای تشخیص، یک پیام کافی نیست. می‌تونی هرقدر که خواستی از تجربه‌ات به زبون خودت بگی.');
 if(topic==='assessment')return label+say(
  'A message alone cannot establish a diagnosis. What has changed, for how long, and how has it affected everyday life? A concrete example can help a mental health professional assess what is going on.',
  'از روی یک پیام نمی‌شود تشخیص گذاشت. چه تغییری رخ داده، از چه زمانی شروع شده و چه اثری روی زندگی روزمره داشته؟ یک نمونهٔ مشخص می‌تواند در ارزیابی با متخصص سلامت روان کمک کند.');
 const education={
  'mood-comparison':[
   'Neither is always worse. Depression involves persistent low mood or loss of interest; mania involves markedly elevated or irritable mood, increased energy, and often reduced need for sleep. Severe episodes of either can seriously impair functioning. Psychosis, unsafe behavior or risk of suicide require urgent professional assessment. The relative severity depends on the episode, not its label. Source: WHO, Bipolar disorder (who.int/news-room/fact-sheets/detail/bipolar-disorder).',
   'هیچ‌کدام همیشه بدتر نیست. در افسردگی خلق پایین یا کاهش علاقه برجسته است؛ در شیدایی خلق بسیار بالا یا تحریک‌پذیر و انرژی زیاد، اغلب همراه با کاهش نیاز به خواب دیده می‌شود. شدت هر دو می‌تواند کارکرد روزمره را مختل کند. روان‌پریشی، رفتار پرخطر یا خطر خودکشی نیازمند ارزیابی فوری است. شدت به وضعیت فرد بستگی دارد، نه نام اختلال. منبع: سازمان جهانی بهداشت، اختلال دوقطبی (who.int/news-room/fact-sheets/detail/bipolar-disorder).'],
  'depression-treatment':[
   'Depression is treatable. Psychological therapies, such as behavioral activation or cognitive behavioral therapy, are effective; clinicians may also consider antidepressants, depending on severity, history and preferences. Regular sleep, activity and support may complement care. A clinician should assess previous mania or hypomania before deciding on depression treatment; do not start or change medication based on this guide. Source: WHO, Depressive disorder (who.int/news-room/fact-sheets/detail/depression).',
   'افسردگی قابل درمان است. روان‌درمانی، از جمله فعال‌سازی رفتاری و درمان شناختی‌رفتاری، از روش‌های مؤثر است. پزشک بسته به شدت، سابقه و ترجیح فرد ممکن است داروی ضدافسردگی را نیز بررسی کند. خواب منظم، فعالیت و حمایت اطرافیان می‌تواند مکمل درمان باشد. سابقهٔ شیدایی یا نیمه‌شیدایی باید پیش از انتخاب درمان بررسی شود؛ راهنما توصیه‌ای برای شروع یا تغییر دارو ندارد. منبع: سازمان جهانی بهداشت، افسردگی (who.int/news-room/fact-sheets/detail/depression).'],
  'sadness-care':[
   'Passing sadness is not necessarily a disorder and does not always need medical treatment. Rest, regular routines, enjoyable manageable activities and talking to someone you trust may help. If low mood persists for about two weeks, worsens, or disrupts daily life, seek professional assessment; seek urgent help for immediate safety concerns. Source: NHS, Low mood, sadness or depression (nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/).',
   'غم گذرا لزوماً اختلال نیست و همیشه به درمان پزشکی نیاز ندارد. استراحت، نظم روزمره، فعالیت‌های کوچک لذت‌بخش و صحبت با فردی قابل اعتماد می‌تواند کمک کند. اگر خلق پایین حدود دو هفته ماندگار شد، شدت گرفت یا زندگی روزمره را مختل کرد، ارزیابی حرفه‌ای مناسب است؛ در خطر فوری باید کمک فوری گرفت. منبع: NHS، خلق پایین و غم (nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/).'],
  'clarify-mood-treatment':['Do you mean treatment for depression or mania? They require different approaches.','منظورت درمان افسردگی است یا شیدایی؟ رویکرد درمانی این دو متفاوت است.']
 };
 if(topic==='education'&&Object.hasOwn(education,plan.concept))return label+say(...education[plan.concept]);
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
   say('What happened between you can matter even if you are still unsure what it meant to them.','اتفاقی که بینتون افتاده می‌تونه برات مهم باشه، حتی اگر هنوز ندونی برای اون چه معنایی داشته.'),
   say('What did you notice, and what did it mean to you at the time?','کدوم رفتارش بیشتر توی ذهنت مونده و اون لحظه چه معنایی برات داشت؟'),
   say('You might write down what happened and what you needed, leaving their motives open.','می‌تونی برای خودت بنویسی چه اتفاقی افتاد و چه نیازی داشتی. لازم نیست نیتش رو حدس بزنی.')],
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
 return label+personalReply(plan,say,lines);
}

root.NexusSupport=Object.freeze({plan:supportPlan,hint:supportHint,reply:supportReply});
})(globalThis);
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
/* MERIKATION AI: opt-out chat-first mobile navigation; presentation-only. */
(()=>{'use strict';
const $=id=>document.getElementById(id),media=matchMedia('(max-width:780px)');
const targets=[
  ['conversation-card','chat','Chat','گفتگو'],
  ['projects-card','projects','Projects','پروژه‌ها'],
  ['vault-card','save','Save','ذخیره']
];
const tools=[
  ...($('device-model-card')?[['device-model-card','On-device AI','هوش مصنوعی روی دستگاه','◉']]:[]),
  ['canvas-card','Writing','نوشتن','¶'],
  ['research-card','Research','پژوهش','⌕'],
  ['music-card','Music Lab','موسیقی','♪'],
  ['orchestra-card','Orchestra & vocal','ارکستر و آواز','♫'],
  ['data-card','Data analysis','تحلیل داده','∑'],
  ['chart-card','Charts','نمودارها','▥'],
  ['sources-card','Sources','منابع','▤'],
  ['profile-card','Assistant & memory','دستیار و حافظه','◎'],
  ['code-card','Code','کدنویسی','‹›'],
  ['reminders-card','Reminders','یادآورها','◷'],
  ['tasks-card','Tasks','کارها','▦'],
  ['astrology-card','Astrology','اخترشناسی','✧'],
  ['sky-card','Sky','آسمان','◐']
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
const quick=document.createElement('a');
if(location.origin==='https://nexus-studio-merikation.onrender.com'){
 quick.id='studio-quick-local';quick.target='_blank';quick.rel='noopener noreferrer';
 toolsTray.append(quick);
}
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
function labelButton(button,icon,en,fa){
 const symbol=document.createElement('span');symbol.className='studio-control-icon';symbol.textContent=icon;
 symbol.setAttribute('aria-hidden','true');
 const label=document.createElement('span');label.className='studio-control-label';
 const title=document.createElement('span');label.append(title);
 button.append(symbol,label);
 labelsToRefresh.push(()=>{title.textContent=words(en,fa)});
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
 ['Writing','نوشتن',['canvas-card','research-card','sources-card']],
 ['Music Lab','موسیقی',['music-card','orchestra-card']],
 ['Data analysis','تحلیل داده',['data-card','chart-card','code-card']],
 ['Tasks','کارها',['tasks-card','reminders-card']],
 ['Sky','آسمان',['sky-card','astrology-card']],
 ['Settings','تنظیمات',['profile-card','device-model-card']]
];
const hints={
 'canvas-card':'write edit rewrite essay draft versions ویرایش بازنویسی مقاله متن',
 'research-card':'search web internet جستجو وب اینترنت',
 'sources-card':'files documents اسناد فایل متن',
 'music-card':'song piano melody wav midi compose export آهنگ ملودی پیانو',
 'orchestra-card':'voice vocal mix arrange صدا خوانندگی میکس وکال تنظیم',
 'data-card':'table analyze summarize csv json جدول آمار اکسل',
 'chart-card':'graph plot export png رسم نمودار گراف',
 'code-card':'javascript js script اسکریپت برنامه نویسی',
 'reminders-card':'remind calendar تقویم یادآوری',
 'tasks-card':'plan task فهرست وظایف برنامه ریزی',
 'astrology-card':'birth transit charts طالع بینی تولد گذر',
 'sky-card':'moon stars calculations ماه ستاره محاسبات',
 'profile-card':'preferences memory ترجیحات حافظه',
 'device-model-card':'offline local ai english draft no api key آفلاین محلی'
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
  const [,en,fa,icon]=tool;
  const button=document.createElement('button');button.type='button';
  button.dataset.panel=id;
  labelButton(button,icon,en,fa);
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
  const text=normalize([words(tool[1],tool[2]),...tool.slice(1,3),hints[tool[0]]].join(' '));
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
 if(quick.isConnected){
  const code=document.documentElement.lang;
  quick.href='https://merikation-ai.onrender.com/start/#'+(NexusLocales.isBuiltin(code)?code:'en')+'&task=home';
  quick.textContent=words('Quick local tools','ابزارهای سریع محلی');
 }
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
function openLinkedPanel(){
 const panel=NexusLocales.entryRoute(location.hash)?.panel||location.hash.slice(1);
 if(panel==='tools')openTools();else if(panel)openPanel(panel);
}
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
/* Local iCalendar export for explicitly reviewed reminder fields. */
(() => {
'use strict';
const encoder = new TextEncoder();
const frequencies = {daily:'DAILY', weekly:'WEEKLY'};
const escapeText = value => value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n')
  .replace(/([,;])/g, '\\$1');

function fold(line) {
  let result = '', length = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (length + size > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += character;
    length += size;
  }
  return result;
}

function calendarFile({title, start, repeat, advance}, {uid = crypto.randomUUID(), now = new Date()} = {}) {
  const text = title.trim();
  if (!text || text.length > 160 || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text) ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) ||
      !['once', 'daily', 'weekly'].includes(repeat) ||
      !['0', '5', '15', '60'].includes(advance)) throw Error('invalid-reminder');
  // Validate in UTC without adopting the browser time zone. DTSTART below is
  // deliberately a floating date-time, preserving the selected clock time.
  const checked = new Date(start + ':00Z');
  if (!Number.isFinite(checked.getTime()) || checked.toISOString().slice(0, 16) !== start ||
      start.startsWith('0000')) throw Error('invalid-reminder');
  const compact = value => value.replace(/[-:]/g, '');
  const summary = escapeText(text);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MERIKATION AI//Calendar reminders//EN',
    'BEGIN:VEVENT', 'UID:' + uid + '@nexus-studio', 'DTSTAMP:' + compact(now.toISOString().slice(0, 19)) + 'Z',
    'DTSTART:' + compact(start) + '00', 'DURATION:PT5M', 'TRANSP:TRANSPARENT', 'SUMMARY:' + summary
  ];
  if (repeat !== 'once') lines.push('RRULE:FREQ=' + frequencies[repeat]);
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + (advance === '0' ? 'PT0S' : '-PT' + advance + 'M'),
    'DESCRIPTION:' + summary, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

const api = {calendarFile};
if (typeof document !== 'undefined') {
  const form = $('reminder-form');
  const status = $('reminder-status');
  let lastExport = '';
  const values = () => ({
    title:$('reminder-title').value, start:$('reminder-start').value,
    repeat:$('reminder-repeat').value, advance:$('reminder-advance').value
  });
  Object.assign(api, {
    clear() { form.reset(); lastExport = ''; status.textContent = ''; },
    hasTransientWork() {
      const draft = values();
      return Boolean((draft.title || draft.start) && JSON.stringify(draft) !== lastExport);
    }
  });
  form.oninput = () => { status.textContent = ''; };
  form.onsubmit = event => {
    event.preventDefault();
    const draft = values();
    try {
      const calendar = calendarFile(draft);
      download(calendar, 'nexus-reminder.ics', 'text/calendar;charset=utf-8');
      lastExport = JSON.stringify(draft);
      status.textContent = t('reminderDownloaded');
      renderStorage();
    } catch {
      status.textContent = t('reminderInvalid');
    }
  };
}
globalThis.NexusCalendar = Object.freeze(api);
})();
/* Explicit provider review and separate approval. */
(()=>{'use strict';
const composer=$('nexus-zen-suggestions');
if(!composer)return;
const words=(en,fa)=>NexusLocales.label(document.documentElement.lang,en,fa);
const action=(id)=>{const b=el('button','');b.id=id;b.type='button';b.className='secondary';return b};
const open=action('studio-connections-open'),connect=action('studio-connections-load'),
 settings=action('studio-connections-settings'),read=action('studio-connections-read'),
 use=action('studio-connections-use'),close=action('studio-connections-close'),
 create=action('studio-connections-create'),preview=action('studio-file-preview'),
 view=action('studio-connections-view-chat');
const dialog=el('dialog','');dialog.id='studio-connections';dialog.setAttribute('aria-labelledby','studio-connections-title');
const title=el('h2','');title.id='studio-connections-title';
const statusLine=el('p','');statusLine.setAttribute('role','status');
const operations=el('select',''),path=el('input',''),review=el('pre',''),result=el('pre','');
path.id='studio-connection-path';path.maxLength=300;path.placeholder='README.md';
const topic=el('input',''),editor=el('textarea','');
topic.id='studio-file-topic';editor.id='studio-file-editor';topic.maxLength=48;topic.placeholder='example-change';editor.maxLength=24576;editor.rows=9;editor.dir='ltr';
const choices=[
 ['github.pulls','github','Open pull requests','درخواست‌های ادغام باز'],
 ['github.file','github','Read a file','خواندن فایل'],
 ['github.branch','github','Create a branch','ساخت شاخه'],
 ['github.edit','github','Edit a file','ویرایش فایل'],
 ['render.deploys','render','Recent deployments','انتشارهای اخیر']
];
dialog.append(title,connect,settings,close,operations,topic,path,review,read,editor,preview,statusLine,result,use,create,view);
view.hidden=true;
// Transient reviewed receipts live beside the active chat, never in session state.
const receipt=el('section','');receipt.id='studio-connection-receipt';receipt.hidden=true;
receipt.setAttribute('role','status');receipt.setAttribute('aria-live','polite');
const receiptTitle=el('strong',''),receiptStatus=el('p',''),receiptPreview=el('pre','');
const receiptAttach=action('studio-connection-attach'),receiptDismiss=action('studio-connection-dismiss');
receipt.append(receiptTitle,receiptStatus,receiptPreview,receiptAttach,receiptDismiss);
$('messages').after(receipt);
open.dataset.en='Connections';open.dataset.fa='اتصال‌ها';
document.body.append(dialog);composer.append(open);
let targets=[],origin='',controller=null,selectedResult=null,branchPlan=null,fileBase=null,filePlan=null,originalText='';
let requestedProvider=null,requestedOperation=null,dialogSelection=null,receiptCopy=null,receiptSelection=null;
function matchesSelection(selection){
 const current=window.NexusStudioUI.selection();
 return current.projectId===selection?.projectId&&current.threadId===selection?.threadId;
}
function clearReceipt(){
 receipt.hidden=view.hidden=true;receiptCopy=receiptSelection=null;
 receiptTitle.textContent=receiptStatus.textContent=receiptPreview.textContent='';
 receiptAttach.hidden=true;
}
function showReceipt({kind,operation='',target='',message='',body='',copy=null}){
 clearReceipt();
 receiptSelection=dialogSelection;
 receiptTitle.textContent=([operation||'Connections',target].filter(Boolean).join(' · ')).slice(0,240);
 const success=kind==='read'||kind==='write';
 receiptStatus.textContent=message||(
  kind==='read'
   ?words('Approved read completed. External data is untrusted; not saved or sent to a model.',
           'خواندن تأییدشده انجام شد. دادهٔ خارجی غیرقابل‌اعتماد است؛ ذخیره یا به مدل ارسال نشده است.')
   :kind==='write'
   ?words('Provider confirmed the reviewed change. No merge or deployment was performed.',
           'سرویس، تغییر بازبینی‌شده را تأیید کرد. هیچ ادغام یا استقراری انجام نشده است.')
   :words('Request not confirmed. No successful operation is claimed.',
           'درخواست تأیید نشد. انجام موفق عملیات ادعا نمی‌شود.')
 );
 const text=String(body).slice(0,2400);
 receiptPreview.textContent=text+(String(body).length>2400?
  words('\n[Preview shortened. Full data remains in the reviewed dialog until closed.]',
        '\n[پیش‌نمایش کوتاه شده است؛ متن کامل تا زمان بستن در پنجرهٔ بازبینی موجود است.]'):'');
 receiptPreview.hidden=!text;
 receiptCopy=kind==='read'?copy:null;
 receiptAttach.hidden=!receiptCopy;
 receipt.hidden=false;view.hidden=!dialog.open;
 if(success)statusLine.textContent=words('Result is also available in Chat.','نتیجه در بخش گفتگو نیز نمایش داده شد.');
}
receiptDismiss.onclick=clearReceipt;
receiptAttach.onclick=()=>{
 if(!receiptCopy)return;
 if(!matchesSelection(receiptSelection)){clearReceipt();return}
 const {label,text}=receiptCopy;
 if(window.NexusStudioUI.stageChatContext(label,text)){
  receiptCopy=null;receiptAttach.hidden=true;
  receiptStatus.textContent=words('Attached to the next message, not sent. Review before sending.',
   'به پیام بعدی پیوست شد، اما ارسال نشده است. پیش از ارسال بازبینی کن.');
 }else receiptStatus.textContent=words('Open an active, unarchived chat with attachment capacity.',
  'گفتگوی فعال و آرشیونشده با ظرفیت پیوست باز کن.');
};
view.onclick=()=>{
 if(!discardFile())return;
 dialog.close();
 window.NexusStudioFocus?.openPanel('conversation-card');
 receipt.tabIndex=-1;receipt.focus({preventScroll:true});
};
document.addEventListener('nexus-studio-state',()=>{
 if(!receipt.hidden&&!matchesSelection(receiptSelection))clearReceipt();
 if(dialog.open&&!matchesSelection(dialogSelection)){
  dialog.close();
  reset();
 }
});
const branching=()=>operations.value==='github.branch',editing=()=>operations.value==='github.edit';
const validSha=s=>/^[a-f0-9]{40}$/.test(s);
const discardFile=()=>!fileBase||editor.value===originalText||confirm(words('Discard the unsaved file edit?','ویرایش ذخیره‌نشدهٔ فایل پاک شود؟'));
function labels(){
 for(const [node,en,fa] of [
  [open,open.dataset.en,open.dataset.fa],[title,'Studio connections','اتصال‌های استودیو'],
  [connect,'Load connections','بارگیری اتصال‌ها'],[settings,'Gateway settings','تنظیمات درگاه'],
  [close,'Close','بستن'],[read,'Approve read','تأیید خواندن'],[create,'Confirm branch creation','تأیید ساخت شاخه'],[use,'Attach to next message','پیوست به پیام بعدی'],
  [view,'View result in chat','نمایش نتیجه در گفتگو'],[receiptAttach,'Attach to next message','پیوست به پیام بعدی'],[receiptDismiss,'Dismiss result','بستن نتیجه']
 ])node.textContent=words(en,fa);
 preview.textContent=words('Review changes','بازبینی تغییرات');
 topic.setAttribute('aria-label',words('Working branch suffix','نام کوتاه شاخهٔ کاری'));
 editor.setAttribute('aria-label',words('Replacement text','متن جایگزین فایل'));
 operations.setAttribute('aria-label',words('Connection action','اقدام اتصال'));
 path.setAttribute('aria-label',words('Repository file path','مسیر فایل در مخزن'));
}
function clearResult(){selectedResult=branchPlan=filePlan=null;result.textContent='';result.hidden=use.hidden=create.hidden=true}
function choice(){
 const action=choices.find(row=>row[0]===operations.value);
 return action?targets.find(x=>x.provider===action[1]):null;
}
function updateReview(){
 clearResult();fileBase=null;originalText=editor.value='';editor.hidden=preview.hidden=true;topic.hidden=!editing();
 const entry=choice(),branch=branching();path.hidden=!branch&&!editing()&&operations.value!=='github.file';
 path.placeholder=branch?'example-change':'README.md';
 path.setAttribute('aria-label',branch?words('New branch name','نام شاخهٔ جدید'):words('Repository file path','مسیر فایل در مخزن'));
 read.textContent=editing()?words('Load file','باز کردن فایل'):branch?words('Review branch','بازبینی شاخه'):words('Approve read','تأیید خواندن');
 read.hidden=review.hidden=!entry;
 read.disabled=Boolean(controller)||(!path.hidden&&!path.value.trim());
 review.textContent=entry?operations.selectedOptions[0].textContent+'\n'+entry.target+
  (path.hidden?'':' / '+(branch?'nexus/studio-':'')+path.value.trim()):'';
}
function setRequestControls(active){
 connect.disabled=create.disabled=preview.disabled=operations.disabled=topic.disabled=path.disabled=editor.readOnly=active;
 read.disabled=active||(!path.hidden&&!path.value.trim());
}
function reset(){
 controller?.abort();controller=null;targets=[];origin='';
 operations.replaceChildren();operations.hidden=true;
 statusLine.textContent='';topic.value=path.value='';updateReview();
 setRequestControls(false);
}
async function request(suffix,body,apply){
 if(controller||!dialog.open)return;
 clearReceipt();
 const abort=new AbortController();controller=abort;
 const branchWrite=suffix==='/github/branch',fileWrite=suffix==='/github/file-commit';
 const timer=setTimeout(()=>abort.abort(),suffix.includes('/file-')?55000:branchWrite?43000:15000);
 setRequestControls(true);
 statusLine.textContent=words('Loading…','در حال بارگیری…');
 try{
  const url=gateway(),token=$('gateway-token').value.trim();
  if(!token)throw Error('auth');
  if(body&&url!==origin)throw Error('changed');
  const response=await fetch(url+'/studio-api/connections'+suffix,{
   method:body?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},
   ...(body?{body:JSON.stringify(body)}:{}),signal:abort.signal
  });
  if(controller!==abort||!dialog.open)return;
  if(suffix.includes('/file-')&&response.status===409){
   clearResult();
   statusLine.textContent=words('Review again. Reload the file if the branch changed.','دوباره بازبینی کن. اگر شاخه تغییر کرده، فایل را دوباره باز کن.');
   showReceipt({kind:'error',operation:operations.value,message:statusLine.textContent});
   return;
  }
  if(branchWrite&&response.status===409){
   clearResult();
   statusLine.textContent=words('Review again or choose a new name. The branch was not confirmed.',
    'دوباره بازبینی کن یا نام دیگری انتخاب کن. ایجاد شاخه تأیید نشد.');
   showReceipt({kind:'error',operation:operations.value,message:statusLine.textContent});
   return;
  }
  const output=await boundedJson(response);
  if(controller!==abort||!dialog.open)return;
  if(url!==gateway()||token!==$('gateway-token').value.trim())throw Error('changed');
  statusLine.textContent='';apply(output,url);
 }catch{
  if(controller===abort&&dialog.open){
   statusLine.textContent=words('Connection unavailable. Check the gateway, access token and provider permissions.',
    'اتصال برقرار نشد. درگاه، توکن دسترسی و مجوز سرویس را بررسی کن.');
   if(branchWrite)statusLine.textContent=words('Branch result unknown. Retry with the same name.',
    'نتیجهٔ ساخت شاخه مشخص نیست. با همان نام دوباره تلاش کن.');
   if(fileWrite)statusLine.textContent=words('Commit status unknown. Check the branch before retrying.','وضعیت ثبت تغییر مشخص نیست. پیش از تلاش دوباره، شاخه را بررسی کن.');
   showReceipt({kind:'error',operation:operations.value,message:statusLine.textContent});
  }
 }finally{
  clearTimeout(timer);
  if(controller===abort){controller=null;setRequestControls(false)}
 }
}
/* Provider and operation hints only choose the review surface. They never
 * load credentials, call a provider, approve a read, or perform a write.
 */
function openFor({provider=null,operation=null}={}){
 if(dialog.open||!([null,'github','render'].includes(provider))||
   (operation!==null&&!choices.some(row=>row[0]===operation&&(!provider||row[1]===provider))))return false;
 clearReceipt();reset();requestedProvider=provider;requestedOperation=operation;labels();
 if(provider){
  const name=provider==='github'?'GitHub':'Render';
  statusLine.textContent=words(name+' selected. Load connections to review available actions.',
    name+' انتخاب شد. برای بازبینی عملیات موجود، اتصال‌ها را بارگیری کن.');
 }
 dialogSelection=window.NexusStudioUI.selection();
 dialog.showModal();connect.focus();return true;
}
open.onclick=()=>openFor();
close.onclick=()=>{if(discardFile())dialog.close()};
dialog.addEventListener('cancel',event=>{if(!discardFile())event.preventDefault()});
// A close event may be delivered after another review has already opened.
// Never let the previous dialog lifecycle erase the newly opened operation.
dialog.addEventListener('close',()=>{if(dialog.open)return;requestedProvider=requestedOperation=dialogSelection=null;reset()});
settings.onclick=()=>{
 if(!discardFile())return;
 dialog.close();document.dispatchEvent(new Event('nexus-studio-show-chat-options'));
 $('studio-model-settings').open=true;$('gateway').focus();
};
connect.onclick=()=>{
 if(!discardFile())return;
 reset();request('',null,(output,url)=>{
  if(!Array.isArray(output.connections))throw Error('catalog');
  targets=output.connections.filter(x=>typeof x.target==='string'&&/^[a-f0-9]{64}$/.test(x.configuration_id));
  origin=url;
  for(const [id,provider,en,fa] of choices)
   if((!requestedProvider||provider===requestedProvider)&&
      targets.some(x=>x.provider===provider&&(id!=='github.branch'||x.branch_creation===true)&&(id!=='github.edit'||x.file_commit===true))){
    operations.append(option(id,(provider==='github'?'GitHub':'Render')+' · '+words(en,fa)));
   }
  operations.hidden=!operations.options.length;
  if(requestedOperation){
   if([...operations.options].some(x=>x.value===requestedOperation))operations.value=requestedOperation;
   else {
    // A prohibited or unavailable operation must not silently fall back
    // to another action or another provider.
    operations.selectedIndex=-1;
    statusLine.textContent=words('This requested action is unavailable. Choose a permitted action explicitly.',
      'عملیات درخواستی در دسترس نیست. یک عملیات مجاز را صریحاً انتخاب کن.');
   }
  }
  if(operations.hidden)statusLine.textContent=words(
   'No configured connection for the requested provider on this gateway.',
   'برای سرویس درخواستی اتصالی روی این درگاه پیکربندی نشده است.');
  updateReview();
 });
};
operations.onchange=topic.onchange=path.onchange=()=>{
 if(controller)return;
 if(!discardFile()){operations.value='github.edit';topic.value=fileBase.slug;path.value=fileBase.path;preview.disabled=false;return}
 // The user may replace a preselected proposal, never approve it implicitly.
 if(document.activeElement===operations)requestedOperation=null;
 clearReceipt();updateReview();
};
topic.oninput=path.oninput=()=>{
 if(controller)return;
 clearReceipt();
 if(fileBase){clearResult();preview.disabled=topic.value.trim()!==fileBase.slug||path.value.trim()!==fileBase.path;return}
 updateReview();
};
read.onclick=()=>{
 const entry=choice();if(!entry)return;
 if(editing()){
  const data={configuration_id:entry.configuration_id,slug:topic.value.trim(),path:path.value.trim()};
  if(!data.slug||!data.path||!discardFile())return;
  clearResult();
  request('/github/file-base',data,p=>{
   if(!sameFile(data,entry,p)||!validSha(p.base_sha)||typeof p.text!=='string')throw Error('file identity');
   fileBase={...data,base_sha:p.base_sha};
   clearResult();originalText=editor.value=p.text;editor.hidden=preview.hidden=false;
   review.textContent=p.target+' / '+p.branch+' / '+p.path+'\n'+p.base_sha;
   editor.focus();
  });
  return;
 }
 if(branching()){
  const slug=path.value.trim();
  if(!/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(slug)){
   statusLine.textContent=words('Use 3–48 lowercase letters, digits or hyphens.','۳ تا ۴۸ حرف کوچک انگلیسی، عدد یا خط تیره وارد کن.');
   return;
  }
  const configuration_id=entry.configuration_id;
  clearResult();request('/github/branch-preview',{slug,configuration_id},p=>{
   if(p.target!==entry.target||p.branch!=='nexus/studio-'+slug||!/^[a-f0-9]{40}$/.test(p.base_sha)||
      !/^[a-f0-9]{64}$/.test(p.review_id)||!Number.isInteger(p.expires_at))throw Error('branch preview');
   branchPlan={slug,configuration_id,base_sha:p.base_sha,review_id:p.review_id,expires_at:p.expires_at};
   result.textContent=p.target+'\n'+p.branch+'\nmain @ '+p.base_sha;
   create.textContent=words('Confirm branch creation','تأیید ساخت شاخه');
   result.hidden=create.hidden=false;
  });
  return;
 }
 const body={consent:true,operation:operations.value,configuration_id:entry.configuration_id,
             ...(path.hidden?{}:{path:path.value.trim()})};
 clearResult();request('/read',body,(output)=>{
  if(output.provenance!=='external-untrusted'||output.operation!==body.operation||
     output.target!==entry.target||output.provider!==entry.provider)throw Error('source');
  const content=body.operation==='github.file'?output.result?.text:JSON.stringify(output.result,null,2);
  if(typeof content!=='string'||!content.trim())throw Error('empty');
  selectedResult={label:body.operation+' · '+(body.path||entry.target).slice(0,110),
                  text:'Source: '+entry.target+(body.path?' / '+body.path+' · '+output.result.blob_sha:'')+'\n\n'+content};
  result.textContent=selectedResult.text;
  result.hidden=use.hidden=false;
  showReceipt({kind:'read',operation:body.operation,target:entry.target,
    body:selectedResult.text,copy:{...selectedResult}});
 });
};
function sameFile(data,entry,p){
 return p.target===entry.target&&p.branch==='nexus/studio-'+data.slug&&p.path===data.path;
}
editor.oninput=()=>{if(!controller)clearResult()};
preview.onclick=()=>{
 if(!fileBase||topic.value.trim()!==fileBase.slug||path.value.trim()!==fileBase.path)return;
 const entry=choice(),data={...fileBase,text:editor.value};
 clearResult();request('/github/file-preview',data,p=>{
  if(!sameFile(data,entry,p)||p.base_sha!==data.base_sha||typeof p.diff!=='string'||
     !/^[a-f0-9]{64}$/.test(p.review_id)||!Number.isInteger(p.expires_at))throw Error('file review');
  filePlan={...data,review_id:p.review_id,expires_at:p.expires_at};
  result.textContent=p.diff;result.hidden=create.hidden=false;
  create.textContent=words('Confirm commit','تأیید ثبت تغییر');
 });
};
create.onclick=()=>{
 if(filePlan&&!controller){
  const approved=filePlan,entry=choice();
  request('/github/file-commit',{...approved,consent:true},p=>{
   if(!sameFile(approved,entry,p)||!validSha(p.commit))throw Error('commit identity');
   clearResult();fileBase=null;originalText=editor.value='';editor.hidden=preview.hidden=true;
   result.textContent=words('Commit created','تغییر ثبت شد')+'\n'+p.commit;result.hidden=false;
   showReceipt({kind:'write',operation:'github.edit',target:entry.target,
     body:'Commit: '+p.commit+'\nWorking branch: '+p.branch});
  });
  return;
 }
 if(!branchPlan||controller)return;
 const approved=branchPlan,entry=choice();
 request('/github/branch',{...approved,consent:true},p=>{
  if(p.target!==entry.target||p.branch!=='nexus/studio-'+approved.slug||p.base_sha!==approved.base_sha||
     !['created','already_exists'].includes(p.status))throw Error('branch identity');
  const label=p.status==='created'?words('Branch created','شاخه ساخته شد'):words('Branch already exists','شاخه از قبل وجود داشت');
  clearResult();result.textContent=label+'\n'+p.target+' / '+p.branch;result.hidden=false;
  showReceipt({kind:'write',operation:'github.branch',target:p.target,
    message:p.status==='created'?words('Approved working branch was created; not merged or deployed.',
      'شاخهٔ کاری تأییدشده ساخته شد؛ ادغام یا استقرار انجام نشد.'):
      words('Working branch already existed; no new branch was created.',
      'شاخهٔ کاری از قبل وجود داشت؛ شاخهٔ تازه‌ای ساخته نشد.'),
    body:'Branch: '+p.branch+'\nBase: '+p.base_sha});
 });
};
use.onclick=()=>{
 if(!selectedResult||controller)return;
 const {label,text}=selectedResult;
 if(window.NexusStudioUI.stageChatContext(label,text)){
  receiptCopy=null;receiptAttach.hidden=true;
  receiptStatus.textContent=words('Attached to next message; not sent to a model.',
    'به پیام بعدی پیوست شد؛ به مدل ارسال نشده است.');
  dialog.close();$('message').focus()
 }
 else statusLine.textContent=words('Open an active chat with room for attachments.','یک گفتگوی فعال با ظرفیت پیوست باز کن.');
};
window.addEventListener('beforeunload',event=>{
 if(fileBase&&editor.value!==originalText){event.preventDefault();event.returnValue=''}
});
document.addEventListener('nexus-studio-private-clear',()=>{clearReceipt();if(dialog.open)dialog.close();reset()});
for(const id of ['gateway','gateway-token'])$(id).addEventListener('input',()=>{clearReceipt();reset()});
$('language').addEventListener('change',labels);
window.NexusStudioConnections=Object.freeze({openFor});
labels();
})();
