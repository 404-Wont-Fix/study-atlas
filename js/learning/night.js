// Shared plan compiler. The preview owns the exact prompts later committed to the round.
const modes5=['初识','英选中','中选英','拼写','独立回忆','听音选词','听音选义','听写','自然拼读','句中词义']
const presets5={
 '完整学习':modes5.slice(0,8),'专升本应试':['初识','英选中','中选英','拼写'],'只看卡片':['初识'],'双向匹配':['英选中','中选英'],'拼写与默写':['拼写','独立回忆'],'听力专项':modes5.slice(5,8),'语境专项':['句中词义'],'按薄弱项':['自适应']
}
const picks5=new Map()
let select5=false,cache5,draft5,preview5
const voice5='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q6 7 0 14"/></svg>'
const clean5=x=>x.replace(/[（(][^()（）]*[）)]/g,'').trim()||x
let today51=0
const rule5=()=>({modes:presets5['专升本应试'],counts:{},rounds:1,minutes:0,review:10,flow:'ordered',...plan4(),mode:plan4().mode==='mix'&&!plan4().explicit51?'fresh':plan4().mode})
const profiles5=()=>JSON.parse(ls.getItem(folioKey()+'profiles')||'[]')
// 收藏词单：纯前端按词库前缀存 localStorage，不占用后端字段
const stars5=()=>new Set(JSON.parse(ls.getItem(folioKey()+'stars')||'[]'))
const ready5=w=>({...w,state:typeof w.state==='string'?JSON.parse(w.state):w.state||{}})
async function pool5(){
 let off=0,out=[]
 do{
  const data=await api('words?bulk=1&offset='+off)
  out.push(...data.rows.map(ready5));off=data.next
 }while(off!=null)
 return out
}
let day5state=null
function dayGroups5(field,all){
 const map=new Map()
 for(const w of all){
  const ts=Number(w[field])||0
  if(!ts)continue
  const day=studyDay(ts*1000)
  if(!map.has(day))map.set(day,[])
  map.get(day).push(w)
 }
 return [...map.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([day,words])=>({day,words}))
}
function dayPeek5(p){
 const g=dayGroups5('added',cache5||[]).find(x=>x.day===(p.day||studyDay()))
 return '<p class=dayPeek5>'+(g?'共 '+g.words.length+' 词：'+g.words.map(w=>E(w.word)).join(' · '):'这一天还没有录入的词条。')+'</p>'
}
function dayPick5(){
 day5state={field:'added',day:null,sel:new Set()}
 renderDay5()
}
function renderDay5(){
 const st=day5state,groups=dayGroups5(st.field,cache5||[])
 if(!groups.some(g=>g.day===st.day)){
  st.day=groups.length?groups[0].day:''
  st.sel=new Set(groups.length?groups[0].words.map(w=>w.id):[])
 }
 const cur=groups.find(g=>g.day===st.day),n=cur?cur.words.length:0
 const dates=groups.map(g=>btn('<b>'+E(g.day.slice(5))+'</b><small>'+g.words.length+' 词</small>','nxDaySel:'+g.day,'dayDate5','aria-pressed="'+(g.day===st.day)+'"')).join('')
 const words=(cur?cur.words:[]).map(w=>btn('<b>'+E(w.word)+'</b><small>'+E(w.meaning)+'</small>','nxDayWord:'+w.id,'dayWord5','aria-pressed="'+(st.sel.has(w.id))+'"')).join('')
 $('dialog').innerHTML='<section class="planner5 dayPick5">'+stampLabel('DATE LEDGER　/　按日期挑词')+'<h2>先选日期，再勾选当天的词</h2><p>'+(st.field==='added'?'按录入日':'按首次学习日')+'分组 · '+groups.length+' 天 / '+groups.reduce((s,g)=>s+g.words.length,0)+' 词</p>'+row(btn('录入日','nxDaySrc:added','','aria-pressed="'+(st.field==='added')+'"')+btn('首次学习日','nxDaySrc:met','','aria-pressed="'+(st.field==='met')+'"'))+'<div class=dayBody5><div class=dayDates5 role=list aria-label="日期">'+(dates||'<p>没有日期记录。</p>')+'</div><div><div class=split><b id=dayCount>'+(st.day||'—')+' · 已选 '+st.sel.size+' / '+n+'</b>'+row(btn('全选','nxDayAll')+btn('清空','nxDayNone'))+'</div><div class=dayWords5 role=list aria-label="词条">'+(words||'<p>这一天没有词条。</p>')+'</div></div></div>'+split(btn('← 返回调整','nxDayBack')+btn('练习所选 →','nxDayGo','primary'))+'</section>'
}
function home5(m,r){
 today51=m.newDone||0;const p=rule5(),done=m.newDone||0,old=Math.max(0,m.done-done)
 const fresh=(m.plan?.new?.target??p.goal)>0&&m.fresh>0&&(done<p.goal||m.total===m.fresh),action=fresh?'开始新词学习':m.due?'开始到期复习':m.weak?'开始薄弱强化':'开始巩固练习'
 const ticket=(name,n,target)=>'<div><small>'+name+(n>target?' · 超额 '+(n-target):'')+'</small><b>'+n+' <sup>/ '+target+'</sup></b>'+bar(target?Math.min(100,n*100/target):100)+'</div>'
 return '<section class=depot5><article><div class=sky5><i></i><span>✦</span><span>✧</span></div><div class=dispatch5><small>✧　拾 页 夜 航　　 WORDS　/　07</small><h2>'+(r?'上次的灯还亮着':'今晚，从这里出发')+'</h2><p>'+E(r?'已保留上次的练习位置':!m.total?'词库为空，添加单词后即可学习':fresh?'今日未学优先　·　初识 → 匹配 → 拼写 → 听写':'仅复习已学词　·　到期优先，再练薄弱能力')+'</p>'+(m.plan?'<p>今日计划　'+m.plan.counts.new+'/'+m.plan.new.target+' 新词 · '+m.plan.counts.review+' 复习 · '+m.plan.counts.weak+' 薄弱 · '+m.plan.counts.context+' 语境 · '+m.plan.estimatedMinutes+' / 预算 '+m.plan.budget.minutes+' 分钟'+(m.plan.due.coreBacklog?' · 核心延后 '+m.plan.due.coreBacklog:'')+(m.plan.due.auxBacklog?' · 辅助延后 '+m.plan.due.auxBacklog:'')+(m.plan.new.shortfall?' · 词库缺 '+m.plan.new.shortfall+' 新词':'')+(m.plan.budget.insufficient?' · 完整约 '+m.plan.budget.requiredMinutes+' 分钟，超预算':'')+'</p>':'')+row(r?r.folio?btn('继续本轮 →','fxResume','primary')+btn('提前结算','fxEnd')+btn('自定路线','fxPlan'):resumeControls():(m.total?btn(action+' →','wcStart','primary')+btn('按今日计划开始','nxPlan')+(m.plan?.suggestReview?btn('积压较多 · 先复习','nxReviewFirst'):''):btn('添加第一个词','wcAdd','primary'))+btn('自定路线','fxPlan')+(p.explicit51?btn('默认方案','nxDefault'):''))+'</div><div class=ticket5><small>BOARDING PASS　 /　'+studyDay()+'</small>'+ticket('今日新接触',done,m.plan?.new?.target??p.goal)+ticket('今日复习',old,p.review)+'<div class=barcode5></div></div></article><div class=nlGates><button type=button data-lab=menu class=islandGate>'+Voyage.scene('letters')+'<span><b>拾光群岛</b>趣味练习　·　六个主场景 · 八条探索路线</span><i>启航 →</i></button><button type=button data-lab=railDirect class=nlGate><span><small>夜行专列　/　08</small><b>星轨列车</b>句子排序　→</span>'+RailArt.engine+'</button>'+TypeDesk.gate+'</div><section><div><h3>选择一条路线</h3>'+[['fresh','初见新词',m.fresh,'今日录入优先'],['due','到期复习',m.due,'按等待时间'],['weak','薄弱强化',m.weak,'追踪失误和提示'],['all','自由练习',m.total,'从整个词库挑选']].map(([k,label,n,tip],i)=>btn('<i>0'+(i+1)+'</i><b>'+label+'</b><small>'+tip+'</small><strong>'+n+'　↗</strong>','nxRoute:'+k,'line5',r?'disabled':'')).join('')+'</div><div class=lexicon5><small>随身词典　/　LEXICON</small><h2>'+m.total+' <small>个词条</small></h2>'+btn('个人词库 →','fxLibrary','primary')+'<p>最近学过</p><b>'+((m.recent||[]).map(w=>E(w.word)).join(' · ')||'翻开第一张单词卡吧')+'</b></div></section>'+split(row(btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt'))+row(btn('自动读 · '+(ls.sayNew==='no'?'关':'开'),'libSpeak','link')+btn('学习轨迹 ↗','nav:5','link')))+'</section>'
}
function library5(data,r,html){
 const lead=html
 // 记住最近一次自选词单，方便对同一批词反复练习
 const lastPicked=JSON.parse(ls.getItem(folioKey()+'picked')||'[]')
 if(!data.rows.length)return '<div class=shelf4>'+row(btn('← 学习空间','fxHome')+btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt'))+lead+'<p>暂时没有匹配的单词</p></div></div>'
 const starredIds=stars5()
 return '<div class=shelf4>'+split(btn('← 学习空间','fxHome')+row('<button type=button class=inkLaunch data-lab=menu>✦ 趣味练习</button>'+btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt')+btn(select5?'退出多选':'多选','nxSelect')+(select5?btn('练习所选 · '+picks5.size,'nxPicked','primary',r?'disabled':''):'')+(!select5&&lastPicked.length?btn('练习上次所选 · '+lastPicked.length,'nxPickLast','',r?'disabled':''):'')))+lead+'<section class=lex5>'+data.rows.map((w,i)=>{
 const x=lesson(w),s=ready5(w).state
 return '<div class="entry5">'+(select5?'<input type=checkbox aria-label="选择 '+E(w.word)+'" data-pick="'+i+'" '+(picks5.has(w.id)?'checked':'')+'>':'')+btn(voice5,'wcRead:'+i,'play5','aria-label="朗读 '+E(w.word)+'"')+'<details><summary><span><b>'+E(w.word)+'</b> <small>'+E(x.ipa?'/'+x.ipa+'/':'')+'</small></span><span>'+E([x.pos,w.meaning].filter(Boolean).join(' · '))+'</span>'+tag('L'+(w.mastery||0)+' · '+(w.tries?stages[w.level]:w.seen?'已初识':'未学'))+'</summary><p>'+E(w.example)+'</p>'+skills4.map(k=>'<small>'+k+' · '+(s[k]?'独立连对 '+s[k].streak+' / 错 '+s[k].errors:'未测')+'</small>').join('　')+'<p>初识 '+date4(w.met)+'　最近 '+date4(w.last)+'　下次 '+date4(w.due)+'</p>'+row(['拼读','资料','进度','编辑','删除'].map((t,j)=>btn(t,['libSound','libTeach','libResults','wcEdit','wcRemove'][j]+':'+i,j===4?'danger':'')).join(''))+'</details>'+btn(starredIds.has(w.id)?'★ 已收藏':'☆ 收藏','nxStar:'+i,'link')+btn('练习','nxSingle:'+i,'link',r?'disabled':'')+'</div>'
 }).join('')+'</section></div></div>'
}
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-pick]'))return
 const w=ledger[+e.target.dataset.pick]
 if(e.target.checked)picks5.set(w.id,w);else picks5.delete(w.id)
 $('[data-a=nxPicked]').textContent='练习所选 · '+picks5.size
})
function tuner5(){
 return '<section class=tuner5><header><div><small>STUDIO　/　07　　 ●　ON AIR</small><h2>选一段练耳时间</h2><div class=dial4><i></i>88　　 92　　 96　　 100　　 104　　 108</div></div><div class=grille></div></header>'+row('<label>词库范围'+choose('range',[['all','全部单词'],['new','未学'],['studied','学过'],['due','待复习'],['weak','曾出错'],['mastered','已过关']],'all')+'</label><label>题量上限<input type=number id=ears5 min=1 max=40 value=8></label>')+'<div class=channels5>'+['听音选词','听音选义','听写','近音词','词义认读','相近音素'].map((x,i)=>btn('<small>CH　0'+(i+1)+'　 ──</small><b>'+x+'</b><small>'+['听发音，辨拼法','听发音，找中文','凭声音写出单词','分辨一音之差','英文配对中文','对比易混音标'][i]+'</small>','sxTrain:'+x)).join('')+'</div><small>近音词需要已核对的拆音。相近音素使用音标录音库。</small><p id=trainMsg role=status></p></section>'
}
async function configure5(mode,ids){
 if(readRound())return modal('<h2>有一轮练习尚未完成</h2><p>保留进度继续，或提前结算后再自定路线。</p>'+row(btn('返回','close')+btn('提前结算','fxEnd')+btn('继续本轮','nxContinue','primary')))
 step6=1
 cache5=await pool5()
 if(page!==10)return
 draft5=rule5()
 if(mode)Object.assign(draft5,{mode,modes:mode==='weak'||mode==='due'?['自适应']:presets5['完整学习']})
 if(ids){Object.assign(draft5,{mode:'picked',ids,size:Math.min(120,ids.length)});ls.setItem(folioKey()+'picked',JSON.stringify(ids))}
 render5()
}
let step6=1
const notes6=['翻卡看中文并听读','看英文，选释义','看中文，选单词','填上缺少的字母','只看中文，完整默写英文','听发音，选拼写','听发音，选释义','听完写出完整单词','按字母组辨音','看例句判断词义','按薄弱项与复习间隔出题']
function render5(){
 const p=draft5,d=$('dialog'),list=profiles5()
 const scopes=[...scope4,['starred','已收藏'],['today','今日录入'],['recent7','近七日录入'],['day','指定录入日'],['batch','同一录入时刻'],['yesterday','昨天最后练习'],['errors','曾经答错'],['passed','阶段达标'],...skills4.map(k=>['weak'+k,k+'薄弱'])]
 if(p.ids)scopes.push(['picked','手动选择'])
 const numeric=(k,t,min,max)=>'<label>'+t+'<input type=number min='+min+' max='+max+' data-num="'+k+'" value="'+(k==='minutes'&&!p[k]?'':p[k]??'')+'" placeholder="不限时"></label>'
 const order=[...new Set(['初识',...p.modes,...modes5,'自适应'])]
 const presets=Object.entries(presets5).map(([t,arr],i)=>btn(t,'nxPreset:'+i,'','aria-pressed="'+(arr.join()===p.modes.join())+'"')).join('')
 const howMany=q=>selectWords5({...q,size:cache5.length},cache5).length
 const avail=howMany(p)
 const saved=list.map((o,i)=>row(btn(E(o.name),'nxLoad:'+i)+btn('×','nxDrop:'+i,'link','aria-label="删除方案 '+E(o.name)+'"'))).join('')
 const dates=[...new Set(cache5.map(w=>w.added).filter(Boolean))].sort((a,b)=>b-a)
 const hints=['未学与到期词一起练','按录入时间从近到远','先练等待最久的词','上次出错或用过提示','所有状态都可选','只练已接触的词']
 const choices=scopes.slice(0,6).map(([k,t],i)=>btn('<b>'+t+' · '+howMany({...p,mode:k})+'</b><small>'+hints[i]+'</small>','nxScope:'+k,'','aria-pressed="'+(k===p.mode)+'"')).join('')
 const steps=order.map(k=>'<label><input type=checkbox data-stage="'+k+'" '+(p.modes.includes(k)?'checked':'')+'><span><b>'+(k==='独立回忆'?'独立回忆 · 默写':k)+'</b><small>'+notes6[[...modes5,'自适应'].indexOf(k)]+'</small></span></label>').join('')
 const advanced=order.map(k=>'<div data-extra="'+k+'">'+k+'<input type=number min=1 max=120 placeholder="练习全部" aria-label="'+k+'题量上限" data-count="'+k+'" value="'+(p.counts[k]||'')+'">'+(k==='初识'?'':btn('↑','nxUp:'+k,'link','aria-label="前移'+k+'"'))+'</div>').join('')
 const body='<section class="planner5 wizard6">'+split(stampLabel('航线规划　 /　 0'+step6+'　 ·　 04')+btn('关闭 ×','close','link'))+bar(25*step6)+
 '<div data-step6=1><h2>这次想练哪些词？</h2><div class=scope6>'+choices+'</div><label>全部范围与专项筛选'+choose('scope4',scopes,p.mode)+'</label><label id=dayline>录入日<input type=date id=day5 value="'+E(p.day||studyDay())+'"></label>'+(p.mode==='day'?dayPeek5(p):'')+'<div class=dayOpen5><small>按日期核对、精确勾选具体词条</small>'+btn('日期词表','nxDayPick')+'</div><label id=batchline>同秒录入'+choose('batch5',dates.map(x=>[String(x),new Date(x*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})]),String(p.batch))+'</label>'+ (saved?'<h3>已存路线</h3>'+row(saved):'')+'</div>'+
 '<div data-step6=2><h2>本轮练多少词？</h2><p>可选 '+avail+' 词。初识时每批最多 8 张牌，同一词可在多个阶段出现。</p>'+row([...new Set([10,20,30,Math.min(120,avail)])].filter(Boolean).map(n=>btn(n===Math.min(120,avail)?(avail>120?'本轮最多 120':'全部 '+n):n+' 词','nxAmount:'+n,'','aria-pressed="'+(p.size===n)+'"')).join(''))+'<div class=spec5>'+numeric('size','自定词数 · 1–120',1,120)+'<label>选词顺序'+choose('rank4',rank4,p.order)+'</label></div><p>到期词按到期时间优先。题量和训练轮数可在下一步调整。</p></div>'+
 '<div data-step6=3><h2>用什么方式练习？</h2>'+row(presets)+'<div class=scope6>'+steps+'</div><details id=advanced6><summary>调整顺序、题量及复测</summary><div class=spec5><label>训练策略'+choose('flow5',[['ordered','按列表顺序'],['mix','打乱题目']],p.flow)+'</label>'+numeric('rounds','轮数 · 初识仅一次',1,6)+numeric('minutes','目标分钟',1,300)+'</div><label><input type=checkbox id=retest6 '+(p.retest===false?'':'checked')+'> 错题及提示题间隔复测</label><p>每项的题量上限可留空。初识上限会限定整轮词单。↑ 前移阶段。</p><div class=limits6>'+advanced+'</div></details><details><summary>保存方案与每日目标</summary>'+row('<input id=profile5 maxlength=22 placeholder="方案名">'+btn('另存方案','nxStore'))+'<div class=spec5><div class=quickGoals>'+[0,5,10,15,20,30,50].map(n=>btn(n+' 词','nxGoal:'+n,'','aria-pressed="'+(p.goal===n)+'"')).join('')+'</div>'+numeric('goal','自定义新词 0–100',0,100)+numeric('dailyMinutes','每日时间预算（分钟）',5,180)+'</div><p>仅保存为默认时更新每日目标。首页智能入口始终按学习进度安排。</p>'+btn('保存为默认','fxSave')+'</details></div><p id=planMsg role=alert></p>'+split(btn(step6===1?'取消':'← 上一步',step6===1?'close':'nxBack')+btn(step6===3?'预览本轮 →':'下一步 →',step6===3?'nxPreview':'nxForward','primary'))+'</section>'
 if(d.open)d.innerHTML=body;else modal(body)
 d.scrollTop=0
 for(const x of d.querySelectorAll('[data-step6]'))x.hidden=+x.dataset.step6!==step6
 $('#scope4').onchange=()=>{if(parse5())render5()}
 $('#day5').onchange=e=>{if(p.mode==='day'){p.day=e.target.value;render5()}}
 $('#dayline').hidden=p.mode!=='day';$('#batchline').hidden=p.mode!=='batch'
 d.querySelector('[data-num=size]').oninput=e=>d.querySelectorAll('[data-a^="nxAmount:"]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a==='nxAmount:'+e.target.value))
 const sync=()=>{
 const arr=[...d.querySelectorAll('[data-stage]:checked')].map(e=>e.dataset.stage)
 for(const x of d.querySelectorAll('[data-extra]'))x.hidden=!arr.includes(x.dataset.extra)
 for(const x of d.querySelectorAll('[data-a^="nxPreset:"]'))x.setAttribute('aria-pressed',Object.values(presets5)[+x.dataset.a.split(':')[1]].join()===arr.join())
 }
 d.querySelectorAll('[data-stage]').forEach(x=>x.onchange=sync);sync()
}
function parse5(){
 const p=draft5
 for(const x of document.querySelectorAll('.wizard6 input[type=number]')){
  if(!x.value&&(x.dataset.count||x.dataset.num==='minutes')){if(x.dataset.count)delete p.counts[x.dataset.count];else p.minutes=0;continue}
  if(!x.value||!x.checkValidity()){$('#planMsg').textContent='请填写 '+x.min+' 到 '+x.max+' 之间的整数';x.focus();return false}
  if(x.dataset.num)p[x.dataset.num]=+x.value;else p.counts[x.dataset.count]=+x.value
 }
 Object.assign(p,{retest:$('#retest6').checked,mode:$('#scope4').value,day:$('#day5').value,batch:$('#batch5').value,flow:$('#flow5').value,order:$('#rank4').value,modes:[...document.querySelectorAll('[data-stage]:checked')].map(x=>x.dataset.stage)})
 return true
}

