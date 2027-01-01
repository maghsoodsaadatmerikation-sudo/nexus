/* Tab-local, bounded label packs. No project state or executable content. */
(function(root){'use strict';
const MAX_BYTES=64000,MAX_PACKS=8,fail=()=>{throw Error('language-pack')};
const interfaceCodes=['es','fr','de','ar','nl','zh-Hans','hi'];
const builtins=Object.freeze({en:'English',fa:'فارسی',es:'Español',fr:'Français',de:'Deutsch',ar:'العربية',nl:'Nederlands','zh-Hans':'简体中文',hi:'हिन्दी'});
const answers=Object.freeze({...builtins,it:'Italiano',pt:'Português',tr:'Türkçe',ru:'Русский',ja:'日本語',ko:'한국어'});
function browserLanguage(tags){
 for(const tag of tags||[]){
  const parts=String(tag).toLowerCase().split('-');
  // Do not assume a traditional-Chinese browser prefers the simplified script.
  if(parts[0]==='zh'){
   if(parts.includes('hant')||parts.some(part=>['tw','hk','mo'].includes(part)))continue;
   if(parts.length===1||parts.includes('hans')||parts.some(part=>['cn','sg'].includes(part)))return 'zh-Hans';
   continue;
  }
  if(isBuiltin(parts[0]))return parts[0];
 }
 return 'en';
}
const labels=Object.freeze({
 'Quick local tools':['Herramientas locales','Outils locaux','Lokale Werkzeuge','أدوات محلية','Lokale hulpmiddelen','本地快捷工具','स्थानीय टूल'],
 'Online chat ready · Switch to OpenRouter':['Chat listo · Cambiar a OpenRouter','Chat prêt · Passer à OpenRouter','Chat bereit · Zu OpenRouter wechseln','الدردشة جاهزة · الانتقال إلى OpenRouter','Chat gereed · Naar OpenRouter',"在线聊天已就绪 · 切换到 OpenRouter","ऑनलाइन चैट तैयार है · OpenRouter पर जाएँ"],
 'Responding…':['Respondiendo…','Réponse en cours…','Antwort wird erstellt…','جارٍ الرد…','Antwoord wordt opgesteld…',"正在回复…","जवाब तैयार हो रहा है…"],
 'Model details':['Detalles del modelo','Détails du modèle','Modelldetails','تفاصيل النموذج','Modeldetails',"模型详情","मॉडल का विवरण"],
 'Not independently verified':['Sin verificación independiente','Sans vérification indépendante','Nicht unabhängig geprüft','لم يخضع لتحقق مستقل','Niet onafhankelijk gecontroleerd',"未经独立验证","स्वतंत्र रूप से सत्यापित नहीं"],
 'Online AI chat is not enabled. The local guide is not generative AI.':['Chat desactivado. La guía local no genera texto con IA.','Chat désactivé. Le guide local est sans IA générative.','Chat deaktiviert. Lokale Hilfe ohne generative KI.','الدردشة معطلة. الدليل المحلي لا يستخدم ذكاءً توليديًا.','Chat uitgeschakeld. Lokale hulp zonder generatieve AI.',"在线 AI 聊天未启用。本地指南不使用生成式 AI。","ऑनलाइन AI चैट चालू नहीं है। स्थानीय मार्गदर्शक जनरेटिव AI नहीं है।"],
 'Online AI chat is not confirmed. You can check again without sending your message.':['Chat sin confirmar. Comprueba sin enviar.','Chat non confirmé. Vérifiez sans envoyer.','Chat unbestätigt. Ohne Senden prüfen.','الاتصال غير مؤكد. تحقّق دون إرسال.','Chat niet bevestigd. Controleer zonder te verzenden.',"尚未确认在线 AI 聊天可用。可以在不发送消息的情况下重新检查。","ऑनलाइन AI चैट की उपलब्धता की पुष्टि नहीं हुई है। अपना संदेश भेजे बिना दोबारा जाँचें।"],
 'Compare two choices offline':['Comparar dos opciones sin conexión','Comparer deux options hors ligne','Zwei Optionen offline vergleichen','قارن خيارين دون اتصال','Twee opties offline vergelijken',"离线比较两个选项","दो विकल्पों की ऑफ़लाइन तुलना करें"],
 'Check online chat':['Comprobar el chat','Vérifier le chat','Chat prüfen','تحقّق من الدردشة','Chat controleren',"检查在线聊天","ऑनलाइन चैट की जाँच करें"],
 'Checking online chat… No message is sent.':['Comprobando sin enviar tu mensaje…','Vérification sans envoi du message…','Prüfung ohne Nachrichtenversand…','جارٍ التحقق دون إرسال رسالتك…','Controleren zonder bericht te versturen…',"正在检查在线聊天…不会发送消息。","ऑनलाइन चैट की जाँच हो रही है… कोई संदेश नहीं भेजा जाएगा।"],
 'The online provider is temporarily busy. Check again later; your draft is kept.':['Servicio ocupado. Tu borrador sigue aquí.','Service occupé. Votre brouillon reste ici.','Dienst ausgelastet. Dein Entwurf bleibt hier.','الخدمة مشغولة. مسودتك محفوظة هنا.','Dienst bezet. Je concept blijft hier.',"在线服务暂时繁忙。请稍后重试，草稿会保留。","ऑनलाइन सेवा अभी व्यस्त है। बाद में दोबारा जाँचें; आपका ड्राफ़्ट सुरक्षित है।"],
 'Shared limit. Check again around {time} (local time).':['Límite compartido. Vuelve hacia las {time} (hora local).','Quota partagé atteint. Réessayez vers {time} (heure locale).','Limit erreicht. Gegen {time} erneut prüfen (Ortszeit).','نفدت الحصة المشتركة. تحقّق نحو {time} بالتوقيت المحلي.','Gedeelde limiet bereikt. Probeer rond {time} (lokale tijd).',"已达到共享额度。请在当地时间 {time} 左右重试。","साझा सीमा पूरी हो गई है। स्थानीय समय {time} के आसपास दोबारा जाँचें।"],
 'Explore on-device English drafts (167 MB download)':['Borradores locales en inglés (167 MB)','Brouillons locaux en anglais (167 Mo)','Englische Entwürfe auf dem Gerät (167 MB)','مسودات إنجليزية على الجهاز (تنزيل 167 م.ب.)','Lokale Engelse concepten (167 MB)',"体验设备端英语草稿（需下载 167 MB）","डिवाइस पर अंग्रेज़ी ड्राफ़्ट आज़माएँ (167 MB डाउनलोड)"],
 'Online · OpenRouter':['En línea · OpenRouter','En ligne · OpenRouter','Online · OpenRouter','عبر الإنترنت · OpenRouter','Online · OpenRouter',"在线 · OpenRouter","ऑनलाइन · OpenRouter"],
 'Language':['Idioma','Langue','Sprache','اللغة',"Taal","语言","भाषा"],
 'Interface language':['Idioma de la interfaz','Langue de l’interface','Sprache der Oberfläche','لغة الواجهة',"Interfacetaal","界面语言","इंटरफ़ेस की भाषा"],
 'Answer language':['Idioma de la respuesta','Langue de réponse','Antwortsprache','لغة الإجابة',"Antwoordtaal","回答语言","उत्तर की भाषा"],
 'Automatic':['Automático','Automatique','Automatisch','تلقائي',"Automatisch","自动","स्वचालित"],
 'Connected models follow the current message by default. For English and Persian interfaces, local guides follow the current message when set to Automatic.':['Por defecto, el modelo conectado sigue el idioma del mensaje. La guía local usa el idioma de la interfaz en modo automático.','Par défaut, le modèle connecté suit la langue du message. En mode automatique, le guide local utilise la langue de l’interface.','Das verbundene Modell folgt standardmäßig der Nachrichtensprache. Der lokale Leitfaden verwendet im Automatikmodus die Oberflächensprache.','يتبع النموذج المتصل لغة الرسالة افتراضيًا. ويستخدم الدليل المحلي لغة الواجهة في الوضع التلقائي.',"Het verbonden model volgt standaard de taal van je bericht. De lokale gids gebruikt bij Automatisch de interfacetaal.","已连接的模型默认使用当前消息的语言。英语和波斯语界面中的本地指南在自动模式下使用当前消息的语言。","कनेक्टेड मॉडल सामान्यतः वर्तमान संदेश की भाषा में उत्तर देते हैं। अंग्रेज़ी और फ़ारसी इंटरफ़ेस में स्वचालित मोड का स्थानीय मार्गदर्शक वर्तमान संदेश की भाषा अपनाता है।"],
 'Some advanced tools display English labels. The small on-device model is designed for short English drafts.':['Algunas herramientas avanzadas tienen etiquetas en inglés. El modelo pequeño del dispositivo está pensado para borradores breves en inglés.','Certains outils avancés affichent des libellés en anglais. Le petit modèle sur l’appareil est conçu pour de courts brouillons en anglais.','Einige erweiterte Werkzeuge zeigen englische Beschriftungen. Das kleine Gerätemodell ist für kurze englische Entwürfe ausgelegt.','تظهر تسميات بعض الأدوات المتقدمة بالإنجليزية. النموذج الصغير على الجهاز مخصص لمسودات قصيرة بالإنجليزية.',"Sommige geavanceerde hulpmiddelen hebben Engelse labels. Het kleine model op je apparaat is bedoeld voor korte Engelse conceptteksten.","部分高级工具仍显示英语标签。设备端小模型适用于简短的英语草稿。","कुछ उन्नत टूल में अंग्रेज़ी लेबल हैं। डिवाइस का छोटा मॉडल संक्षिप्त अंग्रेज़ी ड्राफ़्ट के लिए बनाया गया है।"],
 'How can I help?':['¿En qué puedo ayudarte?','Comment puis-je vous aider ?','Wie kann ich helfen?','كيف يمكنني مساعدتك؟',"Waarmee kan ik je helpen?","有什么可以帮你？","मैं आपकी कैसे मदद करूँ?"],
 'Write a message…':['Escribe un mensaje…','Écrivez un message…','Schreib eine Nachricht…','اكتب رسالة…',"Schrijf een bericht…","输入消息…","संदेश लिखें…"],
 'Your message':['Tu mensaje','Votre message','Deine Nachricht','رسالتك',"Je bericht","你的消息","आपका संदेश"],
 'Conversation':['Conversación','Conversation','Unterhaltung','المحادثة',"Gesprek","对话","बातचीत"],
 'Conversation actions':['Acciones de conversación','Actions de conversation','Unterhaltungsaktionen','إجراءات المحادثة',"Gespreksacties","对话操作","बातचीत की क्रियाएँ"],
 'Conversation options':['Opciones de conversación','Options de conversation','Unterhaltungsoptionen','خيارات المحادثة',"Gespreksopties","对话选项","बातचीत के विकल्प"],
 'Getting started':['Primeros pasos','Premiers pas','Erste Schritte','البدء',"Aan de slag","开始使用","शुरू करें"],
 'Send':['Enviar','Envoyer','Senden','إرسال',"Verzenden","发送","भेजें"],
 'Send to provider':['Enviar al proveedor','Envoyer au fournisseur','An Anbieter senden','إرسال إلى المزوّد',"Naar aanbieder sturen","发送给服务提供商","प्रदाता को भेजें"],
 'Review and send':['Revisar y enviar','Vérifier et envoyer','Prüfen und senden','مراجعة وإرسال',"Controleren en verzenden","检查并发送","जाँचें और भेजें"],
 'Exact context to send':['Contexto exacto que se enviará','Contexte exact à envoyer','Genauer Kontext zum Senden','السياق المُرسل بالتحديد',"Exacte context die wordt verzonden","将要发送的完整上下文","भेजा जाने वाला पूरा संदर्भ"],
 'Add to conversation':['Añadir a la conversación','Ajouter à la conversation','Zur Unterhaltung hinzufügen','إضافة إلى المحادثة',"Aan gesprek toevoegen","添加到对话","बातचीत में जोड़ें"],
 'Attach files':['Adjuntar archivos','Joindre des fichiers','Dateien anhängen','إرفاق ملفات',"Bestanden toevoegen","添加附件","फ़ाइलें संलग्न करें"],
 'Attach files to this message':['Adjuntar archivos a este mensaje','Joindre des fichiers à ce message','Dateien an diese Nachricht anhängen','إرفاق ملفات بهذه الرسالة',"Bestanden aan dit bericht toevoegen","为此消息添加附件","इस संदेश में फ़ाइलें जोड़ें"],
 'Clear attachments':['Quitar archivos adjuntos','Retirer les pièces jointes','Anhänge entfernen','إزالة المرفقات',"Bijlagen verwijderen","清除附件","संलग्न फ़ाइलें हटाएँ"],
 'No model configured. Local guide remains available.':['No hay un modelo configurado. La guía local sigue disponible.','Aucun modèle n’est configuré. Le guide local reste disponible.','Kein Modell konfiguriert. Der lokale Leitfaden bleibt verfügbar.','لم يُضبط أي نموذج. الدليل المحلي متاح.',"Er is geen model ingesteld. De lokale gids is beschikbaar.","未配置模型，仍可使用本地指南。","कोई मॉडल कॉन्फ़िगर नहीं है। स्थानीय मार्गदर्शक उपलब्ध है।"],
 'Local guide':['Guía local','Guide local','Lokaler Leitfaden','الدليل المحلي',"Lokale gids","本地指南","स्थानीय मार्गदर्शक"],
 'Local reflection guide':['Guía local de reflexión','Guide de réflexion local','Lokaler Reflexionsleitfaden','دليل التفكير المحلي',"Lokale reflectiegids","本地思考指南","स्थानीय चिंतन मार्गदर्शक"],
 'Guide — not a generative model':['Guía local · sin modelo generativo','Guide local · sans modèle génératif','Lokaler Leitfaden · ohne generatives Modell','دليل محلي · دون نموذج توليدي',"Gids zonder generatief model","指南（非生成式模型）","मार्गदर्शक — जनरेटिव मॉडल नहीं"],
 'You':['Tú','Vous','Du','أنت',"Jij","你","आप"],
 'Model draft':['Borrador del modelo','Brouillon du modèle','Modellentwurf','مسودة النموذج',"Concept van het model","模型草稿","मॉडल का ड्राफ़्ट"],
 'Tools':['Herramientas','Outils','Werkzeuge','الأدوات',"Hulpmiddelen","工具","टूल"],
 'Choose a tool':['Elige una herramienta','Choisir un outil','Werkzeug auswählen','اختر أداة',"Kies een hulpmiddel","选择工具","टूल चुनें"],
 'Search tools':['Buscar herramientas','Rechercher un outil','Werkzeuge suchen','البحث عن أدوات',"Hulpmiddelen zoeken","搜索工具","टूल खोजें"],
 'No tools match your search.':['No se encontraron herramientas.','Aucun outil ne correspond.','Keine passenden Werkzeuge.','لا توجد أدوات مطابقة.',"Geen hulpmiddelen gevonden.","没有匹配的工具。","कोई मेल खाता टूल नहीं मिला।"],
 'Back to message':['Volver al mensaje','Revenir au message','Zurück zur Nachricht','العودة إلى الرسالة',"Terug naar bericht","返回消息","संदेश पर लौटें"],
 'Back to chat':['Volver al chat','Revenir à la conversation','Zurück zum Chat','العودة إلى المحادثة',"Terug naar gesprek","返回聊天","चैट पर लौटें"],
 'Menu':['Menú','Menu','Menü','القائمة',"Menu","菜单","मेनू"],
 'Close menu':['Cerrar menú','Fermer le menu','Menü schließen','إغلاق القائمة',"Menu sluiten","关闭菜单","मेनू बंद करें"],
 'New conversation':['Nueva conversación','Nouvelle conversation','Neue Unterhaltung','محادثة جديدة',"Nieuw gesprek","新建对话","नई बातचीत"],
 'Conversations':['Conversaciones','Conversations','Unterhaltungen','المحادثات',"Gesprekken","对话列表","बातचीत"],
 'Search conversations':['Buscar conversaciones','Rechercher des conversations','Unterhaltungen suchen','البحث في المحادثات',"Gesprekken zoeken","搜索对话","बातचीत खोजें"],
 'Show archived':['Mostrar archivadas','Afficher les archives','Archivierte anzeigen','إظهار المؤرشفة',"Gearchiveerde gesprekken tonen","显示已归档的对话","संग्रहित बातचीत दिखाएँ"],
 'Archived':['Archivada','Archivée','Archiviert','مؤرشفة',"Gearchiveerd","已归档","संग्रहित"],
 'Temporary · not saved':['Temporal · sin guardar','Temporaire · non enregistré','Temporär · nicht gespeichert','مؤقت · غير محفوظ',"Tijdelijk · niet opgeslagen","临时 · 未保存","अस्थायी · सहेजा नहीं गया"],
 'Unsaved changes':['Cambios sin guardar','Modifications non enregistrées','Ungespeicherte Änderungen','تغييرات غير محفوظة',"Niet-opgeslagen wijzigingen","未保存的更改","न सहेजे गए बदलाव"],
 'Archive unlocked':['Archivo desbloqueado','Archive déverrouillée','Archiv entsperrt','الأرشيف مفتوح',"Archief ontgrendeld","归档已解锁","संग्रह अनलॉक है"],
 'Settings':['Configuración','Paramètres','Einstellungen','الإعدادات',"Instellingen","设置","सेटिंग्स"],
 'Privacy policy':['Política de privacidad','Politique de confidentialité','Datenschutzerklärung','سياسة الخصوصية',"Privacybeleid","隐私政策","गोपनीयता नीति"],
 'Projects':['Proyectos','Projets','Projekte','المشاريع',"Projecten","项目","प्रोजेक्ट"],
 'My conversations':['Mis conversaciones','Mes conversations','Meine Unterhaltungen','محادثاتي',"Mijn gesprekken","我的对话","मेरी बातचीत"],
 'Private archive':['Archivo privado','Archive privée','Privates Archiv','الأرشيف الخاص',"Privéarchief","私密归档","निजी संग्रह"],
 'Preferences & memory':['Preferencias y memoria','Préférences et mémoire','Einstellungen und Gedächtnis','التفضيلات والذاكرة',"Voorkeuren en geheugen","偏好与记忆","पसंद और स्मृति"],
 'Advanced workspace':['Espacio de trabajo avanzado','Espace de travail avancé','Erweiterter Arbeitsbereich','مساحة العمل المتقدمة',"Geavanceerde werkruimte","高级工作区","उन्नत कार्यक्षेत्र"],
 'Chat':['Chat','Conversation','Chat','المحادثة',"Chat","聊天","चैट"],
 'Save':['Guardar','Enregistrer','Speichern','حفظ',"Opslaan","保存","सहेजें"],
 'Save session':['Guardar sesión','Enregistrer la session','Sitzung speichern','حفظ الجلسة',"Sessie opslaan","保存会话","सत्र सहेजें"],
 'Save encrypted session':['Guardar sesión cifrada','Enregistrer la session chiffrée','Verschlüsselte Sitzung speichern','حفظ الجلسة المشفّرة',"Sessie versleuteld opslaan","加密保存会话","एन्क्रिप्टेड सत्र सहेजें"],
 'Set up private archive':['Configurar archivo privado','Configurer une archive privée','Privates Archiv einrichten','إعداد الأرشيف الخاص',"Privéarchief instellen","设置私密归档","निजी संग्रह सेट करें"],
 'Response mode':['Modo de respuesta','Mode de réponse','Antwortmodus','وضع الإجابة',"Antwoordmodus","回答模式","उत्तर मोड"],
 'Connected AI':['IA conectada','IA connectée','Verbundene KI','الذكاء الاصطناعي المتصل',"Verbonden AI","联网 AI","कनेक्टेड AI"],
 'Connected AI model':['Modelo de IA conectado','Modèle d’IA connecté','Verbundenes KI-Modell','نموذج ذكاء اصطناعي متصل',"Verbonden AI-model","联网 AI 模型","कनेक्टेड AI मॉडल"],
 'AI model options':['Opciones del modelo de IA','Options du modèle d’IA','KI-Modelloptionen','خيارات نموذج الذكاء الاصطناعي',"AI-modelopties","AI 模型选项","AI मॉडल विकल्प"],
 'Model settings':['Configuración del modelo','Paramètres du modèle','Modelleinstellungen','إعدادات النموذج',"Modelinstellingen","模型设置","मॉडल सेटिंग्स"],
 'On-device AI':['IA en el dispositivo','IA sur l’appareil','KI auf dem Gerät','الذكاء الاصطناعي على الجهاز',"AI op je apparaat","设备端 AI","डिवाइस पर AI"],
 'Model':['Modelo','Modèle','Modell','النموذج',"Model","模型","मॉडल"],
 'Study mode':['Modo de estudio','Mode étude','Lernmodus','وضع الدراسة',"Studiemodus","学习模式","अध्ययन मोड"],
 'Writing':['Escritura','Rédaction','Schreiben','الكتابة',"Schrijven","写作","लेखन"],
 'Research':['Investigación','Recherche','Recherche','البحث',"Onderzoek","研究","शोध"],
 'Data analysis':['Análisis de datos','Analyse de données','Datenanalyse','تحليل البيانات',"Gegevensanalyse","数据分析","डेटा विश्लेषण"],
 'Integrated local data analysis':['Análisis de datos local','Analyse locale de données','Lokale Datenanalyse','تحليل البيانات محليًا',"Geïntegreerde lokale gegevensanalyse","内置本地数据分析","एकीकृत स्थानीय डेटा विश्लेषण"],
 'Analyze selected data':['Analizar datos seleccionados','Analyser les données choisies','Ausgewählte Daten analysieren','تحليل البيانات المحددة',"Geselecteerde gegevens analyseren","分析所选数据","चुने गए डेटा का विश्लेषण करें"],
 'Download summary (.xlsx)':['Descargar resumen (.xlsx)','Télécharger le bilan (.xlsx)','Übersicht herunterladen (.xlsx)','تنزيل الملخّص (.xlsx)',"Samenvatting downloaden (.xlsx)","下载摘要（.xlsx）","सारांश डाउनलोड करें (.xlsx)"],
 'Music Lab':['Laboratorio musical','Atelier musical','Musiklabor','مختبر الموسيقى',"Muzieklab","音乐实验室","संगीत प्रयोगशाला"],
 'Orchestra & vocal':['Orquesta y voz','Orchestre et voix','Orchester und Gesang','الأوركسترا والغناء',"Orkest en zang","管弦乐与人声","ऑर्केस्ट्रा और गायन"],
 'Charts':['Gráficos','Graphiques','Diagramme','الرسوم البيانية',"Grafieken","图表","चार्ट"],
 'Sources':['Fuentes','Sources','Quellen','المصادر',"Bronnen","来源","स्रोत"],
 'Assistant & memory':['Asistente y memoria','Assistant et mémoire','Assistent und Gedächtnis','المساعد والذاكرة',"Assistent en geheugen","助手与记忆","सहायक और स्मृति"],
 'Code':['Código','Code','Code','البرمجة',"Code","代码","कोड"],
 'Reminders':['Recordatorios','Rappels','Erinnerungen','التذكيرات',"Herinneringen","提醒","रिमाइंडर"],
 'Tasks':['Tareas','Tâches','Aufgaben','المهام',"Taken","任务","कार्य"],
 'Astrology':['Astrología','Astrologie','Astrologie','التنجيم',"Astrologie","占星","ज्योतिष"],
 'Sky':['Cielo','Ciel','Himmel','السماء',"Hemel","天空","आकाश"],
 'Dictate':['Dictar','Dicter','Diktieren','الإملاء الصوتي',"Dicteren","语音输入","बोलकर लिखें"],
 'Connections':['Conexiones','Connexions','Verbindungen','الاتصالات',"Verbindingen","连接","कनेक्शन"],
 'Image':['Imagen','Image','Bild','صورة',"Afbeelding","图片","छवि"],
 'Stop':['Detener','Arrêter','Stoppen','إيقاف',"Stoppen","停止","रोकें"],
 'Close':['Cerrar','Fermer','Schließen','إغلاق',"Sluiten","关闭","बंद करें"],
 'Unlock':['Desbloquear','Déverrouiller','Entsperren','فتح القفل',"Ontgrendelen","解锁","अनलॉक करें"],
 'Create archive':['Crear archivo','Créer une archive','Archiv erstellen','إنشاء أرشيف',"Archief maken","创建归档","संग्रह बनाएँ"],
 'Encrypted backup':['Copia de seguridad cifrada','Sauvegarde chiffrée','Verschlüsselte Sicherung','نسخة احتياطية مشفّرة',"Versleutelde back-up","加密备份","एन्क्रिप्टेड बैकअप"],
 'No matching conversations in this local session.':['No hay conversaciones coincidentes en esta sesión.','Aucune conversation correspondante dans cette session.','Keine passenden Unterhaltungen in dieser Sitzung.','لا توجد محادثات مطابقة في هذه الجلسة.',"Geen bijpassende gesprekken in deze lokale sessie.","当前本地会话中没有匹配的对话。","इस स्थानीय सत्र में कोई मेल खाती बातचीत नहीं है।"],
 'Continue':['Continúa','Continuez','Weiter','تابع','Ga verder',"继续","जारी रखें"],
 'Incomplete answer (length limit reached)':['Respuesta incompleta (límite de longitud alcanzado)','Réponse incomplète (limite de longueur atteinte)','Unvollständige Antwort (Längenlimit erreicht)','رد غير مكتمل (بلغ حد الطول)','Onvolledig antwoord (lengtelimiet bereikt)',"回答不完整（已达到长度限制）","अधूरा उत्तर (लंबाई की सीमा पूरी)"],
 'Length limit reached':['Límite de longitud alcanzado','Limite de longueur atteinte','Längenlimit erreicht','بلغ الرد حد الطول','Lengtelimiet bereikt',"已达到长度限制","लंबाई की सीमा पूरी हो गई"],
 'Draft continuation':['Preparar continuación','Préparer la suite','Fortsetzung vorbereiten','حضّر طلب المتابعة','Vervolg voorbereiden',"准备续写","आगे का ड्राफ़्ट तैयार करें"],
 'Include the part to continue in your message.':['Incluye el fragmento que quieres continuar.','Ajoutez le passage à poursuivre.','Füge den Abschnitt zum Fortsetzen ein.','أضف الجزء الذي تريد متابعته إلى رسالتك.','Voeg het fragment toe waarop je wilt voortbouwen.',"请在消息中加入需要续写的部分。","संदेश में वह अंश जोड़ें जिससे आगे लिखना है।"],
 'Doubling these priorities one at a time changes the lead or creates a tie':['Prioridades que cambian el resultado al duplicar su peso por separado','Critères qui changent le classement si on double leur poids séparément','Diese Kriterien verändern bei einzeln verdoppeltem Gewicht die Rangfolge','معايير تتغير النتيجة عند مضاعفة وزن كل منها على حدة','Deze criteria veranderen de uitslag als je ze afzonderlijk dubbel telt',"分别将以下优先项的权重加倍会改变领先结果或造成平局","इन प्राथमिकताओं का वज़न एक-एक करके दोगुना करने से बढ़त बदलती है या बराबरी होती है"],
 'No account needed.':['No necesitas una cuenta.','Aucun compte nécessaire.','Kein Konto erforderlich.','لا حاجة إلى حساب.',"Geen account nodig.","无需注册账号。","खाते की ज़रूरत नहीं है।"],
 "Privacy and feedback":[null,null,null,null,null,"隐私与反馈","गोपनीयता और फ़ीडबैक"],
 "Render hosts this pilot. Online chat goes through OpenRouter to a model provider. Processing may occur abroad. Provider retention varies. Avoid sensitive data. Use review before sending in +. Clear local archives and downloaded copies separately. For access or deletion requests, contact the creator. To share optional ratings, email only the feedback JSON. Email reveals your address.":[null,null,null,null,null,"此试用版由 Render 托管。在线聊天通过 OpenRouter 发送给模型提供商。数据可能在境外处理，提供商的保留期限各不相同。请勿发送敏感数据。可在 + 菜单中启用发送前检查。请分别清除本地归档和下载的副本。如需访问或删除数据，请联系创建者。如自愿分享评分，请仅通过电子邮件发送反馈 JSON 文件；电子邮件会公开你的地址。","इस पायलट की होस्टिंग Render पर है। ऑनलाइन चैट OpenRouter के ज़रिए मॉडल प्रदाता तक जाती है। प्रोसेसिंग विदेश में हो सकती है और प्रदाता के हिसाब से डेटा रखने की अवधि बदलती है। संवेदनशील डेटा न भेजें। + मेनू में भेजने से पहले समीक्षा करें। स्थानीय संग्रह और डाउनलोड की गई प्रतियाँ अलग-अलग हटाएँ। डेटा देखने या हटाने के अनुरोध के लिए निर्माता से संपर्क करें। वैकल्पिक रेटिंग साझा करने के लिए केवल फ़ीडबैक JSON ईमेल करें। ईमेल से आपका ईमेल पता सामने आता है।"],
 "Use one-tap send":[null,null,null,null,null,"使用一键发送","एक टैप में भेजें"],
 "Review before sending":[null,null,null,null,null,"发送前检查","भेजने से पहले समीक्षा करें"],
 "Turn off direct chat":[null,null,null,null,null,"关闭直接聊天","सीधी चैट बंद करें"],
 "Analyze locally":[null,null,null,null,null,"本地分析","स्थानीय विश्लेषण करें"],
 "Calculate locally":["Calcular localmente","Calculer sur cet appareil","Lokal berechnen","احسب على الجهاز","Lokaal berekenen","本地计算","स्थानीय गणना करें"],
 "Local guide · not AI":[null,null,null,null,null,"本地指南 · 非 AI","स्थानीय मार्गदर्शक · AI नहीं"],
 "Use local guide (not AI)":[null,null,null,null,null,"使用本地指南（非 AI）","स्थानीय मार्गदर्शक इस्तेमाल करें (AI नहीं)"],
 "Online text chat via OpenRouter":[null,null,null,null,null,"通过 OpenRouter 进行在线文字聊天","OpenRouter के ज़रिए ऑनलाइन टेक्स्ट चैट"],
 "Send shares this message and recent online turns with OpenRouter.":[null,null,null,null,null,"发送此消息及近期在线对话内容给 OpenRouter。","भेजने पर यह संदेश और हाल की ऑनलाइन बातचीत OpenRouter से साझा होगी।"],
 "Text stays on this device during generation. Loading the model requires separate download consent.":[null,null,null,null,null,"生成时文本保留在此设备上。加载模型需单独同意下载。","उत्तर बनाते समय टेक्स्ट इसी डिवाइस पर रहता है। मॉडल लोड करने के लिए डाउनलोड की अलग सहमति चाहिए।"],
 "The review shows what will be sent and where. The provider may charge for use.":[null,null,null,null,null,"检查页面会显示发送内容及目的地。服务提供商可能收取使用费用。","समीक्षा में दिखेगा क्या और कहाँ भेजा जाएगा। प्रदाता उपयोग का शुल्क ले सकता है।"],
 "Local guide only — not generative AI. It cannot read attached files or contact a provider. Try “Offline knowledge” or send “Text: …” then “Ask: …”. “Document: …” quotes the selected saved document into chat.":[null,null,null,null,null,"仅为本地指南，并非生成式 AI。它无法读取附件或联系服务提供商。如需使用英语命令，请尝试“Offline knowledge”，或先发送“Text: …”，再发送“Ask: …”。“Document: …”可将所选的已保存文档引用到聊天中。","केवल स्थानीय मार्गदर्शक — जनरेटिव AI नहीं। यह संलग्न फ़ाइलें नहीं पढ़ सकता और प्रदाता से संपर्क नहीं कर सकता। अंग्रेज़ी कमांड “Offline knowledge” आज़माएँ या पहले “Text: …” और फिर “Ask: …” भेजें। “Document: …” चुने गए सहेजे दस्तावेज़ को चैट में उद्धृत करता है।"],
 "Download offline reader (backup separately)":[null,null,null,null,null,"下载离线阅读器（另行备份）","ऑफ़लाइन रीडर डाउनलोड करें (बैकअप अलग रखें)"],
 "View previous answer offline":[null,null,null,null,null,"离线查看上次回答","पिछला उत्तर ऑफ़लाइन देखें"],
 "Continue with local guide":[null,null,null,null,null,"继续使用本地指南","स्थानीय मार्गदर्शक के साथ जारी रखें"],
 "Earlier answer in this conversation. Context may have changed. No message was sent.":[null,null,null,null,null,"这是此对话中的早期回答。上下文可能已变化。没有发送任何消息。","इस बातचीत का पहले का उत्तर है। संदर्भ बदल गया हो सकता है। कोई संदेश नहीं भेजा गया।"],
 "Work is not fully saved. Drafts stay in this tab.":[null,null,null,null,null,"工作尚未完全保存。草稿保留在此标签页。","काम पूरी तरह सहेजा नहीं गया है। ड्राफ़्ट इसी टैब में हैं।"],
 "No model configured at this gateway. Local guide is still available.":[null,null,null,null,null,"此网关未配置模型，仍可使用本地指南。","इस गेटवे पर कोई मॉडल कॉन्फ़िगर नहीं है। स्थानीय मार्गदर्शक उपलब्ध है।"],
 "Check local model":[null,null,null,null,null,"检查本地模型","स्थानीय मॉडल की जाँच करें"],
 "Gateway model not checked. Check settings before requesting an AI reply.":[null,null,null,null,null,"尚未检查网关模型。请求 AI 回复前请检查设置。","गेटवे मॉडल की जाँच नहीं हुई है। AI उत्तर माँगने से पहले सेटिंग्स जाँचें।"],
 "AI model":[null,null,null,null,null,"AI 模型","AI मॉडल"],
 "Load the on-device model to continue.":[null,null,null,null,null,"请加载设备端模型以继续。","जारी रखने के लिए डिवाइस का मॉडल लोड करें।"],
 "Local request budget storage unavailable. Model requests are blocked; provider access unverified.":[null,null,null,null,null,"无法使用本地请求额度存储。模型请求已阻止，服务提供商的访问尚未验证。","स्थानीय अनुरोध सीमा का स्टोरेज उपलब्ध नहीं है। मॉडल अनुरोध रोक दिए गए हैं; प्रदाता की पहुँच सत्यापित नहीं है।"],
 "Local request budget exhausted. Model requests are blocked; provider access unverified.":[null,null,null,null,null,"本地请求额度已用完。模型请求已阻止，服务提供商的访问尚未验证。","स्थानीय अनुरोध सीमा पूरी हो गई है। मॉडल अनुरोध रोक दिए गए हैं; प्रदाता की पहुँच सत्यापित नहीं है।"],
});
// Allow only known, public navigation state; never accept arbitrary fragments.
function entryRoute(hash){
 const m=/^#lang=([A-Za-z-]+)(?:&(?:example=(course|reply|week)|tool=(tools|(?:conversation|projects|vault|device-model|canvas|research|music|orchestra|data|chart|sources|profile|code|reminders|tasks|astrology|sky)-card)))?$/.exec(hash);
 return m&&isBuiltin(m[1])?{language:m[1],panel:m[3]||null}:null;
}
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
 // Keep explicit declarations directly after the language wrapper.
 if(/^(?:evidence review|plan review|revision review|correction review|بررسی (?:شواهد|برنامه|نسخه‌ها|اصلاح‌ها))[ \t]*\r?\n/i.test(input.trimStart()))return '';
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
root.NexusLocales=Object.freeze({Registry,MAX_BYTES,MAX_PACKS,builtins,answers,label,direction,isBuiltin,isAnswer,guide,taskHint,browserLanguage,entryRoute,savedPreference,savePreference});
})(globalThis);
