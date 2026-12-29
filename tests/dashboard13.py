"""Exercise real fixture event storage and a stubbed AI provider. No live credits."""
from ui_helpers import *
from playwright.sync_api import sync_playwright
port=8976
server=start_fixture(port)
try:
 with sync_playwright() as p:
    browser,t=open_browser(p,1400,960,15000)
    errors=[];calls=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    login(t,port)
    def task(r):
        calls.append(r.request.post_data_json)
        r.fulfill(json={'ok':True,'cached':True,'result':{'summary':'先复习失分知识点','actions':['完成一次独立复测']}})
    t.route('**/api/ai-service/task',task)
    t.locator('#reqCount').wait_for(state='attached')
    info=t.evaluate("""async()=>{
      const id=crypto.randomUUID()
      await api('attempt',{schema:'1.0',p:'WORDS',v:1,id,seconds:30,times:[18,12],acts:[
      {i:1,k:'首次选择',at:4,m:0},{i:1,k:'改选',at:10,m:0},{i:1,k:'草稿纸',at:12,m:2300}],
      answers:[{id:'q1',x:['word','desk'],flag:false,c:'unmarked'},{id:'q2',x:['A'],flag:false,c:'guessed'}]})
      const a=await api('attempt-actions?id='+id)
      const b=await api('review-slice?s=en&i=1&process=1&id='+id)
      sub='en';await go(2);return [a.questions[1],b.rows[0]]
    }""")
    tables=t.evaluate("async()=> (await api('backup-manifest')).tables")
    assert {"response_clock","exam_actions"}.issubset(tables)
    for row in info:
        assert row['seconds']==12 and row['firstAnswer']==4 and row['revisions']==1,row
    assert info[1]['toolMs']==2300
    t.locator('#view [data-a^="result:"]').first.click()
    t.get_by_text('查看逐题过程',exact=True).click()
    t.get_by_text('首答 4 s',exact=False).first.wait_for()
    t.evaluate('go(5)')
    t.locator('.inkPlot').wait_for()
    t.locator('.plan13 .atlasCoach > button').click()
    assert not calls
    t.get_by_text('生成建议',exact=True).click()
    t.get_by_text('完成一次独立复测',exact=True).wait_for()
    assert len(calls)==1 and calls[0]['task']=='report' and len(calls[0]['input']['facts'])<=12
    t.evaluate("""()=>{const p=reportPage(insightData);p.model.days.forEach((d,i)=>{
      d.paper=(i*13%35)*60;d.practice=(i*7%17)*60;d.seconds=d.paper+d.practice;d.n=i*11%35;d.good=Math.floor(d.n*.72);d.events=i*9%39
    });let m=p.model; for(const [k,v] of [['sec','seconds'],['n','n'],['good','good']])m[k]=m.days.reduce((n,d)=>n+d[v],0)
    m.solo=m.good-17;m.before=33120;m.active=27;m.old=[{good:162,n:260}];m.ability=[{kind:'听写',covered:42,solo:21,good:30,n:42}]
    p.data.words={due:16,soon:8,total:230,fresh:15};p.data.tags=[{tag:'主谓一致',n:29,good:18}];p.data.points=[{s:'en',k:'人称代词',n:15,good:10,goal:2,streak:1}]
    p.data.change4=[{s:'en',k:'人称代词',n:8,good:6,total:15,allGood:10}];Atlas.present(document.querySelector('#view'),p)}""")
    for w,h in [(1400,960),(390,844),(320,640)]:
        t.set_viewport_size({'width':w,'height':h})
        t.evaluate("document.querySelector('#view').scrollTop=0")
        shot(t,'verification/dashboard/demo-'+str(w)+'.png')
        assert t.evaluate("()=>{const v=document.querySelector('#view');return v.scrollWidth<=v.clientWidth+1}"),w
    assert not errors,errors
    print('Process summary, timing, opt-in AI, cached answer and 3 widths passed')
finally:
 server.terminate()
