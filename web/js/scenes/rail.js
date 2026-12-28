// Night Line — a yard owns its pointer interactions; practice.js owns the attempt.
const NightLine=(()=>{
 const {station,panorama,engine,smoke}=RailArt
 const pad=n=>String(n).padStart(2,'0')
 const icons={
  hear:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  undo:'M9 5l-6 6 6 6M3 11h10q7 0 7 8',
  hint:'M9 18h6m-5 3h4M9 15C-4 -1 28 -1 15 15Z',
  close:'M6 6l12 12M18 6L6 18',again:'M5 6v6h6M5 12a8 8 0 1 1 2 6',
  station:'M4 17V6Q4 3 12 3T20 6V17H4ZM4 11H20M6 21L9 17M18 21L15 17M8 14h1m6 0h1M12 4v7',
  check:'M4 12l5 5L20 6',forward:'M4 12h16m-6-6 6 6-6 6'
 }
 const ic=name=>`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
 const btn=(a,body,extra='')=>`<button type="button" data-lab="${a}" ${extra}>${body}</button>`
 function motion(root){return !root.closest('.still7')&&!matchMedia('(prefers-reduced-motion: reduce)').matches}
 function effect(kind){
  if(ls.chime5!=='yes'||!window.AudioContext)return
  try{
   const c=bells5??=new AudioContext()
   const whistle=kind==='depart'
   for(const [i,hz] of (whistle?[392,494,587]:[170,83]).entries()){
    const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+i*(whistle?.014:.055)
    o.type=whistle?'sine':'triangle';o.frequency.setValueAtTime(hz,t)
    o.frequency.linearRampToValueAtTime(hz*(whistle?1.04:.58),t+(whistle?.4:.06))
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((whistle?.045:.09)*voice6.effect,t+(whistle?.1:.003));g.gain.exponentialRampToValueAtTime(.00001,t+(whistle?1:.12))
    o.connect(g).connect(c.destination);o.start(t);o.stop(t+1.05)
   }
  }catch{/* sound is optional */}
 }
 const clean=t=>t.toLowerCase().replace(/[.,!?]/g,'')
 function mismatch(q){
  const i=q.used.findIndex((t,i)=>clean(q.tiles[t])!==clean(q.target[i]))
  return i<0?q.used.length:i
 }
 function correction(q){
  const i=mismatch(q)
  if(i>=q.target.length)return '可以发车了。'
  const phrase=q.target.slice(Math.max(0,i-1),i+2).join(' ')
  return `第 ${i+1} 节${q.used[i]!=null?'与原句不同':'还没接上'}，试着把「${phrase}」连起来。`
 }
 function shell(round,q){
  const n=round.queue.length,i=round.index,place=station(i,n)[0]
  return `<div class="nlView" data-stop="${place}">
  <header><div class="nlLogo"><i>${ic('station')}</i><div><strong>星轨列车</strong><small>THE NIGHT LINE</small></div></div>
   <div class="nlRoute"><strong>${place}　/　${pad(i+1)} · ${pad(n)}</strong><div>${round.queue.map((_,j)=>`<i class="${j<i?'past':j===i?'here':''}" title="${station(j,n)[0]}"></i>`).join('')}</div></div>
   <div class="nlExit"><span>✦　连对 <b class="nlCount"></b></span>${btn('close',ic('close'),'aria-label="暂停并退出"')}</div>
  </header>
  <div class="nlTask"><div>✦　还原词库原句　✦</div><h2>${E(q.word)}<span> / </span><em>${E(q.meaning)}</em></h2>
  <div class="nlBroadcast">${btn('broadcast',ic('hear')+' 听原句（计辅助）')+btn('half','慢读（计辅助）')}</div><small class="nlAssist">播放后本题不计独立</small><small id="soundStatus" role="status"></small></div>
  <div class="nlWorld">${panorama(i,n)}</div>
  <div class="nlPlatforms"></div>
  </div>
  <div class="nlYard"></div><div class="nlDock"></div><div id="practiceNote" role="alert"></div>`
 }
 function car(q,id,pos,wrong){
  const joined=pos>=0,t=q.tiles[id]
  return btn((joined?'remove:':'tile:')+(joined?pos:id),
    `<i></i>${joined?'<span class="coupler10">'+(pos+1)+'</span>':''}<strong>${E(t)}</strong><b></b><b></b>`,
    `class="nlCar ${joined&&q.switchRail&&q.hold===pos?'held10':''} tint${id%4} ${wrong?'fault':''}" data-wagon="${id}" aria-label="${joined?'拆下':'连接'} ${E(t)}" ${q.result?'disabled':'data-rail="car"'}`)
 }
 function layout(q,round,root){
  const n=q.target.length,m=q.used.length,ready=m===n,done=q.result,ok=done?.ok
  const gone=new Set(q.used),bad=done&&!ok?mismatch(q):-1
  const full=`<div class="nlLoco"><div>${smoke}</div>${engine}</div>`
  if(m<2){q.switchRail=false;q.hold=null}
  const row=q.used.map((id,i)=>car(q,id,i,i===bad)).join('')
  root.querySelector('.nlCount').textContent=round.streak
  root.classList.toggle('nlReady',ready);root.classList.toggle('nlDone',!!done)
  root.classList.toggle('nlWon',!!ok);root.classList.toggle('nlLost',!!done&&!ok)
  root.querySelector('.nlPlatforms').innerHTML=`<div class="nlSignal"><i></i><i></i></div>
   <div class="nlTrain" aria-label="列车编组">${full}${row}${!ready&&!done?`<span class="nlInsert">${m?'+':'点击或拖入车厢'}</span>`:''}</div>`
  const yard=root.querySelector('.nlYard')
  if(!done){
   yard.innerHTML=`<div class="nlTag"><strong>调车场 <b>${pad(m)} / ${pad(n)}</b></strong>${m>1?btn('switchRail',q.switchRail?'退出换轨':'两车换位','class="switch10" aria-pressed="'+!!q.switchRail+'"'):''}<span>${q.switchRail?(q.hold==null?'选中一节车厢':'再点另一节交换位置'):ready?'检查语序，拉下手柄发车':m?'拖动调序 · 点已连车厢拆下':'依次接车 · 拼成一句英文'}</span></div>
   <div class="nlStock" aria-label="待编组">${q.tiles.map((t,id)=>gone.has(id)?'':car(q,id,-1,false)).join('')||`<span>${ic('check')} 全部车厢已连接</span>`}</div>`
  }else{
   yard.innerHTML=`<div class="nlPass ${ok?'right':'wrong'}" role="status">
     <div class="nlSeal"><strong>${ok?(q.help?'辅助完成':'独立答对'):'暂未发车'}</strong><small>${ok?'DEPARTED':'WAITING'}</small></div>
     <div><div class="nlRead">${q.target.map((x,i)=>`<span class="${i===bad?'nlFix':''}">${E(x)}</span>`).join(' ')}</div>
     <span>${ok?(round.index===round.queue.length-1?'抵达终点，收好你的车票。':'下一站　'+station(round.index+1,round.queue.length)[0]):E(correction(q))}</span></div>
     ${btn('listen',ic('hear'),'aria-label="听读正确句子"')}</div>`
  }
  const head=`<div class="nlMessage"><span id="hintText" role="status">${E(q.tip||'')}</span></div>`
  const lever=btn('check',`<i><b></b></i><span>发车</span>`,`class="nlHandle" aria-label="拉动或点按发车" ${ready?'data-rail="lever"':'disabled'}`)
  root.querySelector('.nlDock').innerHTML=head+`<div class="nlControls">${done?
   (!ok&&!q.repaired?btn('railRepair','重新调车'):'')+btn('example',q.aiRetry?'重试 AI 例句':'AI 例句')+btn('verify','收录例句')+
   btn('next',q.synced?(round.index+1===round.queue.length?'查看结算':'下一题 →'):'保存并继续','class="nlNext"'):
   btn('hint',ic('hint')+' 提示')+btn('undo',ic('undo')+' 撤回',m?'':'disabled')+btn('skip','记不得了')+lever}</div>`
  root.querySelector('[data-lab=broadcast]').innerHTML=ic('hear')+(q.help&&!done?' 听原句 · 已辅助':' 听原句（计辅助）')
 }
 function read(q,root,rate,el){
  const spans=root.querySelectorAll('.nlRead span')
  let at=0
  const words=Array.from(spans,s=>{
   const word=s.textContent,token={word,node:s.firstChild,start:0,end:word.length,at}
   at+=word.length+1;return token
  })
  return pronounce(q.target.join(' '),{rate,el,words:words.length?words:undefined})
 }
 function snapshot(root){
  return new Map(Array.from(root.querySelectorAll('[data-wagon]'),b=>[b.dataset.wagon,b.getBoundingClientRect()]))
 }
 // Derive sleepers from the actual wrapped rows, not a guessed character width.
 function rails(root){
  const sky=root.querySelector('.nlSky')
  if(sky?.clientHeight)sky.querySelector('.nlMoon').style.transform='scaleY('+(sky.clientWidth*520/(1440*sky.clientHeight))+')'
  for(const line of root.querySelectorAll('.nlTrain,.nlStock')){
   const rows=new Set(Array.from(line.querySelectorAll('.nlCar,.nlLoco'),el=>el.offsetTop+el.offsetHeight+(el.matches('.nlCar')?parseFloat(getComputedStyle(el).marginBottom):0)))
   const tops=[...rows].sort((a,b)=>a-b).filter((y,i,a)=>!i||y-a[i-1]>8)
   if(line.dataset.heights===tops.join(','))continue
   line.dataset.heights=tops.join(',')
   line.querySelectorAll('.nlTrack').forEach(t=>t.remove())
   for(const y of tops){
    const t=document.createElement('div');t.className='nlTrack';t.style.top=y+'px';line.append(t)
   }
  }
 }
 function departTrain(root){
  // Keep the background and sleepers still while the wrapped yard merges onto one line.
  const line=root.querySelector('.nlTrain'),items=Array.from(line.querySelectorAll('.nlLoco,.nlCar'))
  const width=line.clientWidth
  const positions=items.map(el=>({x:el.offsetLeft,y:el.offsetTop+el.offsetHeight+parseFloat(getComputedStyle(el).marginBottom),w:el.offsetWidth}))
  const floor=Math.max(...positions.map(p=>p.y))
  const gap=parseFloat(getComputedStyle(line).columnGap)
  const distance=positions.reduce((len,p)=>len+p.w+gap,0)+innerWidth*.15
  const duration=Math.max(3500,Math.min(5400,2400+distance*.95))
  root.classList.add('nlLeaving')
  let cursor=0
  items.forEach((el,i)=>{
   const p=positions[i],dx=cursor-p.x,dy=floor-p.y
   cursor+=p.w+gap
   const location=(x,y=dy)=>`translate(${x}px,${y}px)`
   el.animate([
    {transform:'none',easing:'ease-in-out'},
    {transform:location(dx),offset:.14,easing:'cubic-bezier(.36,0,.75,.62)'},
    {transform:location(dx-distance),opacity:1,offset:.81},
    {transform:location(width),opacity:0,offset:.82},
    {transform:location(34,0),opacity:0,offset:.87,easing:'ease-out'},
    {transform:'none',opacity:1}
   ],duration)
  })
  setTimeout(()=>root.classList.remove('nlLeaving'),duration)
 }
 function draw(root,round,q,first){
  const old=snapshot(root),depart=q.result?.ok&&!root.classList.contains('nlWon')
  const was=root.dataset.sequence||''
  const current=q.used.join(',')
  const focused=document.activeElement?.dataset?.lab
  if(first)root.innerHTML=shell(round,q)
  root.classList.toggle('nlLong',q.target.length>8)
  layout(q,round,root)
  root.dataset.sequence=current
  rails(root)
  if(first){
   const observer=new ResizeObserver(()=>{
    if(!root.isConnected){observer.disconnect();return}
    rails(root)
   })
   observer.observe(root.querySelector('.nlSky'));observer.observe(root);observer.observe(root.querySelector('.nlPlatforms'));observer.observe(root.querySelector('.nlYard'))
  }
  if(focused&&/^(hint|undo|broadcast|half)$/.test(focused))root.querySelector('[data-lab="'+focused+'"]')?.focus({preventScroll:true})
  if(depart&&!first){
   effect('depart')
   if(motion(root))departTrain(root)
  }
  if(!first&&was!==current&&!q.result){
   effect('couple')
   if(motion(root)&&current.length>was.length)Atlas.coupling(root)
   if(motion(root))for(const b of root.querySelectorAll('[data-wagon]')){
    const r=old.get(b.dataset.wagon),s=b.getBoundingClientRect()
    if(!r)continue
    const x=r.left-s.left,y=r.top-s.top
    if(Math.abs(x)+Math.abs(y)<1)continue
    b.animate([{transform:`translate(${x}px,${y}px)`},{transform:'translate(-3px,0)',offset:.84},{transform:'none'}],{duration:Math.abs(y)>25?310:165,easing:'ease-out'})
   }
  }
 }
 // Capture the drag on the original control. Native taps and keyboard clicks
 // use the normal button path, including the service's lock and save rules.
 function bind(root,q,change){
  let drag=null,swallow=false
  root.blockRailClick=e=>{if(swallow&&e.detail){swallow=false;return true}return false}
  root.onpointerdown=e=>{
   const el=e.target.closest('[data-rail]:enabled')
   if(!el||!e.isPrimary||e.button!==0||q.result)return
   swallow=false
   el.setPointerCapture(e.pointerId)
   drag={el,x:e.clientX,y:e.clientY,id:e.pointerId,lever:el.dataset.rail==='lever'}
  }
  root.onpointermove=e=>{
   const d=drag
   if(!d||d.id!==e.pointerId)return
   const dy=e.clientY-d.y,dx=e.clientX-d.x
   if(d.lever){
    d.el.style.setProperty('--pull',Math.min(1,Math.max(0,dy/36)))
    return
   }
   if(!d.ghost&&Math.hypot(dx,dy)>6){
    const ghost=d.ghost=d.el.cloneNode(true)
    ghost.removeAttribute('data-lab');ghost.removeAttribute('data-wagon');ghost.classList.add('nlGhost')
    root.append(ghost);d.el.classList.add('lifting')
   }
   if(d.ghost){
    d.ghost.style.left=e.clientX+'px';d.ghost.style.top=e.clientY+'px'
    root.querySelector('.aim')?.classList.remove('aim')
    const hover=document.elementFromPoint(e.clientX,e.clientY)?.closest('.nlTrain [data-wagon],.nlInsert,.nlStock')
    hover?.classList.add('aim')
   }
  }
  function release(e){
   const d=drag
   if(!d||d.id!==e.pointerId)return
   drag=null
   d.el.style.removeProperty('--pull')
   const dy=e.clientY-d.y
   if(!d.ghost&&(!d.lever||Math.abs(dy)<6))return
   d.ghost?.remove();d.el.classList.remove('lifting')
   root.querySelector('.aim')?.classList.remove('aim')
   swallow=true;setTimeout(()=>swallow=false,0)
   if(e.type!=='pointerup'||!d.el.isConnected||q.result)return
   if(d.lever){if(dy>=19)d.el.click();return}
   const hit=document.elementFromPoint(e.clientX,e.clientY)
   const id=Number(d.el.dataset.wagon),list=q.used.filter(x=>x!==id)
   if(hit?.closest('.nlTrain')){
    const over=hit.closest('[data-wagon]')
    if(over===d.el)return
    const r=over?.getBoundingClientRect()
    const at=over?list.indexOf(+over.dataset.wagon)+Number(e.clientX>r.left+r.width/2):hit.closest('.nlLoco')?0:list.length
    list.splice(at,0,id)
   }else if(!hit?.closest('.nlStock'))return
   change(list)
  }
  root.onpointerup=root.onpointercancel=root.onlostpointercapture=release
 }
 function journal(round,miss){
  const {queue,points}=round
  return `<div class="nlJournal"><div class="nlCover">${panorama(queue.length-1,queue.length)}
    <div><small>✦　THE NIGHT LINE　✦</small><h2>列车已到站</h2><strong>${points} / ${queue.length}　独立答对</strong></div>
    ${engine}</div>
    <div class="nlReceipts">${queue.map((q,i)=>`<article>
      <div>${pad(i+1)}　${station(i,queue.length)[0]}<small>${E(q.word)} · ${E(q.meaning)}</small></div>
      <div>${E(q.target.join(' '))}<small>${!q.result.ok?'待重练':q.help?'辅助完成':'✓ 独立答对'}</small></div>
      ${btn('railRead:'+i,ic('hear'),'aria-label="听读第 '+(i+1)+' 句"')}</article>`).join('')}</div>
    <div class="deckActions">${miss?btn('retry','重练薄弱句','class=solid'):btn('railDirect','再乘一班','class=solid')}${btn('menu','返回群岛')+btn('report','看分析')}</div></div>`
 }
 return {draw,bind,read,journal}
})()
