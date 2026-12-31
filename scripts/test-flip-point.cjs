// Independent shortest-path oracle. For each lock mask and priority, search from every winning grid in both directions.
const assert=require('node:assert/strict'),fs=require('fs');
const s=fs.readFileSync('public/merikation-entry/start/index.html','utf8').split('<script>')[1].split('</script>')[0];
new Function(s);
eval(s.slice(s.indexOf('function calculate('),s.indexOf('function add('))+s.slice(s.indexOf('function flipPlan'),s.indexOf('const flipCopy')));
let count=0;
for(let w=-1;w<3;w++)for(let mask=0;mask<8;mask++){
 const flags=[0,1,2].map(i=>!!(mask&(1<<i)));
 const margin=new Int16Array(15625),all=[];
 for(let n=0;n<15625;n++){
  const a=Array.from({length:6},(_,i)=>1+Math.floor(n/5**i)%5);
  all.push(a);margin[n]=[0,1,2].reduce((z,r)=>z+(a[2*r]-a[2*r+1])*(w===r?2:1),0)
 }
 const nearest=[-1,1].map(sign=>{
  const d=new Int16Array(15625).fill(-1),q=[];
  for(let n=0;n<d.length;n++)if(sign*margin[n]>0){d[n]=0;q.push(n)}
  for(let i=0;i<q.length;i++){
   const n=q[i];
   for(let j=0;j<6;j++)if(!flags[j>>1])for(const delta of [-1,1]){
    const v=all[n][j]+delta,m=n+delta*5**j;
    if(v>=1&&v<=5&&d[m]===-1){d[m]=d[n]+1;q.push(m)}
   }
  }
  return d
 });
 for(let n=0;n<15625;n++){
  const goal=margin[n]===0?Math.min(...nearest.map(a=>a[n]<0?100:a[n])):nearest[margin[n]>0?0:1][n];
  let trial=all[n].slice(),plan=flipPlan(trial,w,flags);
  assert.equal(plan.length,goal===100||goal===-1?0:goal);
  for(const {i,delta} of plan){trial[i]+=delta;assert(!flags[i>>1]&&trial[i]>=1&&trial[i]<=5)}
  if(plan.length){const [a,b]=calculate(trial,w).total;assert(a!==b&&Math.sign(a-b)!==Math.sign(margin[n]))}
  // Exhaustively try every replacement, independently of the threshold formula.
  const paths=singlePaths(all[n],w,flags);
  let expected=0;
  for(let i=0;i<6;i++){
   if(flags[i>>1])continue;
   for(const direction of [-1,1]){
    for(let to=all[n][i]+direction;to>=1&&to<=5;to+=direction){
     const after=margin[n]+(to-all[n][i])*(i%2?-1:1)*((i>>1)===w?2:1);
     if(!after||Math.sign(after)===Math.sign(margin[n]))continue;
     expected++;
     assert(paths.some(p=>p.i===i&&p.to===to&&p.delta===direction&&p.cost===Math.abs(to-all[n][i])));
     break;
    }
   }
  }
  assert.equal(paths.length,expected);
  assert(paths.every((p,i)=>!i||paths[i-1].cost<=p.cost));
  count++;
 }
}
assert.equal(count,500000);console.log("PASS",count,"Flip Point cases")

// Independently enumerate offsets, including invalid boundary moves and locks.
eval(s.slice(s.indexOf('function sensitivity('),s.indexOf('function showSensitivity(')));
let tested=0;
for(let w=-1;w<3;w++)for(let mask=0;mask<8;mask++)for(let seed=0;seed<64;seed++){
 const fixed=[0,1,2].map(i=>!!(mask&(1<<i)));
 const v=Array.from({length:6},(_,i)=>seed===0?3:1+(seed*(i+7)+i*i+Math.floor(seed/(i+1)))%5);
 const diff=t=>t.reduce((a,x,i)=>a+x*(i%2?-1:1)*((i>>1)===w?2:1),0);
 const start=Math.sign(diff(v)),expected=[0,0,0];
 let rank=Infinity;
 for(let code=0;code<729;code++){
  let num=code,cost=0,t=[];
  for(let i=0;i<6;i++){
   const d=num%3-1;num=Math.floor(num/3);
   if((d&&fixed[i>>1])||v[i]+d<1||v[i]+d>5)break;
   t.push(v[i]+d);cost+=Math.abs(d);
  }
  if(t.length!==6)continue;
  const sign=Math.sign(diff(t));
  expected[sign===0?2:sign>0?0:1]++;
  if(sign!==start)rank=Math.min(rank,cost+(sign===0?10:0));
 }
 const {counts,steps,status}=sensitivity(v,w,fixed);
 assert.deepEqual(counts,expected);
 assert.equal(status,mask===7?4:!start?3:rank===Infinity?2:rank>=10?1:0);
 if(!steps)assert.equal(rank,Infinity);
 else{
  const t=v.slice();
  for(const {i,delta} of steps){
   assert(!fixed[i>>1]&&Math.abs(delta)===1&&t[i]===v[i]);t[i]+=delta;
   assert(t[i]>=1&&t[i]<=5);
  }
  assert.notEqual(Math.sign(diff(t)),start);
  assert.equal(steps.length+(diff(t)===0?10:0),rank);
 }
 tested++;
}
console.log('PASS',tested,'bounded sensitivity grids');

// Independently enumerate all per-option increases for 3, 4 and 5 contenders.
let rankings=0;
for(let size=3;size<=5;size++)for(let seed=0;seed<32;seed++)for(let weight=-1;weight<3;weight++)for(let mask=0;mask<8;mask++){
 const locked=[1,2,4].map(bit=>!!(mask&bit));
 const matrix=Array.from({length:size},(_,j)=>Array.from({length:3},(_,k)=>1+(seed===0?2:(seed*(j+3)+k*k+seed*k+j*j)%5)));
 const score=a=>a[0]+a[1]+a[2]+(weight<0?0:a[weight]);
 const totals=matrix.map(score);
 const sorted=rankChoices(matrix,weight,locked);
 assert.deepEqual(sorted.map(r=>r.total),totals.slice().sort((x,y)=>y-x));
 for(const {id,rank,next,projected} of sorted){
  const v=matrix[id],rival=Math.max(...totals.filter((_,k)=>k!==id));
  assert.equal(rank,1+totals.filter(n=>n>totals[id]).length);
  let min=Infinity;
  for(let a=v[0];a<=5;a++)for(let b=v[1];b<=5;b++)for(let c=v[2];c<=5;c++){
   const attempt=[a,b,c];
   if(attempt.some((n,k)=>locked[k]&&n!==v[k])||score(attempt)<=rival)continue;
   min=Math.min(min,a+b+c-v[0]-v[1]-v[2]);
  }
  if(!next)assert.equal(min,Infinity);
  else{
   assert(next.every((n,k)=>n<=5&&n>=v[k]&&(!locked[k]||n===v[k])));
   assert.equal(next.reduce((sum,n,k)=>sum+n-v[k],0),min);
   assert.equal(score(next),projected);assert(projected>rival);
  }
 }
 rankings++;
}
console.log('PASS',rankings,'multi-option rankings');
