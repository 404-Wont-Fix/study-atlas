let wordSort='added',wordFilter='all'
function saveRound(r){
 if(r.folio){
  const current=JSON.parse(localStorage.getItem(prefix+'round3')||'null')
  if((current&&(current.round!==r.round||current.version!==r.version)&&!r.replace)||(!current&&r.version))throw Error('另一标签页已更新，请重新进入记单词')
  delete r.replace
  r.version=(r.version||0)+1
 }
 localStorage.setItem(prefix+'round3',JSON.stringify(r))
 sessionStorage.removeItem(prefix+'round')
}
function discardRound(){
 localStorage.removeItem(prefix+'round3');sessionStorage.removeItem(prefix+'round')
}
function readRound(){
 const raw=localStorage.getItem(prefix+'round3')||sessionStorage.getItem(prefix+'round')
 const r=raw?JSON.parse(raw):null
 if(r?.folio&&!r.targets&&r.phase!=='receipt'){
  if(r.newIds.length){
   const current=r.queue[0]
   r.queue=r.queue.filter(q=>r.newIds.includes(q.i))
   if(current!==r.queue[0]){r.lock=null;r.typed={};r.text=''}
   if(r.phase==='test'&&!r.queue.length){r.phase='receipt';r.paused=false}
   if(r.phase==='deal')r.hand=Math.floor((r.hand||0)*6/8)
  }
  r.targets=(r.newIds.length?r.newIds.map(i=>r.words[i]):r.words).map(w=>w.id)
 }
 return r
}
function extras(w){
 const x=lesson(w)
 return '<small>'+E([x.pos,x.ipa&&'/'+x.ipa+'/',x.variants].filter(Boolean).join(' · '))+'</small>'
}
function roundVoice(){
 const r=readRound(),item=r?.queue[0]
 if(item&&r.phase==='front'&&!r.paused&&ls.sayNew!=='no'&&!r.wrong&&!$('dialog').open)pronounce(r.words[item.i].word)
}
function wordControls(){
 return '<div class=wordControls>'+choose('wordRange',[['all','全部状态'],['new','未学'],['due','待复习'],['weak','曾出错'],['studied','已学过'],['mastered','已过关']],wordFilter)+choose('wordOrder',[['added','录入顺序'],['az','按字母'],['errors','错得多优先'],['due','到期时间']],wordSort)+btn('短语','libPhrases','link')+btn('批量管理','libBatch','link')+'</div>'
}
let phraseLedger=[]
async function phraseBook(){
 const data=await api('phrases?mode=all&size=50')
 phraseLedger=data.rows
 const list=phraseLedger.map((p,i)=>split('<b>'+E(p.text)+'</b><span>'+E(p.meaning)+' · L'+(p.mastery||0)+'</span>'+btn('练习','libPhrase:'+i,'link'))).join('')
 return modal('<h2>短语与固定搭配</h2><p>短语独立记录掌握与复习，不从组成单词继承。</p>'+(list||'<p>还没有短语。可在词库批量管理或教学 API 添加。</p>')+row(btn('关闭','close')))
}
function resumeControls(){
 return '<div class=resumeBox>'+row(btn('继续上次练习 →','libResume','primary')+btn('结束本轮','libEnd'))+'<small>已暂停。编辑或删除本轮词条前请先结束练习。</small></div>'
}
function editLesson(w,i){
 const x=lesson(w)
 const fields=[['pos','词性与释义分组'],['ipa','英式音标 · 不含斜线'],['variants','其他读音和对应释义'],['translation','例句翻译'],['syllables','音节与重音说明'],['guide','拼读指导']]
 modal('<div class=editSheet><h2>'+E(w.word)+' · 教学资料</h2>'+fields.map(([k,t])=>'<label>'+t+'<input data-info="'+k+'" maxlength=350 value="'+E(x[k])+'"></label>').join('')+'<label>字母与音素，空格分组。静音用 -，多音用 +<textarea id=phonMap placeholder="t:t ea:iː ch:tʃ er:ə">'+E(x.parts?.map(p=>p.join(':')).join(' '))+'</textarea></label><span id=lessonError role=alert></span>'+split(btn('取消','close')+btn('保存资料','libSave:'+i,'primary'))+'</div>')
}
function batchBox(){
 modal('<div class=editSheet><h2>批量管理</h2><p>每行一个词，用竖线分隔单词、释义和可选例句，也可导入导出的 JSON。每批最多 50 词，已有词不会重置。</p><textarea rows=5 id=imports placeholder="student | 学生 | I am a student."></textarea><input type=file id=wordFile accept=".json,.txt"><div id=importMsg role=status></div>'+row(btn('添加词条','libImport','primary')+btn('导出全部','libExport')+btn('删除选中','libDelete','danger')+btn('关闭','close'))+'</div>')
 $('#wordFile').onchange=async e=>{
  const f=e.target.files[0]
  if(f&&f.size<5000000)$('#imports').value=await f.text()
  else $('#importMsg').textContent='请选择小于 5 MB 的文件'
 }
}
async function libraryAction(a,i,b){
 const w=ledger[i],r=readRound(),d=$('dialog')
 if(a==='libPhrases')return phraseBook()
 if(a==='libPhrase'){
  const p=phraseLedger[i]
  if(!p)return
  const row={id:p.id,word:p.text,meaning:p.meaning,example:p.example,info:p.info||{},seen:!!p.seen,state:{},mastery:p.mastery||0,rev:p.rev,tries:0,level:0}
  const pool=await pool5()
  const r2=compile5({...rule5(),mode:'picked',size:1,modes:['英选中'],rounds:1,session:crypto.randomUUID()},{rows:[row],pool})
  r2.entryType='phrase';r2.replace=true
  return start5(r2)
 }
 if(a==='libSpeak'){
  ls.sayNew=ls.sayNew==='no'?'yes':'no'
  b.textContent=ls.sayNew==='no'?'自动读 · 关':'自动读 · 开';if(ls.sayNew==='no')stopSound()
  return
 }
 if(a==='libResume'){
  r.paused=false;saveRound(r);await go(10);roundVoice();return
 }
 if(a==='libEnd'){
  if(r.events.length)await syncRound(r,false)
  discardRound();return go(10)
 }
 if(a==='libLookup'){
  const item=r?.queue[0]
  return toolkit(i,item?r.words[item.i]:undefined)
 }
 if(a==='libTeach')return editLesson(w,i)
 if(a==='libSound')return toolkit(2,w)
 if(a==='libBatch')return batchBox()
 if(a==='libResults'){
   const rows=await api('skills?id='+encodeURIComponent(w.id))
   const smart=await api('skills?id='+encodeURIComponent(w.id)+'&smart=1')
   const levels=JSON.parse(w.state||'{}')
   const labels={meaning_en_zh:'英选中',meaning_zh_en:'中选英',context:'句中词义',audio_meaning:'听音选义',audio_word:'听音选词',spelling:'字母补全',recall:'独立回忆',dictation:'听写',phonics:'自然拼读'}
   const dates='<p>掌握 L'+(w.mastery||0)+' · 录入 '+date4(w.added)+' · 初识 '+date4(w.met)+'<br>最近 '+date4(w.last)+' · 下次 '+date4(w.due)+'</p>'+(Array.isArray(smart)?smart.map(x=>split(E(labels[x.ability]||x.ability)+'<b>'+(x.streak>=2?'阶段通过':'连对 '+x.streak)+' · 正确 '+x.good+'/'+x.n+' · 下次 '+date4(x.due)+'</b>')).join(''):'')+skills4.map(k=>split(k+'<b>'+(levels[k]?(levels[k].streak>=2?'阶段通过':'连对 '+levels[k].streak)+' · '+date4(levels[k].due):'尚未考察独立轮次')+'</b>')).join('')
  return modal('<h2>'+E(w.word)+'</h2>'+dates+'<p>累计拼写独立正确 '+w.recalls+' 次 · 失误 '+w.errors+' 次</p><p>以下仅统计新版记录</p>'+rows.map(x=>split(E(x.kind)+'<b>正确 '+x.good+'/'+x.n+' · 独立 '+x.independent+'</b>')).join('')+row(btn('听力强化','kit:4')+btn('关闭','close')))
 }
 if(a==='libDelete'){
  const selected=[...picks5.values()]
  if(!selected.length){$('#importMsg').textContent='先在词条索引中勾选要删除的词。';return}
  if(selected.some(w=>r?.words.some(t=>t.id===w.id))){$('#importMsg').textContent='请先结束已暂停的练习';return}
  const phrase='删除'+selected.length+'个单词'
  Atlas.markup(d,'<div class=editSheet><h2>删除所选词条？</h2><p>'+selected.map(x=>E(x.word)).join('、')+'</p><p>移除词条、资料和个人进度，保留匿名学习次数。无法撤销。</p>'+btn(phrase+copyShape,'copyProof','proofCopy')+'<input id=bulkCheck placeholder="输入上方内容确认"><p id=bulkError></p>'+split(btn('取消','close')+btn('永久删除','confirmRemoval','danger','disabled'))+'</div>')
  const input=$('#bulkCheck'),send=$('[data-a=confirmRemoval]')
  $('.proofCopy').onclick=async()=>{try{await navigator.clipboard.writeText(phrase);input.focus()}catch{$('#bulkError').textContent='请手动输入确认内容'}}
  input.oninput=()=>send.disabled=input.value!==phrase
  send.onclick=async()=>{
   if(send.disabled||input.value!==phrase)return
   send.disabled=true
   try{await api('word-batch',{action:'delete',rows:selected.map(({id,word,tries})=>({id,word,tries})),confirm:phrase});picks5.clear();d.close();await go(10)}
   catch(e){$('#bulkError').textContent=e.message}
  }
  return
 }
 busy=true;b.disabled=true
 try{
  if(a==='libSave'){
   const info=Object.fromEntries([...document.querySelectorAll('[data-info]')].map(z=>[z.dataset.info,z.value.trim()]))
   if($('#phonMap').value.trim()){
    info.parts=$('#phonMap').value.trim().split(/\s+/).map(s=>s.split(':'))
    if(!lesson({...w,info}).parts)throw Error('拆音须对应完整拼写、音标和音素表中的符号')
   }
   await api('lesson',{id:w.id,info})
  }
  if(a==='libExport'){
   let off=0,words=[]
   do{const part=await api('words?bulk=1&offset='+off);words.push(...part.rows);off=part.next}while(off!==null)
   download({words});$('#importMsg').textContent='已导出 '+words.length+' 词（含学习进度）。重新导入时仅为新增词恢复进度，已有词保持不变。';return
  }
  if(a==='libImport'){
   const src=$('#imports').value.trim()
   const obj=/^[\[{]/.test(src)?JSON.parse(src):src.split(/\n/).filter(Boolean).map(t=>{const [word,meaning,example]=t.split(/[|｜]/).map(x=>x.trim());return {word,meaning,example}})
   const list=Array.isArray(obj)?obj:obj.words
   if(!Array.isArray(list)||!list.length||list.some(x=>!x||typeof x.word!=='string'||!/^[a-z]{1,48}$/i.test(x.word)||typeof x.meaning!=='string'||!x.meaning.trim()||x.meaning.length>160||x.example?.length>240))throw Error('请检查单词和释义格式')
   const values=[...new Map(list.map(x=>[x.word.toLowerCase(),x])).values()]
   let done=0
   for(let j=0;j<values.length;j+=50){
    // 导出的备份带 state 等进度字段，原样提交；服务端仅为新增词恢复进度，已有词不会被重置
    const words=values.slice(j,j+50).map(({word,meaning,example,info,state,tries,errors,recalls,level,streak,due,met,last,added})=>({word,meaning,example,...(info?{info}:{}),...(state&&typeof state==='object'?{state,tries,errors,recalls,level,streak,due,met,last,added}:{})}))
    await api('words',{words});done+=words.length;$('#importMsg').textContent='已处理 '+done+' 词'
   }
   toast('已处理 '+done+' 个不同拼写，已有词保留原进度')
  }
  d.close();await go(10)
 }catch(e){const msg=$('#importMsg')||$('#lessonError');if(msg)msg.textContent=e.message;else throw e}
 finally{busy=false;b.disabled=false}
}
