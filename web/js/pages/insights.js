let timeSpan=28,chapter=0,insightData
const spanLabel=['学习全景','做题分析','词汇分析','知识图谱']
const elapsed4=n=>n>=3600?Math.floor(n/3600)+'时 '+Math.floor(n%3600/60)+'分':n>=60?Math.floor(n/60)+'分 '+n%60+'秒':n+'秒'
let ixDay='',ixGeneration=0,ixFull=false
const ixNames={single:'单选',multi:'多选',fill:'填空',tf:'判断',judge:'判断'}
const ixRate=(a,b)=>b?Math.round(a/b*100)+'%':'—'
const ixNum=n=>Number(n||0).toLocaleString('zh-CN')
const ixEmpty=(s='本期暂无记录')=>'<div class=obEmpty>✧　'+s+'</div>'
const ixLab=(k,t)=>'<button type=button data-lab="'+k+':'+timeSpan+'">'+t+' ↗</button>'
function reportPage(d){
 return {kind:'report',chapter,span:timeSpan,scope:sub,subjects:H.subjects.map(({s,name})=>({s,name})),data:d,model:ixBuild(d),labels:spanLabel}
}
async function insights(){
 const gen=++ixGeneration
 const data=await api('insights?days='+timeSpan+'&s='+encodeURIComponent(sub))
 if(gen!==ixGeneration||page!==5)return ''
 insightData=data;Atlas.setSample(null)
 hydrateAE(gen)
 return ixFull?atlas4(data):reportPage(data)
}
async function hydrateAE(gen){
 let r
 try{r=await api('analytics-shadow?days='+timeSpan)}catch{r={status:'offline'}}
 if(gen!==ixGeneration||page!==5)return
 Atlas.setSample(r||{status:'unavailable'})
}
function insightAction(a,v){
 if(a==='ixDetail'){ixFull=true;Atlas.present($('#view'),atlas4(insightData));$('#view').scrollTop=0;return}
 if(a==='ixTime'){document.querySelector('.journalReport .inkPlot')?.setAttribute('hidden','');timeSpan=+v;ixDay='';return go(5)}
 if(a==='ixOpen'){datePick=v;return go(12)}
 if(a==='ixBook'){browsing=true;return go(10)}
 if(a==='ixFull'){if(document.fullscreenElement)return document.exitFullscreen();return document.documentElement.requestFullscreen?.()}
 if(a==='ixRefresh')return go(5)
 if(a==='ixChapter'){chapter=+v;Atlas.present($('#view'),ixFull?atlas4(insightData):reportPage(insightData));$('#view').scrollTop=0}
}
document.addEventListener('change',e=>{
 if(e.target.id==='obScope'){sub=e.target.value;reqSub=sub;reset();go(5)}
})
function ixBuild(d){
 const current=x=>x.day>=d.from&&x.day<=d.current,prev=x=>x.day>=d.prior&&x.day<d.from
 const ex=d.exams.filter(current),old=d.exams.filter(prev),tools=d.tools.filter(current)
 const work=tools.filter(x=>x.kind!=='初识'&&!x.kind.endsWith('浏览'))
 const duration=d.clock.concat(d.tools)
 const days=Array.from({length:timeSpan},(_,i)=>{
  const day=new Date(Date.parse(d.from)+86400000*i).toISOString().slice(0,10)
  const eq=x=>x.day===day,a=ex.filter(eq),b=tools.filter(eq)
  const paper=sum(d.clock.filter(eq),'seconds'),practice=sum(b,'seconds')
  return {day,n:sum(a,'n'),good:sum(a,'good'),events:sum(b,'n'),paper,practice,seconds:paper+practice}
 })
 const active=days.filter(x=>x.n||x.seconds||x.events)
 const at=days.findIndex(x=>x.day===ixDay)
 const ability=[...new Set(work.map(x=>x.kind))].map(kind=>{
  const rows=work.filter(x=>x.kind===kind)
  const proof=d.evidence?.find(x=>x.kind===kind)
  return {kind,n:sum(rows,'n'),good:sum(rows,'good'),solo:proof?.independent||0,covered:proof?.covered||0}
 }).sort((a,b)=>a.good/a.n-b.good/b.n)
 return {days,at:at>=0?at:days.indexOf(active.at(-1)||days.at(-1)),active:active.length,ex,old,work,tools,ability,
 sec:sum(days,'seconds'),before:sum(duration.filter(prev),'seconds'),n:sum(ex,'n'),good:sum(ex,'good'),solo:sum(d.types,'solo'),timed:sum(d.pace,'timed')}
}
function ixPanel(title,body,link='',cls=''){
 return `<section class="obPanel ${cls}"><div class=obRow><h3>${title}</h3>${link}</div>${body}</section>`
}
function ixScroll(html){
 return '<div class=obScroll>'+html+'</div>'
}
function ixBar(name,a,b,detail='',color='var(--aqua)'){
 return `<div class=obMeter><div><strong>${E(name)}</strong><small>${E(detail)}</small><b>${ixRate(a,b)}</b></div><div style="--bar:${color}"><i style="width:${b?Math.min(100,100*a/b):0}%"></i></div></div>`
}
function ixLine(title,value){
 return '<div class=obLine><span>'+E(title)+'</span><b>'+E(value)+'</b></div>'
}
function atlas4(d){
 const m=ixBuild(d),q=d.quality,w=d.words,{n,good,solo,sec,old,ex,timed}=m
 const englishView=!sub||subject(sub)==='英语'
 const diff=(a,b)=>'较前期 '+(a>b?'+':'')+ixNum(a-b)
 const rateChange=(a,b,c,e)=>{const t=b&&e?Math.round(100*(a/b-c/e)):null;return t===null?'暂无前期对比':'较前期 '+(t>0?'+':'')+t+' 个百分点'}
 const kpi=(label,val,foot,data,color)=>{
  const high=Math.max(...data,1)
  return `<div class=obKpi style="--signal:${color}"><small>${label}</small><strong>${val}</strong><span>${foot}</span>${data.length?`<svg aria-hidden="true" viewBox="0 0 100 38" preserveAspectRatio="none">${data.map((x,i)=>`<rect x="${100*i/data.length}" y="${37-x*35/high}" width="${75/data.length}" height="${1+x*35/high}" rx="1"/>`).join('')}</svg>`:''}</div>`
 }
 const last=sum(old,'n'),count=sum(ex,'exams'),colors=['#61ead6','#ffcf84','#9aaeff','#fd987d']
 const recent=key=>m.days.slice(-14).map(x=>x[key])
 const metrics=kpi('有效学习',sec>=3600?(sec/3600).toFixed(1)+'<em> 小时</em>':Math.round(sec/60)+'<em> 分钟</em>',diff(Math.round(sec/60),Math.round(m.before/60))+' 分钟',recent('seconds'),colors[0])+
 kpi('活跃天数',m.active+'<em> / '+timeSpan+' 天</em>','全站连签 '+streaks(d.marks.map(x=>x.day),d.current).current+' 天',[],colors[1])+
 kpi('作答题次',ixNum(n),diff(n,last)+' 题',recent('n'),colors[2])+
 kpi('试卷正确率',ixRate(good,n),rateChange(good,n,sum(old,'good'),last),[],colors[0])+
 kpi('逐题均时',timed?Math.round(sum(d.pace,'seconds')/timed)+'<em> 秒</em>':'—','计时覆盖 '+timed+' / '+n,[],colors[1])+
 kpi('本期交卷',count+'<em> 份</em>','累计完成 '+d.done+' / '+d.papers+' 套',[],colors[2])
 const slices=[['独立答对',solo],['猜对',q.lucky||0],['标记不会',q.unknowns||0],['其余作答',Math.max(0,n-solo-q.lucky-q.unknowns)]]
 let offset=0
 const arcs=slices.map(([,v],i)=>{
  const len=n?100*v/n:0,start=offset;offset+=len
  return len?`<circle cx="100" cy="100" r="74" pathLength="100" fill="none" stroke="${colors[i]}" stroke-width="15" stroke-dasharray="${Math.max(.1,len-.55)} 100" stroke-dashoffset="${-start}" transform="rotate(-90 100 100)"/>`:''
 }).join('')
 const quality=ixPanel('独立作答',`<div class=obQuality><div class=obOrbit><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="93" fill="none" stroke="#82d4df88" stroke-width="5" stroke-dasharray="1 5.08"/><circle cx="100" cy="100" r="74" fill="none" stroke="#284359" stroke-width="15"/>${arcs}</svg><div><b>${ixRate(solo,n)}</b><small>独立正确率</small></div></div><div>${slices.map(([t,v],i)=>`<div class=obKey style="--dot:${colors[i]}">${ixLine(t,ixNum(v))}</div>`).join('')}</div></div><div class=obBottom>${ixLine('猜错',q.guessWrong||0)}${ixLine('未标错题',q.wrong||0)}${ixLine('待检查',q.flagged||0)}</div>`,btn('错题本 ↗','nav:3'))
 const types=ixPanel('题型节奏',d.pace.map(x=>ixBar(ixNames[x.type]||x.type,x.good,x.n,x.good+'/'+x.n+' · '+(x.timed?'均 '+Math.round(x.seconds/x.timed)+' 秒':'暂无计时'),colors[2])).join('')||ixEmpty(),ixLab('exam','题型复测'))
 const tags=d.tags.slice().sort((a,b)=>b.n-b.good-(a.n-a.good))
 const tagList=tags.map(x=>ixBar(x.tag,x.good,x.n,'失分 '+(x.n-x.good)+' / '+x.n, x.good/x.n<.6?colors[3]:colors[1]))
 const focus=ixPanel('失分热区',ixTiles(tags),btn('全部 ↗','ixChapter:3'))
 const vocab=ixPanel('词库复习压力',`<div class=obWord><strong>${w.due}</strong> 词到期 <small>未来 24 小时再到期 ${w.soon} 词</small></div>
 <div class=obStack>${[w.due,w.soon,w.later,w.fresh].map((v,i)=>`<i style="width:${w.total?v/w.total*100:0}%;background:${[colors[3],colors[1],colors[0],'#47617c'][i]}"></i>`).join('')}</div><div class=obBottom>${ixLine('已接触',w.total-w.fresh)}${ixLine('未学',w.fresh)}${ixLine('L4 以上',w.mastery4)}</div>`,chapter===2?ixLab('report','薄弱词复练'):btn('词汇分析 ↗','ixChapter:2'))
 const subjects=ixPanel('学科表现',H.subjects.map(x=>{
  const log=ex.filter(y=>y.s===x.s),t=sum(log,'n')
  return t?ixBar(x.name,sum(log,'good'),t,sum(log,'exams')+' 份 · '+t+' 题'):''
 }).join('')||ixEmpty(),btn('答题记录 ↗','nav:2'))
 const hours=ixPanel('交卷时段','<div class=obHour>'+ixDial(d.hourExam)+'<div>'+[0,1,2,3].map(i=>{
  const h=d.hourExam.find(x=>+x.slot===i)
  return ixBar(['凌晨 00–06','上午 06–12','下午 12–18','晚间 18–24'][i],h?.good||0,h?.n||0,(h?.n||0)+' 题',colors[1])
 }).join('')+'</div></div>','<small>北京时间</small>')
 const marks=ixPanel('时间分配',ixLine('试卷',elapsed4(sum(m.days,'paper')))+ixLine('训练',elapsed4(sum(m.days,'practice')))+ixLine('每个活跃日',m.active?elapsed4(Math.round(sec/m.active)):'—')+ixLine('今天',elapsed4(m.days.at(-1).seconds))+ixLine('历史累计',elapsed4(sum(d.clock.concat(d.tools),'seconds'))),btn('日历 ↗','nav:12'))
 const track='<section id=obGraph class="obPanel obWide"></section>'
 const samples='<section id=aePanel class="obPanel obFull"></section>'
 const best=tags.find(x=>x.good<x.n)
 const cue=chapter===3?'标签统计按本期作答计算，连过轮数为累计进度。':best?'优先复盘「'+E(best.tag)+'」，本期 '+best.n+' 题中有 '+(best.n-best.good)+' 题未答对。':n?'本期答对 '+good+' 题，其中 '+solo+' 题未标记猜测或不会。':'完成一份试卷后，这里会列出优先复盘的知识点。'
 const headline=`<div class=obGuide><strong>✦　复盘建议</strong><span>${cue}</span>${best?ixLab('exam','复盘知识点'):btn('选试卷 →','nav:1')}</div>`
 let content=track+quality+types+focus+(englishView?vocab:subjects)+(englishView?subjects:'')+hours+marks+samples
 if(chapter===1){
  const options=(list,key)=>list.map(x=>ixLine(subject(x.s)+' · '+x[key],x.n+' 次')).join('')||ixEmpty()
  content=quality+types+subjects+hours+ixPanel('误选选项',options(d.wrongOpts,'opt'))+ixPanel('犹豫组合',options(d.doubts,'pair'))+
  ixPanel('题型明细',`<div class=obTable><table><thead><tr>${['题型','正确 / 作答','独立答对','猜测','不会','得分 / 满分','计时覆盖'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${d.types.map(t=>{
   const p=d.pace.find(x=>x.type===t.type)
   return '<tr>'+[ixNames[t.type]||t.type,t.good+' / '+t.n,t.solo,t.guessed,t.unknowns,p?p.earned+' / '+p.pts:'—',ixRate(p?.timed||0,t.n)].map(x=>'<td>'+E(x)+'</td>').join('')+'</tr>'
  }).join('')}</tbody></table></div>`,btn('答题记录 ↗','nav:2'),'obFull')
 }else if(chapter===2){
  content=vocab+ixPanel('本期英语训练',englishView?ixLine('初次接触',sum(m.tools,'fresh')+' 词')+ixLine('考查次数',sum(m.work,'n'))+ixLine('练习正确率',ixRate(sum(m.work,'good'),sum(m.work,'n')))+ixLine('记录为独立答对',sum(m.work,'solo')):ixEmpty('切换至全部学科或英语查看'),btn('去词库 ↗','ixBook'))+
  ixPanel('输入失误',d.errors4.map(x=>ixLine(x.reason,x.n+' 次')).join('')||ixEmpty(),'<small>英语 · 本期</small>')+
  ixPanel('能力对比',ixRadar(m.ability)+(m.ability.map(x=>ixBar(x.kind,x.good,x.n,x.good+'/'+x.n+' · 独立 '+(x.covered?x.solo+'/'+x.covered:'暂无证据'))).join('')||ixEmpty()),btn('开始学习 ↗','nav:10'))+
  ixPanel('易错词',d.hard.map(x=>ixLine(x.word,x.errors+' 次 · '+date4(x.due))).join('')||ixEmpty(),btn('个人词库 ↗','ixBook'))+
  ixPanel('词汇训练时段',[0,1,2,3].map(i=>ixBar(i*6+'–'+(i+1)*6+' 时',d.hours.find(x=>+x.slot===i)?.n||0,sum(d.hours,'n'),'占比',colors[2])).join(''),'<small>英语 · 本期</small>')
 }else if(chapter===3){
  const topics=arr=>arr.map(t=>{
   const x=d.change4.find(c=>c.k===t.k&&c.s===t.s)
   return ixBar(subject(t.s)+' · '+t.k,t.good,t.n,'连过 '+t.streak+'/'+t.goal+(x?.n&&x.total>x.n?' · '+rateChange(x.good,x.n,x.allGood-x.good,x.total-x.n):''))
  }).join('')||ixEmpty()
  content=ixPanel('知识点分布 · 累计','<div id=obCluster></div><small>圆越大，累计失分题次越多。绿色代表达标，橙红代表未达标且正确率低于 70%。重合点可用左右箭头切换。</small>',btn('知识点目录 ↗','nav:4'),'obFull')+ixPanel('本期标签 · 按失分题次',ixScroll(tagList.join('')||ixEmpty()),btn('错题本 ↗','nav:3'))+ixPanel('累计未达标',ixScroll(topics(d.points.filter(x=>x.streak<x.goal))),btn('知识点 ↗','nav:4'))+ixPanel('累计已达标',ixScroll(topics(d.points.filter(x=>x.streak>=x.goal))),'<small>共展示前 '+d.points.length+' 项</small>')
 }
 return {...reportPage(d),kind:'observatory',metrics,headline,content}
}
function ixTiles(tags){
 const top=tags.filter(t=>t.n>t.good).slice(0,4)
 if(!top.length)return ixEmpty('本期暂无失分标签')
 return '<div class=obTiles>'+top.map(t=>btn(`<span>${E(t.tag)}</span><b>${t.n-t.good}<small> / ${t.n} 题</small></b>`,'ixChapter:3','','style="--heat:'+((t.n-t.good)/t.n*66+9)+'%" title="'+E(t.tag)+' · 失分题次 / 作答题次"')).join('')+'</div>'
}
function ixDial(slots){
 const max=Math.max(1,...slots.map(x=>x.n))
 return `<svg class=obDial viewBox="-110 -110 220 220" role="img" aria-label="交卷时段，扇形半径表示题量">
 ${[30,50,70,90].map(r=>`<circle r="${r}" stroke="#608699" stroke-opacity=".45" fill="none" stroke-dasharray="2 4"/>`).join('')}
 ${Array.from({length:24},(_,i)=>`<path transform="rotate(${i*15})" d="M0 -86V-${i%6?90:98}" stroke="#81a7ba"/>`).join('')}
 ${[0,1,2,3].map(i=>{
  const v=slots.find(t=>+t.slot===i)?.n||0,r=24+62*Math.sqrt(v/max)
  return v?`<path d="M0 0V-${r}A${r} ${r} 0 0 1 ${r} 0Z" transform="rotate(${i*90})" fill="${['#968de4','#78ebc7','#ffc46b','#6eabff'][i]}" stroke="#102136" stroke-width="3"/>`:''
 }).join('')}<circle r="23" fill="#13263e"/><text fill="#f3ddaa" text-anchor="middle" y="5" font-size="15">24 h</text></svg>`
}
function ixRadar(rows){
 const a=rows.slice(0,8)
 if(a.length<3)return ''
 const pos=(i,r)=>[160+r*Math.sin(i*Math.PI*2/a.length),110-r*Math.cos(i*Math.PI*2/a.length)]
 return `<svg class=obRadar viewBox="0 0 320 225" aria-label="各项训练正确率">
 ${[20,40,60,80].map(r=>`<polygon points="${a.map((_,i)=>pos(i,r)).join(' ')}" stroke="#66899c77" fill="none"/>`).join('')}
 <polygon points="${a.map((x,i)=>pos(i,80*x.good/x.n)).join(' ')}" fill="#45f1cb36" stroke="#65ead5" stroke-width="2"/>
 ${a.map((x,i)=>{const [u,v]=pos(i,101);return `<text x="${u}" y="${v+5}" text-anchor="middle" fill="#c5dbe9" font-size="12">${E(x.kind.slice(0,8))}</text>`}).join('')}</svg>`
}

// Each dot keeps the subject-specific mastery key for targeted review.
