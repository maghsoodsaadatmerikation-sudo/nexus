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
