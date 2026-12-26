// Shared preferences. No speech requests leave the app for a separate TTS service.
const voice6=Object.assign({rate:.95,slow:.65,pitch:1,volume:1,effect:.45,uri:'',lang:'en-GB',right:false,wrong:false},(()=>{try{return JSON.parse(localStorage.getItem('atlas.audio6')||'{}')}catch{return {}}})())
voiceRate=voice6.rate;voiceID=voice6.uri
function saveAudio6(){localStorage.setItem('atlas.audio6',JSON.stringify(voice6))}
function voices6(){
 const list=voices(),id=voice6.uri
 return '<option value="">自动选择 · 优先英音</option>'+list.map(v=>'<option '+(v.voiceURI===id?'selected ':'')+'value="'+E(v.voiceURI)+'">'+E(v.name+' · '+v.lang)+'</option>').join('')
}
function warning6(){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return '当前浏览器不支持英语合成，仍可使用录音。'
 if(voice6.uri&&!voices().some(v=>v.voiceURI===voice6.uri))return '原音色暂不可用，将优先使用同口音或系统默认英语。'
 return voices().length?'已找到 '+voices().length+' 个英语音色':'尚未列出英语音色，将尝试系统默认英语。'
}
window.speechSynthesis?.addEventListener('voiceschanged',()=>{
 const s=document.querySelector('#voice6')
 if(s){s.innerHTML=voices6();document.querySelector('#warn6').textContent=warning6()}
})
function audioPanel6(){
 const range=(k,t,low,high)=>'<label>'+t+'<output>'+voice6[k].toFixed(2)+'</output><input data-tune='+k+' type=range min='+low+' max='+high+' step=.05 value="'+voice6[k]+'"></label>'
 const check=(k,t,on)=>'<label><input type=checkbox data-auto="'+k+'" '+(on?'checked':'')+'> '+t+'</label>'
 return '<section class="p-panel studio6"><div class=p-title><h2>语音与音效</h2><small>仅此设备</small></div><label>英语音色<select id=voice6>'+voices6()+'</select></label><small id=warn6>'+warning6()+'</small><div class=sliders6>'+range('rate','正常语速 ×',.5,1.5)+range('slow','慢速 ×',.4,1)+range('volume','朗读音量',0,1)+range('effect','音效音量',0,1)+'</div><div class=listen6><input id=sample6 maxlength=400 placeholder="输入英文试听" value="This is my first day at school.">'+row(btn('▶ 正常','vxSample')+btn('慢速','vxSlow')+btn('单词','vxWord')+btn('停止','vxStop'))+'<small id=soundStatus role=status></small></div>'+check('fx','学习音效',ls.chime5==='yes')+check('cards','翻卡朗读',ls.sayNew!=='no')+'<details><summary>音调与作答后朗读</summary>'+range('pitch','音调',.65,1.35)+check('right','答对后读单词',voice6.right)+check('wrong','答错后读正确单词',voice6.wrong)+'<p>仅用于单词练习。音标与字母录音保留原声。音调效果取决于设备。</p></details></section>'
}
document.addEventListener('input',e=>{
 const x=e.target,k=x.dataset.tune
 if(!k)return
 voice6[k]=+x.value;x.previousElementSibling.value=voice6[k].toFixed(2)
 voiceRate=voice6.rate;saveAudio6()
})
document.addEventListener('change',e=>{
 const x=e.target,k=x.dataset.auto
 if(x.id==='voice6'){
  stopSound();voice6.uri=voiceID=x.value;voice6.lang=voices().find(v=>v.voiceURI===voiceID)?.lang||'en-GB'
  $('#warn6').textContent=warning6();saveAudio6()
 }
 if(k==='fx')ls.chime5=x.checked?'yes':'no'
 else if(k==='cards')ls.sayNew=x.checked?'yes':'no'
 else if(k){voice6[k]=x.checked;saveAudio6()}
})
function readBtn6(i,key,label,raw){
 if(P.s!==english()?.s||!/[a-z]{2}/i.test(String(raw)))return ''
 return btn(voice5+'<span>'+label+'</span>','vxExam:'+i,'read6','data-read="'+E(key)+'" aria-label="朗读'+label+'"')
}
async function voiceAction6(a,i,b){
 if(a==='vxStop'||b.classList.contains('playing'))return stopSound()
 if(a==='vxExam'){
  const q=P.q[i],k=b.dataset.read
  if(page!==8||P.s!==english()?.s||!q)return
  const box=k==='stem'?b.closest('.question').querySelector('.stem6 .rich'):k==='passage'?b.closest('.material').querySelector('.rich'):b.closest('.choice6').querySelector('.rich')
  const pieces=box?examTrack53(box):[]
  if(!pieces.length)return toast('这里没有可朗读的英文')
  const id=++examSpeech6
  for(const part of pieces){
   if(id!==examSpeech6||!b.isConnected||!await pronounce(part.text,{el:b,words:part.words}))break
  }
  return
 }
 return pronounce(a==='vxWord'?'student':$('#sample6').value,{rate:a==='vxSlow'?voice6.slow:voice6.rate,el:b})
}
let examSpeech6=0
function endExamSound6(){examSpeech6++;stopSound()}

