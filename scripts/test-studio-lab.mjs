import assert from 'node:assert/strict';
import '../web/studio-lab.js';
const L=globalThis.NexusLab;let checks=0;const ok=f=>{f();checks++};
for(const args of [['wikipedia','','en'],['wikipedia','topic','evil.example'],['unknown','topic','en'],['crossref','x'.repeat(251)]])ok(()=>assert.throws(()=>L.researchRequest(...args)));
const u=new URL(L.researchRequest('wikipedia','x & origin=private','fa'));ok(()=>assert.equal(u.hostname,'fa.wikipedia.org'));ok(()=>assert.equal(u.searchParams.get('gsrsearch'),'x & origin=private'));ok(()=>assert.equal(u.searchParams.get('origin'),'*'));
ok(()=>assert.equal(new URL(L.researchRequest('wikipedia','test','nl')).hostname,'nl.wikipedia.org'));
const irregular={message:{items:[
 {DOI:'10.1234/'+'x'.repeat(250),title:['Truncated DOI']},
 {DOI:'10.1234/b',title:['Institutional authors'],author:[null,{name:'Example Group'}]},
 {DOI:'10.1234/a',title:'Malformed'}
]}};
const vetted=L.results('crossref',irregular,'query');
ok(()=>assert.equal(vetted.length,1));ok(()=>assert(vetted[0].excerpt.includes('Example Group')));
const wiki={query:{pages:{1:{pageid:1,title:'<img src=x>',extract:'unverified excerpt'}}}};const w=L.results('wikipedia',wiki,'topic');ok(()=>assert.equal(w.length,1));ok(()=>assert.equal(w[0].url,'https://en.wikipedia.org/?curid=1'));ok(()=>assert(L.sourceText(w[0]).includes('Unverified source text')));ok(()=>assert.equal(L.results('wikipedia',{batchcomplete:''},'topic').length,0));ok(()=>assert.throws(()=>L.results('wikipedia',{error:{code:'bad'}},'topic')));
const c=L.results('crossref',{message:{items:[{DOI:'10.1234/a?b#c',title:['Paper'],author:[{given:'A',family:'B'}],published:{'date-parts':[[2020]]},type:'journal-article'},{DOI:'javascript:bad',title:['bad']}] }},'topic');ok(()=>assert.equal(c.length,1));ok(()=>assert.equal(c[0].kind,'bibliographic-metadata-only'));ok(()=>assert(c[0].url.includes('%3F')&&c[0].url.includes('%23')));ok(()=>assert(!c[0].excerpt.includes('verified finding')));
const pmcRequest=new URL(L.researchRequest('europepmc','sleep & secret=literal'));
ok(()=>assert.equal(pmcRequest.origin,'https://www.ebi.ac.uk'));
ok(()=>assert.equal(pmcRequest.searchParams.get('query'),'sleep & secret=literal'));
ok(()=>assert.equal(pmcRequest.searchParams.has('secret'),false));
const pmc={resultList:{result:[
 {title:'Literature',doi:'10.1234/article',pmid:'42',authorString:'A. Reader',pubYear:'2024',abstractText:'<b>Methods</b> Synthetic abstract.'},
 null,{title:'Another paper',pmcid:'PMC1234'},{title:'Invalid result',pmid:'javascript:foo'}
]}};
const abstracts=L.results('europepmc',pmc,'sleep');
ok(()=>assert.deepEqual(abstracts.map(x=>[x.url,x.kind]),[
 ['https://doi.org/10.1234/article','abstract-excerpt'],['https://europepmc.org/article/PMC/PMC1234','bibliographic-metadata-only']
]));
ok(()=>assert(abstracts[0].excerpt.includes('Methods Synthetic abstract.')&&!abstracts[0].excerpt.includes('<b>')));
ok(()=>assert.throws(()=>L.results('europepmc',{},'sleep')));
const searchHosts=[];
const broader=await L.researchPlan('all','sleep','en',undefined,undefined,async(url,options)=>{
 const host=new URL(url).host;searchHosts.push(host);
 assert.equal(options.credentials,'omit');
 if(host==='www.ebi.ac.uk')return Response.json(pmc);
 if(host==='api.crossref.org')return Response.json({message:{items:[{DOI:'10.1234/ARTICLE',title:['Metadata first']}]}});
 return Response.json(wiki);
});
ok(()=>assert.deepEqual(searchHosts,['en.wikipedia.org','api.crossref.org','www.ebi.ac.uk']));
ok(()=>assert.equal(broader.cards.filter(x=>x.url.toLowerCase()==='https://doi.org/10.1234/article').length,1));
ok(()=>assert.equal(broader.cards.find(x=>x.url==='https://doi.org/10.1234/article').kind,'abstract-excerpt'));
let seen;const result=await L.fetchResearch('wikipedia','explicit query','en',undefined,async(url,options)=>{seen={url,options};return new Response(JSON.stringify(wiki))});ok(()=>assert.equal(result.length,1));ok(()=>assert.equal(seen.options.credentials,'omit'));ok(()=>assert.equal(seen.options.redirect,'error'));ok(()=>assert.equal(seen.options.referrerPolicy,'no-referrer'));ok(()=>assert(!('authorization' in (seen.options.headers||{}))));
await assert.rejects(()=>L.fetchResearch('wikipedia','q','en',undefined,async()=>new Response('x'.repeat(160001))));checks++;
const batchUrls=[];
const partial=await L.researchBatch('both','solar fields','en',undefined,async(url,options)=>{
 batchUrls.push(new URL(url));assert.equal(options.credentials,'omit');
 return url.includes('wikipedia.org')?Response.json(wiki):new Response('',{status:503});
});
ok(()=>assert.deepEqual(partial.failed,['crossref']));
ok(()=>assert.equal(partial.cards.length,1));
ok(()=>assert.deepEqual(batchUrls.map(url=>[url.hostname,url.searchParams.get('gsrsearch')||url.searchParams.get('query')]),[['en.wikipedia.org','solar fields'],['api.crossref.org','solar fields']]));
const planRequests=[],progress=[];
const plan=await L.researchPlan('both',' solar fields \r\n\n solar farms \n solar fields','en',undefined,
 (...step)=>progress.push(step),async(url,options)=>{
  const dest=new URL(url),query=dest.searchParams.get('gsrsearch')||dest.searchParams.get('query');
  planRequests.push([dest.hostname,query]);assert.equal(options.credentials,'omit');
  return dest.hostname==='en.wikipedia.org'?Response.json(wiki):new Response('',{status:503});
 });
