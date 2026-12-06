import assert from 'node:assert/strict';
import {reviewMemory,reviewMemoryConflicts} from '../web/studio-memory-review.mjs';
const notes=Object.freeze(['Piano music','Piano music','Piano music composition','Other note']);
assert.deepEqual(reviewMemory(notes,'piano'),{status:'off',matches:[],duplicates:[]});
assert.deepEqual(reviewMemory(null,null,{enabled:true,isolated:true}),{status:'isolated',matches:[],duplicates:[]});
const ranked=reviewMemory(notes,'piano composition',{enabled:true});
assert.deepEqual(ranked.matches,[{index:2,score:2},{index:0,score:1}]);
assert.deepEqual(ranked.duplicates,[{index:1,first_index:0}]);
assert.equal(JSON.stringify(ranked).includes('Piano music'),false);
assert.equal(reviewMemory(notes,'piano',{enabled:true,limit:1}).truncated,true);
assert.deepEqual(reviewMemory(['کتاب موسیقی','گیتار'],'كتاب',{enabled:true}).matches,[{index:0,score:1}]);
assert.deepEqual(reviewMemory(['Café','Cafe\u0301'],'café',{enabled:true}).duplicates,[{index:1,first_index:0}]);
assert.deepEqual(reviewMemory(['NOT approved','approved'],'approved',{enabled:true}).duplicates,[]);
assert.deepEqual(reviewMemory(notes,'unknown',{enabled:true}).matches,[]);
assert.throws(()=>reviewMemory(Array(31).fill('note'),'x',{enabled:true}));
assert.throws(()=>reviewMemory(['x'.repeat(501)],'x',{enabled:true}));
assert.throws(()=>reviewMemory(notes,'x',{enabled:true,limit:0}));
assert.throws(()=>reviewMemory(notes,'x',{enabled:1}));
assert.deepEqual(notes,['Piano music','Piano music','Piano music composition','Other note']);
const conflicts=Object.freeze(['[fact] city = A','[fact] city = B','[fact] city = A','city = C','[fact] other = X']);
assert.deepEqual(reviewMemoryConflicts(conflicts,{enabled:true}).groups,[{alternatives:[[0,2],[1]]}]);
assert.deepEqual(reviewMemoryConflicts(conflicts).groups,[]);
assert.deepEqual(reviewMemoryConflicts(null,{enabled:true,isolated:true}),{status:'isolated',groups:[]});
assert.deepEqual(reviewMemoryConflicts(['[fact] شهر = الف','[fact] شهر = ب'],{enabled:true}).groups,[{alternatives:[[0],[1]]}]);
assert.deepEqual(reviewMemoryConflicts(['[fact] x = Café','[fact] x = Cafe\u0301'],{enabled:true}).groups,[]);
assert.deepEqual(reviewMemoryConflicts(['[fact] x = yes','[fact] X = no','[fact] x =  '],{enabled:true}).groups,[]);
assert.deepEqual(reviewMemoryConflicts(['city: A','city: B','[fact] city = A\nB'],{enabled:true}).groups,[]);
assert.throws(()=>reviewMemoryConflicts(['x'.repeat(501)],{enabled:true}));
assert.throws(()=>reviewMemoryConflicts(Array(31).fill('x'),{enabled:true}));
assert.throws(()=>reviewMemoryConflicts(conflicts,{isolated:'yes'}));
assert.equal(JSON.stringify(reviewMemoryConflicts(conflicts,{enabled:true})).includes('city'),false);
assert.equal(conflicts.length,5);
console.log('MEMORY REVIEW CORE: PASS');

const {rankMemoryContext}=await import('../web/studio-memory-review.mjs');
const context=Object.freeze(['music piano','music piano recording','music guitar','weather']);
assert.deepEqual(rankMemoryContext(null,null,{enabled:false,aliases:null}),{status:'off',matches:[]});
assert.deepEqual(rankMemoryContext(null,null,{enabled:true,isolated:true,aliases:null}),{status:'isolated',matches:[]});
const ctx=rankMemoryContext(context,'piano recording music',{enabled:true});
assert.equal(ctx.matches[0].index,1);
assert.equal(ctx.matches[0].phrase_pairs,1);
assert.equal(ctx.matches.some(m=>m.index===3),false);
assert.equal(JSON.stringify(ctx).includes('recording'),false);
assert.deepEqual(rankMemoryContext(['piano music','piano music'],'piano',{enabled:true}).matches.map(m=>m.index),[0]);
assert.deepEqual(rankMemoryContext(['پیانو','گیتار'],'piano',{enabled:true,aliases:[['piano','پیانو']]}).matches.map(m=>m.index),[0]);
assert.equal(rankMemoryContext(['پیانو'],'piano',{enabled:true}).matches.length,0);
assert.deepEqual(rankMemoryContext(['كتاب','کتاب'],'کتاب',{enabled:true}).matches.map(m=>m.index),[0,1]);
assert.equal(rankMemoryContext(context,'music',{enabled:true,limit:1}).truncated,true);
assert.throws(()=>rankMemoryContext(context,'music',{enabled:true,aliases:[['music','موسیقی'],['music','صدا']]}),/ambiguous-alias/);
assert.throws(()=>rankMemoryContext(context,'music',{enabled:true,aliases:[['music','two words']]}),/invalid-alias-token/);
assert.throws(()=>rankMemoryContext(Array(31).fill('x'),'music',{enabled:true}),/invalid-memory-input/);
assert.throws(()=>rankMemoryContext(['x'.repeat(501)],'music',{enabled:true}),/invalid-note/);
assert.deepEqual(context,['music piano','music piano recording','music guitar','weather']);
console.log('MEMORY CONTEXT RANKING: PASS');

