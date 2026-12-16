import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../public/studio/index.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('// Accept only fixed examples.'),html.indexOf("const install=$('studio-install'),"));
function run(hash,value=''){
 let changed=0,clean='';
 const box={value,dispatchEvent:e=>{assert.equal(e.type,'input');changed++}};
 vm.runInNewContext(code,{$:id=>id==='message'?box:null,Event,location:{hash,pathname:'/',search:''},history:{replaceState:(a,b,url)=>clean=url}});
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
