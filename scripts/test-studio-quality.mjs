import assert from 'node:assert/strict';
import '../web/table-core.js';import '../web/studio-core.js';import '../web/studio-lab.js';
const T=NexusTable,S=NexusStudio,L=NexusLab;let checks=0;
const ok=fn=>{fn();checks++},bad=fn=>ok(()=>assert.throws(fn));
let table=T.parse('Name,Group,Score,Cost\r\na,A,1,10\r\nb,A,2,20\r\nc,B,3,30\r\nd,B,4,40\r\ne,B,,50\r\n','csv');
const report=T.analyseTable(table,{name:'synthetic.csv',sha:'a'.repeat(64),size:90});
ok(()=>assert.equal(report.rows,5));const stats=report.column_stats[2];ok(()=>assert.equal(stats.missing,1));ok(()=>assert.equal(stats.summary.mean,2.5));ok(()=>assert.equal(stats.summary.median,2.5));ok(()=>assert(Math.abs(stats.summary.sample_stddev-Math.sqrt(5/3))<1e-12));ok(()=>assert.equal(report.correlations[0].pearson_r,1));ok(()=>assert.equal(report.correlations[0].pairs,4));ok(()=>assert.equal(T.analysisGroups(table,1,2)[0].metric_mean,3.5));
ok(()=>assert.equal(T.parse('\uFEFFA,B\n"hello, world","a""b"\n','csv').rows[0][1],'a"b'));ok(()=>assert.equal(T.parse('A\tB\n"multi\nline"\t2\n','tsv').rows[0][0],'multi\nline'));
for(const [text,kind] of [['A,B\n"bad,x','csv'],['A\n"a"x\n','csv'],['A\n1,2\n','csv'],['[{"x":{"a":1}}]','json'],['[]','json'],['A,B\n1,2','xlsx']])bad(()=>T.parse(text,kind));
bad(()=>T.parse('x'.repeat(T.MAX_BYTES+1),'csv'));bad(()=>T.parse(Array(42).fill('x').join(',')+'\n1','csv'));bad(()=>T.parse('A\n'+'1\n'.repeat(5001),'csv'));
ok(()=>assert.equal(T.strictNumeric('۱۲٫۵'),12.5));ok(()=>assert.equal(T.strictNumeric('١٢.٥'),12.5));ok(()=>assert.equal(T.strictNumeric('1,234'),null));ok(()=>assert.equal(T.strictNumeric('9007199254740993'),null));ok(()=>assert.equal(T.strictNumeric('=1+2'),null));ok(()=>assert.equal(T.strictNumeric('1e309'),null));
const huge=T.numberStats([-1e308,1e308]);ok(()=>assert.equal(huge.mean,0));ok(()=>assert.equal(huge.median,0));ok(()=>assert(Number.isFinite(huge.sample_stddev)));ok(()=>assert.equal(T.numberStats([-1.7e308,1.7e308]).sample_stddev,null));
const big=T.analyseTable(T.parse('x,y\n1e307,2e307\n2e307,4e307\n3e307,6e307\n','csv'),{name:'big.csv',sha:'x',size:1});ok(()=>assert(Math.abs(big.correlations[0].pearson_r-1)<1e-12));
const blank=T.parse('g,v\n,1\n(missing),3\n','csv');ok(()=>assert.equal(T.analysisGroups(blank,0,1).length,2));ok(()=>assert.equal(T.analyseTable(blank,{name:'x',sha:'x',size:1}).column_stats[0].distinct,2));
const project=S.project('Multilingual'),thread=S.thread('History');project.threads=[thread];project.sources=[{id:'source-1',name:'text.txt',text:'The earth is round.\nArt is a craft.\nعلم و دانش؛ داده های علمی.\n星空和月亮\nكیفیت و يادگيری'}];
ok(()=>assert.equal(S.retrieve(project,'art')[0].line,2));ok(()=>assert.equal(S.retrieve(project,'کیفیت')[0].line,5));ok(()=>assert.equal(S.retrieve(project,'یادگیری')[0].line,5));ok(()=>assert.equal(S.retrieve(project,'月亮')[0].line,4));ok(()=>assert.equal(S.retrieve(project,'missing').length,0));ok(()=>assert(S.retrieve(project,'art')[0].offset>0));
project.sources=[{id:'dense',name:'dense.txt',text:'word\n'.repeat(13000)}];ok(()=>assert.equal(S.retrieve(project,'word').truncated,true));ok(()=>assert.equal(S.retrieve(project,'word').length,5));

