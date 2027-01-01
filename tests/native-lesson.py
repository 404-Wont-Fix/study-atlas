from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME"),args=['--disable-gpu'])
 page=b.new_page(viewport={'width':360,'height':780},reduced_motion='reduce')
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.set_default_timeout(3000)
 page.route('https://study.test/',lambda r:r.fulfill(content_type='text/html',body="""<!doctype html><meta charset=utf-8><body><script>
 const prefix="test"
 async function api(path,p){
 if(path==='lesson/assets')return {assets:[]}
 if(path==='lesson/scenes')return {plugins:[{id:'talk'},{id:'tiles'}],templates:[{id:'story-node'}]}
 if(path==='study/plan')return {date:'2026-12-30',settings:{dailyNew:2},items:['cat','cup'].map((word,i)=>({bucket:'new',id:word,ability:'meaning_en_zh',row:{word,meaning:i?'杯子':'猫',rev:1,tries:0}}))}
 if(path==='folio'){window.sent=p;return {ok:true}}
 if(path==='lesson/rewards')return {currentDays:3}
 return {result:{title:"测试",intro:"测试开头",lines:["My cup!","My cat!","My cup?","My cat."].map((say,i)=>({who:i%2?"A":"B",say,zh:"测试行",mode:i===1?"tiles":"read",prop:"cup"})),gloss:{my:"我的",cat:"猫",cup:"杯子"},ask:"测试问题",options:["甲","乙","丙"],why:"说明",fork:[{optionId:'a',label:'选猫',say:'My cat.',zh:'我的猫'},{optionId:'b',label:'选杯子',say:'My cup.',zh:'我的杯子'}]}}
 }
 </script></body>"""))
 page.goto('https://study.test/')
 page.add_style_tag(path="dist/assets/matsu.css")
 page.add_script_tag(path="dist/assets/studio.js")
 def click(text):page.get_by_text(text,exact=True).last.click()
 page.evaluate('Atlas.openLesson()')
 page.wait_for_selector('.lx h1')
 assert page.evaluate('document.querySelector(".lx main").scrollWidth<=360')
 def resume():
  page.locator('.lx header button').click()
  page.wait_for_selector('.lx',state='detached')
  page.evaluate('Atlas.openLesson()')
  page.wait_for_selector('.lx h1')
 for i in range(2):
  click('看看意思')
  if i==0:resume()
  page.locator('.lx-learn-foot .lx-go').click()
 def answer(text):
  page.locator('.lx-answer').get_by_text(text,exact=True).click()
  click('检查')
 answer('杯子')
 resume()
 page.locator('.lx-wrong').wait_for()
 click('生成互动故事');click('继续')
 click('继续');click('My');click('cat');click('检查');click('继续')
 click('继续');click('继续');click('甲');click('检查');click('继续')
 click('选猫');resume();assert page.evaluate("JSON.parse(localStorage.getItem('testnativeLesson.1')).path[0]==='a'");click('继续')
 for word in ['cat','杯子','猫','cup','猫','杯子']:
  answer(word);click('继续')
 for i in range(2):
  answer('c');click('继续')
 click('现在不方便听')
 click('猫');click('cat')
 resume()
 assert page.locator('.lx-match-done').count()==2
 click('cup');click('杯子');click('继续')
 page.get_by_text('成绩已同步',exact=False).wait_for()
 assert page.evaluate('sent.events.length===13 && sent.events.filter(e=>e.retry).length===1')
 assert page.evaluate("sent.events.slice(-2).every(e=>e.kind==='英选中' && e.help)")
 assert not errors,errors
 print('Native lesson mobile flow passed')
 b.close()
