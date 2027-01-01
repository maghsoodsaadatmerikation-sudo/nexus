import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 for width in [320,390,1280]:
  p=b.new_page(viewport={'width':width,'height':750})
  p.set_default_timeout(2000)
  errors=[];sent=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:sent.append(r.url))
  p.context.set_offline(True)
  p.goto(Path('MERIKATION_English_Offline_v16.html').resolve().as_uri())
  assert not errors,errors
  p.click('#grammar');p.click('#send')
  assert 'She does not work on Friday. They are ready. He has an idea.' in p.locator('.assistant').last.inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  for q,v in [('What is 10 plus 2?', 'calculation: 12'),('Now divide by 3','Final value: 4.'),
              ('Mean: 3, 10, 5','Mean: 6'),('Median?','Median: 5'),
              ('2 of 8 vs 3 of 6','25 percentage points'),('Relative change?','100% higher')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text(),q
  p.click('#clear')
  for q,v in [('Text: She have a idea.', 'Ask:'),('Grammar [1]', 'She has an idea.'),('Show notes', 'She have a idea.'),('Grammar: They are ready.', 'No issue found')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#plain');p.click('#send')
  assert 'If the shipment is delayed, we may not use 12 samples before Friday.' in p.locator('.assistant').last.inner_text()
  for q,v in [('Text: The meeting started at noon. Ada is a pilot. Pilot is synonymous with aviator. We may not utilize 12 samples.', 'Ask:'),('When did the meeting begin?', '[1] The meeting started'),('Is Ada an aviator?', 'Yes. Ada'),('Rewrite [4]', 'may not use 12 samples'),('Show notes', 'may not utilize 12 samples')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#linkDemo');p.click('#send')
  assert 'Yes. Kai' in p.locator('.assistant').last.inner_text()
  assert '[1] Kai is a teacher.' in p.locator('.assistant').last.inner_text()
  p.click('#unclear');p.click('#send')
  assert 'Correct [3]' in p.locator('.assistant').last.inner_text()
  for q,v in [('Correct [3]: Lee is a writer.', 'Updated'),('Who is a writer?', 'Lee is a writer.'),('Undo correction', 'Updated'),('Who is a writer?', 'Which name')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#extract');p.click('#send')
  assert 'Ada is a teacher. Ada is a writer.' in p.locator('.assistant').last.inner_text()
  p.click('#writers')
  assert 'Ada is a writer.' in p.locator('.assistant').last.inner_text()
  assert 'Lee' not in p.locator('.assistant').last.inner_text()
  for q,v in [('And Lee?', 'No. Lee is not a writer'),('What do we know about Noor?', 'Noor is a coach.'),('Correct [3]: Noor is a pilot.', 'Updated'),('Is Noor a coach?', 'does not establish')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#team');p.click('#send')
  group=p.locator('.assistant').last.inner_text()
  assert all(t in group for t in ['Ada qualifies','Lee is not a teacher','whether Kai is a volunteer','[5] Kai is a teacher.'])
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#kai')
  assert 'Ada' not in p.locator('.assistant').last.inner_text()
  for q,v in [('Text+: Kai is a volunteer.', 'Ask:'),('Who qualifies as a mentor?', 'Kai qualifies'),('Correct [6]: Kai is not a volunteer.', 'Updated'),('Explain whether Kai qualifies as a mentor.', 'Kai is not a volunteer')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#talk');p.click('#send')
  assert 'Yes. Ada' in p.locator('.assistant').last.inner_text()
  p.click('#nextName')
  assert 'No. Lee' in p.locator('.assistant').last.inner_text()
  for q,v in [('How did you reach that conclusion?', 'not mentor'),('What makes Ada a mentor?', 'every requirement'),('Isn’t Lee a mentor?', 'Lee is not a mentor'),('Give me a quick summary', 'Extractive summary')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#revise')
  assert 'No. Ada' in p.locator('.assistant').last.inner_text()
  p.click('#send')
  assert 'Yes. Ada' in p.locator('.assistant').last.inner_text()
  p.click('#explain')
  assert '[3] Ada is a volunteer.' in p.locator('.assistant').last.inner_text()
  p.click('#undo')
  assert 'No. Ada' in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  assert p.locator('#undo').is_hidden()
  p.click('#teach');p.click('#send')
  assert 'Yes. Ada' in p.locator('.assistant').last.inner_text()
  p.click('#explain')
  assert 'every requirement' in p.locator('.assistant').last.inner_text()
  for q,v in [('How about Lee?','Missing evidence for volunteer'),('Text+: Lee is a volunteer.','Ask:'),('Is Lee a mentor?','Yes. Lee'),('What does mentor mean?', 'Your definition'),('Text: Ada is a teacher.', 'Ask:'),('Is Ada a mentor?', 'does not establish')]:
   p.fill('#draft',q);p.click('#send')
   ans=p.locator('.assistant').last.inner_text()
   assert v in ans,(q,ans)
  p.click('#clear')
  p.click('#clarify');p.click('#send')
  assert '“the editor is free”' in p.locator('.assistant').last.inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#yes')
  assert '“the budget is approved”' in p.locator('.assistant').last.inner_text()
  p.click('#yes')
  assert 'Supported: publication moves forward.' in p.locator('.assistant').last.inner_text()
  assert p.locator('#answers').is_hidden()
  for choice in ['no','unsure']:
   p.fill('#draft','Check: publication moves forward');p.click('#send')
   assert '“the editor is free”' in p.locator('.assistant').last.inner_text()
   p.click('#'+choice)
   assert 'Undetermined' in p.locator('.assistant').last.inner_text()
  p.fill('#draft','Check: review starts');p.click('#send')
  assert p.locator('#answers').is_visible()
  p.click('#clear')
  assert p.locator('#answers').is_hidden()
  p.click('#scenario');p.click('#send')
  assert 'publication moves forward — now supported [1] [3] [4]' in p.locator('.assistant').last.inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#baseline')
  assert 'The editor is not free.' in p.locator('.assistant').last.inner_text()
  for q,v in [('What if the draft is ready?', 'No change'),('Text: Rain falls. If rain falls, roads flood.', 'Ask:'),('What if we remove rain falls?', 'no longer supported'),('What if rain falls?', 'No change')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#cause');p.click('#send')
  assert 'heavy rain → flooding → delays' in p.locator('.assistant').last.inner_text()
  p.click('#effect');p.click('#send')
  assert 'The stated cause of delays is flooding' in p.locator('.assistant').last.inner_text()
  for q,v in [('Text+: Heavy rain did not cause flooding.', 'Ask:'),('Was flooding caused by heavy rain?', 'Contradictory claims'),('Text: Rain preceded delays.', 'Ask:'),('Did rain cause delays?', 'no explicit causal path'),('Text: The launch was delayed because of heavy rain.', 'Ask:'),('Why was the launch delayed?', 'because of heavy rain')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#clear')
  p.click('#concept');p.click('#send')
  assert '[3] Every writer is a reader.' in p.locator('.assistant').last.inner_text()
  p.click('#explain')
  assert 'poet → [2] writer → [3] reader' in p.locator('.assistant').last.inner_text()
  p.click('#follow');p.click('#send')
  assert 'No. Leo is not a reader' in p.locator('.assistant').last.inner_text()
  for q,v in [('What about Kai?', 'does not establish'),('Text+: Mira is not a reader.', 'Ask:'),('Is Mira a reader?', 'Conflicting'),('Text: Mira is a pilot.', 'Ask:'),('Is Mira a reader?', 'does not establish')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.fill('#draft','Is Mira a pilot?');p.click('#send')
  assert 'cannot answer' in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  p.click('#chain');p.click('#send')
  assert 'Draft comes before Launch' in p.locator('.assistant').last.inner_text()
  assert '[2] Launch follows Review.' in p.locator('.assistant').last.inner_text()
  p.click('#explain')
  assert 'Draft → Review → Launch' in p.locator('.assistant').last.inner_text()
  for q,v in [('Does Launch follow Draft?','Yes,'),('Can you tell me whether Draft is after Launch?','No,'),('How do you know?', 'Launch → Review → Draft')]:
   p.fill('#draft',q);p.click('#send')
   assert v in p.locator('.assistant').last.inner_text(),p.locator('.assistant').last.inner_text()
  p.fill('#draft','Text+: Launch is before Review.');p.click('#send')
  p.fill('#draft','Is Draft before Launch?');p.click('#send')
  assert 'Conflicting' in p.locator('.assistant').last.inner_text()
  p.click('#clear')
  for q,v in [('Help','work on this device'),('Text: The report is due by Friday. Lee will review the budget on Wednesday. Anna will send the draft to Lee.','Ask:'),('When is the report due?','[1]'),('Summarize','Extractive'),('Deadlines','Friday'),('Action items','Anna'),('Word count','words'),('algebra: 3x + 2 = 11','x = 3'),('logic: A; A → B |= B','Entailed'),('25% of 80','20'),('What is the capital of Canada?','Ottawa'),('Text: <img src=x>','Ask:'),('Ask: img','<img')]:
   p.fill('#draft',q);p.click('#send');a=p.locator('.assistant').last.inner_text();assert v in a,(q,a)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#clear');assert p.locator('#log div').count()==0
  assert len(sent)==1 and not errors,(sent,errors)
  def send(q):
   p.fill('#draft',q);p.click('#send')
   return p.locator('.assistant').last.inner_text()
  def memory(action):
   if not p.eval_on_selector('#memory','d=>d.open'):p.click('#memory summary')
   p.click('#'+action)
  def status(msg):
   assert msg in p.inner_text('#status'),p.inner_text('#status')
  key='merikation.english.notes.v1'
  def stored():
   return p.evaluate('k=>localStorage.getItem(k)',key)
  send('Text: Earlier private passage.')
  p.click('#revise');p.click('#send')
  send('Text+: Lee is a reader.')
  assert stored() is None
  memory('save')
  assert stored() is None
  p.click('#accept')
  original='A mentor means a teacher and a volunteer.\nAda is a teacher.\nAda is a volunteer.\nLee is a reader.'
  assert stored()==original,stored()
  p.reload()
  assert not p.locator('#log div').count()
  memory('restore');p.click('#accept')
  assert 'Yes.' in send('Is Ada a mentor?')
  assert 'Yes.' in send('Is Lee a reader?')
  memory('export')
  with p.expect_download() as dl:p.click('#accept')
  assert dl.value.path().read_text()==original
  send('Text: Replacement.')
  memory('save');status('Replace');p.click('#cancel')
  assert stored()==original
  memory('save');p.click('#accept')
  assert stored()=='Replacement.'
  p.click('#clear')
  assert stored()=='Replacement.'
  memory('forget');p.click('#cancel')
  assert stored()=='Replacement.'
  memory('forget');p.click('#accept')
  assert stored() is None
  p.reload();memory('restore');status('No saved copy')
  p.evaluate("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
  send('Text: Lee is a pilot.')
  memory('save');status('unavailable')
  assert 'Yes.' in send('Is Lee a pilot?')
  p.set_input_files('#file',dict(name='test.txt',mimeType='text/plain',buffer=original.encode()))
  p.click('#accept')
  assert 'Yes.' in send('Is Ada a mentor?')
  p.set_input_files('#file',dict(name='test.txt',mimeType='text/plain',buffer=b'<img src=x>'))
  p.click('#accept')
  assert not p.locator('img').count()
  # A delayed read may not reopen a cleared preview or replace a newer file.
  p.evaluate("""() => {
    const read=File.prototype.text;
    File.prototype.text=function(){
      return this.name==='slow.txt' ? new Promise(resolve=>window.finishRead=resolve) : read.call(this);
    };
  }""")
  for clear in (True,False):
   p.evaluate('delete window.finishRead')
   p.set_input_files('#file',dict(name='slow.txt',mimeType='text/plain',buffer=b'old'))
   p.wait_for_function('!!window.finishRead')
   if clear:
    p.click('#clear')
   else:
    p.set_input_files('#file',dict(name='new.txt',mimeType='text/plain',buffer=b'New notes.'))
    p.locator('#accept').wait_for(state='visible')
   p.evaluate('window.finishRead("Old notes.")')
   assert p.locator('#preview').text_content()==('' if clear else 'New notes.')
   assert p.locator('#accept').is_hidden()==clear
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert len(sent)==3 and not errors,(sent,errors)
  print(width,'PASS')
