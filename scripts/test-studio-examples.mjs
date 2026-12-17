import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../web/studio-entry-examples.js',import.meta.url),'utf8');
function run(hash,value=''){
 let changed=0,clean='';
 const box={value,dispatchEvent:e=>{assert.equal(e.type,'input');changed++}};
 vm.runInNewContext(code,{document:{getElementById:id=>id==='message'?box:null},Event,location:{hash,pathname:'/',search:''},history:{replaceState:(a,b,url)=>clean=url}});
 return [box.value,changed,clean];
}
const seen=new Set();
for(const lang of ['en','fa','ar','de','fr','es','nl']){
 for(const id of ['course','reply','week']){
  const hash='#lang='+lang+'&example='+id;
  const [draft,n,url]=run(hash);
  assert.ok(draft.length>55);assert.equal(n,1);assert.equal(url,'/#lang='+lang);
  assert.equal(run(hash,'existing draft')[0],'existing draft');
  seen.add(draft);
 }
}
assert.equal(seen.size,21);
for(const hash of ['#lang=fa','#lang=fa&example=custom','#lang=xx&example=reply','#lang=en&example=week&send=1']){
 assert.deepEqual(run(hash),['',0,'']);
}
console.log('PASS 21 fixed drafts, preservation, fragment cleanup and invalid input');
// Fixed offline content in all seven languages, no storage, network or draft transfer.
for(const lang of ['en','fa','ar','de','fr','es','nl']){
 for(const key of ['course','reply','week']){
  class Node {
   children=[];style={};
   append(...items){this.children.push(...items)}
   add(item){this.append(item)}
   querySelector(){return this}
   setAttribute(){}
  }
  const status=new Node(),menu=new Node(),box={value:'private text 74'},modal=new Node();
  let output;
  const elements={'studio-public-first-run':status,'studio-compose-actions':menu,message:box};
  const document={documentElement:{lang},getElementById:id=>elements[id],createElement:()=>new Node(),addEventListener(){}};
  const env={document,location:{hash:'#lang='+lang+'&example='+key,pathname:'/',search:'?s=74'},
   history:{replaceState(){}},Option:class{},navigator:{onLine:true,clipboard:{writeText:async value=>{output=value}}},
   pilotDialog:()=>({dialog:modal,show(){}})};
  vm.runInNewContext(code,env);
  assert.equal(menu.children.length,1);status.children[0].onclick();
  const [select,result,copy,more]=modal.children;
  assert.equal(select.value,key);assert.equal(select.children.length,3);
  assert.equal(more.href,'https://merikation-ai.onrender.com/'+(key==='course'?'start/#'+lang:(lang==='en'?'':lang+'/')+'examples/#'+key));
  assert.equal(more.rel,'noopener noreferrer');
  await copy.onclick();assert.equal(output,result.textContent);assert.ok(output.length>36);
  assert.equal(output.includes(box.value),false);
  assert.equal(box.value,'private text 74');
  if(key==='week')assert.equal(output.split('\n').length,8);
  env.navigator.onLine=false;select.onchange();assert.equal(more.hidden,true);
 }
}
console.log('PASS 21 quota-free examples, clean links and draft isolation');
