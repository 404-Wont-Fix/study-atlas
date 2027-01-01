"""Runs against the isolated host and a local synthesized silence fixture. No external calls."""
from ui_helpers import start_fixture,open_browser,login
from playwright.sync_api import sync_playwright
import base64,io,wave
port=8987
f=io.BytesIO()
with wave.open(f,'wb') as wav:
 wav.setparams((1,2,16000,0,'NONE',''))
 wav.writeframes(bytes(6400))
data=base64.b64encode(f.getvalue()).decode()
server=start_fixture(port)
try:
 with sync_playwright() as p:
  b,t=open_browser(p,1440,810,6500)
  errors=[]; requests=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  login(t,port)
  t.route('**/speech/config',lambda r:r.fulfill(json=dict(ready=True,configured=True)))
  def play(r):
   x=r.request.post_data_json
   requests.append(x)
   if x['text']=='fail':r.fulfill(status=502,json={'error':'服务不可用'})
   else:r.fulfill(json={'audio':data,'mime':'audio/wav'})
  t.route('**/speech/play',play)
  t.evaluate("()=>{window.spoken=[];speechSynthesis.speak=u=>{spoken.push(u.text);u.onstart?.();u.onend?.()}}")
  t.evaluate('go(7)')
  box=t.locator('.voice-design')
  def click(name):box.get_by_text(name,exact=True).first.click()
  click('小米 MiMo')
  models=box.locator('[aria-label="语音模型"]')
  for size in [(1440,810),(360,640)]:
   t.set_viewport_size(dict(width=size[0],height=size[1]))
   for suffix in ['-voicedesign','','-voiceclone']:
    models.select_option('mimo-v2.5-tts'+suffix)
    assert box.locator('textarea').count()==int(suffix=='-voicedesign')
    assert box.locator('[aria-label="预置音色"]').count()==int(not suffix)
    if suffix=='-voiceclone':
     box.locator('input[type=file]').set_input_files(dict(name='test.wav',mimeType='audio/wav',buffer=f.getvalue()))
     box.get_by_text('test.wav',exact=False).first.wait_for()
     box.locator('[type=checkbox]').check()
    click('保存朗读设置')
    assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
    with t.expect_request('**/speech/play'):click('试听')
    box.get_by_text('正在使用 MiMo 朗读',exact=True).wait_for()
    t.wait_for_timeout(230)
    req=requests[-1]
    assert req['model']=='mimo-v2.5-tts'+suffix
    assert ('reference' in req)==(suffix=='-voiceclone')
    assert ('voice' in req)==(suffix=='')
    assert ('design' in req)==(suffix=='-voicedesign')
    assert not t.evaluate("JSON.stringify(localStorage).includes('data:audio/')")
  assert t.evaluate("pronounce('apple')") is True
  assert requests[-1]['text']=='apple'
  assert t.evaluate("pronounce('fail')") is True
  assert t.evaluate('spoken')==['fail']
  t.evaluate("()=>{pronounce('old');stopSound()}")
  t.wait_for_timeout(400)
  assert t.evaluate('spoken')==['fail']
  click('浏览器语音');click('保存朗读设置')
  assert t.evaluate("pronounce('local')") is True
  assert t.evaluate('spoken')==['fail','local']
  assert not errors,errors
  print('Speech UI and host fallback passed')
  b.close()
finally:
 server.terminate()
 server.wait()
