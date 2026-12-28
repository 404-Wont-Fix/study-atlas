from playwright.sync_api import sync_playwright
import subprocess,pathlib,os
s=subprocess.Popen(['node','tests/fixture.mjs'],stdout=subprocess.PIPE,env=dict(os.environ,FIXTURE_PORT='8732'))
assert s.stdout.readline()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  t=b.new_page(viewport={'width':1320,'height':780})
  t.set_default_timeout(3800)
  t.on('pageerror',lambda err:print(err.stack,flush=True))
  def route(r):
   u=r.request.url
   if u.startswith('https://study.test/'):r.fulfill(path='dist/'+(u.split('study.test/')[1].split('?')[0] or 'index.html'))
   elif '/api/' in u:
    resp=r.fetch(url='http://127.0.0.1:8732/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('verification/smoke').mkdir(parents=True,exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='verification/smoke/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   click('nav:10');click('fxLibrary');click('nxSelect')
   t.evaluate("""()=>{window.voiced=[];speechSynthesis.speak=u=>{voiced.push(u.text);u.onstart?.();setTimeout(()=>u.onend(),180)}}""")
   click('wcRead:0');assert t.evaluate('voiced[0]===ledger[0].word')
   assert l('[data-pick]').first.bounding_box()['width']==18
   for x in l('[data-pick]').all():x.check()
   click('nxPicked');click('nxForward');click('nxForward');l('#profile5').evaluate('x=>x.closest("details").open=true');l('#profile5').fill('夜间听写');click('nxStore');click('nxBack');click('nxBack');click('nxLoad:0')
   click('nxPreview');snap('preview');seq=t.evaluate('preview5.queue.map(q=>[q.stage,q.i])')
   click('nxLaunch');assert seq==t.evaluate('readRound().queue.map(q=>[q.stage,q.i])')
   assert l('.indexRail').is_hidden()
   for i in range(3):click('fxFlip:'+str(i))
   click('fxCollect')
   assert '这次作答' in t.locator('.actions4').inner_text()
   assert '需要提示' in t.locator('.actions4').inner_text()
   assert '全轮' in t.locator('.hud5').inner_text()
   for n in range(35):
    if l('.album5').count():break
    q=t.evaluate('''()=>{const r=readRound(),q=r.queue[0],w=r.words[q.i];return {...q,word:w.word,answer:q.opts?.findIndex(x=>x.id===w.id)}}''')
    if q['kind'].startswith('听'):
     click('fxListen');t.wait_for_timeout(240)
    if n==1:click('fxGuess')
    if q.get('answer') is not None:
     j=q['answer']
     if n==0:j=(j+1)%len(q['opts'])
     if q['kind']=='听音选义':assert l('.handCard b').nth(j).inner_text()!=q['word']
     click('fxPick:'+str(j))
    elif 'mask' in q:
     for el in l('.gapLetter').all():el.fill(q['word'][int(el.get_attribute('data-pos'))])
     click('fxCheck')
    else:
     if q['kind']=='独立回忆':
      for c in q['word']:click('nxKey:'+c)
      assert l('#transcript').input_value()==q['word']
     else:l('#transcript').fill(q['word'])
     click('fxCheck')
    if n in [0,1]:
     assert l('.flare5 canvas').count()==1
     t.wait_for_timeout(250);t.screenshot(path='verification/smoke/'+('wrong' if n==0 else 'correct')+'.png')
    click('fxNext')
    l('[data-a=fxNext]').wait_for(state='hidden')
   l('[data-a=fxDone]').wait_for()
   assert t.evaluate('readRound().events.length===0&&readRound().history.some(e=>e.retry)&&!readRound().history.some(e=>e.solo)')
   snap('complete');click('fxDone')
   # The introduction stage now deals only unseen words.
   t.evaluate("""async()=>{for(const [word,meaning] of [['tea','茶'],['milk','牛奶'],['pen','笔']])await api('word',{action:'create',word,meaning});await go(10)}""")
   click('fxPlan');click('nxScope:fresh');click('nxForward');click('nxForward');t.get_by_role('button',name='只看卡片',exact=True).click();click('nxPreview');click('nxLaunch')
   for i in range(3):click('fxFlip:'+str(i))
   click('fxCollect');l('.album5').wait_for();snap('intro');print('Journey passed')

  except:
   t.screenshot(path='../fail.png');print(l('body').inner_text()[-470:]);raise
finally:s.terminate()
