from playwright.sync_api import sync_playwright
import subprocess,pathlib
s=subprocess.Popen(['env','FIXTURE_PORT=8732','node','tests/fixture.mjs'],stdout=subprocess.PIPE)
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
    resp=r.fetch(url='http://127.0.0.1:8732/api/'+u.split('/api/')[1]);r.fulfill(response=resp)
 
   else:r.abort()
  t.route('**/*',route)
  t.goto('https://study.test/')
  l=t.locator
  def click(a):l('[data-a="'+a+'"]').first.click()
  try:
   l('#pass').fill('sy1_'+'0'*64);l('#connect button').click()
   def snap(name):
    pathlib.Path('../shots').mkdir(exist_ok=True)
    t.wait_for_timeout(630)
    t.screenshot(path='../shots/'+name+'.png')
    print(name,l('body').evaluate('(x)=>[x.scrollWidth,innerWidth,document.querySelector("#view").scrollHeight,document.querySelector("#view").clientHeight]'))
   click('nav:10');l('.depot5').wait_for()
   t.evaluate("""async()=>{ls.sayNew='no';for(let k of [0,30,60])await api('words',{words:Array.from({length:30},(_,i)=>({word:'test'+String.fromCharCode(97+Math.floor((k+i)/26),97+(k+i)%26),meaning:'词'+(k+i)}))})}""")
   for n in [4,8,9,16,20,30]:
    print(t.evaluate("""async n=>{
    const assert=(x,msg)=>{if(!x)throw Error(msg)}
    ls.setItem(folioKey(),JSON.stringify({size:n,goal:100,mode:'mix'}))
    await folioAction('fxStart','')
    const first=readRound(), ids=first.targets, batches=[]
    assert(ids.length===n&&first.words.every(w=>!w.seen),'fresh only')
    assert(first.queue.length===n*7&&first.queue.every(q=>ids.includes(first.words[q.i].id)),'scope')
    for(let h=0;h<Math.ceil(n/8);h++){
     const hand=()=>[...document.querySelectorAll('.dealCard')]
     if(h){const moving=folioAction('fxHand',h);assert($('.gather'),'collect');await folioAction('fxHand',h+1);await moving
      await folioAction('fxHand',h-1);assert(hand().every(b=>b.classList.contains('turned')),'lost')
      await folioAction('fxHand',h)}
     batches.push(hand().length)
     assert(hand().length===Math.min(8,n-h*8),'count')
     await folioAction('fxCollect');assert(readRound().phase==='deal','early')
     for(const b of hand())await folioAction('fxFlip',b.dataset.a.split(':')[1],b)
     if(h===0){
      await folioAction('fxPause');await folioAction('fxResume')
      assert(readRound().targets.join()===ids.join()&&readRound().seen.length===hand().length,'resume')
     }
    }
    await folioAction('fxCollect')
    while(readRound().phase==='test'){
     const r=readRound(),q=r.queue[0],w=r.words[q.i]
     assert(ids.includes(w.id),'foreign')
     q.heard=true;r.text=w.word
     for(const g of gaps())g.value=r.typed[g.dataset.pos]=w.word[g.dataset.pos]
     saveRound(r)
     await folioAction(q.opts?'fxPick':'fxCheck',q.opts?.findIndex(t=>t.id===w.id))
     assert(readRound().lock?.ok,'grade '+q.kind)
     await folioAction('fxNext')
    }
    const r=readRound()
    assert(!r.events.length&&r.history.length===8*n&&r.history.every(e=>ids.includes(e.id)&&!e.solo),'sync')
    if(n===30){await nightAction('nxHistory');assert(readRound().words.some(w=>!ids.includes(w.id)),'missing history');discardRound()}
    else await folioAction('fxDone')
    return [n,batches,r.history.length]
    }""",n),flush=True)
  except:
   print(l('body').inner_text()[-200:]);raise
finally:s.terminate()
