'use strict';
const S=NexusStudio,$=id=>document.getElementById(id),vault=new S.Vault(),undoSlot=new S.UndoSlot(),localePacks=new NexusLocales.Registry();
let data=S.empty(),projectId=null,threadId=null,documentId=null,dirty=false,profileDirty=false,editorDirty=false,revision=0,branchBase=undefined,pending=null,controller=null,busy=false,language=NexusLocales.savedPreference('interface-language',NexusLocales.isBuiltin,NexusLocales.browserLanguage(navigator.languages||[navigator.language])),modelInfo=null,modelChoices=[],selectedModelSlot='primary',modelReadiness=null,languageImport=0,sourceViewStamp='';
let answerLanguage=NexusLocales.savedPreference('answer-language',NexusLocales.isAnswer,'auto');
const parkedDrafts=new Map();
const draftSaveButton=document.createElement('button');
draftSaveButton.type='button';draftSaveButton.className='secondary';draftSaveButton.id='studio-save-draft';draftSaveButton.hidden=true;
$('message').after(draftSaveButton);
const chatOptions=['use-memory','use-sources','use-related-chats','use-astrology','astro-historical','study-mode'];
let chatAttachments=[],attachmentEpoch=0,attachmentLoading=false,trainingReview=null;
const EN={subtitle:'An AI assistant built to support human judgment.',projects:'Projects',projectName:'New project name',createProject:'Create project',deleteProject:'Delete project',history:'Conversation history',search:'Search all conversations',showArchived:'Include archived',newChat:'New conversation',archive:'Private archive',archiveHelp:'Saving is explicit and encrypted in this browser. Keep an encrypted backup and its passphrase separately.',pass:'Passphrase: at least 12 characters',repeat:'Repeat for a new archive or backup',createVault:'Create archive',unlock:'Unlock',lock:'Lock & clear',save:'Save session',backup:'Encrypted backup',restore:'Open encrypted file',erase:'Erase archive',conversation:'Conversation',rename:'Rename',archiveChat:'Archive / reopen',deleteChat:'Delete chat',exportChat:'Export transcript',temporary:'Until you explicitly save, this session exists only in this tab. Closing it can lose your work.',message:'Your message',useMemory:"Include this project's reviewed memory",useSources:'Include relevant project source excerpts',guide:'Use local reflection guide',prepare:'Prepare model request',regenerate:'Prepare another answer',stop:'Stop',modelSettings:'Optional generative model connection',modelHelp:'An operator must configure a model gateway. A ChatGPT subscription is not an API credential. Provider keys stay on the gateway; only its access token is entered here, for this tab.',checkModel:'Check configured model',requestReview:'Exact context to send',consent:'Send this exact context to the configured provider once.',send:'Send to provider',profile:'Project assistant & memory',instructions:'Custom instructions (preferences, not authority)',memories:'Reviewed memory — one item per line, up to 30',applyProfile:'Apply project preferences',memoryHelp:'Nothing is learned automatically. Memory is isolated to this project and sent only when selected. Removing memory does not remove earlier transcript text.',sources:'Local source search',sourceHelp:'Select UTF-8 TXT, Markdown, CSV, TSV or JSON files together, up to 256 KiB each and 12 per project. A batch is added only if every file is valid. Excerpts are local lexical search results, not verified facts. Files are never executed.',sourceQuery:'Words to find in project sources',searchSources:'Search sources',canvas:'Versioned writing canvas',documentTitle:'Document title',newDocument:'New document',saveVersion:'Save new version',exportDocument:'Export Markdown',deleteDocument:'Delete document',loadVersion:'Load version into editor',canvasHelp:'Every saved version remains available, up to 30 per document. Text and code are edited as inert text and never executed.',boundary:'MERIKATION AI assists judgment. It cannot make a human decision or take external actions from a conversation.',unsaved:'Temporary session / unsaved changes',saved:'Applied session saved as encrypted data. Unapplied form text is excluded.',failed:'Operation failed. Check input, capacity, passphrase or archive conflicts. Work has not been silently overwritten.',discard:'Replace or delete this work? Unsaved work and form text can be lost.',plain:'Export unencrypted text? It may include private information.',needApply:'Apply preferences / astrology profiles and save document versions before saving/exporting the session.',branching:'Your next message creates a new branch; the original remains available.',local:'Guide — not a generative model',human:'You',model:'Model draft',edit:'Edit into a new branch',toCanvas:'Copy to canvas',speak:'Read aloud (device voice)',empty:'Create a project, then choose New conversation.',noModel:'No model configured. Local guide remains available.',configured:'Configured model',apply:'Applied locally. Save explicitly to retain this change.'};
Object.assign(EN,{languagePacks:'Interface language packs',languageHelp:'Up to eight complete translation packs can be kept in this tab. They contain labels only, not your projects.',languageTemplate:'Download English label template',gatewayOrigin:'Model gateway origin',gatewayAccess:'Gateway access token (not the provider API key)'});
const FA={subtitle:'دستیار هوش مصنوعی برای کمک به قضاوت انسانی.',projects:'پروژه‌ها',projectName:'نام پروژهٔ جدید',createProject:'ساخت پروژه',deleteProject:'حذف پروژه',history:'تاریخچهٔ گفتگو',search:'جست‌وجو در همهٔ گفتگوها',showArchived:'نمایش بایگانی‌شده‌ها',newChat:'گفتگوی جدید',archive:'آرشیو خصوصی',archiveHelp:'ذخیره‌سازی دستی و رمزگذاری‌شده در همین مرورگر است. پشتیبان رمزگذاری‌شده و گذرواژه را جدا نگه دار.',pass:'گذرواژه: حداقل ۱۲ نویسه',repeat:'تکرار برای آرشیو یا پشتیبان جدید',createVault:'ساخت آرشیو',unlock:'بازکردن قفل',lock:'قفل و پاک‌کردن صفحه',save:'ذخیرهٔ نشست',backup:'پشتیبان رمزگذاری‌شده',restore:'بازکردن فایل رمزگذاری‌شده',erase:'حذف آرشیو',conversation:'گفتگو',rename:'تغییر نام',archiveChat:'بایگانی / بازگردانی',deleteChat:'حذف گفتگو',exportChat:'خروجی گفتگو',temporary:'تا وقتی خودت ذخیره نکنی، این نشست فقط در همین برگه است. بستن آن ممکن است کار را از بین ببرد.',message:'پیام تو',useMemory:'حافظهٔ بازبینی‌شدهٔ همین پروژه را اضافه کن',useSources:'بخش‌های مرتبط منابع پروژه را اضافه کن',guide:'استفاده از راهنمای تأمل محلی',prepare:'آماده‌سازی درخواست مدل',regenerate:'آماده‌سازی پاسخ دیگر',stop:'توقف',modelSettings:'اتصال اختیاری مدل مولد',modelHelp:'مدیر سرور باید درگاه مدل را پیکربندی کند. اشتراک ChatGPT کلید API نیست. کلید مدل روی سرور می‌ماند؛ فقط توکن دسترسی درگاه در همین برگه وارد می‌شود.',checkModel:'بررسی مدل پیکربندی‌شده',requestReview:'متن دقیق ارسالی',consent:'این متن دقیق را یک بار به ارائه‌دهندهٔ پیکربندی‌شده بفرست.',send:'ارسال به ارائه‌دهنده',profile:'دستیار و حافظهٔ پروژه',instructions:'دستورهای سفارشی — ترجیح، نه اختیار',memories:'حافظهٔ بازبینی‌شده — هر مورد یک خط، حداکثر ۳۰ مورد',applyProfile:'اعمال ترجیحات پروژه',memoryHelp:'یادگیری خودکار انجام نمی‌شود. حافظه فقط به همین پروژه تعلق دارد و با انتخاب تو ارسال می‌شود. حذف حافظه متن گفتگوهای قبلی را حذف نمی‌کند.',sources:'جست‌وجوی منابع محلی',sourceHelp:'فایل‌های متنی UTF-8 با قالب TXT، Markdown، CSV، TSV و JSON را گروهی انتخاب کن؛ هر فایل تا ۲۵۶ کیبی‌بایت و حداکثر ۱۲ فایل در پروژه. گروه فقط وقتی وارد می‌شود که همهٔ فایل‌ها معتبر باشند. نتیجهٔ جست‌وجوی واژگانی تأیید حقیقت نیست. فایل‌ها اجرا نمی‌شوند.',sourceQuery:'عبارت جست‌وجو در منابع پروژه',searchSources:'جست‌وجوی منابع',canvas:'ویرایشگر نسخه‌دار نوشته',documentTitle:'عنوان سند',newDocument:'سند جدید',saveVersion:'ذخیرهٔ نسخهٔ جدید',exportDocument:'خروجی Markdown',deleteDocument:'حذف سند',loadVersion:'بازکردن نسخه در ویرایشگر',canvasHelp:'هر نسخهٔ ذخیره‌شده تا سقف ۳۰ نسخه حفظ می‌شود. متن و کد اجرا نمی‌شوند.',boundary:'مریکیشن به قضاوت کمک می‌کند؛ از داخل گفتگو تصمیم انسانی نمی‌گیرد و اقدام خارجی انجام نمی‌دهد.',unsaved:'نشست موقت / تغییرات ذخیره‌نشده',saved:'نشست اعمال‌شده رمزگذاری و ذخیره شد. متن فرم‌های اعمال‌نشده ذخیره نمی‌شود.',failed:'عملیات ناموفق بود. ورودی، ظرفیت، گذرواژه یا تداخل آرشیو را بررسی کن. کار بدون اطلاع بازنویسی نشده است.',discard:'این کار جایگزین یا حذف شود؟ تغییرات ذخیره‌نشده ممکن است از دست بروند.',plain:'خروجی متن بدون رمزگذاری تهیه شود؟ ممکن است شامل اطلاعات خصوصی باشد.',needApply:'پیش از ذخیره یا خروجی نشست، پروفایل‌ها و ترجیحات را اعمال و نسخهٔ سند را ذخیره کن.',branching:'پیام بعدی شاخهٔ تازه می‌سازد؛ شاخهٔ اصلی باقی می‌ماند.',local:'راهنما — پاسخ مدل مولد نیست',human:'تو',model:'پیش‌نویس مدل',edit:'ویرایش در شاخهٔ تازه',toCanvas:'کپی به ویرایشگر',speak:'خواندن با صدای دستگاه',empty:'یک پروژه بساز، سپس گفتگوی جدید را انتخاب کن.',noModel:'مدل پیکربندی نشده؛ راهنمای محلی در دسترس است.',configured:'مدل پیکربندی‌شده',apply:'محلی اعمال شد. برای نگهداری، خودت ذخیره کن.'};
Object.assign(FA,{languagePacks:'بسته‌های زبان رابط',languageHelp:'تا هشت بستهٔ ترجمهٔ کامل در همین برگه نگه داشته می‌شوند. فقط برچسب‌ها را شامل می‌شوند، نه پروژه‌هایت.',languageTemplate:'دانلود الگوی برچسب‌های انگلیسی',gatewayOrigin:'آدرس درگاه مدل',gatewayAccess:'توکن درگاه — کلید API ارائه‌دهنده نیست'});
Object.assign(EN,{publicChatChecking:'Checking online chat availability…',publicChatRecovered:'Online chat is available. Press Send to continue.',publicChatUnavailable:'Online chat is temporarily unavailable. Your draft is still here.',publicChatTooLong:'Shorten the message to send it online.',publicChatTextOnly:'Online chat supports ordinary text. Turn off extra context or use a configured model for it.'});
Object.assign(FA,{publicChatChecking:'در حال بررسی دسترسی به گفتگوی آنلاین…',publicChatRecovered:'گفتگوی آنلاین دوباره در دسترس است. برای ادامه، «ارسال» را بزن.',publicChatUnavailable:'گفتگوی آنلاین موقتاً در دسترس نیست. پیش‌نویس پیام اینجاست.',publicChatTooLong:'برای ارسال آنلاین، پیام را کوتاه‌تر کن.',publicChatTextOnly:'گفتگوی آنلاین فقط متن عادی می‌پذیرد. محتوای اضافه را بردار یا از مدل پیکربندی‌شده استفاده کن.'});
Object.assign(EN,{archiveDamaged:'The browser archive is damaged or unsupported. It was not replaced; your open session remains available for encrypted backup.'});
Object.assign(FA,{archiveDamaged:'آرشیو مرورگر آسیب‌دیده یا ناسازگار است؛ جایگزین نشد. نشست باز برای تهیهٔ پشتیبان رمزگذاری‌شده در دسترس است.'});
Object.assign(EN,{
 routeMismatch:'The reply did not match the model or configuration you approved. Nothing was added.',
 deviceContextLimit:'The on-device input is too long. Shorten the message or attached context.',
 gatewayUnauthorized:'Gateway access denied (401/403). Check token and permissions.',
 gatewayConfigurationChanged:'Gateway model changed (409). Check model settings.',
 gatewayInvalidRequest:'Gateway rejected the request (415/422). Check mode and context.',
 gatewayBusy:'Gateway busy or local request budget exhausted (429). Check readiness.',
 gatewayUnavailable:'Gateway or provider unavailable (503). Check usage before retrying.',
 gatewayUpstreamFailure:'Gateway/provider error (408/500/502/504). Check usage before retrying.',
 gatewayRejected:'Gateway rejected the request. Check its status.',
 gatewayNetwork:'Gateway connection failed. Check your connection and usage.',
 gatewayOffline:'Your browser reports no network connection. This message was not sent. Your draft is still here; reconnect and review before retrying.',
 gatewayTimeout:'Model request timed out. Check usage before retrying.',
 gatewayMalformedReply:'Incomplete or invalid model reply. Check gateway health.'
});
Object.assign(FA,{
 routeMismatch:'پاسخ با مدل یا تنظیمات تأییدشده مطابقت نداشت. چیزی به گفتگو اضافه نشد.',
 deviceContextLimit:'ورودی مدل روی دستگاه طولانی است. پیام یا محتوای پیوست را کوتاه کن.',
 gatewayUnauthorized:'دسترسی به درگاه رد شد (401/403). توکن و مجوز را بررسی کن.',
 gatewayConfigurationChanged:'مدل درگاه تغییر کرد (409). تنظیمات مدل را بررسی کن.',
 gatewayInvalidRequest:'درگاه درخواست را نپذیرفت (415/422). حالت مدل و متن ارسالی را بررسی کن.',
 gatewayBusy:'درگاه مشغول است یا سهمیهٔ محلی تمام شده (429). وضعیت را بررسی کن.',
 gatewayUnavailable:'درگاه یا مدل در دسترس نیست (503). پیش از تلاش دوباره، مصرف را بررسی کن.',
 gatewayUpstreamFailure:'خطای درگاه یا مدل (408/500/502/504). مصرف را بررسی کن.',
 gatewayRejected:'درگاه درخواست را نپذیرفت. وضعیت درگاه را بررسی کن.',
 gatewayNetwork:'اتصال درگاه برقرار نشد. اتصال و مصرف را بررسی کن.',
 gatewayOffline:'مرورگر قطع اتصال شبکه را گزارش می‌دهد. پیام ارسال نشده و پیش‌نویس محفوظ است؛ پس از اتصال، دوباره بازبینی کن.',
 gatewayTimeout:'مهلت پاسخ تمام شد. پیش از تلاش دوباره، مصرف را بررسی کن.',
 gatewayMalformedReply:'پاسخ مدل ناقص یا نامعتبر است. وضعیت درگاه را بررسی کن.'
});
Object.assign(EN,{chatAttachments:'Attach files to this message',chatAttachmentsHelp:'Up to four files: text ≤128 KiB, Word/PowerPoint ≤2 MiB, Excel ≤1 MiB. Excel needs a visible first sheet with headers and values, without formulas. Review excerpts before sending. Only filenames stay in chat and archive.',chatAttachedDocument:'Include latest saved writing document as a temporary excerpt',chatClearAttachments:'Clear attachments',chatNoFiles:'No text files attached',chatAttachmentAdded:'Local files added to next reviewed model request.',chatAttachmentInvalid:'Could not read text files; check size, format and capacity.',chatAttachmentRequiresModel:'Attached file excerpts require a configured model request; the local guide cannot read them.',chatAttachedUsed:'One-turn excerpts supplied (not verified):',chatRegenRequiresFiles:'To regenerate with files, edit the original message and attach the files again.',chatFilesNotSaved:'Files are held only in this tab and their bytes are never saved to the chat archive.'});
Object.assign(FA,{chatAttachments:'پیوست فایل برای همین پیام',chatAttachmentsHelp:'تا چهار فایل. سقف فایل متنی ۱۲۸ کیبی‌بایت، Word و PowerPoint دو میبی‌بایت و Excel یک میبی‌بایت است. برگهٔ اول Excel باید نمایان و دارای سرستون و دادهٔ بدون فرمول باشد. گزیده‌ها را قبل از ارسال بازبینی کن. فقط نام فایل در چت و آرشیو می‌ماند.',chatAttachedDocument:'افزودن گزیده‌ای از آخرین نسخهٔ ذخیره‌شدهٔ سند',chatClearAttachments:'پاک‌کردن پیوست‌ها',chatNoFiles:'فایل متنی پیوست نشده است',chatAttachmentAdded:'فایل‌های محلی به درخواست بعدی اضافه شدند؛ قبل از ارسال بازبینی می‌شوند.',chatAttachmentInvalid:'خواندن فایل‌های متنی انجام نشد؛ اندازه، قالب یا ظرفیت را بررسی کن.',chatAttachmentRequiresModel:'گزیدهٔ فایل‌ها فقط در درخواست مدل پیکربندی‌شده استفاده می‌شود؛ راهنمای محلی فایل را نمی‌خواند.',chatAttachedUsed:'گزیده‌های موقت ارائه‌شده (تأییدنشده):',chatRegenRequiresFiles:'برای پاسخ دوباره با پیوست، پیام اصلی را ویرایش کن و فایل‌ها را دوباره اضافه کن.',chatFilesNotSaved:'محتوای فایل‌ها فقط در همین برگه است و در آرشیو گفتگو ذخیره نمی‌شود.'});
Object.assign(EN,{
 storageCenter:'Storage & unsaved work',storageHelp:'Only applied conversations, projects and document versions enter an explicitly saved encrypted browser archive. Draft text, temporary tool work and Music/Orchestra output remain in this tab. Export audio and keep an encrypted backup separately.',
 storageArchive:'Projects and applied conversations',storageChat:'Unsent chat and attachments',storageWriting:'Writing and preferences',storageMedia:'Music and original vocals',
 storageTools:'Research, code, tasks and data',storageToolsDraft:'Temporary tool inputs or results in this tab',storageToolsNone:'No temporary tool work',
 storageCurrent:'Encrypted browser archive up to date',storageChanged:'Applied changes not yet saved',storageLocked:'No unlocked archive; current work is tab-only',
 storageChatDraft:'Unsent message, attachment or pending request in this tab',storageChatNone:'No unsent chat draft',
 storageWritingDraft:'Unapplied document or preference changes in this tab',storageWritingNone:'No unapplied writing or preference draft',
 storageMediaDraft:'Temporary score, prompt, WAV or original vocal — export separately',storageMediaNone:'No unsaved Music or Orchestra work',
 storageRisk:'Leaving or locking now may discard unsaved work',storageSafe:'No unsaved work detected in this tab',
 storageSummaryRisk:'Unsaved work needs attention',storageSummarySafe:'No unsaved changes detected'
});
Object.assign(FA,{
 storageCenter:'وضعیت ذخیره‌سازی و کارهای ناتمام',storageHelp:'فقط گفتگوها، پروژه‌ها و نسخه‌های اعمال‌شدهٔ سند با ذخیرهٔ صریح وارد آرشیو رمزگذاری‌شدهٔ مرورگر می‌شوند. پیش‌نویس‌ها، کار موقت ابزارها و خروجی موسیقی یا ارکستر در همین برگه می‌مانند. صوت را جداگانه خروجی بگیر و از آرشیو پشتیبان رمزگذاری‌شده نگه دار.',
 storageArchive:'پروژه‌ها و گفتگوهای اعمال‌شده',storageChat:'پیام و پیوست ارسال‌نشده',storageWriting:'نوشته‌ها و ترجیحات',storageMedia:'موسیقی و وکال اصلی',
 storageTools:'پژوهش، کد، کارها و داده',storageToolsDraft:'ورودی یا نتیجهٔ موقت ابزارها در این برگه',storageToolsNone:'کار موقتی در ابزارها وجود ندارد',
 storageCurrent:'آرشیو رمزگذاری‌شدهٔ مرورگر به‌روز است',storageChanged:'تغییرات اعمال‌شده هنوز ذخیره نشده‌اند',storageLocked:'آرشیو باز نیست؛ کار فعلی فقط در این برگه است',
 storageChatDraft:'پیام، پیوست یا درخواست در انتظار فقط در این برگه است',storageChatNone:'پیش‌نویس ارسال‌نشدهٔ گفتگو وجود ندارد',
 storageWritingDraft:'سند یا ترجیحات اعمال‌نشده فقط در این برگه است',storageWritingNone:'پیش‌نویس اعمال‌نشدهٔ نوشته یا ترجیحات وجود ندارد',
 storageMediaDraft:'نت، پرامپت، فایل WAV یا وکال موقت؛ خروجی جداگانه بگیر',storageMediaNone:'کار ذخیره‌نشده در موسیقی یا ارکستر وجود ندارد',
 storageRisk:'خروج یا قفل اکنون ممکن است کار ذخیره‌نشده را از بین ببرد',storageSafe:'کار ذخیره‌نشده‌ای در این برگه شناسایی نشد',
 storageSummaryRisk:'کار ذخیره‌نشده نیاز به توجه دارد',storageSummarySafe:'تغییر ذخیره‌نشده‌ای شناسایی نشد'
});
const forms=()=>profileDirty||editorDirty||window.NexusAstrologyUI?.hasDraft()===true;
Object.assign(EN,{
 interfaceLanguage:'Interface language',answerLanguage:'Answer language',languageAutomatic:'Automatic',
 languageAnswerHelp:'Connected models follow the current message by default. Local guides follow the interface when set to Automatic.',
 languageCoverage:'Some advanced tools display English labels. The small on-device model is designed for short English drafts.'
});
Object.assign(FA,{
 interfaceLanguage:'زبان رابط',answerLanguage:'زبان پاسخ',languageAutomatic:'خودکار',
 languageAnswerHelp:'مدل متصل به‌طور پیش‌فرض به زبان پیام پاسخ می‌دهد. راهنمای محلی در حالت خودکار از زبان رابط استفاده می‌کند.',
 languageCoverage:'بعضی ابزارهای پیشرفته برچسب انگلیسی دارند. مدل کوچک روی دستگاه برای پیش‌نویس کوتاه انگلیسی طراحی شده است.'
});
const t=k=>localePacks.get(language)?.messages[k]??NexusLocales.label(language,EN[k]??k,FA[k]??EN[k]??k),el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n},p=()=>data.projects.find(x=>x.id===projectId),chat=()=>p()?.threads.find(x=>x.id===threadId),doc=()=>p()?.documents.find(x=>x.id===documentId);
Object.assign(EN,{studyMode:'Study mode',modelMode:'Provider execution mode (requires a supporting gateway)',modeDefault:'Provider default',modeThinking:'Thinking',modeFast:'Non-thinking',modelBudget:'Maximum generated tokens (1–8192; existing response and time limits still apply)'});
Object.assign(FA,{studyMode:'حالت مطالعه',modelMode:'حالت اجرای مدل — نیازمند درگاه پشتیبان',modeDefault:'پیش‌فرض ارائه‌دهنده',modeThinking:'تفکر',modeFast:'بدون تفکر',modelBudget:'حداکثر توکن تولیدی — ۱ تا ۸۱۹۲؛ محدودیت زمان و حجم پاسخ همچنان برقرار است'});
Object.assign(EN,{
 reminderTitle:'Reminders',reminderHelp:'Download an .ics file and import it into your calendar. The receiving calendar interprets the local time and manages alerts.',
 reminderName:'Reminder',reminderStart:'Local date and time',reminderRepeat:'Repeat',reminderOnce:'Once',reminderDaily:'Daily',reminderWeekly:'Weekly',
 reminderAlert:'Alert',reminderAtStart:'At the event time',reminderFive:'5 minutes before',reminderFifteen:'15 minutes before',reminderHour:'1 hour before',
 reminderExport:'Download calendar file',reminderDownloaded:'Calendar file ready. Import it into your calendar and check its alert.',reminderInvalid:'Enter a reminder and a valid local date and time.'
});
Object.assign(FA,{
 reminderTitle:'یادآورها',reminderHelp:'فایل .ics را بگیر و در تقویمت وارد کن. تقویم مقصد ساعت محلی را تفسیر می‌کند و اعلان‌ها را مدیریت می‌کند.',
 reminderName:'یادآور',reminderStart:'تاریخ و ساعت محلی',reminderRepeat:'تکرار',reminderOnce:'یک‌بار',reminderDaily:'روزانه',reminderWeekly:'هفتگی',
 reminderAlert:'اعلان',reminderAtStart:'در زمان رویداد',reminderFive:'۵ دقیقه قبل',reminderFifteen:'۱۵ دقیقه قبل',reminderHour:'یک ساعت قبل',
 reminderExport:'دریافت فایل تقویم',reminderDownloaded:'فایل آماده است. آن را در تقویمت وارد و اعلان را بررسی کن.',reminderInvalid:'عنوان یادآور و تاریخ و ساعت معتبر وارد کن.'
});
function status(k){$('status').textContent=t(k)}
Object.assign(EN,{draftCheckpointSaved:'Draft and session encrypted. The last saved draft can be reopened until you save again.',draftCheckpointRestored:'Saved draft restored. Nothing was sent; review before sending.'});
Object.assign(FA,{draftCheckpointSaved:'پیش‌نویس و نشست رمزگذاری شدند. آخرین نسخهٔ ذخیره‌شده تا ذخیرهٔ بعدی قابل بازیابی است.',draftCheckpointRestored:'پیش‌نویس ذخیره‌شده بازیابی شد. چیزی ارسال نشده است؛ پیش از ارسال بازبینی کن.'});
Object.assign(EN,{streamPreview:'Responding…',streamFailed:'The answer did not finish. Your draft is still available.'});
Object.assign(FA,{streamPreview:'در حال پاسخ…',streamFailed:'پاسخ کامل نشد. پیش‌نویس هنوز در دسترس است.'});
Object.assign(EN,{
 chatCopy:'Copy answer',chatCopyDone:'Answer copied to the clipboard.',
 chatCopyFailed:'Clipboard access is unavailable. Select the answer text to copy it.',
 chatExportThread:'Download active branch as HTML',chatExportThreadWord:'Download active branch as Word',chatExport:'Download answer',chatExportTitle:'MERIKATION AI answer',
 chatExportWord:'Download Word (.docx)',chatExportWordDone:'Word download requested.',chatExportWordFailed:'Word export needs text within the supported size.',
 chatExportConfirm:'Download this answer as an unencrypted HTML file?',chatExportDone:'HTML download requested.',
 chatPasteName:'Pasted text',chatPasteAdded:'Long paste attached locally. Add a question and review the excerpts before sending.',
 chatPasteLimit:'The draft was kept. Paste less text or remove an attachment to make room.'
});
Object.assign(FA,{
 chatCopy:'کپی پاسخ',chatCopyDone:'پاسخ در کلیپ‌بورد کپی شد.',
 chatCopyFailed:'دسترسی به کلیپ‌بورد ممکن نیست. متن پاسخ را انتخاب و کپی کن.',
 chatExportThread:'دریافت شاخهٔ فعال به‌صورت HTML',chatExportThreadWord:'دریافت شاخهٔ فعال به‌صورت Word',chatExport:'دریافت فایل پاسخ',chatExportTitle:'پاسخ مریکیشن',
 chatExportWord:'دریافت Word (.docx)',chatExportWordDone:'درخواست دانلود Word ثبت شد.',chatExportWordFailed:'برای دریافت Word، متن باید در محدودهٔ حجم مجاز باشد.',
 chatExportConfirm:'همین پاسخ را به‌صورت فایل HTML بدون رمزگذاری دانلود می‌کنی؟',chatExportDone:'درخواست دانلود HTML ثبت شد.',
 chatPasteName:'متن چسبانده‌شده',chatPasteAdded:'متن بلند به‌صورت محلی پیوست شد. پرسشت را بنویس و گزیده‌ها را پیش از ارسال بازبینی کن.',
 chatPasteLimit:'پیش‌نویس حفظ شد. متن کوتاه‌تری بچسبان یا یکی از پیوست‌ها را بردار.'
});
const PRIVACY_EN={
 privacySettings:'Privacy settings',historyDays:'Keep chat history',historyManual:'Until I delete it',
 historyOff:'Off — this tab only',history30:'30 days',history90:'90 days',history365:'365 days',
 historyHelp:'Save the encrypted session to apply. Expired chats are removed on save or unlock, based on their last message. Previously downloaded copies are separate.',
 historyConfirm:'Turn history off? This keeps chats in this tab only and removes them from the browser archive at the next save.',
 temporaryChats:'Temporary conversations are only in this tab',
 trainingOptIn:'Allow me to prepare a conversation for AI training',
 trainingHelp:'Off by default and resets when you lock. MERIKATION AI training is not connected. You can review one branch and download a local copy. Files and audio are excluded. Online providers apply their own policies.',
 trainingReview:'Review conversation for training',trainingDownload:'Download reviewed text',trainingConfirm:'Download the reviewed text as an unencrypted file for training?'
};
Object.assign(EN,PRIVACY_EN);
Object.assign(FA,{
 privacySettings:'تنظیمات حریم خصوصی',historyDays:'نگهداری تاریخچهٔ گفتگو',historyManual:'تا زمانی که خودم پاک کنم',
 historyOff:'خاموش — فقط در همین برگه',history30:'۳۰ روز',history90:'۹۰ روز',history365:'۳۶۵ روز',
 historyHelp:'برای اعمال، نشست رمزگذاری‌شده را ذخیره کن. گفتگوهای منقضی بر اساس زمان آخرین پیام، هنگام ذخیره یا بازکردن آرشیو پاک می‌شوند. نسخه‌هایی که قبلاً دانلود کرده‌ای جدا هستند.',
 historyConfirm:'تاریخچه خاموش شود؟ گفتگوها فقط در همین برگه می‌مانند و با ذخیرهٔ بعدی از آرشیو مرورگر حذف می‌شوند.',
 temporaryChats:'گفتگوهای موقت فقط در همین برگه‌اند',
 trainingOptIn:'اجازهٔ آماده‌سازی گفتگو برای آموزش هوش مصنوعی',
 trainingHelp:'پیش‌فرض خاموش است و هنگام قفل‌کردن دوباره خاموش می‌شود. سامانهٔ آموزش مریکیشن متصل نیست. می‌توانی یک شاخه از گفتگو را بازبینی کنی و نسخهٔ محلی آن را دانلود کنی. فایل و صدا در خروجی نیستند. ارائه‌دهندگان آنلاین سیاست خودشان را دارند.',
 trainingReview:'بازبینی گفتگو برای آموزش',trainingDownload:'دانلود متن بازبینی‌شده',trainingConfirm:'متن بازبینی‌شده برای آموزش به‌صورت فایل بدون رمزگذاری دانلود شود؟'
});
const CHAT_CONTEXT_EN={
 temporaryAttachments:'Remove staged attachments before starting a temporary chat.',
 chatFilesReading:'Reading attachments on this device…',
 canvasChat:'Use this draft in chat',canvasDraft:'Canvas draft',
 autoSpeak:'Read completed replies aloud with a local voice',
 useRelatedChats:'Review related excerpts from other chats in this project',
 isolatedChat:'Temporary chat',isolatedChatNote:'This chat stays in this tab. Project context is off. Online model requests still require approval.'
};
Object.assign(EN,CHAT_CONTEXT_EN);
Object.assign(FA,{
 temporaryAttachments:'برای شروع گفتگوی موقت، پیوست‌های آماده‌شده را بردار.',
 chatFilesReading:'در حال خواندن پیوست‌ها روی همین دستگاه…',
 canvasChat:'استفاده از این پیش‌نویس در گفتگو',canvasDraft:'پیش‌نویس بوم',
 autoSpeak:'خواندن خودکار پاسخ‌های کامل با صدای محلی',
 useRelatedChats:'بازبینی بخش‌های مرتبط از گفتگوهای دیگر همین پروژه',
 isolatedChat:'گفتگوی موقت',isolatedChatNote:'این گفتگو فقط در همین برگه می‌ماند. زمینهٔ پروژه خاموش است. ارسال به مدل آنلاین همچنان به تأیید تو نیاز دارد.'
});
function selectedAttachments(){
 const saved=!chat()?.isolated&&$('attach-document').checked&&doc()?.versions.at(-1)?.text?.trim();
 const version=saved?doc().versions.at(-1):null;
 return [...chatAttachments,...(version?[{id:doc().id,name:'Document: '+doc().title+' ('+version.id.slice(0,8)+')',text:version.text}]:[])];
}
function stageChatContext(label,material){
 if(typeof label!=='string'||!label.trim()||label.length>160||
  typeof material!=='string'||!material.trim()||material.length>131072){
 status('chatAttachmentInvalid');return false;
 }
 return stageChatAttachments([{id:S.uid(),name:label,text:material}]);
}
function canStageAttachments(count){
 return !busy&&!chat()?.archived&&chatAttachments.length+count<=4&&
 chatAttachments.length+count+Number($('attach-document').checked)<=S.MAX_CHAT_ATTACHMENTS;
}
function stageChatAttachments(incoming){
 if(attachmentLoading||!canStageAttachments(incoming.length)){
 status('chatAttachmentInvalid');return false;
 }
 if(!chat()&&!startConversation())return false;
 chatAttachments.push(...incoming);
 stop();renderChatAttachments();status('chatAttachmentAdded');
 document.dispatchEvent(new Event('nexus-studio-open-chat'));
 return true;
}
function clearChatAttachments(){
 attachmentEpoch++;attachmentLoading=false;chatAttachments=[];$('chat-file').value='';
 $('attach-document').checked=false;renderChatAttachments();
}
function renderChatAttachments(){
 const tray=$('chat-attachment-tray');tray.replaceChildren();
 if(!chatAttachments.length)tray.append(el('span',t('chatNoFiles')));
 for(const file of chatAttachments){
 const item=el('span',file.name+' · '+file.text.length+' chars ');
 const remove=el('button','×');remove.className='secondary';remove.setAttribute('aria-label',file.name+' · remove');
 remove.disabled=busy;remove.onclick=()=>{if(busy)return;chatAttachments=chatAttachments.filter(x=>x.id!==file.id);stop();renderChatAttachments()};
 item.append(remove);tray.append(item);
 }
 const latest=doc()?.versions.at(-1);
 $('attach-document').disabled=busy||Boolean(chat()?.isolated)||!latest?.text?.trim()||chatAttachments.length>=S.MAX_CHAT_ATTACHMENTS;
 if(!latest?.text?.trim()||chatAttachments.length>=S.MAX_CHAT_ATTACHMENTS)$('attach-document').checked=false;
 $('clear-chat-files').disabled=busy||(!attachmentLoading&&!chatAttachments.length&&!$('attach-document').checked);
}
// v1: workspace tools separate from private audio.
const TOOL_LIFECYCLE=Object.freeze({
 version:'nexus.studio.tool-lifecycle.v1',
 cancel:Object.freeze([['NexusStudioVision','cancel'],['NexusQualityUI','cancel'],['NexusAstrologyUI','cancel'],['NexusLabUI','cancel']]),
 project:Object.freeze([['NexusStudioVision','clear'],['NexusCalendar','clear'],['NexusTasksUI','clear'],['NexusQualityUI','clear'],['NexusAstrologyUI','clear'],['NexusLabUI','clear']]),
 private:Object.freeze([['NexusStudioVision','clear'],['NexusDevice','unload'],['NexusCalendar','clear'],['NexusTasksUI','clear'],['NexusQualityUI','clear'],
 ['NexusAstrologyUI','clear'],['NexusLabUI','clear'],['NexusMusicUI','clear'],['NexusOrchestraUI','clear']])
});
function unsavedLocalMedia(){
 // Preview buffers, scores and vocals stay outside vault.
 return window.NexusStudioVision?.hasTransientWork?.()===true||
  window.NexusMusicUI?.hasTransientWork?.()===true||
 window.NexusOrchestraUI?.hasTransientWork?.()===true;
}
function hasToolWork(){
 return window.NexusStudioVision?.hasTransientWork?.()===true||
  window.NexusCalendar?.hasTransientWork?.()===true||
 window.NexusLabUI?.hasTransientWork?.()===true||
 window.NexusTasksUI?.hasTransientWork?.()===true||
 window.NexusQualityUI?.hasTransientWork?.()===true;
}
// Storage guards expose flags, never prompts/vocals/keys.
function storageSnapshot(){
 const drafts=Object.freeze({
 chat:hasChatDraft()||parkedDrafts.size>0||Boolean(pending),
 writing:Boolean(editorDirty),
 preferences:Boolean(profileDirty||window.NexusAstrologyUI?.hasDraft?.()===true),
 tools:hasToolWork(),
 music:window.NexusMusicUI?.hasTransientWork?.()===true,
 orchestra:window.NexusOrchestraUI?.hasTransientWork?.()===true
 });
 const temporary=data.projects.some(p=>p.threads.some(c=>c.nodes.length&&(c.temporary||data.history_days===0)));
 const risk=dirty||temporary||Object.values(drafts).some(Boolean);
 return Object.freeze({
 schema:'nexus.studio.storage-status.v1',
 archive:!vault.unlocked?'tab-only':dirty?'applied-unsaved':'encrypted-current',
 appliedUnsaved:dirty,temporaryChats:temporary,
 drafts,
 lossRisk:risk
 });
}
function renderStorage(){
 const state=storageSnapshot();
 $('storage-summary').textContent=t(state.lossRisk?'storageSummaryRisk':'storageSummarySafe');
 $('storage-archive-state').textContent=t(state.archive==='tab-only'?'storageLocked':state.archive==='applied-unsaved'?'storageChanged':'storageCurrent');
 $('storage-chat-state').textContent=t(state.drafts.chat?'storageChatDraft':state.temporaryChats?'temporaryChats':'storageChatNone');
 $('storage-writing-state').textContent=t(state.drafts.writing||state.drafts.preferences?'storageWritingDraft':'storageWritingNone');
 $('storage-tools-state').textContent=t(state.drafts.tools?'storageToolsDraft':'storageToolsNone');
 $('storage-media-state').textContent=t(state.drafts.music||state.drafts.orchestra?'storageMediaDraft':'storageMediaNone');
 $('storage-risk').textContent=t(state.lossRisk?'storageRisk':'storageSafe');
 $('storage-center').dataset.unsaved=String(state.lossRisk);
 return state;
}
function toolLifecycle(phase){
 let complete=true;
 for(const [name,method] of TOOL_LIFECYCLE[phase]){
 const api=window[name];
 if(api==null)continue; // An optional device API may not be loaded.
 try{if(typeof api[method]!=='function')throw Error('unsupported-lifecycle');api[method]()}
 catch{complete=false} // Continue clearing independent tools even if one fails.
 }
 if(phase==='private'){
 parkedDrafts.clear();
 $('study-mode').checked=false;
 $('auto-speak').checked=false;
 $('training-opt-in').checked=false;clearTrainingReview();
 document.dispatchEvent(new Event('nexus-studio-private-clear'));
 }
 return complete;
}
/* Local, non-exhaustive credential warning; matched values are not shown. */
const privacyPanel=el('div',''),privacyDetails=el('p',''),privacyLabel=el('label',''),
 privacyAck=el('input',''),privacyLabelText=el('span','');
