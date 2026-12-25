// Application enhancement. No game writes to FSRS or the official study queue.
;(()=>{
const names={chunk:'词块补全',parts:'单词拼图',letters:'字母拼图',pairs:'中英配对',sentence:'句子排序',choice:'近形辨析'}
const key=()=>prefix+'practice-v1'
const shuffle=xs=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const button=(a,label,extra='')=>'<button type="button" data-lab="'+a+'" '+extra+'>'+label+'</button>'
const id=()=>crypto.randomUUID()
let round,begin=0,active=0,selected=null,choosing=false
const clock=()=>{const now=Date.now();if(begin&&!document.hidden)active+=Math.min(30000,now-begin);begin=now}
document.addEventListener('visibilitychange',()=>{begin=Date.now()})
const save=()=>localStorage.setItem(key(),JSON.stringify(round))
function frame(title,content){
 const d=document.querySelector('dialog')
 d.classList.add('practiceDialog')
 d.onclose=()=>{d.classList.remove('practiceDialog');d.onclose=null;begin=0}
 const html='<section class="atlasPractice"><header><small>拾 页　 /　 WORD STUDIO</small>'+button('close','关闭 ×')+'</header><h2>'+title+'</h2>'+content+'<p role="status" id="practiceNote"></p></section>'
 if(d.open)d.innerHTML=html;else modal(html)
 d.scrollTop=0
}
function menu(){
 const resume=localStorage.getItem(key())
 frame('趣味练习','<p>优先练最近容易出错的熟词。每轮最多 6 题，不改变正式复习间隔。</p>'+
 (resume?button('resume','继续未完成的一轮 →','class="solid"')+button('discard','放弃本轮'):'<div class="tiles">'+Object.entries(names).map(([k,v],i)=>button('play:'+k,'<small>0'+(i+1)+'</small> '+v)).join('')+'</div>'+button('play:auto','按薄弱项混合练习 →','class="solid"'))+button('report','查看学习分析'))
}
function make(w,g,words){
 const word=w.word,meaning=w.meaning
 const q={id:id(),word,meaning,ref:w.id,g,help:false,used:[],tiles:[],target:[],cue:meaning}
 const senses=meaning.split(/[，,；;、/]/).map(x=>x.trim()).filter(Boolean)
 const near=words.filter(t=>t.id!==w.id&&t.word!==word&&!t.meaning.split(/[，,；;、/]/).some(x=>senses.includes(x.trim())))
 const distance=t=>Math.abs(t.word.length-word.length)+[...word].filter((l,i)=>t.word[i]!==l).length
 near.sort((x,y)=>distance(x)-distance(y))
 if(g==='pairs'){
  const set=[w,...near.filter((t,i,a)=>a.findIndex(x=>x.meaning===t.meaning)===i).slice(0,3)]
  if(set.length<2)return
  q.left=shuffle(set.map(t=>t.word));q.tiles=shuffle(set.map(t=>t.meaning));q.target=set.map(t=>[t.word,t.meaning]);q.cue='依次点选英文和对应的中文'
 }else if(g==='choice'){
  if(!near.length)return
  q.tiles=shuffle([word,...near.slice(0,3).map(t=>t.word)]);q.target=[word]
 }else if(g==='sentence'){
  const s=w.example?.trim()
  if(!s||!s.toLowerCase().split(/[^a-z]+/).includes(word.toLowerCase()))return
  q.target=s.split(/\s+/);if(q.target.length<3||q.target.length>12)return
  q.cue='还原词库原句 · '+word+' / '+meaning
 }else{
  if(word.length<3)return
  const end=word.match(/(?:tion|ing|ness|ment|able|ful|less|ed|ly|er)$/i)?.[0]
  const cut=end&&word.length>end.length?word.length-end.length:Math.ceil(word.length/2)
  if(g==='chunk'){
   const prefix=word.slice(0,cut),tail=word.slice(cut)
   q.cue=prefix+'___　·　'+meaning
   q.target=[tail]
   const opts=[...new Set([...near.map(x=>x.word.slice(-tail.length)), 'ing','ion','ed','ly','er','es'])].filter(t=>t!==tail&&!words.some(x=>x.word===prefix+t))
   if(opts.length<3)return
   q.tiles=shuffle([tail,...opts.slice(0,3)])
  }else if(g==='parts'){
   q.target=[word.slice(0,cut),word.slice(cut)]
  }else q.target=[...word]
 }
 if(!q.tiles.length){
  q.tiles=shuffle(q.target)
  if(q.tiles.join(' ')===q.target.join(' '))q.tiles.push(q.tiles.shift())
  if(q.tiles.join(' ')===q.target.join(' '))return
 }
 return q
}
async function start(mode){
 const [pool,report]=await Promise.all([pool5(),api('learning-report?days=28')])
 const words=shuffle(pool.filter(w=>w.seen&&/^[a-z]{1,18}$/i.test(w.word)&&w.meaning))
 const rank=new Map(report.weak.map(x=>[x.id,x.misses]))
 words.sort((a,b)=>(rank.get(b.id)||0)-(rank.get(a.id)||0))
 const queue=[],remaining=new Set(words.map(w=>w.word))
 for(const w of words){
  if(!remaining.has(w.word))continue
  const modes=mode==='auto'?(rank.has(w.id)?['choice','chunk','parts']:shuffle(Object.keys(names))):[mode]
  const q=modes.map(g=>make(w,g,words.filter(x=>remaining.has(x.word)))).find(Boolean)
  if(!q)continue
  queue.push(q)
  for(const x of q.left||[q.word])remaining.delete(x)
  if(queue.length===6)break
 }
 if(!queue.length)throw Error('已学词或合适的例句不足。先完成初识，或换一种玩法。')
 round={session:id(),queue,index:0,points:0,streak:0,mode};save();draw()
}
function draw(){
 const {queue,index,streak}=round,q=queue[index]
 selected=null
 if(!q){localStorage.removeItem(key());return frame('本轮结束','<p>独立答对 '+round.points+' / '+queue.length+'　·　仅计入趣味练习</p>'+button('menu','返回练习册','class="solid"'))}
 if(!begin){begin=Date.now();active=0}
 const multi=q.target.length>1&&!q.left
 const tile=(t,i,side)=>button(side+':'+i,E(t),q.used.includes(i)&&!q.left||q.left&&q.used.some(pair=>pair[side==='left'?0:1]===i)||q.result?'disabled':'')
 const board=q.left?'<div class="tiles"><div>'+q.left.map((t,i)=>tile(t,i,'left')).join('')+'</div><div>'+q.tiles.map((t,i)=>tile(t,i,'tile')).join('')+'</div></div>':
 (multi?'<div class="slots">'+E(q.used.map(i=>q.tiles[i]).join(q.g==='sentence'?' ':''))+'<span>＿</span></div>':'')+'<div class="pieces">'+q.tiles.map((t,i)=>tile(t,i,'tile')).join('')+'</div>'
 const feedback=q.result?'<div class="'+(q.result.ok?'right':'wrong')+'" role="status">'+(q.result.ok?'答对了':'再记一次')+' · '+E(q.g==='sentence'?q.target.join(' '):q.word+'　'+q.meaning)+'</div>'+
 button('next',q.synced?(index+1===queue.length?'查看结算':'下一题 →'):'保存并继续','class="solid"')+button('example','AI 例句')+button('verify','核对并收录例句') :
 (multi?button('undo','撤回')+button('check','确认','class="solid" '+(q.used.length!==q.tiles.length?'disabled':'')):'')+button('hint','提示')+button('skip','记不得了')
 frame(names[q.g],'<p>第 '+(index+1)+' / '+queue.length+' 题　·　连续独立答对 '+streak+' 题</p><progress max="'+queue.length+'" value="'+(index+Number(!!q.result))+'"></progress><h3>'+E(q.cue)+'</h3>'+board+feedback+'<p id="hintText">'+E(q.tip||'')+'</p>')
}
async function sync(q){
 if(q.synced)return
 await api('game-attempt',q.result)
 q.synced=true;save()
}
async function finish(q,ok){
 clock()
 q.result={session:round.session,id:q.id,word:q.ref,game:q.g,ok,assisted:q.help,seconds:Math.min(600,Math.round(active/1000))}
 if(ok&&!q.help){round.points++;round.streak++}else round.streak=0
 save();draw();await sync(q);draw()
}
async function play(a,n,b){
 const q=round.queue[round.index]
 if(a==='next'){await sync(q);round.index++;begin=0;save();return draw()}
 if(a==='verify'){
  const sentence=prompt('核对或填写例句，确认后将用于语境考查',q.example?.sentence||'')
  if(!sentence)return
  const translation=prompt('请核对中文翻译',q.example?.translation||'')
  if(!translation)return
  await api('study/verify-example',{wordId:q.ref,sentence,translation});q.tip='例句已收录，后续计划可用于语境考查。';save();return draw()
 }
 if(a==='example'||a==='hint'){
  if(a==='hint'){q.help=true;q.tip=q.left?'第一组 · '+q.target[0].join(' → '):q.g==='sentence'?'开头是 '+q.target[0]:q.g==='chunk'?'缺口以 '+q.target[0][0]+' 开头':'首字母 '+q.word[0]+'　·　共 '+q.word.length+' 个字母';save();draw();return}
  const res=await api('ai-service/task',{task:'example',input:{word:q.word,meaning:q.meaning},requestId:q.id})
  q.example=res.result;q.tip=res.result?'AI 参考 · '+res.result.sentence+' '+res.result.translation:'AI 暂不可用，仍可继续练习。';save();return draw()
 }
 if(q.result)return
 if(a==='skip')return finish(q,false)
 if(a==='left'){selected=n;document.querySelectorAll('[data-lab^="left:"]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
 if(a==='tile'&&q.left){
  if(selected===null)throw Error('请先选择左边的英文。')
  if(!q.target.some(([w,m])=>q.left[selected]===w&&q.tiles[n]===m)){q.help=true;save();throw Error('配对不正确，再想想。')}
  q.used.push([selected,n]);if(q.used.length===q.tiles.length)return finish(q,true)
 }else if(a==='tile'){
  if(q.target.length===1)return finish(q,q.tiles[n]===q.target[0])
  q.used.push(n)
 }else if(a==='undo')q.used.pop()
 else if(a==='check')return finish(q,q.used.map(i=>q.tiles[i]).join(' ')===q.target.join(' '))
 save();draw()
}
async function report(days=28){
 const r=await api('learning-report?days='+days),s=r.stats
 const pct=(a,b)=>b?Math.round(a*100/b)+'%':'—'
 const values={'练习天数':s.days,'会话数':s.sessions,'作答词数':s.words,'作答次数':s.n,'有效分钟':Math.round(s.seconds/60),'正确率':pct(s.good,s.n),'独立正确率':pct(s.independent,s.n),'首答正确率':pct(s.first_good,s.first_n),'重试':s.retries??'—','提示':s.hints??'—','标记猜测':s.guesses??'—','当前 L4 及以上':s.mastered,'当前到期能力':s.due,'趣味练习':r.games.reduce((n,x)=>n+x.n,0)}
 const scale=Math.max(1,...r.daily.map(x=>x.n))
 const bars=Array.from({length:days},(_,i)=>{const d=new Date(Date.parse(r.start)+86400000*i).toISOString().slice(0,10),n=r.daily.find(x=>x.day===d)?.n||0;return '<i title="'+d+' · '+n+' 次" style="height:'+Math.max(2,100*n/scale)+'%"></i>'}).join('')
 const labels={meaning_en_zh:'英选中',meaning_zh_en:'中选英',context:'语境',recall:'回忆',spelling:'拼写',dictation:'听写',audio_word:'听音选词',audio_meaning:'听音选义',phonics:'拼读'}
 const focus=r.skills.find(x=>x.n>=5)
 frame('词汇学习分析',[7,28,90].map(n=>button('report:'+n,n+' 天','aria-pressed="'+(days===n)+'"')).join('')+
 '<p>'+r.start+' 至今 · 作答次数，不含初识与游戏</p><div class="bars">'+bars+'</div><p>'+(focus?'优先巩固 '+E(labels[focus.ability]||focus.ability)+'，独立答对 '+focus.good+' / '+focus.n:'数据积累中，每项至少 5 次作答后给出建议。')+'</p><div class="metrics">'+Object.entries(values).map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('')+'</div><p>新版证据覆盖 '+s.known+' / '+s.n+' 次。旧记录缺少的字段显示为 —。到期按核心能力计数。</p>'+
 '<p>练习次日首次独立答对 · '+(r.followup.n>=5?r.followup.good+' / '+r.followup.n:'数据积累中')+'。按词和练习日去重，仅计次日有正式考查的词。</p>'+
 r.games.map(x=>'<p>'+E(names[x.game])+' · 正确 '+x.good+'/'+x.n+' · 使用辅助 '+x.assists+'</p>').join('')+button('menu','进入练习')+button('shadow:'+days,'检查云端统计'))
}
async function ai(){
 const s=await api('ai-service/status')
 frame('智能学习','<p>'+E(s.model||'尚未配置')+' · '+(s.enabled?'已启用':'未启用')+'</p><h3>'+s.app.remaining+' / '+s.app.limitNeurons+'</h3><p>Workers AI 可用 Neurons · UTC 自然日</p>'+
 (s.providerUsage?.byCurrency||[]).map(x=>'<p>累计 '+E(x.currency)+' '+Number(x.cost).toFixed(6)+'</p>').join('')+
 '<p>切换默认模型后，主动请求 AI 例句会使用对应额度。价格以服务商账单为准。</p>'+
 button('provider:','内置 Workers AI')+s.providers.map(p=>button('provider:'+p.id,E(p.name)+(p.default?' ✓':''))).join('')+
 button('toggle:'+(s.enabled?'0':'1'),s.enabled?'暂停 AI':'启用已配置的 AI')+button('add','添加兼容服务商')+
 (s.providerBudget?'<p>本日费用 '+E(s.providerBudget.currency)+' '+Number(s.providerBudget.spentCost).toFixed(6)+' / '+s.providerBudget.limitCost+'</p>':'')+
 button('budget','调整每日 Neurons')+button('retention','调整目标保持率')+
 '<p>后端未开启 AI 或没有配置密钥时，请继续使用本地练习。</p>')
}
function add(){
 frame('添加兼容服务商','<form id="addModel">'+['名称','HTTPS 地址（含 /v1）','模型 ID','API Key','币种 USD/CNY/EUR/JPY/HKD','每百万输入单价','每百万输出单价','每日上限'].map((x,i)=>'<label>'+x+'<input required autocomplete="off" name="f'+i+'" type="'+(i===3?'password':i>=5?'number" min="0" step="any':'text')+'"></label>').join('')+'<p>仅填写可信服务商。保存不会主动调用模型。</p>'+button('create','保存服务商','class="solid"')+'</form>')
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-lab]');if(!b)return
 ev.preventDefault();ev.stopImmediatePropagation()
 const [a,v]=b.dataset.lab.split(':')
 if(a==='close')return document.querySelector('dialog').close()
 if(choosing)return
 choosing=true
 try{
  if(a==='menu')menu()
  else if(a==='report')await report(+v||28)
  else if(a==='shadow'){
   const x=await api('analytics-shadow?days='+v)
   document.querySelector('#practiceNote').textContent=x.status==='sampled'?'抽样估算 · '+x.rows.map(t=>t.kind+' '+t.events).join(' / '):'云端统计未启用或暂不可用，本页继续使用学习数据库。'
  }
  else if(a==='ai')await ai()
  else if(a==='budget'){
   const v=prompt('每日应用预算（0 至 10000 Neurons）',String((await api('ai-service/status')).app.limitNeurons))
   if(v!==null&&v.trim()){await api('ai-service/config',{appDailyNeurons:Number(v)});await ai()}
  }
  else if(a==='retention'){
   const v=prompt('核心保持率（70 至 99%），辅助能力保留相对差值。下次复习生效',String(Math.round((await api('study/plan')).settings.desiredRetention*100)))
   if(v!==null&&v.trim()){await api('study/plan',{desiredRetention:Number(v)/100});document.querySelector('#practiceNote').textContent='目标保持率已更新。'}
  }
  else if(a==='add')add()
  else if(a==='create'){
   const f=document.querySelector('#addModel');if(!f.reportValidity())return
   const [name,baseUrl,model,apiKey,currency,inputPricePerM,outputPricePerM,dailyCostLimit]=new FormData(f).values()
   await api('ai-service/providers',{name,baseUrl,model,apiKey,currency,inputPricePerM,outputPricePerM,dailyCostLimit,kind:'openai'});await ai()
  }else if(a==='provider'){await api('ai-service/providers/default',{id:v});await ai()}
  else if(a==='toggle'){await api('ai-service/config',{enabled:v==='1'});await ai()}
  else if(a==='discard'){if(confirm('放弃当前练习？已保存的作答会保留。')){localStorage.removeItem(key());menu()}}
  else if(a==='resume'){round=JSON.parse(localStorage.getItem(key()));draw()}
  else if(a==='play')await start(v)
  else await play(a,+v,b)
 }catch(e){const note=document.querySelector('#practiceNote');if(note)note.textContent=e.message;else toast(e.message)}
 finally{choosing=false}
},true)
})()