const coverage=S.project('Across sources');
coverage.sources=[
 {id:'long-first',name:'long.txt',text:'filler\n'.repeat(13000)},
 {id:'late-source',name:'later.txt',text:'A unique needle appears here.'},
];
const coverageHits=S.retrieve(coverage,'needle');
ok(()=>assert.equal(coverageHits[0].source_id,'late-source'));
ok(()=>assert.equal(coverageHits[0].line,1));
ok(()=>assert.equal(coverageHits.truncated,true));
const needleThread=S.append(S.thread('Evidence review'),'user','needle','human');
const partialContext=S.context(coverage,needleThread,{sources:true});
ok(()=>assert.equal(partialContext.retrieval_truncated,true));
ok(()=>assert(partialContext.messages[0].content.includes('Search was partial:')));
ok(()=>assert.equal(partialContext.citations[0].source_id,'late-source'));
const beyondLimit=S.project('Match after scan limit');
beyondLimit.sources=[{id:'large',name:'large.txt',text:'other\n'.repeat(12000)+'needle'}];
const limitedMiss=S.context(beyondLimit,needleThread,{sources:true});
ok(()=>assert.equal(limitedMiss.retrieval_truncated,true));
ok(()=>assert.deepEqual(limitedMiss.citations,[]));
ok(()=>assert(limitedMiss.messages[0].content.includes('Search was partial:')));
ok(()=>assert.equal(S.context(beyondLimit,needleThread,{sources:false}).retrieval_truncated,false));
beyondLimit.sources[0].text='other\n'.repeat(12000);
const completeMiss=S.context(beyondLimit,needleThread,{sources:true});
ok(()=>assert.equal(completeMiss.retrieval_truncated,false));
ok(()=>assert(!completeMiss.messages[0].content.includes('Search was partial:')));
const diverse=S.project('Diverse results');
diverse.sources=[
 {id:'one',name:'one.txt',text:'ocean moon\n'.repeat(100)},
 {id:'two',name:'two.txt',text:'ocean moon\n'.repeat(10)},
];
const diverseHits=S.retrieve(diverse,'ocean moon');
ok(()=>assert.equal(diverseHits.length,5));
ok(()=>assert.deepEqual(new Set(diverseHits.map(hit=>hit.source_id)),new Set(['one','two'])));
const exactBudget=S.project('Exactly the budget');
exactBudget.sources=[{id:'exact',name:'exact.txt',text:'word\n'.repeat(11999)+'word'}];
ok(()=>assert.equal(S.retrieve(exactBudget,'word').truncated,false));

const before={schema:S.SCHEMA,projects:[S.project('Keep')]},after=S.empty(),undo=new S.UndoSlot();undo.record(before,after,{projectId:before.projects[0].id});const recovered=undo.take(after);ok(()=>assert.deepEqual(recovered.data,before));ok(()=>assert.equal(undo.available,false));bad(()=>undo.take(after));undo.record(before,after,{});bad(()=>undo.take(before));ok(()=>assert.equal(undo.available,false));undo.record(before,after,{});undo.clear();ok(()=>assert(!undo.available));
const wiki=L.results('wikipedia',{query:{pages:{1:{pageid:1,index:2,title:'Second',extract:'x'},2:{pageid:2,index:1,title:'First',extract:'x'}}}},'query');ok(()=>assert.equal(wiki[0].title,'First'));
console.log(JSON.stringify({status:'PASS',checks,scope:'shared numerical engine, ranked retrieval and guarded undo',live_model:false}));