let privacyKinds=[],directChatGrant=null,activeAnswer=null,answerNotice=null;
// Pending turns are display-only.
const outgoingTurn=el('article',''),outgoingLabel=el('strong',''),outgoingBody=el('div','');
outgoingTurn.id='studio-outgoing-turn';outgoingTurn.className='message user';outgoingTurn.hidden=true;
outgoingBody.className='body';outgoingBody.dir='auto';outgoingTurn.append(outgoingLabel,outgoingBody);
$('model-stream-preview').before(outgoingTurn);
const inlineNotice=el('p','');inlineNotice.id='studio-answer-notice';inlineNotice.className='help';
inlineNotice.hidden=true;inlineNotice.setAttribute('role','status');
const suspectReply=el('details',''),suspectTitle=el('summary',''),suspectBody=el('div','');
suspectReply.id='studio-original-reply';suspectReply.hidden=true;
suspectBody.dir='auto';suspectBody.className='body';suspectReply.append(suspectTitle,suspectBody);
const recoverAnswer=el('button','');
recoverAnswer.id='studio-answer-recover';recoverAnswer.type='button';recoverAnswer.className='secondary';
recoverAnswer.hidden=true;
const localSupport=el('button','');
localSupport.id='studio-local-support';localSupport.type='button';
localSupport.hidden=true;
localSupport.onclick=()=>{
 refreshAnswerNotice();
 if(localSupport.hidden)return;
 const mode=$('studio-compose-mode');
 mode.value='guide';mode.dispatchEvent(new Event('change'));
 // Create the first local thread only on explicit action.
 if(!chat()&&!startConversation())return;
 $('guide').click();
};
const transcript=$('studio-transcript');
transcript.after(inlineNotice,suspectReply,recoverAnswer,localSupport);
// Safety response before network; no save, quote or audio.
const safetyNote=el('div','');
safetyNote.id='studio-safety-note';safetyNote.className='message assistant';
safetyNote.tabIndex=-1;safetyNote.hidden=true;safetyNote.setAttribute('role','alert');
safetyNote.style.whiteSpace='pre-line';
$('request-review').before(safetyNote);
function clearSafetyNote(){safetyNote.hidden=true;safetyNote.textContent=''}
$('message').addEventListener('input',clearSafetyNote);
document.addEventListener('nexus-studio-private-clear',clearSafetyNote);
function supportFarsi(input){
 return answerLanguage==='fa'||(answerLanguage==='auto'&&/\p{Script=Arabic}/u.test(input));
}
function showSafetyNote(input,plan=NexusSupport.plan(input)){
 if(!plan?.safety){clearSafetyNote();return false}
 const fa=supportFarsi(input);
 safetyNote.lang=fa?'fa':'en';safetyNote.dir=fa?'rtl':'ltr';
 safetyNote.hidden=false;safetyNote.textContent=NexusSupport.reply(plan,fa);
 safetyNote.scrollIntoView({block:'nearest'});
 return true;
}
const reconnectReasons=['gatewayUnauthorized','gatewayConfigurationChanged','routeMismatch'];
const retryReasons=['cancelled','gatewayOffline','gatewayNetwork','gatewayTimeout','gatewayUnavailable','streamFailed',
 'gatewayUpstreamFailure','gatewayMalformedReply','publicChatRecovered'];
