from ui_helpers import *
from playwright.sync_api import sync_playwright
port=8987
server=start_fixture(port)
try:
 with sync_playwright() as p:
    b,t=open_browser(p,1366,830,18000)
    errors=[]
    t.on('pageerror',lambda err:errors.append(str(err)))
    login(t,port)
    def snap(name):
        t.wait_for_timeout(250)
        t.screenshot(path='/tmp/'+name+'10.png')
    t.locator('.desk10').wait_for()
    t.keyboard.press('Control+k')
    t.locator('.finder input').fill('试卷夹')
    t.keyboard.press('Enter')
    t.locator('.papers10').wait_for()
    click(t,'start:WORDS')
    t.locator('#q0').wait_for()
    snap('exam')
    click(t,'flag:0')
    t.locator('#q0 [data-a="flag:0"] svg[fill="currentColor"]').wait_for()
    click(t,'nav:0')
    t.locator('.desk10').wait_for()
    for n in [0,1,2,3,4,6,7,10,11,12,5]:
        t.evaluate('(n)=>go(n)',n)
        t.wait_for_selector('.workspace:not(.loading) #view > *')
        snap('route'+str(n))
        for w in [390,320,768,1024]:
            t.set_viewport_size({'width':w,'height':844})
            if w==390 and n in (0,5,10):snap('mobile'+str(n))
            overflow=t.evaluate("""()=>['.workspace','.deskHead','#view'].filter(k=>{
                const e=document.querySelector(k);return e.scrollWidth-e.clientWidth>4
            })""")
            assert not overflow,(w,n,overflow)
        t.set_viewport_size({'width':1366,'height':830})
    assert '[object Promise]' not in t.locator('#view').inner_text()
    assert t.locator('#sub').count()==0
    for chapter in (1,2,3,0):
        click(t,'ixChapter:'+str(chapter))
        t.locator('.indexTabs [aria-pressed=true][data-a="ixChapter:'+str(chapter)+'"]').wait_for()
    click(t,'ixTime:7')
    t.locator('.inkPlot button').first.wait_for()
    assert t.locator('.inkPlot button').count()==7
    t.evaluate('go(10)')
    seed_seen_words(t)
    lab(t,'starsDirect')
    t.locator('.tiles').wait_for()
    snap('stars')
    q=t.evaluate("JSON.parse(localStorage.getItem(prefix+'practice-v1')).queue[0]")
    for a,b in q['target']:
        lab(t,'left:'+str(q['left'].index(a)))
        lab(t,'tile:'+str(q['tiles'].index(b)))
    t.locator('.mapped10').wait_for()
    snap('mapped')
    lab(t,'close')
    lab(t,'railDirect')
    t.locator('.nlStock').wait_for()
    lab(t,'tile:0')
    lab(t,'tile:1')
    lab(t,'switchRail')
    lab(t,'remove:0')
    lab(t,'remove:1')
    assert t.locator('.nlTrain [data-wagon]').first.get_attribute('data-wagon')=='1'
    snap('rail')
    lab(t,'close')
    lab(t,'typeDirect')
    t.locator('.twMachine').wait_for()
    snap('type')
    assert not errors,errors
finally:
 server.terminate()
