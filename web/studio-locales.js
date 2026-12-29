/* Tab-local, bounded label packs. No project state or executable content. */
(function(root){'use strict';
const MAX_BYTES=64000,MAX_PACKS=8,fail=()=>{throw Error('language-pack')};
const interfaceCodes=['es','fr','de','ar','nl'];
const builtins=Object.freeze({en:'English',fa:'فارسی',es:'Español',fr:'Français',de:'Deutsch',ar:'العربية',nl:'Nederlands'});
const answers=Object.freeze({...builtins,it:'Italiano',pt:'Português',tr:'Türkçe',ru:'Русский',hi:'हिन्दी',ja:'日本語',ko:'한국어','zh-Hans':'简体中文'});
function browserLanguage(tags){
 for(const tag of tags||[]){
  const code=String(tag).toLowerCase().split('-')[0];
  if(isBuiltin(code))return code;
 }
 return 'en';
}
const labels=Object.freeze({
 'Online chat ready · Switch to OpenRouter':['Chat listo · Cambiar a OpenRouter','Chat prêt · Passer à OpenRouter','Chat bereit · Zu OpenRouter wechseln','الدردشة جاهزة · الانتقال إلى OpenRouter','Chat gereed · Naar OpenRouter'],
 'Responding…':['Respondiendo…','Réponse en cours…','Antwort wird erstellt…','جارٍ الرد…','Antwoord wordt opgesteld…'],
 'Model details':['Detalles del modelo','Détails du modèle','Modelldetails','تفاصيل النموذج','Modeldetails'],
 'Not independently verified':['Sin verificación independiente','Sans vérification indépendante','Nicht unabhängig geprüft','لم يخضع لتحقق مستقل','Niet onafhankelijk gecontroleerd'],
 'Online AI chat is not enabled. The local guide is not generative AI.':['Chat desactivado. La guía local no genera texto con IA.','Chat désactivé. Le guide local est sans IA générative.','Chat deaktiviert. Lokale Hilfe ohne generative KI.','الدردشة معطلة. الدليل المحلي لا يستخدم ذكاءً توليديًا.','Chat uitgeschakeld. Lokale hulp zonder generatieve AI.'],
 'Online AI chat is not confirmed. You can check again without sending your message.':['Chat sin confirmar. Comprueba sin enviar.','Chat non confirmé. Vérifiez sans envoyer.','Chat unbestätigt. Ohne Senden prüfen.','الاتصال غير مؤكد. تحقّق دون إرسال.','Chat niet bevestigd. Controleer zonder te verzenden.'],
 'Compare two choices offline':['Comparar dos opciones sin conexión','Comparer deux options hors ligne','Zwei Optionen offline vergleichen','قارن خيارين دون اتصال','Twee opties offline vergelijken'],
 'Check online chat':['Comprobar el chat','Vérifier le chat','Chat prüfen','تحقّق من الدردشة','Chat controleren'],
 'Checking online chat… No message is sent.':['Comprobando sin enviar tu mensaje…','Vérification sans envoi du message…','Prüfung ohne Nachrichtenversand…','جارٍ التحقق دون إرسال رسالتك…','Controleren zonder bericht te versturen…'],
 'The online provider is temporarily busy. Check again later; your draft is kept.':['Servicio ocupado. Tu borrador sigue aquí.','Service occupé. Votre brouillon reste ici.','Dienst ausgelastet. Dein Entwurf bleibt hier.','الخدمة مشغولة. مسودتك محفوظة هنا.','Dienst bezet. Je concept blijft hier.'],
 'Shared limit. Check again around {time} (local time).':['Límite compartido. Vuelve hacia las {time} (hora local).','Quota partagé atteint. Réessayez vers {time} (heure locale).','Limit erreicht. Gegen {time} erneut prüfen (Ortszeit).','نفدت الحصة المشتركة. تحقّق نحو {time} بالتوقيت المحلي.','Gedeelde limiet bereikt. Probeer rond {time} (lokale tijd).'],
 'Explore on-device English drafts (167 MB download)':['Borradores locales en inglés (167 MB)','Brouillons locaux en anglais (167 Mo)','Englische Entwürfe auf dem Gerät (167 MB)','مسودات إنجليزية على الجهاز (تنزيل 167 م.ب.)','Lokale Engelse concepten (167 MB)'],
 'Online · OpenRouter':['En línea · OpenRouter','En ligne · OpenRouter','Online · OpenRouter','عبر الإنترنت · OpenRouter','Online · OpenRouter'],
 'Language':['Idioma','Langue','Sprache','اللغة',"Taal"],
 'Interface language':['Idioma de la interfaz','Langue de l’interface','Sprache der Oberfläche','لغة الواجهة',"Interfacetaal"],
 'Answer language':['Idioma de la respuesta','Langue de réponse','Antwortsprache','لغة الإجابة',"Antwoordtaal"],
 'Automatic':['Automático','Automatique','Automatisch','تلقائي',"Automatisch"],
 'Connected models follow the current message by default. For English and Persian interfaces, local guides follow the current message when set to Automatic.':['Por defecto, el modelo conectado sigue el idioma del mensaje. La guía local usa el idioma de la interfaz en modo automático.','Par défaut, le modèle connecté suit la langue du message. En mode automatique, le guide local utilise la langue de l’interface.','Das verbundene Modell folgt standardmäßig der Nachrichtensprache. Der lokale Leitfaden verwendet im Automatikmodus die Oberflächensprache.','يتبع النموذج المتصل لغة الرسالة افتراضيًا. ويستخدم الدليل المحلي لغة الواجهة في الوضع التلقائي.',"Het verbonden model volgt standaard de taal van je bericht. De lokale gids gebruikt bij Automatisch de interfacetaal."],
 'Some advanced tools display English labels. The small on-device model is designed for short English drafts.':['Algunas herramientas avanzadas tienen etiquetas en inglés. El modelo pequeño del dispositivo está pensado para borradores breves en inglés.','Certains outils avancés affichent des libellés en anglais. Le petit modèle sur l’appareil est conçu pour de courts brouillons en anglais.','Einige erweiterte Werkzeuge zeigen englische Beschriftungen. Das kleine Gerätemodell ist für kurze englische Entwürfe ausgelegt.','تظهر تسميات بعض الأدوات المتقدمة بالإنجليزية. النموذج الصغير على الجهاز مخصص لمسودات قصيرة بالإنجليزية.',"Sommige geavanceerde hulpmiddelen hebben Engelse labels. Het kleine model op je apparaat is bedoeld voor korte Engelse conceptteksten."],
 'How can I help?':['¿En qué puedo ayudarte?','Comment puis-je vous aider ?','Wie kann ich helfen?','كيف يمكنني مساعدتك؟',"Waarmee kan ik je helpen?"],
 'Write a message…':['Escribe un mensaje…','Écrivez un message…','Schreib eine Nachricht…','اكتب رسالة…',"Schrijf een bericht…"],
 'Your message':['Tu mensaje','Votre message','Deine Nachricht','رسالتك',"Je bericht"],
 'Conversation':['Conversación','Conversation','Unterhaltung','المحادثة',"Gesprek"],
 'Conversation actions':['Acciones de conversación','Actions de conversation','Unterhaltungsaktionen','إجراءات المحادثة',"Gespreksacties"],
 'Conversation options':['Opciones de conversación','Options de conversation','Unterhaltungsoptionen','خيارات المحادثة',"Gespreksopties"],
 'Getting started':['Primeros pasos','Premiers pas','Erste Schritte','البدء',"Aan de slag"],
 'Send':['Enviar','Envoyer','Senden','إرسال',"Verzenden"],
 'Send to provider':['Enviar al proveedor','Envoyer au fournisseur','An Anbieter senden','إرسال إلى المزوّد',"Naar aanbieder sturen"],
 'Review and send':['Revisar y enviar','Vérifier et envoyer','Prüfen und senden','مراجعة وإرسال',"Controleren en verzenden"],
 'Exact context to send':['Contexto exacto que se enviará','Contexte exact à envoyer','Genauer Kontext zum Senden','السياق المُرسل بالتحديد',"Exacte context die wordt verzonden"],
 'Add to conversation':['Añadir a la conversación','Ajouter à la conversation','Zur Unterhaltung hinzufügen','إضافة إلى المحادثة',"Aan gesprek toevoegen"],
 'Attach files':['Adjuntar archivos','Joindre des fichiers','Dateien anhängen','إرفاق ملفات',"Bestanden toevoegen"],
 'Attach files to this message':['Adjuntar archivos a este mensaje','Joindre des fichiers à ce message','Dateien an diese Nachricht anhängen','إرفاق ملفات بهذه الرسالة',"Bestanden aan dit bericht toevoegen"],
 'Clear attachments':['Quitar archivos adjuntos','Retirer les pièces jointes','Anhänge entfernen','إزالة المرفقات',"Bijlagen verwijderen"],
 'No model configured. Local guide remains available.':['No hay un modelo configurado. La guía local sigue disponible.','Aucun modèle n’est configuré. Le guide local reste disponible.','Kein Modell konfiguriert. Der lokale Leitfaden bleibt verfügbar.','لم يُضبط أي نموذج. الدليل المحلي متاح.',"Er is geen model ingesteld. De lokale gids is beschikbaar."],
 'Local guide':['Guía local','Guide local','Lokaler Leitfaden','الدليل المحلي',"Lokale gids"],
 'Local reflection guide':['Guía local de reflexión','Guide de réflexion local','Lokaler Reflexionsleitfaden','دليل التفكير المحلي',"Lokale reflectiegids"],
 'Guide — not a generative model':['Guía local · sin modelo generativo','Guide local · sans modèle génératif','Lokaler Leitfaden · ohne generatives Modell','دليل محلي · دون نموذج توليدي',"Gids zonder generatief model"],
 'You':['Tú','Vous','Du','أنت',"Jij"],
 'Model draft':['Borrador del modelo','Brouillon du modèle','Modellentwurf','مسودة النموذج',"Concept van het model"],
 'Tools':['Herramientas','Outils','Werkzeuge','الأدوات',"Hulpmiddelen"],
 'Choose a tool':['Elige una herramienta','Choisir un outil','Werkzeug auswählen','اختر أداة',"Kies een hulpmiddel"],
 'Search tools':['Buscar herramientas','Rechercher un outil','Werkzeuge suchen','البحث عن أدوات',"Hulpmiddelen zoeken"],
 'No tools match your search.':['No se encontraron herramientas.','Aucun outil ne correspond.','Keine passenden Werkzeuge.','لا توجد أدوات مطابقة.',"Geen hulpmiddelen gevonden."],
 'Back to message':['Volver al mensaje','Revenir au message','Zurück zur Nachricht','العودة إلى الرسالة',"Terug naar bericht"],
 'Back to chat':['Volver al chat','Revenir à la conversation','Zurück zum Chat','العودة إلى المحادثة',"Terug naar gesprek"],
 'Menu':['Menú','Menu','Menü','القائمة',"Menu"],
 'Close menu':['Cerrar menú','Fermer le menu','Menü schließen','إغلاق القائمة',"Menu sluiten"],
 'New conversation':['Nueva conversación','Nouvelle conversation','Neue Unterhaltung','محادثة جديدة',"Nieuw gesprek"],
 'Conversations':['Conversaciones','Conversations','Unterhaltungen','المحادثات',"Gesprekken"],
 'Search conversations':['Buscar conversaciones','Rechercher des conversations','Unterhaltungen suchen','البحث في المحادثات',"Gesprekken zoeken"],
 'Show archived':['Mostrar archivadas','Afficher les archives','Archivierte anzeigen','إظهار المؤرشفة',"Gearchiveerde gesprekken tonen"],
 'Archived':['Archivada','Archivée','Archiviert','مؤرشفة',"Gearchiveerd"],
 'Temporary · not saved':['Temporal · sin guardar','Temporaire · non enregistré','Temporär · nicht gespeichert','مؤقت · غير محفوظ',"Tijdelijk · niet opgeslagen"],
 'Unsaved changes':['Cambios sin guardar','Modifications non enregistrées','Ungespeicherte Änderungen','تغييرات غير محفوظة',"Niet-opgeslagen wijzigingen"],
 'Archive unlocked':['Archivo desbloqueado','Archive déverrouillée','Archiv entsperrt','الأرشيف مفتوح',"Archief ontgrendeld"],
 'Settings':['Configuración','Paramètres','Einstellungen','الإعدادات',"Instellingen"],
 'Privacy policy':['Política de privacidad','Politique de confidentialité','Datenschutzerklärung','سياسة الخصوصية',"Privacybeleid"],
 'Projects':['Proyectos','Projets','Projekte','المشاريع',"Projecten"],
 'My conversations':['Mis conversaciones','Mes conversations','Meine Unterhaltungen','محادثاتي',"Mijn gesprekken"],
 'Private archive':['Archivo privado','Archive privée','Privates Archiv','الأرشيف الخاص',"Privéarchief"],
 'Preferences & memory':['Preferencias y memoria','Préférences et mémoire','Einstellungen und Gedächtnis','التفضيلات والذاكرة',"Voorkeuren en geheugen"],
 'Advanced workspace':['Espacio de trabajo avanzado','Espace de travail avancé','Erweiterter Arbeitsbereich','مساحة العمل المتقدمة',"Geavanceerde werkruimte"],
 'Chat':['Chat','Conversation','Chat','المحادثة',"Chat"],
 'Save':['Guardar','Enregistrer','Speichern','حفظ',"Opslaan"],
 'Save session':['Guardar sesión','Enregistrer la session','Sitzung speichern','حفظ الجلسة',"Sessie opslaan"],
 'Save encrypted session':['Guardar sesión cifrada','Enregistrer la session chiffrée','Verschlüsselte Sitzung speichern','حفظ الجلسة المشفّرة',"Sessie versleuteld opslaan"],
 'Set up private archive':['Configurar archivo privado','Configurer une archive privée','Privates Archiv einrichten','إعداد الأرشيف الخاص',"Privéarchief instellen"],
 'Response mode':['Modo de respuesta','Mode de réponse','Antwortmodus','وضع الإجابة',"Antwoordmodus"],
 'Connected AI':['IA conectada','IA connectée','Verbundene KI','الذكاء الاصطناعي المتصل',"Verbonden AI"],
 'Connected AI model':['Modelo de IA conectado','Modèle d’IA connecté','Verbundenes KI-Modell','نموذج ذكاء اصطناعي متصل',"Verbonden AI-model"],
 'AI model options':['Opciones del modelo de IA','Options du modèle d’IA','KI-Modelloptionen','خيارات نموذج الذكاء الاصطناعي',"AI-modelopties"],
 'Model settings':['Configuración del modelo','Paramètres du modèle','Modelleinstellungen','إعدادات النموذج',"Modelinstellingen"],
 'On-device AI':['IA en el dispositivo','IA sur l’appareil','KI auf dem Gerät','الذكاء الاصطناعي على الجهاز',"AI op je apparaat"],
 'Model':['Modelo','Modèle','Modell','النموذج',"Model"],
 'Study mode':['Modo de estudio','Mode étude','Lernmodus','وضع الدراسة',"Studiemodus"],
 'Writing':['Escritura','Rédaction','Schreiben','الكتابة',"Schrijven"],
 'Research':['Investigación','Recherche','Recherche','البحث',"Onderzoek"],
 'Data analysis':['Análisis de datos','Analyse de données','Datenanalyse','تحليل البيانات',"Gegevensanalyse"],
 'Integrated local data analysis':['Análisis de datos local','Analyse locale de données','Lokale Datenanalyse','تحليل البيانات محليًا',"Geïntegreerde lokale gegevensanalyse"],
 'Analyze selected data':['Analizar datos seleccionados','Analyser les données choisies','Ausgewählte Daten analysieren','تحليل البيانات المحددة',"Geselecteerde gegevens analyseren"],
 'Download summary (.xlsx)':['Descargar resumen (.xlsx)','Télécharger le bilan (.xlsx)','Übersicht herunterladen (.xlsx)','تنزيل الملخّص (.xlsx)',"Samenvatting downloaden (.xlsx)"],
 'Music Lab':['Laboratorio musical','Atelier musical','Musiklabor','مختبر الموسيقى',"Muzieklab"],
 'Orchestra & vocal':['Orquesta y voz','Orchestre et voix','Orchester und Gesang','الأوركسترا والغناء',"Orkest en zang"],
 'Charts':['Gráficos','Graphiques','Diagramme','الرسوم البيانية',"Grafieken"],
 'Sources':['Fuentes','Sources','Quellen','المصادر',"Bronnen"],
 'Assistant & memory':['Asistente y memoria','Assistant et mémoire','Assistent und Gedächtnis','المساعد والذاكرة',"Assistent en geheugen"],
 'Code':['Código','Code','Code','البرمجة',"Code"],
 'Reminders':['Recordatorios','Rappels','Erinnerungen','التذكيرات',"Herinneringen"],
 'Tasks':['Tareas','Tâches','Aufgaben','المهام',"Taken"],
 'Astrology':['Astrología','Astrologie','Astrologie','التنجيم',"Astrologie"],
 'Sky':['Cielo','Ciel','Himmel','السماء',"Hemel"],
 'Dictate':['Dictar','Dicter','Diktieren','الإملاء الصوتي',"Dicteren"],
 'Connections':['Conexiones','Connexions','Verbindungen','الاتصالات',"Verbindingen"],
 'Image':['Imagen','Image','Bild','صورة',"Afbeelding"],
 'Stop':['Detener','Arrêter','Stoppen','إيقاف',"Stoppen"],
 'Close':['Cerrar','Fermer','Schließen','إغلاق',"Sluiten"],
 'Unlock':['Desbloquear','Déverrouiller','Entsperren','فتح القفل',"Ontgrendelen"],
 'Create archive':['Crear archivo','Créer une archive','Archiv erstellen','إنشاء أرشيف',"Archief maken"],
 'Encrypted backup':['Copia de seguridad cifrada','Sauvegarde chiffrée','Verschlüsselte Sicherung','نسخة احتياطية مشفّرة',"Versleutelde back-up"],
 'No matching conversations in this local session.':['No hay conversaciones coincidentes en esta sesión.','Aucune conversation correspondante dans cette session.','Keine passenden Unterhaltungen in dieser Sitzung.','لا توجد محادثات مطابقة في هذه الجلسة.',"Geen bijpassende gesprekken in deze lokale sessie."],
 'Continue':['Continúa','Continuez','Weiter','تابع','Ga verder'],
 'Incomplete answer (length limit reached)':['Respuesta incompleta (límite de longitud alcanzado)','Réponse incomplète (limite de longueur atteinte)','Unvollständige Antwort (Längenlimit erreicht)','رد غير مكتمل (بلغ حد الطول)','Onvolledig antwoord (lengtelimiet bereikt)'],
 'Length limit reached':['Límite de longitud alcanzado','Limite de longueur atteinte','Längenlimit erreicht','بلغ الرد حد الطول','Lengtelimiet bereikt'],
 'Draft continuation':['Preparar continuación','Préparer la suite','Fortsetzung vorbereiten','حضّر طلب المتابعة','Vervolg voorbereiden'],
 'Include the part to continue in your message.':['Incluye el fragmento que quieres continuar.','Ajoutez le passage à poursuivre.','Füge den Abschnitt zum Fortsetzen ein.','أضف الجزء الذي تريد متابعته إلى رسالتك.','Voeg het fragment toe waarop je wilt voortbouwen.'],
 'Doubling these priorities one at a time changes the lead or creates a tie':['Prioridades que cambian el resultado al duplicar su peso por separado','Critères qui changent le classement si on double leur poids séparément','Diese Kriterien verändern bei einzeln verdoppeltem Gewicht die Rangfolge','معايير تتغير النتيجة عند مضاعفة وزن كل منها على حدة','Deze criteria veranderen de uitslag als je ze afzonderlijk dubbel telt'],
 'No account needed.':['No necesitas una cuenta.','Aucun compte nécessaire.','Kein Konto erforderlich.','لا حاجة إلى حساب.',"Geen account nodig."],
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
  q=>`دليل محلي · الدراسة\n\nما الجزء غير الواضح في «${q}»؟ اشرحه بكلماتك، ثم ابحث عن مثال وتحقّق من شرحك.`],
 'nl':[
  q=>`Lokale gids · zonder generatief model.\n\nWelk resultaat zoek je bij «${q}»? Met welk voorbeeld of welke bron kun je het toetsen?`,
  q=>`Lokale gids · zonder generatief model.\n\nWat weegt voor jou het zwaarst bij «${q}»? Vergelijk de opties. Welke informatie zou je keuze veranderen?`,
  q=>`Lokale gids · zonder generatief model.\n\nWelk deel van «${q}» is onduidelijk? Leg het in eigen woorden uit en toets je uitleg met een voorbeeld.`],
 'it':[
  q=>`Guida locale · senza modello generativo.\n\nPer «${q}», quale risultato cerchi? Con quale esempio o fonte puoi verificarlo?`,
  q=>`Guida locale · senza modello generativo.\n\nPer «${q}», confronta le opzioni secondo il criterio più importante per te. Cosa ti farebbe cambiare idea?`,
  q=>`Guida locale · senza modello generativo.\n\nQuale parte di «${q}» ti sembra poco chiara? Spiegala con parole tue e verifica la spiegazione con un esempio.`],
 'pt':[
  q=>`Guia local · sem modelo generativo.\n\nPara «${q}», que resultado procura? Que exemplo ou fonte permite verificá-lo?`,
  q=>`Guia local · sem modelo generativo.\n\nEm «${q}», compare as opções segundo a sua prioridade. Que informação mudaria a sua escolha?`,
  q=>`Guia local · sem modelo generativo.\n\nQue parte de «${q}» precisa de esclarecimento? Explique com as suas palavras e teste a explicação com um exemplo.`],
 'tr':[
  q=>`Yerel rehber · üretken model kullanılmaz.\n\n“${q}” için nasıl bir sonuç istiyorsun? Bunu hangi örnek veya kaynakla kontrol edebilirsin?`,
  q=>`Yerel rehber · üretken model kullanılmaz.\n\n“${q}” için seçenekleri önceliğine göre karşılaştır. Hangi bilgi kararını değiştirirdi?`,
  q=>`Yerel rehber · üretken model kullanılmaz.\n\n“${q}” konusunda hangi nokta belirsiz? Kendi sözlerinle açıkla ve bir örnekle kontrol et.`],
 'ru':[
  q=>`Локальный помощник · без генеративной модели.\n\nКакого результата вы хотите добиться в вопросе «${q}»? Какой пример или источник поможет его проверить?`,
  q=>`Локальный помощник · без генеративной модели.\n\nСравните варианты для «${q}» по важному для вас критерию. Какая информация изменила бы ваш выбор?`,
  q=>`Локальный помощник · без генеративной модели.\n\nЧто для вас неясно в «${q}»? Объясните своими словами и проверьте объяснение на примере.`],
 'hi':[
  q=>`स्थानीय मार्गदर्शक · जनरेटिव मॉडल के बिना।\n\n“${q}” में आप क्या हासिल करना चाहते हैं? किस उदाहरण या स्रोत से इसकी जाँच कर सकते हैं?`,
  q=>`स्थानीय मार्गदर्शक · जनरेटिव मॉडल के बिना।\n\n“${q}” के विकल्पों को अपनी प्राथमिकता के आधार पर परखें। कौन सी जानकारी आपका निर्णय बदल सकती है?`,
  q=>`स्थानीय मार्गदर्शक · जनरेटिव मॉडल के बिना।\n\n“${q}” का कौन सा हिस्सा समझना मुश्किल है? उसे अपने शब्दों में समझाएँ और एक उदाहरण से जाँचें।`],
 'ja':[
  q=>`ローカルガイド（生成モデルは使用しません）\n\n「${q}」で何を達成したいですか。どのような例や資料で確かめられますか。`,
  q=>`ローカルガイド（生成モデルは使用しません）\n\n「${q}」の選択肢を、自分が重視する点に沿って比べてみましょう。どんな情報があれば判断が変わりますか。`,
  q=>`ローカルガイド（生成モデルは使用しません）\n\n「${q}」のどの部分が分かりにくいですか。自分の言葉で説明し、具体例で確かめてみましょう。`],
 'ko':[
  q=>`로컬 가이드 · 생성 모델을 사용하지 않습니다.\n\n‘${q}’에서 원하는 결과는 무엇인가요? 어떤 예시나 자료로 확인할 수 있나요?`,
  q=>`로컬 가이드 · 생성 모델을 사용하지 않습니다.\n\n‘${q}’의 선택지를 가장 중요한 기준에 따라 비교해 보세요. 어떤 정보가 있다면 선택이 달라질까요?`,
  q=>`로컬 가이드 · 생성 모델을 사용하지 않습니다.\n\n‘${q}’의 어느 부분이 어려운가요? 자신의 말로 설명하고 예시로 확인해 보세요.`],
 'zh-Hans':[
  q=>`本地指南（不使用生成模型）\n\n对于“${q}”，你希望得到什么结果？可以用哪个例子或来源来验证？`,
  q=>`本地指南（不使用生成模型）\n\n对于“${q}”，请按你最看重的标准比较选项。什么信息会改变你的选择？`,
  q=>`本地指南（不使用生成模型）\n\n“${q}”的哪一部分不容易理解？试着用自己的话解释，再用一个例子检验。`]
};
// Only fixed hints enter the reviewed request. Never treat a hint as a tool call.
function taskHint({explicitContinuation,normalized,asksForChoice},input,study=false){
 if(study)return 'Study mode: teach one concept through a worked example and a short practice question. Give a full answer when asked.';
 if(explicitContinuation(input))return 'Continue the last task in the same language and format without repeating completed parts. Ask for missing context if needed.';
 const q=normalized(input.slice(0,1200)).trim();
 if(/^(?:what (?:is|are|does)|who|define|explain)\b|^(?:چرا|تعریف|معنی)\s|(?:چیست|یعنی چه|چیه)[؟?]?$/u.test(q))return '';
 if(/^(?:translate\b|ترجمه (?:کن|به)|traduis\b|traduce\b|übersetz|vertaal\b|ترجم)/u.test(q))
  return 'Translate faithfully, preserving formatting, numbers and tone. Return only the translation unless asked otherwise.';
 if(/^(?:revise|rewrite|shorten|بازنویسی|اصلاح کن|کوتاهتر|خودتو نقد|خودنقدی|réécris|reescribe|überarbeite|herschrijf|أعد صیاغ)/u.test(q))
  return 'Deliver the revision itself. Preserve facts, voice and prior constraints. Fix specific defects without adding unsupported claims.';
 if(/^(?:write (?:me )?(?:a |an )?(?:reply|letter|email)|draft (?:a |an )?(?:reply|letter|email)|ایمیل بنویس|یه ایمیل|نامه بنویس)/u.test(q))
  return 'Write ready-to-use wording for the audience. Respect length and tone. Do not invent dates, promises or personal details.';
 if(asksForChoice(q)||/^(?:welke optie|moet ik|devrais-je|quelle option|soll ich|welche option|debería|qué opción|هل أختار|أیهما)/u.test(q))return 'Compare feasible options against the stated priorities. Identify what could reverse the ranking and a small test. Leave the choice to the user.';
 if(/\b(?:debug|refactor|write code|unit tests?|traceback)\b|برنامه نویسی|برنامهنویسی|کد بنویس|باگ|خطای کد/u.test(q))
  return 'Prefer a minimal working fix and a boundary test. Distinguish expected from actually observed results.';
 if(/\b(?:correlation|dataset|statistics|analyse data|analyze data|csv)\b|همبستگی|تحلیل داده|آمار/u.test(q))
  return 'Use supplied values only. Check units, missing data and denominators. Distinguish association from causation.';
 if(/\b(?:citation|research paper|references|evidence|doi)\b|منابع علمی|پژوهش|استناد/u.test(q))
  return 'Connect each claim to supplied evidence. Identify gaps and contrary findings. Never invent references or imply a live search.';
 if(/\b(?:write|compose|arrange|create|revise)\b.*\b(?:song|lyrics|orchestration|melody)\b|(?:آهنگ|ترانه|ارکستراسیون|ملودی).*(?:بساز|بنویس|تنظیم|اصلاح)/u.test(q))
  return 'Respect the requested voice, instruments and form. Develop a recurring motif with variation. Give concrete musical or lyrical material.';
 return '';
}
function guide(code,input,study=false,choice=false){
 if(!Object.hasOwn(guides,code))return null;
 const cue={es:/^(?:debería|qué opción|qué me conviene)|elegir entre|pros y contras/iu,fr:/^(?:devrais-je|quelle option)|choisir entre|avantages et inconvénients/iu,de:/^(?:soll ich|welche option)|vor- und nachteile|entscheiden zwischen/iu,ar:/^(?:هل ينبغي|هل أختار|أيهما|أي خيار)|مزايا وعيوب/u,
  'nl':/^(?:moet ik|welke optie)/iu,
  'it':/^(?:dovrei|quale opzione)/iu,
  'pt':/^(?:devo|qual opção)/iu,
  'tr':/^(?:hangi seçenek|hangisini seç)/iu,
  'ru':/^(?:стоит ли|какой вариант)/iu,
  'hi':/^(?:क्या मुझे|कौन सा विकल्प)/iu,
  'ja':/^(?:どちら|どの選択肢)/iu,
  'ko':/^(?:어느 쪽|어떤 선택)/iu,
  'zh-Hans':/^(?:我应该|哪个选项|哪种方案)/iu}[code];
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
root.NexusLocales=Object.freeze({Registry,MAX_BYTES,MAX_PACKS,builtins,answers,label,direction,isBuiltin,isAnswer,guide,taskHint,browserLanguage,savedPreference,savePreference});
})(globalThis);
