import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=file=>fs.readFileSync(new URL('../public/merikation-entry/start/'+file,import.meta.url),'utf8');
const page=read('index.html'),source=page.split('<script>')[1].split('</script>')[0];
assert.ok(page.includes("default-src 'none'"));
assert.ok(read('offline.html').includes("connect-src 'none'"));
assert.ok(read('reader.html').includes("default-src 'none'"));
let today=25000;
class Element{
 constructor(){this.value='';this.children=[];this.style={}}
 add(x){this.children.push(x);if(this.children.length===1)this.value=x.value}
 append(x){this.children.push(x)}
 replaceChildren(...xs){this.children=xs;if(xs[0] instanceof Option)this.value=xs[0].value}
 get selectedOptions(){return this.children.filter(x=>x.value===this.value)}
 removeAttribute(name){delete this[name]}
 setAttribute(name,value){this[name]=value}
}
const cache=new Map(),els={},document={getElementById:id=>els[id]??=new Element(),createElement:()=>new Element(),documentElement:{}};
class Option{constructor(text,value){Object.assign(this,{text,textContent:text,value})}}
const env={location:{hash:''},window:{addEventListener(){}},document,Option,Date:{now:()=>86400000*today},navigator:{languages:['fa-IR']},localStorage:{getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)}};
const app=vm.runInNewContext(source+';({calculate,translate,names,scores,texts,render,rate,age})',env);
assert.equal(document.documentElement.dir,'rtl');assert.equal(cache.size,0);
app.names[0].value='PRIVATE';
for(const [code,labels] of Object.entries(app.texts)){
 assert.equal(labels.length,27);els.lang.value=code;app.translate();assert.equal(els.chat.hash,'lang='+code);assert.equal(app.names[0].value,'PRIVATE');
 assert.equal(document.documentElement.dir,['fa','ar'].includes(code)?'rtl':'ltr');
}
for(let n=0;n<15625;n++){
 const v=Array.from({length:6},(_,i)=>1+Math.floor(n/5**i)%5);
 const left=v[0]+v[2]+v[4],right=v[1]+v[3]+v[5];
 for(let i=-1;i<3;i++){
  const a=left+(v[i*2]||0),b=right+(v[i*2+1]||0);
  const out=app.calculate(v,i);
  assert.deepEqual([...out.total],[a,b]);assert.equal(out.changed,Math.sign(left-right)!==Math.sign(a-b));
 }
}
app.rate('useful');assert.match(els.report.textContent,/skip$/);assert.equal(cache.size,0);
els.remember.checked=true;els.remember.onchange();assert.equal(cache.size,1);
for(const [delta,result] of [[0,'day0'],[1,'day1-6'],[7,'day7'],[29,'day8-29'],[30,'skip']]){
 today=25000+delta;app.rate('useful');assert.equal(els.report.textContent,'MERIKATION / start-v2 / '+els.lang.value+' / skip / useful / '+result);
}
assert.equal(cache.size,0);
els.remember.checked=true;els.remember.onchange();els.remember.checked=false;els.remember.onchange();assert.equal(cache.size,0);
console.log('PASS 62500 score configurations, 7 languages, no default tracking, day boundaries and erasure');
