// Shared plan compiler. The preview owns the exact prompts later committed to the round.
const modes5=['初识','英选中','中选英','拼写','独立回忆','听音选词','听音选义','听写','自然拼读']
const presets5={
 '完整学习':modes5.slice(0,8),'只看卡片':['初识'],'双向匹配':['英选中','中选英'],'拼写与默写':['拼写','独立回忆'],'听力专项':modes5.slice(5,8),'按薄弱项':['自适应']
}
const picks5=new Map()
let select5=false,cache5,draft5,preview5
const voice5='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q6 7 0 14"/></svg>'
const clean5=x=>x.replace(/[（(][^()（）]*[）)]/g,'').trim()||x
const rule5=()=>({modes:presets5['完整学习'],counts:{},rounds:1,minutes:0,review:10,flow:'ordered',...plan4()})
const profiles5=()=>JSON.parse(ls.getItem(folioKey()+'profiles')||'[]')
const ready5=w=>({...w,state:typeof w.state==='string'?JSON.parse(w.state):w.state||{}})
async function pool5(){
 let off=0,out=[]
 do{
  const data=await api('words?bulk=1&offset='+off)
  out.push(...data.rows.map(ready5));off=data.next
 }while(off!=null)
 return out
}
function home5(m,r){
 const p=rule5(),done=m.newDone||0,old=Math.max(0,m.done-done)
 const ticket=(name,n,target)=>'<div><small>'+name+'</small><b>'+n+' <sup>/ '+target+'</sup></b>'+bar(Math.min(100,n*100/target))+'</div>'
 return '<section class=depot5><article><div class=sky5><i></i><span>✦</span><span>✧</span></div><div class=dispatch5><small>✧　拾 页 夜 航　　 WORDS　/　07</small><h2>'+(r?'上次的灯还亮着':'今晚，从这里出发')+'</h2><p>'+E(r?'已保留上次的练习位置':p.size+' 词以内　·　'+p.modes.join(' → '))+'</p>'+row(r?r.folio?btn('继续本轮 →','fxResume','primary')+btn('提前结算','fxEnd'):resumeControls():btn('开始一轮 →','wcStart','primary',m.total?'':'disabled')+btn('自定路线','fxPlan'))+'</div><div class=ticket5><small>BOARDING PASS　 /　'+studyDay()+'</small>'+ticket('今日新词',done,p.goal)+ticket('今日复习',old,p.review)+'<div class=barcode5></div></div></article><section><div><h3>选择一条路线</h3>'+[['fresh','初见新词',m.fresh,'今日录入优先'],['due','到期复习',m.due,'按等待时间'],['weak','薄弱强化',m.weak,'追踪失误和提示'],['all','自由练习',m.total,'从整个词库挑选']].map(([k,label,n,tip],i)=>btn('<i>0'+(i+1)+'</i><b>'+label+'</b><small>'+tip+'</small><strong>'+n+'　↗</strong>','nxRoute:'+k,'line5',r?'disabled':'')).join('')+'</div><div class=lexicon5><small>随身词典　/　LEXICON</small><h2>'+m.total+' <small>个词条</small></h2>'+btn('个人词库 →','fxLibrary','primary')+'<p>最近学过</p><b>'+((m.recent||[]).map(w=>E(w.word)).join(' · ')||'翻开第一张单词卡吧')+'</b></div></section>'+split(row(btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt'))+row(btn('自动读 · '+(ls.sayNew==='no'?'关':'开'),'libSpeak','link')+btn('学习轨迹 ↗','nav:5','link')))+'</section>'
}
function library5(data,r,html){
 const lead=html
 if(!data.rows.length)return '<div class=shelf4>'+row(btn('← 学习空间','fxHome')+btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt'))+lead+'<p>暂时没有匹配的单词</p></div></div>'
 return '<div class=shelf4>'+split(btn('← 学习空间','fxHome')+row(btn('手动加词','wcAdd')+btn('复制加词指令','wcPrompt')+btn(select5?'退出多选':'多选','nxSelect')+(select5?btn('练习所选 · '+picks5.size,'nxPicked','primary',r?'disabled':''):'')))+lead+'<section class=lex5>'+data.rows.map((w,i)=>{
 const x=lesson(w),s=ready5(w).state
 return '<div class="entry5">'+(select5?'<input type=checkbox aria-label="选择 '+E(w.word)+'" data-pick="'+i+'" '+(picks5.has(w.id)?'checked':'')+'>':'')+btn(voice5,'wcRead:'+i,'play5','aria-label="朗读 '+E(w.word)+'"')+'<details><summary><span><b>'+E(w.word)+'</b> <small>'+E(x.ipa?'/'+x.ipa+'/':'')+'</small></span><span>'+E([x.pos,w.meaning].filter(Boolean).join(' · '))+'</span>'+tag(w.tries?stages[w.level]:w.seen?'已初识':'未学')+'</summary><p>'+E(w.example)+'</p>'+skills4.map(k=>'<small>'+k+' · '+(s[k]?'独立连对 '+s[k].streak+' / 错 '+s[k].errors:'未测')+'</small>').join('　')+'<p>初识 '+date4(w.met)+'　最近 '+date4(w.last)+'　下次 '+date4(w.due)+'</p>'+row(['拼读','资料','进度','编辑','删除'].map((t,j)=>btn(t,['libSound','libTeach','libResults','wcEdit','wcRemove'][j]+':'+i,j===4?'danger':'')).join(''))+'</details>'+btn('练习','nxSingle:'+i,'link',r?'disabled':'')+'</div>'
 }).join('')+'</section></div></div>'
}
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-pick]'))return
 const w=ledger[+e.target.dataset.pick]
 if(e.target.checked)picks5.set(w.id,w);else picks5.delete(w.id)
 $('[data-a=nxPicked]').textContent='练习所选 · '+picks5.size
})
function tuner5(){
 return '<section class=tuner5><header><div><small>STUDIO　/　07　　 ●　ON AIR</small><h2>选一段练耳时间</h2><div class=dial4><i></i>88　　 92　　 96　　 100　　 104　　 108</div></div><div class=grille></div></header>'+row('<label>词库范围'+choose('range',[['all','全部单词'],['new','未学'],['studied','学过'],['due','待复习'],['weak','曾出错'],['mastered','已过关']],'all')+'</label><label>题量上限<input type=number id=ears5 min=1 max=40 value=8></label>')+'<div class=channels5>'+['听音选词','听音选义','听写','近音词','词义认读','相近音素'].map((x,i)=>btn('<small>CH　0'+(i+1)+'　 ──</small><b>'+x+'</b><small>'+['听发音，辨拼法','听发音，找中文','凭声音写出单词','分辨一音之差','英文配对中文','对比易混音标'][i]+'</small>','sxTrain:'+x)).join('')+'</div><small>近音词需要已核对的拆音。相近音素使用音标录音库。</small><p id=trainMsg role=status></p></section>'
}
async function configure5(mode,ids){
 if(readRound())return toast('请先完成当前练习')
 cache5=await pool5()
 if(page!==10)return
 draft5=rule5()
 if(mode)Object.assign(draft5,{mode,modes:mode==='weak'||mode==='due'?['自适应']:presets5['完整学习']})
 if(ids)Object.assign(draft5,{mode:'picked',ids,size:Math.min(40,ids.length)})
 render5()
}
function render5(){
 const p=draft5,d=$('dialog'),list=profiles5()
 const scopes=[...scope4,['today','今日录入'],['recent7','近七日录入'],['day','指定录入日'],['batch','同一录入时刻'],['yesterday','昨天学过'],['errors','曾经答错'],['passed','阶段达标'],...skills4.map(k=>['weak'+k,k+'薄弱'])]
 if(p.ids)scopes.push(['picked','手动选择'])
 const num=(k,t,n,min,max)=>'<label>'+t+'<input type=number min='+min+' max='+max+' data-num="'+k+'" value="'+n+'"></label>'
 const order=[...new Set(['初识',...p.modes,...modes5,'自适应'])]
 const html='<section class=planner5>'+split('<h2>安排这一轮</h2>'+btn('关闭 ×','close','link'))+row(Object.keys(presets5).map((t,i)=>btn(t,'nxPreset:'+i)).join(''))+'<div class=spec5><label>词库范围'+choose('scope4',scopes,p.mode)+'</label><label>录入顺序'+choose('rank4',rank4,p.order)+'</label><label>练习顺序'+choose('flow5',[['ordered','按下方顺序'],['mix','混合抽取']],p.flow)+'</label>'+num('size','本轮词数',p.size,1,40)+num('goal','每日新词',p.goal,1,500)+num('review','每日复习',p.review,1,500)+num('rounds','训练轮数',p.rounds,1,6)+num('minutes','目标分钟 · 0 不限',p.minutes,0,300)+'</div><div class=spec5><label id=dayline hidden>录入日期<input type=date id=day5 value="'+E(p.day||studyDay())+'"></label><label id=batchline hidden>同秒录入分组'+choose('batch5',[...new Set(cache5.map(w=>w.added).filter(Boolean))].sort((a,b)=>b-a).map(x=>[String(x),new Date(x*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})]),String(p.batch))+'</label></div><p>勾选阶段，↑ 调整顺序。每项填题数上限，0 表示全部。初识固定最先执行一次。</p><div class=steps5>'+order.map(k=>'<div><label><input type=checkbox data-stage="'+k+'" '+(p.modes.includes(k)?'checked':'')+'>'+k+'</label><input type=number min=0 max=40 aria-label="'+k+'题数" data-count="'+k+'" value="'+(p.counts[k]||0)+'">'+(k==='初识'?'':btn('↑','nxUp:'+k,'link'))+'</div>').join('')+'</div>'+row('<input id=profile5 maxlength=22 placeholder="方案名称">'+btn('另存方案','nxStore')+list.map((o,i)=>btn(E(o.name),'nxLoad:'+i)+btn('×','nxDrop:'+i,'link','aria-label="删除方案 '+E(o.name)+'"')).join(''))+'<p id=planMsg role=status></p>'+split(btn('保存为默认','fxSave')+btn('预览本轮 →','nxPreview','primary'))+'</section>'
 if(d.open)d.innerHTML=html;else modal(html)
 const change=()=>{$('#dayline').hidden=$('#scope4').value!=='day';$('#batchline').hidden=$('#scope4').value!=='batch'}
 $('#scope4').onchange=change;change()
}
function parse5(){
 const p=draft5
 for(const x of document.querySelectorAll('.planner5 input[type=number]')){
  if(!x.value||!x.checkValidity()){x.focus();x.reportValidity();return false}
  if(x.dataset.num)p[x.dataset.num]=+x.value;else p.counts[x.dataset.count]=+x.value
 }
 Object.assign(p,{mode:$('#scope4').value,day:$('#day5').value,batch:$('#batch5').value,flow:$('#flow5').value,order:$('#rank4').value,modes:[...document.querySelectorAll('[data-stage]:checked')].map(x=>x.dataset.stage)})
 return true
}
function selectWords5(p,all){
 const today=studyDay(),weak=w=>Object.values(w.state).some(t=>t.weak)||(!Object.keys(w.state).length&&w.errors)
 const take=w=>{
 const date=w.added&&studyDay(w.added*1000)
 switch(p.mode){
 case 'picked':return p.ids.includes(w.id)
 case 'day':return date===p.day
 case 'today':return date===today
 case 'recent7':return date&&date>=studyDay(Date.now()-6*86400000)
 case 'batch':return w.added&&String(w.added)===p.batch
 case 'yesterday':return w.last&&studyDay(w.last*1000)===studyDay(Date.now()-86400000)
 case 'errors':return w.errors||Object.values(w.state).some(t=>t.errors)
 case 'passed':return w.level===4||Object.values(w.state).some(t=>t.streak>=2)
 case 'fresh':return !w.seen
 case 'studied':return w.seen
 case 'due':return w.seen&&w.due<=Date.now()/1000
 case 'weak':return weak(w)
 case 'all':return true
 default:return w.state[p.mode.slice(4)]?.weak
 }}
 const sorted=all.filter(take)
 if(p.order!=='old')sorted.sort((a,b)=>p.order==='az'?a.word.localeCompare(b.word):(b.added||0)-(a.added||0))
 if(['due','weak'].includes(p.mode))sorted.sort((a,b)=>a.due-b.due)
 if(p.mode==='mix'){
 const fresh=all.filter(w=>!w.seen),due=selectWords5({...p,mode:'due'},all)
 const a=selectWords5({...p,mode:'fresh',size:p.size-Math.min(due.length,Math.ceil(p.size*.4))},fresh)
 return a.concat(due).slice(0,p.size)
 }
 return sorted.slice(0,p.size)
}
function compile5(p,data,only){
 const r={replace:!!only,folio:4,round:crypto.randomUUID(),batch:crypto.randomUUID(),events:[],history:[],words:data.rows,pool:data.pool,queue:[],newIds:[],seen:[],flips:[],typed:{},phase:'test',index:0,minutes:p.minutes,title:only?'薄弱强化':p.mode==='picked'?'自选词单':scope4.find(x=>x[0]===p.mode)?.[1]||'自定路线'}
 if(!r.words.length)throw Error('没有符合条件的词条，请调整范围。')
 if(!only&&p.modes.includes('初识'))r.newIds=r.words.map((_,i)=>i).filter(i=>p.mode!=='mix'||!r.words[i].seen||p.modes.length===1).slice(0,p.counts['初识']||40)
 if(r.newIds.length)r.phase='deal'
 for(let j=0;j<(only?1:p.rounds);j++){
 const block=[]
 for(const name of (only?['自适应']:p.modes)){
 if(name==='初识')continue
 r.words.slice(0,only?200:p.counts[name]||40).forEach((w,i)=>{
 const k=only?only.kinds[i]:name==='自适应'?nextSkill(w):['英选中','中选英'].includes(name)?'词义认读':name
 const q=prompt4(r,i,k,!!only)
 if(!q)return
 if(q.kind==='词义认读'&&name!=='自适应')q.reverse=name==='中选英'
 q.stage=q.kind===k&&name!=='自适应'?name:q.kind
 q.study=r.newIds.includes(i)||!w.seen
 block.push(q)
 })
 }
 r.queue.push(...(p.flow==='mix'?mix(block):block))
 }
 if(!r.queue.length&&!r.newIds.length)throw Error('没有可执行的阶段。拼读需要已核对的拆音。')
 if(r.queue.length+r.newIds.length>200)throw Error('计划超过 200 项，请减少词数、题量或轮次。')
 r.total=r.queue.length+r.newIds.length
 return r
}
function fromPool5(p,all){
 const rows=selectWords5(p,all)
 return compile5(p,{rows,pool:mix(all).slice(0,120).map(({word,id,meaning,info})=>({word,id,meaning,info:{pos:info?.pos,ipa:info?.ipa}}))})
}
function start5(r){
 if(page!==10)return
 if($('dialog').open)$('dialog').close()
 meter(true);browsing=false;select5=false;picks5.clear();paint4(r)
}
async function begin4(mode,only){
 try{
 const p={...rule5(),mode}
 if(only)return start5(compile5(p,only,true))
 if(!scope4.some(x=>x[0]===mode))return start5(fromPool5(p,await pool5()))
 const data=await api('folio?mode='+mode+'&size='+p.size+'&order='+p.order)
 if(!data.rows.length&&mode==='mix')return configure5('all')
 start5(compile5(p,data))
 }catch(e){toast(e.message)}
}
function route5(r){
 const a=[]
 for(const q of r.queue){const k=q.stage||q.kind;if(a.at(-1)?.k===k)a.at(-1).n++;else a.push({k,n:1})}
 return [r.phase==='deal'?'初识 × '+r.newIds.length:'',...a.map(x=>x.k+' × '+x.n)].filter(Boolean).join(' → ')
}
async function nightAction(a,v,b){
 const d=$('dialog'),r=readRound()
 if(a==='nxRoute')return configure5(v)
 if(a==='nxSelect'){select5=!select5;picks5.clear();return go(10)}
 if(a==='nxPicked'||a==='nxSingle'){
 const ids=a==='nxPicked'?[...picks5.keys()]:[ledger[+v].id]
 if(!ids.length)return toast('请先选择单词')
 return configure5('picked',ids)
 }
 if(a==='nxLaunch'){if(!r)start5(preview5);return}
 if(a==='nxEdit')return render5()
 if(a==='nxHand'){stopSound();r.hand=+v;return paint4(r)}
 if(a==='nxKey'){
 const x=$('#transcript')
 if(!x||x.disabled)return
 if(v==='enter')return $('[data-a=fxCheck]').click()
 x.value=v==='back'?x.value.slice(0,-1):(x.value+v).slice(0,64)
 x.dispatchEvent(new Event('input',{bubbles:true}));x.focus();return
 }
 if(a==='nxMute'){ls.chime5=ls.chime5==='yes'?'no':'yes';b.textContent=ls.chime5==='yes'?'音效开':'音效关';return}
 if(a==='nxUnknown')return folioAction('fxUnknown','',b)
 const list=profiles5()
 if(a==='nxLoad'){draft5=list[+v].value;return render5()}
 if(!parse5())return
 const p=draft5
 if(a==='nxPreset'){p.modes=[...Object.values(presets5)[+v]];p.counts={};return render5()}
 if(a==='nxUp'){const n=p.modes.indexOf(v);if(n>0&&p.modes[n-1]!=='初识'){p.modes.splice(n,1);p.modes.splice(n-1,0,v)}return render5()}
 if(a==='nxDrop'||a==='nxStore'){
 if(a==='nxStore'){
 const name=$('#profile5').value.trim()
 if(!name)return $('#planMsg').textContent='先写下方案名'
 list.push({name,value:p})
 }else list.splice(+v,1)
 ls.setItem(folioKey()+'profiles',JSON.stringify(list));return render5()
 }
 try{
 preview5=fromPool5(p,cache5)
 if(a==='fxSave'){ls.setItem(folioKey(),JSON.stringify(p));d.close();return go(10)}
 const z=preview5,words=[...new Set([...z.newIds,...z.queue.map(q=>q.i)])].map(i=>z.words[i]),n=words.filter(w=>!w.seen).length
 d.innerHTML='<section class=planner5>'+stampLabel('ITINERARY　/　本轮预览')+'<h2>新词 '+n+'　复习 '+(words.length-n)+'　共 '+z.total+' 项</h2><p>'+words.map(w=>E(w.word)).join('　·　')+'</p><p>'+route5(z)+'</p><p>每日目标　新词 '+p.goal+' / 复习 '+p.review+(p.minutes?'　·　本轮 '+p.minutes+' 分钟':'')+'</p><small>缺少可区分选项时改为输入。错题会根据间隔增补复测，最多 240 项。</small>'+split(btn('← 调整','nxEdit')+btn('开始学习 →','nxLaunch','primary'))+'</section>'
 }catch(e){$('#planMsg').textContent=e.message}
}
