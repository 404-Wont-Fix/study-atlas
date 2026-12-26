from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['node','tests/fixture.mjs'],env=dict(__import__('os').environ,FIXTURE_PORT='8751'),stdout=subprocess.PIPE)
assert s.stdout.readline()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  t=b.new_page(viewport={'width':1320,'height':780})
  t.set_default_timeout(3800)
  t.on('pageerror',lambda err:print(err.stack,flush=True))
  def route(r):
   u=r.request.url
   if u.startswith('https://study.test/'):r.fulfill(path='web/'+(u.split('study.test/')[1].split('?')[0] or 'index.html'))
   elif '/api/' in u:
    resp=r.fetch(url='http://127.0.0.1:8751/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):
   loc=l('[data-a="'+a+'"]')
   for i in range(loc.count()):
    if loc.nth(i).is_visible():loc.nth(i).click();return
   loc.first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('../shots').mkdir(exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='../shots6/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   snap('home');click('nav:12');l('.monthPaper').wait_for();click('calNew');l('#goalTitle').fill('云南专升本');l('#goalDay+.inkSelect').click();l('.miniMonth button[aria-label=下月]').click();l('.miniMonth button[aria-pressed]').nth(3).click();click('calSave:-1');l('.goalTicket strong').wait_for();snap('cal')
   t.get_by_text('今天',exact=True).click();click('calMark');l('.monthPaper').wait_for();click('calMark');l('.monthPaper').wait_for()
   click('nav:11');snap('shelf');click('kit:1');click('sxSound:1');snap('ipa')
   assert t.evaluate('''()=>{for(const b of document.querySelectorAll(".typeTile")){const i=+b.dataset.a.split(":")[1];describeSound(i);if(!b.classList.contains("picked")||document.querySelectorAll(".typeTile.picked").length!==1||!document.querySelector("#soundDetail h2").textContent.includes(phonemes[i].symbol))return false}return true}''')
   click('sxSound:31');click('sxSound:25');click('sxSound:31');assert l('.typeTile.picked').inner_text().startswith('z');click('close');click('kit:1');click('sxTrain:相近音素')
   l('.quizOptions button').first.click(timeout=6000);click('sxQuizNext');click('close')
   t.evaluate('''()=>{window.testSpoken=[];speechSynthesis.speak=u=>{u.onstart?.();testSpoken.push(u.text);setTimeout(()=>u.onend(),80)}}''')
   click('kit:3');l('#voices+.inkSelect').click();l('.inkMenu').wait_for();t.keyboard.press('Escape');assert l('dialog').is_visible();l('#spoken').fill('An example.');click('sxSlow');t.wait_for_timeout(140);assert t.evaluate('testSpoken.at(-1)')=='An example.';click('close')
   click('kit:4');snap('tuner');click('sxTrain:听写');snap('ears');l('#dictate').fill('wrong');click('sxAnswer:0');click('sxQuizNext')
   for i in range(2):
    l('#dictate').fill(t.evaluate('testSpoken.at(-1)'));click('sxAnswer:0');click('sxQuizNext')
   click('sxRetry');l('#dictate').fill(t.evaluate('testSpoken.at(-1)'));click('sxAnswer:0');click('sxQuizNext');click('close')
   click('kit:5');click('sxRecord');t.wait_for_timeout(600);print('mic',l('#soundStatus').inner_text());click('sxRecord');t.wait_for_timeout(250);click('sxMine');click('sxClear');click('close')
   click('kit:0');click('sxSound:0');t.wait_for_timeout(1100);click('sxTrain:字母配对')
   for j in range(8):
    l('.quizOptions button').first.click();click('sxQuizNext')
   click('sxRetry');click('close')
   click('nav:10');snap('cover4');click('fxLibrary');click('nxSelect');l('[data-pick]').first.check();snap('library');click('wcAdd');l('#editWord').fill('cup');l('#editMeaning').fill('杯子');click('wcSave:-1');t.wait_for_timeout(4500);t.get_by_text('cup',exact=True).click();click('fxHome')
   click('wcStart');l('.dealCard').first.wait_for();t.wait_for_timeout(600);click('fxFlip:0');snap('deal4')
   for x in range(1,4):click('fxFlip:'+str(x))
   click('fxCollect');l('.handCard').first.wait_for();t.wait_for_timeout(300);snap('table4')
   t.set_viewport_size({'width':390,'height':844});snap('phoneTable');t.set_viewport_size({'width':1320,'height':780})
   def answer():
    j=t.evaluate('''()=>{const r=readRound(),q=r.queue[0];return q.opts.findIndex(t=>t.id===r.words[q.i].id)}''');click('fxPick:'+str(j));click('fxNext')
   for i in range(40):
    if l('.gapLetter').count():break
    if t.evaluate('!!readRound().queue[0].opts'):answer()
    else:
     t.evaluate('''()=>{const r=readRound(),q=r.queue[0],el=document.querySelector('input:not([type=hidden])');if(!el)throw Error(q.kind);el.value=r.words[q.i].word;el.dispatchEvent(new Event("input",{bubbles:true}))}''')
     click('fxCheck');click('fxNext')
   l('.gapLetter').first.fill('a');snap('press4');click('fxTool:2');click('close');t.reload();l('.gapLetter').first.wait_for();assert l('.gapLetter').first.input_value()=='a';t.context.set_offline(True);t.route('**/api/folio',lambda r:r.abort());click('fxPause');l('dialog').get_by_text('重试').wait_for();t.unroute('**/api/folio');t.context.set_offline(False);l('dialog').get_by_text('重试').click();click('fxResume');l('.gapLetter').first.wait_for()
   for field in l('.gapLetter').all():field.fill('x')
   t.keyboard.press('Enter');l('[data-a=fxNext]').wait_for();assert t.evaluate('readRound().history.at(-1).help')
   click('fxNext');click('fxEnd');t.wait_for_timeout(4500);snap('receipt');click('fxDone')
   t.evaluate('''()=>{speechSynthesis.speak=u=>{u.onstart?.();window.lastSaid=u.text;setTimeout(()=>u.onend(),300)}}''')
   for mode in ['听写','独立回忆']:
    click('fxPlan');l('#scope4').wait_for(state='attached');t.evaluate("""()=>{const el=document.querySelector('#scope4');el.value='all';el.dispatchEvent(new Event('change'))}""");click('nxForward');click('nxForward');snap('config');t.evaluate('''mode=>{document.querySelector('#scope4').value='all';for(const b of document.querySelectorAll('[data-stage]'))b.checked=b.dataset.stage===mode}''',mode);click('nxPreview');click('nxLaunch')
    if mode=='听写':click('fxListen');snap('radio4');t.set_viewport_size({'width':390,'height':844});snap('radMobile');t.set_viewport_size({'width':1320,'height':780})
    else:l('#transcript').wait_for();snap('full4')
    l('#transcript').fill('test');click('fxCheck');click('fxNext');click('fxEnd');click('fxDone')
   click('nav:5');l('.trace').wait_for();snap('results4');t.set_viewport_size({'width':390,'height':844});snap('mobileStats');t.set_viewport_size({'width':1320,'height':780});click('ixChapter:2');snap('words4');click('ixChapter:3');click('ixTime:7')
   t.emulate_media(color_scheme='dark');click('nav:12');snap('dark');t.set_viewport_size({'width':390,'height':844});click('more');click('nav:12');snap('mobile');click('more');click('nav:11');snap('small');t.set_viewport_size({'width':1320,'height':780})
   click('nav:11');click('kit:6');l('#labSource').fill('问题|答案');click('labCover');click('labFlip');click('close')
   click('nav:1');click('start:WORDS');l('[data-slot="0"]').fill('pupil');l('[data-slot="1"]').fill('teacher')
   click('mode') if not l('#q1').count() else None
   l('.choice6 label').first.click();click('guessed:1');l('[data-key=A]').click();l('[data-key=B]').click()
   click('submit');click('send');t.get_by_text('曾在 A 和 B 之间犹豫').wait_for();print('Browser passed')
  except:
   t.screenshot(path='../fail.png');print(l('body').inner_text()[-470:]);raise
finally:s.terminate()
