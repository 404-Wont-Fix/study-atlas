"""Controlled plan snapshots. Run after build:web with CHROME set."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
shots=os.environ.get('LESSON_SHOTS')
if shots: Path(shots).mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-gpu'])
 page=b.new_page(reduced_motion='reduce')
 page.set_default_timeout(2200)
 errors=[]
 page.on("pageerror",lambda e:errors.append(str(e)))
 page.route("https://study.test/**",lambda r:r.fulfill(path="dist/"+r.request.url.split("study.test/")[1]) if "/assets/" in r.request.url else r.fulfill(content_type="text/html",body="""<!doctype html><meta charset=utf-8><body><script>
 const prefix='case',api=async path=>path==='study/plan'?window.plan:{assets:[]};
 </script><link rel="stylesheet" href="/assets/matsu.css"><script src="/assets/studio.js"></script>"""))
 page.goto('https://study.test/')
 page.evaluate("""()=>{window.plan={date:'2026-12-30',settings:{dailyNew:8},items:['apple','cup','milk','bread','cat','extraordinary'].map((word,i)=>({id:word,bucket:'new',ability:'meaning_en_zh',row:{id:word,word,meaning:['苹果','杯子','牛奶','面包','猫','不寻常的，特别出色的，非同一般的'][i],rev:1,tries:0}}))}}""")
 def load(mode,id='apple',**data):
  page.evaluate("""([mode,id,data])=>{
   document.querySelector('dialog.lx')?.close();
  }""",[mode,id,data])
  page.wait_for_selector('.lx',state='detached')
  page.evaluate("""([mode,id,data])=>{
    const words=plan.items.map(x=>({...x.row}));
    if(data.mapped)words[0].phonics={status:'verified',segments:[{start:1,end:3,letters:'pp',phoneme:'p',status:'verified',audioReady:true}]};
    if(data.context)words[0].verifiedContext=data.context;
    const step={mode,id,group:words.slice(0,4).map(x=>x.id),...data};
    localStorage.setItem('casenativeLesson.1',JSON.stringify({words,steps:[step,...Array(6).fill({mode:'learn',id})],date:plan.date,goal:8,index:0,events:[],history:data.unit?words.slice(0,3):[],batch:crypto.randomUUID(),total:0,correct:0,combo:0}));
    Atlas.openLesson()
  }""",[mode,id,data])
  page.wait_for_selector('.lx h1')
 def check(name):
  page.wait_for_timeout(42)
  dims=page.evaluate("""()=>{const el=document.querySelector('.lx main');return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight, ...[...el.querySelectorAll('button,input')].filter(x=>x.offsetWidth&& (x.getBoundingClientRect().right>innerWidth+2||x.getBoundingClientRect().left< -2)).map(x=>x.className)]}""")
  if dims[0]>1 or dims[1]>3 or len(dims)>2: print(w,name,dims,flush=True)
  if shots and w in (360,1440):page.screenshot(path=f'{shots}/{w}-{name}.png')
  if dims[0]>1 or len(dims)>2:errors.append((w,name,dims))
 for w,h in [(360,640),(1440,810),(390,844),(1280,720),(320,568),(1920,1080)]:
  page.set_viewport_size(dict(width=w,height=h))
  page.evaluate("d=>document.documentElement.classList.toggle('dark',d)",w in (390,1920))
  for m in ['learn','image','picture','listen','audioMeaning','gap','meaning','reverse','recall','dictation','match','rebuild']:
   load(m,'cat' if m=='learn' else 'apple')
   check(m)
   if m=='learn':
    page.get_by_text('看看意思').click();check('revealed')
   if m=='image':
    tiles=page.locator('.lx-pics button')
    assert tiles.count()==4
    tiles.first.click();tiles.last.click()
    assert tiles.last.get_attribute('aria-pressed')=='true'
    check('selected')
    page.locator('.lx-answer .lx-go').click()
    page.locator('.lx-fb-dock').wait_for()
    check('feedback')
   if m=='rebuild':
    for t in 'apple':
     page.locator('.lx-pool button:enabled').filter(has_text=t).first.click()
    page.locator('.lx-built button').last.click()
    page.locator('.lx-pool button:enabled').first.click()
    page.locator('.lx-answer .lx-go').click()
    page.locator('.lx-ok').wait_for()
  load('gap',part=0,mapped=True)
  assert page.locator('.lx-slot').inner_text().replace('\n','')=='a＿le'
  page.locator('.lx-answer').get_by_text('pp',exact=True).click()
  page.locator('.lx-answer .lx-go').click()
  page.locator('.lx-ok').wait_for()
  load('meaning',mapped=True,unit=True)
  page.locator('.lx-answer').get_by_text('苹果',exact=True).click()
  page.locator('.lx-answer .lx-go').click()
  page.locator('.lx-ok').wait_for()
  page.get_by_text('单元检测 ·',exact=False).first.click()
  page.locator('.lx-fb-dock .lx-go').click()
  page.locator('.lx-answer input').fill('apple')
  check('unit')
  assert not page.get_by_text('需要提示').count()
  page.locator('.lx-answer .lx-go').click()
  page.locator('.lx-ok').wait_for()
  for target in ['杯子','milk']:
   page.locator('.lx-fb-dock .lx-go').click()
   page.locator('.lx-answer').get_by_text(target,exact=True).click()
   page.locator('.lx-answer .lx-go').click()
   page.locator('.lx-ok').wait_for()
  assert page.evaluate("JSON.parse(localStorage.getItem('casenativeLesson.1')).unit.length===3")
  load('learn','extraordinary');check('no-art')
  load('story',line=3,story=dict(title='午后',intro='两个朋友在休息。',lines=[dict(who='A' if i%2==0 else 'B',say=t,zh='例句',mode='read',prop='cup') for i,t in enumerate(['Hi!','An apple?','Yes, please.'])],gloss={},ask='想要什么？',options=['苹果','面包','水'],why='例题'))
  check('story')
  load('context',context=dict(id='verified',kind='phrase',sentence='apple and milk',options='["和","苹果","牛奶","茶"]',answer_key='[["苹果","和","牛奶"]]'))
  check('phrase')
  for x in ['苹果','和','牛奶']:page.locator('.lx-pool').get_by_text(x,exact=True).click()
  page.locator('.lx-answer .lx-go').click()
  page.locator('.lx-ok').wait_for()
  for kind,pool,key in [('sentence',['An','apple','cup'],['An','apple']),('cloze',['apple','cup'],['apple']),('reply',['Yes, please.','Goodbye!'],['Yes, please.']),('choice',['Yes','No'],['No'])]:
   load('context',context=dict(id='demo',kind=kind,sentence='An apple?',translation='一个苹果？',options=json.dumps(pool),answer_key=json.dumps([key])))
   check(kind)
   for x in key:page.locator('.lx-answer').get_by_text(x,exact=True).click()
   page.locator('.lx-answer .lx-go').click()
   if kind=='choice':
    page.wait_for_selector('.lx-learn')
    assert page.evaluate("JSON.parse(localStorage.getItem('casenativeLesson.1')).events.length")==0
   else:page.locator('.lx-ok').wait_for()
 assert not errors,errors
 print('Lesson layout and interactions passed')
 b.close()
