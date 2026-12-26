from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['env','FIXTURE_PORT=8733','node','tests/fixture.mjs'],stdout=subprocess.PIPE)
assert s.stdout.readline()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  t=b.new_page(viewport={'width':1320,'height':780})
  t.set_default_timeout(3800)
  t.on('pageerror',lambda err:print(err.stack,flush=True))
  def route(r):
   u=r.request.url
   if u.startswith('https://study.test/'):r.fulfill(path='web/'+(u.split('study.test/')[1].split('?')[0] or 'index.html'))
   elif '/api/' in u:
    resp=r.fetch(url='http://127.0.0.1:8733/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('../shots53').mkdir(exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='../shots53/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   t.add_init_script("""()=>{}""")
   def fake():
    t.evaluate("""()=>{window.spoken6=[];window.stopped=0;const synth=speechSynthesis;window.available=[{name:'Fixture UK',lang:'en-GB',voiceURI:'uk'},{name:'Fixture US',lang:'en-US',voiceURI:'us'}]
    synth.getVoices=()=>available
    window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
    synth.speak=u=>{window.utterance=u;spoken6.push([u.text,u.voice?.voiceURI,u.rate,u.pitch,u.volume]);u.onstart?.();setTimeout(()=>u.onend?.(),750)}
    synth.cancel=()=>stopped++;synth.dispatchEvent(new Event('voiceschanged'))}""")
   fake();click('nav:7');snap('prefs');l('#voice6+.inkSelect').click();l('.inkMenu button').last.click()
   t.evaluate("""()=>{for(const x of document.querySelectorAll('[data-tune]')){x.value=({pitch:1.2,rate:.85,slow:.5,volume:.8,effect:.25})[x.dataset.tune];x.dispatchEvent(new Event('input',{bubbles:true}))}}""")
   click('vxSample');click('vxSlow');assert t.evaluate('spoken6.at(-1).slice(1)')==['us',.5,1.2,.8]
   l('.studio6').screenshot(path='../shots53/audio.png')
   t.reload();l('#voice6+.inkSelect').wait_for();fake()
   click('vxWord');assert t.evaluate('spoken6.at(-1).slice(1)')==['us',.85,1.2,.8]
   t.evaluate("available.pop();speechSynthesis.dispatchEvent(new Event('voiceschanged'))")
   click('vxSample');assert t.evaluate('spoken6.at(-1)[1]')=='uk'
   print('Audio preferences, persistence, fallback passed')
   click('nav:1');click('start:WORDS');l('[data-slot="0"]').fill('pupil')
   l('[data-read=stem]').first.click();assert t.evaluate('spoken6.at(-1)[0]')=='I am a , blank, . You are my , blank, .'
   def current():return t.evaluate("String([...CSS.highlights.get('reading53')][0])")
   t.evaluate("utterance.onboundary({name:'word',charIndex:2})");assert current()=='am'
   t.evaluate("utterance.onboundary({name:'word',charIndex:9})");assert current()=='___'
   t.evaluate("utterance.onboundary({name:'word',charIndex:18})");assert current()=='You'
   t.evaluate("document.querySelector('#toast').style.visibility='hidden'")
   t.screenshot(path='../shots53/words.png')
   t.evaluate("document.querySelector('#toast').style.visibility=''")
   old=t.evaluate('stopped')
   if not l('#q1').count():click('turnExam:1')
   assert t.evaluate('stopped')>old;assert not t.evaluate("CSS.highlights.has('reading53')")
   l('[data-read=B]').click();assert t.evaluate('spoken6.at(-1)[0]')=='They is friends.'
   assert not l('[data-i="1"]:checked').count()
   click('vxExam:1');snap('exam')
   t.evaluate("""()=>{P.groups={read:"This is a long story about a little dog. ".repeat(120)};P.q[1].g="read";redrawExam()}""");l("[data-read=passage]").click();t.evaluate("document.querySelector('#view').scrollTop=1000");assert l(".turn6").bounding_box()["y"]>0;click("turnExam:0")
   print('Exam passed')
   click('nav:10');l('.depot5').wait_for();snap('home6');click('wcStart');click('fxFlip:0');click('fxFlip:0');t.wait_for_timeout(400)
   assert not l('.lead5').count() and l('.seen4').count()==1
   click('fxPause');click('fxEnd');l('.album5').wait_for();assert t.evaluate('readRound().history.length')==1
   click('fxDone');click('wcStart');click('fxFlip:0')
   t.route('**/api/folio',lambda r:r.abort());click('fxEnd');l('[data-a=fxConflict]').wait_for()
   assert t.evaluate('readRound().events.length')==1
   t.unroute('**/api/folio');click('fxEnd');click('fxDone')
   click('wcStart');click('fxFlip:0');click('fxEnd');click('fxDone');click('wcStart')
   l('.work4').wait_for();assert t.evaluate('readRound().words.every(w=>w.seen)&&!readRound().newIds.length')
   click('fxEnd');click('fxDone')
   click('fxPlan');snap('route1');click('nxScope:all');click('nxForward');snap('route2');click('nxForward');click('nxPreset:3');snap('route3');click('nxPreview');snap('route4')
   assert t.evaluate("preview5.queue.length===6")
   print('Return, paused finish, offline retry, review, wizard passed')
  except:
   t.screenshot(path='../fail6.png');print(l('body').inner_text()[-180:]);raise
finally:s.terminate()
