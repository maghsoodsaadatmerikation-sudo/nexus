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
})();
