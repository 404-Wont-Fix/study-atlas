import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from ui_helpers import start_fixture, open_browser, login, click, lab, goto_words, seed_seen_words, shot

PORT = int(os.environ.get('SMOKE_PORT', '8791'))
OUT = os.environ.get('SMOKE_SHOTS', 'verification/smoke')

server = start_fixture(PORT)
try:
    with sync_playwright() as p:
        browser, page = open_browser(p)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        login(page, PORT)
        goto_words(page)
        shot(page, OUT + '/01-words-home.png')

        click(page, 'wcStart')
        for i in range(3):
            click(page, 'fxFlip:' + str(i))
        click(page, 'fxCollect')
        page.locator('[data-a^="fxPick:"], .gapLetter, #transcript').first.wait_for()
        shot(page, OUT + '/02-review-question.png')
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
        shot(page, OUT + '/03-review-answered.png')
        click(page, 'fxPause')
        page.locator('.depot5').wait_for()

        seed_seen_words(page)
        lab(page, 'menu')
        page.locator('.isles').wait_for()
        shot(page, OUT + '/04-atelier-menu.png')
        lab(page, 'play:sentence')
        page.locator('.nightLine').wait_for()
        shot(page, OUT + '/05-rail.png')
        lab(page, 'close')
        page.locator('dialog').wait_for(state='hidden')

        lab(page, 'menu')
        page.locator('.resumeSheet').wait_for()
        shot(page, OUT + '/06-resume-prompt.png')
        box = page.locator('.resumeSheet>section').bounding_box()
        size = page.evaluate('()=>[innerWidth,innerHeight]')
        islands = page.locator('.isles .land').count()
        print('resume card', box)
        print('viewport', size)
        print('islands visible with saved round', islands)
        print('resume text', page.locator('.resumeSheet').inner_text().replace('\n', ' | '))
        assert islands > 0, 'map should stay visible behind the resume prompt'
        assert box['width'] <= 460 and box['height'] <= 420, 'resume prompt should be compact'

        lab(page, 'discard')
        lab(page, 'abandon')
        page.locator('.isles').wait_for()
        lab(page, 'close')
        page.locator('dialog').wait_for(state='hidden')
        lab(page, 'typeDirect')
        page.locator('.twRack').wait_for()
        shot(page, OUT + '/07-typewriter.png')
        word = page.evaluate("()=>JSON.parse(localStorage.getItem(prefix+'type-room-v1')||localStorage.getItem(prefix+'practice-v1')).queue[0].word")
        page.locator('.twRoom [data-cap="' + word[0].lower() + '"]').click()
        shot(page, OUT + '/08-typewriter-typed.png')
        lab(page, 'close')
        assert not errors, errors
        print('Smoke flow passed')
finally:
    server.terminate()
