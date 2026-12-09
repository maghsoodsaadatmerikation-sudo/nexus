#!/usr/bin/env python3
"""Independent, fast Chromium witness for server-owned model reply receipts.

Synthetic gateway only; no remote provider calls, credentials or deployment.
The general Studio E2E suite remains bounded by a separate 60-second witness.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

WITNESS=r"""
window.addEventListener('load',async()=>{
 const $=id=>document.getElementById(id),checks=[];
 const assert=(pass,name)=>{if(!pass)throw Error(name);checks.push(name)};
 const fill=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
 const change=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new Event('change',{bubbles:true}))};
 const wait=async fn=>{for(let i=0;i<250;i++){if(fn())return;await new Promise(r=>setTimeout(r,15))}throw Error('wait-timeout')};
 const snapshot=()=>NexusStudioUI.snapshot();
 const selected=()=>snapshot().projects.find(p=>p.id===NexusStudioUI.selection().projectId)
   ?.threads.find(t=>t.id===NexusStudioUI.selection().threadId);
 const rid='e'.repeat(64),model='reviewed-synthetic-route',
       legacyId='d'.repeat(64),legacyModel='legacy-synthetic-route';
 const historical=__HISTORICAL_CLIENT__;
 let receiptCapable=true,replyCase='wrong-slot',calls=0;
 window.confirm=()=>true;
 window.fetch=async(url,options={})=>{
   const address=String(url);
   if(address.endsWith('/studio-api/status'))return Response.json({
    configured:true,configuration_id:receiptCapable?rid:legacyId,
    model:receiptCapable?model:legacyModel,provider_host:'review.invalid',
    ...(receiptCapable?{reply_receipt_version:1}:{}),authority:'none'
   });
   assert(address.endsWith('/studio-api/respond')&&options.method==='POST',
    'receipt-test-never-contacts-other-endpoints');
   const request=JSON.parse(options.body);
   assert(request.consent===true&&
    request.configuration_id===(receiptCapable?rid:legacyId),
    'approved-request-binds-frozen-configuration');
   calls++;
   const result={text:'Reviewed model answer',
     model:receiptCapable?model:legacyModel,origin:'model',authority:'none'};
   if(replyCase==='wrong-slot')Object.assign(result,{model_slot:'secondary',configuration_id:rid});
   if(replyCase==='wrong-id')Object.assign(result,{model_slot:'primary',configuration_id:'f'.repeat(64)});
   if(replyCase==='partial')Object.assign(result,{model_slot:'primary'});
   if(replyCase==='valid'||replyCase==='false-proof')Object.assign(result,{model_slot:'primary',configuration_id:rid,
     independent_verification:replyCase==='false-proof',semantic_review_performed:false});
   if(replyCase==='old-v1')Object.assign(result,{model_slot:'primary',configuration_id:rid});
   return Response.json(result);
 };
 try{
   fill('project-title','Synthetic receipt project');$('new-project').click();
   $('new-thread').click();
   assert(Boolean(selected()),'synthetic-conversation-started');
   fill('gateway','https://reviewed-route.invalid');fill('gateway-token','synthetic-tab-token');
   change('studio-compose-mode','model');$('studio-compose-model-check').click();
   await wait(()=>NexusStudioUI.modelAvailability().model===model);
   assert(NexusStudioUI.modelAvailability().configured,'v1-model-catalog-checked');
   const submit=async()=>{
    fill('message','Confirm the selected route');
    $('prepare').click();
    assert(!$('request-review').hidden&&!$('consent'),
     'exact-review-and-new-consent-required');

    $('send-model').click();
    await wait(()=>$('request-review').hidden);
   };
   const before=JSON.stringify(snapshot());
   await submit();
   assert(JSON.stringify(snapshot())===before&&$('message').value==='Confirm the selected route'&&calls===1,
    'wrong-slot-rejected-with-draft-preserved');
   assert($('status').textContent.includes('did not match the model or configuration')&&
    $('status').textContent.includes('Nothing was added'),
    'wrong-route-error-is-actionable-in-English');
   replyCase='wrong-id';await submit();
   assert(JSON.stringify(snapshot())===before&&calls===2,'stale-config-rejected-without-committing');
   change('language','fa');
   replyCase='partial';await submit();
   assert(JSON.stringify(snapshot())===before&&calls===3,'partial-v1-receipt-rejected');
   assert($('status').textContent.includes('مطابقت نداشت')&&$('status').textContent.includes('چیزی به گفتگو اضافه نشد'),
    'wrong-route-error-is-actionable-in-Persian');
   change('language','en');
   replyCase='missing';await submit();
   assert(JSON.stringify(snapshot())===before&&calls===4,'missing-v1-receipt-rejected');
   if(!historical){
    replyCase='false-proof';await submit();
    assert(JSON.stringify(snapshot())===before&&calls===5,'unsupported-verification-rejected');
   }
   replyCase='valid';await submit();
   await wait(()=>selected()?.nodes.some(n=>n.model_receipt?.configuration_id===rid));
   const answer=NexusStudio.path(selected()).at(-1);
   assert(answer.model_receipt?.model_slot==='primary'&&answer.model_receipt?.model===model&&
     answer.model_receipt?.configuration_id===rid&&calls===(historical?5:6),
     'correct-route-receipt-is-preserved');
   assert($('messages').textContent.includes(model+' (primary)')&&
      !$('messages').textContent.includes('synthetic-tab-token'),
      'accepted-origin-label-is-visible-without-gateway-credential');
   if(!historical){
    assert($('messages').textContent.includes('Not independently verified'),
       'visible-unverified-content-label');
    change('language','fa');
    assert($('messages').textContent.includes('بدون تأیید مستقل'),'persian-unverified-content-label');
    change('language','en');
    replyCase='old-v1';await submit();
    assert(NexusStudio.path(selected()).at(-1).model_receipt?.configuration_id===rid&&calls===7,
      'new-client-accepts-old-v1-gateway');
   }else{
    assert(answer.model_receipt?.configuration_id===rid,'old-client-accepts-new-gateway-fields');
   }
   assert(!JSON.stringify(snapshot()).includes('synthetic-tab-token'),
      'gateway-credential-is-not-archived');
   receiptCapable=false;replyCase='missing';
   $('studio-compose-model-check').click();
   await wait(()=>NexusStudioUI.modelAvailability().model===legacyModel);
   await submit();
   await wait(()=>NexusStudio.path(selected()).at(-1)?.text==='Reviewed model answer');
   const last=NexusStudio.path(selected()).at(-1);
   assert(!last.model_receipt&&calls===(historical?6:8),'legacy-unattributed-reply-is-not-falsely-verified');
   $('nexus-browser-result').textContent=JSON.stringify({
      status:'PASS',checks,width:innerWidth,provider_requests:0,authority:'none'});
 }catch(error){
   $('nexus-browser-result').textContent=JSON.stringify({
      status:'FAIL',reason:error.message,checks,authority:'none'});
 }
});
"""

def main():
 root=Path(__file__).resolve().parents[1]
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--historical-client',type=Path)
 args=parser.parse_args()
 browser=next((shutil.which(n) for n in ('chromium','google-chrome') if shutil.which(n)),None)
 if not browser:raise RuntimeError('real Chromium required')
 historical=args.historical_client is not None
 source=args.historical_client if historical else root/'web/studio.html'
 witness=WITNESS.replace('__HISTORICAL_CLIENT__','true' if historical else 'false')
 html=source.read_text().replace(
     '</body>','<pre hidden id="nexus-browser-result"></pre><script>'+witness+'</script></body>')
 reports=[]
 with tempfile.TemporaryDirectory(prefix='nexus-model-receipt-browser-') as td:
  page=Path(td)/'index.html';page.write_text(html)
  for label,dimensions in [('narrow','420,900'),('wide','1280,900')]:
   run=subprocess.run(['node',str(root/'scripts/workspace-browser-runner.mjs'),
       browser,page.as_uri(),str(Path(td)/label),dimensions,'60000','30000'],
       capture_output=True,text=True,timeout=130)
   if run.returncode:raise RuntimeError('receipt-browser-witness-failed-'+run.stderr[-1200:])
   report=json.loads(run.stdout)
   if report.get('status')!='PASS' or len(report.get('checks',[]))<12:
    raise RuntimeError(json.dumps(report))
   reports.append({'layout':label,**report})
 print(json.dumps({'status':'PASS','reports':reports}))

if __name__=='__main__':main()