function shower6(root,ok){
 const fx=document.createElement('div'),c=document.createElement('canvas')
 fx.className='flare5';fx.append(c);root.append(fx)
 const box=root.getBoundingClientRect(),w=c.width=box.width,h=c.height=box.height,g=c.getContext('2d')
 const bounds=e=>{const r=e.getBoundingClientRect();return {x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height}}
 const hit=root.querySelector(ok?'.win4':'.lose4'),origin=hit?bounds(hit):{x:w*.5,y:h*.48,w:0}
 const tiles=[...root.querySelectorAll('.handCard,.rim,.metal,.proof4')].map(e=>({...bounds(e),angle:e.matches('.handCard:not(.win4,.lose4)')?-parseFloat(e.style.getPropertyValue('--arc'))*.01745:0,table:e.matches('.rim')}))
 const dots=Array.from({length:ok?60:32},(_,i)=>{
  const a=Math.random()*Math.PI*2,s=(ok?220:115)+Math.random()*(ok?480:290)
  return {x:origin.x+origin.w/2,y:origin.y,vx:s*Math.cos(a),vy:s*Math.sin(a)-(ok?230:35),r:a,spin:Math.random()*18-9,m:.7+Math.random(),size:3+Math.random()*6,color:(ok?['#65ffc7','#ffc451','#fffbc4']:['#fc5530','#c32b1a','#ff9460'])[i%3],behind:i%5===0}
 })
 let start=performance.now(),last=start
 function draw(t){
  const age=(t-start)/1000,dt=Math.min(.035,(t-last)/1000);last=t
  if(!fx.isConnected||age>(ok?1.65:.84)){fx.remove();return}
  g.clearRect(0,0,w,h)
  for(const p of dots){
   const prev=p.y;p.vx*=Math.exp(-dt*1.3/p.m);p.vy+=dt*910*p.m;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.spin*dt
   let hide=false
   for(const b of tiles){
    if(p.x<b.x||p.x>b.x+b.w)continue
    const line=b.table?b.y+b.h-30:b.y+(p.x-b.x-b.w/2)*b.angle
    if(p.behind&&!b.table&&p.y>line&&p.y<b.y+b.h){hide=true;break}
    if(ok&&prev<line&&p.y>=line&&p.vy>40){p.y=line-1;p.vy*=-.39;p.vx=p.vx*.72+b.angle*190;p.spin*=-.75}
   }
   if(hide)continue
   g.save();g.globalAlpha=Math.min(1,Math.max(0,((ok?1.65:.84)-age)*2.7));g.translate(p.x,p.y);g.rotate(p.r);g.scale(Math.cos(p.r),1);g.fillStyle=p.color
   if(ok)g.fillRect(-p.size/2,-p.size,p.size,p.size*1.8)
   else{g.beginPath();g.moveTo(0,-p.size*1.6);g.lineTo(p.size,0);g.lineTo(-2,2);g.fill()}
   g.restore()
  }
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
async function smart6(){
 const pref=rule5()
 const p={...pref,mode:'fresh',order:'recent',counts:{},rounds:1,modes:presets5['专升本应试'],flow:'ordered',retest:true}
 const limit=Math.max(1,Math.min(40,pref.size))
 const data=await api('folio?mode=fresh&order=recent&size='+limit)
 if(page!==10||readRound())return
 const m=data.summary
 if(!m.total)return toast('请先添加单词')
 const remaining=Math.max(0,p.goal-today51)
 if(data.rows.length&&(remaining||m.total===m.fresh)){
  p.size=Math.min(limit,remaining||limit)
  data.rows=data.rows.slice(0,p.size)
  return start5(compile5(p,data))
 }
 const all=await pool5()
 const now=Date.now()/1000
 const score=w=>w.due<=now?0:Object.values(w.state).some(s=>s.weak)||w.errors&&!Object.keys(w.state).length?1:2
 const rows=all.filter(w=>w.seen).sort((a,b)=>score(a)-score(b)||a.due-b.due||b.errors-a.errors).slice(0,Math.min(limit,p.review))
 if(!rows.length)return toast('词库有更新，请刷新后再试')
 const r=compile5({...p,mode:'studied',size:rows.length,modes:['自适应']},{rows,pool:data.pool})
 if(page===10&&!readRound())start5(r)
}
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||document.querySelector('dialog[open]')||e.target.matches('input,textarea,select,[contenteditable=true]'))return
 if(page===8&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();document.querySelectorAll('.turn6 button')[e.key==='ArrowRight'?1:0]?.click()
 }
 if(page===10&&$('.dealHand')){
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   const hand=readRound().hand||0
   document.querySelector('[data-a="fxHand:'+(hand+(e.key==='ArrowRight'?1:-1))+'"]')?.click()
  }
 }
})
// Map the spoken string back to visible exam text, excluding buttons and math.
function examTrack53(root){
 const tokens=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
 let node,text=''
 while(node=walker.nextNode()){
  if(node.parentElement.closest('button,pre,.katex,script,[hidden],[aria-hidden=true]'))continue
  const clean=node.data.replace(/https?:\/\/\S+|`{3}[\s\S]*?`{3}|\$[^$]*\$|<[^>]*>/g,m=>' '.repeat(m.length))
  if(text)text+=' '
  let pos=0
  for(const m of clean.matchAll(/_{2,}|\[\s*\]|\{\{.*?\}\}|[（(]\s*[）)]|[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g)){
   text+=clean.slice(pos,m.index).replace(/[^.,?!:;\-]/g,' ').replace(/\s+/g,' ')
   const blank=!/^[a-z0-9]/i.test(m[0])
   if(blank)text+=', '
   text=text.trimStart()
   const word=blank?'blank':m[0]
   tokens.push({at:text.length,word,node,start:m.index,end:m.index+m[0].length})
   text+=word+(blank?', ':'')
   pos=m.index+m[0].length
  }
  text+=clean.slice(pos).replace(/[^.,?!:;\-]/g,' ').replace(/\s+/g,' ')
 }
 const chunks=[]
 for(let i=0;i<tokens.length;){
  const start=i?tokens[i].at:0
  let j=i+1
  while(j<tokens.length&&tokens[j].at+tokens[j].word.length-start<=190)j++
  chunks.push({text:text.slice(start,tokens[j]?.at??text.length).trimEnd(),words:tokens.slice(i,j).map(t=>({...t,at:t.at-start}))})
  i=j
 }
 return chunks
}
function follow53(words,rate,button){
 let timer,index=-1,native=false,marker
 function clear(){
  clearTimeout(timer);window.CSS?.highlights?.delete('reading53');marker?.remove()
  button.classList.remove('estimated53')
 }
 function paint(i){
  if(i===index||!words[i])return
  const {node,start,end}=words[i]
  if(!node.isConnected)return clear()
  index=i
  const range=document.createRange()
  range.setStart(node,start);range.setEnd(node,end)
  if(window.CSS?.highlights&&window.Highlight)CSS.highlights.set('reading53',new Highlight(range))
  else{
   const rect=range.getBoundingClientRect()
   if(!marker){marker=document.createElement('i');marker.className='marker53';document.body.append(marker)}
   Object.assign(marker.style,{top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px'})
  }
 }
 function tick(i){
  if(native||!words[i])return
  paint(i)
  if(i>0)button.classList.add('estimated53')
  timer=setTimeout(()=>tick(i+1),(225+words[i].word.length*34)/rate)
 }
 return {clear,start(){if(!native)tick(0)},boundary(e){
  if(e.name==='sentence'||!Number.isInteger(e.charIndex))return
  const i=words.findLastIndex(w=>w.at<=e.charIndex)
  if(i<0)return
  if(i===0){if(index<0)paint(0);return}
  native=true;clearTimeout(timer);button.classList.remove('estimated53');paint(i)
 }}
}
