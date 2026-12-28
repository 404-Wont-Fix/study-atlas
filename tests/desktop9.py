import os
from ui_helpers import start_fixture, open_browser, login,click
from playwright.sync_api import sync_playwright
port=8997
server=start_fixture(port)
try:
 with sync_playwright() as p:
    b,t=open_browser(p,1440,900)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    login(t,port)
    t.locator('.vista').wait_for()
    def snap(name):
        t.wait_for_timeout(280)
        t.screenshot(path=os.environ.get('SHOTS','/tmp')+'/'+name+'9.png')
    snap('home')
    t.keyboard.press('Control+k')
    t.locator('.finder input').fill('试卷夹')
    t.keyboard.press('Enter')
    t.locator('.paperShelf').wait_for()
    snap('papers')
    for n in [2,3,4,5,6,7,10,11,12,0]:
        click(t,'nav:'+str(n))
        t.wait_for_selector('.workspace:not(.loading) #view > *')
        snap('p'+str(n))
        if n==5: click(t,'nav:0')
    t.locator('.valley [data-a=theme]').click()
    snap('night')
    t.locator('.valley [data-a=theme]').click()
    for w in [390,320]:
        t.set_viewport_size({'width':w,'height':844})
        snap('mobile'+str(w))
        assert t.evaluate("()=>document.querySelector('#view').scrollWidth<=document.querySelector('#view').clientWidth+2")
    assert not errors,errors
    b.close()
finally:
 server.terminate()
