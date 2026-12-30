import assert from 'node:assert/strict';
import '../web/studio-locales.js';
const {Registry,MAX_BYTES,MAX_PACKS}=globalThis.NexusLocales,registry=new Registry(),defaults={conversation:'Conversation',save:'Save'};let checks=0;
const value=(code,label=code,dir='ltr')=>({schema:'nexus.studio.locale.v1',code,dir,messages:{conversation:label,save:'Save '+code}});
const install=v=>registry.install(JSON.stringify(v),defaults);
const rejected=v=>{assert.throws(()=>install(v));checks++};
assert.equal(registry.get('es'),null);checks++;
const es=install(value('es','Conversación'));install(value('he','שיחה','rtl'));
assert.equal(registry.get('es'),es);assert.equal(registry.get('he').dir,'rtl');checks++;
assert.throws(()=>es.messages.conversation='mutated');assert.equal(es.messages.conversation,'Conversación');checks++;
install(value('iw','Updated Hebrew','rtl'));assert.equal(registry.get('he').messages.conversation,'Updated Hebrew');assert.equal(registry.get('iw'),null);checks++;
for(const v of [null,[],{},value('en'),value('FA'),value(['es']),value('not_a_language'),{...value('fr'),dir:'auto'},{...value('fr'),messages:null},{...value('fr'),messages:[]},{...value('fr'),messages:{conversation:'only'}},{...value('fr'),messages:{...defaults,extra:'extra'}},{...value('fr'),messages:{...defaults,save:3}},{...value('fr'),messages:{...defaults,save:'  '}},{...value('fr'),messages:{...defaults,save:'x'.repeat(1501)}}])rejected(v);
for(const raw of ['{broken','x'.repeat(MAX_BYTES+1),JSON.stringify({...value('fr'),ignored:'界'.repeat(22000)})]){assert.throws(()=>registry.install(raw,defaults));checks++}
assert.equal(registry.get('es'),es);assert.equal(registry.get('fr'),null);checks++;
for(const code of ['fr','de','it','pt','nl','ja'])install(value(code));
assert.equal(MAX_PACKS,8);assert.throws(()=>install(value('sv')));assert.equal(registry.get('sv'),null);checks++;
const updated=install(value('es','New Spanish'));assert.equal(registry.get('es'),updated);assert.equal(registry.get('he').dir,'rtl');checks++;
assert.equal(registry.get('de').messages.conversation,'de');checks++;
const revised={...defaults,added:'New label'},optional={optionalKeys:['added']};
const oldPack=registry.install(JSON.stringify(value('es','Legacy Spanish')),revised,optional);
assert.deepEqual(oldPack.messages,{conversation:'Legacy Spanish',save:'Save es',added:'New label'});checks++;
const modern=value('es');modern.messages.added='Nueva etiqueta';
assert.equal(registry.install(JSON.stringify(modern),revised,optional).messages.added,'Nueva etiqueta');checks++;
delete modern.messages.save;
assert.throws(()=>registry.install(JSON.stringify(modern),revised,optional));checks++;
const legacy=value('es','Legacy Spanish');
legacy.messages.retired='An earlier control';
const withoutRetired=registry.install(JSON.stringify(legacy),defaults,{retiredKeys:['retired']});
assert.deepEqual(withoutRetired.messages,{conversation:'Legacy Spanish',save:'Save es'});checks++;
const {browserLanguage,label,savedPreference,isBuiltin}=globalThis.NexusLocales;
for(const tag of ['fa-IR','es-MX','fr-CA','ar-EG','nl-BE','de-AT','en-GB']){
 const code=tag.slice(0,2);
 assert.equal(browserLanguage(['xx',tag]),code);
 for(const key of ['Check online chat','Compare two choices offline','Shared limit. Check again around {time} (local time).']){
  const value=label(code,key,'فارسی');
  if(code!=='en')assert.notEqual(value,key);
  if(key.includes('{time}')&&code!=='fa')assert.ok(value.includes('{time}'));
 }
 checks++;
}
assert.equal(browserLanguage(['ja-JP']),'en');
const {isAnswer,guide,direction,builtins,answers}=globalThis.NexusLocales;
for(const [tags,expected] of [
 [['zh-CN'],'zh-Hans'],[['zh-SG'],'zh-Hans'],[['zh-Hans-CN'],'zh-Hans'],
 [['zh'],'zh-Hans'],[['hi-IN'],'hi'],[['zh-Hant-TW','hi-IN'],'hi'],
 [['zh-TW','en-GB'],'en'],[['zh-HK'],'en'],[['zh-MO'],'en']
]){
 assert.equal(browserLanguage(tags),expected);checks++;
}
for(const [code,script,send,hello] of [
 ['zh-Hans',/\p{Script=Han}/u,'发送','我应该选择哪个方案？'],
 ['hi',/\p{Script=Devanagari}/u,'भेजें','क्या मुझे यह विकल्प चुनना चाहिए?']
]){
 assert.ok(isBuiltin(code)&&isAnswer(code)&&builtins[code]===answers[code]);
 assert.equal(direction(code),'ltr');assert.equal(label(code,'Send','ارسال'),send);
 for(const key of ['How can I help?','Write a message…','Settings','Answer language',
 'Review before sending','Privacy and feedback','Local guide · not AI','Some advanced tools display English labels. The small on-device model is designed for short English drafts.',
 'Send shares this message and recent online turns with OpenRouter.','Shared limit. Check again around {time} (local time).']){
  const text=label(code,key);
  assert.notEqual(text,key);assert.match(text,script);
  if(key.includes('{time}'))assert.ok(text.includes('{time}'));
  checks++;
 }
 assert.match(guide(code,hello),script);assert.ok(guide(code,hello).includes(hello));
 assert.equal(label(code,'Untranslated advanced tool'),'Untranslated advanced tool');
 checks++;
}
assert.equal(label('es','Privacy and feedback'),'Privacy and feedback');checks++;
globalThis.localStorage={getItem:()=> 'fr'};
assert.equal(savedPreference('interface-language',isBuiltin,browserLanguage(['fa-IR'])),'fr');
delete globalThis.localStorage;
console.log(JSON.stringify({status:'PASS',checks,scope:'bounded-tab-local-label-packs',real_browser_tested:false}));

const {entryRoute}=NexusLocales;
for(const code of Object.keys(builtins)){
 for(const panel of ['tools','conversation-card','data-card','code-card','device-model-card','canvas-card']){
  assert.deepEqual(entryRoute('#lang='+code+'&tool='+panel),{language:code,panel});
  checks++;
 }
 assert.deepEqual(entryRoute('#lang='+code),{language:code,panel:null});
 assert.notEqual(label(code,'Quick local tools','ابزارهای سریع محلی'),'');
}
for(const hash of ['#lang=zh-Hant&tool=data-card','#lang=hi&tool=private-card','#lang=hi&tool=tools&text=secret','#lang=fa&tool=data-card&tool=code-card','#lang=hi&example=course&tool=tools','#lang=en%26tool=tools','#lang=hi&tool=https://example.com']){
 assert.equal(entryRoute(hash),null);checks++;
}
console.log('PASS unified language and tool links');
