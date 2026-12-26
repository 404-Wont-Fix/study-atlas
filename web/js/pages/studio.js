// Keep the calendar independent of the device's timezone and wall-clock idle time.
let tickAt=Date.now(),lastActive=tickAt,studySeconds=0,soundReady
function meter(reset=false){
 const end=Date.now(),start=tickAt
 tickAt=end
 if(!document.hidden&&end-start<=5000&&end>=start&&end-lastActive<60000){
  const ms=end-start
  if(page===8&&release&&D&&!D.pending){
   const day=studyDay(start);D.days??={}
   D.carry=(D.carry||0)+ms
   const n=Math.floor(D.carry/1000)
   D.days[day]=(D.days[day]||0)+n;elapsed+=n;D.carry-=n*1000
  }else if(page===10||page===11)studySeconds+=ms
 }
 const n=Math.min(600,Math.floor(studySeconds/1000))
 if(reset)studySeconds=studySeconds%1000
 return n
}
for(const ev of ['pointerdown','keydown','input','wheel','touchstart'])document.addEventListener(ev,()=>{meter();lastActive=Date.now()},{passive:true,capture:true})
document.addEventListener('visibilitychange',()=>{tickAt=Date.now();if(!document.hidden)lastActive=tickAt})
let civilToday=studyDay()
setInterval(()=>{
 if([8,10,11].includes(page))meter()
 if(H&&!document.hidden&&civilToday!==studyDay()&&!busy&&!$('dialog').open){
  civilToday=studyDay()
  if(page===12){datePick=civilToday;run(()=>go(12))}
  if(page===0)run(()=>home())
 }
},1000)
function loadSounds(){
 return soundReady??=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='/js/core/sounds.js?v=8202';s.onload=resolve;s.onerror=()=>{soundReady=null;reject(Error('教学资料加载失败，请刷新重试'))};document.head.append(s)
 })
}
let poolCache,studyTool,quiz,seqPlay=0,quickWord,toolToken=0,trainingSync
const toolIndex=[
 ['字母活字盘','26','大小写 · 名称音','Aa'],['音标分区图','44','口型与辨音','/æ/'],['自然拼读','音节','从字母组合到整词','sh·ip'],
 ['英文朗读','语速','慢速 · 循环 · 选音色','❙❚❙▌❙'],['听力与听写','个人词库','选词 · 选义 · 默写 · 对比','耳'],['录音跟读','临时','听原声，再听自己','◎'],
 ['遮挡背诵','通用','打乱顺序，逐个揭晓','▰'],['一分钟白纸','通用','合上资料，写下要点','60′']]
