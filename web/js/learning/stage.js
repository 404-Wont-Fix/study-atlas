function pinReadingCard(){return !matchMedia('(hover:hover) and (pointer:fine)').matches}
function receipt4(r){
 const rows=r.history.filter(e=>e.kind!=='初识'),weak=weak4(r),words=[...new Set(r.history.map(x=>x.id))].map(id=>r.words.find(w=>w.id===id)),fresh=words.filter(w=>r.history.some(e=>e.id===w.id&&(e.fresh??(e.kind==='初识')))).length
 const incomplete=r.queue.length>(r.lock?1:0)||r.seen.length<r.newIds.length
 const pending=words.filter(w=>skills4.slice(0,6).some(k=>!(w.state[k]?.streak>=2)))
 const stats=skills4.map(label=>{
 const a=rows.filter(e=>e.kind===label)
 return {label,n:a.length,good:a.filter(e=>e.ok).length,solo:a.filter(e=>e.solo).length}
 }).filter(x=>x.n)
 return {kind:'receipt',title:incomplete?'中途停靠':rows.length?'本轮收官':'初见留影',date:studyDay(),words:words.map(({word,id,meaning})=>({word,id,meaning})),fresh,duration:time(sum(r.history,'seconds')),count:r.history.length,left:r.newIds.length-r.seen.length+r.queue.length-(r.lock?1:0),unseen:new Set(r.words.filter(w=>!r.history.some(e=>e.id===w.id)).map(w=>w.id)).size,stats,notes:rows.length?'猜测 '+rows.filter(e=>e.guess).length+'　提示 '+rows.filter(e=>e.help).length+'　搁置 '+rows.filter(e=>e.skip).length:'翻卡只记录接触。下次试着遮住释义回想。',weak:weak.map(x=>x.word+' · '+x.kind+' '+(x.error||'辅助完成')),passed:r.passed||[],pending:pending.map(w=>w.word),due:date4(r.nextDue),sync:r.events.length}
}
let bells5
function burst5(ok){
 const root=$('.work4')
 if(!root)return
 chimeIsland(ok)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 shower6(root,ok)
}
function chimeIsland(ok){
 if(ls.chime5==='yes'&&window.AudioContext){
 const c=bells5??=new AudioContext()
 ;(ok?[523,659,784]:[260,185]).forEach((f,i)=>{
 const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+i*.07
 o.frequency.value=f;g.gain.setValueAtTime(.09*voice6.effect,t);g.gain.exponentialRampToValueAtTime(.0001,t+.23);o.connect(g).connect(c.destination);o.start(t);o.stop(t+.24)
 })
 }
}
// The fan owns its resting order. Pointer previews never mutate it until the
// opposite end is reached. Motion reads the same fixed slots but cannot set ranks.
;(()=>{
 const mouse=matchMedia('(hover:hover) and (pointer:fine)')
 const reduce=matchMedia('(prefers-reduced-motion:reduce)')
 const orders=new WeakMap()
 let active,frame
 function rank(s,index){
  const last=s.cards.length-1
  const left=orders.get(s.fan)===true
  const preview=s.start!==null&&s.start===(left?0:last)
  s.cards.forEach((c,i)=>{
   const resting=left?last-i:i
   const level=i===index?108:10+(preview?(i<index?i:last-i):resting)
   c.style.setProperty('--layer',level)
  })
 }
 function leave(){
  if(!active)return
  cancelAnimationFrame(frame);frame=0
  active.start=null
  rank(active,-1)
  for(const c of active.cards)for(const key of ['push','rise','zoom','shade'])c.style.removeProperty('--'+key)
  active=null
 }
 function animate(){
  frame=0
  if(!active||!active.fan.isConnected||active.fan.matches('.gather'))return leave()
  const {slots,x,y}=active
  for(const {c,w,h,cx,cy} of slots){
   const dx=(cx-x)/w,dy=(cy-y)/h
   const weight=Math.exp(-1.25*(dx*dx+2.25*dy*dy))
   c.style.setProperty('--rise',-w*.19*weight+'px')
   c.style.setProperty('--push',w*.22*dx*weight+'px')
   c.style.setProperty('--zoom',1+.135*weight)
   c.style.setProperty('--shade',.42*weight)
  }
 }
 function move(e){
  const card=e.target.closest('.dealCard'),fan=card?.closest('.dealHand:not(.gather):not(:has(>.lead5))')
  if(!fan||!mouse.matches||e.pointerType!=='mouse')return leave()
  if(active?.fan!==fan)leave()
  if(e.buttons)return
  const cards=active?.cards||Array.from(fan.children)
  const rect=fan.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
  const slots=cards.map(c=>({c,w:c.offsetWidth,h:c.offsetHeight,cx:c.offsetLeft+c.offsetWidth/2,cy:c.offsetTop+c.offsetHeight/2}))
  const last=cards.length-1
  const single=slots[0].cy===slots[last].cy
  // Overlap and magnification change the hit target. Crossing a fixed midpoint
  // takes precedence over the moving card's painted bounds.
  let index=cards.indexOf(card)
  if(single)for(let i=0;i<=last;i++)if(Math.abs(slots[i].cx-x)<Math.abs(slots[index].cx-x))index=i
  const s=active??={fan,cards,start:null,index:-1}
  Object.assign(s,{slots,x,y})
  if(index!==s.index){
   const edge=index===0||index===last
   if(single&&last>0&&s.start!==null){
    const direction=s.start===0?1:-1
    if((index-s.index)*direction<0)s.start=null
    else if(edge&&index!==s.start){
     orders.set(fan,index===0)
     s.start=null
    }
   }
   if(single&&edge&&last>0)s.start=index
   s.index=index
   rank(s,index)
  }
  if(!reduce.matches&&!frame)frame=requestAnimationFrame(animate)
 }
 document.addEventListener('pointermove',move,{passive:true})
 document.addEventListener('pointerdown',()=>{if(active&&active.index!==active.start)active.start=null},true)
 document.addEventListener('click',e=>{if(!e.target.closest('.dealCard')||!e.detail)leave()},true)
 for(const type of ['keydown','pointercancel','pointerleave'])document.addEventListener(type,leave)
 for(const type of ['blur','resize'])window.addEventListener(type,leave)
 for(const query of [mouse,reduce])query.addEventListener('change',leave)
})()
