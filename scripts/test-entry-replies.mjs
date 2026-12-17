import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const lib=JSON.parse(read('scripts/entry/replies.json'));
let checks=0;
for(const lang of Object.keys(lib)){
 const slug=(lang==='en'?'/':'/'+lang+'/')+'replies/';
 const html=read('public/merikation-entry'+slug+'index.html');
 const script=html.split('<script>')[1].split('</script>')[0];
 const url='https://merikation-ai.onrender.com'+slug;
 assert.ok(html.includes('rel="canonical" href="'+url+'"'));
 const controls=Object.fromEntries(['reply','purpose','tone','target','language','restore','message','link','copyText','builder']
  .map(k=>[k,{dataset:{done:'done',manual:'manual'},value:'0',focus(){},select(){}}]));
 const {target,purpose,tone,reply,copyText,restore,link}=controls;
 target.value=lang;
 const writes=[];
 const env={document:{getElementById:k=>controls[k],documentElement:{lang},querySelector:()=>({href:url})},
  navigator:{clipboard:{writeText:async text=>writes.push(text)}}};
 runInNewContext(script,env);
 for(const [code,group] of Object.entries(lib)){
  target.value=code;target.onchange();
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
   purpose.value=String(i);purpose.onchange();tone.value=String(j);tone.onchange();
   const expected=group.replies[i][j];
   assert.equal(reply.value,expected);assert.equal(reply.lang,code);
   assert.equal(reply.dir,['ar','fa'].includes(code)?'rtl':'ltr');
   reply.value='private-'+checks;reply.oninput();
   await link.onclick();assert.equal(writes.pop(),url);
   await copyText.onclick();assert.equal(writes.pop(),'private-'+checks);
   tone.value=String(1-j);tone.onchange();assert.notEqual(reply.value,'private-'+checks);
   tone.value=String(j);tone.onchange();assert.equal(reply.value,'private-'+checks);
   restore.onclick();assert.equal(reply.value,expected);checks++;
  }
 }
}
assert.equal(checks,294);
console.log('PASS 294 interface, output language, purpose and tone combinations');
