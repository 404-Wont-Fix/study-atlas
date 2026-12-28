from playwright.sync_api import sync_playwright
from ui_helpers import start_fixture, open_browser, login, click

port=8998
server=start_fixture(port)
try:
    with sync_playwright() as p:
        browser,t=open_browser(p,1280,800,timeout=15000)
        errors=[]
        t.on('pageerror',lambda err:errors.append(str(err)))
        t.on('console',lambda m:errors.append(m.text[:120]) if 'Refused to load the font' in m.text else None)
        login(t,port)
        t.locator('.vista').wait_for()
        click(t,'fold')
        t.locator('.studio.mini').wait_for()
        click(t,'fold')
        t.locator('.valley [data-a="nav:1"]').click()
        t.locator('#query').fill('no match')
        t.locator('.blank9').wait_for()
        t.locator('#query').fill('')
        t.locator('.folio9').wait_for()
        click(t,'nav:7')
        t.locator('.settingsIndex button').last.click()
        t.locator('html.quiet').wait_for()
        t.locator('.settingsIndex button').last.click()
        for width in [320,390,768,1024]:
            t.set_viewport_size({'width':width,'height':844})
            for n in [0,1,2,3,4,6,7,10,11,12,5]:
                t.evaluate('(n)=>go(n)',n)
                t.wait_for_selector('.workspace:not(.loading) #view > *')
                overflow=t.evaluate("""()=>['.workspace','.deskHead','#view'].map(k=>{
                 const e=document.querySelector(k);return [k,e.scrollWidth-e.clientWidth]
                }).filter(x=>x[1]>3)""")
                if overflow:errors.append((width,n,overflow))
        assert not errors,errors
        browser.close()
finally:
    server.terminate()