recoverAnswer.onclick=async()=>{
 if(!answerNotice||recoverAnswer.hidden||busy||attachmentLoading)return;
 if(answerNotice.reason==='publicChatUnavailable'){
 if(publicChatChecking||!usePublicChat())return;
 const notice=answerNotice,rev=revision;
 status('publicChatChecking');
 const check=checkPublicChat();
 refreshAnswerNotice();
 await check;
 if(rev!==revision||answerNotice!==notice||!usePublicChat())return;
 if(publicChatReady()){
  answerNotice={...notice,reason:'publicChatRecovered'};
  status('publicChatRecovered');
 }else status('publicChatUnavailable');
 refreshAnswerNotice();
 return; // A status check must never send or prepare a private draft.
 }
 if(reconnectReasons.includes(answerNotice.reason)){$('studio-compose-config').click();return}
 prepare(answerNotice.regenerate,answerNotice.canOmitHistory);
 if(pending){
 const heading=$('request-review').querySelector('h3');
 heading.tabIndex=-1;heading.focus();
 }
};
function nearTranscriptEnd(){
 return transcript.scrollHeight-transcript.clientHeight-transcript.scrollTop<=32;
}
function scrollTranscriptToEnd(){transcript.scrollTop=transcript.scrollHeight}
function refreshAnswerNotice(){
 const active=Boolean(activeAnswer);
 $('conversation-card').dataset.answering=String(active);
 $('message').readOnly=active;
 outgoingTurn.hidden=!active||!activeAnswer.newMessage;
 outgoingLabel.textContent=t('human');
 outgoingBody.textContent=active?activeAnswer.text:'';
 const reason=answerNotice?.reason;
 suspectReply.hidden=!answerNotice?.original;
 if(suspectReply.hidden)suspectReply.open=false;
 suspectBody.textContent=answerNotice?.original||'';
 suspectTitle.textContent=NexusLocales.label(language,'Show original reply','نمایش پاسخ اصلی');
 inlineNotice.hidden=!reason;
 inlineNotice.textContent=!reason?'':reason==='mixedScriptReply'?
 NexusLocales.label(language,'Unexpected script in the reply. Your draft is intact. Send again to try another answer.',
  'در پاسخ حروف نامتناسب دیده شد. پیامت حفظ شده. برای پاسخ تازه دوباره ارسال کن.'):reason==='cancelled'?
 NexusLocales.label(language,'Answer stopped.','پاسخ متوقف شد.'):t(reason);
 const reconnect=reconnectReasons.includes(reason);
 const omit=answerNotice?.canOmitHistory&&selectedModelEngine()==='device';
 const publicRecovery=reason==='publicChatUnavailable'&&usePublicChat();
 const unavailable=publicRecovery||(['gatewayOffline','gatewayNetwork','gatewayTimeout',
 'gatewayUpstreamFailure'].includes(reason)&&usePublicChat());
 const offer=unavailable&&!answerNotice.regenerate&&!busy&&!attachmentLoading&&
 !chatAttachments.length&&!$('attach-document').checked&&safetyNote.hidden&&
 $('studio-compose-mode')?.value==='model'&&['auto','fa','en'].includes(answerLanguage)&&
 NexusSupport.plan($('message').value);
 localSupport.hidden=!offer||!!offer.safety;
 if(!localSupport.hidden)localSupport.textContent=NexusLocales.label(language,
 'Continue with local guide (not AI)','ادامه با راهنمای محلی (غیرمولد)');
 recoverAnswer.hidden=!publicRecovery&&!omit&&!reconnect&&!retryReasons.includes(reason);
 recoverAnswer.disabled=busy||attachmentLoading||(publicRecovery&&publicChatChecking);
 recoverAnswer.textContent=publicRecovery?NexusLocales.label(language,'Check online chat','بررسی دوبارهٔ گفتگوی آنلاین'):
 reconnect?NexusLocales.label(language,'Model settings','تنظیمات مدل'):
 omit?NexusLocales.label(language,'Review without earlier turns','بازبینی بدون پیام‌های قبلی'):
 NexusLocales.label(language,'Review and retry','بازبینی و تلاش دوباره');
}
function showAnswerProgress(request){
 const last=S.path(request.thread).at(-1);
 if(request.destination==='public')$('status').textContent='';
 activeAnswer={newMessage:!request.regenerate,text:last?.role==='user'?last.text:''};
 answerNotice=null;
 $('model-stream-text').textContent='';
 $('model-stream-title').setAttribute('role','status');
 $('model-stream-preview').hidden=false;
 refreshAnswerNotice();
 scrollTranscriptToEnd();
}
function finishAnswerProgress(notice=null,canOmitHistory=false){
 answerNotice=notice?{reason:notice,regenerate:activeAnswer?.newMessage===false,canOmitHistory}:null;
 activeAnswer=null;
 outgoingTurn.hidden=true;outgoingBody.textContent='';
 $('model-stream-preview').hidden=true;$('model-stream-text').textContent='';
 refreshAnswerNotice();
}
const PUBLIC_CHAT_SITE='https://nexus-studio-merikation.onrender.com';
const PUBLIC_CHAT_GATEWAY='https://nexus-studio-connections.onrender.com';
let publicChatInfo=null,publicChatChecking=false,publicChatObservation='unknown';
const publicReplies=new Map(); // Only replies delivered by this tab's public route.
const publicReplyChecks=new Map(); // Ephemeral warnings, not archive data.
// Select public route before gateway bootstrap.
function publicChatRouteSelected(){
 return location.origin===PUBLIC_CHAT_SITE&&selectedModelEngine()==='gateway'&&
 !$('gateway-token').value.trim()&&($('gateway').value.trim()===PUBLIC_CHAT_GATEWAY||
 (!$('gateway').value.trim()&&publicChatObservation==='unknown'));
}
function publicChatState(){
 const selected=publicChatRouteSelected();
 return {selected,checking:publicChatChecking,
 ready:selected&&!publicChatChecking&&publicChatReady()};
}
function usePublicChat(){
 return publicChatInfo&&selectedModelEngine()==='gateway'&&!$('gateway-token').value.trim()&&
 $('gateway').value.trim()===PUBLIC_CHAT_GATEWAY;
}
function publicChatReady(){
 return publicChatObservation==='configured'&&Boolean(publicChatInfo?.remaining_process_attempts)&&
 (publicChatInfo.provider_cooldown_seconds??0)===0;
}
let publicRefreshTimer=null,cancelDeferredRefresh=null;
function schedulePublicRefresh(info){
 // One status recheck; never replay.
 const delay=Math.max(info.remaining_process_attempts===0?info.retryAt-Date.now():0,
 (info.provider_cooldown_seconds??0)*1000);
 if(delay<=0)return;
 const recheck=()=>{
 if(publicChatInfo!==info)return;
 publicRefreshTimer=null;
 cancelDeferredRefresh=null;
 if(!usePublicChat()||busy||pending)return;
 if(navigator.onLine===false||document.hidden){
  const [target,event]=navigator.onLine===false?[window,'online']:[document,'visibilitychange'];
  target.addEventListener(event,recheck,{once:true});
  cancelDeferredRefresh=()=>target.removeEventListener(event,recheck);
  return;
 }
 void checkPublicChat(false);
 };
 publicRefreshTimer=setTimeout(recheck,delay+250);
}
async function checkPublicChat(schedule=true){
 if(location.origin!==PUBLIC_CHAT_SITE||publicChatChecking)return;
 clearTimeout(publicRefreshTimer);publicRefreshTimer=null;
 cancelDeferredRefresh?.();cancelDeferredRefresh=null;
 publicChatChecking=true;
 controls();
 try{
 // Retry only bounded read-only status.
 const signal=AbortSignal.timeout(75000);
 // Host may return wake-up HTML before JSON.
 const delays=[2500,5000,10000,15000,20000];
 let out;
 for(let attempt=0;;attempt++){
  try{
  const response=await fetch(PUBLIC_CHAT_GATEWAY+'/studio-api/public/status',{
   mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal
  });
  if(response.ok&&/^text\/html\b/i.test(response.headers.get('content-type')||'')){
   await response.body?.cancel().catch(()=>{});
   throw Error('gateway-waking');
  }
  out=await boundedJson(response,8000);
  break;
  }catch(error){
  if(attempt>=delays.length||signal.aborted||navigator.onLine===false||
    !(error instanceof TypeError||error.message==='gateway-waking'||/^gateway-status-50[234]$/.test(error.message)))throw error;
  await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve()};
   const timer=setTimeout(done,delays[attempt]);
   signal.addEventListener('abort',done,{once:true});
  });
  if(signal.aborted||navigator.onLine===false)throw error;
  }
 }
 if(schedule===false&&(busy||pending||!usePublicChat()))return;
 const config=out.configured===true&&out.authority==='none'&&out.reply_receipt_version===1&&
  out.provider_host==='openrouter.ai'&&out.slot==='primary'&&
  typeof out.model==='string'&&out.model.length<=150&&/^[a-z0-9._-]+\/[a-z0-9._-]+:free$/i.test(out.model)&&
  typeof out.configuration_id==='string'&&/^[a-f0-9]{64}$/.test(out.configuration_id)&&
  Number.isInteger(out.remaining_process_attempts)&&out.remaining_process_attempts>=0&&out.remaining_process_attempts<=8&&
  (out.provider_cooldown_seconds===undefined||(Number.isInteger(out.provider_cooldown_seconds)&&
  out.provider_cooldown_seconds>=0&&out.provider_cooldown_seconds<=3600))&&
  out.max_input_bytes===8192&&out.max_output_tokens===512&&out.max_messages===9;
 publicChatObservation=config?'configured':out.configured===false&&out.authority==='none'&&out.remaining_process_attempts===0?'disabled':'invalid';
 if(config){
  if(publicChatInfo?.configuration_id!==out.configuration_id&&publicChatInfo&&usePublicChat())stop({refresh:false});
  const delay=out.retry_after_seconds;
  publicChatInfo={...out,retryAt:out.remaining_process_attempts===0&&
  Number.isInteger(delay)&&delay>0&&delay<=86400?Date.now()+delay*1000:0};
  if(schedule)schedulePublicRefresh(publicChatInfo);
 }else if(publicChatInfo)publicChatInfo={...publicChatInfo,remaining_process_attempts:0};
 }catch{
 publicChatObservation='unreachable';
 if(publicChatInfo)publicChatInfo={...publicChatInfo,remaining_process_attempts:0};
 }finally{publicChatChecking=false;controls()}
}
// A first-run status and reconnect check for the official site.
// Offline startup: one guarded check when usable.
// No user text or replay.
function resumePublicConnection(){
 if(location.origin!==PUBLIC_CHAT_SITE||navigator.onLine===false||document.hidden||
  publicChatObservation!=='unreachable'||publicChatChecking||busy||pending||
  selectedModelEngine()!=='gateway'||$('gateway-token').value.trim()||
  $('gateway').value.trim()!==PUBLIC_CHAT_GATEWAY)return;
 void checkPublicChat();
}
let offlineRecovery=false;
window.addEventListener('offline',()=>{offlineRecovery=true});
window.addEventListener('online',()=>{
 if(document.hidden){offlineRecovery=true;return}
 offlineRecovery=false;resumePublicConnection();
});
document.addEventListener('visibilitychange',()=>{
 if(offlineRecovery&&!document.hidden&&navigator.onLine!==false){
 offlineRecovery=false;resumePublicConnection();
 }
});
// First-run status outside advanced settings.
const publicFirstRun=el('div',''),publicFirstRunText=el('p',''),publicFirstRunCheck=el('button','');
publicFirstRun.id='studio-public-first-run';publicFirstRun.hidden=true;
publicFirstRunText.className='help';publicFirstRunText.setAttribute('role','status');
publicFirstRunCheck.type='button';publicFirstRunCheck.className='secondary';
publicFirstRunCheck.id='studio-public-first-run-check';
const publicLocalOption=el('button','');
publicLocalOption.type='button';publicLocalOption.className='secondary';
publicLocalOption.id='studio-public-local-option';publicLocalOption.hidden=true;
publicLocalOption.onclick=()=>{
 if(!busy&&!publicChatChecking)document.querySelector('button[data-panel="device-model-card"]')?.click();
};
publicFirstRun.append(publicFirstRunText,publicFirstRunCheck,publicLocalOption);
recoverAnswer.after(publicFirstRun);
publicFirstRunCheck.onclick=()=>{if(!publicChatChecking&&!busy)void checkPublicChat()};
function refreshPublicChatFirstRun(){
 const official=location.origin===PUBLIC_CHAT_SITE&&selectedModelEngine()==='gateway'&&
 !$('gateway-token').value.trim()&&$('gateway').value.trim()===PUBLIC_CHAT_GATEWAY;
 const configured=publicChatObservation==='configured';
 publicFirstRun.hidden=!official||publicChatReady()||Boolean(activeAnswer);
 publicFirstRunCheck.disabled=busy||publicChatChecking;
 publicLocalOption.hidden=!official||publicChatReady()||publicChatChecking||busy||
 !$('device-model-card');
 publicLocalOption.textContent=NexusLocales.label(language,
 'Explore on-device English drafts (167 MB download)',
 'مدل روی دستگاه برای پیش‌نویس انگلیسی (دانلود ۱۶۷ مگابایت)');
 publicFirstRunCheck.textContent=NexusLocales.label(language,'Check online chat','بررسی گفتگوی آنلاین');
 publicFirstRunText.textContent=publicChatChecking?NexusLocales.label(language,
 'Checking online chat… No message is sent.','در حال بررسی گفتگوی آنلاین… هیچ پیامی ارسال نمی‌شود.'):
 configured&&publicChatInfo.provider_cooldown_seconds>0?NexusLocales.label(language,
  'The online provider is temporarily busy. Check again later; your draft is kept.',
  'ارائه‌دهندهٔ آنلاین موقتاً در دسترس نیست. بعداً دوباره بررسی کن؛ پیش‌نویس محفوظ است.'):
 configured?NexusLocales.label(language,
  'Online chat has no requests remaining. You can check again later.',
  'سهمیهٔ گفتگوی آنلاین تمام شده است. می‌توانی بعداً دوباره بررسی کنی.'):
 publicChatObservation==='disabled'?NexusLocales.label(language,
  'Online AI chat is not enabled. The local guide is not generative AI.',
  'گفتگوی آنلاین فعال نیست. راهنمای محلی هوش مصنوعی مولد نیست.'):
  NexusLocales.label(language,'Online AI chat is not confirmed. You can check again without sending your message.',
  'گفتگوی آنلاین هنوز تأیید نشده است. می‌توانی بدون ارسال پیام دوباره بررسی کنی.');
 if(configured&&!publicChatChecking&&publicChatInfo.remaining_process_attempts===0&&
  !publicChatInfo.provider_cooldown_seconds&&publicChatInfo.retryAt){
 const at=new Date(publicChatInfo.retryAt);
 const local=at.toLocaleString(NexusLocales.isBuiltin(language)?language:'en',
  {weekday:'short',hour:'2-digit',minute:'2-digit'});
 publicFirstRunText.textContent=Date.now()<publicChatInfo.retryAt?
  NexusLocales.label(language,'Shared limit. Check again around {time} (local time).',
  'ظرفیت مشترک چت پر شده. حدود {time} به وقت دستگاه دوباره بررسی کن.').replace('{time}',local):
  NexusLocales.label(language,'Check shared chat availability again. Your draft will stay here.',
  'ظرفیت چت را دوباره بررسی کن. پیش‌نویست اینجا می‌ماند.');
 }
}
document.addEventListener('nexus-studio-state',refreshPublicChatFirstRun);
document.addEventListener('nexus-studio-language',refreshPublicChatFirstRun);
const publicChatNotice=el('p','');
publicChatNotice.className='help';publicChatNotice.hidden=true;publicChatNotice.id='studio-public-chat-review-note';
$('request-context').before(publicChatNotice);
const directChatButton=el('button','');
directChatButton.id='studio-direct-chat-enable';directChatButton.type='button';
directChatButton.className='secondary';directChatButton.hidden=true;
$('send-model').after(directChatButton);
// Tab-local ordinary-text grant; extra context requires review.
function directChatKey(){
 if(!chat()||chat().archived||branchBase!==undefined||selectedModelEngine()!=='gateway'||
  !p()||p().instructions.trim()||profileDirty||
  chatAttachments.length||$('attach-document').checked||
  ['use-memory','use-sources','use-related-chats','use-astrology','astro-historical','study-mode'].some(id=>$(id).checked))return null;
 if(usePublicChat())return JSON.stringify([projectId,threadId,'public',publicChatInfo.configuration_id,answerLanguage]);
 if(!modelInfo?.configured||$('gateway-token').value.trim().length<32)return null;
 try{
 if(modelInfo.gateway!==gateway())return null;
 return JSON.stringify([projectId,threadId,gateway(),modelInfo.configuration_id,
  selectedModelSlot,$('model-mode').value,$('model-budget').value,answerLanguage,$('sky-tone').checked]);
 }catch{return null}
}
function directChatAllowed(){
 const key=directChatKey();return key!==null&&key===directChatGrant;
}
function revokeDirectChat(){directChatGrant=null;controls()}
function directEligible(){
 return Boolean(pending?.directKey&&pending.directKey===directChatKey()&&
 pending.revision===revision&&privacyPanel.hidden&&!busy&&!attachmentLoading);
}
function refreshDirectChat(){
 const publicReview=pending?.destination==='public';
 publicChatNotice.hidden=!publicReview;
 if(publicReview)publicChatNotice.textContent=directEligible()?NexusLocales.label(language,
 'OpenRouter receives the text shown below. Sending allows ordinary follow-ups in this chat to use the same online service until you leave the chat or turn off direct chat.',
 'متن زیر به OpenRouter فرستاده می‌شود. با ارسال، پیام‌های عادی بعدی همین گفتگو هم از همین سرویس آنلاین استفاده می‌کنند، تا وقتی از گفتگو خارج شوی یا ارسال مستقیم را لغو کنی.'):
 NexusLocales.label(language,'OpenRouter receives the text shown below.',
  'متن زیر به OpenRouter فرستاده می‌شود.');
 directChatButton.hidden=publicReview||!directEligible()||directChatAllowed();
 directChatButton.disabled=!directEligible();
 directChatButton.textContent=NexusLocales.label(language,
 'Send and allow follow-ups in this chat','ارسال و اجازهٔ ادامهٔ مستقیم همین گفتگو');
 directChatButton.title=NexusLocales.label(language,
 'Future ordinary messages and this chat history go to the same provider when you press Send. Usage may cost money. Extra context and possible secrets still require review. Ends when you leave this chat or revoke it.',
 'با زدن ارسال، پیام‌های عادی بعدی و تاریخچهٔ همین گفتگو به همان ارائه‌دهنده می‌روند؛ ممکن است هزینه داشته باشد. متن اضافی و اطلاعات محرمانهٔ احتمالی همچنان نیاز به بازبینی دارند. با خروج از گفتگو یا لغو، این اجازه پایان می‌یابد.');
}
directChatButton.onclick=()=>{
 if(!directEligible())return;
 if(!confirm(directChatButton.title))return;
 directChatGrant=pending.directKey;
 $('send-model').click();
};
for(const id of ['gateway','gateway-token'])$(id).addEventListener('input',()=>{directChatGrant=null});
document.addEventListener('nexus-studio-private-clear',()=>{directChatGrant=null;publicReplies.clear();publicReplyChecks.clear()});
function sendDirectChat(){
 if(pending?.destination==='public'||!directEligible()||!directChatAllowed())return false;
 $('send-model').click();return true;
}
privacyPanel.className='notice';privacyPanel.id='studio-credential-preflight';privacyPanel.hidden=true;
privacyDetails.id='studio-credential-warning';privacyDetails.setAttribute('role','alert');
privacyAck.id='studio-credential-override';privacyAck.type='checkbox';
privacyLabel.className='inline';privacyLabel.append(privacyAck,privacyLabelText);
privacyPanel.append(privacyDetails,privacyLabel);
$('request-context').before(privacyPanel);
function refreshPrivacyWarning(){
 privacyPanel.hidden=!privacyKinds.length;
 if(privacyPanel.hidden)return;
 privacyDetails.textContent=(language==='fa'
 ?'احتمال وجود اطلاعات ورود محرمانه در متن ارسالی: '
 :'Possible credential patterns in this request: ')+privacyKinds.join(', ')+
 (language==='fa'?'. این بررسی ناقص است. متن کامل درخواست را بازبینی و در صورت نیاز اطلاعات محرمانه را حذف کن.':
  '. This scan is incomplete. Review the full request below; remove secrets before sending.');
 privacyLabelText.textContent=language==='fa'
 ?'با وجود این هشدار، ارسال همین متن به سرویس خارجی را جداگانه تأیید می‌کنم.'
 :'I separately approve sending this exact request to the external provider despite the warning.';
}
function showPrivacy(audit){
 privacyKinds=[...audit.categories];privacyAck.checked=false;refreshPrivacyWarning();
}
privacyAck.addEventListener('change',controls);
function clearModelReview(){
 pending=null;$('request-review').hidden=true;$('request-context').textContent='';privacyKinds=[];privacyAck.checked=false;refreshPrivacyWarning();
 $('model-stream-preview').hidden=true;$('model-stream-text').textContent='';
}
function stop({refresh=true}={}){
 const report=$('verify-backup-report');if(report)report.textContent='';
 if(activeAnswer){directChatGrant=null;finishAnswerProgress('cancelled')}
 languageImport++;toolLifecycle('cancel');revision++;controller?.abort();controller=null;busy=false;
 clearModelReview();window.NexusSpeechPlayback?.stop();if(refresh)controls();
}
function clearTrainingReview(){
 trainingReview=null;
 $('training-preview').textContent='';$('training-preview').hidden=true;$('training-download').hidden=true;
}
function controls(){
 $('history-days').value=String(data.history_days??'');
 $('history-days').disabled=busy;
 $('training-opt-in').disabled=busy;
 $('training-review').disabled=busy||!$('training-opt-in').checked||!chat()?.head||chat()?.isolated;
 if(trainingReview&&(trainingReview.thread!==threadId||trainingReview.head!==chat()?.head||!$('training-opt-in').checked))clearTrainingReview();
 $('training-download').disabled=busy;

 $('study-mode').disabled=busy||Boolean(chat()?.archived);
 $('canvas-chat').disabled=busy||!p()||Boolean(chat()?.archived||chat()?.isolated)||!$('editor').value.trim();
 for(const id of ['new-project','delete-project','new-thread','rename-thread','archive-thread','delete-thread','guide','prepare','apply-profile','new-document','save-version','delete-document','projects','branch','documents','create-vault','unlock','save','backup','verify-backup','restore','erase','language-file'])$(id).disabled=busy;
 $('chat-file').disabled=busy||attachmentLoading||Boolean(chat()?.archived);
 $('clear-chat-files').disabled=busy||(!attachmentLoading&&!chatAttachments.length&&!$('attach-document').checked);
 const thread=chat();
 $('isolated-chat-note').hidden=!thread?.isolated;
 $('new-temporary-chat').disabled=busy;
 for(const id of ['use-memory','use-sources','astro-historical'])$(id).disabled=busy||Boolean(thread?.isolated);
 $('use-related-chats').disabled=busy||!thread||thread.temporary||thread.isolated;
 for(const id of ['export-thread-html','export-thread-word'])$(id).disabled=busy||!thread?.head;
 const resume=$('messages').querySelector('[data-continue-answer]');
 if(resume){
 resume.hidden=!usePublicChat()||publicReplies.get(thread?.head)!==publicChatInfo.configuration_id||
  $('studio-compose-mode')?.value!=='model';
 resume.disabled=busy||attachmentLoading||hasChatDraft()||branchBase!==undefined;
 }
 const regenerate=$('regenerate');
 regenerate.hidden=thread?.nodes.find(node=>node.id===thread.head)?.role!=='assistant';
 regenerate.disabled=regenerate.hidden||busy||thread.archived||branchBase!==undefined||hasChatDraft();
 $('attach-document').disabled=busy||!chat()||chat().archived||chat().isolated||!doc()?.versions.at(-1)?.text?.trim()||chatAttachments.length>=S.MAX_CHAT_ATTACHMENTS;for(const id of ['delete-project','new-thread','apply-profile','new-document','source-file'])$(id).disabled=busy||!p();for(const id of ['rename-thread','archive-thread','delete-thread','export-thread'])$(id).disabled=busy||!chat();for(const id of ['guide','prepare'])$(id).disabled=busy||attachmentLoading||!chat()||chat().archived;for(const id of ['save-version','export-document','export-document-word','delete-document','load-version'])$(id).disabled=busy||!doc();$('send-model').disabled=busy||attachmentLoading||!pending||(!privacyPanel.hidden&&!privacyAck.checked);$('undo-removal').disabled=busy||!undoSlot.available;$('stop').disabled=!busy;$('save').disabled=busy||!vault.unlocked;$('erase').disabled=busy||!vault.unlocked;$('retention').textContent=t(storageSnapshot().lossRisk?'unsaved':(vault.unlocked?'saved':'temporary'));renderStorage();refreshDirectChat();refreshAnswerNotice();refreshDraftCheckpoint();window.NexusQualityUI?.refreshStatus();document.dispatchEvent(new Event('nexus-studio-state'))}
