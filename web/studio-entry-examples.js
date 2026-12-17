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
