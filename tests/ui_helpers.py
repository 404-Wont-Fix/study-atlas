import os
import subprocess

BASE = 'https://study.test/'
TOKEN = 'sy1_' + '0' * 64


def start_fixture(port):
    env = dict(os.environ, FIXTURE_PORT=str(port))
    server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
    assert server.stdout.readline().decode().strip() == 'ready', 'fixture did not start'
    return server


def install_routes(page, port):
    def route(r):
        u = r.request.url
        if u.startswith(BASE):
            r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
        elif '/api/' in u:
            resp = r.fetch(url='http://127.0.0.1:%d/api/' % port + u.split('/api/')[1])
            r.fulfill(response=resp)
        else:
            r.abort()

    page.route('**/*', route)


def open_browser(p, width=1320, height=800, timeout=7000):
    browser = p.chromium.launch(
        executable_path=os.environ.get('CHROMIUM'),
        args=['--no-sandbox', '--disable-gpu', '--use-fake-device-for-media-stream',
              '--use-fake-ui-for-media-stream'],
    )
    page = browser.new_page(viewport={'width': width, 'height': height})
    page.set_default_timeout(timeout)
    return browser, page


def login(page, port):
    install_routes(page, port)
    page.goto(BASE)
    page.locator('#pass').fill(TOKEN)
    page.locator('#connect button').click()
    page.locator('nav').first.wait_for()


def _pick(page, selector):
    page.wait_for_function(
        """s=>[...document.querySelectorAll(s)].some(e=>{
          const r=e.getBoundingClientRect()
          return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'
        })""",
        arg=selector,
    )
    for el in page.locator(selector).all():
        if el.is_visible():
            return el
    raise AssertionError('no visible element ' + selector)


def click(page, action):
    _pick(page, '[data-a="%s"]' % action).click()


def lab(page, action):
    _pick(page, '[data-lab="%s"]' % action).click()


def goto_words(page):
    click(page, 'nav:10')
    page.locator('.depot5').wait_for()


def seed_seen_words(page):
    page.evaluate("""async()=>{
      let words=(await api('words')).rows
      for(const w of words) await api('word',{action:'edit',...w,example:'My friends come to my home every week with the '+w.word+'.'})
      words=(await api('words')).rows
      await api('folio',{batch:crypto.randomUUID(),round:crypto.randomUUID(),events:words.map(w=>({actionId:crypto.randomUUID(),kind:'初识',id:w.id,input:'',rev:w.rev,base:w.tries,day:studyDay(),seconds:3}))})
      await go(10)
    }""")
    page.locator('.depot5').wait_for()


def shot(page, path):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    page.wait_for_timeout(250)
    page.screenshot(path=path)