function mutate(fn,{undoable=false,afterCommit,transcriptTop}={}){
 if(busy)return false;
 const before=data,next=S.copy(data),selection={projectId,threadId,documentId};
 try{
 fn(next);
 const validated=S.state(next);
 if(undoable)undoSlot.record(before,validated,selection);else undoSlot.clear();
 data=validated;
 }catch{status('failed');return false}
 dirty=true;
 afterCommit?.();
 stop({refresh:false});render({transcriptTop});status('apply');return true;
}
function projectIn(v){return v.projects.find(x=>x.id===projectId)}
function option(value,label){const o=el('option',label);o.value=value;return o}
function stageMemoryNote(note,remove=false,replacement=null){
 if(busy||!p()||chat()?.temporary||chat()?.isolated||chat()?.archived||profileDirty||
  branchBase!==undefined||hasChatMaterials()||
  typeof note!=='string'||!note.trim()||note.length>500||/[\r\n]/.test(note)||
  typeof remove!=='boolean'||(replacement!==null&&(remove||typeof replacement!=='string'||!replacement.trim()||replacement.length>500||/[\r\n]/.test(replacement)))||(!remove&&replacement===null&&p().memories.length>=30)||p().memories.some(m=>/[\r\n]/.test(m))||
  $('memories').value!==p().memories.join('\n')||$('instructions').value!==p().instructions)return false;
 const matches=p().memories.filter(m=>m===note.trim());
 if((remove||replacement!==null)&&matches.length!==1)return false;
 if(replacement!==null){
 const tokens=value=>value.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0670\u200c\u200d]/g,'').match(/[\p{L}\p{N}]+/gu)||[];
 const phrase=(whole,part)=>{const a=tokens(whole),b=tokens(part);return b.length>0&&a.some((_,i)=>b.every((word,j)=>a[i+j]===word))};
 if(p().memories.some(existing=>existing!==note.trim()&&phrase(existing,replacement.trim())))return false;
 }
 $('memories').value=(remove?p().memories.filter(m=>m!==note.trim()):replacement!==null?p().memories.map(m=>m===note.trim()?replacement.trim():m):[...p().memories,note.trim()]).join('\n');
 profileDirty=true;$('message').value='';stop();return true;
}
function fillProfile(){$('instructions').value=p()?.instructions||'';$('memories').value=p()?.memories.join('\n')||''}
function fillDoc(){$('editor').value=doc()?.versions.at(-1)?.text||'';renderVersions()}
function renderVersions(){const d=doc();$('versions').replaceChildren(...(d?.versions||[]).map((v,i)=>option(v.id,(i+1)+' · '+v.at)));$('versions').value=d?.versions.at(-1)?.id||'';$('version-diff').textContent=''}
let lastChatView;
function incompleteReplyLabel(){
 return NexusLocales.label(language,'Incomplete answer (length limit reached)','پاسخ ناقص (به سقف طول رسیده است)');
}
function publicWordCountMismatch(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.method!=='whitespace-v1')return null;
 const {requested_min:min,requested_max:max,actual,status}=value;
 if(!Number.isInteger(min)||!Number.isInteger(max)||!Number.isInteger(actual)||
  min<1||max<min||max>512||actual<0||actual>24000)return null;
 if(!((status==='below_minimum'&&actual<min)||(status==='above_maximum'&&actual>max)))return null;
 return {min,max,actual};
}
function publicResearchCountMismatch(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.method!=='research-integer-cues-v1'||
  value.status!=='missing_cues')return false;
 const {number_literals_expected:n,number_literals_found:f,pair_cues_expected:p,pair_cues_found:q}=value;
 return [n,f,p,q].every(Number.isInteger)&&n>=1&&n<=16&&f>=0&&f<=n&&
 p>=0&&p<=8&&q>=0&&q<=p&&(f<n||q<p);
}
function researchCountMismatchLabel(){
 return NexusLocales.label(language,
 'Some source number cues may be missing. Check the notes.',
 'ممکن است برخی اعداد یا نسبت‌ها جا افتاده باشند.');
}
function wordCountMismatchLabel(check){
 const range=check.min===check.max?String(check.min):check.min+'–'+check.max;
 return NexusLocales.label(language,
 'Word count: '+check.actual+'; requested '+range+'. Answer unchanged.',
 'تعداد واژه‌ها: '+check.actual+'؛ درخواست: '+range+'. متن پاسخ تغییر نکرده است.');
}
function withCompletenessLabel(label,n){
 return n.model_truncated===true?label+' · '+incompleteReplyLabel():label;
}
function messageOriginLabel(n){
 const ordinary=t(n.origin==='human'?'human':n.origin==='model'?'model':'local');
 // Attribute only reviewed gateway receipts.
 const route=n.origin==='model'&&n.model_receipt?
 ordinary+' · '+n.model_receipt.model+' ('+n.model_receipt.model_slot+')':ordinary;
 return withCompletenessLabel(route,n);
}
// Local-only pilot controls. Dialog contents never enter a thread or model request.
const pilotWords=(en,fa)=>NexusLocales.label(language,en,fa);
function pilotDialog(title){
 const dialog=el('dialog',''),heading=el('h2',title);
 dialog.className='pilot-dialog';dialog.setAttribute('aria-label',title);
 const close=el('button',pilotWords('Close','بستن'));close.type='button';close.className='secondary';
 close.onclick=()=>dialog.close();
 const clear=()=>{dialog.close();dialog.remove();document.removeEventListener('nexus-studio-private-clear',clear)};
 document.addEventListener('nexus-studio-private-clear',clear);
 dialog.addEventListener('close',clear,{once:true});
 dialog.append(heading);document.body.append(dialog);
 return {dialog,show(){dialog.append(close);dialog.showModal()}};
}
function compareLocally(){
 const w=pilotWords,{dialog,show}=pilotDialog(w('Compare two options','مقایسهٔ دو انتخاب'));
 dialog.append(el('p',w('Only on this device. Rate each option from 1 to 5. Higher is better. Closing clears your entries.',
 'فقط روی این دستگاه. به هر انتخاب از ۱ تا ۵ امتیاز بده. امتیاز بیشتر یعنی بهتر. با بستن پنجره داده‌ها پاک می‌شوند.')));
 const input=(title,placeholder)=>{
 const field=el('input','');field.placeholder=placeholder;field.maxLength=48;field.dir='auto';field.autocomplete='off';
 field.setAttribute('aria-label',title);return field;
 };
 const names=[w('Option A','انتخاب اول'),w('Option B','انتخاب دوم')];
 const options=names.map(name=>input(name,name));
 const grid=el('div','');grid.className='pilot-grid';
 grid.append(el('strong',w('Priority','اولویت')),...options);
 const score=title=>{
 const field=el('select','');field.setAttribute('aria-label',title);
 for(let i=1;i<=5;i++)field.add(new Option(String(i),String(i)));
 field.value='3';return field;
 };
 const rows=[w('Benefit','فایده'),w('Feasibility','امکان اجرا'),w('Reversibility','برگشت‌پذیری')].map((name,i)=>{
 const criterion=input(w('Criterion ','معیار ')+(i+1),name);
 const fields=names.map(label=>score(label+' · '+name));
 grid.append(criterion,...fields);
 return {criterion,fields};
 });
 const label=el('label',w('Count one priority twice','به یک معیار وزن دوبرابر بده'));
 const priority=el('select','');priority.add(new Option(w('Equal weights','وزن برابر'),'-1'));
 rows.forEach(({criterion},i)=>priority.add(new Option(criterion.placeholder,String(i))));
 label.append(priority);
 const result=el('p','');result.setAttribute('role','status');result.id='pilot-comparison-result';
 const swing=el('p','');swing.id='pilot-comparison-sensitivity';swing.dir='auto';
 const update=()=>{
 const titles=options.map(o=>o.value.trim()||o.placeholder);
 const totals=[0,0],base=[0,0];
 rows.forEach(({criterion,fields},i)=>{
  const name=criterion.value.trim()||criterion.placeholder;
  priority.options[i+1].textContent=name;
  fields.forEach((f,j)=>{
  f.setAttribute('aria-label',titles[j]+' · '+name);
  base[j]+=Number(f.value);totals[j]+=Number(f.value)*(Number(priority.value)===i?2:1);
  });
 });
 const changed=Math.sign(base[0]-base[1])!==Math.sign(totals[0]-totals[1]);
 const gap=base[0]-base[1];
 const alternatives=rows.filter(({fields})=>Math.sign(gap+Number(fields[0].value)-Number(fields[1].value))!==Math.sign(gap))
  .map(({criterion})=>criterion.value.trim()||criterion.placeholder);
 swing.textContent=alternatives.length?w('Doubling these priorities one at a time changes the lead or creates a tie','دوبرابر کردن وزن هر یک از این معیارها، گزینهٔ پیشتاز یا وضعیت تساوی را تغییر می‌دهد')+' · '+alternatives.join(' / '):'';
 swing.hidden=!alternatives.length;
 result.textContent=titles.map((title,i)=>title+' · '+totals[i]).join('   /   ')+
  (totals[0]===totals[1]?w(' — tied',' — برابر'):'')+
  (changed?w(' · The extra weight changes the ranking.',' · وزن اضافه رتبه‌بندی را عوض می‌کند.'):'');
 };
 const examples={
 en:['Try an example','Live workshop','Recorded lesson'],
 fa:['یک نمونه را امتحان کن','کارگاه زنده','درس ضبط‌شده'],
 ar:['جرّب مثالًا','ورشة مباشرة','درس مسجّل'],
 es:['Probar un ejemplo','Taller en directo','Clase grabada'],
 fr:['Essayer un exemple','Atelier en direct','Cours enregistré'],
 de:['Beispiel ausprobieren','Live-Workshop','Videokurs'],
 nl:['Probeer een voorbeeld','Live workshop','Opgenomen les']
 };
 const [prompt,a,b]=Object.hasOwn(examples,language)?examples[language]:examples.en;
 const example=el('button',prompt);example.type='button';example.id='pilot-example';example.className='secondary';
 // Preserve drafts, including picker edits.
 const protect=()=>{example.hidden=true};
 dialog.addEventListener('input',protect);dialog.addEventListener('change',protect);
 example.onclick=()=>{
 if(example.hidden||options.some(o=>o.value)||priority.value!=='-1'||
   rows.some(r=>r.criterion.value||r.fields.some(f=>f.value!=='3')))return;
 options[0].value=a;options[1].value=b;
 rows[0].fields[0].value='5';rows[1].fields[1].value='5';rows[2].fields[1].value='4';
 priority.value='0';protect();update();priority.focus();
 };
 dialog.append(example,grid,label,result,swing,el('p',w('Which score would you change if your assumptions were wrong?',
 'اگر یکی از فرض‌هایت اشتباه باشد، کدام امتیاز را عوض می‌کنی؟')));
 dialog.addEventListener('input',update);dialog.addEventListener('change',update);update();show();
}
document.addEventListener('merikation-compare',compareLocally);
function rateAnswer(origin){
 const w=pilotWords,{dialog,show}=pilotDialog(w('Rate this task','ارزیابی این کار'));
 dialog.append(el('p',w('Optional. Download your ratings to share manually. No chat text or identifiers are included. Nothing is sent automatically.',
 'اختیاری است. می‌توانی فایل ارزیابی را دانلود و خودت ارسال کنی. متن گفتگو و شناسه‌ای در فایل نیست. چیزی خودکار ارسال نمی‌شود.')));
 const record={schema:'merikation.pilot.v1',source:origin==='model'?'model':'guide'};
 const save=el('button',w('Download feedback','دانلود ارزیابی'));save.disabled=true;save.type='button';
 const fields=[
 ['outcome',w('Did you finish the task?','کارت انجام شد؟'),[['yes',w('Yes','بله')],['partial',w('Partly','تا حدی')],['no',w('No','نه')]]],
 ['quality',w('How useful was the answer?','پاسخ چقدر مفید بود؟'),[['good',w('Useful','مفید')],['mixed',w('Somewhat','تا حدی')],['poor',w('Unhelpful','نامفید')]]],
 ['visit',w('Have you used this before?','قبلاً از این دستیار استفاده کرده‌ای؟'),[['first',w('First visit','اولین بار')],['return',w('Returning','قبلاً استفاده کرده‌ام')],['skip',w('Skip','بدون پاسخ')]]]
 ];
 for(const [key,title,choices] of fields){
 const label=el('label',title),select=el('select','');select.add(new Option('—',''));
 for(const [value,name] of choices)select.add(new Option(name,value));
 select.onchange=()=>{record[key]=select.value;save.disabled=!fields.every(([k])=>record[k])};
 label.append(select);dialog.append(label);
 }
 save.onclick=()=>download(JSON.stringify(record),'merikation-feedback.json','application/json');
 dialog.append(save,el('p',w('Optional email to maryamnajafi4991@gmail.com reveals your address.','ایمیل اختیاری به maryamnajafi4991@gmail.com نشانی‌ات را نشان می‌دهد.')));show();
}
function readableAnswer(body){
 const clone=body.cloneNode(true);
 for(const button of clone.querySelectorAll('button'))button.remove();
 for(const node of clone.querySelectorAll('li,th,td,tr,p,blockquote,pre,h1,h2,h3,h4,h5,h6'))node.append('\n');
 return clone.textContent.trim();
}
function renderMessage(n){
 const item=el('article','');
 item.className='message '+n.role;
 const heading=el('strong',n.origin==='model'?'MERIKATION AI':messageOriginLabel(n));
 if(n.origin==='model'){
 heading.className='chat-model-heading';
 heading.append(document.createTextNode(' · '+NexusLocales.label(language,'Not independently verified','بدون تأیید مستقل')));
 heading.title=language==='fa'?
  'پاسخ پیشنهادی مدل؛ صحت محتوا مستقلاً تأیید نشده است. رسید مسیر، تأیید محتوا نیست.':
  'Model draft; content is not independently verified. A route receipt is not content verification.';
 }
 item.append(heading);
 if(n.origin==='model'&&n.model_receipt){
 const details=el('details','');details.className='chat-model-details';
 const receipt=el('small',messageOriginLabel(n));
 receipt.dir='auto';
 details.append(el('summary',NexusLocales.label(language,'Model details','جزئیات مدل')),receipt);
 item.append(details);
 }
 const body=el('div',n.origin==='model'?'':n.text);
 body.className='body';body.dir='auto';
 if(n.origin==='model'){
 NexusReplyFormat.render(body,n.text,{codeActions:true});
 for(const block of body.querySelectorAll('p,li,blockquote,h1,h2,h3,h4,th,td'))block.dir='auto';
 for(const code of body.querySelectorAll('pre,code'))code.dir='ltr';
 }
 item.append(body);
 if(n.role==='user'){
 if(n.attached_files?.length)item.append(el('small',t('chatAttachedUsed')+' '+n.attached_files.join(', ')+' · '+t('chatFilesNotSaved')));
 const edit=el('button',t('edit'));
 edit.disabled=busy;
 edit.onclick=()=>{if(!mayReplaceChat())return;clearChatDraft();branchBase=n.parent;$('message').value=n.text;$('branch-notice').textContent=t('branching');stop()};
 item.append(edit);
 }else{
 const copy=el('button',t('chatCopy'));
 copy.type='button';copy.className='secondary';copy.dataset.chatCopy='';
 copy.onclick=async()=>{
  let result='chatCopyDone';
  try{await navigator.clipboard.writeText(n.text)}catch{result='chatCopyFailed'}
  if(copy.isConnected)status(result);
 };
 const exportAnswer=el('button',t('chatExport'));
 exportAnswer.type='button';exportAnswer.className='secondary';exportAnswer.dataset.chatExport='';
 exportAnswer.onclick=()=>{
  if(!confirm(t('chatExportConfirm')))return;
  const html=NexusReplyFormat.exportHtml(document,n.text,{title:withCompletenessLabel(t('chatExportTitle'),n),format:n.origin==='model'});
  download(html,'nexus-answer.html','text/html;charset=utf-8');
  status('chatExportDone');
 };
 const exportWord=el('button',t('chatExportWord'));
 exportWord.type='button';exportWord.className='secondary';exportWord.dataset.chatWord='';
 exportWord.onclick=()=>downloadWord(withCompletenessLabel(t('chatExportTitle'),n),n.text,'nexus-answer.docx');
 const canvas=el('button',t('toCanvas'));
 canvas.disabled=busy;canvas.dataset.chatCanvas='';
 canvas.onclick=()=>{
  if(busy||($('editor').value&&$('editor').value!==n.text&&!confirm(t('discard'))))return;
  $('editor').value=n.text;editorDirty=true;stop();
  document.dispatchEvent(new Event('nexus-studio-open-canvas'));
 };
 const speak=el('button',t('speak'));
 speak.type='button';speak.dataset.chatSpeak='';
 speak.onclick=()=>window.NexusSpeechPlayback?.start(readableAnswer(body)||n.text,speak);
 const more=el('details',''),summary=el('summary',NexusLocales.label(language,'More','بیشتر'));
 more.className='chat-answer-more';
 const rate=el('button',pilotWords('Rate this task','ارزیابی این کار'));
 rate.type='button';rate.className='secondary';rate.dataset.pilotRate='';
 rate.onclick=()=>rateAnswer(n.origin);
 more.append(summary,exportAnswer,exportWord,canvas,speak,rate);
 item.append(copy,more);
 const check=publicReplyChecks.get(n.id);
 if(check&&n.model_truncated!==true){
  const note=el('small',[check.word&&wordCountMismatchLabel(check.word),check.research&&researchCountMismatchLabel()].filter(Boolean).join(' '));
  note.className='help';
  if(check.word)note.dataset.replyWordCountMismatch='';
  if(check.research)note.dataset.replyResearchCountMismatch='';
  item.append(note);
 }
 if(n.model_truncated===true){
  const cut=el('small',incompleteReplyLabel());
  cut.className='help';cut.dataset.replyIncomplete='';item.append(cut);
  if(chat()?.head===n.id&&!chat().archived){
  const resume=el('button',pilotWords('Draft continuation','آماده‌کردن ادامه'));
  resume.type='button';resume.className='secondary';resume.dataset.continueAnswer='';
  resume.onclick=()=>{
   if(busy||attachmentLoading||hasChatDraft()||branchBase!==undefined||chat()?.head!==n.id||
    $('studio-compose-mode').value!=='model'||!usePublicChat()||publicReplies.get(n.id)!==publicChatInfo.configuration_id)return;
   const field=$('message');
   field.value=pilotWords('Continue','ادامه بده');
   field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();
  };
  item.append(resume);
  }
 }
 }
 return item;
}
function render({transcriptTop}={}){
 $('projects').replaceChildren(...data.projects.map(x=>option(x.id,x.title)));$('projects').value=projectId||'';
 $('history').replaceChildren();
 for(const h of S.search(data,$('search').value,$('archived').checked)){
 const b=el('button',h.project_title+' · '+h.title+(h.archived?' ◇':''));
 if(hasParkedDraft(h.project,h.thread))b.title=NexusLocales.label(language,'Unsent draft','پیش‌نویس ارسال‌نشده');
 b.className=h.project===projectId&&h.thread===threadId?'active':'secondary';
 b.disabled=busy;b.onclick=()=>openHistoryThread(h);$('history').append(b);
 }
 const stamp=projectId+':'+(p()?.sources||[]).map(s=>s.id).join(',');if(stamp!==sourceViewStamp){$('source-results').textContent='';sourceViewStamp=stamp}
 const c=chat();$('messages').replaceChildren(...(c?S.path(c).map(renderMessage):[el('p',t('empty'))]));
 const chatView=[projectId,threadId,c?.head].join(':');
 if(chatView!==lastChatView){
 lastChatView=chatView;
 if(transcriptTop!==undefined)transcript.scrollTop=transcriptTop;
 else requestAnimationFrame(()=>{if(lastChatView===chatView)scrollTranscriptToEnd()});
 }
 const parents=new Set(c?.nodes.map(n=>n.parent));const leaves=c?.nodes.filter(n=>!parents.has(n.id))||[];$('branch').replaceChildren(...leaves.map((n,i)=>option(n.id,(i+1)+' · '+n.text.slice(0,60))));$('branch').value=c?.head||'';
 $('source-list').replaceChildren();for(const s of p()?.sources||[]){const row=el('div',s.name+' · '+s.text.length);const b=el('button','×');b.disabled=busy;b.setAttribute('aria-label',language==='fa'?'حذف منبع':'Remove source');b.onclick=()=>mutate(v=>{const q=projectIn(v);q.sources=q.sources.filter(x=>x.id!==s.id)},{undoable:true});row.append(b);$('source-list').append(row)}
 $('documents').replaceChildren(...(p()?.documents||[]).map(d=>option(d.id,d.title)));$('documents').value=documentId||'';window.NexusLabUI?.render();window.NexusAstrologyUI?.render();window.NexusQualityUI?.render();renderChatAttachments();controls();
}
function hasChatMaterials(){
 return attachmentLoading||chatAttachments.length>0||$('attach-document').checked||
 window.NexusStudioVision?.hasTransientWork?.()===true;
}
function hasChatDraft(){return Boolean($('message').value)||hasChatMaterials()}
function canParkDraft(){
 const thread=chat();
 return thread&&!thread.isolated&&!thread.archived&&branchBase===undefined&&
 !hasChatMaterials()&&!chatOptions.some(id=>$(id).checked);
}
function draftCheckpoint(){
 if(!vault.unlocked||busy||forms()||pending||parkedDrafts.size||!canParkDraft()||
  chat()?.temporary||data.history_days===0)return null;
 const text=$('message').value;
 if(!text.trim()||text.length>12000)return null;
 return {project_id:projectId,thread_id:threadId,head:chat().head,text};
}
function refreshDraftCheckpoint(){
 const eligible=Boolean(draftCheckpoint());
 draftSaveButton.hidden=!eligible;
 draftSaveButton.disabled=!eligible;
 draftSaveButton.textContent=NexusLocales.label(language,'Save draft encrypted','ذخیرهٔ رمزگذاری‌شدهٔ پیش‌نویس');
}
draftSaveButton.onclick=()=>{
 const checkpoint=draftCheckpoint();
 if(!checkpoint)return;
 const now=Date.now();
 let snapshot,persisted;
 try{
 snapshot=S.retainHistory(data,{now,inSession:true});
 persisted=S.retainHistory({...snapshot,draft_checkpoint:checkpoint},{now});
 if(!persisted.draft_checkpoint)return status('needApply');
 }catch{return status('failed')}
 operation(async(rev,abort)=>{
 await vault.save(persisted,{signal:abort.signal,now});
 if(rev!==revision)return;
 data=snapshot;dirty=false;undoSlot.clear();
 },'draftCheckpointSaved');
};
function reopenCheckpoint(next){
 const checkpoint=next.draft_checkpoint;
 delete next.draft_checkpoint;
 data=next;
 selectProject(checkpoint?.project_id||data.projects[0]?.id||null);
 if(checkpoint){
 resetConversation(checkpoint.thread_id);
 $('message').value=checkpoint.text;
 status('draftCheckpointRestored');
 }
 render();
}
function maySwitchChat(){return canParkDraft()||mayReplaceChat()}
function switchChat(id){
 const text=$('message').value;
 if(text&&canParkDraft())parkedDrafts.set(threadId,text);
 resetConversation(id);
 $('message').value=parkedDrafts.get(id)||'';
 parkedDrafts.delete(id);
 clearModelReview();
}
function mayReplaceChat(){return !hasChatDraft()||confirm(t('discard'))}
function mayReplace(){return (!forms()&&!hasChatDraft()&&!parkedDrafts.size&&!hasToolWork())||confirm(t('discard'))}
function clearChatDraft(){
 answerNotice=null;
 clearSafetyNote();
 clearChatAttachments();$('message').value='';branchBase=undefined;$('branch-notice').textContent='';
}
function selectDocument(id){
 documentId=id;editorDirty=false;$('attach-document').checked=false;fillDoc();
}
function resetConversation(id){
 directChatGrant=null;finishAnswerProgress();
 clearTrainingReview();
 window.NexusSpeechPlayback?.stop();
 // Images stay in thread except first-chat setup.
 if(threadId!==null&&threadId!==id)window.NexusStudioVision?.clear?.();
 threadId=id;clearChatDraft();
 for(const key of [...chatOptions,'auto-speak'])$(key).checked=false;
}
function resetProject(id){
 parkedDrafts.clear();
 toolLifecycle('project');
 projectId=id;selectDocument(p()?.documents[0]?.id||null);
 resetConversation(p()?.threads.find(x=>!x.archived&&!x.isolated)?.id||null);
 profileDirty=false;$('source-results').textContent='';fillProfile();
}
function selectProject(id){resetProject(id);stop({refresh:false})}
function openHistoryThread(entry){
 if(busy)return;
 if(entry.project===projectId){
 if(entry.thread===threadId||!maySwitchChat())return;
 switchChat(entry.thread);
 }else{
 if(!mayReplace())return;
 selectProject(entry.project);threadId=entry.thread;
 }
 render();
}
function openConversation(project,thread){
 // Confirm unsaved work; never switch on cancellation.
 if(busy||typeof project!=='string'||typeof thread!=='string')return false;
 const target=data.projects.find(x=>x.id===project);
 if(!target?.threads.some(x=>x.id===thread))return false;
 if(projectId===project&&threadId===thread)return true;
 openHistoryThread({project,thread});
 return projectId===project&&threadId===thread;
}
function applyLanguage(){document.documentElement.lang=language;document.documentElement.dir=localePacks.get(language)?.dir||NexusLocales.direction(language);$('language').setAttribute('aria-label',NexusLocales.label(language,'Language','زبان'));document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));document.querySelectorAll('[data-placeholder]').forEach(n=>n.placeholder=t(n.dataset.placeholder));refreshPrivacyWarning();render();if(branchBase!==undefined)$('branch-notice').textContent=t('branching');document.dispatchEvent(new Event('nexus-studio-language'))}
function download(text,name,type='text/plain'){const u=URL.createObjectURL(text instanceof Blob?text:new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function downloadWord(title,text,filename){
 if(!text.trim())return status('chatExportWordFailed');
 if(!confirm(t('plain')))return;
 try{
 download(NexusOfficeZip.writeDocx(title,text),filename);
 status('chatExportWordDone');
 }catch{status('chatExportWordFailed')}
}

async function operation(fn,success='apply'){
 if(busy)return;languageImport++;const rev=revision,abort=new AbortController();controller=abort;busy=true;controls();
 try{await fn(rev,abort);if(rev===revision)status(success)}catch(error){if(rev===revision)status(error?.message==='archive-damaged'?'archiveDamaged':'failed')}
 finally{if(controller===abort)controller=null;if(rev===revision)busy=false;controls()}
}
// First chat retains draft; no model, archive write or network.
function newThread(isolated=false){
 const thread=S.thread(t(isolated?'isolatedChat':'newChat'));
 if(data.history_days===0||isolated)thread.temporary=true;
 if(isolated)thread.isolated=true;
 return thread;
}
function startConversation(fresh=false,{isolated=false}={}){
 if(busy)return false;
 if(isolated&&hasChatMaterials()){status('temporaryAttachments');return false;}
 const current=chat();
 if(current&&!current.archived&&!isolated){
 if(!fresh)return true;
 const before=threadId;
 $('new-thread').click();
 return Boolean(chat()&&threadId!==before);
 }
 const draft=isolated?'':$('message').value;
 const study=!isolated&&$('study-mode').checked;
 const openWithDraft=id=>{
 resetConversation(id);
 $('message').value=draft;
 $('study-mode').checked=study;
 };
 // Preserve tools on first-chat setup.
 if(!p()&&forms()){status('needApply');return false}
 try{
 let ok=false;
 if(!p()){
  const project=S.project(NexusLocales.label(language,'My conversations','گفتگوهای من'));
  const thread=newThread(isolated);
  ok=mutate(v=>{project.threads.push(thread);v.projects.push(project)},{
  afterCommit:()=>{projectId=project.id;openWithDraft(thread.id)}
  });
 }else{
  const thread=newThread(isolated);
  ok=mutate(v=>projectIn(v).threads.push(thread),{
  afterCommit:()=>openWithDraft(thread.id)
  });
 }
 if(ok)$('message').dispatchEvent(new Event('input',{bubbles:true}));
 return Boolean(ok&&chat()&&!chat().archived);
 }catch{status('failed');return false}
}
function noForms(){if(forms()||hasChatDraft()){status('needApply');return false}return true}
function candidate(regenerate=false,materials=[]){const c=chat();if(!c||!p()||c.archived)throw Error('select-chat');if(regenerate){const path=S.path(c),last=path.at(-1);if(last?.role!=='assistant')throw Error('no-answer');if(path.at(-2)?.attached_files?.length)throw Error('reattach-required');return {...S.copy(c),head:last.parent}}return S.append(c,'user',$('message').value.trim(),'human',branchBase===undefined?c.head:branchBase,materials.map(x=>x.name))}
function installThread(next,transcriptTop){
 const installed=mutate(v=>{const q=projectIn(v);q.threads[q.threads.findIndex(x=>x.id===next.id)]=next},{afterCommit:clearChatDraft,transcriptTop});
 if(installed&&$('auto-speak').checked&&!document.hidden){
 const reply=$('messages').lastElementChild;
 const trigger=reply?.querySelector('[data-chat-speak]');
 if(trigger)window.NexusSpeechPlayback?.start(readableAnswer(reply.querySelector('.body')),trigger,{passive:true});
 }
 return installed;
}
$('auto-speak').onchange=()=>{if(!$('auto-speak').checked)window.NexusSpeechPlayback?.stop()};
function selectedModelEngine(){return document.getElementById('model-engine')?.value==='device'?'device':'gateway'}
function publicChatBlocked(regenerate){
 directChatGrant=null;
 answerNotice={reason:'publicChatUnavailable',regenerate,canOmitHistory:false};
 clearModelReview();controls();status('publicChatUnavailable');
}
// Preserve suspect text; exclude from follow-up.
function unexpectedScript(question,reply){
 const foreign=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Devanagari}\p{Script=Thai}\p{Script=Armenian}\p{Script=Georgian}]/u;
 if(!foreign.test(reply)||foreign.test(question)||
  /ترجمه|زبان|چینی|ژاپنی|کره‌ای|روسی|هندی|تایلندی|ارمنی|گرجی|الفبا|آوانویسی|translate|transliterate|script|multilingual/i.test(question))return false;
 const prose=reply.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]*\x60|«[^»\n]*»|“[^”\n]*”|"[^"\n]*"|https?:\/\/\S+/gu,'');
 return /\p{Script=Arabic}/u.test(prose)&&foreign.test(prose);
}
function preparePublicChat(regenerate,oneTap=false){
 if(!publicChatReady())return publicChatBlocked(regenerate);
 if(chatAttachments.length||$('attach-document').checked||
  ['use-memory','use-sources','use-related-chats','use-astrology','astro-historical'].some(id=>$(id).checked))
 return status('publicChatTextOnly');
 if(regenerate&&publicReplies.get(chat()?.head)!==publicChatInfo.configuration_id)
 return status('publicChatTextOnly');
 const thread=candidate(regenerate),turns=S.path(thread),latest=turns.at(-1);
 if(!S.hasChatText(latest.text))return status('gatewayInvalidRequest');
 const info=publicChatInfo;
 // Language guidance is not stored.
 const style=answerLanguage==='auto'?
 'Use the language and script of the latest user request.':
 'Answer language (BCP 47): '+answerLanguage+'.';
 const guidance=style+' Honor explicit language requests. Avoid unrelated scripts. Preserve names, quotes and code. Answer directly; follow explicit word counts and formats.\n\n';
 const persian=answerLanguage==='auto'&&/[پچژگکی]/u.test(latest.text)&&
 (latest.text.match(/[\u0621-\u064aپچژگکی]/gu)||[]).length>=4&&
 /(?:^|\s)(?:می[‌آ-ی]|لطفاً|سلام|چطور|چرا|برای|کن|رو|یه|بگو|بنویس|است|این|چه|من|را)(?:[‌آ-ی]*)(?:\s|[؟،.!]|$)/u.test(latest.text);
 const study=$('study-mode').checked,plan=NexusSupport.plan(latest.text);
 const hint=plan?NexusSupport.hint(plan):NexusLocales.taskHint(S,latest.text,study);
 const languageHint=(persian?'مگر اینکه کاربر زبان دیگری بخواهد، ساده و دقیق به فارسی بنویس. از واژه‌های رایج فارسی استفاده کن. پیش از پاسخ، املای واژه‌ها و یکدستی خط فارسی را بررسی کن. نام‌ها، نقل‌قول‌ها و کد را حفظ کن.\n\n':guidance);
 const current={role:'user',content:(hint?hint+'\n':'')+languageHint+latest.text};
 const messages=[current];
 const body={consent:true,configuration_id:info.configuration_id,max_output_tokens:512,messages};
 const encoder=new TextEncoder();
 const fits=()=>encoder.encode(JSON.stringify(body)).length<=info.max_input_bytes;
 // Preserve complete verbatim request before style hints.
 function fit(){
 if(fits())return true;
 const before=current.content;
 current.content=(plan?NexusSupport.hint(plan,true)+'\n':study?hint+'\n':'')+(answerLanguage==='auto'?'':style+'\n')+latest.text;
 if(fits())return true;
 current.content=before;return false;
 }
 if(!fit())return status('publicChatTooLong');
 let partial=false;
 for(let i=turns.length-3;i>=0&&messages.length+2<=info.max_messages;i-=2){
 const [user,assistant]=turns.slice(i,i+2);
 if(user.role!=='user'||user.attached_files?.length||assistant.role!=='assistant'||
   !S.hasChatText(user.text)||!S.hasChatText(assistant.text)||
   publicReplies.get(assistant.id)!==info.configuration_id)break;
 messages.unshift({role:'user',content:user.text},{role:'assistant',content:assistant.text});
 if(fits()||messages.length===3&&fit())continue;
 // Review clipped context; never clip away a credential warning.
 if(messages.length===3&&S.explicitContinuation(latest.text)&&!S.inspectSecrets(messages).possible_secrets){
  const q=Array.from(user.text),a=Array.from(assistant.text);
  for(const size of [1600,800,400]){
  messages[0].content=q.length>size?q.slice(0,size/2).join('')+' […] '+q.slice(-size/2).join(''):user.text;
  messages[1].content=a.length>size?'[…] '+a.slice(-size).join(''):assistant.text;
  if(fits()&&S.hasChatText(a.slice(-size).join(''))){partial=true;break}
  }
 }
 if(!partial)messages.splice(0,2);
 break;
 }
 if(S.explicitContinuation(latest.text)&&messages.length===1&&turns.length>1){
 clearModelReview();controls();
 $('status').textContent=pilotWords('Include the part to continue in your message.','بخشی را که می‌خواهی ادامه پیدا کند در پیام بگذار.');
 return;
 }
 // No private inference from clipped/unreviewed turns.
 let safetyReview=Boolean(plan?.safety);
 // Listening plan must not mask safety follow-up.
 if(!plan?.safety&&!partial&&messages.length>=3){
 const follow=NexusSupport.plan(latest.text,messages.at(-3).content);
 if(follow?.follow){
  if(follow.safety){
  safetyReview=true;
  showSafetyNote(latest.text,follow);
  }
  const before=current.content;
  current.content=NexusSupport.hint(follow)+'\n'+languageHint+latest.text;
  if(!fits()){
  current.content=NexusSupport.hint(follow,true)+'\n'+style+'\n'+latest.text;
  if(!fits()){
   if(follow.safety)return status('publicChatTooLong');
   current.content=before;
  }
  }
 }
 }
 stop({refresh:false});
 pending={destination:'public',checkPersian:persian||answerLanguage==='fa',regenerate,directKey:!regenerate&&!partial&&!safetyReview?directChatKey():null,thread,body,
 model:info.model,revision,projectId,threadId};
 showPrivacy(S.inspectSecrets(messages));
 // Skip hidden preview layout, retain dispatch checks.
 if(oneTap&&directEligible())return dispatchModel();
 $('request-context').textContent=JSON.stringify({provider:info.provider_host,model:info.model,...(partial?{partial_history:true}:{}),messages},null,2);
 $('send-model').textContent=NexusLocales.label(language,'Send online','ارسال آنلاین');
 $('request-review').hidden=false;controls();
}
function prepare(regenerate=false,withoutHistory=false,oneTap=false){
 if(busy)return;
 const draft=regenerate&&chat()?S.path(chat()).at(-2)?.text||'':$('message').value;
 let safetyReview=showSafetyNote(draft);
 answerNotice=null;refreshAnswerNotice();
 if(!chat()?.isolated&&(profileDirty||($('use-astrology').checked&&window.NexusAstrologyUI?.hasDraft())))return status('needApply');
 try{
 if(usePublicChat())return preparePublicChat(regenerate,oneTap);
 const destination=selectedModelEngine(),onDevice=destination==='device';
 if(onDevice){
 const info=window.NexusDevice?.info();
 if(!info?.ready)return status('noModel');
 modelInfo={...info,configured:true,gateway:'device',provider_host:'this device'};
 }
 if(!modelInfo?.configured||modelInfo.gateway!==(onDevice?'device':gateway()))return status('noModel');
 stop();
 const mode=$('model-mode').value,budget=Number($('model-budget').value);
 if(!Number.isInteger(budget)||budget<1||budget>(onDevice?64:8192)||
  (mode!=='standard'&&(onDevice||!modelInfo.modes?.includes(mode))))throw Error('unsupported-mode');
 const materials=selectedAttachments(),c=candidate(regenerate,materials);
 const ctx=S.context(p(),c,{attachments:materials,memory:$('use-memory').checked,sources:$('use-sources').checked,
 relatedChats:$('use-related-chats').checked,historyDays:data.history_days,astrology:$('use-astrology').checked,
 astroHistorical:$('astro-historical').checked,skyTone:$('sky-tone').checked,study:$('study-mode').checked,
 onDevice,withoutHistory,answerLanguage,guidanceFor:query=>NexusLocales.taskHint(S,query)});
 if(!safetyReview&&!withoutHistory&&ctx.messages.length>=3){
 const follow=NexusSupport.plan(draft,ctx.messages.at(-3).content);
 if(follow?.safety)safetyReview=showSafetyNote(draft,follow);
 }
 const canOmitHistory=onDevice&&!withoutHistory&&S.path(c).length-ctx.omitted_messages>1;
 if($('study-mode').checked&&!ctx.study)throw Error('study-context-capacity');
 if(onDevice&&JSON.stringify(ctx.messages).length>6000){
 answerNotice={reason:'deviceContextLimit',regenerate,canOmitHistory};
 status('deviceContextLimit');controls();return;
 }
 const privacyAudit=!onDevice?S.inspectSecrets(ctx.messages):{categories:[],possible_secrets:false};const stream=!onDevice&&modelInfo.streaming===true;
 pending={destination,stream,regenerate,canOmitHistory,directKey:!regenerate&&!onDevice&&!safetyReview?directChatKey():null,thread:c,body:{consent:true,configuration_id:modelInfo.configuration_id,messages:ctx.messages,...(!onDevice&&selectedModelSlot!=='primary'?{model_slot:selectedModelSlot}:{}),...(mode!=='standard'||budget!==2048?{mode,max_output_tokens:budget}:{})},revision,projectId,threadId};$('request-context').textContent=JSON.stringify({destination,gateway:onDevice?'on-device; no prompt transmission':gateway(),...(onDevice?{fixed_policy:modelInfo.policy,max_input_tokens:modelInfo.max_input_tokens}:{}),model:modelInfo.model,...(!onDevice?{model_slot:selectedModelSlot}:{}),provider_host:modelInfo.provider_host,...(stream?{response_delivery:'streaming'}:{}),mode,max_output_tokens:budget,response_style:ctx.study?'study':'standard',answer_language:onDevice?'en':answerLanguage,omitted_earlier_messages:ctx.omitted_messages,optional_context_truncated:ctx.optional_context_truncated,presentation:ctx.presentation,messages:ctx.messages,source_passages_supplied:ctx.citations,memory_review:ctx.memory_review,related_chat_passages:ctx.recalled_chats,source_search_truncated:ctx.retrieval_truncated,temporary_attachment_passages:ctx.attachments_supplied,temporary_attachments_partial:ctx.attachments_truncated},null,2);$('send-model').textContent=onDevice?(language==='fa'?'تولید روی دستگاه':'Generate on device'):t('send');showPrivacy(privacyAudit);$('request-review').hidden=false;controls()}catch(error){status(error?.message==='reattach-required'?'chatRegenRequiresFiles':'failed')}}
