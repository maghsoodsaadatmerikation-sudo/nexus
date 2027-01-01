#!/usr/bin/env node
// Run with Playwright available and NEXUS_PWA_CHROME pointing to Chromium.
// Both the official static origin and the gateway are intercepted locally.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const site = 'https://nexus-studio-merikation.onrender.com';
const gateway = 'https://nexus-studio-connections.onrender.com';
const model = 'fixture/model:free';
const configuration = 'a'.repeat(64);
const root = path.resolve(__dirname, '../public/studio');

// A held status response makes the startup race deterministic at every size.
async function startupRouteRegression(browser, language, width) {
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 let releaseStatus, submissions=0, remaining=8;
 let held=new Promise(resolve=>{releaseStatus=resolve});
 try {
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===site&&request.method()==='GET')return route.fulfill({path:path.join(root,url.pathname==='/'?'index.html':url.pathname)});
   if(url.origin!==gateway)return route.abort();
   const headers={'access-control-allow-origin':site,'access-control-allow-headers':'content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(url.pathname==='/studio-api/public/status'){
    assert.equal(request.postData(),null);await held;
    return route.fulfill({headers,json:{configured:true,authority:'none',slot:'primary',model,
     provider_host:'openrouter.ai',configuration_id:configuration,reply_receipt_version:1,
     max_input_bytes:8192,max_output_tokens:512,max_messages:9,remaining_process_attempts:remaining,
     provider_cooldown_seconds:0,retry_after_seconds:0}});
   }
   if(url.pathname==='/studio-api/public/respond'&&request.method()==='POST'){
    submissions++;
    return route.fulfill({headers,json:{origin:'model',authority:'none',model,model_slot:'primary',
     configuration_id:configuration,text:language==='fa'?'پاسخ آزمایشی':'Synthetic answer',truncated:false}});
   }
   return route.abort();
  });
  const page=await context.newPage();
  await page.goto(site+'/#lang='+language+'&tool=conversation-card',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.classList.contains('studio-public-ready')&&window.NexusStudioUI?.publicChatState().checking);
  assert.ok(await page.locator('#studio-public-boot').isHidden());
  assert.ok(await page.locator('#nexus-zen-bar').isVisible());
  for(const id of ['projects-card','vault-card','studio-language-settings','studio-model-settings','storage-center'])
   assert.ok(await page.locator('#'+id).isHidden(),'default chat exposes '+id);
  assert.ok(await page.locator('nav.tool-nav').isHidden());
  const draft=page.locator('#message'),send=page.locator('#studio-compose-send'),mode=page.locator('#studio-compose-mode');
  const prompt=language==='fa'?'این یک پیش‌نویس فرضی است':'This is a fictional draft';
  await draft.fill(prompt);
  assert.equal(await mode.inputValue(),'model');
  assert.ok(await mode.locator('option[value=guide]').evaluate(el=>el.hidden));
  assert.ok(await send.isDisabled());
  await draft.press('Enter');
  assert.equal(await draft.inputValue(),prompt);
  assert.equal(await page.locator('#messages .message').count(),0);
  assert.equal(submissions,0);
  // A deliberate offline selection stays offline even when the status arrives.
  const plus=page.locator('#studio-compose-actions > summary'),local=page.locator('#studio-compose-local-guide');
  await plus.click();await local.click();
  assert.equal(await mode.inputValue(),'guide');
  assert.equal(await draft.inputValue(),prompt);
  releaseStatus();
  await page.waitForFunction(()=>NexusStudioUI.publicChatState().ready);
  assert.equal(await mode.inputValue(),'guide');
  assert.equal(await draft.inputValue(),prompt);
  assert.equal(submissions,0);
  await plus.click();await local.click();
  assert.equal(await mode.inputValue(),'model');
  assert.equal(await draft.inputValue(),prompt);
  assert.equal(submissions,0);
  await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('#messages .message').length===2);
  assert.equal(submissions,1);
  // A review opened against an earlier status must wait for the in-flight check.
  await draft.fill(prompt+' 2');
  await page.locator('#prepare').evaluate(button=>button.click());
  const approval=page.locator('#send-model');
  await approval.waitFor({state:'visible'});
  assert.ok(await approval.isEnabled());
  remaining=0;
  held=new Promise(resolve=>{releaseStatus=resolve});
  await page.evaluate(()=>{void NexusStudioUI.checkPublicChat()});
  assert.ok(await approval.isDisabled(),'old quota must not allow sending during a status check');
  await approval.evaluate(button=>button.dispatchEvent(new Event('click')));
  assert.equal(await page.evaluate(()=>NexusStudioUI.uiStatus().answering),false);
  releaseStatus();
  await page.waitForFunction(()=>!NexusStudioUI.publicChatState().checking);
  assert.ok(await approval.isDisabled());
  assert.ok(await page.locator('#request-review').isHidden());
  assert.equal(await draft.inputValue(),prompt+' 2');
  remaining=8;
  await page.locator('#studio-answer-recover').click();
  await page.waitForFunction(()=>NexusStudioUI.publicChatState().ready);
  assert.ok(await approval.isDisabled(),'quota recovery must not reactivate the previous approval');
  await page.locator('#studio-answer-recover').click();
  await approval.waitFor({state:'visible'});
  assert.ok(await approval.isEnabled());
  assert.equal(submissions,1,'replenishment must not send the pending review');
  assert.equal(await draft.inputValue(),prompt+' 2');
  console.log('PASS startup routing '+language+' '+width);
 } finally {releaseStatus();await context.close()}
}