function selectWords5(p,all){
 const today=studyDay(),weak=w=>Object.values(w.state).some(t=>t.weak)||(!Object.keys(w.state).length&&w.errors)
 const take=w=>{
 const date=w.added&&studyDay(w.added*1000)
 switch(p.mode){
 case 'picked':return p.ids.includes(w.id)
 case 'starred':return stars5().has(w.id)
 case 'day':return date===p.day
 case 'today':return date===today
 case 'recent7':return date&&date>=studyDay(Date.now()-6*86400000)
 case 'batch':return w.added&&String(w.added)===p.batch
 case 'yesterday':return w.last&&studyDay(w.last*1000)===studyDay(Date.now()-86400000)
 case 'errors':return w.errors||Object.values(w.state).some(t=>t.errors)
 case 'passed':return w.level===4||Object.values(w.state).some(t=>t.streak>=2)
 case 'fresh':return !w.seen
 case 'studied':return w.seen
 case 'due':return w.seen&&w.due<=Date.now()/1000
 case 'weak':return weak(w)
 case 'all':return true
 default:return w.state[p.mode.slice(4)]?.weak
 }}
 const sorted=all.filter(take)
 if(p.order!=='old')sorted.sort((a,b)=>p.order==='az'?a.word.localeCompare(b.word):(b.added||0)-(a.added||0))
 if(['due','weak'].includes(p.mode))sorted.sort((a,b)=>a.due-b.due)
 if(p.mode==='mix'){
 const fresh=all.filter(w=>!w.seen),due=selectWords5({...p,mode:'due'},all)
 const a=selectWords5({...p,mode:'fresh',size:p.size-Math.min(due.length,Math.ceil(p.size*.4))},fresh)
 return a.concat(due).slice(0,p.size)
 }
 return sorted.slice(0,p.size)
}
function compile5(p,data,only){
 const r={replace:!!only,folio:4,round:crypto.randomUUID(),session:p.session||crypto.randomUUID(),batch:crypto.randomUUID(),events:[],history:[],words:data.rows,pool:data.pool,queue:[],newIds:[],seen:[],flips:[],typed:{},phase:'test',index:0,minutes:p.minutes,title:only?'薄弱强化':p.mode==='picked'?'自选词单':scope4.find(x=>x[0]===p.mode)?.[1]||'自定路线'}
 if(!r.words.length)throw Error('没有符合条件的词条，请调整范围。')
 r.plan=structuredClone(p);r.hand=0
 if(!only&&p.modes.includes('初识')){
  r.words=r.words.slice(0,p.counts['初识']||p.size)
  r.newIds=mix(r.words.map((_,i)=>i).filter(i=>!r.words[i].seen))
 }
 r.targets=r.words.map(w=>w.id)
 if(r.newIds.length)r.phase='deal'
 for(let j=0;j<(only?1:p.rounds);j++){
 const block=[]
 for(const name of (only?['自适应']:p.modes)){
 if(name==='初识')continue
 // 阶段内打乱词条顺序（保留原始下标），避免固定词序让靠前的词被反复练习；
 // 薄弱强化（only）不打乱，保持词条与题型的一一对应
 const items=r.words.slice(0,only?200:p.counts[name]||p.size).map((w,i)=>({w,i}))
 for(const {w,i} of (only?items:mix(items))){
 const k=only?data.kinds[i]:name==='自适应'?(p.mode.startsWith('weak')&&p.mode.length>4?p.mode.slice(4):nextSkill(w)):['英选中','中选英'].includes(name)?'词义认读':name
 const q=prompt4(r,i,k,false)
 if(!q)continue
  if(only)q.weak=true
  if(q.kind==='词义认读'&&name!=='自适应')q.reverse=name==='中选英'
  if(q.kind==='词义认读'&&name==='自适应'&&Number(w.state?.['词义认读']?.solo||0)<1)q.reverse=false
 q.stage=q.kind===k&&name!=='自适应'?name:q.kind
 q.study=r.newIds.includes(i)||!w.seen
 block.push(q)
 }
 }
 r.queue.push(...(p.flow==='mix'?mix(block):block))
 }
 if(!r.queue.length&&!r.newIds.length)throw Error(!p.modes.length?'请至少选一种练习方式。':p.modes.every(k=>k==='初识')?'这些词都已初识，试试拼写与默写。':'没有可执行的阶段。拼读需要已核对的拆音。')
 if(r.queue.length+r.newIds.length>480)throw Error('计划超过 480 项，请减少词数、题量或轮次。')
 r.total=r.queue.length+r.newIds.length
 return r
}
function compilePlan5(plan,pool){
 const rows=[],indexes=new Map()
 for(const item of plan.items){
  if(!item.row)continue
  if(!indexes.has(item.id)){indexes.set(item.id,rows.length);rows.push(item.row)}
 }
 if(!rows.length)throw Error('今日计划没有可执行的词条。')
 const r={replace:false,folio:4,round:crypto.randomUUID(),session:crypto.randomUUID(),batch:crypto.randomUUID(),events:[],history:[],words:rows,pool,queue:[],newIds:[],seen:[],flips:[],typed:{},phase:'test',index:0,minutes:plan.settings?.dailyMinutes||25,title:'今日计划'}
 r.plan={...plan,items:undefined,retest:false}
 for(const item of plan.items){
  const i=indexes.get(item.id)
  if(i===undefined)continue
  if(item.bucket==='new'){r.newIds.push(i);continue}
  const kind=item.ability==='meaning_en_zh'||item.ability==='meaning_zh_en'?'词义认读':item.kind
  const q=prompt4(r,i,kind,false)
  if(!q)continue
  if(kind==="词义认读")q.reverse=item.ability==="meaning_zh_en"
  q.stage=item.kind
  q.planBucket=item.bucket
  r.queue.push(q)
 }
 if(!r.queue.length&&!r.newIds.length)throw Error('今日计划没有可执行的题目。')
 r.total=r.queue.length+r.newIds.length
 if(r.newIds.length)r.phase='deal'
 return r
}function fromPool5(p,all){
 const rows=selectWords5(p,all)
 return compile5(p,{rows,pool:mix(all).slice(0,120).map(({word,id,meaning,info})=>({word,id,meaning,info:{pos:info?.pos,ipa:info?.ipa}}))})
}
function start5(r){
 if(page!==10)return
 if($('dialog').open)$('dialog').close()
 meter(true);browsing=false;select5=false;picks5.clear();paint4(r)
}
async function begin4(mode,only){
 try{
 const p={...rule5(),mode}
 if(mode==='fresh'&&!p.explicit51){
  const actual=await api('study/plan')
  p.goal=actual.new.target;today51=actual.new.done
 }
 if(mode==='plan'||mode==='reviewFirst'){
  const plan=await api(mode==='plan'?'study/plan':'study/plan?focus=review')
  if(plan.budget?.overBudget&&plan.recommended?.length){
   plan.items=plan.items.filter(x=>plan.recommended.some(([k,a])=>x.id===k&&x.ability===a))
   toast('已按时间预算安排本轮，剩余目标可继续学习。')
  }
  if(!plan.items?.length)return toast('今日计划没有可执行的词条。')
  return start5(compilePlan5(plan,await pool5()))
 }
 if(only)return start5(compile5(p,only,true))
 if(mode==='fresh'&&!p.explicit51){
  p.order='recent';p.size=Math.min(p.size,Math.max(0,p.goal-today51))
  if(!p.size)return toast('今日新词目标已完成，可主动选择新词或复习。')
 }
 if(p.size>40||!scope4.some(x=>x[0]===mode))return start5(fromPool5(p,await pool5()))
 const data=await api('folio?mode='+mode+'&size='+p.size+'&order='+p.order)
 if(!data.rows.length)return toast('该范围没有可练的词，可主动选择其他路线。')
 start5(compile5(p,data))
 }catch(e){toast(e.message)}
}
function route5(r){
 const a=[]
 for(const q of r.queue){const k=q.stage||q.kind;if(a.at(-1)?.k===k)a.at(-1).n++;else a.push({k,n:1})}
 return [r.phase==='deal'?'初识 × '+r.newIds.length:'',...a.map(x=>x.k+' × '+x.n)].filter(Boolean).join(' → ')
}
async function nightAction(a,v,b){
 const d=$('dialog'),r=readRound()
 if(a==='nxContinue'){d.close();return folioAction('fxResume','',b)}
 if(a==='nxDefault'){if(storyBusy||r)return;storyBusy=true;try{return await begin4(rule5().mode)}finally{storyBusy=false}}
 if(a==='nxReviewFirst'){if(storyBusy||r)return;storyBusy=true;try{return await begin4('reviewFirst')}finally{storyBusy=false}}
 if(a==='nxPlan'){if(storyBusy||r)return;storyBusy=true;try{return await begin4('plan')}finally{storyBusy=false}}
 if(a==='nxRoute')return configure5(v)
 if(a==='nxSelect'){select5=!select5;picks5.clear();return go(10)}
 if(a==='nxStar'){
  // 切换词条收藏状态：只改写按钮本身，避免 go(10) 重建整页触发「正在翻页」闪烁
  const w=ledger[+v],set=stars5()
  if(!w)return
  const on=!set.has(w.id)
  if(on)set.add(w.id);else set.delete(w.id)
  ls.setItem(folioKey()+'stars',JSON.stringify([...set]))
  b.textContent=on?'★ 已收藏':'☆ 收藏'
  return
 }
 if(a==='nxPickLast')return configure5('picked',JSON.parse(ls.getItem(folioKey()+'picked')||'[]'))
 if(a==='nxPicked'||a==='nxSingle'){
 const ids=a==='nxPicked'?[...picks5.keys()]:[ledger[+v].id]
 if(ids.length>120)return toast('本轮最多选择 120 个词，请减少选择');if(!ids.length)return toast('请先选择单词')
 return configure5('picked',ids)
 }
 if(a==='nxLaunch'){if(!r)start5(preview5);return}
 if(a==='nxEdit'){step6=3;return render5()}
 if(a==='nxAgain'||a==='nxHistory'){
  if(!r||r.phase!=='receipt'||r.events.length||storyBusy)return
  storyBusy=true
  try{
   const all=await pool5(),ids=new Set(r.history.map(e=>e.id))
   const current=all.filter(w=>ids.has(w.id)),old=all.filter(w=>w.seen&&!ids.has(w.id))
   const weak=w=>Object.values(w.state).some(t=>t.weak)
   old.sort((a,b)=>Number(b.due<=Date.now()/1000)-Number(a.due<=Date.now()/1000)||Number(weak(b))-Number(weak(a))||a.due-b.due)
   if(a==='nxHistory'&&!old.length)return toast('还没有其他已学词，可继续强化本轮词。')
   if(!current.length)return toast('本轮词条已移除')
   const rows=a==='nxAgain'?current:[...current.slice(0,30),...old.slice(0,10)]
   const next=compile5({...rule5(),mode:'studied',modes:['自适应'],rounds:1,counts:{}},{rows,pool:r.pool})
   if(readRound()?.round!==r.round||page!==10)return
   next.replace=true;start5(next)
  }finally{storyBusy=false}
  return
 }
 if(a==='nxKey')return TypeDesk.key(v)
 if(a==='nxMute'){ls.chime5=ls.chime5==='yes'?'no':'yes';b.textContent=ls.chime5==='yes'?'音效开':'音效关';return}
  if(a==='nxUnknown')return folioAction('fxUnknown',undefined,b)
 const list=profiles5()
 if(a==='nxLoad'){draft5=list[+v].value;step6=3;return render5()}
 if(a==='nxDayPick')return dayPick5()
 if(a==='nxDayBack'){day5state=null;return render5()}
 if(a==='nxDaySrc'){day5state.field=v==='met'?'met':'added';day5state.day=null;return renderDay5()}
 if(a==='nxDaySel'){
  day5state.day=v
  const g=dayGroups5(day5state.field,cache5||[]).find(x=>x.day===v)
  day5state.sel=new Set(g?g.words.map(w=>w.id):[])
  return renderDay5()
 }
 if(a==='nxDayWord'){
  const s=day5state.sel,g=dayGroups5(day5state.field,cache5||[]).find(x=>x.day===day5state.day)
  if(s.has(v))s.delete(v);else s.add(v)
  b.setAttribute('aria-pressed',String(s.has(v)))
  const c=$('#dayCount')
  if(c)c.textContent=(day5state.day||'—')+' · 已选 '+s.size+' / '+(g?g.words.length:0)
  return
 }
 if(a==='nxDayAll'||a==='nxDayNone'){
  const g=dayGroups5(day5state.field,cache5||[]).find(x=>x.day===day5state.day)
  day5state.sel=new Set(a==='nxDayAll'&&g?g.words.map(w=>w.id):[])
  return renderDay5()
 }
 if(a==='nxDayGo'){
  const ids=[...day5state.sel]
  if(!ids.length)return toast('先勾选至少一个词')
  if(ids.length>120)return toast('本轮最多选择 120 个词，请减少选择')
  day5state=null
  return configure5('picked',ids)
 }
 if(!parse5())return
 const p=draft5
 if(a==='nxForward'&&step6===1&&!selectWords5(p,cache5).length)return $('#planMsg').textContent='当前范围没有可练的词，请换一个范围。'
 if(a==='nxForward'||a==='nxBack'){step6+=a==='nxForward'?1:-1;return render5()}
 if(a==='nxAmount'){p.size=+v;return render5()}
 if(a==='nxGoal'){p.goal=+v;return render5()}
 if(a==='nxScope'){p.mode=v;return render5()}
 if(a==='nxPreset'){const choice=Object.values(presets5)[+v];p.modes=p.modes.join()===choice.join()?[]:[...choice];p.counts={};return render5()}
 if(a==='nxUp'){const n=p.modes.indexOf(v);if(n>0&&p.modes[n-1]!=='初识'){p.modes.splice(n,1);p.modes.splice(n-1,0,v)}render5();$('#advanced6').open=true;return}
 if(a==='nxDrop'||a==='nxStore'){
 if(a==='nxStore'){
 if(!p.modes.length)return $('#planMsg').textContent='请至少选择一个阶段'
 const name=$('#profile5').value.trim()
 if(!name)return $('#planMsg').textContent='先写下方案名'
 list.push({name,value:p})
 }else list.splice(+v,1)
 ls.setItem(folioKey()+'profiles',JSON.stringify(list));return render5()
 }
 try{
 preview5=fromPool5(p,cache5)
 if(a==='fxSave'){
  try{await api('study/plan',{dailyNew:p.goal,dailyMinutes:p.dailyMinutes||25})}catch(e){return $('#planMsg').textContent=e.message}
  p.explicit51=true;ls.setItem(folioKey(),JSON.stringify(p));d.close();return go(10)
 }
 const z=preview5,words=[...new Set([...z.newIds,...z.queue.map(q=>q.i)])].map(i=>z.words[i]),n=words.filter(w=>!w.seen).length
 d.innerHTML='<section class=planner5>'+stampLabel('ITINERARY　/　本轮预览')+'<h2>新词 '+n+'　复习 '+(words.length-n)+'　共 '+z.total+' 项</h2><p>'+words.map(w=>E(w.word)).join('　·　')+'</p><p>'+route5(z)+'</p><p>每日目标　新词 '+p.goal+' / 复习 '+p.review+(p.minutes?'　·　本轮 '+p.minutes+' 分钟':'')+'</p><small>缺少可区分选项时改为输入。'+(p.flow==='mix'?'混合抽取':'按阶段练习')+' · '+(p.retest===false?'关闭额外复测':'间隔复测最多追加 40 项')+'。</small>'+split(btn('← 调整','nxEdit')+btn('开始学习 →','nxLaunch','primary'))+'</section>'
 }catch(e){$('#planMsg').textContent=e.message}
}
