// Native fields remain the source for values and change events.
let closeChoice
function enhance(el){
 if(el.closest('.slip')||el.hidden||el.dataset.custom)return
 const date=el.type==='date',title=el.getAttribute('aria-label')||el.closest('label')?.firstChild?.textContent||el.id
 el.hidden=true;el.dataset.custom='yes'
 const trigger=document.createElement('button')
 trigger.type='button';trigger.className='inkSelect'
 trigger.setAttribute('aria-haspopup',date?'dialog':'listbox')
 const sync=()=>{
  trigger.textContent=date?(el.value||'选择日期'):el.selectedOptions[0]?.textContent||'暂无选项'
  trigger.disabled=el.disabled
  trigger.setAttribute('aria-label',title+' '+trigger.textContent)
  trigger.setAttribute('aria-expanded','false')
 }
 el.after(trigger);sync()
 const watch=new MutationObserver(sync)
 watch.observe(el,{childList:true,attributes:true,attributeFilter:['disabled']})
 el.addEventListener('change',sync)
 trigger.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();trigger.click()}}
 trigger.onclick=e=>{
  e.preventDefault()
  if(closeChoice){const open=trigger.getAttribute('aria-expanded')==='true';closeChoice();if(open)return}
  const box=document.createElement('div'),ctrl=new AbortController(),opts={signal:ctrl.signal}
  box.className=date?'inkMenu miniMonth':'inkMenu'
  box.setAttribute('role',date?'dialog':'listbox');box.setAttribute('aria-label',title)
  const host=el.closest('dialog')||document.body
  host.append(box)
  if(box.showPopover){box.popover='manual';box.showPopover()}
  trigger.setAttribute('aria-expanded','true')
  const close=closeChoice=(focus=true)=>{ctrl.abort();box.remove();closeChoice=null;sync();if(focus)trigger.focus({preventScroll:true})}
  const pick=v=>{el.value=v;close();el.dispatchEvent(new Event('change',{bubbles:true}))}
  let day=el.value||studyDay()
  const draw=()=>{
   if(!date){
    box.style.minWidth=Math.min(innerWidth-24,trigger.clientWidth)+'px'
    for(const o of el.options){
     const b=document.createElement('button');b.type='button';b.textContent=o.textContent;b.disabled=o.disabled
     b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.selected));b.onclick=()=>pick(o.value);box.append(b)
    }
   }else{
    const [y,m,d]=day.split('-').map(Number),start=pickDate(y,m),len=daysBetween(start,pickDate(y,m+1))
    box.innerHTML='<div><button aria-label="上一年">«</button><button aria-label="上月">‹</button><b>'+y+' / '+dayNo(m)+'</b><button aria-label="下月">›</button><button aria-label="下一年">»</button></div>'+'一二三四五六日'.split('').map(k=>'<small>'+k+'</small>').join('')+'<i></i>'.repeat((new Date(start).getUTCDay()+6)%7)
    box.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
     const k=m+[-12,-1,1,12][i],next=pickDate(y,k)
     if(next.startsWith('20')){day=pickDate(y,k,Math.min(d,daysBetween(next,pickDate(y,k+1))));draw()}
    })
    for(let j=1;j<=len;j++){
     const b=document.createElement('button'),val=pickDate(y,m,j)
     b.textContent=j;b.setAttribute('aria-label',val);b.setAttribute('aria-pressed',String(j===d))
     if(val===studyDay())b.className='isNow'
     b.onclick=()=>pick(val);box.append(b)
    }
    const foot=document.createElement('div')
    foot.innerHTML='<button>今天</button><button>清空</button>';foot.firstChild.onclick=()=>pick(studyDay());foot.lastChild.onclick=()=>pick('');box.append(foot)
   }
   const r=trigger.getBoundingClientRect()
   box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,r.left))+'px'
   box.style.top=Math.max(8,Math.min(innerHeight-box.offsetHeight-8,r.bottom+4))+'px'
   const now=box.querySelector('[aria-selected=true],[aria-pressed=true]')||box.querySelector('button')
   now?.focus({preventScroll:true});if(now)box.scrollTop=Math.max(0,now.offsetTop-90)
  }
  draw()
  box.onkeydown=ev=>{
   if(['Escape','Tab'].includes(ev.key)){ev.stopPropagation();if(ev.key==='Escape')ev.preventDefault();close();return}
   const keys={ArrowLeft:-1,ArrowRight:1,ArrowUp:date?-7:-1,ArrowDown:date?7:1}
   const all=[...box.querySelectorAll('button:not(:disabled)')],idx=all.indexOf(ev.target)
   if(ev.key in keys||['Home','End'].includes(ev.key)){
    ev.preventDefault()
    if(date&&ev.target.hasAttribute('aria-pressed')&&keys[ev.key]){
     const next=new Date(Date.parse(ev.target.getAttribute('aria-label'))+keys[ev.key]*86400000).toISOString().slice(0,10)
     if(next.startsWith('20')){day=next;draw()}
    }else all[ev.key==='Home'?0:ev.key==='End'?all.length-1:(idx+keys[ev.key]+all.length)%all.length]?.focus()
   }
  }
  document.addEventListener('pointerdown',ev=>{if(!trigger.contains(ev.target)&&!box.contains(ev.target))close(false)},opts)
  host.addEventListener('close',()=>close(false),opts)
  window.addEventListener('resize',()=>close(false),opts)
  document.addEventListener('scroll',ev=>{if(!box.contains(ev.target))close(false)},{...opts,capture:true})
 }
}
new MutationObserver(records=>{
 for(const rec of records)for(const n of rec.addedNodes)if(n.nodeType===1&&n.isConnected){
  const query='select,input[type=date]'
  if(n.matches(query))enhance(n)
  n.querySelectorAll(query).forEach(enhance)
 }
}).observe(document.body,{childList:true,subtree:true})