// A missing UI bundle must never expose the complex, partially initialized workspace.
async function blockedComposerRegression(browser) {
 const context=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
 let statusRequests=0;
 try {
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===gateway){statusRequests++;return route.abort()}
   if(url.origin!==site||request.method()!=='GET'||url.pathname==='/studio-composer-ui.js')return route.abort();
   return route.fulfill({path:path.join(root,url.pathname==='/'?'index.html':url.pathname)});
  });
  const page=await context.newPage();
  await page.goto(site,{waitUntil:'domcontentloaded'});
  assert.ok(await page.locator('#studio-public-boot').isVisible());
  assert.match(await page.locator('#studio-public-boot-status').textContent(),/did not finish loading/);
  assert.ok(await page.locator('#studio-public-boot-retry').isVisible());
  assert.ok(await page.locator('body>main').isHidden());
  assert.ok(await page.locator('#projects-card').isHidden());
  assert.ok(await page.locator('#studio-model-settings').isHidden());
  assert.equal(statusRequests,0);
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('studio-public-ready')),false);
  console.log('PASS missing composer keeps public entry minimal without provider traffic');
 } finally {await context.close()}
}


async function wordRangeRegression(browser){
 const context=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
 const calls=[];let checks=0;
 try{
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===site&&request.method()==='GET')return route.fulfill({path:path.join(root,url.pathname==='/'?'index.html':url.pathname)});
   if(url.origin!==gateway)return route.abort();
   const headers={'access-control-allow-origin':site,'access-control-allow-headers':'content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(url.pathname==='/studio-api/public/status'){
    checks++;return route.fulfill({headers,json:{configured:true,authority:'none',slot:'primary',model,
    provider_host:'openrouter.ai',configuration_id:configuration,reply_receipt_version:1,
    max_input_bytes:8192,max_output_tokens:512,max_messages:9,remaining_process_attempts:8-calls.length,
    provider_cooldown_seconds:0,retry_after_seconds:0}});
   }
   if(url.pathname==='/studio-api/public/respond'&&request.method()==='POST'){
    calls.push(request.postDataJSON());
    const min=calls.length===1?5:3,max=calls.length===1?6:3;
    return route.fulfill({headers,json:{origin:'model',authority:'none',model,model_slot:'primary',
     configuration_id:configuration,text:'Rain touches glass.',truncated:false,
     word_count_check:{method:'whitespace-v1',requested_min:min,requested_max:max,actual:3,
      status:calls.length===1?'below_minimum':'within_range'}}});
   }
   return route.abort();
  });
  const page=await context.newPage();
  await page.goto(site+'/#lang=en',{waitUntil:'domcontentloaded'});
  const draft=page.locator('#message'),send=page.locator('#studio-compose-send');
  const mode=page.locator('#studio-compose-mode');
  assert.equal(await mode.inputValue(),'guide');
  await draft.fill('Write 5–6 words about rain.');
  assert.equal(checks,0,'local English entry must not probe the gateway');
  await mode.selectOption('model');
  await page.waitForFunction(()=>window.NexusStudioUI?.publicChatState().ready);
  assert.equal(checks,1);
  assert.equal(calls.length,0);
  assert.equal(await draft.inputValue(),'Write 5–6 words about rain.');
  await send.click();
  const note=page.locator('[data-reply-word-count-mismatch]');
  await note.waitFor({state:'visible'});
  assert.match(await note.textContent(),/Word count: 3; requested 5–6/);
  assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().at(-1).text),'Rain touches glass.');
  assert.equal(calls.length,1);
  assert.ok(calls[0].messages.at(-1).content.includes('follow explicit word counts and formats'));
  await draft.fill('Write exactly 3 words about rain.');await send.click();
  await page.waitForFunction(()=>NexusStudioUI.activePath().length===4);
  assert.equal(await note.count(),1);
  assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().at(-1).text),'Rain touches glass.');
  assert.equal(calls.length,2);
  console.log('PASS public word count mismatch preserves answer and makes no retry');
 }finally{await context.close()}
}

