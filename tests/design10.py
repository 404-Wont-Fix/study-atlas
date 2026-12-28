from ui_helpers import *
from playwright.sync_api import sync_playwright
port=8996
server=start_fixture(port)
try:
 with sync_playwright() as p:
    b,t=open_browser(p,1366,830,12000)
    errors=[]
    t.on('pageerror',lambda err:(errors.append(str(err)),print(err,flush=True)))
    install_routes(t,port)
    def snap(name):
        t.wait_for_timeout(430)
        t.screenshot(path='/tmp/'+name+'10.png')
    t.goto(BASE+'#kit')
    snap('kit')
    t.goto(BASE)
    t.reload()
    snap('auth')
    t.locator('#pass').fill(TOKEN)
    t.locator('#connect button').first.click()
    t.locator('nav').first.wait_for()
    snap('home')
    goto_words(t)
    snap('words')
    click(t,'wcStart')
    snap('deal')
    for i in range(3):click(t,'fxFlip:'+str(i))
    snap('flip')
    click(t,'fxCollect')
    t.wait_for_timeout(800)
    snap('pick')
    assert not errors,errors
finally:
 server.terminate()
