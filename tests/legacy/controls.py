from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['env','FIXTURE_PORT=8732','node','tests/fixture.mjs'],stdout=subprocess.PIPE)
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
    resp=r.fetch(url='http://127.0.0.1:8732/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('../shots').mkdir(exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='../shots6/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   click('nav:11');click('kit:1');i=t.evaluate('phonemes.findIndex(x=>x.symbol==="ð")')
   click('sxSound:'+str(i));t.wait_for_timeout(840)
   assert t.evaluate('audioTrack.ended && audioTrack.src.endsWith("/audio/dh6.mp3")')
   snap('dental');click('close');click('kit:4')
   t.evaluate('''()=>{speechSynthesis.speak=u=>{u.onstart?.();setTimeout(()=>u.onend(),180)}}''')
   click('sxTrain:听写');snap('ears');click('close')
   click('nav:10');click('fxPlan');click('nxForward');click('nxForward');click('nxPreset:2');l('#advanced6 summary').click()
   click('nxUp:中选英');click('nxPreview');assert t.evaluate('preview5.queue[0].reverse')
   click('nxLaunch');l('.handCard').first.wait_for()
   t.emulate_media(reduced_motion='reduce')
   click('fxPick:0');assert not l('.flare5').count()
   click('fxNext');click('fxEnd');l('.album5').wait_for();click('fxDone')
   l('.depot5').wait_for()
   assert t.evaluate("""()=>{const p=rule5();p.size=40;p.modes=['初识'];p.mode='all';const rows=Array.from({length:40},(_,i)=>({id:String(i),word:'test'+i,meaning:'教学',state:{}})); const r=fromPool5(p,rows);return r.total===40&&r.queue.length===0}""")
   print('New recording, stage order, reduced motion, 40-card plan passed')
  except:
   t.screenshot(path='../fail.png');print(l('body').inner_text()[-470:]);raise
finally:s.terminate()