function gateway(){const value=$('gateway').value.trim();const u=new URL(value||location.origin);if((u.protocol!=='https:'&&!(u.protocol==='http:'&&['127.0.0.1','[::1]'].includes(u.hostname)))||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error('gateway-url');return u.origin}
function answerFailureLabel(error,request,timedOut=false){
 if(request.destination==='device')return error?.message==='context-too-large'?'deviceContextLimit':'failed';
 if(timedOut)return 'gatewayTimeout';
 const code=typeof error?.message==='string'&&/^gateway-status-[1-5][0-9]{2}$/.test(error.message)?
 Number(error.message.slice('gateway-status-'.length)):null;
 if(code!==null){
 if(code===401||code===403)return 'gatewayUnauthorized';
 if(code===409)return 'gatewayConfigurationChanged';
 if(code===415||code===422)return 'gatewayInvalidRequest';
 if(code===429)return 'gatewayBusy';
 if(code===503)return 'gatewayUnavailable';
 if([408,500,502,504].includes(code))return 'gatewayUpstreamFailure';
 return 'gatewayRejected';
 }
 if(error?.message==='model-route-mismatch')return 'routeMismatch';
 if(error?.name==='AbortError')return 'gatewayTimeout';
 if(error instanceof SyntaxError)return 'gatewayMalformedReply';
 if(error instanceof TypeError)return 'gatewayNetwork';
 if(['model-stream','incomplete-stream','model-stream-frame','stream-after-end',
  'stream-capacity','model-response','response-capacity','empty-response'].includes(error?.message))
 return 'gatewayMalformedReply';
 return request.stream?'streamFailed':'failed';
}
async function boundedJson(response,max=128000){if(!response.ok)throw Error('gateway-status-'+response.status);if(!response.body)throw Error('empty-response');const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('response-capacity');chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}finally{await reader.cancel().catch(()=>{})}}
async function streamedAnswer(response,onDelta){
 const media=response.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase();
 if(!response.ok)throw Error('gateway-status-'+response.status);
 if(!response.body||media!=='application/x-ndjson')throw Error('model-stream');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,partial='',text='',receipt=null;
 try{
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  bytes+=value.length;
  if(bytes>256000)throw Error('stream-capacity');
  const lines=(partial+decoder.decode(value,{stream:true})).split('\n');
  partial=lines.pop();
  for(const line of lines){
  if(receipt)throw Error('stream-after-end');
  const frame=JSON.parse(line);
  if(frame.type==='error'){
   const code=({busy:429,provider_unavailable:503,provider_rejected:502,timeout:504})[frame.reason];
   if(Number.isInteger(code))throw Error('gateway-status-'+code);
  }
  if(frame.type==='delta'&&typeof frame.text==='string'&&frame.text.length){
   if(text.length+frame.text.length>24000)throw Error('stream-capacity');
   text+=frame.text;onDelta(frame.text);
  }else if(frame.type==='done'&&typeof frame.truncated==='boolean'){
   receipt=frame;
  }else throw Error('model-stream-frame');
  }
 }
 if(partial+decoder.decode()||!receipt||!text.trim())throw Error('incomplete-stream');
 return {...receipt,text};
 }finally{await reader.cancel().catch(()=>{})}
}
$('undo-removal').onclick=()=>{if(busy||!undoSlot.available||!mayReplace())return;try{const restored=undoSlot.take(data);data=restored.data;dirty=true;selectProject(restored.selection.projectId);threadId=p()?.threads.some(x=>x.id===restored.selection.threadId)?restored.selection.threadId:threadId;documentId=p()?.documents.some(x=>x.id===restored.selection.documentId)?restored.selection.documentId:documentId;fillDoc();render();status('undoDone')}catch{status('failed')}};
$('new-project').onclick=()=>{
 const name=$('project-title').value.trim();
 if(!name||!mayReplace())return;
 try{
 const q=S.project(name);
 mutate(v=>v.projects.push(q),{afterCommit:()=>{resetProject(q.id);$('project-title').value=''}});
 }catch{status('failed')}
};
$('projects').onchange=()=>{
 const id=$('projects').value;
 if(id===projectId)return;
 if(!mayReplace()){$('projects').value=projectId||'';return}
 selectProject(id);render();
};
$('delete-project').onclick=()=>{
 if(!p()||!confirm(t('discard')))return;
 mutate(v=>v.projects=v.projects.filter(x=>x.id!==projectId),
 {undoable:true,afterCommit:()=>resetProject(data.projects[0]?.id||null)});
};
$('new-temporary-chat').onclick=()=>{
 if(mayReplaceChat()&&startConversation(true,{isolated:true}))$('message').focus();
};
$('new-thread').onclick=()=>{
 if(!p()||!maySwitchChat())return;
 const c=newThread();
 mutate(v=>projectIn(v).threads.push(c),{afterCommit:()=>switchChat(c.id)});
};
$('rename-thread').onclick=()=>{if(!chat())return;const name=prompt(t('rename'),chat().title);if(name?.trim())mutate(v=>projectIn(v).threads.find(x=>x.id===threadId).title=name.trim())};
$('archive-thread').onclick=()=>{if(!chat())return;directChatGrant=null;finishAnswerProgress();mutate(v=>{const c=projectIn(v).threads.find(x=>x.id===threadId);c.archived=!c.archived})};
$('delete-thread').onclick=()=>{
 if(!chat()||!confirm(t('discard')))return;
 mutate(v=>{const q=projectIn(v);q.threads=q.threads.filter(x=>x.id!==threadId)},
 {undoable:true,afterCommit:()=>resetConversation(null)});
};
$('search').oninput=render;$('archived').onchange=render;
$('branch').onchange=()=>{
 const current=chat();
 if(!current)return;
 const head=$('branch').value;
 if(head===current.head)return;
 if(!mayReplaceChat()){$('branch').value=current.head||'';return}
 if(!mutate(v=>projectIn(v).threads.find(x=>x.id===threadId).head=head,{afterCommit:()=>{directChatGrant=null;finishAnswerProgress();window.NexusStudioVision?.clear?.();clearChatDraft()}}))render();
};
function localGuideLanguage(){
 return answerLanguage==='auto'?language:answerLanguage;
}
// Reviewed, finite reference tables. Match complete questions only in Local Guide.
function localReference(input,fa){
 if(input.length>180)return;
 const key=s=>s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u064B-\u065F]/gu,'')
  .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/[\s‌]+/g,' ').trim();
 const q=key(input).replace(/[?؟.]+$/,'').trim();
 const say=(en,persian)=>fa?persian:en;
 const label=s=>say('Offline reference · ','دانش آفلاین · ')+s;
 if(/^(offline knowledge|دانش آفلاین)$/.test(q))return label(say(
  'Try “What is the capital of Canada?”, “Atomic number of oxygen?” or “Which planet is closest to the Sun?”',
  'بپرس «پایتخت کانادا کجاست؟»، «عدد اتمی اکسیژن چند است؟» یا «نزدیک‌ترین سیاره به خورشید کدام است؟»'));
 const places=[
 ['Iran','ایران','Tehran','تهران'],['Canada','کانادا','Ottawa','اتاوا'],
 ['France','فرانسه','Paris','پاریس'],['Japan','ژاپن','Tokyo','توکیو'],
 ['Australia','استرالیا','Canberra','کانبرا'],['Italy','ایتالیا','Rome','رم'],
 ['Germany','آلمان','Berlin','برلین'],['Spain','اسپانیا','Madrid','مادرید'],
 ['Portugal','پرتغال','Lisbon','لیسبون'],['Brazil','برزیل','Brasília','برازیلیا'],
 ['Argentina','آرژانتین','Buenos Aires','بوئنوس آیرس'],['Mexico','مکزیک','Mexico City','مکزیکوسیتی'],
 ['the United States','آمریکا','Washington, D.C.','واشینگتن دی‌سی'],
 ['the United Kingdom','بریتانیا','London','لندن'],['Ireland','ایرلند','Dublin','دوبلین'],
 ['India','هند','New Delhi','دهلی نو'],['China','چین','Beijing','پکن'],
 ['South Korea','کره جنوبی','Seoul','سئول'],['Russia','روسیه','Moscow','مسکو'],
 ['Türkiye','ترکیه','Ankara','آنکارا'],['Iraq','عراق','Baghdad','بغداد'],
 ['Pakistan','پاکستان','Islamabad','اسلام‌آباد'],['Armenia','ارمنستان','Yerevan','ایروان'],
 ['Azerbaijan','جمهوری آذربایجان','Baku','باکو'],['Georgia','گرجستان','Tbilisi','تفلیس'],
 ['Uzbekistan','ازبکستان','Tashkent','تاشکند'],['Tajikistan','تاجیکستان','Dushanbe','دوشنبه'],
 ['the United Arab Emirates','امارات متحده عربی','Abu Dhabi','ابوظبی'],
 ['Qatar','قطر','Doha','دوحه'],['Oman','عمان','Muscat','مسقط'],
 ['Saudi Arabia','عربستان سعودی','Riyadh','ریاض'],['Egypt','مصر','Cairo','قاهره'],
 ['Greece','یونان','Athens','آتن'],['Austria','اتریش','Vienna','وین'],
 ['Sweden','سوئد','Stockholm','استکهلم'],['Norway','نروژ','Oslo','اسلو'],
 ['Finland','فنلاند','Helsinki','هلسینکی'],['Denmark','دانمارک','Copenhagen','کپنهاگ'],
 ['Belgium','بلژیک','Brussels','بروکسل'],['Poland','لهستان','Warsaw','ورشو'],
 ['New Zealand','نیوزیلند','Wellington','ولینگتون'],['Thailand','تایلند','Bangkok','بانکوک']
 ];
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
 // Atomic number, symbol, English and Persian name.
 const elements=[
 [1,'H','Hydrogen','هیدروژن'],[2,'He','Helium','هلیوم'],[3,'Li','Lithium','لیتیم'],
 [4,'Be','Beryllium','بریلیم'],[5,'B','Boron','بور'],[6,'C','Carbon','کربن'],
 [7,'N','Nitrogen','نیتروژن'],[8,'O','Oxygen','اکسیژن'],[9,'F','Fluorine','فلوئور'],
 [10,'Ne','Neon','نئون'],[11,'Na','Sodium','سدیم'],[12,'Mg','Magnesium','منیزیم'],
 [13,'Al','Aluminium','آلومینیوم'],[14,'Si','Silicon','سیلیسیم'],[15,'P','Phosphorus','فسفر'],
 [16,'S','Sulfur','گوگرد'],[17,'Cl','Chlorine','کلر'],[18,'Ar','Argon','آرگون'],
 [19,'K','Potassium','پتاسیم'],[20,'Ca','Calcium','کلسیم'],[21,'Sc','Scandium','اسکاندیم'],
 [22,'Ti','Titanium','تیتانیوم'],[23,'V','Vanadium','وانادیم'],[24,'Cr','Chromium','کروم'],
 [25,'Mn','Manganese','منگنز'],[26,'Fe','Iron','آهن'],[27,'Co','Cobalt','کبالت'],
 [28,'Ni','Nickel','نیکل'],[29,'Cu','Copper','مس'],[30,'Zn','Zinc','روی'],
 [35,'Br','Bromine','برم'],[36,'Kr','Krypton','کریپتون'],[47,'Ag','Silver','نقره'],
 [50,'Sn','Tin','قلع'],[53,'I','Iodine','ید'],[54,'Xe','Xenon','زنون'],
 [78,'Pt','Platinum','پلاتین'],[79,'Au','Gold','طلا'],[80,'Hg','Mercury','جیوه'],
 [82,'Pb','Lead','سرب'],[92,'U','Uranium','اورانیوم']
 ];
 const el=/^(?:(?:what is |what's )?(?:the )?(?:atomic number|(?:chemical )?symbol) of (.+)|(?:element |which element has atomic number )(\d+)|(?:عدد اتمی|نماد شیمیایی|نماد) (.+?)(?: چند است| چندست| چنده| چیست| کدام است| چیه)?|عنصر (?:شماره |با عدد اتمی )?(\d+)(?: چیست| کدام است)?)$/.exec(q);
 if(el){
  const term=el.slice(1).find(Boolean);
  for(const [n,s,en,pe] of elements){
   const symbol=key(s)===term&&new RegExp('(?:^|\\s)'+s+'(?=\\s|[?؟.]|$)').test(input);
   if(symbol||[String(n),key(en),key(pe)].includes(term)||(n===13&&term==='aluminum')||(n===3&&term==='لیتیوم'))
    return label(say(en+' ('+s+') has atomic number '+n+'.','عدد اتمی '+pe+' ('+s+') برابر '+n+' است.'));
  }
  return label(say('No matching element in this list.','در فهرست عناصر پیدا نشد.'));
 }
 const planets=[['Mercury','عطارد'],['Venus','زهره'],['Earth','زمین'],['Mars','مریخ'],
  ['Jupiter','مشتری'],['Saturn','زحل'],['Uranus','اورانوس'],['Neptune','نپتون']];
 if(/^(?:how many planets are (?:there )?in (?:the|our) solar system|منظومه شمسی چند سیاره دارد|ترتیب سیارات منظومه شمسی|planets in order from the sun)$/.test(q))
  return label(say('8 planets in order from the Sun: ','۸ سیاره به ترتیب از خورشید: ')+planets.map(p=>p[fa?1:0]).join(fa?'، ':', '));
 const order=/^(?:(?:what|which) (?:is the )?(first|second|third|fourth|fifth|sixth|seventh|eighth) planet from the sun|(اولین|دومین|سومین|چهارمین|پنجمین|ششمین|هفتمین|هشتمین) سیاره از خورشید(?: چیست| کدام است)?)$/.exec(q);
 if(order){
  const i=order[1]?'first second third fourth fifth sixth seventh eighth'.split(' ').indexOf(order[1]):'اولین دومین سومین چهارمین پنجمین ششمین هفتمین هشتمین'.split(' ').indexOf(order[2]);
  return label(planets[i][fa?1:0]);
 }
 if(/^(?:(?:which|what) planet is closest to the sun|نزدیک ترین سیاره به خورشید (?:کدام است|چیست))$/.test(q))return label(say('Mercury','عطارد'));
 if(/^(?:(?:what|which) is the largest planet in (?:the|our) solar system|بزرگ ترین سیاره منظومه شمسی (?:کدام است|چیست))$/.test(q))return label(say('Jupiter','مشتری'));
}
// Explicit notes stay on the selected path. Quote matching lines verbatim.
function noteAnswer(path,fa){
const q=path.at(-1).text.trim(),label=/^(?:text|متن)\s*(\+?)[:：]\s*/i;
const ask=/^(?:ask|پرسش|سوال|سؤال)\s*[:：]\s*/i;
const source=label.test(q);
const prove=/^(?:prove|اثبات)\s*[:：]\s*/i.exec(q)?.[0];
const question=/^(?:آیا |is it true that )/i.exec(q)?.[0];
if(!source&&!prove&&!question&&!ask.test(q))return;
const say=(en,faText)=>fa?faText:en;
let body='',base=false;
for(let i=path.length-1;i>=0;i--){
const n=path[i],s=n.role==='user'&&n.text.trim(),m=s&&label.exec(s);
if(!m)continue;
body=s.slice(m[0].length)+'\n'+body;
if(body.length>24001)return say('Start a shorter Text:','متن کوتاه‌تر بده.');
if(!m[1]){base=!!s.slice(m[0].length).trim();break}
}
if(!base||!body.trim())return question?undefined:say('Start with Text: …','ابتدا بنویس «متن: …»');
if(source)return say('Ask: … or Prove: … • Text+: A ~ B (same meaning), !A (negation).','پرسش: … یا اثبات: … • متن+: الف ~ ب (هم‌معنی)، !الف (نفی).');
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
const words=s=>new Set(s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+/gu));
 const keys=words(q.replace(ask,''));
 for(const w of words('the a an is was are did do does what when who where how why of in to for on and at which از به را در و چه کی کجا چرا چگونه است بود شد می برای با که زمانی تاریخی'))keys.delete(w);
 let best=0,result='';
 if(keys.size&&keys.size<=32){
 let i=0;
 for(const line of body.split(/\n+|(?<=[.!?؟])\s+/u)){
 i++;
 const set=words(line);
 let score=0;
 for(const key of keys)if(set.has(key))score++;
 if(score>best){best=score;result='['+i+'] '+line.trim()}
 }
 }
 return best&&best*2>keys.size?say('Closest passage ','نزدیک‌ترین بخش ')+result.slice(0,900)+(result.length>900?'…':''):
 say('No clear match. Try keywords from the text.','بخش مرتبطی پیدا نشد. واژه‌های متن را امتحان کن.');
}
function localGuide(input,thread){
 const code=localGuideLanguage(),study=$('study-mode').checked;
 const plan=NexusSupport.plan(input,S.path(thread).at(-3)?.text);
 // No astrology opener in support responses.
 if(plan&&(plan.safety||answerLanguage==='auto'||code==='en'||code==='fa'))
 return NexusSupport.reply(plan,supportFarsi(input));
 if(!plan&&!study&&['fa','en'].includes(code)&&!$('use-astrology').checked){
 const fa=answerLanguage==='auto'?/[آ-ی]/.test(input):code==='fa';
 const answer=window.NexusStudioCompose?.solveLocal(input,answerLanguage)||localReference(input,fa)||
 noteAnswer(S.path(thread),fa);
 if(answer)return answer;
 }
 const reply=NexusLocales.guide(code,input,study,S.asksForChoice(input))??
 S.guide(input,code==='fa',{skyTone:!thread.isolated&&$('sky-tone').checked,study});
 return reply+(!plan&&!thread.isolated&&$('use-astrology').checked?'\n\n'+NexusAstrology.reflection(p().astrology,code==='fa',{historical:$('astro-historical').checked}):'');
}
$('guide').onclick=()=>{
 if(chatAttachments.length||$('attach-document').checked){
 showSafetyNote($('message').value);return status('chatAttachmentRequiresModel');
 }
 if($('use-astrology').checked&&window.NexusAstrologyUI?.hasDraft()){
 showSafetyNote($('message').value);return status('needApply');
 }
 try{
 const c=candidate();
 const installed=installThread(S.append(c,'assistant',localGuide(S.path(c).at(-1).text,c),'guide'));
 if(!installed)showSafetyNote($('message').value);
 }catch{showSafetyNote($('message').value);status('failed')}
};
$('prepare').onclick=()=>prepare();$('regenerate').onclick=()=>{if(!$('regenerate').disabled)prepare(true)};$('stop').onclick=()=>{stop({refresh:false});render()};
const officeReader=file=>/\.docx$/i.test(file.name)?NexusOfficeZip.readDocx:
 /\.pptx$/i.test(file.name)?NexusOfficeZip.readPptx:
 /\.xlsx$/i.test(file.name)?NexusOfficeZip.readXlsxAttachment:null;