const {reviewProjectContinuity}=await import('../web/studio-memory-review.mjs');
function testContinuity(review){
 let checks=0;
 const eq=(a,b)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error('fixture mismatch '+checks)};
 const reject=fn=>{checks++;let ok=false;try{fn()}catch{ok=true}if(!ok)throw Error('expected rejection '+checks)};
 const on={enabled:true},notes=Object.freeze(['[project next task-a] private action','[project goal goal-a] private goal','[project done task-b] declared finished','[project blocked task-c] مانع','[project decision decision-a] choice','[project done task-a] contradictory claim','[project next task-d] continue','[project next task-d] continue','ordinary','[project unknown x] invalid','[project goal x] ','[project next task-e] first','[project next task-e] second']);
 const x=review(notes,on);
 eq(x.items,[{kind:'goal',index:1,duplicates:[]},{kind:'decision',index:4,duplicates:[]},{kind:'blocked',index:3,duplicates:[]},{kind:'next',index:6,duplicates:[7]},{kind:'done',index:2,duplicates:[]}]);
 eq(x.ambiguous,[{alternatives:[{kind:'next',indices:[0]},{kind:'done',indices:[5]}]},{alternatives:[{kind:'next',indices:[11]},{kind:'next',indices:[12]}]}]);
 eq(x.invalid,[9,10]);eq(x.status,'review_only');eq(JSON.stringify(x).includes('private'),false);eq(JSON.stringify(x).includes('task-a'),false);
 eq(review(null).status,'off');eq(review(null,{enabled:true,isolated:true}).status,'isolated');
 eq(review(['[project next a] Café','[project next a] Cafe\u0301'],on).items,[{kind:'next',index:0,duplicates:[1]}]);
 eq(review(['[project next A] one','[project done a] two'],on).ambiguous,[]);
 eq(review(['[project next a] one\nother','[PROJECT next b] two','[project] malformed'],on).invalid,[0,1,2]);
 eq(review(['ordinary'],on).items,[]);eq(review([],on).ambiguous,[]);
 eq(review(['[project done a] done','[project next a] next','[project done a] done'],on).items,[]);
 eq(review(['[project done a] done','[project next a] next','[project done a] done'],on).ambiguous,[{alternatives:[{kind:'done',indices:[0,2]},{kind:'next',indices:[1]}]}]);
 eq(notes.length,13);
 reject(()=>review(Array(31).fill('note'),on));reject(()=>review(['x'.repeat(501)],on));reject(()=>review([''],on));reject(()=>review(notes,{enabled:1}));
 return checks;
}
console.log('PROJECT CONTINUITY REVIEW: PASS ('+testContinuity(reviewProjectContinuity)+' checks)');


// Orthographic variants should match without conflating different values.
assert.deepEqual(reviewMemory(['برنامه‌ریزی موسیقی','گیتار'],'برنامهریزی',{enabled:true}).matches,[{index:0,score:1}]);
assert.deepEqual(rankMemoryContext(['برنامه‌ریزی موسیقی','گیتار'],'برنامهریزی',{enabled:true}).matches.map(m=>m.index),[0]);
assert.deepEqual(reviewMemoryConflicts(['[fact] كتاب = الف','[fact] کتاب = ب'],{enabled:true}).groups,[{alternatives:[[0],[1]]}]);
assert.deepEqual(reviewMemoryConflicts(['[fact] city = A','[fact] City = B'],{enabled:true}).groups,[]);
assert.deepEqual(reviewMemoryConflicts(['[fact] كتاب = الف','[fact] کتاب = الف'],{enabled:true}).groups,[]);

assert.deepEqual(reviewMemoryConflicts(['[fact] برنامهریزی = الف','[fact] برنامه‌ریزی = ب'],{enabled:true}).groups,[{alternatives:[[0],[1]]}]);
assert.deepEqual(reviewMemoryConflicts(['[fact] برنامه‌ریزی = الف','[fact] برنامهریزی = الف'],{enabled:true}).groups,[]);

assert.deepEqual(reviewMemoryConflicts(['[fact] برنامه‍ریزی = الف','[fact] برنامهریزی = ب'],{enabled:true}).groups,[{alternatives:[[0],[1]]}]);
