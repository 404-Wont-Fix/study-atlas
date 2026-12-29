const mix=rows=>{
 const a=[...rows]
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
const pairs=['iː ɪ','e æ','ɑː ʌ','ʊ uː','ɒ ɔː','θ s','ð z','f v','p b','t d','k ɡ','s z','ʃ ʒ','tʃ dʒ','m n','n ŋ','l r','w v','eɪ aɪ','ɪə eə']
function choices(x,all){
 return mix([x,...mix([...new Set(all)].filter(t=>t&&t!==x)).slice(0,3)])
}
function quizItems(kind,pool){
 if(kind.startsWith('字母'))return alphabet.map(x=>{
  const upper=kind==='字母配对',match=kind==='字母音标',field=y=>upper?y.letter.toLowerCase():match?y.symbol:y.letter
  return {key:x.letter,prompt:upper?x.letter+' 的小写是？':match?x.letter+' 的名称音是？':'听音选择字母',file:upper||match?null:x.file,answer:field(x),opts:choices(field(x),alphabet.map(field)),note:x.letter+' /'+x.symbol+'/ · '+x.tip}
 })
 if(['音标认读','音素听辨','相近音素'].includes(kind))return phonemes.flatMap(x=>{
  const group=kind==='相近音素'?pairs.find(p=>p.split(' ').includes(x.symbol))?.split(' '):phonemes.filter(t=>t.group===x.group).map(t=>t.symbol)
  if(!group)return []
  if(kind==='音标认读')return [{key:x.symbol,prompt:'哪一个音素符合这个发音提示？ '+x.tip,answer:x.symbol,opts:choices(x.symbol,group.filter(k=>phonemes.find(t=>t.symbol===k)?.tip!==x.tip)),note:x.word+' · '+x.tip}]
  return [{key:x.symbol,prompt:kind==='音标认读'?x.word+' 中对应哪一个'+x.group+'？':'听录音选择音素',file:kind==='音标认读'?null:x.file,answer:x.symbol,opts:choices(x.symbol,group.filter(k=>k===x.symbol||kind!=='音标认读'||!lesson({word:x.word}).ipa?.includes(k))),note:x.word+' · '+x.tip}]
 })
 if(kind==='自然拼读'){
  const {w,info}=currentLesson
  return info.parts.map(([chunk,symbol],i)=>({key:w.id||w.word,prompt:w.word+' · 第 '+(i+1)+' 组「'+chunk+'」如何发音？',answer:symbol==='-'?'静音':symbol,opts:choices(symbol==='-'?'静音':symbol,['静音',...info.parts.map(x=>x[1]).filter(x=>x!=='-'),...phonemes.map(p=>p.symbol)]),note:info.guide||info.ipa}))
 }
 const isNear=kind==='近音词',dictate=kind==='听写',meaning=['听音选义','词义认读'].includes(kind)
 const parts=w=>lesson(w).parts?.flatMap(x=>x[1].split('+')).filter(x=>x!=='-')
 const source=pool.map(w=>({...w,sounds:parts(w)}))
 return mix(source).slice(0,isNear?500:80).flatMap(w=>{
  const key=meaning?'meaning':'word'
  const other=(dictate?[]:source).filter(t=>{
   if(t.id===w.id)return false
   if(t.sounds&&w.sounds&&t.sounds.join('')===w.sounds.join(''))return false
   if(isNear)return w.sounds&&w.sounds.length===t.sounds?.length&&w.sounds.filter((s,j)=>s!==t.sounds[j]).length===1
   return !meaning||!t.meaning.split(/[，、；;,]/).some(x=>w.meaning.includes(x.trim()))
  })
  const opts=dictate?[]:choices(w[key],other.map(t=>t[key]))
  if(!dictate&&opts.length<2)return []
  return [{key:w.id,prompt:kind==='词义认读'?w.word:dictate?'听写这个单词':meaning?'听音选择中文释义':'听音选择英文单词',speak:kind==='词义认读'?null:w.word,answer:w[key],opts,note:w.word+' · '+w.meaning}]
 })
}
async function startQuiz(kind,b){
 const seq=++toolToken,scope=$('#range')?.value
 let rows=[]
 stopSound();saveViews()
 b.disabled=true
 try{
  if(scope&&kind!=='相近音素'){
   if(!english())throw Error('请先创建英语学科')
   let off=0
   do{
    const part=await api('words?bulk=1&mode='+scope+'&offset='+off)
    rows.push(...part.rows);off=part.next
   }while(off!==null&&seq===toolToken)
  }
  if(seq!==toolToken)return
  const questions=mix(quizItems(kind,rows)).slice(0,Math.min(40,Math.max(1,+$('#ears5')?.value||8)))
  if(!questions.length)throw Error(kind==='近音词'?'暂无只差一个音素的可靠词对，请换范围或补充资料。':'可用词条不足，请换范围、添加词条或改用听写。')
  quiz={kind,questions,events:[],wrong:[],index:0}
  nextQuiz()
 }catch(e){feedbackAudio(e.message)}finally{b.disabled=false}
}
function playQuiz(){
 const round=quiz,x=quiz.questions[quiz.index]
 if(!x||round.solved)return
 const btn=$('[data-a=sxListen]')
 return (x.file?hear(x.file,btn):pronounce(x.speak,{el:btn})).then(ok=>{
  if(!ok||round!==quiz||x!==round.questions[round.index])return
  round.heard=true
  document.querySelectorAll('.testRoom [disabled]').forEach(el=>el.disabled=false)
  $('#dictate')?.focus()
 })
}
function finishQuiz(){
 const q=quiz
 if(q.events.length)keepResult(q.kind,q.events.splice(0))
}
function nextQuiz(){
 const q=quiz
 if(q.solved)q.index++
 stopSound();meter(true)
 const x=q.questions[q.index],n=q.questions.length
 if(!x){
  finishQuiz()
  Atlas.markup($('#bench'),'<section class="testRoom '+(studyTool===4?'air5':'')+'">'+stampLabel('ROUND / '+q.kind)+'<h2>答对 '+(n-q.wrong.length)+' / '+n+'</h2><p>'+(q.wrong.length?'复测会重新排列选项，不增加独立正确次数。':'本轮全部答对。')+'</p>'+row((q.wrong.length?btn('只练错题','sxRetry','primary'):'')+btn('回到工具','sxBack'))+'</section>')
  return
 }
 q.solved=false;q.heard=!(x.file||x.speak)
 const dis=q.heard?'':'disabled'
 Atlas.markup($('#bench'),'<section class="testRoom '+(studyTool===4?'air5':'')+'">'+split(stampLabel(q.kind+'   '+(q.index+1)+' / '+n)+btn('结束练习','sxBack','link'))+bar(100*q.index/n)+'<h2>'+E(x.prompt)+'</h2>'+
 (q.heard?'':btn('▶ 再听一次','sxListen','primary'))+'<div class=quizOptions>'+
 (x.opts.length?x.opts.map((o,i)=>btn(E(o),'sxAnswer:'+i,'',dis)).join(''):'<input id=dictate autocomplete=off autocorrect=off spellcheck=false aria-label="听写答案" '+dis+'>'+btn('核对','sxAnswer:0','',dis))+'</div><div id=answerNote aria-live=polite></div></section>')
 if(!q.heard)playQuiz()
}
function answerQuiz(i){
 const q=quiz
 if(q.solved||!q.heard)return
 const x=q.questions[q.index],answer=x.opts.length?x.opts[i]:$('#dictate').value.trim()
 if(!answer)return feedbackAudio('请先填写单词')
 q.solved=true;stopSound()
 const ok=answer.toLowerCase()===x.answer.toLowerCase()
 if(!ok)q.wrong.push(x)
 q.events.push({key:x.key,day:studyDay(),ok:+ok,seconds:meter(true),help:!!q.retry||q.kind==='自然拼读'})
 document.querySelectorAll('.quizOptions > *').forEach((el,j)=>{el.disabled=true;if(x.opts[j]===x.answer)el.classList.add('active')})
 Atlas.markup($('#answerNote'),'<h3>'+E(ok?'✓ 正确':'答案 · '+x.answer)+'</h3><p>'+E(x.note)+'</p>'+btn(q.index===q.questions.length-1?'查看小结':'下一题 →','sxQuizNext','primary'))
 $('[data-a=sxQuizNext]').focus()
}
function retryQuiz(){
 quiz={kind:quiz.kind,questions:mix(quiz.wrong).map(x=>({...x,opts:mix(x.opts)})),index:0,wrong:[],events:[],retry:true}
 nextQuiz()
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing)return
 if(e.target.id==='dictate')answerQuiz(0)
 if(e.target.id==='pronWord')$('[data-a=sxFind]')?.click()
})
