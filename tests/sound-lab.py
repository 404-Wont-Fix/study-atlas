import os
from pathlib import Path
from ui_helpers import start_fixture,open_browser,login
from playwright.sync_api import sync_playwright
port=8985
server=start_fixture(port)
try:
 with sync_playwright() as p:
  b,t=open_browser(p,1280,720,9000)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  login(t,port)
  t.route('**/lesson/sounds**',lambda r:r.fulfill(json=dict(migrated=True,rows=[dict(id=w,word=w,meaning=meaning,segments=[dict(start=0,end=1,letters='c',phoneme='k',audio='k',audioReady=True,status='verified')]) for w,meaning in [('cat','猫'),('cup','杯子')]])))
  t.evaluate('go(10)')
  shots=os.environ.get('LESSON_SHOTS')
  if shots:Path(shots).mkdir(parents=True,exist_ok=True)
  def check(name):
   t.wait_for_timeout(250)
   assert t.locator('dialog.lx main').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),(name,width)
   if shots:t.screenshot(path=f'{shots}/{width}-lab-{name}.png')
  for width,height in [(360,640),(1440,810),(390,844),(1280,720)]:
   t.set_viewport_size(dict(width=width,height=height))
   t.evaluate("v=>document.documentElement.classList.toggle('dark',v)",width in (390,1280))
   t.get_by_text('自由拼读',exact=True).first.click()
   d=t.locator('dialog.lx')
   d.get_by_text('cat · c',exact=False).first.wait_for()
   check('home')
   d.get_by_text('cat · c',exact=False).first.click()
   d.get_by_text('听完整词',exact=True).click()
   d.get_by_text('继续',exact=True).click()
   check('gap')
   for x in ['c','c','k','c','c']:
    d.locator('.sound-grid').get_by_text(x if x!='k' else '/k/',exact=True).click()
    d.locator('.lx-go').click()
   d.get_by_text('最近 2000 条',exact=False).wait_for()
   check('log')
   t.keyboard.press('Escape')
   t.wait_for_selector('dialog.lx',state='detached')
  assert not errors,errors
  print('Sound lab passed')
  b.close()
finally:
 server.terminate()
 server.wait()
