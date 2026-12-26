import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from ui_helpers import start_fixture, open_browser, login, click, goto_words, shot, lab

PORT = int(os.environ.get('CONFLICT_PORT', '8960'))
OUT = os.environ.get('CONFLICT_SHOTS', 'verification/smoke')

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
          await go(10)
        }""")
        page.locator('.depot5').wait_for()
        click(page, 'wcStart')
        for i in range(3):
            click(page, 'fxFlip:' + str(i))
        click(page, 'fxCollect')
        page.locator('[data-a^="fxPick:"], .gapLetter, #transcript').first.wait_for()
        q = page.evaluate("""()=>{
          const r=readRound(),q=r.queue[0],w=r.words[q.i]
          return {kind:q.kind,word:w.word,answer:q.opts?q.opts.findIndex(x=>x.id===w.id):null}
        }""")
        if q['answer'] is not None:
            click(page, 'fxPick:' + str(q['answer']))
        else:
            page.locator('#transcript').fill(q['word'])
            click(page, 'fxCheck')
        page.locator('[data-a="fxNext"]').wait_for()

        page.evaluate("""async()=>{
          const words=(await api('words')).rows
          await api('word',{action:'edit',...words[0],meaning:words[0].meaning+'（更新）'})
        }""")
        click(page, 'fxEnd')
        page.locator('.syncConflict').wait_for()
        shot(page, OUT + '/20-sync-conflict.png')
        assert page.locator('[data-a="fxRebase"]').is_visible()
        assert page.locator('[data-a="fxLeave"]').is_visible()
        assert page.locator('[data-a="fxConflict"]').is_visible()

        click(page, 'fxLeave')
        page.locator('.depot5').wait_for()
        assert page.evaluate("()=>{const r=readRound();return !!r&&r.events.length>0&&r.paused}")

        click(page, 'fxResume')
        page.locator('dialog[open]').wait_for()
        page.locator('[data-a="fxRebase"]').last.wait_for()
        click(page, 'fxRebase')
        page.wait_for_function("()=>{const r=readRound();return r&&r.events.length===0}")
        assert page.locator('dialog[open]').count() == 0
        shot(page, OUT + '/21-sync-recovered.png')
        assert not errors, errors
        print('Conflict recovery: retain, resume, reload and retry passed')
finally:
    server.terminate()
