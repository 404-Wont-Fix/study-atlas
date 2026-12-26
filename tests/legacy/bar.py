from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['env','FIXTURE_PORT=8734','node','tests/fixture.mjs'],stdout=subprocess.PIPE)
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
    resp=r.fetch(url='http://127.0.0.1:8734/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('../shots54').mkdir(exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='../shots54/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   click('nav:10');l('.depot5').wait_for();t.evaluate("ls.sayNew='no'");click('wcStart');l('.dealHand').wait_for()
   t.wait_for_timeout(900)
   c=l('.dealCard').nth(1)
   def zoomed():return t.evaluate("Array.from(document.querySelectorAll('.dealCard')).some(x=>Number(x.style.getPropertyValue('--zoom'))>1)")
   c.hover();t.wait_for_timeout(120);assert zoomed()
   c.click();t.wait_for_timeout(480)
   assert zoomed() and c.evaluate("e=>e.matches('.turned:not(.lead5)')")
   t.mouse.move(12,250);t.wait_for_timeout(400)
   assert not zoomed() and c.evaluate("e=>e.matches('.turned.seen4') && getComputedStyle(e).zIndex==='auto' && e.querySelector('.drift54').offsetWidth===Math.round(e.offsetWidth)")
   assert t.evaluate("readRound().seen.length===1")
   for w,h in [(1440,900),(900,720),(851,700),(768,800),(521,760),(390,844),(320,680)]:
    t.set_viewport_size(dict(width=w,height=h))
    print(w,t.evaluate("""()=>[0,1,2].map(i=>{
      let r=readRound();r.newIds=Array.from({length:20},(_,j)=>j);r.hand=i
      let base
      for(const n of [0,1,100]){
       r.words=Array.from({length:20},()=>({...r.words[0],word:'we',meaning:'我们，先收圆再展唇。'.repeat(n)}));r.last=n?i*8:null;r.flips=n?[r.last]:[];r.seen=r.newIds.slice(0,i*8+(n===100?8:n?1:0));paint4(r)
       const g=$('.gloss59'),x=g.getBoundingClientRect(),a=[...document.querySelectorAll('.handInfo5 .split>button,.handInfo5 .split>b')].map(e=>e.getBoundingClientRect())
       let pos=JSON.stringify(a.map(z=>[z.x,z.y]))
       if(base&&base!==pos)throw Error('shift '+base+' '+pos)
       base=pos
       if(a.some(y=>y.right>innerWidth||y.bottom>innerHeight||x.right>y.left&&x.left<y.right&&x.bottom>y.top&&x.top<y.bottom)||g.scrollWidth>g.clientWidth+1||n===100&&g.scrollHeight<=g.clientHeight||x.width<50)throw Error('overlap '+i+' '+pos)
      }
      return base
     })""")[1])
  finally:pass
finally:s.terminate()
