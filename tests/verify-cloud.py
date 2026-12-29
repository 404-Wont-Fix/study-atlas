import os, subprocess, json
from playwright.sync_api import sync_playwright

PORT = 8808
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
ok = []
def check(name, cond, extra=''):
    ok.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name + (' ' + extra if extra else ''))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ['CHROMIUM'], args=['--no-sandbox', '--disable-gpu'])
        pg = b.new_page(viewport={'width': 1320, 'height': 900})
        pg.set_default_timeout(8000)
        state = {'calls': 0, 'mode': 'denied'}

        def route(r):
            u = r.request.url
            if '/api/analytics-shadow' in u:
                state['calls'] += 1
                if state['mode'] == 'denied':
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'unavailable', 'reason': 'denied', 'detail': 'AE HTTP 403 Authentication error'}))
                else:
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'sampled', 'rows': [{'kind': 'study', 'events': 12}], 'pace': []}))
                return
            if u.startswith('https://study.test/'):
                r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                r.fulfill(response=r.fetch(url='http://127.0.0.1:%d/api/' % PORT + u.split('/api/')[1]))
            else:
                r.abort()

        pg.route('**/*', route)
        pg.goto('https://study.test/')
        pg.locator('#pass').fill('sy1_' + '0' * 64)
        pg.locator('#connect button').click()
        pg.locator('nav').first.wait_for()
        pg.evaluate("() => go(5)")
        pg.locator('.journalReport').wait_for()
        pg.wait_for_timeout(1500)
        text = pg.locator('.inkSpread section:last-child').inner_text()
        check('失败时说明具体原因（拒绝）', '云端查询被拒绝' in text, text.replace('\n', ' | '))
        check('失败时附带诊断信息', 'AE HTTP 403' in text)
        check('失败时提示 D1 不受影响', 'D1 成绩不受影响' in text)
        pg.screenshot(path='verification/repro/cloud-fail.png')

        state['mode'] = 'ok'
        before = state['calls']
        pg.locator('.inkSpread [data-a="ixRefresh"]').first.click()
        pg.wait_for_timeout(2200)
        text2 = pg.locator('.inkSpread section:last-child').inner_text()
        check('点重试会真正重新请求', state['calls'] > before, '%d -> %d' % (before, state['calls']))
        check('重试成功后显示采样数据', '学习' in text2 and '12' in text2, text2.replace('\n', ' | '))
        pg.screenshot(path='verification/repro/cloud-ok.png')

        # 接口整体不可用时给出连接失败提示
        state['mode'] = 'throw'
        def route2(r):
            u = r.request.url
            if '/api/analytics-shadow' in u:
                r.fulfill(status=500, content_type='application/json', body='{"error":"boom"}')
                return
            route(r)
        pg.unroute('**/*')
        pg.route('**/*', route2)
        pg.evaluate("() => go(5)")
        pg.wait_for_timeout(1800)
        text3 = pg.locator('.inkSpread section:last-child').inner_text()
        check('接口异常时提示无法连接', '无法连接统计接口' in text3, text3.replace('\n', ' | '))
        pg.set_viewport_size({'width': 390, 'height': 844})
        pg.wait_for_timeout(800)
        check('390 宽下诊断文案不撑破布局', pg.evaluate("()=>{const v=document.querySelector('#view');return v.scrollWidth<=v.clientWidth+1}"))
        pg.locator('.inkSpread section:last-child').screenshot(path='verification/repro/cloud-fail-390.png')
        b.close()
finally:
    server.terminate()
print('SUMMARY', sum(1 for x in ok if x), '/', len(ok))
