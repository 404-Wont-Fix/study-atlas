import os, subprocess, json
from playwright.sync_api import sync_playwright

PORT = 8803
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
ok = []
def check(name, cond, extra=''):
    ok.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (' ' + extra if extra else ''))

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ['CHROMIUM'], args=['--no-sandbox', '--disable-gpu'])
        page = browser.new_page(viewport={'width': 1320, 'height': 900})
        page.set_default_timeout(8000)
        errs = []
        page.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
        page.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' and 'fetching the script' not in m.text else None)

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                r.fulfill(response=r.fetch(url='http://127.0.0.1:%d/api/' % PORT + u.split('/api/')[1]))
            else:
                r.abort()

        page.route('**/*', route)
        page.goto('https://study.test/')
        loc = page.locator
        loc('#pass').fill('sy1_' + '0' * 64)
        loc('#connect button').click()
        loc('nav').first.wait_for()

        words = [{'word': w, 'meaning': m} for w, m in [
            ('busy', '忙碌的'), ('early', '早的'), ('sleep', '睡觉'), ('homework', '家庭作业'),
            ('why', '为什么'), ('when', '何时'), ('late', '迟的'), ('because', '因为'),
            ('free', '空闲的'), ('finish', '完成'), ('friend', '朋友'), ('future', '未来')]]
        page.evaluate("""async (words) => {
          await api('words', {words})
          const rows = (await api('words')).rows
          for (const w of rows) await api('word', {action:'edit', ...w, example:'I like the ' + w.word + '.'})
          await go(10)
        }""", words)
        loc('.depot5').wait_for()
        loc('[data-a="wcStart"]').first.click()
        loc('.session10 .dealRoom').wait_for()
        page.wait_for_timeout(900)

        def deck():
            return page.evaluate("""() => ({
              cls: document.querySelector('.dealHand').className,
              anim: [...document.querySelectorAll('.dealCard')].map(c => getComputedStyle(c).animationName + '/' + c.style.getPropertyValue('--wait')),
              cards: document.querySelectorAll('.dealCard').length,
              label: document.querySelector('.handInfo5 b').textContent.trim()
            })""")

        d1 = deck()
        check('第 1 批使用 fan5 入场动画', all(a.startswith('fan5') for a in d1['anim']), json.dumps(d1, ensure_ascii=False))
        check('第 1 批 8 张牌', d1['cards'] == 8, str(d1['cards']))
        page.screenshot(path='verification/repro/fix-deck-1.png')

        loc('.dealCard').first.click()
        page.wait_for_timeout(400)
        check('第 1 批翻牌生效', page.evaluate("!!document.querySelector('.dealCard[aria-pressed=true]')"))

        loc('[data-a^="fxHand:1"]').click()
        page.wait_for_timeout(900)
        d2 = deck()
        check('切换批次后失去 gather 残留', 'gather' not in d2['cls'], d2['cls'])
        check('第 2 批仍有入场动画', all(a.startswith('fan5') for a in d2['anim']), json.dumps(d2, ensure_ascii=False))
        check('第 2 批 2 张牌', d2['cards'] == 2, str(d2['cards']))
        shot = page.screenshot(path='verification/repro/fix-deck-2.png')

        loc('.dealCard').first.click()
        page.wait_for_timeout(400)
        flipped = page.evaluate("!!document.querySelector('.dealCard[aria-pressed=true]')")
        check('第 2 批翻牌可交互', flipped)
        check('第 2 批显示重听与释义', page.evaluate("!!document.querySelector('[data-a=fxSay]') && !!document.querySelector('.gloss59')"))
        page.screenshot(path='verification/repro/fix-deck-2-flip.png')

        loc('[data-a^="fxHand:0"]').click()
        page.wait_for_timeout(900)
        d3 = deck()
        check('返回第 1 批后动画恢复', 'gather' not in d3['cls'] and all(a.startswith('fan5') for a in d3['anim']), json.dumps(d3, ensure_ascii=False))

        # green frame encloses footer
        geo = page.evaluate("""() => {
          const v=document.querySelector('#view'), f=document.querySelector('.handInfo5'), w=document.querySelector('.work4')
          const a=getComputedStyle(w,'::after')
          return {footBottom:Math.round(f.getBoundingClientRect().bottom), viewBottom:Math.round(v.getBoundingClientRect().bottom),
                  area:a.gridArea, border:a.borderTopWidth, bg:a.backgroundImage.slice(0,40)}
        }""")
        check('绿色牌桌横跨到底部工具条所在行', geo['area'] == '2 / 1 / 4 / 2' and geo['border'] == '6px', json.dumps(geo, ensure_ascii=False))
        page.screenshot(path='verification/repro/fix-deck-1.png')

        # stats page
        page.evaluate("() => go(5)")
        page.wait_for_timeout(1600)
        check('学习统计默认是普通页面', page.evaluate("!!document.querySelector('.journalReport') && !document.querySelector('.observatory')"))
        loc('[data-a="ixChapter:1"]').first.click()
        page.wait_for_timeout(900)
        check('普通页切换章节保持普通页', page.evaluate("!!document.querySelector('.journalReport') && document.querySelector('.journalReport h1').textContent==='做题分析'"))
        loc('[data-a="ixChapter:0"]').first.click()
        page.wait_for_timeout(900)

        loc('[data-a="ixDetail"]').first.click()
        page.wait_for_timeout(1600)
        obs = page.evaluate("""() => {
          const ob=document.querySelector('.observatory'), v=document.querySelector('#view')
          const g=ob.querySelector('.obGrid')
          return {direct: ob.parentElement.id === 'view', w: Math.round(ob.getBoundingClientRect().width),
                  gridW: Math.round(g.getBoundingClientRect().width),
                  cols: getComputedStyle(g).gridTemplateColumns.split(' ').length,
                  rail: !!ob.querySelector('.obRail'), viewFixed: getComputedStyle(v).position}
        }""")
        check('观测台以 #view 直接子元素渲染', obs['direct'], json.dumps(obs, ensure_ascii=False))
        check('观测台全屏且内容占满宽度', obs['w'] == 1320 and obs['gridW'] > 900 and obs['cols'] == 3, json.dumps(obs, ensure_ascii=False))
        page.screenshot(path='verification/repro/fix-ob-1320.png')

        loc('[data-a="ixChapter:2"]').last.click()
        page.wait_for_timeout(1000)
        check('观测台内切换章节仍停留在观测台', page.evaluate("!!document.querySelector('.observatory')") and page.evaluate("document.querySelector('.obTitle h1').textContent") == '词汇分析')
        loc('[data-a="ixTime:90"]').last.click()
        page.wait_for_timeout(1600)
        check('观测台内切换时间范围仍停留在观测台', page.evaluate("!!document.querySelector('.observatory')"))
        page.screenshot(path='verification/repro/fix-ob-ch2-90.png')

        loc('.obRail [data-a="nav:0"]').first.click()
        page.wait_for_timeout(1200)
        page.evaluate("() => go(5)")
        page.wait_for_timeout(1600)
        check('返回后再次进入学习统计恢复普通页', page.evaluate("!!document.querySelector('.journalReport') && !document.querySelector('.observatory')"))

        page.set_viewport_size({'width': 390, 'height': 844})
        page.wait_for_timeout(900)
        check('390 宽无横向溢出', page.evaluate("document.querySelector('#view').scrollWidth <= document.querySelector('#view').clientWidth + 1"))
        page.screenshot(path='verification/repro/fix-report-390.png')
        page.set_viewport_size({'width': 1320, 'height': 900})
        page.wait_for_timeout(400)
        check('无运行时错误', not errs, str(errs[:5]))
        browser.close()
finally:
    server.terminate()

print('SUMMARY', sum(1 for _, v in ok if v), '/', len(ok))