ok(()=>assert.deepEqual(planRequests,[['en.wikipedia.org','solar fields'],['api.crossref.org','solar fields'],
 ['en.wikipedia.org','solar farms'],['api.crossref.org','solar farms']]));
ok(()=>assert.deepEqual(progress,[[1,2],[2,2]]));
ok(()=>assert.equal(plan.cards.length,1));
ok(()=>assert.deepEqual(plan.cards[0].queries,['solar fields','solar farms']));
ok(()=>assert.equal(plan.successful,2));
ok(()=>assert.deepEqual(plan.failed,['crossref']));
ok(()=>assert(L.researchBrief(plan.cards).includes('Query: solar farms')));
for(const invalid of ['', 'one\ntwo\nthree\nfour\nfive', 'x'.repeat(251)]){
 await assert.rejects(()=>L.researchPlan('both',invalid,'en',undefined,undefined,()=>assert.fail('invalid plan fetched')));
 checks++;
}
const abort=new AbortController();
let calls=0;
const stopped=await L.researchPlan('wikipedia','first\nsecond','en',abort.signal,()=>abort.abort(),
 async()=>{calls++;return Response.json(wiki)});
ok(()=>assert.equal(calls,1));
ok(()=>assert.equal(stopped.timedOut,true));
ok(()=>assert.deepEqual(stopped.cards[0].queries,['first']));
const brief=L.researchBrief([...w,...c]);
ok(()=>assert(brief.includes('[1] <img src=x>')&&brief.includes('https://doi.org/')&&brief.includes('bibliographic-metadata-only')));
ok(()=>assert.throws(()=>L.researchBrief(Array(6).fill(w[0]))));
for(const v of [null,{type:'pie',labels:['a'],values:[1]},{type:'bar',labels:[],values:[]},{type:'line',labels:['a'],values:[NaN]},{type:'bar',labels:['a'],values:[Infinity]},{type:'bar',labels:['a'],values:[1e13]},{type:'line',labels:['a','b'],values:[1]}])ok(()=>assert.throws(()=>L.chart(v)));
ok(()=>assert.deepEqual(L.chart({type:'bar',labels:['<script>'],values:[-2]}).values,[-2]));ok(()=>assert.equal(L.chart({type:'line',labels:['a'],values:[0],title:'Safe'}).title,'Safe'));
for(const [actual,expected,status,path] of [
 ['{"x":1}','{"x":0,"\\u0078":1}','duplicate'],
 ['{"a":{"x":1,"x":2}}','{"a":{"x":2}}','duplicate'],
 ['[{"x":1},{"x":2}]','[{"x":1},{"x":2}]','match'],
 ['0','1e-999','precision'],['"1e-999"','"1e-999"','match'],
 ['1','','unchecked'],['1','{','invalid'],['[unserializable result]','{}','unreadable'],
 ['{"a":1,"b":2}','{"b":2,"a":1}','match'],
 ['{"values":[1,3]}','{"values":[1,2]}','value','$["values"][1]'],
 ['"1"','1','type','$'],['null','{}','type','$'],['[]','[1]','length','$'],
 ['{}','{"__proto__":1}','missing','$["__proto__"]'],['{"x":1}','{}','extra','$'],
 ['9007199254740992','9007199254740993','precision','$'],
 ['1e400','1e400','precision','$'],['false','false','match'],
 ['1',' '.repeat(64000)+'1','limit']
])ok(()=>assert.deepEqual(L.checkOutput(actual,expected),path?{status,path}:{status}));
const deep='['.repeat(70)+'1'+']'.repeat(70);
ok(()=>assert.equal(L.checkOutput(deep,deep).status,'limit'));
console.log(JSON.stringify({status:'PASS',checks,live_provider_tested:false,browser_sandbox_tested:false}));
{
const raw=JSON.stringify([{input:[1,2],expected:3},{name:"empty",input:[],expected:0},{text:'5',expected:{n:5}}]);
const parsed=L.parseCases(raw);
assert.deepEqual(parsed.map(r=>r.input),['[1,2]','[]','5']);
for(const text of ['', '{}','[]','[null]', '[{"input":0}]','[{"text":45,"expected":2}]',
 '[{"input":1,"text":"1","expected":2}]','[{"input":1,"expected":2,"extra":false}]',
 '[{"input":1,"input":2,"expected":2}]','[{"input":1,"expected":1e-500}]',
 '[{"input":9007199254740993,"expected":2}]',JSON.stringify(Array(13).fill({input:1,expected:1})),
 JSON.stringify([{input:'中'.repeat(25000),expected:0}])])assert.throws(()=>L.parseCases(text));
const calls=[];
const fake={run:async(code,input,opts)=>{
 assert.equal(opts.strictJSON,true);assert.equal('expected' in opts,false);calls.push(input);
 if(input==='[]')throw Error('SECRET_EXCEPTION');
 return input==='5'?'{"n":6}':'3';
}};
const report=await L.runCases(fake,'source',raw);
assert.deepEqual(calls,['[1,2]','[]','5']);
assert.equal(report.passed,1);assert.equal(report.total,3);
assert.equal(report.rows[1].status,'runtime');
assert.equal(report.rows[2].path,'$["n"]');
const prompt=L.codePrompt('fix','source',report);
assert.ok(prompt.includes('failedCase')&&prompt.includes('runtime')&&!prompt.includes('SECRET_EXCEPTION'));
assert.throws(()=>L.codePrompt('','x'.repeat(7000),report),/prompt-limit/);
const abort=new AbortController();
await assert.rejects(L.runCases(fake,'source',raw,{signal:abort.signal,progress:()=>abort.abort()}),/cancelled/);
assert.equal(calls.length,4);
const limited=await L.runCases({run:()=>{throw Error('execution-timeout')}},'source',raw);
assert.equal(limited.rows.length,1);assert.equal(limited.total,3);assert.equal(limited.passed,0);
const p={format:'merikation.code.v1',code:'return 3',tests:raw,input:'x',expected:''};
assert.deepEqual(L.codeProject(JSON.stringify(p)),p);
for(const bad of [{...p,tests:'[]'},{...p,code:5},{...p,format:'other'},{...p,run:true}])assert.throws(()=>L.codeProject(JSON.stringify(bad)));
assert.deepEqual(L.codeChange('x\na\nz','x\nb\nz'),{line:2,removed:['a'],added:['b']});
assert.deepEqual(L.codeChange('','x'),{line:1,removed:[],added:['x']});
console.log('PASS isolated case scheduling, cancellation, mismatch paths, imports, revisions and draft limits');
}
{
 const wrap='async function total(input) { return JSON.parse(input).length; }';
 const rows=[{input:'"[]"',status:'unreadable'},{input:'"[3,4]"',status:'unreadable'}];
 const report={rows,passed:0,total:2};
 const next=L.suggestRepair(wrap,report);
 assert.ok(next.startsWith(wrap+'\nreturn await total(')&&next.includes('typeof JSON.parse(input)'));
 assert.equal(next,L.suggestRepair(wrap,{...report,rows:rows.map(r=>({...r,expected:'PRIVATE'}))}));
 assert.equal(L.suggestRepair(wrap,{...report,rows:rows.map(r=>({...r,input:'[]'}))}),wrap+'\nreturn await total(input);');
 for(const code of [wrap+'\nreturn await total(input);','return NaN;','function noArg(){}','function input(input) {}',
  'function pair(a,b){}',wrap+' '.repeat(100001)+'\n// tail'])assert.equal(L.suggestRepair(code,report),null);
 for(const other of [{...report,total:3},{...report,passed:2},null,{...report,rows:[rows[0],{status:'match'}]}]){
  assert.equal(L.suggestRepair(wrap,other),null);
 }
 const empty={total:1,passed:0,rows:[{input:'[]',status:'runtime'}]};
 const reducer='return JSON.parse(input).reduce((sum, item) => sum + item)';
 assert.equal(L.suggestRepair(reducer,empty),reducer.slice(0,-1)+', 0)');
 assert.equal(L.suggestRepair(reducer.replace('+','*'),empty),null);
 assert.equal(L.suggestRepair(reducer+';\n'+reducer,empty),null);
 assert.equal(L.suggestRepair(reducer,report),null);
 assert.equal(L.suggestRepair(wrap+' '.repeat(99999)+'}',report),null);
 console.log('PASS local repair candidates and input boundaries');
}
