import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from ui_helpers import start_fixture, open_browser, login, goto_words, shot

PORT = int(os.environ.get('RECAP_PORT', '8961'))
OUT = os.environ.get('RECAP_SHOTS', 'verification/smoke')

server = start_fixture(PORT)
try:
    with sync_playwright() as p:
        browser, page = open_browser(p)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        login(page, PORT)
        goto_words(page)
        page.evaluate("""async()=>{
          let words=(await api('words')).rows
          for(const w of words) await api('word',{action:'edit',...w,example:'My friends come to my home every week with the '+w.word+'.'})
          words=(await api('words')).rows
          await api('folio',{batch:crypto.randomUUID(),round:crypto.randomUUID(),events:words.map(w=>({actionId:crypto.randomUUID(),kind:'初识',id:w.id,input:'',rev:w.rev,base:w.tries,day:studyDay(),seconds:3}))})
          localStorage.removeItem(prefix+'practice-v1')
          localStorage.removeItem(prefix+'type-room-v1')
          await go(10)
        }""")
        page.locator('.depot5').wait_for()
        page.locator('[data-lab="typeDirect"]:visible').click()
        page.locator('.twRoom').wait_for()
        for i in range(3):
            word = page.evaluate("()=>{const r=JSON.parse(localStorage.getItem(prefix+'practice-v1'));return r.queue[r.index].word}")
            page.keyboard.type(word)
            page.wait_for_timeout(120)
            page.keyboard.press('Enter')
            page.wait_for_timeout(300)
            if i < 2:
                page.get_by_role('button', name='下一题 →').click()
            else:
                page.get_by_role('button', name='查看结算').click()
            page.wait_for_timeout(250)
        dialog = page.locator('dialog.recapDialog')
        dialog.wait_for()
        box = dialog.bounding_box()
        view = page.evaluate('()=>[innerWidth,innerHeight]')
        print('recap box', box, 'viewport', view)
        assert box['width'] <= 900 and box['height'] <= view[1] * 0.8, box
        assert page.locator('.vista').inner_text().find('机械打字机') >= 0
        shot(page, OUT + '/22-recap-compact.png')
        page.set_viewport_size({'width': 390, 'height': 844})
        page.wait_for_timeout(200)
        assert page.evaluate("()=>{const d=document.querySelector('dialog.recapDialog');return d.scrollWidth<=innerWidth+1&&d.getBoundingClientRect().height<=innerHeight*0.95}")
        shot(page, OUT + '/23-recap-mobile.png')
        assert not errors, errors
        print('Compact recap desktop/mobile passed')
finally:
    server.terminate()
