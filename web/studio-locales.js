/* Tab-local, bounded label packs. No project state or executable content. */
(function(root){'use strict';
const MAX_BYTES=64000,MAX_PACKS=8,fail=()=>{throw Error('language-pack')};
const interfaceCodes=['es','fr','de','ar'];
const builtins=Object.freeze({en:'English',fa:'فارسی',es:'Español',fr:'Français',de:'Deutsch',ar:'العربية'});
const answers=Object.freeze({...builtins,it:'Italiano',pt:'Português',tr:'Türkçe',ru:'Русский',hi:'हिन्दी',ja:'日本語',ko:'한국어','zh-Hans':'简体中文'});
const labels=Object.freeze({
 'Language':['Idioma','Langue','Sprache','اللغة'],
 'Interface language':['Idioma de la interfaz','Langue de l’interface','Sprache der Oberfläche','لغة الواجهة'],
 'Answer language':['Idioma de la respuesta','Langue de réponse','Antwortsprache','لغة الإجابة'],
 'Automatic':['Automático','Automatique','Automatisch','تلقائي'],
 'Connected models follow the current message by default. Local guides follow the interface when set to Automatic.':['Por defecto, el modelo conectado sigue el idioma del mensaje. La guía local usa el idioma de la interfaz en modo automático.','Par défaut, le modèle connecté suit la langue du message. En mode automatique, le guide local utilise la langue de l’interface.','Das verbundene Modell folgt standardmäßig der Nachrichtensprache. Der lokale Leitfaden verwendet im Automatikmodus die Oberflächensprache.','يتبع النموذج المتصل لغة الرسالة افتراضيًا. ويستخدم الدليل المحلي لغة الواجهة في الوضع التلقائي.'],
 'Some advanced tools display English labels. The small on-device model is designed for short English drafts.':['Algunas herramientas avanzadas tienen etiquetas en inglés. El modelo pequeño del dispositivo está pensado para borradores breves en inglés.','Certains outils avancés affichent des libellés en anglais. Le petit modèle sur l’appareil est conçu pour de courts brouillons en anglais.','Einige erweiterte Werkzeuge zeigen englische Beschriftungen. Das kleine Gerätemodell ist für kurze englische Entwürfe ausgelegt.','تظهر تسميات بعض الأدوات المتقدمة بالإنجليزية. النموذج الصغير على الجهاز مخصص لمسودات قصيرة بالإنجليزية.'],
 'How can I help?':['¿En qué puedo ayudarte?','Comment puis-je vous aider ?','Wie kann ich helfen?','كيف يمكنني مساعدتك؟'],
 'Write a message…':['Escribe un mensaje…','Écrivez un message…','Schreib eine Nachricht…','اكتب رسالة…'],
 'Your message':['Tu mensaje','Votre message','Deine Nachricht','رسالتك'],
 'Conversation':['Conversación','Conversation','Unterhaltung','المحادثة'],
 'Conversation actions':['Acciones de conversación','Actions de conversation','Unterhaltungsaktionen','إجراءات المحادثة'],
 'Conversation options':['Opciones de conversación','Options de conversation','Unterhaltungsoptionen','خيارات المحادثة'],
 'Getting started':['Primeros pasos','Premiers pas','Erste Schritte','البدء'],
 'Send':['Enviar','Envoyer','Senden','إرسال'],
 'Send to provider':['Enviar al proveedor','Envoyer au fournisseur','An Anbieter senden','إرسال إلى المزوّد'],
 'Review and send':['Revisar y enviar','Vérifier et envoyer','Prüfen und senden','مراجعة وإرسال'],
 'Exact context to send':['Contexto exacto que se enviará','Contexte exact à envoyer','Genauer Kontext zum Senden','السياق المُرسل بالتحديد'],
 'Add to conversation':['Añadir a la conversación','Ajouter à la conversation','Zur Unterhaltung hinzufügen','إضافة إلى المحادثة'],
 'Attach files':['Adjuntar archivos','Joindre des fichiers','Dateien anhängen','إرفاق ملفات'],
 'Attach files to this message':['Adjuntar archivos a este mensaje','Joindre des fichiers à ce message','Dateien an diese Nachricht anhängen','إرفاق ملفات بهذه الرسالة'],
 'Clear attachments':['Quitar archivos adjuntos','Retirer les pièces jointes','Anhänge entfernen','إزالة المرفقات'],
 'No model configured. Local guide remains available.':['No hay un modelo configurado. La guía local sigue disponible.','Aucun modèle n’est configuré. Le guide local reste disponible.','Kein Modell konfiguriert. Der lokale Leitfaden bleibt verfügbar.','لم يُضبط أي نموذج. الدليل المحلي متاح.'],
 'Local guide':['Guía local','Guide local','Lokaler Leitfaden','الدليل المحلي'],
 'Local reflection guide':['Guía local de reflexión','Guide de réflexion local','Lokaler Reflexionsleitfaden','دليل التفكير المحلي'],
 'Guide — not a generative model':['Guía local · sin modelo generativo','Guide local · sans modèle génératif','Lokaler Leitfaden · ohne generatives Modell','دليل محلي · دون نموذج توليدي'],
 'You':['Tú','Vous','Du','أنت'],
 'Model draft':['Borrador del modelo','Brouillon du modèle','Modellentwurf','مسودة النموذج'],
 'Tools':['Herramientas','Outils','Werkzeuge','الأدوات'],
 'Choose a tool':['Elige una herramienta','Choisir un outil','Werkzeug auswählen','اختر أداة'],
 'Search tools':['Buscar herramientas','Rechercher un outil','Werkzeuge suchen','البحث عن أدوات'],
 'No tools match your search.':['No se encontraron herramientas.','Aucun outil ne correspond.','Keine passenden Werkzeuge.','لا توجد أدوات مطابقة.'],
 'Back to message':['Volver al mensaje','Revenir au message','Zurück zur Nachricht','العودة إلى الرسالة'],
 'Back to chat':['Volver al chat','Revenir à la conversation','Zurück zum Chat','العودة إلى المحادثة'],
 'Menu':['Menú','Menu','Menü','القائمة'],
 'Close menu':['Cerrar menú','Fermer le menu','Menü schließen','إغلاق القائمة'],
 'New conversation':['Nueva conversación','Nouvelle conversation','Neue Unterhaltung','محادثة جديدة'],
 'Conversations':['Conversaciones','Conversations','Unterhaltungen','المحادثات'],
 'Search conversations':['Buscar conversaciones','Rechercher des conversations','Unterhaltungen suchen','البحث في المحادثات'],
 'Show archived':['Mostrar archivadas','Afficher les archives','Archivierte anzeigen','إظهار المؤرشفة'],
 'Archived':['Archivada','Archivée','Archiviert','مؤرشفة'],
 'Temporary · not saved':['Temporal · sin guardar','Temporaire · non enregistré','Temporär · nicht gespeichert','مؤقت · غير محفوظ'],
 'Unsaved changes':['Cambios sin guardar','Modifications non enregistrées','Ungespeicherte Änderungen','تغييرات غير محفوظة'],
 'Archive unlocked':['Archivo desbloqueado','Archive déverrouillée','Archiv entsperrt','الأرشيف مفتوح'],
 'Settings':['Configuración','Paramètres','Einstellungen','الإعدادات'],
 'Privacy policy':['Política de privacidad','Politique de confidentialité','Datenschutzerklärung','سياسة الخصوصية'],
 'Projects':['Proyectos','Projets','Projekte','المشاريع'],
 'My conversations':['Mis conversaciones','Mes conversations','Meine Unterhaltungen','محادثاتي'],
 'Private archive':['Archivo privado','Archive privée','Privates Archiv','الأرشيف الخاص'],
 'Preferences & memory':['Preferencias y memoria','Préférences et mémoire','Einstellungen und Gedächtnis','التفضيلات والذاكرة'],
 'Advanced workspace':['Espacio de trabajo avanzado','Espace de travail avancé','Erweiterter Arbeitsbereich','مساحة العمل المتقدمة'],
 'Chat':['Chat','Conversation','Chat','المحادثة'],
 'Save':['Guardar','Enregistrer','Speichern','حفظ'],
 'Save session':['Guardar sesión','Enregistrer la session','Sitzung speichern','حفظ الجلسة'],
 'Save encrypted session':['Guardar sesión cifrada','Enregistrer la session chiffrée','Verschlüsselte Sitzung speichern','حفظ الجلسة المشفّرة'],
 'Set up private archive':['Configurar archivo privado','Configurer une archive privée','Privates Archiv einrichten','إعداد الأرشيف الخاص'],
 'Response mode':['Modo de respuesta','Mode de réponse','Antwortmodus','وضع الإجابة'],
 'Connected AI':['IA conectada','IA connectée','Verbundene KI','الذكاء الاصطناعي المتصل'],
 'Connected AI model':['Modelo de IA conectado','Modèle d’IA connecté','Verbundenes KI-Modell','نموذج ذكاء اصطناعي متصل'],
 'AI model options':['Opciones del modelo de IA','Options du modèle d’IA','KI-Modelloptionen','خيارات نموذج الذكاء الاصطناعي'],
 'Model settings':['Configuración del modelo','Paramètres du modèle','Modelleinstellungen','إعدادات النموذج'],
 'On-device AI':['IA en el dispositivo','IA sur l’appareil','KI auf dem Gerät','الذكاء الاصطناعي على الجهاز'],
 'Model':['Modelo','Modèle','Modell','النموذج'],
 'Study mode':['Modo de estudio','Mode étude','Lernmodus','وضع الدراسة'],
 'Writing':['Escritura','Rédaction','Schreiben','الكتابة'],
 'Research':['Investigación','Recherche','Recherche','البحث'],
 'Data analysis':['Análisis de datos','Analyse de données','Datenanalyse','تحليل البيانات'],
 'Integrated local data analysis':['Análisis de datos local','Analyse locale de données','Lokale Datenanalyse','تحليل البيانات محليًا'],
 'Analyze selected data':['Analizar datos seleccionados','Analyser les données choisies','Ausgewählte Daten analysieren','تحليل البيانات المحددة'],
 'Download summary (.xlsx)':['Descargar resumen (.xlsx)','Télécharger le bilan (.xlsx)','Übersicht herunterladen (.xlsx)','تنزيل الملخّص (.xlsx)'],
 'Music Lab':['Laboratorio musical','Atelier musical','Musiklabor','مختبر الموسيقى'],
 'Orchestra & vocal':['Orquesta y voz','Orchestre et voix','Orchester und Gesang','الأوركسترا والغناء'],
 'Charts':['Gráficos','Graphiques','Diagramme','الرسوم البيانية'],
 'Sources':['Fuentes','Sources','Quellen','المصادر'],
 'Assistant & memory':['Asistente y memoria','Assistant et mémoire','Assistent und Gedächtnis','المساعد والذاكرة'],
 'Code':['Código','Code','Code','البرمجة'],
 'Reminders':['Recordatorios','Rappels','Erinnerungen','التذكيرات'],
 'Tasks':['Tareas','Tâches','Aufgaben','المهام'],
 'Astrology':['Astrología','Astrologie','Astrologie','التنجيم'],
 'Sky':['Cielo','Ciel','Himmel','السماء'],
 'Dictate':['Dictar','Dicter','Diktieren','الإملاء الصوتي'],
 'Connections':['Conexiones','Connexions','Verbindungen','الاتصالات'],
 'Image':['Imagen','Image','Bild','صورة'],
 'Stop':['Detener','Arrêter','Stoppen','إيقاف'],
 'Close':['Cerrar','Fermer','Schließen','إغلاق'],
 'Unlock':['Desbloquear','Déverrouiller','Entsperren','فتح القفل'],
 'Create archive':['Crear archivo','Créer une archive','Archiv erstellen','إنشاء أرشيف'],
 'Encrypted backup':['Copia de seguridad cifrada','Sauvegarde chiffrée','Verschlüsselte Sicherung','نسخة احتياطية مشفّرة'],
 'No matching conversations in this local session.':['No hay conversaciones coincidentes en esta sesión.','Aucune conversation correspondante dans cette session.','Keine passenden Unterhaltungen in dieser Sitzung.','لا توجد محادثات مطابقة في هذه الجلسة.'],
 'No account needed.':['No necesitas una cuenta.','Aucun compte nécessaire.','Kein Konto erforderlich.','لا حاجة إلى حساب.'],
});
function label(code,en,fa=en){
 if(code==='fa')return fa;
 return Object.hasOwn(labels,en)?labels[en][interfaceCodes.indexOf(code)]??en:en;
}
function direction(code){return code==='fa'||code==='ar'?'rtl':'ltr'}
function isBuiltin(code){return Object.hasOwn(builtins,code)}
function isAnswer(code){return code==='auto'||Object.hasOwn(answers,code)}
const guides={
 es:[
  q=>`Guía local · sin modelo generativo.\n\nPara «${q}», define qué resultado buscas y con qué ejemplo o fuente podrías comprobarlo.`,
  q=>`Guía local · decisión\n\nPara «${q}», elige tu criterio principal y compara las opciones. ¿Qué evidencia cambiaría tu decisión?`,
  q=>`Guía local · estudio\n\n¿Qué parte de «${q}» te cuesta más? Explícala con tus palabras, busca un ejemplo y comprueba tu explicación.`],
 fr:[
  q=>`Guide local · sans modèle génératif.\n\nPour « ${q} », précisez le résultat attendu et un exemple ou une source qui permettrait de le vérifier.`,
  q=>`Guide local · décision\n\nPour « ${q} », choisissez votre critère principal et comparez les options. Quel élément vous ferait changer d’avis ?`,
  q=>`Guide local · étude\n\nQuelle partie de « ${q} » vous pose problème ? Reformulez-la, trouvez un exemple puis vérifiez votre explication.`],
 de:[
  q=>`Lokaler Leitfaden · ohne generatives Modell.\n\nZu „${q}“: Formuliere dein Ziel und nenne ein Beispiel oder eine Quelle, mit der du es prüfen kannst.`,
  q=>`Lokaler Leitfaden · Entscheidung\n\nZu „${q}“: Lege dein wichtigstes Kriterium fest und vergleiche die Optionen. Welche Information würde deine Entscheidung ändern?`,
  q=>`Lokaler Leitfaden · Lernen\n\nWelcher Teil von „${q}“ ist unklar? Erkläre ihn in eigenen Worten, finde ein Beispiel und überprüfe deine Erklärung.`],
 ar:[
  q=>`دليل محلي · دون نموذج توليدي.\n\nبخصوص «${q}»، حدّد النتيجة التي تريدها، ثم ابحث عن مثال أو مصدر يساعدك على التحقّق منها.`,
  q=>`دليل محلي · اتخاذ القرار\n\nبخصوص «${q}»، حدّد أهم معيار لديك وقارن الخيارات. ما المعلومات التي قد تغيّر قرارك؟`,
  q=>`دليل محلي · الدراسة\n\nما الجزء غير الواضح في «${q}»؟ اشرحه بكلماتك، ثم ابحث عن مثال وتحقّق من شرحك.`]
};
function guide(code,input,study=false,choice=false){
 if(!Object.hasOwn(guides,code))return null;
 const cue={es:/^(?:debería|qué opción|qué me conviene)|elegir entre|pros y contras/iu,fr:/^(?:devrais-je|quelle option)|choisir entre|avantages et inconvénients/iu,de:/^(?:soll ich|welche option)|vor- und nachteile|entscheiden zwischen/iu,ar:/^(?:هل ينبغي|هل أختار|أيهما|أي خيار)|مزايا وعيوب/u}[code];
 return guides[code][study?2:choice||cue.test(input.trim())?1:0](Array.from(input).slice(0,160).join(''));
}
function savedPreference(key,valid,fallback){
 try{const value=root.localStorage.getItem('nexus-studio-'+key);if(valid(value))return value}catch{}
 return fallback;
}
function savePreference(key,value){try{root.localStorage.setItem('nexus-studio-'+key,value)}catch{}}
class Registry{
 #packs=new Map();
 get(code){return this.#packs.get(code)||null}
 install(raw,defaults,{optionalKeys=[],retiredKeys=[]}={}){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES)fail();
  const value=JSON.parse(raw);
  if(!value||value.schema!=='nexus.studio.locale.v1'||typeof value.code!=='string')fail();
  const code=Intl.getCanonicalLocales(value.code)[0];
  if(!code||['en','fa'].includes(code)||!['ltr','rtl'].includes(value.dir)||!value.messages||typeof value.messages!=='object'||Array.isArray(value.messages))fail();
  // New labels can fall back to defaults while earlier packs retain their translations.
  const missing=Object.keys(defaults).filter(key=>!Object.hasOwn(value.messages,key));
  if(missing.some(key=>!optionalKeys.includes(key))||
     Object.entries(value.messages).some(([key,label])=>(!Object.hasOwn(defaults,key)&&!retiredKeys.includes(key))||
      typeof label!=='string'||!label.trim()||label.length>1500))fail();
  if(!this.#packs.has(code)&&this.#packs.size>=MAX_PACKS)fail();
  const translations=Object.fromEntries(Object.entries(value.messages).filter(([key])=>Object.hasOwn(defaults,key)));
  const pack=Object.freeze({code,dir:value.dir,messages:Object.freeze({...defaults,...translations})});
  this.#packs.set(code,pack);return pack;
 }
}
root.NexusLocales=Object.freeze({Registry,MAX_BYTES,MAX_PACKS,builtins,answers,label,direction,isBuiltin,isAnswer,guide,savedPreference,savePreference});
})(globalThis);