async function readChatAttachments(files){
 if(!files.length||attachmentLoading||busy||chat()?.archived)return;
 if(!canStageAttachments(files.length)||
  files.some(file=>!file.name||file.name.length>160||file.size<1||file.size>
   (/\.xlsx$/i.test(file.name)?NexusTable.MAX_BYTES:officeReader(file)?NexusOfficeZip.OFFICE_MAX_BYTES:131072))){
 status('chatAttachmentInvalid');return;
 }
 const epoch=++attachmentEpoch,pid=projectId,tid=threadId;
 const current=()=>epoch===attachmentEpoch&&pid===projectId&&tid===threadId;
 attachmentLoading=true;
 stop();status('chatFilesReading');
 try{
 const incoming=[];
 for(const file of files){
  const read=officeReader(file);
  const entry=read?{id:S.uid(),name:file.name,text:await read(file)}:(await S.readSources([file]))[0];
  if(!current()||busy)return;
  incoming.push(entry);
 }
 attachmentLoading=false;
 if(!stageChatAttachments(incoming))controls();
 }catch{if(current())status('chatAttachmentInvalid')}
 finally{if(current()&&attachmentLoading){attachmentLoading=false;controls()}}
}
$('chat-file').onchange=event=>{
 const files=Array.from(event.target.files);event.target.value='';
 return readChatAttachments(files);
};
for(const type of ['dragover','drop'])$('message').addEventListener(type,event=>{
 const transfer=event.dataTransfer;
 if(!transfer||!Array.from(transfer.types).includes('Files'))return;
 event.preventDefault();
 if(type==='dragover'){
 transfer.dropEffect=$('chat-file').disabled?'none':'copy';return;
 }
 void readChatAttachments(Array.from(transfer.files));
});
$('message').addEventListener('paste',event=>{
 if(event.defaultPrevented||busy||chat()?.archived)return;
 const text=event.clipboardData?.getData('text/plain')?.replace(/\r\n?/g,'\n');
 const field=event.currentTarget;
 const available=field.maxLength-field.value.length+field.selectionEnd-field.selectionStart;
 if(!text?.trim()||text.length<=available)return;
 event.preventDefault();
 if(text.length<=131072&&new TextEncoder().encode(text).length<=131072&&stageChatContext(t('chatPasteName'),text)){
 status('chatPasteAdded');
 }else status('chatPasteLimit');
});
$('attach-document').onchange=()=>{stop();renderChatAttachments()};
$('clear-chat-files').onclick=()=>{if(busy)return;clearChatAttachments();stop()};
$('message').addEventListener('input',()=>{answerNotice=null;refreshAnswerNotice()});
for(const id of ['message','gateway','gateway-token','use-memory','use-sources','use-related-chats','use-astrology','astro-historical','sky-tone','study-mode'])$(id).addEventListener('input',stop);
$('send-model').onclick=dispatchModel;
async function dispatchModel(){
 if(!pending||busy||attachmentLoading||(!privacyPanel.hidden&&!privacyAck.checked))return;
 // Offline hint, not provider health; device/loopback OK; no replay.
 if(navigator.onLine===false&&pending.destination!=='device'&&
  (pending.destination==='public'||!['127.0.0.1','[::1]','localhost'].includes(new URL(gateway()).hostname))){
 const request=pending;
 directChatGrant=null;
 answerNotice={reason:'gatewayOffline',regenerate:request.regenerate,canOmitHistory:false};
 clearModelReview();controls();status('gatewayOffline');return;
 }
 // Reviewed attempt may consume local budget on failure;
 // invalidate snapshot before any provider request.
 if(pending.destination==='gateway')modelReadiness=null;
 languageImport++;
 const request=pending,rev=revision,abort=new AbortController();
 const publicReply=request.destination==='public';
 const admission=publicReply?publicChatInfo:null;
 if(publicReply){
 if(!usePublicChat()||request.body.configuration_id!==publicChatInfo.configuration_id||
   !publicChatReady())return publicChatBlocked(request.regenerate);
 if(directEligible())directChatGrant=request.directKey;
 else if(!privacyPanel.hidden)directChatGrant=null;
 }
 const current=()=>rev===revision&&request.projectId===projectId&&request.threadId===threadId&&!abort.signal.aborted;
 controller=abort;
 let timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;abort.abort()},request.destination==='device'?120000:50000);
 busy=true;showAnswerProgress(request);controls();
 try{
 let out;
 if(request.destination==='device'){
  out=await window.NexusDevice.generate(request.body,abort.signal);
 }else if(publicReply){
  publicChatInfo.remaining_process_attempts--;
  const response=await fetch(PUBLIC_CHAT_GATEWAY+'/studio-api/public/respond',{
  method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
  headers:{'content-type':'application/json'},body:JSON.stringify(request.body),signal:abort.signal});
  out=await boundedJson(response);
 }else{
  const endpoint=request.stream?'/studio-api/respond-stream':'/studio-api/respond';
  const response=await fetch(gateway()+endpoint,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
  headers:{'content-type':'application/json','authorization':'Bearer '+$('gateway-token').value},
  body:JSON.stringify(request.body),signal:abort.signal});
  out=request.stream?await streamedAnswer(response,delta=>{
  if(!current())return;
  const follow=nearTranscriptEnd();
  const body=$('model-stream-text');
  if(!activeAnswer?.receivedDelta){body.textContent='';if(activeAnswer)activeAnswer.receivedDelta=true}
  body.append(delta);
  if(follow)scrollTranscriptToEnd();
  }):await boundedJson(response);
 }
 if(timedOut)throw Error('gateway-timeout');
 if(!current())return;
 if(out.origin!=='model'||out.authority!=='none'||!S.hasChatText(out.text)||out.model!==(publicReply?request.model:modelInfo?.model))throw Error('model-response');
 if(Object.hasOwn(out,'truncated')&&typeof out.truncated!=='boolean')throw Error('model-response');
 const gatewayReply=request.destination==='gateway';
 const expectedSlot=request.body.model_slot||'primary';
 const reported=Object.hasOwn(out,'model_slot')||Object.hasOwn(out,'configuration_id');
 // Legacy receipt optional; supplied values must
 // match. v1 requires both exact values.
 if((publicReply||(gatewayReply&&(modelInfo?.replyReceiptVersion===1||reported)))&&
   (out.model_slot!==expectedSlot||
   out.configuration_id!==request.body.configuration_id))
  throw Error('model-route-mismatch');
 if((publicReply||gatewayReply)&&
   (Object.hasOwn(out,'independent_verification')||Object.hasOwn(out,'semantic_review_performed'))&&
   (out.independent_verification!==false||out.semantic_review_performed!==false))
  throw Error('model-response');
 const receipt=(publicReply||gatewayReply)&&reported?
  {model_slot:expectedSlot,model:out.model,configuration_id:request.body.configuration_id}:undefined;
 busy=false;
 const label=request.destination==='device'?'[On-device draft · SmolLM2-135M · English / limited]\n\n':'';
 // Validate before committing.
 const next=S.append(request.thread,'assistant',label+out.text,'model',undefined,[],receipt,out.truncated===true);
 if(publicReply&&request.checkPersian&&!request.regenerate&&
   unexpectedScript(S.path(request.thread).at(-1).text,out.text)){
  finishAnswerProgress('mixedScriptReply');
  answerNotice.original=out.text;
  refreshAnswerNotice();
  return;
 }
 const transcriptTop=nearTranscriptEnd()?undefined:transcript.scrollTop;
 finishAnswerProgress();
 if(publicReply&&out.truncated!==true){
  const word=publicWordCountMismatch(out.word_count_check),research=publicResearchCountMismatch(out.research_count_check);
  if(word||research)publicReplyChecks.set(next.head,{word,research});
 }
 const installed=installThread(next,transcriptTop);
 if(!installed)publicReplyChecks.delete(next.head);
 if(installed&&publicReply){
  if($('status').textContent===t('apply'))$('status').textContent='';
  publicReplies.set(next.head,request.body.configuration_id);
 }
 if(!installed)finishAnswerProgress('failed');
 if(installed&&out.truncated===true)$('status').textContent=incompleteReplyLabel();
 }catch(error){if(rev===revision){
 let reason=answerFailureLabel(error,request,timedOut);
 if(publicReply&&['gatewayBusy','gatewayUnauthorized','gatewayConfigurationChanged','gatewayUnavailable','routeMismatch'].includes(reason)){
  reason='publicChatUnavailable';
  void checkPublicChat();
 }
 directChatGrant=null;finishAnswerProgress(reason,reason==='deviceContextLimit'&&request.canOmitHistory);
 if(publicReply)$('status').textContent='';
 else status(reason);
 }}
 finally{
 clearTimeout(timer);
 if(rev===revision){busy=false;if(activeAnswer)finishAnswerProgress('failed');clearModelReview();controller=null;controls()}
 // Provisional decrement; even failure/stop
 // needs refill status; never replay.
 if(admission&&admission===publicChatInfo&&admission.remaining_process_attempts===0&&
   usePublicChat()&&!busy&&!pending&&navigator.onLine!==false)void checkPublicChat();
 }
};
function validatedModelChoices(out){
 if(out.configured!==true)return [];
 const raw=out.models===undefined?[{slot:'primary',model:out.model,provider_host:out.provider_host,
 configuration_id:out.configuration_id,streaming:out.streaming,modes:out.modes}]:out.models;
 if(!Array.isArray(raw)||raw.length<1||raw.length>3||raw[0]?.slot!=='primary')throw Error('invalid-model-catalog');
 const slots=new Set(),allowed=['primary','secondary','tertiary'];
 const items=raw.map((item,index)=>{
 if(!item||typeof item!=='object'||!allowed.includes(item.slot)||slots.has(item.slot)||
   item.slot!==allowed[index]&&!(raw.length===2&&index===1&&item.slot==='tertiary')||
   typeof item.model!=='string'||!item.model||item.model.length>150||
   typeof item.provider_host!=='string'||!item.provider_host||item.provider_host.length>255||
   typeof item.configuration_id!=='string'||!/^[a-f0-9]{64}$/.test(item.configuration_id)||
   item.streaming!==undefined&&item.streaming!==true||
   item.modes!==undefined&&(!Array.isArray(item.modes)||
    item.modes.some(mode=>!['standard','thinking','non-thinking'].includes(mode))))
  throw Error('invalid-model-catalog');
 slots.add(item.slot);
 return {slot:item.slot,model:item.model,provider_host:item.provider_host,
  configuration_id:item.configuration_id,...(item.streaming?{streaming:true}:{}),
  ...(item.modes?{modes:item.modes}:{}),...(item.max_output_tokens?{max_output_tokens:item.max_output_tokens}:{})};
 });
 if(items[0].model!==out.model||items[0].provider_host!==out.provider_host||
  items[0].configuration_id!==out.configuration_id)throw Error('primary-mismatch');
 return items;
}
$('check-model').onclick=()=>operation(async(rev,abort)=>{
 if(selectedModelEngine()==='device'){
 const info=window.NexusDevice?.info();
 modelChoices=[];selectedModelSlot='primary';
 modelInfo=info?{...info,configured:true,gateway:'device',provider_host:'this device'}:null;
 $('model-status').textContent=info?info.model+' · on-device · max 64 output tokens':t('noModel');return;
 }
 const origin=gateway();
 // Extra wake-up time only for known gateway
 // public discovery.
 const discoveryMs=origin==='https://nexus-studio-connections.onrender.com'?75000:10000;
 let timer=setTimeout(()=>abort.abort(),discoveryMs);
 try{
 const out=await boundedJson(await fetch(origin+'/studio-api/status',{
  credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal}),8000);
 clearTimeout(timer);
 if(rev===revision){
  if(out.configured!==true&&out.configured!==false)throw Error('configuration');
  if(out.reply_receipt_version!==undefined&&out.reply_receipt_version!==1)
  throw Error('reply-receipt-version');
  const choices=validatedModelChoices(out);
  const slot=choices.some(option=>option.slot===selectedModelSlot)?selectedModelSlot:'primary';
  const chosen=choices.find(option=>option.slot===slot);
  // Read-only operator readiness;
  // no provider probe or consent replacement.
  // Legacy failure leaves public config.
  let readiness=null;
  const operatorToken=$('gateway-token').value.trim();
  if(chosen&&operatorToken.length>=32){
  timer=setTimeout(()=>abort.abort(),10000);
  try{
   const diagnosticResponse=await fetch(origin+'/studio-api/operator-readiness?model_slot='+slot,{
   mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{'authorization':'Bearer '+operatorToken},signal:abort.signal
   });
   if(diagnosticResponse.ok){
   const report=await boundedJson(diagnosticResponse,5000);
   const remaining=report.local_request_budget?.remaining;
   if(report.model_slot===slot&&report.model===chosen.model&&
     report.provider_host===chosen.provider_host&&
     report.provider_contact_attempted===false&&
     report.provider_live_verification==='NOT_RECORDED'&&
     ['READY_TO_TEST','LOCAL_BUDGET_EXHAUSTED','LOCAL_BUDGET_UNAVAILABLE'].includes(report.readiness)&&
     Number.isInteger(remaining)&&remaining>=0&&remaining<=4096){
    readiness={slot,gateway:origin,configuration_id:chosen.configuration_id,
    state:report.readiness,remaining};
   }
   }
  }catch{ /* Optional local diagnostics never block public model discovery. */ }
  }
  if(rev===revision){
  modelChoices=choices;selectedModelSlot=slot;
  modelInfo={...(chosen||out),configured:out.configured,gateway:origin,
   replyReceiptVersion:out.reply_receipt_version===1?1:0};
  modelReadiness=readiness;
  $('model-status').textContent=out.configured?t('configured')+': '+modelInfo.model+' · '+modelInfo.provider_host:t('noModel');
  controls();
  }
 }
 }finally{clearTimeout(timer)}
});
$('apply-profile').onclick=()=>{if(!p())return;const instructions=$('instructions').value,memories=$('memories').value.split('\n').map(x=>x.trim()).filter(Boolean);mutate(v=>Object.assign(projectIn(v),{instructions,memories}),{afterCommit:()=>{profileDirty=false}})};
for(const id of ['instructions','memories'])$(id).addEventListener('input',()=>{profileDirty=true;stop()});$('editor').addEventListener('input',()=>{editorDirty=true;stop()});
$('source-file').onchange=event=>{
 const files=Array.from(event.target.files);event.target.value='';if(!files.length||!p()||busy)return;
 if(p().sources.length+files.length>S.MAX_SOURCES)return status('failed');const pid=projectId;
 return operation(async(rev,abort)=>{
 const sources=await S.readSources(files,{signal:abort.signal});if(rev!==revision||pid!==projectId)return;
 busy=false;if(!mutate(v=>projectIn(v).sources.push(...sources)))throw Error('source-import');
 });
};
$('search-sources').onclick=()=>{if(!p())return;const hits=S.retrieve(p(),$('source-query').value);$('source-results').textContent=(hits.length?hits.map(h=>h.name+':'+h.line+':'+h.offset+'\n'+h.text).join('\n\n'):t('sourceNoMatch'))+(hits.truncated?'\n'+t('sourceLimited'):'')};
$('new-document').onclick=()=>{
 const title=$('document-title').value.trim();
 if(!p()||!title||(doc()&&editorDirty&&!confirm(t('discard'))))return;
 const untitledDraft=doc()?null:$('editor').value;
 const d={id:S.uid(),title,versions:[]};
 mutate(v=>projectIn(v).documents.push(d),{afterCommit:()=>{
 selectDocument(d.id);
 if(untitledDraft){$('editor').value=untitledDraft;editorDirty=true}
 $('document-title').value='';
 }});
};
$('documents').onchange=()=>{
 const id=$('documents').value;
 if(id===documentId)return;
 if(editorDirty&&!confirm(t('discard'))){$('documents').value=documentId||'';return}
 selectDocument(id);stop({refresh:false});render();
};
$('save-version').onclick=()=>{
 if(!doc())return;
 const text=$('editor').value,at=new Date().toISOString();
 mutate(v=>projectIn(v).documents.find(d=>d.id===documentId).versions.push({id:S.uid(),text,at}),
 {afterCommit:()=>{editorDirty=false;renderVersions()}});
};
$('delete-document').onclick=()=>{
 if(!doc()||!confirm(t('discard')))return;
 mutate(v=>{const q=projectIn(v);q.documents=q.documents.filter(d=>d.id!==documentId)},
 {undoable:true,afterCommit:()=>selectDocument(null)});
};
$('versions').onchange=()=>{const a=doc()?.versions.find(x=>x.id===$('versions').value)?.text||'',b=doc()?.versions.at(-1)?.text||'';const left=a.split('\n'),right=b.split('\n');$('version-diff').textContent=Array.from({length:Math.max(left.length,right.length)},(_,i)=>left[i]===right[i]?null:(i+1)+':\n− '+(left[i]??'')+'\n+ '+(right[i]??'')).filter(Boolean).slice(0,200).join('\n')};
$('load-version').onclick=()=>{if(forms()&&!confirm(t('discard')))return;const v=doc()?.versions.find(x=>x.id===$('versions').value);if(v){$('editor').value=v.text;editorDirty=true;stop()}};
$('export-document').onclick=()=>{if(doc()&&confirm(t('plain')))download($('editor').value,'nexus-document.md','text/markdown')};
$('export-document-word').onclick=()=>{
 if(doc()&&!busy)downloadWord(doc().title,$('editor').value,'nexus-document.docx');
};
$('canvas-chat').onclick=()=>{
 if($('canvas-chat').disabled)return;
 const label=doc()?t('canvasDraft')+' · '+doc().title:t('canvasDraft');
 stageChatContext(label.slice(0,160),$('editor').value);
};
$('export-thread').onclick=()=>{if(chat()&&confirm(t('plain')))download('# '+chat().title+'\n\n'+S.path(chat()).map(n=>'## '+messageOriginLabel(n)+'\n\n'+n.text+(n.attached_files?.length?'\n\n'+t('chatAttachedUsed')+' '+n.attached_files.join(', ')+' — '+t('chatFilesNotSaved'):'')).join('\n\n'),'nexus-conversation.md','text/markdown')};
$('export-thread-html').onclick=()=>{
 const thread=chat();
 if(busy||!thread?.head||!confirm(t('plain')))return;
 const sections=S.path(thread).map(n=>({
 label:messageOriginLabel(n),
 text:n.text,format:n.origin==='model'
 }));
 download(NexusReplyFormat.exportConversation(document,sections,thread.title),'nexus-conversation.html','text/html;charset=utf-8');
 status('chatExportDone');
};
$('export-thread-word').onclick=()=>{
 const thread=chat();
 if(busy||!thread?.head)return;
 const transcript=S.path(thread).map(message=>messageOriginLabel(message)+'\n'+message.text).join('\n\n');
 downloadWord(thread.title,transcript,'nexus-conversation.docx');
};
$('create-vault').onclick=()=>{const pass=$('passphrase').value;if(pass!==$('repeat-passphrase').value)return status('failed');$('passphrase').value='';$('repeat-passphrase').value='';operation((rev,abort)=>vault.create(pass,{signal:abort.signal}))};
$('unlock').onclick=()=>{if(storageSnapshot().lossRisk&&!confirm(t('discard')))return;const pass=$('passphrase').value;$('passphrase').value='';$('repeat-passphrase').value='';operation(async(rev,abort)=>{const next=await vault.unlock(pass,{signal:abort.signal});if(rev!==revision)return;undoSlot.clear();dirty=false;reopenCheckpoint(next)})};
$('history-days').onchange=()=>{
 const value=$('history-days').value,days=value===''?null:Number(value);
 if(days===0&&!confirm(t('historyConfirm'))){controls();return}
 if(!mutate(next=>{
 next.history_days=days;
 if(days===0)for(const project of next.projects)for(const thread of project.threads)thread.temporary=true;
 }))controls();
};
$('training-opt-in').onchange=()=>{clearTrainingReview();controls()};
$('training-review').onclick=()=>{
 const thread=chat();
 if(busy||!$('training-opt-in').checked||!thread?.head||thread.isolated)return;
 const messages=S.path(thread).map(({role,text})=>({role,text}));
 const payload=JSON.stringify({schema:'nexus.studio.training-export.v1',messages},null,2);
 trainingReview={thread:thread.id,head:thread.head,payload};
 $('training-preview').textContent=payload;$('training-preview').hidden=false;$('training-download').hidden=false;
};
$('training-download').onclick=()=>{
 const reviewed=trainingReview;
 if(busy||!$('training-opt-in').checked||!reviewed||reviewed.thread!==threadId||reviewed.head!==chat()?.head)return;
 if(confirm(t('trainingConfirm')))download(reviewed.payload,'nexus-training-text.json','application/json');
};
$('save').onclick=()=>{
 if(!noForms())return;
 const now=Date.now(),snapshot=S.retainHistory(data,{now,inSession:true});
 const kept=snapshot.projects.find(q=>q.id===projectId)?.threads;
 if([...parkedDrafts.keys()].some(id=>!kept?.some(c=>c.id===id)))return status('needApply');
 operation(async(rev,abort)=>{
 await vault.save(snapshot,{signal:abort.signal,now});if(rev!==revision)return;
 if(JSON.stringify(data)!==JSON.stringify(snapshot)){
  data=snapshot;undoSlot.clear();
  if(!chat())resetConversation(p()?.threads.find(c=>!c.archived&&!c.isolated)?.id||null);
  render();
 }
 dirty=false;
 },'saved');
};
$('lock').onclick=()=>{if(storageSnapshot().lossRisk&&!confirm(t('discard')))return;const clean=toolLifecycle('private');undoSlot.clear();stop({refresh:false});clearChatDraft();modelInfo=null;vault.lock();data=S.empty();projectId=threadId=documentId=null;dirty=profileDirty=editorDirty=false;for(const id of ['passphrase','repeat-passphrase','gateway-token','project-title','document-title','instructions','memories','editor','source-query','search'])$(id).value='';$('model-status').textContent='';$('source-results').textContent='';renderVersions();render();if(!clean)location.reload()};
// Verify download without vault or install.
const backupCheck=el('button',''),backupFile=document.createElement('input'),backupReport=el('p','');
backupCheck.id='verify-backup';backupCheck.type='button';backupCheck.className='secondary';
backupFile.type='file';backupFile.id='verify-backup-file';backupFile.hidden=true;
backupReport.id='verify-backup-report';backupReport.setAttribute('role','status');
$('backup').after(backupCheck,backupFile,backupReport);
const backupLabel=(en,fa)=>NexusLocales.label(language,en,fa);
function labelBackupCheck(){
 backupCheck.textContent=backupLabel('Check backup without opening','بررسی فایل پشتیبان بدون جایگزینی');
}
labelBackupCheck();document.addEventListener('nexus-studio-language',labelBackupCheck);
backupCheck.onclick=()=>{
 if(busy)return;
 if(!$('passphrase').value){backupReport.textContent=backupLabel('Enter the backup passphrase first.','اول رمز فایل پشتیبان را وارد کن.');$('passphrase').focus();return}
 backupReport.textContent='';backupFile.click();
};
backupFile.onchange=async()=>{
 const file=backupFile.files[0];backupFile.value='';
 if(!file||busy)return;
 const pass=$('passphrase').value;
 $('passphrase').value='';$('repeat-passphrase').value='';
 const rev=revision,abort=new AbortController();
 controller=abort;busy=true;controls();
 backupReport.textContent=backupLabel('Checking locally…','در حال بررسی روی دستگاه…');
 try{
 if(!file.size||file.size>6*1024*1024)throw Error('file-size');
 const raw=await file.text();
 if(rev!==revision||abort.signal.aborted)return;
 const opened=await S.decrypt(raw,pass,{signal:abort.signal});
 if(rev!==revision||abort.signal.aborted)return;
 const same=JSON.stringify(opened.data)===JSON.stringify(S.retainHistory(data));
 backupReport.textContent=same?
  backupLabel('Readable. Matches exportable data at check time. Drafts and temporary chats excluded.',
  'فایل خواناست و با داده‌های قابل خروجی در زمان بررسی یکسان است. پیش‌نویس‌ها و چت‌های موقت در این مقایسه نیستند.'):
  backupLabel('Readable. Contents differ from this session. Nothing was replaced.',
  'فایل خواناست اما محتوایش با این نشست فرق دارد. چیزی جایگزین نشد.');
 }catch{
 if(rev===revision)backupReport.textContent=backupLabel('Could not verify. Check the file and passphrase. Nothing was replaced.',
  'بررسی ناموفق بود. فایل و رمز را بررسی کن. چیزی جایگزین نشد.');
 }finally{
 if(controller===abort){controller=null;busy=false;controls()}
 }
};
$('backup').onclick=()=>{if(!noForms())return;const pass=$('passphrase').value;if(pass!==$('repeat-passphrase').value)return status('failed');$('passphrase').value='';$('repeat-passphrase').value='';operation(async(rev,abort)=>{const raw=await vault.export(data,pass,{signal:abort.signal});if(rev===revision)download(raw,'nexus-studio.encrypted.json','application/json')})};
$('restore').onclick=()=>$('restore-file').click();$('restore-file').onchange=event=>{const f=event.target.files[0];event.target.value='';if(!f||f.size>6*1024*1024||!confirm(t('discard')))return;const pass=$('passphrase').value;$('passphrase').value='';$('repeat-passphrase').value='';operation(async(rev,abort)=>{const raw=await f.text();if(rev!==revision||abort.signal.aborted)return;const opened=await S.decrypt(raw,pass,{signal:abort.signal});if(rev!==revision)return;undoSlot.clear();
 const imported=opened.data;
 if(data.history_days!==undefined)imported.history_days=data.history_days;
 dirty=true;reopenCheckpoint(S.retainHistory(imported))})};
