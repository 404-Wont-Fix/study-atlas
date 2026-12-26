// A round owns its prompts, inputs and events. Animation never awards credit.
const skills4=['词义认读','拼写','独立回忆','听音选词','听音选义','听写','自然拼读']
const folioKey=()=>prefix+'plan4'
const plan4=()=>({size:10,goal:10,dailyMinutes:25,mode:'fresh',order:'recent',kind:'自适应',...JSON.parse(ls.getItem(folioKey())||'{}')})
const scope4=[['mix','新词 + 到期'],['fresh','新词初识'],['due','到期复习'],['weak','薄弱强化'],['all','自由练习'],['studied','已学词']]
const rank4=[['recent','最近录入优先'],['old','最早录入优先'],['az','字母顺序']]
const date4=x=>x?new Date(x*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'无记录'
const stamps=['♠','♥','♣','♦']
let browsing=false,storyBusy=false
async function folioHome(data,r,html){
 if(browsing)return library5(data,r,html)
 const summary=await api('folio');let plan=null;try{plan=await api('study/plan')}catch{}return home5({...summary,plan},r)
}
function candidates(w,pool){
 const used=new Set(),list=[]
 const pos=t=>lesson(t).pos||(/^(i|you|we|he|she|they|it)$/i.test(t.word)?'代词':'')
 const rank=t=>Number(!!pos(w)&&pos(w)===pos(t))*5-Math.abs(w.word.length-t.word.length)*.1
 for(const t of [w,...mix(pool).sort((a,b)=>rank(b)-rank(a))]){
  const defs=t.meaning.replace(/[（(].*?[)）]/g,'').split(/[;；,，、/]/).map(x=>x.trim()).filter(Boolean)
  if(list.length&&(!defs.length||list.some(a=>a.word.toLowerCase()===t.word.toLowerCase())||defs.some(x=>[...used].some(y=>y.includes(x)||x.includes(y)))))continue
  list.push(t);defs.forEach(x=>used.add(x));if(list.length===4)break
 }
 return mix(list)
}
function nextSkill(w){
 const s=w.state
 if(w.errors&&!Object.keys(s).length)return '拼写'
 const weak=skills4.filter(k=>s[k]?.weak).sort((a,b)=>s[a].due-s[b].due)
 if(weak.length)return weak[0]
 if(!w.seen)return '拼写'
 const meaning=s['词义认读']
 if(!meaning||Number(meaning.solo||0)<1)return '词义认读'
 const names=['词义认读','拼写','独立回忆','听音选词','听音选义','听写']
 if(w.example&&Number(w.mastery)>=3)names.push('句中词义')
 if(w.info?.parts&&lesson(w).parts)names.push('自然拼读')
 return names.sort((a,b)=>(s[a]?.due||0)-(s[b]?.due||0))[0]
}
function prompt4(r,i,kind,retry=false){
 const w=r.words[i],prior=w.state[kind],q={i,kind,retry,help:false,guess:false}
 if(kind==='词义认读'||kind.startsWith('听音选')){
  q.opts=candidates(w,kind.startsWith('听音选')?r.pool.filter(t=>!soundTwin(w,t)):r.pool)
  q.opts=q.opts.map(({id,meaning,word})=>({id,meaning,word}))
  q.reverse=kind==='词义认读'&&((prior?.n||i)+Number(retry))%2===1
  if(q.opts.length<2){delete q.opts;q.kind=kind==='词义认读'?'独立回忆':'听写';q.simple=true}
 }
 if(kind==='自然拼读'){
  const parts=lesson(w).parts
  if(!w.info?.parts||!parts)return null
  q.part=((prior?.n||0)+Number(retry))%parts.length
  q.labels=choices(parts[q.part][1],['-',...phonemes.map(x=>x.symbol)])
 }
 if(kind==='句中词义'){
  const sentence=String(w.verifiedContext?.sentence||w.example||'').trim()
  if(!sentence||!sentence.toLowerCase().includes(w.word.toLowerCase()))return null
  q.context=true;q.sentence=sentence;q.contextId=w.verifiedContext?.id||'ex:'+w.id+':'+sentence.length
  q.opts=candidates(w,r.pool).map(({id,meaning,word})=>({id,meaning,word}))
  q.reverse=false
  if(q.opts.length<2)return null
 }
 if(q.kind==='拼写'){
  // 挖空比例分档：薄弱词 30% 起步 → 连对一次 50% → 阶段达标（连对两次）68%；
  // 无该题型记录时按拼写等级取 56%/36%，避免从 30% 直接跳到 68% 跨度过陡
  const ratio=prior&&prior.weak?0.3:prior&&prior.streak>=2?0.68:prior&&prior.streak?0.5:w.level>=2?0.56:0.36
  const n=w.word.length,count=Math.max(1,Math.ceil(n*ratio))
  q.mask=mix([...Array(n).keys()]).slice(0,count)
  if(retry&&r.lock?.bad?.length)q.mask=[...new Set([...r.lock.bad,...q.mask])].filter(j=>j<n).slice(0,count)
 }
 return q
}
function resumeFocus(){
 $('#transcript:not([disabled])')?.focus({preventScroll:true})
 $('[data-a=fxNext]')?.focus({preventScroll:true})
}
function paint4(r){
 saveRound(r)
 if(page!==10)return
 $('#view').innerHTML=scene(r);$('#view').scrollTop=0;focusGap();resumeFocus()
 const listen=document.querySelector('#view [data-a="fxListen"]')
 if(listen&&!r.lock&&JSON.parse(localStorage.getItem(prefix+'journey7')||'{}').autoAudio!==false)
  setTimeout(()=>{if(listen.isConnected&&!document.hidden&&!document.querySelector('dialog[open]'))listen.click()},180)
}
function radio4(){
 return '<div class=radio4><div class=radioBrand>ATLAS　<span>SHORTWAVE</span>　● 07</div><div class=dial4><i></i>88　 92　 96　 100　 104　 108</div><div class=receiver><div class=grille></div><div>'+btn('▶','fxListen','knob','aria-label="正常播放"')+btn('慢放','fxSlow','knob')+'</div></div><small id=soundStatus role=status>转动旋钮，接收单词</small></div>'
}
function table4(q,w,lock){
 const audio=q.kind.startsWith('听音选'),parts=q.labels&&lesson(w).parts
 const message=audio?btn('▶ 收听','fxListen','listen4')+btn('慢放','fxSlow','listen4')+'<small id=soundStatus></small>':q.context?'<strong class=contextSentence>'+E(q.sentence)+'</strong>':'<strong>'+E(parts?w.word+' · '+parts[q.part][0]:q.reverse?clean5(w.meaning):w.word)+'</strong>'
 const options=q.labels||q.opts.map(t=>q.reverse||q.kind==='听音选词'?t.word:clean5(t.meaning))
 return '<div class=felt><div class=rim><div class=cloth><div class=plate>'+message+'</div><div class=fan>'+options.map((x,j)=>{
  const d=j-(options.length-1)/2,yes=q.labels?x===parts[q.part][1]:q.opts[j].id===w.id
  return btn('<em>'+stamps[j]+'</em><b>'+E(x==='-'?'静音':x)+'</b><i>'+(j+1)+'</i>','fxPick:'+j,'handCard '+(lock?(yes?'win4':lock.pick===j?'lose4':''):'') ,'style="--arc:'+d*9+'deg;--lift:'+Math.round(d*d*14)+'px;--wait:'+j*45+'ms" '+(lock||audio&&!q.heard?'disabled':''))
 }).join('')+'</div></div></div></div>'
}
function paper4(r,q,w){return TypeDesk.formal(r,q,w)}
function scene(r){
 if(r.phase==='receipt')return receipt4(r)
 if(r.phase==='deal')return '<div class=work4 data-round='+r.round+' data-step='+r.index+'>'+scenesTop(r,'认识新词')+deal4(r)+'</div>'
 const q=r.queue[0],w=r.words[q.i],lock=r.lock
 const tools=[0,1,2,3,5].map((v,i)=>btn(['字母','音标','拼读','朗读','跟读'][i],'fxTool:'+v,'link')).join('')
 const actions=lock?split('<div role=status><b>'+E(lock.ok?'✓ '+(lock.reason||'正确'):'重新核对 · '+lock.error)+'</b>　'+E(w.word+'　'+w.meaning)+' '+(lock.diff||'')+'</div>'+row(!lock.ok&&!q.retry&&r.history.length+r.queue.length<240?btn('订正','fxFix'):'',)+btn(r.queue.length===1?'查看结算 →':r.queue[1].stage!==q.stage?'下一阶段 →':'下一题 →','fxNext','primary')):
 split('<div class=toolSet><small>这次作答</small>'+row(btn(q.guess?'✓ 猜的':'猜的','fxGuess',q.guess?'active':'')+btn('想不起来','nxUnknown')+btn('暂时搁置','fxSkip','link'))+'</div><div class=toolSet><small>需要提示</small>'+row(tools)+'</div>')
 return '<div class="work4 '+(lock?(lock.ok?'success4':'wrong4'):'')+'" data-round='+r.round+' data-step='+r.index+'>'+scenesTop(r,q.kind+(q.retry?' · 强化':q.help?' · 已提示':q.study?' · 初识练习':q.simple?' · 选项不足，改为输入':''))+(q.opts||q.labels?table4(q,w,lock):paper4(r,q,w))+'<div class=actions4>'+actions+'</div></div>'
}
function diff4(a,b){
 a=a.toLowerCase();b=b.toLowerCase()
 const m=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j))
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+Number(a[i-1]!==b[j-1]))
 let i=a.length,j=b.length,out='',bad=[],types=new Set()
 while(i||j){
  if(i&&j&&a[i-1]===b[j-1]){out=E(b[--j])+out;i--;continue}
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]){types.add('顺序');bad.push(j-1,j-2);i-=2;j-=2;out='<del>'+E(a.slice(i,i+2))+'</del><ins>'+E(b.slice(j,j+2))+'</ins>'+out}
  else if(i&&j&&m[i][j]===m[i-1][j-1]+1){types.add('错写');bad.push(j-1);out='<del>'+E(a[--i])+'</del><ins>'+E(b[--j])+'</ins>'+out}
  else if(j&&m[i][j]===m[i][j-1]+1){types.add('漏写');bad.push(j-1);out='<ins>'+E(b[--j])+'</ins>'+out}
  else{types.add('多写');out='<del>'+E(a[--i])+'</del>'+out}
 }
 return {error:[...types].join('、'),bad,diff:out}
}
const sameSound=[['to','two','too'],['there','their',"they're"],['see','sea'],['hear','here'],['no','know'],['one','won'],['right','write'],['son','sun'],['by','buy','bye'],['for','four'],['new','knew'],['meat','meet'],['blue','blew'],['our','hour'],['eye','i'],['your','youre'],['pair','pear'],['be','bee']]
function soundTwin(w,t){
 const a=lesson(w).ipa,b=lesson(t).ipa
 return (a&&b&&a.replace(/[.ˈˌ]/g,'')===b.replace(/[.ˈˌ]/g,''))||sameSound.some(g=>[w,t].every(x=>g.includes(x.word.toLowerCase())))
}
function ability4(q){
 if(q.context||q.kind==='句中词义')return 'context'
 if(q.kind==='词义认读')return q.reverse?'meaning_zh_en':'meaning_en_zh'
 return {拼写:'spelling',独立回忆:'recall',听音选词:'audio_word',听音选义:'audio_meaning',听写:'dictation',自然拼读:'phonics',英选中:'meaning_en_zh',中选英:'meaning_zh_en'}[q.kind]||'meaning_en_zh'
}
function qId4(r){return r.round+':'+r.history.length}
function log4(r,i,kind,input,extra={}){
 const w=r.words[i],seconds=meter(true)
 const e={actionId:crypto.randomUUID(),questionId:qId4(r),fresh:!w.seen,id:w.id,rev:w.rev,base:w.tries,session:r.session,entryType:r.entryType||'word',day:studyDay(),hour:new Date(Date.now()+28800000).getUTCHours(),at:Math.floor(Date.now()/1000),seconds,kind,input,...extra}
 r.events.push(e);r.history.push(e)
}
function grade4(r,q,w,a,j){
 if(r.lock||!q)return
 const unknown=a==='fxUnknown',skip=a==='fxSkip',audio=['听写','听音选词','听音选义'].includes(q.kind)
 if(audio&&!q.heard&&!skip&&!unknown)return
 let input='',answer=w.word
 if(!skip&&!unknown){
  if(q.opts)input=q.opts[j].word
  else if(q.labels){input=q.labels[j];answer=w.info.parts[q.part][1]}
  else if(q.mask){
   if(gaps().some(g=>!g.value))return toast('还有字模没有补齐')
   input=[...w.word].map((c,i)=>r.typed[i]||c).join('')
  }else input=r.text?.trim()||''
  if(!input)return toast('先写下答案，或暂时搁置')
 }
 const twin=audio&&input.toLowerCase()!==answer.toLowerCase()&&soundTwin(w,r.words.concat(r.pool).find(t=>t.word.toLowerCase()===input.toLowerCase())||{word:input})
 if(twin){q.help=true;input=answer}
 const ok=!skip&&input.toLowerCase()===answer.toLowerCase()
 const info=ok||skip||unknown||q.opts||q.labels?{bad:[],error:unknown?'未想起':skip?'已搁置':q.labels?'音素 '+answer:'选项不符',diff:''}:diff4(input,answer)
  const prior=w.state[q.kind]
  const sameRound=r.history.some(e=>e.id===w.id&&e.kind===q.kind)
  const tooSoon=Math.max(prior?.at||0,w.met||0)>Date.now()/1000-90
  const reason=skip?'已搁置':unknown?'未想起':sameRound&&!q.retry&&!q.help&&!q.guess?'同轮练习':twin?'同音异拼 · 不计独立':q.guess?(ok?'猜对 · 继续练':'猜错 · 继续练'):q.help?(ok?'提示后完成':'提示后仍未答对'):q.retry?(ok?'已订正':'订正未通过'):q.study?'初识练习':tooSoon?'短间隔练习':!ok?'答错':'独立正确'
  const reasonCode=skip?'skipped':unknown?'incorrect':q.retry?(ok?'corrected':'retry'):q.guess?'guessed':(q.help||twin)?'hinted':!ok?'incorrect':sameRound?'same_round':q.study?'first_exposure':tooSoon?'too_soon':'independent_correct'
  r.lock={ok,pick:j,reason,...info}
  log4(r,q.i,q.kind,input,{ok,questionId:q.originalQuestion||qId4(r),stage:q.stage,part:q.part,study:q.study,guess:q.guess,help:q.help,retry:q.retry,skip,errorType:ok?null:info.error,error:ok?'':info.error,solo:ok&&reasonCode==='independent_correct',reason:reasonCode,clientReason:reasonCode,ability:ability4(q),form:q.form||'',contextId:q.contextId||''})
 if(r.plan?.retest!==false&&(!ok||q.guess||q.help)&&!q.retry&&r.history.length+r.queue.length<(r.total||200)+40){
  const j=r.queue.findIndex((t,i)=>i>=2&&i<6&&t.i!==q.i&&r.queue[i-1].i!==q.i)
  // prompt4 在自然拼读缺拆音时返回 null（练习中途资料被改），此时跳过本次复测，避免插入空题目
  const back=j>=0&&prompt4(r,q.i,q.kind,true)
  if(back)r.queue.splice(j+1,0,{...back,originalQuestion:r.history.at(-1).questionId,stage:q.stage,reverse:q.reverse})
 }
 stopSound();paint4(r);if(!skip){burst5(ok);if(ok?voice6.right:voice6.wrong)pronounce(w.word)}
}
function weak4(r){
 const list=new Map()
 for(const e of r.history){
  if(e.kind==="初识"||!(!e.ok||e.guess||e.help))continue
  // 极端情况：另一标签页中途删了词，跳过该条而不是报错白屏
  const w=r.words.find(w=>w.id===e.id)
  if(w)list.set(e.id+'|'+e.kind,{...e,word:w.word})
 }
 return [...list.values()]
}
async function rebase4(r){
 const words=[];let woff=0
 do{const page=await api('words?mode=all&bulk=1&offset='+woff);words.push(...page.rows);woff=page.next}while(woff!=null)
 let phrases=[]
 if(r.events.some(e=>e.entryType==='phrase')){
  let poff=0
  do{const page=await api('phrases?mode=all&size=50&offset='+poff);phrases.push(...page.rows);poff=page.next}while(poff!=null)
 }
 const by=new Map([...words,...phrases].map(x=>[x.id,x])),byWord=new Map(words.map(w=>[w.word.toLowerCase(),w]))
 const remap=new Map()
 for(const w of r.words){
  let x=by.get(w.id)
  if(!x){
   const hit=byWord.get(w.word.toLowerCase())
   if(hit){remap.set(w.id,hit.id);x=hit}
  }
  if(x){w.id=x.id;w.rev=x.rev;w.tries=x.tries;if(x.due!=null)w.due=x.due;if(x.meaning)w.meaning=x.meaning}
 }
 if(remap.size){
  for(const e of [...r.events,...(r.history||[])])if(remap.has(e.id))e.id=remap.get(e.id)
  for(const q of r.queue||[])if(remap.has(q.ref))q.ref=remap.get(q.ref)
 }
 const missing=[]
 for(const e of r.events){
  const x=by.get(e.id)
  if(!x){missing.push(e);continue}
  if(e.entryType==='phrase')e.rev=x.rev
  else{e.rev=x.rev;e.base=x.tries}
 }
 return missing
}
async function sync4(r,end,checkpoint=false){
 stopSound()
 if(end){r.phase='receipt';r.paused=false}
 else r.paused=!checkpoint
 saveRound(r)
 if(r.events.length){
  const status=document.createElement('div');status.className='sync6';status.setAttribute('role','status');status.textContent=end?'正在保存并结算…':'正在保存进度…';document.body.append(status)
   const data={route:r.plan?.mode==="plan"||r.title==="今日计划"?"plan":"extra",batch:r.batch,round:r.round,session:r.session,events:r.events}
  try{
   const result=await api('folio',data)
   if(!result?.ok||!Array.isArray(result.rows))throw Error('服务器未确认保存，请重试')
   if(Array.isArray(result.reasons))result.reasons.forEach((x,i)=>{const e=r.events[i];if(e&&x.id===e.id&&x.kind===e.kind){e.reason=x.reason;e.solo=!!x.solo}})
   for(const w of r.words){
    const saved=result.rows?.find(t=>t.id===w.id)||result.phrases?.find(t=>t.id===w.id)
    if(!saved)continue
    r.passed??=[]
    for(const [k,t] of Object.entries(saved.state||{}))if(t.streak>=2&&!(w.state[k]?.streak>=2))r.passed.push(w.word+' · '+k)
    Object.assign(w,saved)
   }
   r.nextDue=Math.min(...r.words.filter(w=>w.due&&r.history.some(e=>e.id===w.id)).map(w=>w.due))
   if(!Number.isFinite(r.nextDue))r.nextDue=null
   if(r.events.some(e=>e.day===studyDay())&&H.today?.[0]&&!H.today[0].off&&!H.today[0].mark)H.today[0].mark='auto'
   if(r.pending)toast('同步已恢复，本轮进度已保存')
   r.events=[];r.batch=crypto.randomUUID();r.pending=false
  }catch(e){r.pending=true;r.paused=!end;toast(e.message+' · 已保留在本机')}finally{status.remove()}
 }
 saveRound(r)
 if(page===10){if(end||checkpoint&&!r.pending)paint4(r);else if(r.pending)modal('<h2>本轮尚未同步</h2><p>作答已保存在本机。可以重试、重新加载词库，或先返回学习桌。</p>'+row(btn('重试','fxPause')+btn('重载词库并重试','fxRebase'))+row(btn('保留并返回','fxLeave')+btn('冲突处理','fxConflict')));else await go(10)}
}
async function folioAction(a,v,b){
 if(storyBusy)return
 const r=readRound(),j=Number(v)
 if(a==='fxPlan')return configure5()
 if(a==='fxSave')return nightAction(a,v,b)
 if(a==='fxLibrary'||a==='fxHome'){browsing=a==='fxLibrary';return go(10)}
 storyBusy=true
 try{
  if(a==='fxStart'&&!r)return await smart6()
  if(!r?.folio)return
  if($('.work4')?.dataset.round&&($('.work4').dataset.round!==r.round||Number($('.work4').dataset.step)!==r.index))return go(10)
  if(a==='fxConflict'){if($('dialog').open)$('dialog').close();return modal('<h2>放弃未同步的本轮记录？</h2><p>仅当词条已被修改或删除且无法重试时使用。云端已保存的记录会保留。</p>'+split(btn('取消','close')+btn('保留并返回','fxLeave','solid')+btn('放弃本机本轮','wcDiscard','danger')))}
  if(a==='fxLeave'){r.paused=true;saveRound(r);if($('dialog').open)$('dialog').close();return go(10)}
 if(a==='fxRebase'){
  if($('dialog').open)$('dialog').close()
  const missing=await rebase4(r)
  if(missing.length){r.missing=missing.map(e=>e.id);return modal('<h2>部分词条已删除</h2><p>'+missing.length+' 条作答对应的词条已不在词库。可以跳过这些作答后重试，或保留本机记录返回。</p>'+split(btn('保留并返回','fxLeave')+btn('跳过并重试','fxSkipMissing','primary')))}
  return await sync4(r,true)
 }
 if(a==='fxSkipMissing'){
  if($('dialog').open)$('dialog').close()
  const gone=new Set(r.missing||[])
  r.events=r.events.filter(e=>!gone.has(e.id));r.missing=null
  return await sync4(r,true)
 }
 if(a==='fxResume'){if(r.pending)return await sync4(r,false);r.paused=false;meter(true);return paint4(r)}
  
   if(a==='fxPause'||a==='fxEnd'){if($('dialog').open)$('dialog').close();return await sync4(r,a==='fxEnd')}
   if(a==='fxPass'){
    if(r.events.length)return
    const words=[...new Map(r.history.map(e=>[e.id,r.words.find(w=>w.id===e.id)]).filter(x=>x[1])).values()]
    if(!words.length)return
    const p={...rule5(),mode:'studied',size:Math.min(40,words.length),modes:['自适应'],rounds:1,session:r.session}
    const next=compile5(p,{rows:words,pool:r.pool});next.replace=true;return start5(next)
   }
   if(['fxBook','fxDone','fxWeak'].includes(a)){
   if(r.events.length)return toast('还有未同步的作答，请先保存或保留本机记录。')
   if(a==='fxWeak'){
    const weak=weak4(r).slice(0,200)
    return await begin4('weak',{rows:weak.map(e=>r.words.find(w=>w.id===e.id)),kinds:weak.map(e=>e.kind),pool:r.pool})
   }
   browsing=a==='fxBook';discardRound();return go(10)
  }
  if(a==='fxFlip'){
   if(r.phase!=='deal'||!batch51(r).includes(j))return
   const index=r.flips.indexOf(j);r.last=index<0?j:null
   if(index<0){
    r.flips.push(j)
    if(!r.seen.includes(j)){r.seen.push(j);log4(r,j,'初识','')}
    if(ls.sayNew!=='no')pronounce(r.words[j].word,{el:b})
   }else {r.flips.splice(index,1);stopSound()}
   saveRound(r);b.classList.toggle('turned',index<0);b.classList.add('seen4');b.setAttribute('aria-pressed',String(index<0))
   b.querySelector('i').textContent='✓ 已看'
   const room=$('.dealRoom')
   const shell=document.createElement('div');shell.innerHTML=deal4(r);room.nextElementSibling.replaceWith(shell.lastElementChild)
   $('[data-a=fxCollect]').disabled=!complete51(r)
   $('.hud5').outerHTML=scenesTop(r,'初识');room.querySelectorAll('.dealCard').forEach(c=>c.classList.toggle('lead5',c===b&&index<0&&pinReadingCard()))

   return
  }
  if(a==='fxHand'){if(r.phase!=='deal'||Math.abs(j-(r.hand||0))!==1||j<0||j*8>=r.newIds.length)return;await gather51();r.hand=j;r.last=r.flips.filter(i=>batch51(r).includes(i)).at(-1);return paint4(r)}
  if(a==='fxSay')return pronounce(r.words[r.last].word)
  if(a==='fxCollect'){
   if(r.phase!=='deal'||!complete51(r))return
   await gather51()
   r.phase='test';if(!r.queue.length)return await sync4(r,true)
   return paint4(r)
  }
  const q=r.queue[0],w=r.words[q.i]
  if(a==='fxNext'&&r.lock){
   stopSound();r.index++;r.queue.shift();r.lock=null;r.text='';r.typed={}
   if(!r.queue.length)return await sync4(r,true)
   if(r.events.length>=180)return await sync4(r,false,true)
   meter(true);return paint4(r)
  }
  if(a==='fxFix'&&r.lock){
   r.index++
   r.queue=r.queue.filter(x=>!(x.i===q.i&&x.kind===q.kind&&x.retry))
   // prompt4 在自然拼读缺拆音时返回 null（练习中途资料被改），此时放弃订正，直接进入下一题
   const fix=prompt4(r,q.i,q.kind,true)
   if(!fix){
    r.queue.shift();r.lock=null;r.typed={};r.text=''
    if(!r.queue.length)return await sync4(r,true)
    return paint4(r)
   }
   r.queue[0]={...fix,reverse:q.reverse,stage:q.stage};r.lock=null;r.typed={};r.text='';return paint4(r)
  }
  if(a==='fxListen'||a==='fxSlow'){
   const ref=$('.work4'),uid=r.round,play=crypto.randomUUID();ref.dataset.play=play
   ref.classList.remove('receiving')
   pronounce(w.word,{rate:a==='fxSlow'?voice6.slow:voice6.rate,el:b}).then(ok=>{
    if(ref.dataset.play!==play)return
    ref.classList.remove('receiving')
    const state=readRound()
    if(!ok||!ref.isConnected||state?.round!==uid||state.lock)return
    state.queue[0].heard=true;saveRound(state)
    ref.querySelectorAll('.handCard,#transcript,.twKey,.twLever,[data-a=fxCheck]').forEach(el=>el.disabled=false);resumeFocus()
   });return
  }
  if(r.lock)return
  if(a==='fxGuess'){q.guess=!q.guess;saveRound(r);b.classList.toggle('active',q.guess);b.textContent=q.guess?'✓ 猜的':'猜的';return}
  if(a==='fxTool'){q.help=true;saveRound(r);b.closest('.actions4').dataset.hint='已使用提示';return await toolkit(j,w)}
  if(['fxCheck','fxPick','fxSkip','fxUnknown'].includes(a))grade4(r,q,w,a,j)
 }finally{storyBusy=false}
}
document.addEventListener('input',e=>{
 if(e.target.id==='transcript'){const r=readRound();r.text=e.target.value;if(e.inputType==='insertFromPaste')r.queue[0].help=true;saveRound(r)}
})
document.addEventListener('keydown',e=>{
 if(page!==10||$('dialog').open||e.isComposing||e.repeat)return
 if(e.key==='Enter'&&e.target.id==='transcript')$('[data-a=fxCheck]')?.click()
 if(/^[1-4]$/.test(e.key)&&!e.target.matches('input'))document.querySelectorAll('.handCard')[+e.key-1]?.click()
})

let external4
window.addEventListener('storage',e=>{
 if(e.key!==prefix+'round3'||page!==10)return
 clearTimeout(external4)
 const pane=$('.work4')
 if(pane)pane.inert=true
 external4=setTimeout(()=>{if(page!==10||storyBusy)return
  stopSound()
  if($('dialog').open)$('dialog').close()
  run(()=>go(10));toast('另一标签页已更新进度，已重新载入')
 },280)
})

const batch51=r=>r.newIds.slice((r.hand||0)*8,(r.hand||0)*8+8)
const complete51=r=>r.newIds.length>0&&r.newIds.every(i=>r.seen.includes(i))
async function gather51(){
   stopSound();const hand=$('.dealHand'),rect=$('.stack5').getBoundingClientRect();hand.querySelectorAll('button').forEach(el=>{const z=el.getBoundingClientRect();el.style.setProperty('--dx',(rect.left+rect.width/2-z.left-z.width/2)+'px');el.style.setProperty('--dy',(rect.top+rect.height/2-z.top-z.height/2)+'px')});hand.classList.add('gather')
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(f=>setTimeout(f,380))
}
