let timeSpan=28,chapter=0,insightData
const spanLabel=['学习轨迹','答题质量','词汇档案','知识点']
const elapsed4=n=>n>=3600?Math.floor(n/3600)+'时 '+Math.floor(n%3600/60)+'分':n>=60?Math.floor(n/60)+'分 '+n%60+'秒':n+'秒'
async function insights(){
 const data=await api('insights?days='+timeSpan+'&s='+encodeURIComponent(sub))
 if(page!==5)return ''
 insightData=data
 setTimeout(()=>{if(page===5)hydrateAE()},350)
 return atlas4(data)
}
function insightAction(a,v){
 if(a==='ixTime'){timeSpan=+v;return go(5)}
 if(a==='ixOpen'){datePick=v;return go(12)}
 if(a==='ixBook'){browsing=true;return go(10)}
 chapter=+v;$('#view').innerHTML=atlas4(insightData)
}
function atlas4(d){
 return '<div class=twin7><button class="islandGate reportGate" data-lab=exam>'+Voyage.scene('choice')+'<span><b>试卷研究室</b>题型表现 · 知识点复测</span><i>看分析 ↗</i></button><button class="islandGate reportGate"  data-lab=report>'+Voyage.scene('report')+'<span><b>词汇观星台</b>独立正确率 · 薄弱词复练</span><i>看分析 ↗</i></button></div>'+insightContent(d)
}
function insightContent(d){
 if(chapter===0)return dashScreen(d)
 const {current,from,prior,exams,tools,clock,types,marks,words,hard,points}=d
 const selected=x=>x.day>=from,previous=x=>x.day<from&&x.day>=prior
 const duration=clock.concat(tools),range=duration.filter(selected),ex=exams.filter(selected),old=exams.filter(previous)
 const n=sum(ex,'n'),good=sum(ex,'good'),solo=sum(types,'solo'),lastN=sum(old,'n')
 const seconds=sum(range,'seconds'),before=sum(duration.filter(previous),'seconds')
 const toolRows=tools.filter(selected),tested=toolRows.filter(t=>!t.kind.endsWith('浏览')&&t.kind!=='初识')
 const dates=Array.from({length:timeSpan},(_,i)=>new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10))
 const days=dates.map(day=>{
  const by=x=>x.day===day,e=ex.filter(by)
  return {day,n:sum(e,'n'),good:sum(e,'good'),seconds:sum(range.filter(by),'seconds'),activities:sum(toolRows.filter(by),'n'),marked:marks.some(x=>x.day===day)}
 })
 const high=Math.max(1,...days.map(x=>x.seconds)),active=days.filter(x=>x.n||x.seconds||x.activities).length
 const ink=(label,value,subline='')=>'<div><small>'+label+'</small><strong>'+value+'</strong><small>'+subline+'</small></div>'
 const line=(name,fact,a,b)=>'<div class=measure>'+split('<b>'+E(name)+'</b><span>'+fact+'</span>')+(b?bar(100*a/b):'')+'</div>'
 const report=(title,body)=>'<section><h3>'+title+'</h3>'+body+'</section>'
 const note='<p class=muted>本期没有可核实的记录</p>'
 const labels={single:'单选',multi:'多选',fill:'填空',judge:'判断',tf:'判断'}
 const timeline='<div class=trace>'+days.map(x=>btn('<i style="height:'+(x.seconds?Math.max(3,x.seconds*95/high):0)+'%"></i>'+(x.n?'<em style="bottom:'+Math.min(94,92*x.good/x.n)+'%"></em>':'')+(x.marked?'<u></u>':''),'ixOpen:'+x.day,'','aria-label="'+x.day+'" title="'+x.day+' · '+elapsed4(x.seconds)+' · 答题 '+x.good+'/'+x.n+' · 练习 '+x.activities+' 次"')).join('')+'</div>'+split('<small>'+from+'</small><small>柱为有效时长 · 橙点为正确率 · 底线为全站签到</small><small>'+current+'</small>')
 const total=exams.reduce((a,x)=>a+x.n,0)
 const allTopics=points.filter(x=>x.streak>=x.goal),risk=points.filter(x=>x.streak<x.goal&&x.good<x.n)
 const week=new Date(Date.parse(current)-((new Date(current).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)
 const period=(start)=>elapsed4(sum(duration.filter(x=>x.day>=start),'seconds'))
 const englishOnly=!sub||H.subjects.find(x=>x.s===sub)?.name==='英语'
 let left,right,headline
 if(chapter===0){
  headline=ink('有效学习',elapsed4(seconds),'前期 '+elapsed4(before))+ink('活跃日',active+' / '+timeSpan,'全站连续签到 '+streaks(marks.map(x=>x.day),current).current+' 天')+ink('完成交卷',sum(ex,'exams')+' 份',n+' 题')+ink('专项与背词',sum(tested,'n')+' 次','独立答对 '+sum(tested,'solo')+' 次')
  left=report('每日轨迹 · 点柱查看当天',timeline)
  right=report('时间账本',split('今天 <b>'+period(current)+'</b>')+split('本周 <b>'+period(week)+'</b>')+split('本月 <b>'+period(current.slice(0,7)+'-01')+'</b>')+split('累计 <b>'+elapsed4(sum(duration,'seconds'))+'</b>')+'<hr>'+H.subjects.filter(x=>!sub||x.s===sub).map(x=>{
   const t=sum(range.filter(y=>y.s===x.s||!y.s&&x.name==='英语'),'seconds')
   return t?line(x.name,elapsed4(t)+' · '+pct(t,seconds),t,seconds):''
  }).join('')+'<small>旧卷无有效计时。专项和词汇计入英语。</small>')
 }else if(chapter===1){
  headline=ink('答题 '+n+' 道',pct(good,n),'前期 '+pct(sum(old,'good'),lastN))+ink('独立正确率',pct(solo,n),'未标猜测或不会且答对')+ink('正确 / 未得分',good+' / '+(n-good),'猜测 '+sum(ex,'guessed')+' · 不会 '+sum(ex,'unknowns'))+ink('累计提交过的卷号',d.done+' / '+d.papers,'累计答题 '+total)
  left=report('各题型 · 正确 / 总题数 · 独立率',types.map(t=>line(labels[t.type]||t.type,t.good+'/'+t.n+'　'+pct(t.solo,t.n),t.good,t.n)).join('')||note)
  right=report('学科表现',H.subjects.map(x=>{const a=ex.filter(y=>y.s===x.s),n=sum(a,'n'),g=sum(a,'good');return n?line(x.name,pct(g,n)+' · '+n+' 题',g,n):''}).join('')||note)
 }else if(chapter===2){
  headline=ink('英语词库 · 全部',words.total,'未学 '+words.fresh)+ink('已接触',words.total-words.fresh,'本期初次接触 '+sum(toolRows,'fresh'))+ink('语境掌握达标',words.mastery4,'连续两轮独立正确')+ink('待复习',words.due,'24 小时内另有 '+words.soon+' 词')
  left=report('能力 · 正确 / 考察 · 独立答对次数',!englishOnly?'<p>切换至英语或全部学科查看训练。</p>':[...new Set([...skills4,...tested.map(x=>x.kind)])].map(k=>{
   const a=tested.filter(x=>x.kind===k),n=sum(a,'n'),g=sum(a,'good')
   return line(k,n?g+'/'+n+'　独立 '+sum(a,'solo'):'尚未考察',g,n)
  }).join(''))
  right=report('累计拼写失误 · 下次复习',hard.map(x=>split('<b>'+E(x.word)+'</b><span>'+x.errors+' 次 · '+date4(x.due)+'</span>')).join('')||'<p>尚无失误</p>')
 }else{
  headline=ink('累计有记录',points.length,'最多展示 80 项')+ink('仍需强化',risk.length,'有失分且未达标')+ink('已达标',allTopics.length,'按各科设定的连过轮数')+ink('本期独立率',pct(solo,n),'上期 '+pct(sum(d.solo.filter(previous),'solo'),lastN))
  const list=a=>a.map(x=>{const c=d.change4.find(t=>t.s===x.s&&t.k===x.k),delta=c?.n&&c.total>c.n?Math.round(100*(c.good/c.n-(c.allGood-c.good)/(c.total-c.n))):null;return line(subject(x.s)+' · '+x.k+(delta==null?'':' ('+(delta>0?'+':'')+delta+' 个百分点)'),x.good+'/'+x.n+'　连过 '+x.streak+'/'+x.goal,x.good,x.n)}).join('')||'<p>暂无对应记录</p>'
  left=report('优先复盘 · 累计失分排序',list(risk));right=report('阶段达标',list(allTopics))
 }
 if(chapter===2&&englishOnly){
   right=right.replace('</section>','<hr><b>本期输入失误</b><p>'+ (d.errors4.map(x=>E(x.reason)+' '+x.n+' 次').join(' · ')||'暂无记录')+'</p><b>本期词汇活动时段</b><p>'+(d.hours.map(x=>x.slot*6+'–'+(x.slot+1)*6+' 时 '+x.n+' 次').join(' · ')||'无小时记录')+'</p></section>')
 }
 return '<div class=atlas4>'+split(row(spanLabel.map((x,i)=>btn(x,'ixChapter:'+i,i===chapter?'active':'link')).join(''))+row([7,28,90].map(v=>btn(v+' 天','ixTime:'+v,v===timeSpan?'primary':'')).join('')))+'<div class=numbers4>'+headline+'</div><div class=reports>'+left+right+'</div>'+split('<small>北京时间 · 前期为此前等长时间段。独立率分母为全部作答。</small>'+row(btn('答题记录','nav:2')+btn('错题本','nav:3')+btn('词库','ixBook')+btn('日历','nav:12')))+'</div>'
}

function weekOf(current){return new Date(Date.parse(current)-((new Date(current).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)}
function dperiod(d,duration,start){return elapsed4(sum(duration.filter(x=>x.day>=start),'seconds'))}
function dashScreen(d){
 const {current,from,prior,exams,tools,clock,marks,types,tags,pace,wrongOpts,doubts,hourExam,quality,done,papers}=d
 const sel=x=>x.day>=from,prev=x=>x.day<from&&x.day>=prior
 const duration=clock.concat(tools),range=duration.filter(sel)
 const ex=exams.filter(sel),old=exams.filter(prev)
 const n=sum(ex,'n'),good=sum(ex,'good'),solo=sum(types,'solo'),lastN=sum(old,'n')
 const sec=sum(range,'seconds')
 const q=quality||{}
 const timed=sum(pace||[],'timed'),tsec=sum(pace||[],'seconds')
 const avg=timed?tsec/timed:0
 const active=new Set([...range.filter(x=>x.seconds>0).map(x=>x.day),...ex.filter(x=>x.n).map(x=>x.day)]).size
 const labels={single:'单选',multi:'多选',fill:'填空',judge:'判断',tf:'判断'}
 const days=Array.from({length:timeSpan},(_,i)=>new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10))
 const daily=days.map(day=>{const e=ex.filter(x=>x.day===day),r=range.filter(x=>x.day===day);return{day,n:sum(e,'n'),good:sum(e,'good'),seconds:sum(r,'seconds')}})
 const high=Math.max(1,...daily.map(x=>x.seconds))
 const dpanel=(title,body,cls)=>'<section class="dashPanel '+(cls||'')+'"><h3>'+title+'</h3>'+body+'</section>'
 const dkpi=(label,value,sub)=>'<div class=dashKpi><small>'+label+'</small><strong>'+value+'</strong><span>'+(sub||'')+'</span></div>'
 const dmeter=(label,a,b,right)=>'<div class=dashMeter>'+split('<b>'+E(label)+'</b><span>'+(right||((b?a+'/'+b:'0')))+'</span>')+'<div class=dashBar><i style="width:'+(b?Math.max(2,Math.round(100*a/b)):0)+'%"></i></div></div>'
 const timeline='<div class=dashTrace>'+daily.map(x=>'<div class=dashCol title="'+x.day+' · '+elapsed4(x.seconds)+' · '+x.good+'/'+x.n+'"><i style="height:'+(x.seconds?Math.max(2,x.seconds*100/high):0)+'%"></i>'+(x.n?'<em style="bottom:'+Math.min(96,96*x.good/x.n)+'%"></em>':'')+'<u>'+x.day.slice(5)+'</u></div>').join('')+'</div>'
 const paceRows=(pace||[]).map(x=>{const t=x.timed?(x.seconds/x.timed):0;return dmeter(labels[x.type]||x.type,x.good,x.n,x.good+'/'+x.n+' · 均 '+(t?Math.round(t)+'s':'—'))}).join('')||'<p class=muted>本期没有计时数据</p>'
 const tagRows=(tags||[]).slice(0,12).map(x=>{const r=x.n?x.good/x.n:0;return '<div class=dashMeter><div class=dashSplit><b>'+E(x.tag)+'</b><span>'+x.good+'/'+x.n+' · 均 '+(x.seconds&&x.n?Math.round(x.seconds/x.n)+'s':'—')+'</span></div><div class="dashBar heat"><i style="width:'+Math.max(3,Math.round(100*r))+'%"></i></div></div>'}).join('')||'<p class=muted>暂无知识点标签</p>'
 const optRows=(wrongOpts||[]).slice(0,10).map(x=>'<div class=dashRow><b class=dashOpt>'+E(x.opt)+'</b><span class=muted>'+E(subject(x.s))+'</span><b>'+x.n+'</b></div>').join('')||'<p class=muted>没有可统计的错误选项</p>'
 const doubtRows=(doubts||[]).slice(0,8).map(x=>'<div class=dashRow><b>'+E(x.pair)+'</b><span class=muted>'+E(subject(x.s))+'</span><b>'+x.n+'</b></div>').join('')||'<p class=muted>暂无疑惑对记录</p>'
 const hourRows=(hourExam||[]).map(x=>dmeter((x.slot*6)+'–'+(x.slot+1)*6+' 时',x.good,x.n,x.good+'/'+x.n)).join('')||'<p class=muted>暂无时段数据</p>'
 const subjRows=H.subjects.filter(x=>!sub||x.s===sub).map(x=>{const a=ex.filter(y=>y.s===x.s),tn=sum(a,'n'),tg=sum(a,'good');return tn?dmeter(x.name,tg,tn,tg+'/'+tn+' · '+tn+' 题'):''}).join('')||'<p class=muted>暂无学科作答</p>'
 const qualityBody='<div class=dashStats>'+'<div><small>猜对（幸运）</small><b>'+(q.lucky||0)+'</b></div>'+'<div><small>猜错</small><b>'+(q.guessWrong||0)+'</b></div>'+'<div><small>主动不会</small><b>'+(q.unknowns||0)+'</b></div>'+'<div><small>标记待检查</small><b>'+(q.flagged||0)+'</b></div>'+'<div><small>未标记答错</small><b>'+(q.wrong||0)+'</b></div>'+'<div><small>平均每题</small><b>'+(avg?Math.round(avg)+'s':'—')+'</b></div></div>'
 const ae='<section class="dashPanel" id=aePanel><h3>分析引擎 · Analytics Engine</h3><p class=muted>正在读取采样聚合…</p></section>'
 const html='<div class=dash>'+'<div class=dashKpis>'+dkpi('有效学习',elapsed4(sec),'前期 '+elapsed4(sum(duration.filter(prev),'seconds')))+dkpi('活跃天',active+' / '+timeSpan,'连续签到 '+streaks(marks.map(x=>x.day),current).current+' 天')+dkpi('交卷',sum(ex,'exams')+' 份',n+' 题')+dkpi('正确率',pct(good,n),'独立 '+pct(solo,n))+'<div class=dashKpi><small>平均每题</small><strong>'+(avg?Math.round(avg)+' 秒':'—')+'</strong><span>'+(timed?'已采集 '+timed+' 题计时':'尚无每题计时')+'</span></div>'+dkpi('猜测 / 不会',(q.guessed||0)+' / '+(q.unknowns||0),'幸运猜对 '+(q.lucky||0))+'</div>'+'<div class=dashGrid>'+dpanel('每日轨迹',timeline,'wide')+dpanel('时间账本',split('今天 <b>'+dperiod(d,duration,current)+'</b>')+split('本周 <b>'+dperiod(d,duration,weekOf(current))+'</b>')+split('本月 <b>'+dperiod(d,duration,current.slice(0,7)+'-01')+'</b>')+split('累计 <b>'+elapsed4(sum(duration,'seconds'))+'</b>'))+dpanel('题型 · 正确率与节奏',paceRows)+dpanel('学科表现',subjRows)+dpanel('知识点热力',tagRows,'wide')+dpanel('错误选项陷阱',optRows)+dpanel('犹豫对',doubtRows)+dpanel('时段表现',hourRows)+dpanel('作答质量',qualityBody)+ae+'</div>'+'<small class=dashFoot>北京时间 · 前期为此前等长时间段 · 每题计时自 8.4 起采集（D1 权威，引擎采样）</small>'+'</div>'
 return '<div class=atlas4>'+split(row(spanLabel.map((x,i)=>btn(x,'ixChapter:'+i,i===chapter?'active':'link')).join(''))+row([7,28,90].map(v=>btn(v+' 天','ixTime:'+v,v===timeSpan?'primary':'')).join('')))+html+split(row(btn('答题记录','nav:2')+btn('错题本','nav:3')+btn('词库','ixBook')+btn('日历','nav:12')))+'</div>'
}
async function hydrateAE(){
 if(page!==5)return
 let r
 try{r=await api('analytics-shadow?days='+timeSpan)}catch{return}
 if(page!==5)return
 const el=$('#aePanel')
 if(el)el.innerHTML='<h3>分析引擎 · Analytics Engine</h3>'+aeBody(r)
}
function aeBody(r){
 if(!r||r.status==='disabled')return '<p class=muted>引擎未启用（ANALYTICS_ENABLED / ANALYTICS_READ = false）。D1 已保留全部权威数据。</p>'
 if(r.status==='unconfigured')return '<p class=muted>引擎未配置账户、数据集或令牌。</p>'
 if(r.status!=='sampled')return '<p class=muted>引擎暂时不可用，稍后重试。</p>'
 const pace=r.pace||[],usage=r.rows||[]
 const n=pace.reduce((a,x)=>a+x.n,0),good=pace.reduce((a,x)=>a+x.good,0),sec=pace.reduce((a,x)=>a+x.seconds,0)
 const labels={single:'单选',multi:'多选',fill:'填空',tf:'判断',judge:'判断'}
 return '<div class=dashStats><div><small>采样题次</small><b>'+n+'</b></div><div><small>采样正确</small><b>'+good+'</b></div><div><small>采样计时</small><b>'+elapsed4(sec)+'</b></div><div><small>采样事件</small><b>'+usage.reduce((a,x)=>a+x.events,0)+'</b></div></div>'+'<div class=dashList>'+pace.slice(0,8).map(x=>'<div class=dashRow><b>'+(labels[x.type]||E(x.type))+'</b><span class=muted>'+E(x.status||'')+'</span><b>'+x.good+'/'+x.n+'</b></div>').join('')+'</div>'+'<p class=muted>引擎为采样聚合，仅用于趋势；成绩与掌握以 D1 为准。</p>'
}