$('erase').onclick=()=>{if(confirm(t('discard')))operation(async(rev,abort)=>{
 window.NexusDevice?.unload();await vault.erase({signal:abort.signal});
 if(rev!==revision){if(!vault.unlocked&&data.projects.length)dirty=true;return}
 const clean=toolLifecycle('private');undoSlot.clear();modelInfo=null;for(const id of ['gateway-token','source-query','search','project-title','document-title'])$(id).value='';data=S.empty();selectProject(null);dirty=false;render();if(!clean)location.reload();
})};
$('language-template').onclick=()=>download(JSON.stringify({schema:'nexus.studio.locale.v1',code:'en',dir:'ltr',messages:EN},null,2),'nexus-studio-english-labels.json','application/json');
$('language-file').onchange=async event=>{
 const f=event.target.files[0],task=++languageImport,rev=revision;event.target.value='';
 if(!f||busy)return;if(f.size>NexusLocales.MAX_BYTES)return status('failed');
 const current=()=>task===languageImport&&rev===revision&&!busy;
 try{
 const raw=await f.text();if(!current())return;const pack=localePacks.install(raw,EN,{retiredKeys:['decisionMode','decisionHelp'],optionalKeys:[...Object.keys(PRIVACY_EN),...Object.keys(CHAT_CONTEXT_EN),'storageTools','storageToolsDraft','storageToolsNone','studyMode','researchBoth','researchAll','researchPartial','researchPick','researchBrief','researchBriefChat','researchBriefExport','researchQueries','researchPlanConsent','researchProgress','researchTimeLimit','researchCardQueries','researchInvalidPlan','streamPreview','streamFailed','routeMismatch','dataExportXlsx','interfaceLanguage','answerLanguage','languageAutomatic','languageAnswerHelp','languageCoverage',...Object.keys(EN).filter(key=>key.startsWith('gateway')||key.startsWith('publicChat')||key==='deviceContextLimit'),...Object.keys(EN).filter(key=>key.startsWith('reminder')||key.startsWith('chatCopy')||key.startsWith('chatExport')||key.startsWith('chatPaste')||key.startsWith('draftCheckpoint'))]});
 if(!$('language').querySelector('option[value="'+pack.code+'"]'))$('language').append(option(pack.code,pack.code));
 language=pack.code;$('language').value=pack.code;stop();if(NexusLocales.isBuiltin(language))NexusLocales.savePreference('interface-language',language);applyLanguage();
 }catch{if(current())status('failed')}
};
$('language').onchange=()=>{
 const code=$('language').value;
 if(!NexusLocales.isBuiltin(code)&&!localePacks.get(code))return;
 stop();language=code;
 if(NexusLocales.isBuiltin(code))NexusLocales.savePreference('interface-language',code);
 applyLanguage();
};
$('answer-language').onchange=()=>{
 const code=$('answer-language').value;
 if(!NexusLocales.isAnswer(code))return;
 stop();answerLanguage=code;NexusLocales.savePreference('answer-language',code);
};
window.addEventListener('beforeunload',e=>{if(storageSnapshot().lossRisk){e.preventDefault();e.returnValue=''}});
// Reflect live DOM drafts and settled async media.
document.addEventListener('input',renderStorage);
document.addEventListener('change',renderStorage);
document.addEventListener('nexus-studio-media-state',renderStorage);
function commitLocalCalculation(input,answer){
 if(input!==$('message').value||busy||pending||forms()||hasChatMaterials()||!chat()||chat().archived||chat().isolated||chat().nodes.length||branchBase!==undefined||p().instructions.trim()||chatOptions.some(id=>$(id).checked)||NexusSupport.plan(input)?.safety||typeof answer!=='string'||answer.length>240)return false;
 try{return installThread(S.append(candidate(),'assistant',answer,'guide'))}catch{status('failed');return false}
}
function appendVisionResult({prompt,answer,selection}){
 if(!selection||typeof prompt!=='string'||typeof answer!=='string'||
   !prompt.trim()||prompt.length>4000||!answer.trim()||answer.length>24000||
   busy||!chat()||chat().archived||branchBase!==selection.branchBase||
   projectId!==selection.projectId||threadId!==selection.threadId||
   revision!==selection.revision||chat().head!==selection.head||
   $('message').value.trim()||chatAttachments.length||$('attach-document').checked)return false;
 try{
  const first=S.append(chat(),'user',prompt,'human',
  branchBase===undefined?chat().head:branchBase,['Image supplied (binary not saved)']);
  const completed=S.append(first,'assistant',answer,'model');
  return installThread(completed);
 }catch{return false}
}
function modelAvailability(){
 // Config is not provider health or billing proof.
 if(usePublicChat())return {kind:'public',checked:['configured','disabled'].includes(publicChatObservation),
 configured:publicChatObservation==='configured',
 model:publicChatInfo.model,remainingRequests:publicChatReady()?publicChatInfo.remaining_process_attempts:0,
 remainingLocalAttempts:publicChatInfo.remaining_process_attempts,
 providerCooldownSeconds:publicChatObservation==='configured'?(publicChatInfo.provider_cooldown_seconds??0):0};
 if($('model-engine')?.value==='device'){
 const info=window.NexusDevice?.info();
 return {kind:'device',checked:Boolean(info),configured:Boolean(info?.ready),
     model:info?.ready?String(info.model).slice(0,150):null};
 }
 let origin;
 try{origin=gateway()}catch{return {kind:'gateway',checked:false,configured:false}}
 if(!modelInfo||modelInfo.gateway!==origin)return {kind:'gateway',checked:false,configured:false};
 const diagnostic=modelReadiness?.gateway===origin&&
 modelReadiness.slot===selectedModelSlot&&
 modelReadiness.configuration_id===modelInfo.configuration_id?modelReadiness:null;
 return {kind:'gateway',checked:true,configured:modelInfo.configured===true,
     slot:selectedModelSlot,model:modelInfo.configured?String(modelInfo.model).slice(0,150):null,
     providerHost:modelInfo.configured?String(modelInfo.provider_host).slice(0,255):null,
     ...(diagnostic?{localReadiness:diagnostic.state,remainingRequests:diagnostic.remaining}:{})};
}
function availableModelOptions(){
 if(usePublicChat())return [];
 if($('model-engine')?.value==='device')return [];
 try{if(modelInfo?.gateway!==gateway())return []}catch{return []}
 return modelChoices.map(item=>({slot:item.slot,model:item.model,providerHost:item.provider_host}));
}
function selectModelSlot(slot){
 if(busy||!['primary','secondary','tertiary'].includes(slot)||
  $('model-engine')?.value==='device')return false;
 const choice=modelChoices.find(item=>item.slot===slot);
 if(!choice||!availableModelOptions().length)return false;
 if(slot===selectedModelSlot)return true;
 directChatGrant=null;stop();  // Cancels stale approvals, previous provider responses and streaming.
 selectedModelSlot=slot;modelReadiness=null;
 modelInfo={...choice,configured:true,gateway:gateway(),
 replyReceiptVersion:modelInfo?.replyReceiptVersion===1?1:0};
 $('model-status').textContent=t('configured')+': '+choice.model+' · '+choice.provider_host;
 controls();return true;
}
function hasParkedDraft(project,thread){return project===projectId&&parkedDrafts.has(thread)}
window.NexusStudioUI=Object.freeze({hasParkedDraft,schema:'nexus.studio.ui.v1',startConversation,openConversation,selection:()=>({projectId,threadId,head:chat()?.head||null,revision,branchBase}),appendVisionResult,commitLocalCalculation,lifecycle_version:TOOL_LIFECYCLE.version,storageStatus:storageSnapshot,activePath:()=>chat()&&!chat().isolated?S.path(chat()):[],snapshot:()=>S.copy(data),stageChatContext,uiStatus:()=>({vaultUnlocked:vault.unlocked,dirty,busy,unsavedForms:forms()||chatAttachments.length>0||$('attach-document').checked,unsavedLocalMedia:unsavedLocalMedia(),lossRisk:storageSnapshot().lossRisk,threadReady:!!chat(),attachmentLoading,archived:!!chat()?.archived,pendingReview:!!pending,answering:Boolean(activeAnswer),hasChatAttachments:chatAttachments.length>0||$('attach-document').checked}),modelAvailability,publicChatState,isSafetyPrompt:input=>Boolean(NexusSupport.plan(input)?.safety),showPublicUnavailable:()=>{if(publicChatRouteSelected()&&!publicChatChecking&&!publicChatReady()&&!busy)publicChatBlocked(false)},checkPublicChat,availableModelOptions,stageMemoryNote,selectModelSlot,showSafetyNote,directChatAllowed,sendDirectChat,sendPublicText:()=>{if(usePublicChat()&&!busy&&!attachmentLoading&&!$('prepare').disabled)prepare(false,false,true)},revokeDirectChat,revokeModelReview:()=>stop(),resetModel:()=>{directChatGrant=null;stop();modelChoices=[];selectedModelSlot='primary';modelInfo=null;modelReadiness=null;$('model-status').textContent='';render()}});for(const [code,name] of Object.entries(NexusLocales.builtins))if(!['en','fa'].includes(code)){
 const choice=option(code,name);choice.lang=code;$('language').append(choice);
}
for(const [code,name] of Object.entries(NexusLocales.answers)){
 const choice=option(code,name);choice.lang=code;$('answer-language').append(choice);
}
$('language').value=language;$('answer-language').value=answerLanguage;applyLanguage();

for(const id of ['model-mode','model-budget'])$(id).addEventListener('input',stop);
for(const id of ['gateway','gateway-token'])$(id).addEventListener('input',()=>{modelReadiness=null});
