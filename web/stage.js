function scenesTop(r,k){
 const n=r.history.length,total=n+r.newIds.length-r.seen.length+r.queue.length-(r.lock?1:0)
 const title=r.phase==='deal'?'初识':r.queue[0].stage||r.queue[0].kind
 const items=r.history.filter(e=>(e.stage||e.kind)===title).length
 const left=r.phase==='deal'?r.newIds.length-r.seen.length:r.queue.filter(q=>(q.stage||q.kind)===title).length-(r.lock?1:0)
 return '<header class=hud5><details><summary>✦　'+E(title)+'　'+items+' / '+(items+left)+(r.phase==='deal'?'':r.queue[0].retry?' · 复测':r.queue[0].help?' · 已提示':r.queue[0].study?' · 初练':'')+'　⌄</summary><section><b>'+E(r.title)+' · 全程 '+n+' / '+total+'</b><p>待完成　'+E(route5(r))+'</p>已搁置 '+r.history.filter(e=>e.skip).length+'　强化 '+r.queue.filter(q=>q.retry).length+'　用时 '+time(sum(r.history,'seconds'))+(r.minutes?' / 目标 '+r.minutes+' 分钟':'')+'</section></details><div>'+bar(100*n/total)+'</div><small>'+n+' / '+total+'</small>'+row(btn(ls.chime5==='yes'?'音效开':'音效关','nxMute','link')+btn('暂停','fxPause')+btn('提前结算','fxEnd','link'))+'</header>'
}
// Only touch screens need a persistent raised card for reading.
function pinReadingCard(){return !matchMedia('(hover:hover) and (pointer:fine)').matches}
function deal4(r){
 const page=r.hand||0,size=8,ids=r.newIds.slice(page*size,page*size+size),w=ids.includes(r.last)&&r.words[r.last],x=w&&lesson(w)
 return '<div class=dealRoom><div class=stack5>✧</div><div class=dealHand>'+ids.map((i,j)=>{
 const t=r.words[i],d=j-(ids.length-1)/2
 return btn('<span class=drift54><span class=cardCore><span class=face4><em>'+serial(j+page*size)+' '+stamps[j%4]+'</em><b>'+E(t.word)+'</b><small>'+E(lesson(t).ipa)+'</small><i>'+(r.seen.includes(i)?'✓ 已看':'翻面')+'</i></span><span class="face4 back4"><em>'+stamps[j%4]+'</em><b>'+E(t.meaning)+'</b><small>'+E(lesson(t).pos)+'</small><i>↶ '+E(t.word)+'</i></span></span></span>','fxFlip:'+i,'dealCard '+(r.flips.includes(i)?'turned ':'')+(r.seen.includes(i)?'seen4 ':'')+(i===r.last&&r.flips.includes(i)&&pinReadingCard()?'lead5':''),'aria-pressed="'+r.flips.includes(i)+'" style="--origin:'+(-d*1)+';--angle:'+d*6+'deg;--lift:'+d*d*8+'px;--wait:'+j*65+'ms"')
 }).join('')+'</div></div><footer class=handInfo5>'+split('<b>第 '+(page+1)+' / '+Math.ceil(r.newIds.length/8)+' 批　已浏览 '+r.seen.length+' / '+r.newIds.length+'</b>'+(page?btn('‹ 上一批','fxHand:'+(page-1)):'')+(w?'<div>'+btn(voice5+' '+E(w.word),'fxSay')+'　'+E([x.ipa,x.pos,w.meaning,x.guide,w.example].filter(Boolean).join(' · '))+'</div>':'<span>逐张翻开卡片，听读并记住释义。</span>')+(r.newIds.length>(page+1)*size?btn('下一批 ›','fxHand:'+(page+1)):'')+btn('确认收牌 →','fxCollect','primary',complete51(r)?'':'disabled'))+'</footer>'
}
function typewriter5(paper){
 return '<div class=manuscript><div class=writer5>'+paper+'<div class=spool5></div><div class=keys5><small>✦　 A T L A S　　Nº 07　 ✦</small>'+['qwertyuiop','asdfghjkl','zxcvbnm'].map((s,i)=>'<div>'+[...s].map(c=>btn(c.toUpperCase(),'nxKey:'+c)).join('')+(i===2?btn('⌫','nxKey:back')+btn('↵','nxKey:enter'):'')+'</div>').join('')+'</div></div></div>'
}
function receipt4(r){
 const rows=r.history.filter(e=>e.kind!=='初识'),weak=weak4(r),words=[...new Set(r.history.map(x=>x.id))].map(id=>r.words.find(w=>w.id===id)),fresh=words.filter(w=>r.history.some(e=>e.id===w.id&&(e.fresh??(e.kind==='初识')))).length
 const incomplete=r.queue.length>(r.lock?1:0)||r.seen.length<r.newIds.length
 const pending=words.filter(w=>skills4.slice(0,6).some(k=>!(w.state[k]?.streak>=2)))
 const stats=skills4.map(k=>{
 const a=rows.filter(e=>e.kind===k)
 return a.length?'<div class=tally5><b>'+k+'</b>'+bar(a.filter(e=>e.ok).length*100/a.length)+'<span>'+a.filter(e=>e.ok).length+'/'+a.length+'　独立 '+a.filter(e=>e.solo).length+'</span></div>':''
 }).join('')
 return '<div class="work4 finale5"><div class=album5><article><small>ATLAS　 /　 '+studyDay()+'</small><h2>'+(incomplete?'中途停靠':rows.length?'本轮收官':'初见留影')+'</h2><div class=seal5>✦<b>'+words.length+'</b>词</div><p>新词 '+fresh+'　 ·　复习 '+(words.length-fresh)+'　 ·　'+time(sum(r.history,'seconds'))+'</p><div class=names5>'+words.map(w=>'<span>'+E(w.word)+'</span>').join('')+'</div></article><article><small>FIELD NOTES　 /　 07</small><h3>'+(rows.length?'练习记录':'翻过的词卡')+'</h3>'+'<p>完成 '+r.history.length+' 项 · 剩余 '+(r.newIds.length-r.seen.length+r.queue.length-(r.lock?1:0))+' 项 · 未接触 '+new Set(r.words.filter(w=>!r.history.some(e=>e.id===w.id)).map(w=>w.id)).size+' 词</p>'+(stats||words.map(w=>split('<b>'+E(w.word)+'</b><span>'+E(w.meaning)+'</span>')).join(''))+'<hr>'+(rows.length?'<p>猜测 '+rows.filter(e=>e.guess).length+'　提示 '+rows.filter(e=>e.help).length+'　搁置 '+rows.filter(e=>e.skip).length+'</p><p>待强化　'+(weak.map(x=>E(x.word+' · '+x.kind+' '+(x.error||'辅助完成'))).join('，')||'本轮无薄弱项')+'</p><p>新增达标　'+(r.passed?.map(E).join('、')||'暂无')+'</p>':'<p>翻卡只记录接触。下次试着遮住释义回想。</p>')+(pending.length?'<p>尚未全部达标　'+pending.map(w=>E(w.word)).join('、')+'</p>':'')+'<strong>下次复习　'+date4(r.nextDue)+'</strong><p>'+(r.events.length?'同步未完成 · 已保留本机记录':r.history.length?'✓ 已同步':'没有产生记录')+'</p></article></div>'+row(r.events.length?btn('重试同步','fxEnd','primary')+btn('查看冲突处理','fxConflict'):(words.length?btn('继续强化本轮词','nxAgain')+btn('结合历史词复习','nxHistory'):'')+btn('结束本次学习','fxDone','primary')+(weak.length?btn('只练薄弱项','fxWeak'):'')+btn('个人词库','fxBook'))+'</div>'
}
let bells5
function burst5(ok){
 const root=$('.work4')
 if(!root)return
 if(ls.chime5==='yes'&&window.AudioContext){
 const c=bells5??=new AudioContext()
 ;(ok?[523,659,784]:[260,185]).forEach((f,i)=>{
 const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+i*.07
 o.frequency.value=f;g.gain.setValueAtTime(.09*voice6.effect,t);g.gain.exponentialRampToValueAtTime(.0001,t+.23);o.connect(g).connect(c.destination);o.start(t);o.stop(t+.24)
 })
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 shower6(root,ok)
}
document.addEventListener('input',e=>{
 if(e.target.id!=='transcript'||!$('.writer5'))return
 $('.writer5').style.setProperty('--travel',Math.min(14,e.target.value.length)*-.45+'%')
 const c=e.inputType==='deleteContentBackward'?'back':e.target.value.slice(-1).toLowerCase()
 if(/^(back|[a-z])$/.test(c))$('[data-a="nxKey:'+c+'"]')?.animate([{transform:'translateY(5px)',background:'#bc7438'},{}],150)
})

// Sample the stationary button layout. Only the inner sleeve moves.
;(()=>{
 const enabled=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
 let hand,frame,x,y
 function reset(){
  cancelAnimationFrame(frame);frame=0
  if(hand)for(const c of hand.children)for(const p of ['layer','push','rise','zoom','shade'])c.style.removeProperty('--'+p)
  hand=null
 }
 function update(){
  frame=0
  if(!hand?.isConnected||hand.matches('.gather,:has(>.lead5)')||!enabled.matches)return reset()
  const rect=hand.getBoundingClientRect()
  const slots=Array.from(hand.children,c=>{
   const w=c.offsetWidth,h=c.offsetHeight
   const dx=(rect.left+c.offsetLeft+w/2-x)/w,dy=(rect.top+c.offsetTop+h/2-y)/h
   return {c,w,dx,dy,d:Math.hypot(dx,dy*1.5)}
  })
  if(!slots.some(s=>Math.abs(s.dx)<.66&&s.dy<.87&&s.dy>-.82))return reset()
  for(const {c,w,dx,d} of slots){
   const weight=Math.exp(-1.25*d*d)
   c.style.setProperty('--layer',weight>.025?String(5+Math.round(100*weight)):'auto')
   c.style.setProperty('--rise',-w*.19*weight+'px')
   c.style.setProperty('--push',w*.22*dx*weight+'px')
   c.style.setProperty('--zoom',1+.135*weight)
   c.style.setProperty('--shade',.42*weight)
  }
 }
 document.addEventListener('pointermove',e=>{
  const next=e.pointerType==='mouse'&&enabled.matches&&e.target.closest('.dealCard')?.closest('.dealHand:not(.gather):not(:has(>.lead5))')
  if(next!==hand&&hand)reset()
  if(!next||e.buttons)return
  hand=next;x=e.clientX;y=e.clientY
  if(!frame)frame=requestAnimationFrame(update)
 },{passive:true})
 document.addEventListener('click',e=>{if(!e.target.closest('.dealCard')||!e.detail)reset()},true)
 for(const type of ['keydown','pointercancel','pointerleave'])document.addEventListener(type,reset)
 window.addEventListener('blur',reset);window.addEventListener('resize',reset)
 enabled.addEventListener('change',reset)
})()
