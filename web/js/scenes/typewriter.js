// 拾页 • No. 08.  Both the folio and the loose-type puzzle keep their own scoring.
const TypeDesk=(()=>{
 const range=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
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
 const gate=`<svg viewBox="0 0 160 120" aria-hidden="true">
 <rect x="6" y="29" width="148" height="15" rx="5" fill="#141e20"/>
 <path fill="#fff1c8" d="M31 2h98v49H31z"/><path stroke="#b28154" stroke-width="2" d="M42 12h65m-65 8h78m-78 8h56"/>
 <path d="M17 39H143L157 101Q157 113 145 113H15Q3 113 3 101Z" fill="#1d5b55" stroke="#e8b778" stroke-width="3"/>
 <path d="M35 52h90" stroke="#9d3922" stroke-width="6"/>
 ${[35,125].map(x=>`<circle cx="${x}" cy="52" r="11" fill="#142321" stroke="#e2b266" stroke-width="4"/><circle cx="${x}" cy="52" r="3" fill="#e2b266"/>`).join('')}
 ${range(3,j=>range(10-j,i=>`<circle cx="${21.5+j*6.5+i*13}" cy="${70+j*11}" r="4.6" fill="#ffe0a8"/>`))}
 <path stroke="#e9bb76" stroke-width="6" d="M48 104h64"/></svg>`
 return {key,strike,gate}
})()