function studyTools(){
 return '<div class=toolShelf>'+split(stampLabel('TOOL LIBRARY / 取一件，练一会儿')+btn('训练记录','kit:8','link'))+
 [[0,1,2],[3,4,5],[6,7]].map((group,j)=>'<section class=bin><h3>'+['发音基础','听 · 说 · 写','全学科'][j]+'</h3>'+group.map(i=>{
 const [name,num,desc,art]=toolIndex[i]
 return btn('<i>'+art+'</i><small>'+serial(i)+'　/　'+num+'</small><b>'+name+'</b><span>'+desc+'</span>','kit:'+i,'toolCard kit'+i)
 }).join('')+'</section>').join('')+'<small>教学采用传统英式 44 音体系 · <a href="/audio/credits.txt" target="_blank">录音来源与许可</a></small></div>'
}
const queueKey=()=>prefix+'pendingPractice'
function keepResult(kind,events){
 if(!events.length)return
 const key=queueKey(),list=JSON.parse(ls.getItem(key)||'[]')
 list.push({kind,batch:crypto.randomUUID(),events})
 ls.setItem(key,JSON.stringify(list))
 flushStudy()
}
async function flushStudy(){
 if(trainingSync||!H||!navigator.onLine)return
 const key=queueKey()
 trainingSync=true
 try{
  while(H&&key===queueKey()){
   const entry=JSON.parse(ls.getItem(key)||'[]')[0]
   if(!entry)break
   await api('training',entry)
   ls.setItem(key,JSON.stringify(JSON.parse(ls.getItem(key)||'[]').filter(x=>x.batch!==entry.batch)))
   if(entry.events.some(e=>e.day===studyDay())&&H.today?.[0]&&!H.today[0].mark&&!H.today[0].off)H.today[0].mark='auto'
  }
 }catch{toast('训练结果暂存本机，联网或重新打开后重试')}finally{trainingSync=false}
}
addEventListener('online',flushStudy)
function releaseTool(){saveViews();
 stopSound();disposeRecording();seqPlay++;toolToken++;clearInterval(labTimer)
 if(quiz?.events?.length)finishQuiz()
 quiz=null;studyTool=null;quickWord=null;meter(true)
}
function markHint(){
 const r=readRound()
 if(!r||r.phase!=='test'||!r.queue.length)return
 const item=r.queue[0];item.help=true;item.blind=false
 saveRound(r)
 const note=$('.recall .edition')
 if(note)note.textContent='已使用提示 · 本次不计独立正确'
}
async function toolkit(i,w){
 const dialog=$('dialog')
 await loadSounds()
 if(![10,11].includes(page))return
 if(page===10&&readRound()?.phase==='test')markHint()
 if(studyTool!=null){const old=quickWord;releaseTool();quickWord=old}
 if(w)quickWord=w
 studyTool=i
 const header=split('<b>'+E(toolIndex[i]?.[0]||'训练记录')+'</b>'+btn('关闭 ×','close','link'))
 const links=page===10?row([0,1,2,3,5].map(k=>btn(toolIndex[k][0],'kit:'+k,i===k?'active':'')).join('')):''
 const html='<section class=toolRoom>'+header+links+'<div id=bench></div><div id=soundStatus role=status></div></section>'
 if(dialog.open)dialog.innerHTML=html
 else{
  modal(html)
 }
 if(!dialog.dataset.toolOwned){dialog.dataset.toolOwned="1";dialog.addEventListener('close',()=>{delete dialog.dataset.toolOwned;releaseTool();if(page===10){focusGap();$('#transcript')?.focus()}},{once:true})
 }
 meter(true)
 const box=$('#bench')
 if(i<=1)return board(i)
 if(i===2){
  box.innerHTML=row('<input id=pronWord maxlength=48 placeholder="输入英文单词" value="'+E(quickWord?.word||'teacher')+'">'+btn('查看拆音','sxFind','primary'))+'<div id=lesson></div>'
  showLesson(quickWord||{word:'teacher'});return
 }
 if(i===3||i===5){
  box.innerHTML='<textarea rows=3 maxlength=500 id=spoken placeholder="输入英文单词、短语或例句">'+E(quickWord?.word||'I am a student.')+'</textarea><label>英语音色 <select id=voices></select></label><div class=voiceLine>语速 <input type=range min=0.5 max=1.5 step=0.05 value="'+voiceRate+'" id=speed><output id=speedVal>'+voiceRate+'×</output></div>'+
  row(btn(i===5?'参考发音':'播放 / 重播','sxSay','primary')+btn('慢速','sxSlow')+btn('停止','sxStop')+(i===3?'<label><input type=checkbox id=repeatVoice> 循环</label>':''))+
  (i===5?'<hr><p>录音仅供自己对照，关闭即清除。请用耳机避免串音。</p>'+row(btn('开始录音','sxRecord','primary','id=micStart')+btn('回放我的录音','sxMine')+btn('清除录音','sxClear')):'<p>实际音色取决于系统。部分浏览器语音需要联网。</p>')
  refreshVoices()
  $('#speed').oninput=e=>{$('#speedVal').textContent=e.target.value+'×'}
  return
 }
 if(i===4){
  box.innerHTML=tuner5();return
 }
 if(i===8){
  box.innerHTML='<div id=historySkills></div>'
  return skillPage(0)
 }
 const tmp=document.createElement('div');tmp.innerHTML=oldTools()
 box.append(tmp.querySelectorAll('.labNote')[i-6])
}
async function skillPage(offset){
 const el=$('#historySkills')
 el.textContent='正在读取训练记录…'
 const {rows,next}=await api('skills?offset='+offset)
 const by={}
 for(const r of rows){const a=by[r.kind]??={n:0,good:0,solo:0};a.n+=r.n;a.good+=r.good;a.solo+=r.independent}
 el.innerHTML='<p>本页汇总 · 浏览只记录接触次数，独立答对与复测分开统计。</p>'+Object.entries(by).map(([k,x])=>split(E(k)+'<b>'+x.n+' 次'+(k.endsWith('浏览')?'':' · 正确 '+x.good+' · 独立 '+x.solo)+'</b>')).join('')+(rows.length?'':'暂无已同步训练')+row((offset?btn('上一页','sxSkills:'+(offset-100)):'')+(next?btn('下一页','sxSkills:'+next):''))
}
let seenSounds=new Set()
function board(index){
 const letters=index===0,items=letters?alphabet:phonemes
 const groups=letters?['字母名称']:['单元音','双元音','清辅音','浊辅音']
 $('#bench').innerHTML='<div class=board><div>'+groups.map(g=>'<small>'+g+'</small><div class=typeGrid>'+items.map((x,i)=>!letters&&g!==x.group?'':btn('<b>'+(letters?x.letter+' '+x.letter.toLowerCase():x.symbol)+'</b><small>'+(letters?'/'+x.symbol+'/':x.word)+'</small>','sxSound:'+i,'typeTile')).join('')+'</div>').join('')+'</div><div id=soundDetail></div></div>'+row((letters?['字母配对','字母听辨','字母音标']:['音标认读','音素听辨','相近音素']).map(t=>btn(t,'sxTrain:'+t)).join(''))
 seenSounds.clear();describeSound(0)
}
function describeSound(i){
 const letter=studyTool===0,x=(letter?alphabet:phonemes)[i]
 document.querySelectorAll('.typeTile').forEach(el=>{const on=el.dataset.a==='sxSound:'+i;el.classList.toggle('picked',on);el.setAttribute('aria-pressed',String(on))})
 $('#soundDetail').innerHTML=stampLabel(letter?'LETTER NAME / 名称':'SOUND / 发音')+'<h2>'+(x.letter||'')+' /'+x.symbol+'/</h2><p>'+x.tip+'</p>'+btn('再听一次','sxSound:'+i)+(x.symbol==='ð'?'<p>独立音素 · 舌尖轻触上齿，保持气流并让喉部振动。</p>'+btn('真人例词 · this','sxThis')+btn('对比清音 /θ/','sxTheta'):'')+'<hr><p>合成例词 '+btn(x.word,'sxWord:'+x.word,'link')+(letter?' · 常见读音 /'+x.sound+'/':'')+'</p><small>'+(letter?'先听名称，再听例词。字母可以有多种读音。':x.group+' · '+(x.group==='清辅音'?'喉部不主动振动。':'轻触喉部，感受振动。')+'部分辅音录音带示范元音，拼读时不另加音节。')+'</small>'
}
let currentLesson
function showLesson(w){
 const info=lesson(w)
 currentLesson={w,info}
 const box=$('#lesson')
 box.innerHTML='<h2>'+E(w.word)+' '+btn('整词朗读','sxFull')+'</h2><p>'+E([info.ipa,info.pos,w.meaning,info.variants].filter(Boolean).join(' · '))+'</p>'+
 (info.parts?'<p>音节 '+E(info.syllables||'未标注')+' · '+(info.ipa.includes('ˈ')?'ˈ 后的音节重读':'单音节或未标重音')+'</p><div class=segments>'+info.parts.map(([letters,sounds],i)=>btn('<b>'+E(letters)+'</b><small>'+(sounds==='-'?'静音':E(sounds.replaceAll('+',' → ')))+'</small>','sxPart:'+i,'segment')).join('')+'</div><p>'+E(info.guide)+'</p>'+row(btn('逐音示范','sxLine','primary')+btn('慢速示范','sxSlowLine')+btn('停止','sxStop')+btn('测一测','sxTrain:自然拼读'))+'<small>逐音录音用于辨认发音位置，部分辅音附带示范元音。连读请听整词。</small>':'<p>暂缺可靠的拼读资料，可先听整词，或在词条中补充拆音。</p>')+
 '<hr>'+row(['student','name','school','friend','box','teacher','know'].map(k=>btn(k,'sxDemo:'+k,'link')).join(''))
}
async function playParts(one,rate){
 stopSound()
 const key=++seqPlay,{info}=currentLesson
 for(let i=0;i<info.parts.length;i++){
  if(one!=null&&one!==i)continue
  const el=document.querySelectorAll('.segment')[i]
  if(!el||seqPlay!==key)return
  const sounds=info.parts[i][1]
  if(sounds==='-'){el.classList.add('playing');feedbackAudio('这个字母不发音');await new Promise(r=>setTimeout(r,480));el.classList.remove('playing');continue}
  for(const symbol of sounds.split('+')){
   if(seqPlay!==key||!await hear(phonemes.find(x=>x.symbol===symbol).file,el,rate))return
  }
 }
}
async function studioAction(a,v,b){
 const i=Number(v)
 if(a==='kit')return toolkit(i)
 if(a==='sxSkills')return skillPage(i)
 if(a==='sxTrain'){seqPlay++;return startQuiz(v,b)}
 if(a==='sxAnswer')return answerQuiz(i)
 if(a==='sxQuizNext')return nextQuiz()
 if(a==='sxRetry')return retryQuiz()
 if(a==='sxListen')return playQuiz()
 if(a==='sxBack')return toolkit(studyTool)
 if(a==='sxSound'){
  const x=(studyTool===0?alphabet:phonemes)[i]
  describeSound(i)
  const key=x.letter||x.symbol,kind=x.letter?'字母浏览':'音标浏览'
  if(!seenSounds.has(key)){seenSounds.add(key);views.push({key,day:studyDay(),ok:0,seconds:0,kind})}
  return hear(x.file,$('.typeTile.picked'))
 }
 if(a==='sxThis'||a==='sxTheta')return hear(a==='sxThis'?'this6':'th',b)
 if(a==='sxWord')return pronounce(v)
 if(a==='sxFind'){
  const word=$('#pronWord').value.trim(),box=$('#lesson')
  if(!/^[a-z]+$/i.test(word))return feedbackAudio('请输入单个英文单词')
  stopSound();const search=++seqPlay
  const found=english()?(await api('words?exact=1&q='+encodeURIComponent(word))).rows.find(x=>x.word.toLowerCase()===word.toLowerCase()):null
  if(box.isConnected&&seqPlay===search)showLesson(found||{word})
 }
 if(a==='sxDemo'){seqPlay++;stopSound();$('#pronWord').value=v;showLesson({word:v})}
 if(a==='sxPart')return playParts(i,1)
 if(a==='sxLine'||a==='sxSlowLine')return playParts(null,a==='sxLine'?1:.72)
 if(a==='sxFull'){seqPlay++;return pronounce(currentLesson.w.word)}
 if(a==='sxSay'||a==='sxSlow')return pronounce($('#spoken').value,{rate:a==='sxSlow'?voice6.slow:+$('#speed').value,loop:$('#repeatVoice')?.checked,el:b})
 if(a==='sxStop'){seqPlay++;stopSound()}
 if(a==='sxRecord')return recordVoice()
 if(a==='sxMine')return clipURL?sound(clipURL):feedbackAudio('请先完成一次录音')
 if(a==='sxClear'){stopSound();disposeRecording();$('#micStart').textContent='开始录音';$('#micStart').classList.remove('tracking');feedbackAudio('录音已清除')}
}
let views=[]
function saveViews(){
 if(views.length){const kind=views[0].kind;keepResult(kind,views.splice(0))}
}
