"""Check the new result, corrections and report using an isolated D1 fixture."""
from ui_helpers import *
from playwright.sync_api import sync_playwright
port=8989
server=start_fixture(port)
try:
 with sync_playwright() as p:
    browser,t=open_browser(p,1320,820,15000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    login(t,port)
    t.locator('#reqCount').wait_for(state='attached')
    t.evaluate("""async()=>{await api('attempt',{schema:'1.0',p:'WORDS',v:1,id:crypto.randomUUID(),seconds:30,answers:[
    {id:'q1',x:['word','desk'],flag:false,c:'unmarked'},
    {id:'q2',x:['A'],flag:false,c:'guessed'}]})
    sub='en';await go(2)}""")
    t.locator('#view [data-a^="result:"]').first.click()
    t.locator('.resultitem .inkProof').first.wait_for()
    assert t.locator('.reviewPaper').count()==2
    t.screenshot(path='/tmp/result101.png')
    t.evaluate("sub='en';go(3)")
    t.locator('#view details').first.locator('summary').click()
    t.locator('.reviewPaper').first.wait_for()
    t.evaluate("go(5)")
    t.locator('.inkPlot').wait_for()
    assert t.locator('.inkMetrics strong').nth(2).inner_text()=='2 题'
    t.screenshot(path='/tmp/data101.png')
    t.set_viewport_size({'width':390,'height':844})
    t.screenshot(path='/tmp/dataMobile101.png')
    click(t,'ixChapter:3')
    t.locator('[aria-label="查找知识点"]').fill('test')
    click(t,'ixDetail')
    t.locator('.observatory').wait_for()
    click(t,'ixChapter:0')
    t.locator('#obGraph').wait_for()
    assert not errors,errors
finally:
 server.terminate()
