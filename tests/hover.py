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
   for i in [1,0,2,1]:
    l('.dealCard').nth(i).hover();t.wait_for_timeout(100)
    assert zoomed()
    assert l('.dealCard').nth(i).evaluate("x=>+getComputedStyle(x).zIndex>105")
   say=l('[data-a=fxSay]');say.hover();t.wait_for_timeout(300)
   assert say.evaluate("""b=>{let r=b.getBoundingClientRect(),p=b.parentElement.getBoundingClientRect();return r.top>=p.top+4&&r.bottom<=p.bottom-4&&getComputedStyle(b).transform==='none'}""")
   print("reading and audio hover OK")
   c.click();t.wait_for_timeout(500);c.hover();t.wait_for_timeout(120);assert zoomed()
   print("Dock restored")
   t.evaluate("""()=>{let r=readRound();r.words.push({...r.words[0],word:'bus',meaning:'公共汽车'});r.newIds=[0,1,2,3];r.flips=[];r.last=null;paint4(r)}""")
   t.wait_for_timeout(900)
   cards=l('.dealCard')
   for i in [0,1,3,2,2]:
    cards.nth(i).click();t.wait_for_timeout(410)
   assert l('.turned').count()==3 and not l('.lead5').count()
   for i in [1,2,0,3,1]:
    target=cards.nth(i);target.hover(position={'x':target.bounding_box()['width']*.48,'y':target.bounding_box()['height']*.7})
    t.wait_for_timeout(250)
    layers=cards.evaluate_all("cs=>cs.map(c=>parseInt(getComputedStyle(c).zIndex)||0)")
    print(i,layers)
    assert layers[i]>max(layers[:i]+layers[i+1:])
   t.mouse.move(2,2);t.wait_for_timeout(300);assert not zoomed()
  finally:pass
finally:s.terminate()
