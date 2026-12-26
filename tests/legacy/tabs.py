from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['node','tests/fixture.mjs'],stdout=subprocess.PIPE)
assert s.stdout.readline()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  t=b.new_context(viewport={'width':1320,'height':780}).new_page()
  t.set_default_timeout(3800)
  t.on('pageerror',lambda err:print(err.stack,flush=True))
  def route(r):
   u=r.request.url
   if u.startswith('https://study.test/'):r.fulfill(path='web/'+(u.split('study.test/')[1].split('?')[0] or 'index.html'))
   elif '/api/' in u:
    resp=r.fetch(url='http://127.0.0.1:8731/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    t.wait_for_timeout(320)
    t.screenshot(path='../'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   click('nav:10');click('wcStart');l('.dealCard').first.wait_for()
   other=t.context.new_page();other.route('**/*',route);other.goto('https://study.test/');other.set_default_timeout(4500);other.locator('[data-a="nav:10"]').first.click();other.locator('.dealCard').first.wait_for()
   click('fxFlip:0');other.locator('.turned').first.wait_for(timeout=3500)
   print('Tab sync passed');other.close()
   for i in [1,2]:click('fxFlip:'+str(i))
   click('fxCollect')
   for i in range(3):
    click('fxPick:0');click('fxNext')
   for i in range(3):
    if l('.handCard').count():click('fxPick:0')
    else:
     for field in l('.gapLetter').all():field.fill('x')
     click('fxCheck')
    click('fxNext')
   while l('[data-a=fxSkip]').count():click('fxSkip');click('fxNext')
   l('[data-a=fxDone]').wait_for();click('fxDone');print('Finish passed')
   click('nav:11');click('kit:1')
   for b in l('.typeTile').all():
    b.click()
    assert b.get_attribute('aria-pressed')=='true' and l('.typeTile.picked').count()==1
   print('44 sound changes passed')
  except:
   t.screenshot(path='../fail.png');print(l('body').inner_text()[-470:]);raise
finally:s.terminate()
