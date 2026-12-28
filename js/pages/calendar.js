// Civil dates in the study timezone, independent of device time and DST.
const studyDay=(ms=Date.now())=>new Date(ms+28800000).toISOString().slice(0,10)
const daysBetween=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000)
const when=(d,now=studyDay())=>{const n=daysBetween(now,d);return n===0?'就在今天':n<0?'已结束 '+(-n)+' 天':'还剩 '+n+' 天'}
const dayNo=d=>String(d).padStart(2,'0')
const pickDate=(y,m,d=1)=>new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10)
const activeDate=()=>ls.getItem(prefix+'calendar')||studyDay()
let datePick='',calendarData,calTicket=0
function streaks(list,today){
 let best=0,run=0,prev=''
 for(const d of list){run=prev&&daysBetween(prev,d)===1?run+1:1;prev=d;best=Math.max(run,best)}
 return {best,current:prev&&daysBetween(prev,today)<=1?run:0}
}
function dayButton(){
 const t=H.today?.[0]||{}
 return btn('<span>'+ (t.mark?'✓ 今日已签':'○ 今日打卡')+'</span><b>'+E(t.day?when(t.day):'学习日历 ↗')+'</b>','nav:12','miniDate','title="'+E(t.title||'学习日历')+'"')
}
function activity(day){
 const by=rows=>rows.filter(x=>x.day===day)
 const {papers,clock,tools,marks,plans}=calendarData
 const p=by(papers),t=by(tools),words=t.find(x=>x.kind==='初识')||t.find(x=>x.kind==='拼写')
 const seconds=sum(t,'seconds')+sum(by(clock),'seconds')
 const total=sum(p,'n'),good=sum(p,'good')
 const kind=by(marks)[0]?.kind
 return {kind,p,t,goals:by(plans),seconds,total,good,words,n:total+sum(t,'n')}
}
async function calendar(){
 datePick ||=studyDay()
 const ticket=++calTicket
 const res=await api('calendar?month='+datePick.slice(0,7))
 if(ticket!==calTicket||page!==12)return ''
 calendarData=res
 const pin=res.plans.find(x=>x.pinned)
 H.today=[{off:res.off,mark:res.marks.find(x=>x.day===res.today)?.kind,title:pin?.title,day:pin?.day}]
 return monthPage()
}
function monthPage(){
 const {marks,plans,today}=calendarData
 const [y,m]=datePick.split('-').map(Number),month=datePick.slice(0,7)
 const start=pickDate(y,m),count=daysBetween(start,pickDate(y,m+1)),offset=(new Date(start).getUTCDay()+6)%7
 const {current,best}=streaks(marks.map(x=>x.day),today)
 const monthly=marks.filter(x=>x.day.startsWith(month)).length
 let grid='<div class=week>'+'一二三四五六日'.split('').map(x=>'<b>'+x+'</b>').join('')+'</div><div class=dates>'+'<i></i>'.repeat(offset)
 let amount=0
 for(let i=1;i<=count;i++){
   const day=month+'-'+dayNo(i),x=activity(day)
   amount+=x.n
   const stamp={manual:'签',auto:'学',makeup:'补'}[x.kind]||''
   grid+=btn('<b>'+i+'</b>'+(stamp?'<em>'+stamp+'</em>':'')+(x.goals.length?'<i>考</i>':'')+(x.n?'<span style="width:'+Math.min(87,12+Math.sqrt(x.n)*8)+'%"></span>':''),
   'calDay:'+day,'dateCell '+(x.kind||'')+(day>today?' future':'')+(day===today?' isToday':'')+(day===datePick?' picked':''),'aria-pressed="'+(day===datePick)+'" aria-label="'+day+' '+(stamp||'未签')+' '+x.n+' 项练习"')
 }
 const change=(label,n)=>btn(label,'calMove:'+n,'calArrow')
 const headline=split(row(change('«',-12)+change('‹',-1)+'<h2>'+y+' <i>/</i> '+dayNo(m)+'</h2>'+change('›',1)+change('»',12))+btn('今天','calDay:'+today))
 const stats=[[current,'连续'],[monthly,'本月打卡'],[best,'最长'],[marks.length,'累计']]
 return '<div class=journal><section class=monthPaper>'+headline+'<div class=calStats>'+stats.map(([n,t])=>'<div>'+t+'<strong>'+n+'</strong>天</div>').join('')+'</div>'+grid+'</div><small>签 手动　学 自动　补 补签　考 考试　·　横线表示活跃度，本月 '+amount+' 项</small></section><div class=dayColumn>'+goalTicket(plans,today)+dayPage()+'</div></div>'
}
function goalTicket(plans,today){
 const i=plans.findIndex(p=>p.pinned),p=plans[i]
 const ratio=p?Math.min(100,Math.max(0,100*daysBetween(p.created,today)/Math.max(1,daysBetween(p.created,p.day)))):0
 return '<section class=goalTicket>'+split(stampLabel('TARGET / 主目标')+btn('考试计划 · '+plans.length,'calPlans','link'))+
 (p?split('<b>'+E(p.title)+'</b>'+btn(p.day,'calDay:'+p.day,'link'))+'<strong>'+when(p.day,today)+'</strong>'+bar(p.day<=today?100:ratio):btn('＋ 设置主要考试','calNew','link'))+'</section>'
}
function dayPage(){
 const x=activity(datePick),future=datePick>calendarData.today
 const label={manual:'手动打卡',makeup:'补签',auto:'自动打卡'}[x.kind]
 return '<section class=dayNote>'+split('<b>'+datePick+'</b>'+(future?tag('未来'):btn(label?label+' · 取消':datePick===calendarData.today?'今日打卡':'补签','calMark',label?'':'primary')))+
 x.goals.map(p=>'<p>✦ '+E(p.title)+'</p>').join('')+
 (x.n||x.seconds?'<h3>'+(x.seconds?time(x.seconds):'暂无有效计时')+'</h3>'+x.p.map(p=>split(E(subject(p.s))+' · '+p.papers+' 份交卷 <b>'+p.good+'/'+p.n+' 正确 · '+pct(p.good,p.n)+'</b>')).join('')+
 (x.words?'<p>新学 '+x.words.fresh+' 词 · 再练 '+(x.words.n-x.words.fresh)+' 次</p>':'')+
 x.t.map(t=>split(E(t.kind)+'<b>'+((t.kind.endsWith('浏览')||t.kind==='初识')?t.n+' 次':t.good+'/'+t.n+' 对 · 独立 '+t.solo)+'</b>')).join('')+
 (sum(x.p,'legacy')?'<small>旧卷停留时间不计入有效时长。</small>':''):'<p>'+(future?'提前安排一场考试。':'这一天没有可核实的练习记录。')+'</p>')+
 '<small>北京时间 · 交卷或同步练习后更新</small>'+btn('＋ 在这天安排考试','calNew','link')+'</section>'
}
function planList(){
 const plans=calendarData.plans
 modal('<div class=planList>'+split('<h2>考试计划</h2>'+btn('关闭','close'))+plans.map((p,i)=>split('<span>'+(p.pinned?'★ ':'')+E(p.title)+'<br><small>'+p.day+' · '+when(p.day)+'</small></span>'+row(btn('编辑','calEdit:'+i)+btn('删除','calDelete:'+i,'danger')))).join('')+btn('＋ 添加考试','calNew','primary')+'</div>')
}
async function calAction(a,v){
 if(busy)return
 const p=calendarData.plans[+v],dialog=$('dialog')
 if(a==='calPlans')return planList()
 if(a==='calEdit'||a==='calNew'){
  const x=a==='calEdit'?p:null
  if(dialog.open)dialog.close()
  modal('<div class=editSheet><h2>'+(x?'编辑考试':'添加考试')+'</h2><label>考试名称<input maxlength=60 id=goalTitle value="'+E(x?.title)+'"></label><label>考试日期<input type=date id=goalDay min=2000-01-01 max=2099-12-31 value="'+(x?.day||datePick)+'"></label><label><input type=checkbox id=mainGoal '+(x?x.pinned?'checked':'':calendarData.plans.some(g=>g.pinned)?'':'checked')+'> 设为主要目标</label><span id=goalError role=alert></span>'+split(btn('取消','close')+btn('保存计划','calSave:'+(x?v:-1),'primary'))+'</div>')
  return
 }
 if(a==='calDelete'){
  dialog.close()
  return modal('<h2>删除考试计划？</h2><p>'+E(p.title)+' · '+p.day+'。学习记录和打卡将保留。</p>'+split(btn('取消','close')+btn('确认删除','calDrop:'+v,'danger')))
 }
 busy=true
 try{
  const old=datePick
  let next=old,stamp=false
  if(a==='calDay')next=v
  if(a==='calMove'){
    const [y,m,d]=old.split('-').map(Number)
    next=pickDate(y,m+Number(v))
    if(!next.startsWith('20'))return
    next=next.slice(0,8)+dayNo(Math.min(d,daysBetween(next,pickDate(y,m+Number(v)+1))))
  }
  if(a==='calSave'||a==='calDrop'){
    if(a==='calSave'){
      next=$('#goalDay').value
      await api('plan',{action:'save',id:p?.id,title:$('#goalTitle').value.trim(),day:next,main:$('#mainGoal').checked})
    }else await api('plan',{...p,action:'delete'})
    dialog.close()
  }
  if(a==='calMark'){
    const on=!activity(old).kind
    await api('mark',{day:old,on})
    stamp=on
  }
  datePick=next
  if((a==='calDay'||a==='calMove')&&old.slice(0,7)===next.slice(0,7))$('#view').innerHTML=monthPage()
  else await go(12)
  if(stamp){
   $('.picked em')?.classList.add('seal')
   const n=streaks(calendarData.marks.map(x=>x.day),calendarData.today).current
   toast(n&&n%7===0?'连续 '+n+' 天 · 又完成了一周！':old+' · 已打卡')
  }
 }catch(e){if($('#goalError'))$('#goalError').textContent=e.message;else throw e}finally{busy=false}
}
