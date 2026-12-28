// 拾页 • No. 08.  Both the folio and the loose-type puzzle keep their own scoring.
const TypeDesk=(()=>{
 const range=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const basket=`<svg class="twFan" aria-hidden="true" viewBox="0 0 400 108">
 <path d="M8 0Q30 108 200 104T392 0" fill="#121718" stroke="#b79358" stroke-width="6"/>
 ${range(61,i=>{const x=22+i*5.94,y=93-Math.pow(Math.abs(30-i)/30,2.8)*80
 return `<path d="M${x} ${y} L${165+i*1.16} 0" stroke="#715039" stroke-width="4"/><path d="M${x} ${y} L${165+i*1.16} 0" stroke="#efcc94" stroke-width="1.5"/>`})}
 </svg>`
 const spool=`<div class="twWheel"><div>${range(6,i=>`<i style="--turn:${60*i}deg"></i>`)}</div></div>`
 const desk=`<div class="twStill" aria-hidden="true"><div class="twMail"><i>08</i><b>PAR AVION</b><em>To my dear friend,</em></div><div class="twPen"></div><div class="twCoffee"></div><div class="twLedger">NOTES<br>✧</div></div>`
 function machine(sheet,{game=false,locked=false,blocked=false,count=0,available=[],ready=true}){
  const key=(c,label=c,cls='')=>{
   const copies=available.filter(x=>x.toLowerCase()===c).length
   const off=locked||blocked||game&&(c==='enter'?!ready:c==='back'?!count:!copies)
   const action=game?(c==='enter'?'data-lab="check"':'data-sort="'+c+'"'):'data-a="'+(c==='enter'?'fxCheck':'nxKey:'+c)+'"'
   return `<button type="button" data-cap="${c}" ${action} class="twKey ${cls}" ${off?'disabled':''}>${label}${copies>1?'<small>×'+copies+'</small>':''}</button>`
  }
  return `<div class="twStage">${desk}<div class="twMachine" style="--feed:${count}">
   <div class="twPlaten"><i></i><i></i></div>
   <div class="twSheet">${sheet}${locked?'<strong class="twSeal '+(locked.ok?'pass':'')+'">'+(locked.ok?'校样通过':'待订正')+'</strong>':''}</div>
   <div class="twRuler"><span class="feed10" style="--position:${Math.min(97,3+count*5)}%"></span><button type="button" class="twLever" aria-label="扳动回车杆交卷" title="扳动回车杆交卷" ${locked||blocked||!ready?'disabled':''}><span>↵</span></button><i></i><i></i><b></b></div>
   <div class="twCase">
    <div class="twCover">${spool}${basket}${spool}<div class="twRibbon"></div><div class="twHammer"></div><div class="twFork"></div>
    <span class="twMark">拾 页　<i>Scriptor</i>　Nº 10</span></div>
    <div class="twWell">${['qwertyuiop','asdfghjkl','zxcvbnm'].map(row=>'<div>'+[...row].map(c=>key(c)).join('')+'</div>').join('')}
     <div>${key('back','⌫　退格','twWide')}${game?'<span class="twSpace">✦</span>':key(' ','空 格','twSpace')+key("'",'’')+key('-')}${key('enter','回车 ↵','twReturn twWide')}</div>
    </div>
   </div></div></div>`
 }
 function formal(r,q,w){
  const listen=q.kind==='听写',blocked=listen&&!q.heard
  const attrs=' inputmode="none" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" '+(r.lock||blocked?'disabled':'')
  const field=q.mask?'<div class="twGaps">'+[...w.word].map((c,j)=>q.mask.includes(j)?'<input class="gapLetter '+(r.lock?.bad.includes(j)?'miss4':'')+'" aria-label="第 '+(j+1)+' 个字母" data-pos="'+j+'" maxlength=1 value="'+E(r.typed[j])+'" '+attrs+'>':'<span>'+E(c)+'</span>').join('')+'</div>':
   '<input id="transcript" maxlength="64" placeholder="写下英文单词" aria-label="英文答案" value="'+E(r.text||'')+'" '+attrs+'>'
  const cue=listen?btn('▶　听单词','fxListen')+btn('慢放','fxSlow')+'<small id="soundStatus" role="status"></small>':E(w.meaning)
  return machine(`${r.lock?'':'<button type="button" class="twNative">系统键盘</button>'}<div class="twSlug">拾页通信社　/　${listen?'听写':q.mask?'补全缺字':'独立默写'}</div><div class="twCue">${cue}</div>${field}`,{locked:r.lock,blocked,count:q.mask?Object.values(r.typed).filter(Boolean).length:(r.text||'').length})
 }
 function game(q,round,button,feedback){
  const left=q.tiles.filter((_,i)=>!q.used.includes(i))
  const done=q.result
  const sheet=`<div class="twCue">${E(q.meaning)}</div>
   <div class="twRack">${done?'<b class="twProof">'+E(q.word)+'</b>':q.tiles.map((c,i)=>button('tile:'+i,E(c),'data-drag=1 '+(q.used.includes(i)||done?'disabled':''))).join('')}</div>
   <div class="slots twSlots">${q.tiles.map((_,i)=>i<q.used.length?button('remove:'+i,E(q.tiles[q.used[i]]),'data-drag=1 '+(done?'disabled':'')+(done&&q.tiles[q.used[i]]!==q.target[i]?' class="twError"':'')):'<i></i>').join('')}</div>`
  return `<header class="twHead"><b>✦　机械打字机 <small>TYPE ROOM</small></b><span>字母拼图　${round.index+1} / ${round.queue.length}</span><div>${button('twSound',ls.chime5==='yes'?'音效开':'音效关')+button('close','×','aria-label="关闭"')}</div></header>
  ${machine(sheet,{game:true,locked:done,count:q.used.length,available:left,ready:!left.length})}
  <footer class="answerFoot twFoot"><p id="hintText">${E(q.tip||'')}</p>${done?feedback:'<span>拖动字粒或敲亮键拼词，回车或拨杆交卷</span><div class="deckActions">'+button('hint','提示')+button('skip','记不得了')+button('undo','撤回',q.used.length?'':'disabled')+'</div>'}</footer><p role="status" id="practiceNote"></p>`
 }
 let current,audio
 document.addEventListener('focusin',e=>{if(e.target.matches('.twSheet input'))current=e.target})
 document.addEventListener('pointerdown',e=>{if(e.target.closest('.twKey'))e.preventDefault()})
 function key(c){
  const fields=gaps(),el=document.querySelector('#transcript')||(current?.isConnected?current:null)||fields.find(x=>!x.value)||fields[0]
  if(!el||el.disabled)return
  let target=el
  if(fields.length){
   if(c==='back'&&!el.value)target=fields[fields.indexOf(el)-1]||el
   if(c!=='back'&&!/^[a-z]$/i.test(c))return
   target.value=c==='back'?'':c
  }else{
   const end=el.selectionEnd,start=el.selectionStart
   el.setRangeText(c==='back'?'':c,c==='back'&&end===start?Math.max(0,start-1):start,end,'end')
   el.value=el.value.slice(0,64)
  }
  target.focus({preventScroll:true})
  target.dispatchEvent(new Event('input',{bubbles:true}))
 }
 function clickSound(bell){
  if(ls.chime5!=='yes'||!window.AudioContext)return
  try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   const a=audio,t=a.currentTime
   for(const [hz,delay,length,amp] of bell?[[1320,0,.53,.11],[2639,0,.31,.04]]:[[180,0,.055,.13],[760,.009,.035,.045],[110,.057,.06,.09]]){
    const o=a.createOscillator(),g=a.createGain()
    o.type=bell?'sine':'triangle';o.frequency.value=hz
    g.gain.setValueAtTime(Math.max(.0001,amp*voice6.effect),t+delay)
    g.gain.exponentialRampToValueAtTime(.0001,t+delay+length)
    o.connect(g).connect(a.destination);o.start(t+delay);o.stop(t+delay+length)
   }
  }catch{}
 }
 function strike(root,c,count){
  const m=root.querySelector('.twMachine')
  if(!m)return
  clickSound(c==='enter')
  m.style.setProperty('--feed',count)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||m.closest('.still7'))return
  Atlas.carriage(m,c,count)
  const move=(el,frames,ms=170)=>el?.animate(frames,{duration:ms,easing:'ease-out'})
  move([...m.querySelectorAll('.twKey')].find(b=>b.dataset.cap===c.toLowerCase()),[{transform:'translateY(5px)',filter:'brightness(.68)'},{transform:'translateY(0)'}])
  move(m.querySelector('.twHammer'),[{transform:'rotate(42deg) scaleY(.2)'},{transform:'rotate(0deg) scaleY(1)'},{transform:'rotate(42deg) scaleY(.2)'}])
  move(m.querySelector('.twSheet'),[{translate:'7px 1px'},{translate:'0 0'}])
  for(const el of m.querySelectorAll('.twWheel div'))move(el,[{rotate:(count-1)*16+'deg'},{rotate:count*16+'deg'}],240)
 }
 document.addEventListener('input',e=>{
  if(!e.target.matches('.twSheet input')||e.isComposing)return
  const el=e.target,n=el.id==='transcript'?el.value.length:gaps().filter(x=>x.value).length
  strike(el.closest('.twStage'),e.data||el.value.at(-1)||'back',n)
 })
 document.addEventListener('click',e=>{
  const lever=e.target.closest('.twLever')
  if(lever)return lever.closest('.twMachine').querySelector('.twReturn').click()
  const toggle=e.target.closest('.twNative')
  if(toggle){
   const root=toggle.closest('.twSheet'),field=root.querySelector('input')
   const next=field.inputMode==='none'?'text':'none'
   for(const x of root.querySelectorAll('input'))x.inputMode=next
   toggle.textContent=next==='text'?'机身键盘':'系统键盘'
   if(!field.disabled)(current?.isConnected?current:field).focus()
   return
  }
  const cap=e.target.closest('.twKey')
  if(cap?.dataset.cap==='enter')clickSound(true)
  if(!cap?.dataset.sort)return
  const root=cap.closest('.twRoom'),c=cap.dataset.sort
  if(c==='back')root.querySelector('[data-lab=undo]')?.click()
  else [...root.querySelectorAll('.twRack button:enabled')].find(x=>x.textContent.toLowerCase()===c)?.click()
 },true)
 const gate=`<button type="button" data-lab="typeDirect" class="nlGate twGate"><span><small>拾页通信社</small><b>机械打字机</b>字母拼图　→</span><svg viewBox="0 0 160 120" aria-hidden="true">
 <rect x="6" y="29" width="148" height="15" rx="5" fill="#141e20"/>
 <path fill="#fff1c8" d="M31 2h98v49H31z"/><path stroke="#b28154" stroke-width="2" d="M42 12h65m-65 8h78m-78 8h56"/>
 <path d="M17 39H143L157 101Q157 113 145 113H15Q3 113 3 101Z" fill="#1d5b55" stroke="#e8b778" stroke-width="3"/>
 <path d="M35 52h90" stroke="#9d3922" stroke-width="6"/>
 ${[35,125].map(x=>`<circle cx="${x}" cy="52" r="11" fill="#142321" stroke="#e2b266" stroke-width="4"/><circle cx="${x}" cy="52" r="3" fill="#e2b266"/>`).join('')}
 ${range(3,j=>range(10-j,i=>`<circle cx="${21.5+j*6.5+i*13}" cy="${70+j*11}" r="4.6" fill="#ffe0a8"/>`))}
 <path stroke="#e9bb76" stroke-width="6" d="M48 104h64"/></svg></button>`
 return {formal,game,key,strike,gate}
})()
