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
