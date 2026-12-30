from ui_helpers import start_fixture,open_browser,login
from playwright.sync_api import sync_playwright
port=8993
server=start_fixture(port)
try:
 with sync_playwright() as p:
  b,t=open_browser(p,1280,844,6500)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  login(t,port)
  t.set_viewport_size({"width":390,"height":844})
  t.evaluate("""async()=>{await api('words',{words:[{word:'cat',meaning:'猫'},{word:'cup',meaning:'杯子'}]});await go(10)}""")
  t.get_by_text('互动学词',exact=True).first.click()
  t.locator('.lx h1').wait_for()
  assert not t.locator('iframe#lesson-frame').count()
  assert t.locator('.lx main').evaluate('(el)=>el.scrollWidth<=el.clientWidth')
  t.screenshot(path='/tmp/native-host.png')
  t.keyboard.press('Escape')
  t.wait_for_selector('.lx',state='detached')
  assert not errors,errors
  print('Real host and isolated worker passed')
  b.close()
finally:
 server.terminate()
 server.wait()