async function main() {
  const browser = await chromium.launch({executablePath: process.env.NEXUS_PWA_CHROME});
  try {
    await blockedComposerRegression(browser);
    await wordRangeRegression(browser);
    for(const language of ['en','fa'])for(const width of [420,1280])
     await startupRouteRegression(browser,language,width);
    const context = await browser.newContext({...devices['Pixel 7'], serviceWorkers:'block'});
    const calls = [];
    let truncated = false;
    let warming = true, reply = 'پاسخ آزمایشی در گفتگو';
    let configured = false, reject = false, authLeaked = false, remaining = 8, cooldown = 0;
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === site && request.method() === 'GET') {
        return route.fulfill({path:path.join(root, url.pathname === '/' ? 'index.html' : url.pathname)});
      }
      if (url.origin !== gateway) return route.abort();
      const headers = {'access-control-allow-origin':site, 'access-control-allow-headers':'content-type',
        'access-control-allow-methods':'GET, POST, OPTIONS'};
      if (request.method() === 'OPTIONS') return route.fulfill({status:204, headers});
      const actualHeaders = await request.allHeaders();
      authLeaked ||= Boolean(actualHeaders.authorization || actualHeaders.cookie);
      if (url.pathname === '/studio-api/public/status') {
        calls.push({type:'status', body:request.postData()});
        if (warming) {
          warming = false;
          return route.fulfill({headers, status:503, body:'Starting'});
        }
        return route.fulfill({headers, json:{configured, authority:'none', slot:'primary', model,
          provider_host:'openrouter.ai', configuration_id:configuration, reply_receipt_version:1,
          max_input_bytes:8192, max_output_tokens:512, max_messages:9,
          remaining_process_attempts:configured ? remaining : 0,
          retry_after_seconds:configured && remaining === 0 ? 3600 : 0,
          provider_cooldown_seconds:configured ? cooldown : 0}});
      }
      if (url.pathname === '/studio-api/public/respond' && request.method() === 'POST') {
        calls.push({type:'send', body:request.postDataJSON()});
        return route.fulfill({headers, status:reject ? 503 : 200, json:reject ? {} : {
          origin:'model', authority:'none', model, model_slot:'primary', configuration_id:configuration,
          text:reply, truncated
        }});
      }
      return route.abort();
    });

    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('nexus-studio-interface-language', 'fa'));
    const id = name => page.locator('#'+name);
    const localStatus = () => page.evaluate(() => NexusStudioUI.modelAvailability().kind);
    const sent = () => calls.filter(call => call.type === 'send').map(call => call.body);
    const draft = id('message');
    const send = id('studio-compose-send');
    const review = id('request-review');
    const open = async () => {
      const probe = page.waitForResponse(gateway+'/studio-api/public/status');
      await page.goto(site);
      await probe;
    };
    await open();
    await draft.fill('پیش‌نویس هنگام بیدارشدن سرور');
    assert.equal(await id('studio-compose-mode').inputValue(), 'model');
    assert.ok(await id('studio-compose-mode').locator('option[value=guide]').evaluate(el=>el.hidden));
    assert.ok(await send.isDisabled());
    await draft.press('Enter');
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام بیدارشدن سرور');
    assert.equal(await page.locator('#messages .message').count(), 0);
    assert.equal(sent().length,0);
    await draft.fill('');
    await id('pilot-compare').tap();
    const modal=page.locator('dialog.pilot-dialog');
    assert.ok(await modal.evaluate(d=>d.scrollWidth<=d.clientWidth));
    await id('pilot-example').tap();
    assert.match(await id('pilot-comparison-result').textContent(),/16.*15.*رتبه‌بندی/);
    await modal.locator('select').last().selectOption('-1');
    assert.match(await id('pilot-comparison-result').textContent(),/11.*12/);
    assert.match(await id('pilot-comparison-sensitivity').textContent(),/فایده/);
    await modal.getByRole('button',{name:'بستن'}).tap();
    await modal.waitFor({state:'detached'});
    await id('pilot-compare').tap();
    assert.equal(await modal.locator('input').first().inputValue(),'');
    await modal.locator('input').first().fill('آزمایش خصوصی');
    assert.ok(await id('pilot-example').isHidden());
    const scores=modal.locator('select');
    await scores.nth(0).selectOption('5');
    await scores.nth(3).selectOption('5');
    await scores.last().selectOption('0');
    assert.match(await id('pilot-comparison-result').textContent(),/رتبه‌بندی/);
    await modal.getByRole('button',{name:'بستن'}).tap();
    await modal.waitFor({state:'detached'});
    assert.equal(sent().length,0);
    assert.equal(await draft.inputValue(),'');
    await draft.fill('پیش‌نویس هنگام راه‌اندازی');
    await page.waitForFunction(() => !document.querySelector('#studio-public-first-run-check').disabled);
    assert.deepEqual(calls, Array(2).fill({type:'status', body:null}));
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام راه‌اندازی');
    assert.equal(await localStatus(), 'gateway');
    assert.equal(await id('studio-compose-mode').inputValue(), 'model');
    await send.tap();
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام راه‌اندازی');
    assert.equal(await page.locator('#messages .message').count(),0);
    assert.equal(sent().length, 0);

    const firstRun = id('studio-public-first-run');
    const firstRunCheck = id('studio-public-first-run-check');
    await firstRun.waitFor({state:'visible'});
    await page.waitForFunction(() => document.querySelector('#studio-public-first-run')?.textContent.includes('گفتگوی آنلاین فعال نیست'));
    await draft.fill('پیش‌نویس هنگام بررسی اتصال');
    const statusCheck = page.waitForResponse(gateway+'/studio-api/public/status');
    await firstRunCheck.tap();
    await statusCheck;
    await page.waitForFunction(() => !document.querySelector('#studio-public-first-run-check').disabled);
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام بررسی اتصال');
    assert.equal(sent().length, 0, 'disabled-route status checks never send the draft');
    configured = true;
    const enabledCheck = page.waitForResponse(gateway+'/studio-api/public/status');
    await firstRunCheck.tap();
    await enabledCheck;
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().kind === 'public');
    await firstRun.waitFor({state:'hidden'});
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام بررسی اتصال');
    assert.equal(sent().length, 0, 'new configuration never sends the retained draft');
    assert.equal(await id('studio-compose-mode').inputValue(),'model');
    assert.equal(sent().length,0,'model readiness is never a submission');
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام بررسی اتصال');
    await id('public-send-disclosure').waitFor({state:'visible'});
    assert.match(await id('public-send-disclosure').textContent(), /OpenRouter/);
    cooldown = 3600;
    await open();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().kind === 'public' &&
      NexusStudioUI.modelAvailability().providerCooldownSeconds === 3600);
    assert.equal(await id('studio-compose-mode').inputValue(), 'model');
    await firstRun.waitFor({state:'visible'});
    assert.ok(await id('studio-public-local-option').isVisible());
    assert.ok(await id('public-send-disclosure').isVisible());
    await draft.fill('پیش‌نویس هنگام محدودیت موقت');
    await send.tap();
    assert.equal(sent().length, 0, 'cooldown must prevent sending despite remaining attempts');
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام محدودیت موقت');
    cooldown = 0;
    await firstRunCheck.tap();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().remainingRequests === 8);
    assert.equal(sent().length, 0, 'cooldown recovery never replays a draft');
    assert.equal(await draft.inputValue(), 'پیش‌نویس هنگام محدودیت موقت');
    remaining = 0;
    await open();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().remainingRequests === 0);
    assert.equal(await id('studio-compose-mode').inputValue(), 'model', 'an exhausted route must not silently switch to the guide');
    await firstRun.waitFor({state:'visible'});
    await draft.fill('پیش‌نویس در انتظار سهمیه');
    assert.match(await firstRun.textContent(), /به وقت دستگاه/);
    await id('studio-free-examples').tap();
    assert.match(await modal.textContent(),/این ماه/);
    await modal.locator('select').selectOption('week');
    assert.match(await modal.textContent(),/مکث/);
    assert.equal(await modal.locator('a').getAttribute('href'),'https://merikation-ai.onrender.com/fa/examples/#week');
    await modal.getByRole('button',{name:'بستن'}).tap();
    await modal.waitFor({state:'detached'});
    assert.equal(await draft.inputValue(),'پیش‌نویس در انتظار سهمیه');
    assert.equal(sent().length,0);
    const localOption = id('studio-public-local-option');
    await localOption.tap();
    await id('device-model-card').waitFor({state:'visible'});
    await page.locator('#device-model-card .studio-return-to-message').tap();
    assert.equal(await draft.inputValue(), 'پیش‌نویس در انتظار سهمیه');
    assert.equal(sent().length, 0, 'opening device settings must not submit a draft');
    await id('studio-compose-actions').locator(':scope > summary').tap();
    await id('studio-compose-local-guide').tap();
    assert.equal(await id('studio-compose-mode').inputValue(),'guide');
    assert.equal(await draft.inputValue(),'پیش‌نویس در انتظار سهمیه');
    assert.equal(sent().length,0);
    configured = false;
    await firstRunCheck.tap();
    await page.waitForFunction(() => !NexusStudioUI.modelAvailability().configured);
    assert.equal(await draft.inputValue(), 'پیش‌نویس در انتظار سهمیه');
    configured = true;
    remaining = 8;
    await firstRunCheck.tap();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().remainingRequests === 8);
    assert.equal(await id('studio-compose-mode').inputValue(), 'guide');
    assert.ok(await id('public-send-disclosure').isHidden());
    assert.equal(await draft.inputValue(), 'پیش‌نویس در انتظار سهمیه');
    await open();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().kind === 'public');
    assert.equal(sent().length, 0);
    assert.ok(calls.every(call => call.body === null));
    await id('studio-compose-actions').locator(':scope > summary').tap();
    await id('studio-compose-local-guide').tap();
    assert.equal(await id('studio-compose-mode').inputValue(),'guide');
    await draft.fill('پیش‌نویس خصوصی همین گفتگو');
    await send.tap();
    await page.waitForFunction(() => document.querySelectorAll('#messages .message').length === 2);
    await id('studio-compose-mode').selectOption('model');
    truncated = true;
    const first = 'سلام، می‌توانی کمک کنی؟';
    await draft.fill(first);
    assert.equal(await send.textContent(),'ارسال');
    assert.match(await id('studio-compose-mode').locator('option:checked').textContent(),/OpenRouter/);
    await send.tap();
    assert.equal(await review.isVisible(),false);
    await page.waitForFunction(() => document.querySelectorAll('#messages .message').length === 4);
    assert.equal(sent()[0].messages.length,1);
    assert.ok(sent()[0].messages[0].content.endsWith(first));
    assert.match(sent()[0].messages[0].content,/یکدستی خط فارسی/);
    assert.match(await id('messages').textContent(), /پاسخ آزمایشی در گفتگو/);
    assert.equal(await page.locator('[data-reply-incomplete]').count(),1);
    assert.match(await page.locator('[data-reply-incomplete]').textContent(),/پاسخ ناقص/);
    assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().at(-1).model_truncated),true);
    assert.equal(await draft.inputValue(), '');
    assert.equal(await page.locator('#messages .assistant .body p').last().getAttribute('dir'),'auto');

    truncated = false;
    const resume=page.locator('[data-continue-answer]');
    await resume.tap();
    assert.equal(await draft.inputValue(),'ادامه بده');
    assert.equal(sent().length,1);
    assert.ok(await resume.isDisabled());
    await draft.fill('');
    await page.locator('#messages .assistant .chat-answer-more summary').last().tap();
    await page.locator('[data-pilot-rate]').last().tap();
    const ratings=modal.locator('select');
    await ratings.nth(0).selectOption('partial');
    await ratings.nth(1).selectOption('mixed');
    await ratings.nth(2).selectOption('skip');
    const downloading=page.waitForEvent('download');
    await modal.getByRole('button',{name:'دانلود ارزیابی'}).tap();
    const feedback=await downloading;
    assert.deepEqual(JSON.parse(require('node:fs').readFileSync(await feedback.path(),'utf8')),
      {schema:'merikation.pilot.v1',source:'model',outcome:'partial',quality:'mixed',visit:'skip'});
    await feedback.delete();
    await modal.getByRole('button',{name:'بستن'}).tap();
    await modal.waitFor({state:'detached'});
    assert.equal(sent().length,1);
    const followup = 'ادامهٔ همان گفتگو';
    await draft.fill(followup);
    await send.tap();
    await page.waitForFunction(() => document.querySelectorAll('#messages .message').length === 6);
    assert.deepEqual(sent()[1].messages.map(turn => turn.content.split('\n\n').at(-1)),
      [first, 'پاسخ آزمایشی در گفتگو', followup]);

    await draft.fill('github_pat_'+'A'.repeat(40));
    await send.tap();
    await id('studio-credential-warning').waitFor({state:'visible'});
    assert.equal(await id('send-model').isEnabled(), false);
    assert.equal(sent().length, 2);

    await draft.fill('لطفاً این پیام را مرور کن');
    await page.evaluate(() => {
      if (!NexusStudioUI.stageChatContext('fixture.txt', 'Local attachment')) {
        throw Error('Could not stage local file fixture');
      }
    });
    await send.tap();
    assert.equal(await review.isVisible(), false);
    assert.equal(sent().length, 2);
    await id('clear-chat-files').evaluate(element => element.click());

    reject = true;
    remaining = 0;
    await draft.fill('پیام باقی‌مانده');
    await send.tap();
    await id('studio-answer-notice').waitFor({state:'visible'});
    assert.equal(sent().length, 3);
    assert.equal(await draft.inputValue(), 'پیام باقی‌مانده');
    assert.equal(await page.locator('#messages .message').count(), 6);
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().remainingRequests === 0);
    const recover = id('studio-answer-recover');
    await recover.waitFor({state:'visible'});
    assert.match(await recover.textContent(), /بررسی دوباره/);
    const failedCheck = page.waitForResponse(gateway+'/studio-api/public/status');
    await recover.tap();
    await failedCheck;
    await page.waitForFunction(() => !document.querySelector('#studio-answer-recover').disabled);
    assert.equal(sent().length, 3, 'an unavailable status check must not send the draft');
    assert.equal(await draft.inputValue(), 'پیام باقی‌مانده');
    reject = false;
    remaining = 2;
    await recover.tap();
    await page.waitForFunction(() => NexusStudioUI.modelAvailability().remainingRequests === 2 &&
      document.querySelector('#studio-answer-recover').textContent.includes('بازبینی'));
    assert.equal(sent().length, 3, 'metadata refresh must not resend a private draft');
    assert.equal(await draft.inputValue(), 'پیام باقی‌مانده');
    await recover.tap();
    await review.waitFor({state:'visible'});
    assert.equal(sent().length, 3, 'review must not dispatch before explicit send');
    await id('send-model').tap();
    await page.waitForFunction(() => document.querySelectorAll('#messages .message').length === 8);
    assert.equal(sent().length, 4);
    assert.equal(await draft.inputValue(), '');
    await id('answer-language').evaluate(el => {
      el.value = 'nl';
      el.dispatchEvent(new Event('change'));
    });
    await id('studio-compose-actions').locator(':scope > summary').tap();
    await page.getByText('بازبینی پیش از ارسال',{exact:true}).tap();
    await id('studio-compose-actions').locator(':scope > summary').tap();
    await draft.fill('Explain tides');
    await send.tap();
    await review.waitFor({state:'visible'});
    const preview = JSON.parse(await id('request-context').textContent());
    assert.match(preview.messages.at(-1).content, /BCP 47\): nl\./);
    assert.equal(sent().length, 4);
    await id('send-model').tap();
    await page.waitForFunction(() => document.querySelectorAll('#messages .message').length === 10);
    assert.deepEqual(sent()[4].messages, preview.messages);
    assert.equal(authLeaked, false);
    assert.ok(sent().every(body => body.consent === true && body.max_output_tokens === 512));
    remaining=8;
    await page.evaluate(()=>localStorage.removeItem('nexus-studio-answer-language'));
    await open();
    await page.waitForFunction(()=>NexusStudioUI.modelAvailability().kind==='public');
    // Captured synthetic live response on 2026-12-22 (#822); must stay quarantined.
    const question='در یک آزمایش فرضی، گروه A از ۲۰ نفر ۱۲ موفقیت و گروه B از ۲۰ نفر ۸ موفقیت داشته است. تفاوت درصد موفقیت را حساب کن و بگو آیا این اعداد به تنهایی علت تفاوت را ثابت می‌کنند؟ در دو جمله توضیح بده.';
    reply='تفاوت درصد موفقیت ۲۰ درصد است (۶۰ درصد در گروه A و ۴۰ درصد در گروه B). این اعداد تنها넓ای انگیزه می‌گذارند و به تنهایی علت Variance را ثابت نمی‌کنند چون نمونه کوچک است و musician تصادفی، سایر عوامل و استرس اندازه‌نشده می‌توانند نقش داشته باشند.';
    await draft.fill(question);
    await send.tap();
    const original=id('studio-original-reply');
    await original.waitFor({state:'visible'});
    assert.equal(await draft.inputValue(),question);
    assert.equal(sent().length,6);
    assert.equal(await page.locator('#messages .message').count(),0);
    await original.locator('summary').tap();
    assert.ok((await original.innerText()).includes(reply));
    reply='نرخ موفقیت گروه A برابر ۶۰ درصد و گروه B برابر ۴۰ درصد است؛ تفاوت ۲۰ واحد درصد است. این اعداد به‌تنهایی علت را ثابت نمی‌کنند. نمونهٔ کد: `const x = "月"`';
    await send.tap();
    await page.waitForFunction(()=>document.querySelectorAll('#messages .message').length===2);
    assert.equal(sent().length,7);
    assert.equal(sent()[6].messages.length,1);
    assert.equal(await original.isVisible(),false);
    assert.equal(await original.locator('div').textContent(),'');
    const accepted=await page.evaluate(()=>NexusStudioUI.activePath());
    const beforeRetry=sent().length;
    reply='نتیجه قطعی نیست و پاسخabc نامعتبر است.';
    await id('regenerate').evaluate(button=>button.click());
    await review.waitFor({state:'visible'});
    await id('send-model').tap();
    await original.waitFor({state:'visible'});
    assert.equal(await original.locator('div').textContent(),reply);
    assert.deepEqual(await page.evaluate(()=>NexusStudioUI.activePath()),accepted);
    assert.equal(await draft.inputValue(),'');
    assert.equal(sent().length,beforeRetry+1);
    await id('studio-answer-recover').tap();
    await review.waitFor({state:'visible'});
    assert.equal(sent().length,beforeRetry+1,'retry must only prepare a new review');
    assert.ok(!(await id('request-context').textContent()).includes(reply));
    await draft.fill('لطفاً سلام را به ژاپنی ترجمه کن');
    reply='به ژاپنی می‌شود こんにちは';
    await send.tap();
    await page.waitForFunction(()=>document.querySelectorAll('#messages .message').length===4);
    assert.ok((await id('messages').textContent()).includes('こんにちは'));
    assert.equal(sent().at(-1).messages[1].content,accepted.at(-1).text);
    // A provider length limit keeps exact text plus a durable, separate marker.
    // Malformed completeness metadata must not commit a reply.
    const beforeLimited=sent().length,questionLimited='یک نمونهٔ کد کوتاه بنویس';
    reply='نمونهٔ پاسخ آزمایشی: const isFin';
    truncated='true';
    await draft.fill(questionLimited);await send.tap();
    await id('studio-answer-notice').waitFor({state:'visible'});
    assert.equal(sent().length,beforeLimited+1);
    assert.equal(await draft.inputValue(),questionLimited);
    assert.equal(await page.locator('#messages .message').count(),4);
    truncated=true;
    await send.tap();
    await page.waitForFunction(()=>document.querySelectorAll('#messages .message').length===6);
    assert.equal(sent().length,beforeLimited+2);
    assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().at(-1).text),reply);
    assert.equal(await page.locator('[data-reply-incomplete]').count(),1);
    assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().slice(0,-1).some(n=>Object.hasOwn(n,'model_truncated'))),false);
    const warning='پاسخ ناقص (به سقف طول رسیده است)';
    // Download the actual UI exports; the warning is in headings, not model text.
    for(const [selector,filename] of [
      ['[data-chat-export]','nexus-answer.html'],['[data-chat-word]','nexus-answer.docx'],
      ['#export-thread','nexus-conversation.md'],['#export-thread-html','nexus-conversation.html'],
      ['#export-thread-word','nexus-conversation.docx']
    ]){
      page.once('dialog',dialog=>dialog.accept());
      const pendingDownload=page.waitForEvent('download');
      await page.locator(selector).last().evaluate(el=>el.click());
      const exported=await pendingDownload;
      assert.equal(exported.suggestedFilename(),filename);
      const bytes=require('node:fs').readFileSync(await exported.path());
      assert.ok(bytes.includes(Buffer.from(warning)),filename+' missing incomplete-answer warning');
      assert.ok(bytes.includes(Buffer.from(reply)),filename+' changed original reply text');
      await exported.delete();
    }
    const pass='synthetic completeness archive 2026';
    await page.evaluate(pass=>{
      document.getElementById('passphrase').value=pass;
      document.getElementById('repeat-passphrase').value=pass;
      document.getElementById('create-vault').click();
    },pass);
    await page.waitForFunction(()=>NexusStudioUI.uiStatus().vaultUnlocked&&!NexusStudioUI.uiStatus().busy);
    await id('save').evaluate(el=>el.click());
    await page.waitForFunction(()=>!NexusStudioUI.uiStatus().dirty&&!NexusStudioUI.uiStatus().busy);
    await id('lock').evaluate(el=>el.click());
    await page.waitForFunction(()=>!NexusStudioUI.uiStatus().vaultUnlocked&&!NexusStudioUI.activePath().length);
    await page.evaluate(pass=>{
      document.getElementById('passphrase').value=pass;document.getElementById('unlock').click();
    },pass);
    await page.waitForFunction(()=>NexusStudioUI.uiStatus().vaultUnlocked&&NexusStudioUI.activePath().length===6);
    assert.equal(await page.locator('[data-reply-incomplete]').textContent(),warning);
    assert.equal(await page.evaluate(()=>NexusStudioUI.activePath().at(-1).text),reply);
    assert.ok(await page.locator('[data-continue-answer]').isHidden());
    assert.equal(sent().length,beforeLimited+2,'reopening must not submit or authorize continuation');
    console.log('PASS incomplete-answer metadata, five exports, encrypted archive reopen and explicit continuation guard');
    console.log('PASS: offline/default route, mobile one-tap and optional review, direct follow-up, credential review, local material isolation, draft recovery and replenished quota');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
