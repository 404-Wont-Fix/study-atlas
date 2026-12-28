'use strict'
const $=s=>document.querySelector(s),root=$('#root'),ls=localStorage,standard=location.hostname==='study.tianjiaji.top'?'https://api-study.tianjiaji.top':'https://api-study-atlas.pages.dev',names=['学习概览','试卷中心','答题记录','错题本','知识点','学习统计','学科档案','系统设置','专注答题','答题结果']
const paths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5','M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5M12 7v5l4 2','M5 3h14v18l-7-5-7 5zM10 8l4 4m0-4-4 4','M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5','M4 20V10m8 10V4m8 16v-6','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14','M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-7 2v4','M21 12a9 9 0 1 1-9-9 9 9 0 0 0 9 9z','M21 11a9 9 0 1 0-2 7M21 4v7h-7','M4 12h16m-7-7 7 7-7 7','M4 12l5 5L20 6']
const icon=i=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>',logo='<div class="logo"><i>'+icon(6)+'</i><span>拾页<small>STUDY ATLAS</small></span></div>'

const E=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),btn=(label,a,cls='',extra='')=>'<button type=button data-a="'+E(a)+'" class="'+cls+'" '+extra+'>'+label+'</button>',card=(s,c='')=>'<section class="card '+c+'">'+s+'</section>',row=s=>'<div class=row>'+s+'</div>',split=s=>'<div class=split>'+s+'</div>',tag=(s,c='')=>'<span class="pill'+(c?' '+c:'')+'">'+E(s)+'</span>',empty=(s='暂无记录',i=6)=>'<div class=empty><div class=tile>'+icon(i)+'</div>'+s+'</div>',bar=n=>'<div class=bar><i style="width:'+n+'%"></i></div>',pct=(n,d)=>d?Math.round(n/d*100)+'%':'—',sum=(a,k)=>a.reduce((s,x)=>s+x[k],0),time=n=>[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':'),date=x=>new Date(x.replace(' ','T')+'Z').toLocaleString('zh-CN',{hour12:false}),choose=(id,list,v)=>'<select aria-label="'+E(list[0]?.[1])+'" id="'+id+'">'+list.map(([k,t])=>'<option value="'+E(k)+'" '+(v==k?'selected':'')+'>'+E(t)+'</option>').join('')+'</select>'
let base=standard,prefix=location.origin+'|owner|',H,page=0,sub='',cache={},drafts=[],D,P,db,token='',timer,toastTimer,release,busy=false,filter='',kind='',query='',day='',currentId,stamp=0,epoch=0
function toast(s){let t=$('#toast');t.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.textContent='',4200)}
function theme(){document.documentElement.classList.toggle('dark',ls.theme==='dark'||(!ls.theme||ls.theme==='auto')&&matchMedia('(prefers-color-scheme: dark)').matches)}
theme();matchMedia('(prefers-color-scheme: dark)').onchange=theme
const linkKey='study.connection.v1'
function remember(cfg){
return new Promise((ok,no)=>{let tx=db.transaction('data',cfg===undefined?'readonly':'readwrite'),st=tx.objectStore('data'),r=cfg===undefined?st.get(linkKey):cfg?st.put(cfg,linkKey):st.delete(linkKey)
tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(Error('连接信息未保存，请检查浏览器存储'))})}
function normalize(raw){
let u=new URL(raw.trim())
if(u.protocol!=='https:'||u.search||u.hash||u.username||u.password||!['/','/api','/api/'].includes(u.pathname)||u.hostname==='api.cloudflare.com')throw Error('请填写自己的 HTTPS API 根地址')
return u.origin}
function activate(cfg){base=normalize(cfg.url);token=cfg.token;prefix=(base===standard?'https://study-atlas.pages.dev':base)+'|owner|'}
async function request(url,key,path,data){
if(!/^sy1_[a-f0-9]{64}$/.test(key))throw Error('请输入以 sy1_ 开头的拾页 Token，勿填 Cloudflare 管理令牌')
let res
try{res=await fetch(url+'/api/'+path,{method:data?'POST':'GET',credentials:'omit',headers:{...(data?{'Content-Type':'application/json'}:{}),Authorization:'Bearer '+key},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000),redirect:'error',referrerPolicy:'no-referrer'})}catch{throw Error('无法连接 API，请检查网络、地址及允许的来源')}
let val=await res.json().catch(()=>({error:'数据源未返回有效 JSON'}))
if(!res.ok||val.error)throw Object.assign(Error(val.error||'请求失败'),{status:res.status,code:val.code})
return val}
async function api(path,data){try{return await request(base,token,path,data)}catch(e){if(e.status===401)connect(e.message);throw e}}

function connect(msg=''){
if(typeof scratchDiscard==='function')scratchDiscard()
$('dialog').close();stop();H=null;cache={};page=0;epoch++;reset();sub=''
root.innerHTML='<div class=auth><section class="card box"><div class="cover f1">'+spine+brand+'<div class=coverart>'+motif('ds',1)+motif('math',2)+'</div><div><small class=mono>PERSONAL EDITION　/　01</small><h1>个人学习手册</h1></div></div><form id=connect><h2>连接学习数据</h2><p class=muted>验证后保存在本机，下次自动连接。</p><label>API URL<input id=source required type=url value="'+E(base)+'" autocomplete=off></label><label>应用 Token<input id=pass required type=password autocomplete=off placeholder="sy1_ 开头的拾页 Token"></label><p id=hint>'+E(msg)+'</p><button class=primary>验证并保存 '+icon(10)+'</button><p><small>仅限自己的设备。请勿填写 Cloudflare API Token。</small></p>'+ (token?btn('返回已保存的连接','retry')+btn('清除本机连接','logout'):'')+'<a href="/ai/" target="_blank" rel=noopener>AI 使用目录 ↗</a></form></section></div>'
}
document.onsubmit=e=>{e.preventDefault();if(e.target.id!=='connect')return;run(async()=>{const b=$('#connect .primary');b.disabled=true;$('#hint').textContent='正在验证…'
try{let url=normalize($('#source').value),key=$('#pass').value.trim()
if(url!==standard&&!confirm('只向你自己控制的服务发送 Token。确认连接 '+url+' ？')){$('#hint').textContent='已取消';return}
let h=await request(url,key,'home')
if(h.meta?.[0]?.version!=='1.0'||!Array.isArray(h.subjects))throw Error('协议不匹配')
let cfg={url,token:key};await remember(cfg);activate(cfg);ls.removeItem('api');await home(h)
}catch(e){if($('#hint'))$('#hint').textContent=e.message;else throw e}finally{b.disabled=false}})}
function run(fn){Promise.resolve().then(fn).catch(e=>{toast(e.message);if($('#view .inline-wait'))$('#view').innerHTML=card(E(e.message)+btn('重新加载','refresh'))})}
function local(op,key='',val){return new Promise((resolve,reject)=>{let tx=db.transaction('data','readwrite'),st=tx.objectStore('data'),r=op==='put'?st.put(val,prefix+key):op==='getAll'?st.getAll(IDBKeyRange.bound(prefix+key,prefix+key+'\uffff')):st[op](prefix+key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(Error('本机存储失败，请检查可用空间'))})}
async function home(initial,resume=false){
cache={};H=initial||await api('home')
if(H.meta[0]?.version!=='1.0')throw Error('协议版本不兼容')
while(H.papers.length>100&&H.papers.length%100===1){H.papers.pop();let next=await api('home?offset='+H.papers.length);H.papers.push(...next.papers);if(next.papers.length<101)break}
flushStudy();stamp=Date.now();if(resume&&await resumeDesk())return;await go(page===8?1:page)
}
const selected=a=>a.filter(x=>!sub||x.s===sub),subject=s=>H.subjects.find(x=>x.s===s)?.name||s,ds=p=>drafts.find(x=>x.p===p.p&&x.v===p.v),count=p=>H.counts.find(x=>x.p===p.p&&x.v===p.v),complete=r=>(r.x.length&&r.x.every(v=>v.trim()))||r.c==='unknown',progress=d=>d.answers.filter(complete).length
const mark='<svg width="43" height="44" viewBox="0 0 44 44" aria-hidden="true"><path fill="#fc542e" d="M3 11 29 2v31L3 42z"/><path fill="#ff9678" d="m9 8 30 4v29L9 37z"/><path fill="#ff542e" d="M9 8h22l10 10v19H9z"/><path fill="#972e1e" d="M31 8v10h10z"/><path stroke="#fff8dd" stroke-width="2.6" d="M15 19h10m-10 6h19m-19 6h12"/></svg>'
const brand='<div class=brand>'+mark+'拾页<span>STUDY<br>ATLAS</span></div>'

const dateNow=new Date(),folio=()=>'<div class=folio><b>'+String(dateNow.getMonth()+1).padStart(2,'0')+' / '+String(dateNow.getDate()).padStart(2,'0')+'</b>　星期'+'日一二三四五六'[dateNow.getDay()]+'</div>'
const motif=(s,i)=>{
let k=({en:0,ds:1,math:2,cs:3})[s]??4
let paths=[
'<text x="8" y="76" font-family="Georgia,serif" font-size="83" font-style="italic" fill="currentColor">Aa</text><path d="M9 83Q52 74 104 85" stroke-width="3" fill="none" stroke="currentColor"/><path d="m91 17 6 7 13-19" stroke="currentColor" stroke-width="4" fill="none"/>',
'<g stroke="currentColor" stroke-width="3" fill="none"><path d="M54 15 23 49 9 82M23 49l21 32m10-66 34 34 20 31M88 49 74 80"/><circle cx="54" cy="15" r="11" fill="currentColor"/><circle cx="23" cy="49" r="10" fill="var(--folder)"/><circle cx="88" cy="49" r="10" fill="currentColor"/><circle cx="9" cy="82" r="7" fill="currentColor"/><circle cx="44" cy="82" r="8" fill="var(--folder)"/><circle cx="74" cy="82" r="8" fill="var(--folder)"/><circle cx="108" cy="82" r="7" fill="currentColor"/></g>',
'<g fill="none" stroke="currentColor"><path d="M4 54H114l-7-5m7 5-7 5M32 94V7l-5 6m5-6 5 6" stroke-width="2"/><path d="M2 77Q19 93 38 52T78 42 115 23" stroke-width="4"/><path d="M48 34v19m8-28v29m8-30v30m8-22v22m8-10v10" stroke-width="3" opacity=".6"/></g><circle cx="61" cy="23" r="5" fill="currentColor"/>',
'<g transform="rotate(-8 60 52)" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="9" y="10" width="98" height="66" rx="9" fill="currentColor"/><rect x="9" y="5" width="98" height="65" rx="9" fill="var(--folder)"/><path d="M9 21h97M26 32l13 11-13 10m21 0h22M57 76v12m-24 0h49" fill="none"/><circle cx="20" cy="13" r="1.5"/><circle cx="28" cy="13" r="1.5"/></g>'
]
return '<svg class=motif viewBox="0 0 120 100" aria-hidden="true">'+(k===4?'<g stroke="currentColor" fill="none" stroke-width="3"><path d="M15 22Q38 12 58 26Q80 12 103 22V82Q81 72 58 87Q36 72 15 82Z M58 26V87 M75 18V52L82 45L89 51V18"/></g>':paths[k])+'</svg>'}
const clipArt='<svg class=clip viewBox="0 0 52 96" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M38 35V20C38-2 9-2 9 20v52c0 25 35 25 35 0V32c0-17-23-17-23 0v36c0 8 11 8 11 0V40" stroke="#24201e36" stroke-width="6" transform="translate(1 2)"/><path d="M38 35V20C38-2 9-2 9 20v52c0 25 35 25 35 0V32c0-17-23-17-23 0v36c0 8 11 8 11 0V40" stroke="#ec4c2c" stroke-width="4"/></svg>'
const spine='<div class=spine></div>'
function folder(s,i){
let ps=H.papers.filter(x=>x.s===s.s),n=ps.filter(x=>!count(x)||ds(x)).length
return btn('<small>NO. '+String(i+1).padStart(2,'0')+'</small><b>'+E(s.name)+'</b><span>'+(n?n+' 套待完成':ps.length?'已完成 '+ps.length+' 套':'尚未发卷')+'</span>'+motif(s.s,i),'subject:'+i,'folder f'+i%4+(sub===s.s?' picked':''),'aria-pressed="'+(sub===s.s)+'"')
}
let noteText='';let reqKind='综合复习',reqCount='10',reqSub='',reqNum='1'
function slip(){
return '<section class=slip>'+clipArt+'<small class=mono>REQUEST　/　01</small><h2>出卷便笺</h2>'+routePicker()+'<label>学科 '+choose('reqSub',H.subjects.map(x=>[x.s,x.name]),sub||reqSub)+'</label><label>训练方向 '+choose('reqKind',['综合复习','填空练习','混合题型','专项强化','错题复测','阶段测验'].map(x=>[x,x]),reqKind)+'</label><label>数量 '+row(choose('reqNum',[1,2,3,4,5].map(x=>[x,x+' 套']),reqNum)+choose('reqCount',[5,8,10,15,20,30,50,80,100,150,200,300,400].map(x=>[x,x+' 题 / 套']),reqCount))+'</label><textarea id=scope rows=2 maxlength=1200 placeholder="补充范围，例如只考前两课，不加新词">'+E(noteText)+'</textarea>'+btn('复制出卷指令 '+icon(10),'request','primary')+'<small id=slipHelp>'+slipHelp()+'</small></section>'
}
function paperCard(p){
let d=ds(p),c=count(p),i=H.subjects.findIndex(x=>x.s===p.s)
return '<article class="paper f'+i%4+'">'+split('<b>'+E(subject(p.s))+'</b><small>'+E(p.p)+'　v'+p.v+'</small>')+'<h3>'+E(p.title)+'</h3><small>'+E(p.type)+'　/　'+p.n+' 题　/　'+p.total+' 分<br>'+date(p.created)+'</small>'+rich(p.note)+(d?bar(progress(d)*100/p.n):'')+'<div class=tear>'+split('<small>'+(d?(d.pending?'等待重试':'已答 '+progress(d)+' / '+p.n):c?'已完成 · '+c.times+' 次':'待完成')+'</small>'+row(btn(trash+'删除','remove:'+H.papers.indexOf(p),'removePaper')+(c?btn('历史','past:'+p.p,'link'):'')+btn(d?'继续答题':c?'再做一次':'开始答题','start:'+p.p,'primary')))+'</div></article>'}

async function go(n){
 document.documentElement.classList.remove('sheetOpen')
 if(n!==8&&window.MathPad)MathPad.close({silent:true})
 document.querySelector('.exam')?.classList.remove('sheetOn')
 if(n!==page){stopSound();meter(true)}
 if(n===10&&!english()){n=6;noEnglish()}
 if(n!==8)stop()
 if(page===8&&n!==8&&typeof scratchDiscard==='function')scratchDiscard()
 page=n;++renderId;clearTimeout(searchTimer)
 let seq=++epoch
 drafts=(await local('getAll','d:')).sort((a,b)=>b.updated-a.updated)
 if(seq!==epoch)return
 const prev=$('#view'),keep=prev?.innerHTML||'',keepY=prev?.scrollTop||0
 shell()
 if(seq!==epoch)return
 const view=$('#view'),ws=view?.closest('.workspace')
 if(!view)return
 if(keep){view.innerHTML=keep;view.scrollTop=keepY}
 if(ws)ws.classList.add('loading')
 let timer
 try{
  const fn=[dashboard,papers,historyView,errors,mastery,stats,teaching,settings,exam,result,wordDesk,studyTools,calendar][n]
  const html=await Promise.race([fn(),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('页面加载时间过长，请重试')),12000)})])
  if(seq!==epoch)return
  view.innerHTML=html
  view.scrollTop=0
  renderRich()
  if(n===8){tick();previewAllBlanks(view);if(D)maybeAutoRead(D.index)}
  if(n===10){focusGap();resumeFocus()}
  $('.indexRail .here')?.scrollIntoView({inline:'nearest',block:'nearest'})
 }catch(e){
  if(seq!==epoch)return
  view.innerHTML=card(E(e.message||'页面加载失败')+row(btn('重新加载','refresh','primary')+btn('回到学习桌','nav:0')))
  toast(e.message||'页面加载失败')
 }finally{
  clearTimeout(timer)
  if(seq===epoch)ws?.classList.remove('loading')
 }
}
function metric(t,n,i,b){return card(row('<div class=tile style="background:var(--'+b+')">'+icon(i)+'</div><div><small>'+t+'</small><strong>'+n+'</strong></div>'),'metric')}
function record(a){return '<div class="split line"><div><b>'+E(a.title)+'</b><br><small>'+E(a.p)+' · v'+a.v+' · '+date(a.created)+' · '+time(a.seconds)+'</small></div>'+row('<b>'+a.score+' / '+a.total+'</b>'+btn('查看结果','result:'+a.id))+'</div>'}
function search(hint){return '<input id=query placeholder="'+hint+'" value="'+E(query)+'">'}
let md,loading,katexLoading
const rich=s=>s?'<div class=rich data-md="'+E(s)+'">'+E(s)+'</div>':''
function script(path){return new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/'+path;s.onload=ok;s.onerror=no;document.head.append(s)})}
function localScript(src){return new Promise((ok,no)=>{let s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function libs(){
let css=document.createElement('link');css.rel='stylesheet';css.href='/vendor/katex/katex.min.css?v=8400';document.head.append(css)
await Promise.allSettled([localScript('/vendor/katex/katex.min.js?v=8400'),script('markdown-it@14.1.1/dist/markdown-it.min.js'),script('@highlightjs/cdn-assets@11.11.1/highlight.min.js')])
if(!window.markdownit)throw Error('富文本加载失败，已保留原文')
md=window.markdownit({html:false,breaks:true,linkify:false});md.disable(['image','link','autolink'])
md.renderer.rules.fence=(ts,i)=>{let {info,content}=ts[i],lang=info.trim().split(/\s/)[0]||'text';if(lang==='mermaid')return '<figure class=mdFigure><div class=mermaidBlock>'+E(content)+'</div></figure>';return '<pre>'+split(E(lang)+btn('复制','copy'))+'<code>'+(window.hljs&&hljs.getLanguage(lang)?hljs.highlight(content,{language:lang,ignoreIllegals:true}).value:E(content))+'</code></pre>'}
md.inline.ruler.before('escape','formula',(s,silent)=>{
let start=s.pos;if(s.src[start]!=='$')return false
let block=s.src[start+1]==='$',del=block?'$$':'$',i=start+del.length,end=s.src.indexOf(del,i)
while(end>0&&s.src[end-1]==='\\')end=s.src.indexOf(del,end+del.length)
if(end<=i||(!block&&(/\s/.test(s.src[i])||/\s/.test(s.src[end-1])||/\d/.test(s.src[end+1]||''))))return false
if(!silent){let token=s.push('math','',0);token.content=s.src.slice(i,end);token.block=block}
s.pos=end+del.length;return true})
md.renderer.rules.math=(ts,i)=>{try{return katex.renderToString(ts[i].content,{displayMode:ts[i].block,trust:false,maxExpand:200,maxSize:12,throwOnError:true})}catch{return '<code>'+E(ts[i].content)+'</code>'}}
}
async function renderRich(scope=document){if(scope===document){setupSlip();if(!$('.numberPane'))setupNumberScroll()}if(scope.querySelector('[data-md]')){try{await(loading??=libs());scope.querySelectorAll('[data-md]').forEach(el=>{el.innerHTML=md.render(el.dataset.md);el.removeAttribute('data-md')})}catch(e){toast(e.message)}}const graphs=scope.querySelectorAll('.mermaidBlock:not([data-done])');if(graphs.length){try{await renderMermaid(graphs)}catch(e){toast(e.message)}}}
let mermaidLib,mermaidSeq=0,mermaidChain=Promise.resolve()
function renderMermaid(nodes){
 return mermaidChain=mermaidChain.then(()=>renderMermaidNow(nodes)).catch(()=>{})
}
async function renderMermaidNow(nodes){
 if(!mermaidLib){
  await script('mermaid@11.4.1/dist/mermaid.min.js')
  if(!window.mermaid)throw Error('图表库加载失败，已保留原文')
  mermaidLib=window.mermaid
  mermaidLib.initialize({startOnLoad:false,securityLevel:'strict',suppressErrorRendering:true,theme:document.documentElement.classList.contains('dark')?'dark':'default',fontFamily:'inherit',flowchart:{htmlLabels:false,curve:'basis'},sequence:{useMaxWidth:true},gantt:{useMaxWidth:true}})
 }
 for(const el of nodes){
  if(el.dataset.done||!el.isConnected)continue
  el.dataset.done='1'
  const src=(el.textContent||'').trim()
  if(!src)continue
  try{
   const {svg}=await mermaidLib.render('mmd-'+(++mermaidSeq),src)
   el.innerHTML=svg
   el.classList.add('mdRendered')
  }catch(err){
   el.classList.add('mdFailed')
   el.innerHTML='<div class=mdError>图表渲染失败，已保留原始描述</div><pre class=mdRaw><code>'+E(src)+'</code></pre>'
  }
 }
}
let startAt,elapsed
function stop(){clearInterval(timer);if(release){release();release=null}}
function seconds(){meter();return elapsed}
function tick(){clearInterval(timer);timer=setInterval(()=>{
 if(!$('#clock')||D.pending)return
 if(!document.hidden&&Date.now()-lastActive<60000){const ai=activeIndex();D.times=D.times||{};D.times[ai]=(D.times[ai]||0)+1;heatNumber()}
 const s=seconds();$('#clock').textContent=time(s);const m=$('#mClock');if(m)m.textContent=time(s);if(s-D.seconds>=10)run(save)
},1000)}
async function save(){if(!D.pending)D.seconds=seconds();D.updated=Date.now();let badge=$('#saved');if(badge)badge.textContent='保存中…';await local('put','d:'+D.p+':'+D.v+':'+D.id,D);if(badge)badge.textContent='✓ 已存本机'}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page===8&&release&&!D.pending)run(save)})
function activeIndex(){
 if(!D||!P)return 0
 if(D.mode!=='all')return D.index
 const view=$('#view');if(!view)return D.index
 const top=view.getBoundingClientRect().top
 const cur=[...document.querySelectorAll('#view .question')].find(x=>x.getBoundingClientRect().bottom>top+40)
 return cur?+cur.id.slice(1):D.index
}
function averageTime(){const a=Object.values(D?.times||{}).filter(x=>x>0);return a.length?a.reduce((s,x)=>s+x,0)/a.length:0}
function heatNumber(){
 const box=$('.exam .numbers');if(!box)return
 const avg=averageTime()
 for(let i=0;i<box.children.length;i++){
  const b=box.children[i],t=D?.times?.[i]||0
  b.title=t?('耗时 '+t+' 秒'):'未作答'
  b.classList.toggle('hot',t>Math.max(60,avg*1.8))
 }
}
function focusStats(){
 const active=page===8&&D&&!D.pending?seconds():Number(D?.seconds||0)
 const paused=Math.max(0,Math.round(D?.paused||0))
 const leaves=Math.max(0,D?.leaves||0)
 const wall=active+paused
 const ratio=wall?active/wall:1
 return {active,paused,leaves,score:Math.max(0,Math.min(100,Math.round(ratio*100)-leaves*2))}
}
function markAway(){if(page!==8||!D||D.pending||D.away)return;D.away=true;D.focusAt=Date.now();D.leaves=(D.leaves||0)+1;run(save)}
function markBack(){if(page!==8||!D||!D.away)return;D.away=false;if(D.focusAt){D.paused=(D.paused||0)+Math.max(0,Math.round((Date.now()-D.focusAt)/1000));delete D.focusAt}run(save)}
addEventListener('visibilitychange',()=>document.hidden?markAway():markBack())
addEventListener('blur',markAway)
addEventListener('focus',markBack)
async function start(p,previous=null){
let a=H.papers.find(x=>x.p===p),key='p:'+p+':'+a.v
if(release)stop()
await new Promise((ok,no)=>navigator.locks.request(prefix+key,{ifAvailable:true},lock=>{if(!lock)return no(Error('此试卷正在另一标签页作答'));return new Promise(r=>{release=r;ok()})}).catch(no))
try{
P=await local('get',key);if(!P){P=await api('paper?p='+p+'&v='+a.v);await local('put',key,P)}
drafts=await local('getAll','d:')
if(previous){
 const draft=drafts.find(d=>d.id===previous.id&&d.p===p&&d.v===a.v)
 if(!draft)throw Error('未找到原草稿')
 if(Number.isInteger(previous.index)&&previous.index>=0&&previous.index<P.q.length)draft.index=previous.index
 if(['one','all'].includes(previous.mode))draft.mode=previous.mode
 D=draft
}else D=ds(a)||{schema:'1.0',p,s:a.s,v:a.v,id:crypto.randomUUID(),seconds:0,index:0,mode:ls.mode||'one',answers:P.q.map(q=>({id:q.id,x:[],c:'unmarked',flag:false}))}
if(typeof scratchPrepare==='function')scratchPrepare(D.id)
D.leaves=D.leaves||0;D.paused=D.paused||0;D.times=D.times||{};D.away=false;delete D.focusAt
elapsed=D.seconds;tickAt=lastActive=Date.now();await save();await go(8)
}catch(e){stop();throw e}}
const types={single:'单选题',multi:'多选题',tf:'判断题',fill:'填空题'}
function question(i){
 const q=P.q[i],r=D.answers[i],disabled=D.pending?'disabled':''
 const header=split(row('<b class=serial6>'+String(i+1).padStart(2,'0')+'</b>'+tag(types[q.t])+'<small>'+q.pts+' 分</small>'+readBtn6(i,'stem','题干',q.stem))+btn(r.flag?'★ 待检查':'☆ 待检查','flag:'+i,r.flag?'active':'',disabled))
 const material=q.g?'<div class=material>'+readBtn6(i,'passage','材料',P.groups[q.g])+rich(P.groups[q.g])+'</div>':''
 const field=q.t==='fill'?fillFields(q,r,i,disabled):Object.entries(q.o||{}).map(([k,v])=>'<div class=choice6><label class=option><input '+disabled+' type='+(q.t==='multi'?'checkbox':'radio')+' name="opt'+i+'" data-i="'+i+'" value="'+E(k)+'" '+(r.x.includes(k)?'checked':'')+'><b>'+E(k)+'</b>'+rich(v)+'</label>'+readBtn6(i,k,k,v)+'</div>').join('')
 return '<section class="card question" id="q'+i+'"'+(i===D.index?' data-now':'')+'>'+header+material+'<div class=stem6>'+rich(q.stem)+'</div>'+field+'<footer>'+row(btn('这道题我不会','unknown:'+i,r.c==='unknown'?'active':'',disabled)+btn('有印象，是猜的','guessed:'+i,r.c==='guessed'?'active':'',disabled)+btn('清空','clear:'+i,'link',disabled))+'</footer>'+uncertain(q,r,i,disabled)+'</section>'
}
function numbers(){return D.answers.map(numberButton).join('')}
function numberButton(r,i){
 const t=D.times?.[i]||0,avg=averageTime()
 const todo=!r.x.length&&r.c==='unmarked'?'todo ':''
 const guess=r.c==='guessed'?'guess ':''
 const skip=r.c==='unknown'?'skip ':''
 const hot=t>Math.max(60,avg*1.8)?'hot ':''
 const cls=((complete(r)?'active ':'')+(i===D.index?'now ':'')+todo+guess+skip+hot).trim()
 const label=(i+1)+(r.c==='unknown'?' ×':r.c==='guessed'?' ?':r.x.some(v=>!String(v).trim())?' …':r.x.length?' ✓':'')+(r.flag?'★':'')
 return btn(label,'jump:'+i,cls,'title="'+(t?('耗时 '+t+' 秒'):'未作答')+'"')
}
function repaint(i,anchor){
 endExamSound6()
 const view=$('#view'),q=i!=null?$('#q'+i):null
 const y=view?view.scrollTop:0
 let mark='',top=0
 if(anchor&&anchor.isConnected){
  const input=anchor.querySelector('input[data-i]')
  if(input)mark='opt:'+input.value
  else if(anchor.dataset.a)mark='a:'+anchor.dataset.a+(anchor.dataset.key?'|'+anchor.dataset.key:'')
  top=anchor.getBoundingClientRect().top
 }
 if(i!=null){D.index=i;if(q)q.outerHTML=question(i)}
 const nq=i!=null?$('#q'+i):null
 if(view&&nq){
  const find=()=>{
   if(!mark)return null
   if(mark.startsWith('opt:')){
    const val=mark.slice(4)
    for(const x of nq.querySelectorAll('input[data-i]'))if(x.value===val)return x.closest('.option')
    return null
   }
   const spec=mark.slice(2).split('|')
   return nq.querySelector('[data-a="'+spec[0]+'"]'+(spec[1]?'[data-key="'+spec[1]+'"]':''))
  }
  const keep=()=>{
   if(!view||!nq||!nq.isConnected)return
   const na=find()
   if(na)view.scrollTop+=na.getBoundingClientRect().top-top
   else view.scrollTop=y
  }
  view.scrollTop=y
  keep()
  const rich=renderRich(nq)
  if(rich&&rich.then)rich.then(()=>{keep();requestAnimationFrame(keep)})
 }else if(view)view.scrollTop=y
 refreshNumber(i)
 $('#progress').textContent='已答 '+progress(D)+' / '+P.q.length
 const mp=$('#mProgress');if(mp)mp.textContent='已答 '+progress(D)+' / '+P.q.length
 const mb=$('#mBar');if(mb)mb.style.width=(progress(D)*100/P.q.length)+'%'
 const mc=$('#mCardCount');if(mc)mc.textContent=progress(D)+'/'+P.q.length
 $('#bar').innerHTML=bar(progress(D)*100/P.q.length)
 if(nq){
  document.querySelectorAll('#view .question[data-now]').forEach(x=>x.removeAttribute('data-now'))
  nq.setAttribute('data-now','')
 }
 previewAllBlanks(nq||document);maybeAutoRead(D.index)
 run(save)
}
function examGo(i){
 if(page!==8||!P||!D||D.pending)return
 i=Math.max(0,Math.min(P.q.length-1,i))
 D.index=i
 if(window.MathPad)MathPad.onQuestionChange(i)
 return redrawExam(D.mode==='all')
}
function examStep(d){if(!D||!P)return;const i=activeIndex()+d;if(i<0)return toast('已经是第一题');if(i>=P.q.length)return toast('已经是最后一题');return examGo(i)}
function nextUnanswered(){
 if(!D||!P)return -1
 const n=P.q.length,base=activeIndex()
 for(let k=1;k<=n;k++){const i=(base+k)%n,r=D.answers[i];if(!r.x.length&&r.c==='unmarked')return i}
 return -1
}
function clickQ(i,a){$('#q'+i+' [data-a="'+a+':'+i+'"]')?.click()}
function selectOption(k){
 if(!D||!P||D.pending)return
 const i=activeIndex(),q=P.q[i]
 if(!q||q.t==='fill'||!q.o||!q.o[k])return
 const input=document.querySelector('#q'+i+' input[data-i="'+i+'"][value="'+k+'"]')
 if(!input)return
 if(q.t==='multi')input.checked=!input.checked;else input.checked=true
 input.dispatchEvent(new Event('change',{bubbles:true}))
}
function readRate(){const r=parseFloat(ls.getItem('readRate')||'1');return Number.isFinite(r)?Math.max(0.5,Math.min(1.6,r)):1}
function speakAny(text,rate){
 const t=String(text||'').replace(/\s+/g,' ').trim().slice(0,1200)
 if(!t)return false
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){toast('设备不支持语音合成');return false}
 try{
  stopSound()
  const u=new SpeechSynthesisUtterance(t),all=window.speechSynthesis.getVoices()||[]
  const en=/^[a-z0-9\s'.,!?;:()\-–—]+$/i.test(t)
  const v=en?all.find(x=>/^en[-_]/i.test(x.lang)):all.find(x=>/^(zh|cmn)/i.test(x.lang))
  if(v){u.voice=v;u.lang=v.lang}else u.lang=en?'en-US':'zh-CN'
  u.rate=rate||1
  window.speechSynthesis.speak(u)
  return true
 }catch{return false}
}
function readCurrent(){
 if(!D||!P)return
 const i=activeIndex()
 const sel=window.getSelection?.()
 const picked=sel&&sel.rangeCount&&!sel.isCollapsed?sel.toString().trim():''
 if(picked)return speakAny(picked,readRate())
 const eng=$('#q'+i+' [data-read="stem"]')
 if(eng){eng.click();return}
 const box=$('#q'+i+' .stem6 .rich'),txt=box?box.innerText.trim():''
 if(txt)speakAny(txt,readRate());else toast('这里没有可朗读的内容')
}
let autoReadIdx=null
function maybeAutoRead(i){
 if(ls.getItem('autoRead')!=='1')return
 if(i===autoReadIdx)return
 autoReadIdx=i
 const box=$('#q'+i+' .stem6 .rich'),txt=box?box.innerText.trim():''
 if(!txt)return
 setTimeout(()=>{if(page===8&&D&&D.index===i&&ls.getItem('autoRead')==='1')speakAny(txt,readRate())},260)
}
function readCtlHTML(){return btn('朗读 '+(ls.getItem('readRate')||'1')+'x','readRate','link')+btn(ls.getItem('autoRead')==='1'?'自动朗读：开':'自动朗读：关','autoRead','link')}
async function ensureKatex(){
 if(window.katex)return
 if(!katexLoading){
  let css=document.createElement('link');css.rel='stylesheet';css.href='/vendor/katex/katex.min.css?v=8400';document.head.append(css)
  katexLoading=localScript('/vendor/katex/katex.min.js?v=8400').catch(()=>{})
 }
 await katexLoading
}
async function renderTex(el,text){
 try{
  if(!window.katex)await ensureKatex()
  if(!window.katex)return
  el.innerHTML=window.katex.renderToString(text.replace(/^\$+|\$+$/g,''),{throwOnError:false,displayMode:false})
 }catch{}
}
function previewBlank(el){
 const slot=el.closest('label')?.querySelector('.blankPreview')
 if(!slot)return
 const text=el.value.trim()
 if(!/[\\^_$]/.test(text)){slot.innerHTML='';return}
 renderTex(slot,text)
}
function previewAllBlanks(scope=document){scope.querySelectorAll('.fillSet input[data-blank]').forEach(previewBlank)}
function riskIndices(){
 const rs=D.answers,idx=fn=>rs.map((r,i)=>({r,i})).filter(x=>fn(x.r)).map(x=>x.i)
 return {
  unanswered:idx(r=>!r.x.length&&r.c==='unmarked'),
  partial:idx(r=>r.x.some(v=>!String(v).trim())),
  guessedEmpty:idx(r=>r.c==='guessed'&&!r.x.length),
  flagged:idx(r=>!!r.flag)
 }
}
function focusCard(id){
 try{
  const f=JSON.parse(ls.getItem('focusStats')||'{}')[id]
  if(!f)return ''
  return card(stampLabel('FOCUS  /  专注度')+'<h2>'+f.score+' 分</h2>'+bar(f.score)+'<p>有效答题 '+time(f.active)+' · 暂停 '+time(f.paused)+' · 离开 '+f.leaves+' 次</p>','focusCard')
 }catch{return ''}
}
function modal(html){let el=$('dialog');el.innerHTML=html;el.showModal()}
function confirmSubmit(){
 const rs=D.answers,{unanswered,partial,guessedEmpty,flagged}=riskIndices(),f=focusStats()
 const stats=[['总题数',rs.length],['正常作答',rs.filter(r=>r.x.length&&r.c==='unmarked').length],['猜测作答',rs.filter(r=>r.x.length&&r.c==='guessed').length],['主动不会',rs.filter(r=>r.c==='unknown').length],['未作答',rs.length-progress(D)-partial.length],['待检查',rs.filter(r=>r.flag).length],['用时',time(D.pending?D.seconds:seconds())]]
 const box=(label,list)=>list.length?'<div class=riskRow><b>'+label+' '+list.length+'</b><div class=riskChips>'+list.slice(0,40).map(i=>btn(String(i+1),'risk:'+i,'riskChip')).join('')+(list.length>40?'<span>…</span>':'')+'</div></div>':''
 const risks=box('未作答',unanswered)+box('填空未填完',partial)+box('猜测未选·按漏答',guessedEmpty)+box('标记待检查',flagged)
 modal('<h2>确认交卷</h2>'+stats.map(([t,v])=>split(t+'<b>'+v+'</b>')).join('')+
  split('专注度 <b>'+f.score+' 分</b>')+'<small>有效答题 '+time(f.active)+' · 暂停 '+time(f.paused)+' · 离开 '+f.leaves+' 次</small>'+
  (risks?'<div class=riskBox>'+stampLabel('交卷自查 · 点击题号跳转')+risks+'</div>':'<p class=okCheck>✓ 没有未作答或待检查的题目</p>')+
  '<br>'+split(btn('返回检查','close')+btn('确认提交','send','primary'))+'<p id=problem></p>')
}
async function send(){
if(busy)return;busy=true;let b=$('[data-a=send]');b.disabled=true;b.textContent='提交中…'
try{
if(!D.pending){D.seconds=seconds();let {id,p,v,schema,seconds:duration,answers}=D;D.pending={id,p,v,schema,seconds:duration,days:D.days,times:answers.map((_,i)=>Math.max(0,Math.round(D.times?.[i]||0))),answers:answers.map(({pair,...r})=>({...r,c:r.c==='guessed'&&!r.x.length?'unmarked':r.c,...(r.x.length&&pair?.length===2?{pair}:{})}))}}
await save();let r=await api('attempt',D.pending);if(r.id!==D.id)throw Error('未收到有效回执')
try{const st=focusStats(),m=JSON.parse(ls.getItem('focusStats')||'{}');m[r.id]=st;ls.setItem('focusStats',JSON.stringify(m))}catch{}
await local('delete','d:'+D.p+':'+D.v+':'+D.id);if(typeof scratchDiscard==='function')scratchDiscard();$('dialog').close();stop();reset();currentId=r.id;page=9;cache={};await home()
}catch(e){$('dialog').close();if(page===8&&H){$('#view').innerHTML=exam();renderRich()}toast(e.message+' · '+(page===8?'草稿已保留':'请刷新记录'))}finally{busy=false}}
function answerStatus(r){return r.c==='unknown'?'主动不会':r.c==='guessed'?(r.earned?'猜对':'猜错'):r.chosen==='[]'?'漏答':r.earned?'正常答对':'正常答错'}
// 答题状态的中文显示名：界面上只说「正确 / 错误」，筛选值仍沿用后端约定的旧字符串
const statusLabel={正常答对:'正确',正常答错:'错误'}
// 状态标签：正确=绿色，错误=红色，猜对/猜错/不会/漏答保持中性色
const answerTag=r=>{const s=answerStatus(r);return tag(statusLabel[s]||s,s==='正常答对'?'ok':s==='正常答错'?'bad':'')}
function detail(q,r,i,groups){return card(split(answerTag(r)+'<small>第 '+(i+1)+' 题 · '+r.earned+' / '+q.pts+' 分 '+(r.flag?'★':'')+'</small>')+(q.g&&groups?rich(groups[q.g]):'')+rich(q.stem)+Object.entries(q.o||{}).map(([k,v])=>row('<b>'+E(k)+'</b>'+rich(v))).join('')+'<hr><b>你的答案 '+E(JSON.parse(r.chosen).map((x,i)=>q.t==='fill'?(i+1)+'. '+(x||'未填'):x).join('、')||'—')+'　标准答案 '+E(q.a.map((x,i)=>q.t==='fill'?(i+1)+'. '+x.join(' / '):x).join('、'))+'</b>'+(r.pair?'<p>曾在 '+E(JSON.parse(r.pair).join(' 和 '))+' 之间犹豫</p>':'')+rich(q.why)+'<small>'+E(q.tags.join(' · '))+'</small>')}
function task(t){return '<div class=line>'+split(E(t.k)+'<small>'+E(t.due)+' · '+E(t.p)+'</small>')+rich(t.advice)+'</div>'}

const prefIcon=(d,size=19)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const copyShape=prefIcon('M9 8h11v13H9zM5 16H3V3h11v2',16)
const swatch=(id,label)=>{
let layer='<span class="p-mini"><i></i><i></i><i></i><strong>Aa</strong><b></b><b></b><em></em></span>'
return btn('<span class="p-preview '+id+'">'+layer+(id==='auto'?layer:'')+'</span><span class=p-pick><i></i>'+label+'</span>','skin:'+id,'p-choice','aria-pressed="'+((ls.theme||'auto')===id)+'" aria-label="'+label+'"')}
const layoutOption=(id,label,subtext)=>btn('<span class="p-sheets '+id+'"><i></i>'+(id==='all'?'<i></i>':'')+'</span><span><b>'+label+'</b><small>'+subtext+'</small></span><i class=p-dot></i>','layout:'+id,'p-layout','aria-pressed="'+((ls.mode||'one')===id)+'" aria-label="'+label+'"')
function reflectPrefs(){
for(let [k,v] of [['skin',ls.theme||'auto'],['layout',ls.mode||'one']])document.querySelectorAll('[data-a^="'+k+':"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.a===k+':'+v)))
}
const plugGraphic='<svg class=p-plug width="84" height="59" viewBox="0 0 84 59" fill="none" aria-hidden="true"><g transform="rotate(-16 43 28)" stroke="#254885" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M0 22h13q8 0 8 8m41 0q0 8 8 8h14"/><path d="M15 22h9v16h-9zM61 22h8v16h-8z" fill="#89aaf3"/><rect x="20" y="17" width="18" height="26" rx="5" fill="#fffbef"/><rect x="48" y="17" width="15" height="26" rx="5" fill="#fffbef"/><path d="M38 25h6m-6 10h6M26 24v12m30-12v12M42 12l3-7m-9 7-3-4m10 40-2 6" /></g></svg>'
function source(){
return '<section class="p-panel p-ticket"><div class=p-ticket-top><div><small>STUDY ATLAS　/　API</small><h2>数据连接</h2></div>'+plugGraphic+'</div><div class=p-body><div class=p-field><label>API 地址</label>'+btn(copyShape+'复制','copyURL','p-text','aria-label="复制 API 地址"')+'<code>'+E(base)+'</code></div><div class=p-field><label>应用 Token</label>'+btn(copyShape+'复制','copyToken','p-text','aria-label="复制 Token"')+'<code>sy1_ •••• •••• •••• ••••</code></div><div class=p-live><span id=checkState role=status>'+(navigator.onLine?'已连接 · D1 '+E(H.meta[0].version):'当前离线')+'</span>'+btn(icon(9)+'测试连接','test','p-text')+'</div></div><div class=p-stub>'+btn('更换数据源','switch')+btn('管理连接 '+prefIcon('M6 9l6 6 6-6',15),'manage')+'</div></section>'
}
function vaultRows(total){
let open=drafts.filter(d=>!d.pending).length,pending=drafts.length-open
return '<div class=p-local>'+row(icon(1)+'<span>已缓存试卷</span><strong>'+total+' 份</strong>')+btn('清除缓存','clean','p-text',total?'':'disabled')+'</div><div class=p-local>'+row(icon(2)+'<span>作答草稿</span><strong>'+open+' 份</strong>')+'<small>待提交 '+pending+' 份</small></div>'+drafts.map(d=>{let p=H.papers.find(x=>x.p===d.p&&x.v===d.v);return '<div class=p-draft><span>'+E(p?.title||d.p)+' <small>v'+d.v+(d.pending?' · 待提交':' · '+progress(d)+' / '+d.answers.length+' 题')+'</small></span>'+(p?btn('继续作答 →','start:'+d.p,'p-text'):btn('导出旧稿','draft:'+d.id,'p-text'))+'</div>'}).join('')
}
async function settings(){
let cached=(await local('getAll','p:')).length
return '<div class=prefs><div class=examDoors><button data-lab=prefs7>学习计划与场景</button><button data-lab=ledger7>AI 用量与诊断</button><button data-lab=handoff7>GPT 教学衔接</button></div><button class="islandGate aiGate" data-lab=ai>'+Voyage.scene('ai')+'<span><b>发条工坊</b>智能学习 · 模型与预算</span><i>管理 ↗</i></button><section class="p-panel p-preferences"><div class=p-title><h2>学习偏好</h2><small>'+icon(11)+' 自动保存到本机</small></div><h3>界面主题</h3><div class=p-swatches>'+swatch('light','浅色')+swatch('dark','深色')+swatch('auto','跟随系统')+'</div><h3>默认答题方式</h3><div class=p-layouts>'+layoutOption('one','逐题模式','每次专注一道题')+layoutOption('all','整卷模式','每页 10 题，随时切换')+'</div><small>新试卷使用此设置，已有草稿保留上次的答题方式。</small></section>'+source()+audioPanel6()+aiPanel()+'<section class="p-panel p-storage"><div class=p-title><h2>本机与备份</h2>'+btn(prefIcon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',16)+'导出学习记录','backup','p-export')+'</div><div id=vault>'+vaultRows(cached)+'</div><small>清除试卷缓存会保留草稿。请勿在交卷前清除浏览器站点数据。</small></section><section class="p-panel p-links"><h2>使用手册</h2>'+btn(icon(6)+'如何让 AI 出卷 <span>→</span>','guide')+'<a target="_blank" rel=noopener href="/ai/">'+icon(4)+'AI 使用目录 <span>↗</span></a><a target="_blank" rel=noopener href="/README.md">'+icon(1)+'操作与部署文档 <span>↗</span></a><a href="/LICENSE" target="_blank" rel=noopener>原作者 404-Wont-Fix · MIT <span>↗</span></a></section></div>'
}

function download(obj){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.download='study-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function backup(){
 const {tables,version,data}=await api('backup-manifest')
 const out={backup_version:2,schema_version:'6.2',application_version:version,created_at:new Date().toISOString(),counts:{},data:{}}
 for(const t of tables){
  const a=out.data[t]=data[t];if(a.length<16){out.counts[t]=a.length;continue}
  while(true){
    let r
    try{r=await api('export?table='+t+'&offset='+a.length)}
    catch(e){if(e.status!==429)throw e;await new Promise(resolve=>setTimeout(resolve,61000));r=await api('export?table='+t+'&offset='+a.length)}
    a.push(...r);if(r.length<100)break
  }
  out.counts[t]=a.length
 }
 const payload=JSON.stringify(out.data)
 out.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))),x=>x.toString(16).padStart(2,'0')).join('')
 download(out)
}
const routeKey='atlas.ai.route'
const usesHTTP=()=>ls.getItem(routeKey)==='http'
function routePicker(){
 return '<div class=routePick role=group aria-label="AI 连接方式">'+['Cloudflare 插件','API 直连'].map((name,i)=>btn(name,'route:'+(i?'http':'plugin'),'','aria-pressed="'+(usesHTTP()===!!i)+'"')).join('')+'</div>'
}
function aiPanel(){
 return '<section class="p-panel aiBox">'+split('<h2>AI 接入方式</h2>'+stampLabel('CONNECT / 02'))+routePicker()+'<p id=routeHelp>'+routeText()+'</p>'+row(btn('管理 AI 密钥','keys')+'<a href="/ai/study-atlas/references/api.md" target="_blank" rel=noopener>API 文档 ↗</a>')+'</section>'
}
function routeText(){
 return usesHTTP()?'让支持 HTTPS 工具的 AI 使用独立密钥访问 '+E(base)+'/api/ai。请把密钥存入客户端的凭证管理器。':'使用已授权的 Cloudflare 应用访问 D1。无需生成 AI 密钥。'
}
function slipHelp(){return usesHTTP()?'发给已配置拾页密钥的 HTTP 客户端。':'发给已连接 Cloudflare 的 AI。'}
function guide(){
 modal('<h2>让 AI 发卷</h2><p>'+routeText()+'</p><p>在学习桌的出卷便笺中选择接入方式，填写要求，复制指令到已授权的对话。收到核验回执后刷新试卷夹。</p>'+row(btn('知道了','close')+'<a href="/ai/study-atlas/SKILL.md" target="_blank" rel=noopener>使用说明 ↗</a>'))
}
async function keyDialog(){
 const state=await api('ai-key')
 modal('<h2>AI 直连凭证</h2><p>接口根地址</p><pre>'+E(base)+'/api/ai</pre><p>'+(state.created?'已启用 · '+date(state.created):'尚未启用')+'</p><p>允许查看所有学科、试卷和作答，发布和修订试卷，维护档案、分类并重判。无法删除试卷、交卷或管理密钥。只有一把有效密钥，切换接入方式不会自动撤销。</p>'+row(btn('关闭','close')+btn(state.created?'重新生成':'生成 AI 密钥',state.created?'keyConfirm:generate':'keyDo:generate','primary')+(state.created?btn('撤销','keyConfirm:revoke','danger'):'')))
}
async function keyAction(action,b){
 b.disabled=true
 try{
  const r=await api('ai-key',{action})
  if(action==='revoke')return modal('<h2>已撤销</h2><p>旧密钥已失效，网页连接不受影响。</p>'+btn('关闭','close'))
  modal('<h2>仅显示一次</h2><p>复制到受信任客户端的密钥配置。不要发到聊天、链接或 GitHub。</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere" id=aiSecret>'+E(r.key)+'</pre>'+row(btn('复制密钥','copyAI','primary')+btn('已保存，关闭','close')))
 }catch(e){b.disabled=false;toast(e.message)}
}
document.querySelector('dialog').addEventListener('close',()=>{const k=$('#aiSecret');if(k)k.textContent=''})
function reset(){leaf=0;filter=kind=query=day=''}
document.oninput=e=>{if(e.target.hasAttribute('data-blank'))return editBlank(e.target);if(e.target.id==='scope')noteText=e.target.value;if(e.target.id==='query'){query=e.target.value;items()}}
function items(){
 const seq=++renderId,view=$('#view');leaf=0
 clearTimeout(searchTimer)
 searchTimer=setTimeout(()=>run(async()=>{
  if(seq!==renderId)return
  const pos=$('#query')?.selectionStart,focused=document.activeElement?.id==='query'
  const html=await ({1:papers,2:historyView,3:errors,4:mastery,9:result})[page](true)
  if(seq!==renderId)return
  view.innerHTML=html;view.scrollTop=0;renderRich()
  if(focused&&$('#query')&&document.activeElement!==$('#query')){$('#query').focus();$('#query').setSelectionRange(pos,pos)}
 }),180)
}
document.onchange=e=>run(async()=>{let el=e.target,v=el.value,id=el.id
if(el.dataset.i!=null){let i=+el.dataset.i,r=D.answers[i];if(D.pending)return;r.x=el.type==='radio'?[v]:el.checked?[...r.x,v]:r.x.filter(x=>x!==v);if(r.c==='unknown')r.c='unmarked';D.index=i;repaint(i,el.closest('.option'))}
if(id==='wordRange'||id==='wordOrder'){if(id==='wordRange')wordFilter=v;else wordSort=v;wordPage=0;return go(10)}if(id==='reqKind')reqKind=v;if(id==='reqCount')reqCount=v;if(id==='reqNum')reqNum=v;if(id==='reqSub')reqSub=v;if(id==='sub'){sub=v;reqSub=v;reset();await go(page===9?2:page)}
if(id==='filter'){filter=v;leaf=0;await go(page)}if(id==='kind'){kind=v;items()}if(id==='day'){day=v;items()}
if(id==='theme'){ls.theme=v;theme()}if(id==='mode')ls.mode=v})
document.onclick=e=>{let b=e.target.closest('[data-a]');if(!b||busy)return;if(b.dataset.a==='copy')e.preventDefault()
run(async()=>{let [a,v]=b.dataset.a.split(':'),i=+v
if(a.startsWith('vx'))return voiceAction6(a,i,b)
if(a.startsWith('nx'))return nightAction(a,v,b)
if(a.startsWith('fx'))return folioAction(a,v,b)
if(a.startsWith('ix'))return insightAction(a,v)
if(a.startsWith('cal'))return calAction(a,v)
if(a.startsWith('sx')||a==='kit')return studioAction(a,v,b)
if(a.startsWith('lib'))return libraryAction(a,i,b)
if(a==='wcStart')return folioAction('fxStart','',b)
if(a.startsWith('wc'))return wordAction(a,i,b)
if(a.startsWith('lab'))return labAction(a,b)
if(a==='nav'&&i===10&&!english())return noEnglish()
if(['leaf','catalog','openSubject','newSubject','editSubject','saveSubject','classify','setCategory','remove','removeSubject','turnExam'].includes(a))return editAction(a,v,i,b)
if(a==='copyProof'||a==='confirmRemoval')return
if(a==='fold'){
 const mini=$('.studio').classList.toggle('mini')
 ls.setItem('desk.nav',mini?'mini':'full')
 b.title=mini?'展开目录':'收起目录';b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',String(!mini));b.textContent=mini?'»':'‹　收起目录'
 return
}
if(a==='subject'){noteText='';reset();sub=H.subjects[i].s;return go(1)}
if(a==='locate'){
 const r=cache['result/'+currentId].rows.filter(x=>!filter||answerStatus(x)===filter)[i]
 const top=$('.receipt .numbers')?.scrollTop||0
 leaf=Math.floor(i/4);await go(9)
 if($('.receipt .numbers'))$('.receipt .numbers').scrollTop=top
 $('#r'+r.i)?.scrollIntoView({block:'start'});return
}
if(a==='draftlist'){if(selected(drafts).some(d=>!H.papers.some(p=>p.p===d.p&&p.v===d.v)))return go(7);reset();filter='draft';return go(1)}

if(a==='request'){
let s=$('#reqSub').value,k=$('#reqKind').value,c=$('#reqCount').value,n=$('#reqNum').value,t=$('#scope').value.trim()
const access=usesHTTP()?'只使用已配置的拾页 HTTP 工具，根地址 '+base+'/api/ai ，由工具注入独立 Bearer 凭证。按需读取 references/http.md 与 references/publish.md。不得在聊天中索取密钥。':'只使用 Cloudflare 插件连接正式 D1 study-atlas，先查询 system_meta，再按需读取 ai_help 的 context 和 publish。'
let message='请按需读取 '+location.origin+'/ai/study-atlas/SKILL.md 。'+access+'读取学科 '+subject(s)+'（'+s+'）的真实进度、教学规则及必要的待复习记录。请出 '+n+' 套'+k+'卷，每套 '+c+' 题。'+(k==='填空练习'?'全部使用 fill 填空题。':k==='混合题型'?'包含 fill 填空和选择题。':'')+(t?'范围要求为「'+t+'」。':'')+'若缺少必要范围，请先问我。按协议批量发布并读回核验，仅回复卷号、标题、题量和发布状态，不在聊天里展示试题或答案。'
try{await navigator.clipboard.writeText(message);toast('已复制，请发给已配置的 AI')}catch{modal('<textarea readonly rows=10 style="width:100%">'+E(message)+'</textarea>'+btn('关闭','close'))}return}
if(a==='skin'||a==='layout'){if(a==='skin'){ls.theme=v;theme()}else ls.mode=v;reflectPrefs();return}
if(a==='copyURL'){await navigator.clipboard.writeText(base);return toast('已复制 API 地址')}
if(a==='manage')return modal(split('<h2>管理连接</h2>'+btn('关闭','close','link'))+'<div class=p-manage>'+btn('重新生成 Token<small>所有使用旧 Token 的设备都需要重新绑定。</small>','rotate')+btn('清除本机连接<small>只移除此浏览器保存的 URL 和 Token，保留草稿。</small>','logout')+'</div>')
if(a==='theme'){ls.theme=document.documentElement.classList.contains('dark')?'light':'dark';theme();reflectPrefs();return}
if(a==='route'){
 ls.setItem(routeKey,v)
 document.querySelectorAll('.routePick button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
 if($('#slipHelp'))$('#slipHelp').textContent=slipHelp()
 if($('#routeHelp'))$('#routeHelp').innerHTML=routeText()
 return
}
if(a==='keys')return keyDialog()
if(a==='keyConfirm')return modal('<h2>'+ (v==='generate'?'重新生成':'撤销')+' AI 密钥？</h2><p>旧密钥会立即失效，所有使用它的客户端都需要更新。</p>'+row(btn('取消','close')+btn('确认','keyDo:'+v,'danger')))
if(a==='keyDo')return keyAction(v,b)
if(a==='copyAI'){await navigator.clipboard.writeText($('#aiSecret').textContent);b.textContent='已复制';return}
if(a==='guide')return guide()
if(a==='copy'){await navigator.clipboard.writeText(b.closest('pre').querySelector('code').textContent);return toast('已复制')}
if(a==='close')return $('dialog').close()
if(a==='test'){let output=$('#checkState');b.disabled=true;output.textContent='正在验证…';try{let r=await api('check');if(r.version!=='1.0')throw Error('协议不匹配');output.classList.remove('failed');output.textContent='已验证 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false})}catch(e){output.classList.add('failed');output.textContent='连接失败';throw e}finally{b.disabled=false}return}
if(a==='copyToken'){await navigator.clipboard.writeText(token);toast('已复制应用 Token，请妥善保管');return}
if(a==='switch')return connect()
if(a==='retry')return home()
if(a==='rotate')return modal('<h2>更新应用 Token？</h2><p>新 Token 会保存在本机，旧 Token 立即失效，其他设备需重新绑定。</p>'+split(btn('取消','close')+btn('确认更新','newkey','primary')))
if(a==='newkey'){b.disabled=true;let res=await api('rotate',{});token=res.key;let ok=true;try{await remember({url:base,token})}catch{ok=false}$('dialog').innerHTML='<h2>'+(ok?'已更新本机连接':'保存失败，请复制并重新绑定')+'</h2><p>请复制到密码管理器，勿将 Token 发给 AI。</p><pre style="white-space:pre-wrap;word-break:break-all"><code>'+E(token)+'</code></pre>'+btn('复制 Token','copyToken')+btn('关闭','close');return}
if(a==='logout')return modal('<h2>清除本机连接？</h2><p>请先确认你已保存 Token。下次需要重新填写连接信息，草稿和云端记录会保留。</p>'+split(btn('取消','close')+btn('确认清除','disconnect','primary')))
if(a==='disconnect'){forgetDesk();await remember(null);noteText='';token='';base=standard;ls.removeItem('api');return connect('已清除本机连接，草稿仍保留')}
if(a==='refresh'&&page===10&&readRound()&&!readRound().paused)return toast('本轮已保存在本标签页，完成后更新词库');if(a==='refresh'){if(page===8){await save();return toast('草稿已保存')}await home();return toast('已更新')}
if(a==='nav'){const dlg=$('dialog');if(dlg?.open)dlg.close();if(page!==8&&i!==1&&typeof scratchDiscard==='function')scratchDiscard();if(i===10)browsing=false;if(i===12)datePick=studyDay();if(page===8&&!D.pending)await save();reset();if([0,3,4,6].includes(i))sub='';return go(i)}
if(a==='past'){reset();query=v;return go(2)}
if(a==='start'){reset();busy=true;try{await start(v)}finally{busy=false}return}
if(a==='result'){if($('dialog').open)$('dialog').close();reset();currentId=v;return go(9)}
if(a==='point'||a==='evidence'){
 if(a==='point'){
 const x=cache.mastery[i];cache.evidence={key:x.k,rows:await api('point?s='+encodeURIComponent(x.s)+'&k='+encodeURIComponent(x.k))};i=0
 }
 const {key,rows}=cache.evidence
 modal('<h2>'+E(key)+'</h2>'+(rows.slice(i*5,i*5+5).map(y=>'<div class=line>'+E(y.p)+' · '+date(y.created)+' · '+y.good+'/'+y.n+btn('查看关联试卷','result:'+y.id,'link')+'</div>').join('')||'还没有关联作答')+row((i?btn('上一页','evidence:'+(i-1)):'')+((i+1)*5<rows.length?btn('下一页','evidence:'+(i+1)):'')+btn('关闭','close')))
 return
}
if(a==='backup'){let old=b.innerHTML;b.disabled=true;b.textContent='正在导出…';try{await backup();toast('学习记录已生成')}finally{b.innerHTML=old;b.disabled=false}return}
if(a==='draft')return download(drafts.find(x=>x.id===v))
if(a==='clean')return modal('<h2>清除试卷缓存？</h2><p>下次打开试卷时需要重新下载。草稿、待提交记录和 Token 会保留。</p>'+split(btn('取消','close')+btn('清除缓存','purge','primary')))
if(a==='purge'){b.disabled=true;for(let p of await local('getAll','p:'))await local('delete','p:'+p.p+':'+p.v);$('dialog').close();if($('#vault'))$('#vault').innerHTML=vaultRows(0);toast('已清除公开卷缓存，保留草稿')}
if(a==='send')return send()
if(a==='submit')return confirmSubmit()
if(a==='scratch'){if(typeof scratchToggle==='function'&&D&&!D.pending)scratchToggle();return}
if(a==='more'){
 const items=[[12,'学习日历'],[2,'答题记录'],[3,'错题本'],[4,'知识点'],[11,'学习工具'],[6,'学科档案'],[7,'系统设置']]
 const act=page===8?1:page===9?2:page
 return modal('<h2>更多</h2><div class=moreGrid>'+items.map(([i,l])=>btn(icon(i>=10?i+2:i)+'<span>'+l+'</span>','nav:'+i,'moreItem'+(i===act?' here':''))).join('')+'</div>'+row(btn(icon(8)+'切换主题','theme')+btn('关闭','close','primary')))
}
if(a==='answerSheet'){if(typeof scratchClose==='function')scratchClose();const ex=$('.exam');if(!ex)return;ex.classList.toggle('sheetOn');document.documentElement.classList.toggle('sheetOpen',ex.classList.contains('sheetOn'));return}
if(a==='answerClose'){$('.exam')?.classList.remove('sheetOn');document.documentElement.classList.remove('sheetOpen');return}
if(page!==8)return
if(a==='risk'){$('dialog').close();return examGo(i)}

if(a==='jump'||a==='mode'){endExamSound6()
 if(a==='jump')D.index=i
 else{
  if(D.mode==='all'){
   const top=$('#view').getBoundingClientRect().top
   const visible=[...document.querySelectorAll('.question')].find(x=>x.getBoundingClientRect().bottom>top+40)
   if(visible)D.index=+visible.id.slice(1)
  }
  D.mode=D.mode==='one'?'all':'one'
 }
 return redrawExam(D.mode==='all')
}
if(D.pending)return
if(a==='nextTodo'){const n=nextUnanswered();if(n<0)return toast('所有题目都已作答');return examGo(n)}
if(a==='readRate'){const rates=['0.8','1','1.2','1.5'],cur=String(readRate()),nx=rates[(rates.indexOf(cur)+1)%rates.length]||'1';ls.setItem('readRate',nx);b.textContent='朗读 '+nx+'x';return}
if(a==='autoRead'){const on=ls.getItem('autoRead')==='1';ls.setItem('autoRead',on?'':'1');b.textContent=on?'自动朗读：关':'自动朗读：开';if(on)stopSound();else{autoReadIdx=null;readCurrent()}return}
let r=D.answers[i];if(a==='flag')r.flag=!r.flag
if(a==='unknown'||a==='guessed'){r.c=r.c===a?'unmarked':a;if(r.c==='unknown'&&r.x.length){r.x=[];toast('已清空所选答案')}}
if(a==='clear'){r.c='unmarked';r.x=[]}
if(r.c!=='guessed')delete r.pair
if(a==='doubt'){
 const k=b.dataset.key,prev=r.pair||[]
 r.pair=prev.includes(k)?prev.filter(z=>z!==k):prev.slice(-1).concat(k)
}
repaint(i,b)})}
addEventListener('click',e=>{if(e.target.closest('[data-a^="result:"]'))$('dialog').close()},true)
ononline=onoffline=()=>{if($('#net'))$('#net').textContent=navigator.onLine?'网络可用':'离线'}
let openDB=indexedDB.open('study-atlas',1);openDB.onupgradeneeded=()=>openDB.result.createObjectStore('data');openDB.onsuccess=()=>{db=openDB.result;remember().then(async cfg=>{if(!cfg)return connect();activate(cfg);await home(null,true)}).catch(e=>connect(e.message)).then(()=>window.atlasStart.ready())};openDB.onerror=()=>window.atlasStart.fail('无法打开本机草稿，请启用浏览器存储后重试。');openDB.onblocked=()=>window.atlasStart.fail('请关闭其他拾页标签页后重试。')


function refreshNumber(i){
 const box=$('.exam .numbers')
 if(!box)return
 const old=box.querySelector('.now')
 old?.classList.remove('now')
 const current=box.children[i]
 if(current)current.outerHTML=numberButton(D.answers[i],i)
 box.children[D.index]?.classList.add('now');revealNumber(box)
}
function setupSlip(){
 const labels={reqKind:'训练方向',reqCount:'每套题量',reqSub:'学科',reqNum:'套数'}
 document.querySelectorAll('.slip select:not([hidden])').forEach(select=>{
  select.hidden=true
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.className='paperPicker'
  trigger.setAttribute('aria-haspopup','menu')
  trigger.setAttribute('aria-expanded','false')
  function sync(){
   trigger.textContent=select.selectedOptions[0]?.textContent||'请选择'
   trigger.setAttribute('aria-label',labels[select.id]+' '+trigger.textContent)
  }
  sync()
  select.after(trigger)
  trigger.onclick=e=>{
   e.preventDefault()
   const menu=document.createElement('div')
   menu.className='paperMenu'
   menu.setAttribute('role','menu')
   menu.setAttribute('aria-label',labels[select.id])
   const rail=document.createElement('div')
   rail.className='paperRail'
   rail.setAttribute('aria-hidden','true')
   const close=(focus=true)=>{
    rail.remove()
    menu.remove()
    trigger.setAttribute('aria-expanded','false')
    ctrl.abort()
    if(focus)trigger.focus({preventScroll:true})
   }
   const ctrl=new AbortController(),opts={signal:ctrl.signal}
   for(const option of select.options){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=option.textContent
    b.setAttribute('role','menuitemradio')
    b.setAttribute('aria-checked',String(option.selected))
    b.onclick=()=>{select.value=option.value;sync();close();select.dispatchEvent(new Event('change',{bubbles:true}))}
    menu.append(b)
   }
   document.body.append(menu)
   trigger.setAttribute('aria-expanded','true')
   const r=trigger.getBoundingClientRect(),below=innerHeight-r.bottom-14,above=r.top-14,up=below<menu.offsetHeight&&above>below
   menu.style.maxHeight=Math.min(330,Math.max(80,up?above:below))+'px'
   menu.style.left=Math.max(8,Math.min(innerWidth-8,r.right)-menu.offsetWidth)+'px'
   menu.style.top=(up?r.top-6-menu.offsetHeight:r.bottom+6)+'px'
   menu.children[select.selectedIndex]?.focus({preventScroll:true})
   menu.scrollTop=Math.max(0,(menu.children[select.selectedIndex]?.offsetTop||0)-menu.clientHeight/2)
   const range=menu.scrollHeight-menu.clientHeight
   if(range>0){
    menu.classList.add('scrollable')
    const rect=menu.getBoundingClientRect(), track=menu.clientHeight-20
    const size=Math.max(22,Math.round(track*menu.clientHeight/menu.scrollHeight))
    const travel=track-size
    Object.assign(rail.style,{left:(rect.right-14)+'px',top:(rect.top+11)+'px',height:track+'px'})
    rail.style.setProperty('--length',size+'px')
    document.body.append(rail)
    const position=()=>rail.style.setProperty('--offset',Math.round(travel*menu.scrollTop/range)+'px')
    position()
    menu.addEventListener('scroll',position,{passive:true})
    let grab=0
    const move=ev=>{menu.scrollTop=(ev.clientY-rect.top-11-grab)*range/travel}
    rail.onpointerdown=ev=>{
     ev.preventDefault()
     rail.setPointerCapture(ev.pointerId)
     const delta=ev.clientY-rect.top-11-travel*menu.scrollTop/range
     grab=delta>=0&&delta<=size?delta:size/2
     move(ev)
    }
    rail.onpointermove=ev=>{if(rail.hasPointerCapture(ev.pointerId))move(ev)}
    rail.onwheel=ev=>{ev.preventDefault();menu.scrollTop+=ev.deltaY*(ev.deltaMode===1?18:1)}
   }
   menu.onkeydown=ev=>{
    if(ev.key==='Escape'||ev.key==='Tab')return close()
    const j=[...menu.children].indexOf(document.activeElement),n=menu.children.length
    const k={ArrowDown:(j+1)%n,ArrowUp:(j+n-1)%n,Home:0,End:n-1}[ev.key]
    if(k!=null){ev.preventDefault();menu.children[k].focus()}
   }
   document.addEventListener('pointerdown',ev=>{if(!menu.contains(ev.target)&&!rail.contains(ev.target))close(false)},opts);$('#view')?.addEventListener('scroll',()=>close(false),opts)
   window.addEventListener('resize',()=>close(false),opts)
   window.addEventListener('scroll',()=>close(false),opts)
  }
 })
}

let numberResize,numberPosition={id:null,top:0}
function revealNumber(box){
 const item=box.querySelector('.now')
 if(!item)return
 const top=item.offsetTop-5,bottom=item.offsetTop+item.offsetHeight+5
 if(top<box.scrollTop)box.scrollTop=top
 else if(bottom>box.scrollTop+box.clientHeight)box.scrollTop=bottom-box.clientHeight
}
function setupNumberScroll(){
 numberResize?.disconnect()
 const box=document.querySelector('.exam .side .numbers,.receipt .numbers')
 if(!box)return
 if(box.parentElement.classList.contains('numberPane'))return
 const pane=document.createElement('div'),rail=document.createElement('div'),thumb=document.createElement('i')
 pane.className='numberPane'
 rail.className='numberRail'
 rail.setAttribute('aria-hidden','true')
 box.before(pane)
 pane.append(box,rail)
 rail.append(thumb)
 const id=box.closest('.exam')?D.id:null
 if(id&&numberPosition.id===id)box.scrollTop=numberPosition.top
 let range=0,travel=0,size=0,grab=0
 function sync(){
  if(id)numberPosition={id,top:box.scrollTop}
  thumb.style.transform='translateY('+(range?Math.round(box.scrollTop/range*travel):0)+'px)'
 }
 function resize(){
  range=Math.max(0,box.scrollHeight-box.clientHeight)
  rail.hidden=!range
  const h=rail.clientHeight
  size=Math.min(h,Math.max(24,Math.round(h*box.clientHeight/Math.max(1,box.scrollHeight))))
  travel=h-size
  thumb.style.height=size+'px'
  sync()
 }
 function drag(e){
  if(travel>0)box.scrollTop=(e.clientY-rail.getBoundingClientRect().top-grab)*range/travel
 }
 rail.onpointerdown=e=>{
  e.preventDefault()
  rail.setPointerCapture(e.pointerId)
  const delta=e.clientY-thumb.getBoundingClientRect().top
  grab=delta>=0&&delta<=size?delta:size/2
  drag(e)
 }
 rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))drag(e)}
 rail.onwheel=e=>{e.preventDefault();box.scrollTop+=e.deltaY*(e.deltaMode===1?18:1)}
 box.addEventListener('scroll',sync,{passive:true})
 numberResize=new ResizeObserver(resize)
 numberResize.observe(box)
 revealNumber(box)
 resize()
}

// A tab owns its reading position. Answers stay in the original IndexedDB draft.
const deskKey='atlas.desk.v1'
let restoring=false
if('scrollRestoration' in history)history.scrollRestoration='manual'
function forgetDesk(){try{sessionStorage.removeItem(deskKey)}catch{}}
function bookmarkDesk(){
 if(restoring||!H||!$('#view'))return
 try{
  const state={base,page,sub,query,filter,kind,day,leaf,y:$('#view').scrollTop,nav:$('.indexRail nav')?.scrollLeft||0,
   numbers:$('#view .numbers')?.scrollTop||0}
  if(page===8&&D)Object.assign(state,{p:D.p,v:D.v,id:D.id,index:D.index,mode:D.mode})
  if(page===9)state.result=currentId
  if(page===5)Object.assign(state,{chapter,timeSpan})
  if(page===10)Object.assign(state,{browsing,wordFilter,wordSort,wordPage,wordTerm})
  if(page===0)Object.assign(state,{reqKind,reqCount,reqSub,reqNum,noteText})
  if(page===8||page===9){
   const nodes=document.querySelectorAll('#view .question[id],#view .resultitem[id]')
   for(const node of nodes){
    const r=node.getBoundingClientRect()
    if(r.bottom>$('#view').getBoundingClientRect().top+25&&r.top<innerHeight){
     state.anchor=node.id;state.offset=r.top;break
    }
   }
  }
  sessionStorage.setItem(deskKey,JSON.stringify(state))
 }catch{}
}
addEventListener('pagehide',bookmarkDesk)
document.addEventListener('visibilitychange',()=>{if(document.hidden)bookmarkDesk()})
function restorePosition(s){
 const seq=epoch
 const match=/^([qr])(\d+)$/.exec(s.anchor||'')
 const node=match&&document.getElementById(s.anchor)
 const box=$('#view .numbers'),nav=$('.indexRail nav')
 if(box)box.scrollTop=s.numbers||0
 if(nav)nav.scrollLeft=s.nav||0
 const ctrl=new AbortController()
 const stop=()=>ctrl.abort()
 const opts={signal:ctrl.signal,capture:true,passive:true}
 for(const ev of ['pointerdown','touchstart','keydown','wheel'])addEventListener(ev,stop,opts)
 function align(){
  if(seq!==epoch||ctrl.signal.aborted)return
  const y=node?.isConnected?$('#view').scrollTop+node.getBoundingClientRect().top-s.offset:s.y
  if(Number.isFinite(y))$('#view').scrollTo({top:Math.max(0,y),behavior:'instant'})
 }
 align()
 requestAnimationFrame(()=>{align();requestAnimationFrame(align)})
 const observer=new ResizeObserver(align)
 observer.observe($('#view'))
 ctrl.signal.addEventListener('abort',()=>observer.disconnect(),{once:true})
 if(loading)loading.then(align,()=>{})
 setTimeout(stop,3500)
}
async function resumeDesk(){
 let s
 try{s=JSON.parse(sessionStorage.getItem(deskKey))}catch{return false}
 if(!s||s.base!==base||!Number.isInteger(s.page)||s.page<0||s.page>12)return false
 if(performance.getEntriesByType('navigation')[0]?.type==='navigate')return false
 restoring=true
 try{
  sub=H.subjects.some(a=>a.s===s.sub)?s.sub:''
  leaf=Number.isSafeInteger(s.leaf)&&s.leaf>0?s.leaf:0;query=s.query||'';filter=s.filter||'';kind=s.kind||'';day=s.day||''
  if(s.page===5){chapter=s.chapter||0;timeSpan=s.timeSpan||28}
  if(s.page===10){browsing=!!s.browsing;wordFilter=s.wordFilter||'all';wordSort=s.wordSort||'added';wordPage=s.wordPage||0;wordTerm=s.wordTerm||''}
  if(s.page===0){reqKind=s.reqKind||reqKind;reqCount=s.reqCount||reqCount;reqNum=s.reqNum||reqNum;reqSub=s.reqSub||'';noteText=s.noteText||''}
  if(s.page===8){
   if(!H.papers.some(x=>x.p===s.p&&x.v===s.v))throw Error('原试卷版本已变更')
   await start(s.p,s)
  }else{
   if(s.page===9){
    if(!/^[a-f0-9-]{36}$/.test(s.result))throw Error('记录编号无效')
    currentId=s.result
   }
   await go(s.page)
  }
  restorePosition(s)
  return true
 }catch(e){
  if(!H)throw e
  reset();sub='';forgetDesk()
  await go(s.page===8?1:s.page===9?2:0)
  toast('未能恢复上次位置 · '+e.message)
  return true
 }finally{restoring=false}
}
let leaf=0,searchTimer,renderId=0
const serial=i=>String(i+1).padStart(2,'0')
const stampLabel=t=>'<small class=edition>'+E(t)+'</small>'
function shell(){
 const labels=['学习桌','试卷夹','答题记录','错题本','知识点','学习统计','学科档案','系统设置','','','记单词','学习工具','学习日历']
 const active=page===8?1:page===9?2:page
 const selector=[1,2,5].includes(page)||([3,4,6].includes(page)&&sub)
 const mini=ls.getItem('desk.nav')==='mini'||(!ls.getItem('desk.nav')&&innerWidth<=1160)
 const nav=[0,12,1,2,3,4,10,11,5,6,7].map((i,j)=>btn(icon(i>=10?i+2:i)+'<span>'+labels[i]+'</span><i>'+serial(j)+'</i>','nav:'+i,(i===active?'here ':'')+(i===10&&!english()?'mutedWord':''),'aria-label="'+labels[i]+'" title="'+labels[i]+'"')).join('')
 const mobileTabs='<nav class=mobileTabs aria-label=主导航>'+[[0,'学习桌'],[1,'试卷夹'],[10,'记单词'],[5,'学习统计']].map(([i,label])=>btn(icon(i>=10?i+2:i)+'<span>'+label+'</span>','nav:'+i,(i===active?'here':''),'aria-label="'+label+'"')).join('')+btn('<span class=mobileMore>⋯</span><span>更多</span>','more',([0,1,10,5].includes(active)?'':'here'),'aria-label="更多"')+'</nav>'
 root.innerHTML='<div class="studio screen'+page+(mini?' mini':'')+'"><aside class=indexRail>'+brand+btn(mini?'»':'‹　收起目录','fold','fold','aria-expanded="'+!mini+'" aria-label="'+(mini?'展开目录':'收起目录')+'" title="'+(mini?'展开目录':'收起目录')+'"')+'<nav>'+nav+'</nav>'+btn(icon(8)+'<span>切换主题</span>','theme','shade','aria-label="切换主题"')+'</aside><div class=workspace><header class=deskHead>'+row(stampLabel('VOL. '+serial([0,12,1,2,3,4,10,11,5,6,7].indexOf(active)))+'<h1>'+E(labels[page]||names[page])+'</h1>'+window.atlasStamp(page))+row(([3,4,6].includes(page)&&sub?btn('← 学科目录','catalog','link'):'')+(selector?choose('sub',[['','全部学科'],...H.subjects.map(x=>[x.s,x.name])],sub):'')+([0,6].includes(page)?btn('＋ 新建学科','newSubject','addSubject'):'')+(page===0?dayButton():'')+(page!==7?btn(icon(9),'refresh','round','aria-label="刷新"'):''))+'</header><div id=tools></div><div id=view></div><div id=turn></div></div></div>'+mobileTabs
}
function pages(total,more=false,action='leaf',at=leaf){
 if(!$('#turn'))return
 const fixed=total!=null
 $('#turn').innerHTML=at||more||total>1?row(btn('← 上一页',action+':'+(at-1),'',at?'':'disabled')+'<b>第 '+(at+1)+' 页'+(fixed?' / '+total:'')+'</b>'+btn('下一页 →',action+':'+(at+1),'',fixed?at+1<total?'':'disabled':more?'':'disabled')):''
}
function sliceRows(all,n){
 const total=Math.ceil(all.length/n)
 leaf=Math.min(leaf,Math.max(0,total-1))
 pages(total)
 return all.slice(leaf*n,(leaf+1)*n)
}
function deck(html,cls=''){return '<div class="deck '+cls+'">'+html+'</div>'}
function dashboard(){
 const todo=H.papers.filter(p=>!count(p)||ds(p)).sort((a,b)=>(ds(b)?.updated||0)-(ds(a)?.updated||0))
 const p=todo[0],d=p&&ds(p)
 const shelf=sliceRows(H.subjects,4).map(x=>folder(x,H.subjects.indexOf(x))).join('')
 const next='<div class=daySheet>'+spine+split(stampLabel(d?'RESUME  /  续写':'UP NEXT  /  下一份练习')+btn('试卷夹 ↗','nav:1','link'))+'<h2>'+E(p?.title||'给自己出一份新练习')+'</h2><p>'+(p?E(subject(p.s))+'　·　'+p.n+' 题　·　'+(d?'已完成 '+progress(d)+' 题':'尚未开始'):'在出卷便笺里写下范围，将指令交给 AI。')+'</p>'+split(btn(p?(d?'继续答题 →':'开始答题 →'):'查收新试卷',p?'start:'+p.p:'refresh','primary')+(english()?'<button type=button class=warmup data-lab=menu>✦ '+(localStorage.getItem(prefix+'practice-v1')?'继续闯关':'单词热身')+'</button>':'')+btn('本机草稿 · '+drafts.length,'draftlist','link'))+'</div>'
 return '<div class=homeGrid><div class=homeLeft>'+next+'<section class=lastSheet>'+split('<h3>最近交卷</h3>'+btn('全部记录 ↗','nav:2','link'))+(H.history.slice(0,2).map(record).join('')||'<p>交卷后，可从这里打开答题结果。</p>')+'</section></div>'+(H.subjects.length?slip():btn('创建第一门学科','newSubject'))+'</div>'+split('<h3>我的学科</h3>'+btn('管理档案 ↗','nav:6','link'))+'<div class=subjectRow>'+shelf+'</div>'
}
function papers(reuse=false){
 if(!reuse)$('#tools').innerHTML=row(search('搜索标题或编号')+choose('filter',[['','全部状态'],['todo','待完成'],['draft','有草稿'],['done','已提交']],filter)+choose('kind',[['','全部类型'],...[...new Set(H.papers.map(x=>x.type))].map(t=>[t,t])],kind))
 return paperItems()
}
function paperItems(){
 const all=selected(H.papers).filter(p=>(p.p+p.title).toLowerCase().includes(query.toLowerCase())&&(!kind||p.type===kind)&&(!filter||({todo:!count(p)||ds(p),draft:ds(p),done:count(p)})[filter]))
 return '<div class=examDoors><button data-lab=exam>做题分析与专项复测 ↗</button><button data-lab=handoff7>请 GPT 出卷</button></div>'+deck(sliceRows(all,6).map(paperCard).join('')||empty('没有匹配的试卷',1),'paperShelf')
}
const remoteSize={errors:5,history:7,mastery:6,tasks:3}
async function shelf(section){
 const url='shelf?'+new URLSearchParams({section,s:sub,q:query,type:section==='history'?day:filter,tz:-new Date().getTimezoneOffset(),offset:leaf*remoteSize[section]})
 const seq=renderId
 const value=await(cache[url]??=api(url).catch(e=>{delete cache[url];throw e}))
 if(seq!==renderId)return []
 pages(null,value.more)
 cache[section]=value.rows
 return value.rows
}
async function historyView(reuse=false){
 if(!reuse)$('#tools').innerHTML=row(search('试卷编号或标题')+'<input aria-label="日期" id=day type=date value="'+E(day)+'">')
 return card((await shelf('history')).map(record).join('')||empty('没有匹配的交卷记录'),'ledger')
}
async function directory(){
 const n=page,seq=renderId
 let rows=n===6?[]:await(cache['dir'+n]??=api(n===3?'mistakes':'catalog').catch(e=>{delete cache['dir'+n];throw e}))
 if(seq!==renderId)return ''
 if(n===4)cache.dir4=rows
 const info=n===3?'先打开一门学科，查看答错、猜测、不会和漏答的题目。':n===4?'先选学科，再按章节或自定分组浏览知识点。':'在这里定义每门课的学习范围、进度和复习目标。AI 出卷时可以读取这些信息。'
 $('#tools').innerHTML='<small>'+info+'</small>'
 return deck(sliceRows(H.subjects,6).map(x=>{
 const i=H.subjects.indexOf(x),num=rows.filter(r=>r.s===x.s).reduce((a,b)=>a+b.n,0)
 const entry=btn(stampLabel('FILE / '+serial(i))+'<strong>'+E(x.name)+'</strong><span>'+E(n===6?x.progress||'设置学习进度':num+(n===3?' 条待巩固记录':' 个知识点'))+'</span><b>↗</b>','openSubject:'+i,'fileTab f'+i%4)
 return n===6?'<div class=fileCover>'+entry+btn(trash+'删除学科','removeSubject:'+i,'deleteCourse')+'</div>':entry
 }).join('')||btn('创建学科','newSubject'))
}
async function errors(reuse=false){
 if(!sub)return directory()
 if(!reuse)$('#tools').innerHTML=row(search('题干或知识点')+choose('filter',[['','全部待巩固'],...['正常答错','猜错','猜对','主动不会','漏答'].map(t=>[t,statusLabel[t]||t])],filter))
 const rows=await shelf('errors')
 return (rows.length?'<button class="islandGate repairGate" type=button data-lab=drill>'+Voyage.scene('parts')+'<span><b>错题修复站</b>先重答，再看解析</span><i>本页 '+rows.length+' 题 →</i></button>':'')+'<div class=bindList>'+rows.map(r=>{
 const q=JSON.parse(r.question)
 return '<details class=miss><summary>'+stampLabel('Q '+serial(r.i))+'<span>'+E(q.stem)+'</span>'+answerTag(r)+'</summary><div class=inside>'+split('<small>'+E(r.p)+' · '+date(r.created)+'</small>'+btn('原卷详情 ↗','result:'+r.id,'link'))+rich(r.material)+detail(q,r,r.i)+'</div></details>'
 }).join('')+'</div>'+(rows.length?'':empty('没有符合条件的题目',3))
}
async function mastery(reuse=false){
 if(!sub)return directory()
 const seq=renderId
 const catalog=await(cache.dir4??=api('catalog'));cache.dir4=catalog;const cats=catalog.filter(x=>x.s===sub)
 if(seq!==renderId)return ''
 if(!reuse)$('#tools').innerHTML=row(search('搜索知识点')+choose('filter',[['','所有分类'],...cats.map(c=>[c.category,c.category+' · '+c.n])],filter))
 const rows=await shelf('mastery')
 return deck(rows.map((x,i)=>card(split(stampLabel(x.category||'未分类')+btn('归类','classify:'+i,'link'))+'<h3>'+E(x.k)+'</h3>'+bar(x.n?100*x.good/x.n:0)+'<p>正确 '+x.good+' / '+x.n+'　猜测 '+x.guesses+'　不会 '+x.unknowns+'</p>'+split('<small>连续通过 '+x.streak+' / '+x.goal+'</small>'+btn('关联作答 ↗','point:'+i,'link')+(x.good<x.n||x.guesses?'<button data-lab="weakTopic:'+i+'">定向重练</button>':'')),'indexCard')).join('')||empty('暂无匹配知识点',4))
}
async function teaching(){
 if(!sub)return directory()
 const x=H.subjects.find(t=>t.s===sub),tasks=await shelf('tasks')
 return '<div class=archive><section class=daySheet>'+split(stampLabel('SYLLABUS  /  '+x.s)+row(btn('编辑档案','editSubject','primary')+btn(trash+'删除学科','removeSubject:'+H.subjects.indexOf(x),'deleteCourse')))+'<h2>'+E(x.name)+'</h2><h3>出卷范围与规则</h3>'+rich(x.rules||'还没有填写。可以写教材、章节、题型和不考的内容。')+'<h3>当前进度</h3>'+rich(x.progress||'填写最近学到的内容，让新对话也能接上进度。')+'</section><div>'+card(stampLabel('复习目标')+'<h2>连续通过 '+x.goal+' 轮</h2><p>只有已确认的有效作答才计入，不把猜对视为掌握。</p>'+btn('查看知识点 →','nav:4','link'),'targetSheet')+card('<h3>复习安排</h3>'+(tasks.map(task).join('')||'目前没有待办。'))+'</div></div>'
}
async function stats(){return insights()}
async function oldStats(){
 const report=await(cache['stats/'+sub]??=api('report?s='+encodeURIComponent(sub)))
 const {totals:t,trend,weak}=report
 if(!t.runs)return card(empty('交卷后，这里会展示答题趋势、用时与薄弱项。',5)+btn('打开试卷夹','nav:1','primary'))
 const ratio=Math.round(100*t.good/t.n),bars=trend.map((a,i)=>{
  const y=Math.round(100*a.score/a.total)
  return '<div title="'+E(a.title)+' · '+E(date(a.created))+'"><b>'+y+'%</b><i style="height:'+Math.max(1,y*.74)+'%"></i><small>'+serial(i)+'</small></div>'
 }).join('')
 return '<div class=observatory><section class=statBand>'+[[t.runs,'交卷次数'],[t.n,'作答题次'],[Math.round(t.seconds/60),'练习分钟'],[pct(t.score,t.total),'累计得分率']].map(([v,k])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</section><section class=plot>'+split('<h3>得分轨迹</h3>'+stampLabel('最近 '+trend.length+' 次 · 旧 → 新'))+'<div class=bars>'+bars+'</div></section><section class=ratio><div class=orbit style="--sweep:'+ratio+'%"><strong>'+ratio+'%</strong></div><b>答题正确率</b><small>含猜对 · '+t.good+' / '+t.n+'</small></section><section class=reviewMap>'+split('<h3>优先复习</h3>'+btn('知识点 ↗','nav:4','link'))+(weak.map(w=>'<div title="'+E(w.k)+'"><span>'+E(subject(w.s))+' / '+E(w.k)+'</span><b>错 '+w.lost+'　猜 '+w.guesses+'</b></div>').join('')||'暂无薄弱项')+'</section><section class=flags>'+stampLabel('作答标记 · 题次')+[['猜测',t.guesses],['不会',t.unknowns],['漏答',t.missed]].map(([label,n])=>'<div>'+label+bar(100*n/t.n)+'<b>'+n+'</b></div>').join('')+'</section></div>'
}
function exam(){
 endExamSound6()
 const i=D.index,one=D.mode==='one',offset=one?i:Math.floor(i/10)*10
 const pageAt=one?i:offset/10,pageTotal=Math.ceil(P.q.length/(one?1:10))
 const mobileTop='<div class=mExamTop>'+
  '<button type=button class="mIcon mBack" data-a="nav:1" aria-label="退出答题" title="退出答题">←</button>'+
  '<div class=mExamInfo><b class=mExamTitle>'+E(P.title)+'</b><small><span id=mProgress>已答 '+progress(D)+' / '+P.q.length+'</span><span id=mClock>'+time(D.seconds)+'</span></small><div class=mExamLine><i id=mBar style="width:'+(progress(D)*100/P.q.length)+'%"></i></div></div>'+
  '<div class=mExamIcons><button type=button class=mIcon data-a="scratch" aria-label="草稿纸" title="草稿纸">✎</button><button type=button class=mIcon data-a="mode" aria-label="'+(one?'切换整卷':'切换逐题')+'" title="'+(one?'切换整卷':'切换逐题')+'">'+(one?'☰':'▣')+'</button><button type=button class=mIcon data-a="theme" aria-label="切换主题" title="切换主题">◐</button></div></div>'
 $('#tools').innerHTML='<div class=deskExamTools>'+split('<strong class=shortTitle>'+E(P.title)+'</strong>'+row(btn(one?'切换整卷':'切换逐题','mode','primary')+btn('退出答题','nav:1')))+'</div>'+mobileTop
 pages(Math.ceil(P.q.length/(one?1:10)),false,'turnExam',one?i:offset/10)
 const turns=$('#turn').innerHTML.replaceAll('上一页',one?'上一题':'上一页').replaceAll('下一页',one?'下一题':'下一页')
 const mobilePager='<div class=mExamPager>'+btn(one?'‹ 上一题':'‹ 上一页','turnExam:'+(pageAt-1),'mPagePrev',pageAt?'':'disabled')+btn('<span>答题卡</span><small id=mCardCount>'+progress(D)+'/'+P.q.length+'</small>','answerSheet','mCardBtn')+btn(one?'下一题 ›':'下一页 ›','turnExam:'+(pageAt+1),'mPageNext',pageAt+1<pageTotal?'':'disabled')+'</div>'
 $('#turn').innerHTML=mobilePager
 const html=one?question(i):P.q.slice(offset,offset+10).map((_,j)=>question(offset+j)).join('')
 return '<div class=exam><div class=examHead><div class=turn6>'+turns+'</div>'+(P.note?'<details><summary>试卷说明</summary>'+rich(P.note)+'</details>':'')+'</div><div class=stack>'+html+'</div>'+card(clipArt+btn('收起答题卡','answerClose','sheetClose')+split('<b id=progress>已答 '+progress(D)+' / '+P.q.length+'</b><b id=clock>'+time(D.seconds)+'</b>')+'<div id=bar>'+bar(progress(D)*100/P.q.length)+'</div><small id=saved>✓ 已存本机</small><div class=numbers>'+numbers()+'</div><small>✓ 已答　… 未填完　? 猜测　× 不会　★ 检查　• 偏慢</small>'+btn('下一道未答','nextTodo','link')+'<div class=readCtl>'+readCtlHTML()+'</div><small class=keyHint>A–D 选项 · ↑↓ 翻题 · M 标记 · F 草稿 · T 朗读</small>'+btn('草稿纸','scratch','scratchOpen',D.pending?'disabled':'')+btn(D.pending?'重试交卷':'提交试卷','submit','primary')+(D.pending?'<p>已保留原提交，重试时不会重复计分。</p>':''),'side')+'<div class=sheetBack data-a="answerClose" aria-hidden="true"></div></div>'
}
function redrawExam(jump=false){
 document.documentElement.classList.remove('sheetOpen')
 $('#view').innerHTML=exam();$('#view').scrollTop=0;renderRich();previewAllBlanks($('#view'));maybeAutoRead(D.index)
 if(jump)$('#q'+D.index)?.scrollIntoView({block:'nearest'})
 return save()
}
async function result(){
 const id=currentId,seq=renderId
 const {a,doc,rows,changes}=await(cache['result/'+id]??=api('result?id='+id).catch(e=>{delete cache['result/'+id];throw e}))
 if(seq!==renderId)return ''
 cache['result/'+id]={a,doc,rows,changes};const n=t=>rows.filter(r=>answerStatus(r)===t).length
 const labels=['正常答对','正常答错','猜对','猜错','主动不会','漏答']
 $('#tools').innerHTML=split('<strong class=shortTitle>'+E(a.title)+' · v'+a.v+'</strong>'+row(choose('filter',[['','全部题目'],...labels.map(t=>[t,(statusLabel[t]||t)+' '+n(t)])],filter)+btn('返回记录','nav:2')))
 const items=rows.filter(r=>!filter||answerStatus(r)===filter)
 const detailRows=sliceRows(items,4)
 const summary=card(stampLabel('SCORE SHEET  /  成绩单')+'<div class=totalInk>'+a.score+'<small> / '+a.total+'</small></div>'+bar(a.score/a.total*100)+split('<b>得分率 '+pct(a.score,a.total)+'</b><small>'+time(a.seconds)+'</small>')+'<div class=tally>'+labels.map(t=>'<div>'+(statusLabel[t]||t)+'<b>'+n(t)+'</b></div>').join('')+'</div><div class=numbers>'+items.map((r,i)=>btn(r.i+1,'locate:'+i,(r.c==='guessed'?'guess':r.earned?'good':answerStatus(r)==='漏答'?'miss':'bad')+(Math.floor(i/4)===leaf?' currentSet':''),'title="'+(statusLabel[answerStatus(r)]||answerStatus(r))+'"')).join('')+'</div>'+changes.map(x=>'<p>重判 v'+x.revision+' · '+E(x.reason)+' · 原分 '+sum(rows,'original')+'</p>').join('')+btn('再做一次','start:'+a.p,'link')+'<div class=examDoors>'+(rows.some(r=>!r.earned||r.c==='guessed')?'<button data-s="'+E(a.s||doc.s)+'" data-lab="fix7:'+E(id)+'">本卷错题复练</button>':'')+'<button data-lab=exam>做题分析</button><button data-lab=handoff7 data-attempt="'+E(id)+'" data-s="'+E(a.s||doc.s)+'">请 GPT 复盘</button></div>','receipt')
 return '<div class=scoreLayout>'+summary+'<div class=stack>'+focusCard(id)+(detailRows.map(r=>'<section class=resultitem id="r'+r.i+'">'+detail(doc.q[r.i],r,r.i,doc.groups)+'</section>').join('')||empty('没有此类题目'))+'</div></div>'
}
function subjectForm(x){
 modal('<h2>'+(x?'编辑学科档案':'新建学科')+'</h2><div class=editSheet><label>学科名称<input id=subjectName maxlength=40 placeholder="例如 摄影、法语、网络基础" value="'+E(x?.name)+'"></label><label>出卷范围与规则<textarea id=rules maxlength=3000 placeholder="教材、题型、难度和不考的内容">'+E(x?.rules)+'</textarea></label><label>当前学习进度<textarea id=progressNote maxlength=3000>'+E(x?.progress)+'</textarea></label><label>目标连续通过轮数<input id=goal type=number min=1 max=99 value="'+(x?.goal||2)+'"></label></div>'+split(btn('取消','close')+btn('保存学科','saveSubject:'+(x?'edit':'new'),'primary')))
}
async function editAction(a,v,i,b){
 if(a==='leaf'){leaf=i;return go(page)}
 if(a==='catalog'){sub='';reset();return go(page)}
 if(a==='openSubject'){reset();sub=H.subjects[i].s;return go(page)}
 if(a==='newSubject'||a==='editSubject')return subjectForm(a==='newSubject'?null:H.subjects.find(x=>x.s===sub))
 if(a==='turnExam'){endExamSound6();D.index=i*(D.mode==='one'?1:10);return redrawExam()}
 if(a==='classify'){
  const x=cache.mastery[i]
  return modal('<h2>知识点归类</h2><p>'+E(x.k)+'</p><input id=category maxlength=48 list=cats placeholder="选择或输入章节，留空取消归类" value="'+E(x.category)+'"><datalist id=cats>'+cache.dir4.filter(r=>r.s===x.s).map(r=>'<option value="'+E(r.category)+'">').join('')+'</datalist>'+split(btn('取消','close')+btn('保存分类','setCategory:'+i,'primary')))
 }
 if(a==='remove'||a==='removeSubject'){
  busy=true
  try{return await showRemoval(a==='removeSubject',i)}finally{busy=false}
 }
 busy=true;b.disabled=true
 try{
  if(a==='saveSubject'){
   const name=$('#subjectName').value.trim()
   if(!name)throw Error('请填写学科名称')
   const x=await api('subject',{s:v==='edit'?sub:undefined,name,rules:$('#rules').value,progress:$('#progressNote').value,goal:Number($('#goal').value)})
   sub=reqSub=x.s;reset();page=6
  }else if(a==='setCategory'){
   const x=cache.mastery[i]
   await api('category',{s:x.s,k:x.k,category:$('#category').value})
   reset()
  }
  $('dialog').close();await home();toast('已保存')
 }catch(err){
  const dlg=$('dialog')
  if(!dlg.open)throw err
  let warn=dlg.querySelector('.warn')
  if(!warn){warn=document.createElement('p');warn.className='warn';dlg.append(warn)}
  warn.textContent=err.message
 }finally{busy=false;b.disabled=false}
}

const trash= prefIcon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',16)
async function showRemoval(course,i){
 const x=course?H.subjects[i]:H.papers[i]
 const target=course?await api('subject-delete?s='+encodeURIComponent(x.s)):x
 if(course&&target.name!==x.name)throw Error('学科名称已变化，请刷新后重试')
 const word=course?target.name:x.p,title=course?word:x.title
 const draftsHere=drafts.filter(d=>course?d.s===x.s:d.p===x.p)
 const lines=course?[
  '学科档案和学习进度',
  target.papers+' 套试卷，共 '+target.versions+' 个版本',
  target.submissions+' 次提交及相关错题、复习任务和重判记录',
  target.points+' 个知识点及其分类',...(target.words?[target.words+' 个单词及其练习进度']:[])
 ]:[x.versions+' 个试卷版本',sum(H.counts.filter(y=>y.p===x.p),'times')+' 次提交及对应的逐题作答','关联错题、复习任务和重判记录']
 if(draftsHere.length)lines.push(draftsHere.length+' 份本机草稿（含未提交内容）')
 const heading=course?'删除学科':'删除试卷'
 const dialog=$('dialog')
 modal('<div class=removal><section><header>'+trash+'<h2>'+heading+'？</h2></header><p>将永久删除 <strong>'+E(title)+'</strong>，此操作无法撤销。</p><ul>'+lines.map(t=>'<li>'+E(t)+'</li>').join('')+'</ul><p class=remains>'+(course?'其他学科不受影响。':'保留所属学科和知识点。')+' 学习统计将同步更新。</p><div class=proofRow>输入 '+btn('<code>'+E(word)+'</code>'+copyShape,'copyProof','proofCopy','aria-label="复制确认内容" title="复制确认内容"')+' 以确认<span id=copyState role=status></span></div><input id=proofInput aria-label="输入'+(course?'学科名称':'试卷编号')+'以确认" placeholder="'+E(word)+'" autocomplete=off spellcheck=false autocapitalize=off><div class=proofMessage role=alert></div></section><footer>'+btn('取消','close','cancelRemoval')+btn('永久删除','confirmRemoval','confirmRemoval','disabled')+'</footer></div>')
 const input=$('#proofInput'),confirm=$('.confirmRemoval'),copy=$('.proofCopy'),cancel=$('.cancelRemoval'),msg=$('.proofMessage')
 const block=e=>{if(busy)e.preventDefault()}
 dialog.addEventListener('cancel',block)
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',block),{once:true})
 input.oninput=()=>{confirm.disabled=input.value!==word;msg.textContent=''}
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(word);$('#copyState').textContent='已复制';input.focus()}
  catch{const r=document.createRange();r.selectNodeContents(copy.querySelector('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);$('#copyState').textContent='已选中，请手动复制'}
 }
 confirm.onclick=async()=>{
  if(busy||input.value!==word)return
  busy=true;confirm.disabled=cancel.disabled=input.disabled=copy.disabled=true;confirm.textContent='正在删除…'
  try{
   if(course)await api('subject-delete',{s:x.s,confirm:input.value,proof:target.proof})
   else await api('erase',{p:x.p,v:x.v,created:x.created,confirm:input.value,n:sum(H.counts.filter(z=>z.p===x.p),'times')})
  }catch(e){
   busy=false;cancel.disabled=input.disabled=copy.disabled=false;confirm.disabled=false;confirm.textContent='永久删除'
   msg.textContent=e.message
   if(e.status===409){input.disabled=confirm.disabled=true}
   return
  }
  dialog.close()
  let note=course?'学科和关联内容已删除':'试卷和关联内容已删除'
  try{
   const ids=new Set(course?H.papers.filter(y=>y.s===x.s).map(y=>y.p):[x.p])
   const tx=db.transaction('data','readwrite'),store=tx.objectStore('data')
   await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=reject
    const r=store.openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'))
    r.onsuccess=()=>{
     const c=r.result
     if(!c)return
     const key=c.key.slice(prefix.length)
     if(/^[dp]:/.test(key)&&(ids.has(key.split(':')[1])||(course&&c.value.s===x.s)))c.delete()
     c.continue()
    }
   })
  }catch{note+='，本机缓存未清理，请检查浏览器存储'}
  if(course){if(target.name==='英语')discardRound();if(sub===x.s)sub='';if(reqSub===x.s)reqSub='';noteText='';page=6}
  reset();forgetDesk();D=P=null
  try{await home();toast(note)}catch{toast(note+'，请刷新列表')}finally{busy=false}
 }
}

// Same deterministic scoring in the browser and on the server.
function maskFor(w){
 const n=w.word.length, count=Math.max(1,Math.ceil(n*[.2,.45,.7,1,1][w.level]))
 return Array.from({length:count},(_,i)=>(Math.floor(i*n/count)+w.tries)%n).sort((a,b)=>a-b)
}
function gradeWord(w,event,now){
 const expected=maskFor(w).map(i=>w.word[i]).join('').toLowerCase()
 const ok=expected===event.input.toLowerCase()
 w.tries++
 if(!ok){w.errors++;w.streak=0;w.due=now+60;if(w.level===4)w.level=3}
 else if(!event.blind||event.help||event.guess||w.tries===1){w.streak=0;w.due=now+90}
 else{
  w.recalls++;w.streak++
  if(w.streak>=2&&w.level<4){w.level++;w.streak=0}
  w.due=now+[180,600,3600,86400,604800][w.level]
 }
 return ok
}
paths.push('M2 5h16v15H2zM6 5V2h16v15h-4M6 16l4-8 4 8M8 13h4','M3 3h7v7H3zM14 14h7v7h-7zM17 3v7M14 6.5h6M3 17h7')
function fillFields(q,r,i,disabled){
 return '<div class=fillSet>'+Array.from({length:q.blanks},(_,j)=>'<label><b>'+serial(j)+'</b><input autocomplete=off spellcheck=false maxlength=120 data-blank="'+i+'" data-slot="'+j+'" placeholder="第 '+(j+1)+' 空" value="'+E(r.x[j])+'" '+disabled+'><span class=blankPreview data-pv="'+i+':'+j+'"></span><button type=button class=blankMath data-mathpad="'+i+':'+j+'" aria-label="第 '+(j+1)+' 空数学键盘" title="数学键盘">ƒ</button></label>').join('')+'<small>按题干顺序填写 · 支持 $LaTeX$ 实时预览 · 全部填对得分 · 英文字母不区分大小写</small></div>'
}
function editBlank(el){
 if(page!==8||D.pending)return
 const i=+el.dataset.blank,r=D.answers[i]
 const x=Array.from($('#q'+i).querySelectorAll('[data-blank]'),v=>v.value)
 r.x=x.some(z=>z.trim())?x:[]
 if(r.c==='unknown'&&r.x.length){r.c='unmarked';$('#q'+i+' [data-a^="unknown"]').classList.remove('active')}
 D.index=i;refreshNumber(i);$('#progress').textContent='已答 '+progress(D)+' / '+P.q.length;const mp=$('#mProgress');if(mp)mp.textContent='已答 '+progress(D)+' / '+P.q.length;const mb=$('#mBar');if(mb)mb.style.width=(progress(D)*100/P.q.length)+'%';const mc=$('#mCardCount');if(mc)mc.textContent=progress(D)+'/'+P.q.length;$('#bar').innerHTML=bar(progress(D)*100/P.q.length)
 previewBlank(el)
 run(save)
}
function uncertain(q,r,i,disabled){
 if(q.t==='fill'||r.c!=='guessed')return ''
 const pair=r.pair||[]
 return '<div class=uncertain><small>哪两个选项容易混淆？选填 · 不改变答案</small>'+row(Object.keys(q.o).map(k=>btn(k,'doubt:'+i,pair.includes(k)?'active':'',disabled+' data-key="'+k+'" aria-pressed="'+pair.includes(k)+'"')).join('')+tag(pair.length===2?pair.join(' / '):pair.length?'再选一项':'可跳过'))+'</div>'
}
const english=()=>H?.subjects.find(x=>x.name==='英语')
function noEnglish(){modal('<h2>还没有英语学科</h2><p>记单词需要名为「英语」的学科。创建后就能让 AI 分批添加单词。</p>'+split(btn('取消','close')+btn('创建英语','wcCreate','primary')))}

const stages=['初识','补半词','留线索','全词默写','间隔复测']
const speaker=btn('<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>','wcVoice','voice','aria-label="朗读单词"')
let wordPage=0,wordTerm='',ledger=[]
async function wordDesk(){
 await loadSounds();const session=readRound()
 if(session?.folio&&!session.paused)return scene(session)
 if(session&&!session.paused)return practiceCard(session)
 if(!browsing)return folioHome(null,session,'')
 const data=await api('words?mode='+wordFilter+'&sort='+wordSort+'&q='+encodeURIComponent(wordTerm)+'&offset='+wordPage*20),m=data.summary;ledger=data.rows
 if(!data.rows.length&&wordPage){wordPage=0;return wordDesk()}
 const head='<div class=wordLedger>'+split('<h3>词条索引 · '+m.total+'</h3>'+row(btn('‹','wcPage:'+(wordPage-1),'',wordPage?'':'disabled')+'<small>'+(wordPage+1)+(wordTerm||wordFilter!=='all'?'':' / '+Math.max(1,Math.ceil(m.total/20)))+'</small>'+btn('›','wcPage:'+(wordPage+1),'',data.next?'':'disabled')))+wordControls()+row('<input type=search id=wordSearch placeholder="搜单词或中文" value="'+E(wordTerm)+'">'+btn('查找','wcFind')+(wordTerm?btn('清除','wcClear','link'):''))
 return folioHome(data,session,head)
}
function practiceCard(r){
 if(!r.queue.length)return card(stampLabel('ROUND  /  练习回执')+'<h2>这一轮完成了</h2><p>练习 '+r.total+' 次 · 独立答对 '+r.correct+' 次 · 错误 '+r.errors+' 次</p><p>看卡后补全只算练习。未到期的词会在之后的轮次出现。</p>'+btn(r.events.length?'保存并返回词簿':'已保存 · 返回词簿','wcSync','primary'),'roundDone')
 const item=r.queue[0],w=r.words[item.i],mask=maskFor(w),test=r.phase==='test',show=r.phase==='meaning',feedback=r.phase==='ok'
 const prompt=test?'<p class=gloss>'+E(w.meaning)+'</p><div class=letters>'+[...w.word].map((c,i)=>mask.includes(i)?'<input class=gapLetter aria-label="第 '+(i+1)+' 个字母" value="'+E(r.typed?.[i])+'" data-pos="'+i+'" lang=en autocomplete=off autocorrect=off autocapitalize=off spellcheck=false maxlength=1>':'<span>'+E(c)+'</span>').join('')+'</div>'+row(btn('想不起来','wcSkip')+(item.blind?btn('猜的','wcGuess',item.guess?'active':''):'')+btn('核对 ↵','wcCheck','primary')):
 '<div class=wordFace>'+E(w.word)+' '+speaker+'</div>'+extras(w)+(show||feedback?'<p class=gloss>'+E(w.meaning)+'</p><p>'+E(w.example)+'</p><small>'+E(lesson(w).translation)+'</small>':'')+(feedback?'<p>'+E(r.message)+'</p>':r.wrong?'<p class=wrong>上次填写「'+E(r.wrong)+'」 · 再看一遍拼写</p>':'')+btn(feedback?'下一步 →':show?'记好了，开始补全':'翻看中文','wcNext','primary')
 return '<div class=recall>'+split(stampLabel('RECALL   /   '+(item.help?'已提示 · 不计独立正确':item.blind?'穿插复测':'看卡练习'))+btn('暂停并保存','wcPause','link'))+'<div class=wordGrid><section class=wordTicket>'+split(tag(stages[w.level])+'<small>本轮第 '+(r.total+(feedback?0:1))+' 次</small>')+'<div class=wordBody>'+prompt+'</div><div class=quick>'+[0,1,2,3,5].map((k,j)=>btn(['字母','音标','拆音','朗读','跟读'][j],'libLookup:'+k,'link')).join('')+'</div></section><aside class=ladder>'+stampLabel('SPELLING  /  挖空进度')+stages.map((t,i)=>'<div class="'+(i===w.level?'on':'')+'">'+serial(i)+'　'+t+(i===w.level&&i<4?'　'+w.streak+' / 2':'')+'</div>').join('')+'<p>每级独立连对两次晋级。看卡后练习不计入连对。错题会重新出现。</p><small>本轮独立正确 '+r.correct+' 次 · '+r.events.length+' 条待同步</small></aside></div></div>'
}
function drawRound(r){
 saveRound(r)
 if(page!==10)return
 $('#view').innerHTML=practiceCard(r)
 focusGap();roundVoice()
}
function advanceWord(r){
 r.queue.shift();r.wrong=''
 r.phase=r.queue[0]?.blind?'test':'front'
}
async function syncRound(r,leave=false){
 if(r.events.length){await api('practice',{batch:r.batch,events:r.events});if(r.events.some(e=>e.day===studyDay())&&H.today?.[0]&&!H.today[0].mark&&!H.today[0].off)H.today[0].mark='auto'}
 r.events=[];r.batch=crypto.randomUUID()
 if(leave){if(r.queue.length){r.paused=true;saveRound(r)}else discardRound();wordPage=0;stopSound();return go(10)}
 drawRound(r)
}
async function wordAction(a,i,b){
 if(['wcEdit','wcRemove','wcSave'].includes(a)&&ledger[i]&&readRound()?.words.some(w=>w.id===ledger[i].id))return toast('请先结束已暂停的练习');if(a==='wcRead')return pronounce(ledger[i].word,{el:b})
 if(a==='wcFind'||a==='wcClear'){wordTerm=a==='wcClear'?'':$('#wordSearch').value.trim();wordPage=0;return go(10)}
 if(a==='wcAdd'||a==='wcEdit'){
  const w=a==='wcEdit'?ledger[i]:null
  return modal('<h2>'+(w?'编辑单词':'手动加词')+'</h2><div class=editSheet><label>英文单词<input id=editWord maxlength=48 value="'+E(w?.word)+'" placeholder="student"></label><label>中文释义<input id=editMeaning maxlength=160 value="'+E(w?.meaning)+'" placeholder="学生"></label><label>插画 · 本机（选填）<select id=editIcon><option value="">随单词自动匹配</option>'+Object.keys(atelier.shapes).map(k=>'<option value="'+k+'" '+(w&&k===localStorage.getItem(prefix+'art8:'+w.word.toLowerCase())?'selected':'')+'>图案 · '+k+'</option>').join('')+'</select></label><details><summary>自定义图标 · SVG 路径</summary><label>100 × 100 坐标，仅填 path 的 d 属性，留空则使用上方图标<textarea id=editPath maxlength=2400>'+E(path8(w?.word||''))+'</textarea></label></details><label>例句（选填）<textarea id=editExample maxlength=240>'+E(w?.example)+'</textarea></label>'+(w?'<small>修改拼写将重置此词进度。只改释义、例句或字母大小写会保留进度。</small>':'')+'</div>'+split(btn('取消','close')+btn('保存','wcSave:'+(w?i:-1),'primary')))
 }
 if(a==='wcSave'){
  const w=ledger[i],word=$('#editWord').value.trim(),meaning=$('#editMeaning').value.trim(),example=$('#editExample').value.trim()
  const geometry=$('#editPath').value.trim(),chosen=$('#editIcon').value
  if(geometry&&!valid8(geometry))return toast('请仅填写合法的 SVG path 路径，以 M 或 m 起始')
  const reset=!!w&&w.word.toLowerCase()!==word.toLowerCase()
  if(reset&&!confirm('确认修改拼写并重置该词的练习进度？'))return
  b.disabled=true
  try{await api('word',{action:w?'edit':'create',id:w?.id,tries:w?.tries,word,meaning,example,reset})
    try{
      localStorage.setItem(prefix+'art8:'+word.toLowerCase(),chosen)
      localStorage.setItem(prefix+'path8:'+word.toLowerCase(),geometry)
    }catch{toast('单词已保存，但本机没有足够空间保存插画')}
    $('dialog').close();wordTerm='';wordPage=0;await go(10);toast('词条已保存')
  }finally{b.disabled=false}
  return
 }
 if(a==='wcRemove')return removeWord(ledger[i])
 if(a==='wcCreate'){
  b.disabled=true
  try{await api('subject',{name:'英语'});$('dialog').close();page=10;return await home()}finally{b.disabled=false}
 }
 if(a==='wcPrompt'){
  const msg='请读取 '+location.origin+'/ai/study-atlas/SKILL.md 和 references/words.md。'+(usesHTTP()?'仅用已配置的 HTTP 工具 '+base+'/api/ai，凭证由工具注入。':'仅用 Cloudflare 插件连接 D1 study-atlas。')+'查英语学习进度和词库。仅从我已学或明确指定的范围选最多 5 个未收录的单词，带中文释义和简短例句。范围不明先问我。批量添加并核验，简短报告结果。'
  try{await navigator.clipboard.writeText(msg);toast('已复制 · 发给 AI 后刷新词库')}catch{modal('<textarea readonly rows=8>'+E(msg)+'</textarea>'+btn('关闭','close'))}
  return
 }
 if(a==='wcPage'){wordPage=i;return go(10)}
 if(a==='wcDiscard'){discardRound();$('dialog').close();return go(10)}
 busy=true
 try{
  if(a==='wcStart'){meter(true);
   const {rows}=await api('words?mode=deck')
   if(!rows.length)return await go(10)
   const queue=rows.map((w,i)=>({i,blind:w.tries>0&&w.errors<w.tries}))
   return drawRound({words:rows,queue,phase:queue[0].blind?'test':'front',events:[],batch:crypto.randomUUID(),total:0,correct:0,errors:0})
  }
  const r=readRound()
  if(!r)return
  if(r.events.length>=10&&!['wcPause','wcSync'].includes(a))return await syncRound(r,false);if(a==='wcSync'||a==='wcPause'){$('dialog').close();return await syncRound(r,true)}
  const item=r.queue[0],w=r.words[item.i]
  if(a==='wcGuess'){item.guess=!item.guess;saveRound(r);b.classList.toggle('active',item.guess);return}if(a==='wcVoice')return pronounce(w.word)
  if(a==='wcNext'){stopSound();
   if(r.phase==='ok')advanceWord(r)
   else r.phase=r.phase==='front'?'meaning':'test'
  }
  if(a==='wcCheck'||a==='wcSkip'){
   const input=a==='wcSkip'?'':gaps().map(x=>x.value).join('')
   if(a==='wcCheck'&&(!/^[a-z]+$/i.test(input)||input.length!==maskFor(w).length))return toast('只需按顺序填写空缺的英文字母')
   const event={id:w.id,tries:w.tries,input,blind:item.blind&&!item.guess&&!item.help,guess:!!item.guess,help:!!item.help,day:studyDay(),seconds:meter(true)},before=w.level
   r.typed={};r.events.push(event);r.total++
   if(gradeWord(w,event,Math.floor(Date.now()/1000))){
    r.phase='ok'
    if(event.blind)r.correct++
    r.message=before<w.level?'拼对了 · 晋级「'+stages[w.level]+'」':event.blind?'独立回忆正确':'补全正确 · 已安排复测'
    if(!event.blind&&!item.repeat&&w.level<4&&r.queue.length>=3)r.queue.splice(3,0,{i:item.i,blind:true,repeat:true})
   }else{
    r.errors++;r.wrong=input||'未填写';item.blind=false;item.guess=false;item.repeat=false;r.phase='front'
   }
  }
  drawRound(r)
  if(r.events.length>=10||!r.queue.length)await syncRound(r,false)
 }catch(e){
  if(e.status===409)return modal('<h2>词库已更新</h2><p>'+E(e.message)+'。更新前的练习不会覆盖新进度。</p>'+row(btn('取消','close')+btn('放弃本轮并刷新','wcDiscard','danger')))
  if(readRound()?.events?.length>=10)modal('<h2>同步暂未完成</h2><p>'+E(e.message)+'。本轮保留在此标签页。</p>'+btn('重试保存','wcPause'))
  throw e
 }finally{busy=false}
}
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.target.id==='wordSearch')$('[data-a=wcFind]')?.click();if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.gapLetter')){e.preventDefault();$('[data-a=wcCheck],[data-a=fxCheck]')?.click()}
})
document.addEventListener('keydown',e=>{
 if(page!==8||!P||!D||D.pending||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
 if(document.querySelector('dialog')?.open)return
 const pad=document.querySelector('.scratchPad');if(pad&&!pad.hidden)return
 if(document.querySelector('.exam.sheetOn'))return
 const t=e.target,tag=(t?.tagName||'').toLowerCase()
 const typing=tag==='textarea'||(tag==='input'&&!['radio','checkbox'].includes(t.type))||t?.isContentEditable
 if(typing)return
 if((e.key==='Enter'||e.key===' ')&&t?.closest?.('button,a'))return
 const k=e.key
 if(k==='ArrowUp'||k==='k'||k==='K'){e.preventDefault();return examStep(-1)}
 if(k==='ArrowDown'||k==='j'||k==='J'||k==='n'||k==='N'||k==='Enter'){e.preventDefault();return examStep(1)}
 if(k==='m'||k==='M'){e.preventDefault();return clickQ(activeIndex(),'flag')}
 if(k==='f'||k==='F'){e.preventDefault();return $('[data-a=scratch]')?.click()}
 if(k==='t'||k==='T'){e.preventDefault();return readCurrent()}
 if(k==='g'||k==='G'){e.preventDefault();return clickQ(activeIndex(),'guessed')}
 if(k==='x'||k==='X'){e.preventDefault();return clickQ(activeIndex(),'unknown')}
 if(/^[a-dA-D]$/.test(k)){e.preventDefault();return selectOption(k.toUpperCase())}
})
function oldTools(){
 return '<div class=labGrid><section class=labNote>'+stampLabel('01  /  COVER & RECALL')+'<h2>遮挡背诵</h2><p>每行一条，把要回忆的部分放在竖线后。点击遮条逐个揭晓。</p><textarea id=labSource rows=6 maxlength=6000 placeholder="队列的特点 | 先进先出&#10;栈的特点 | 后进先出"></textarea>'+row(btn('盖住答案','labCover','primary')+btn('打乱顺序','labShuffle'))+'<div id=covered></div></section><section class=labNote>'+stampLabel('02  /  ONE MINUTE')+'<h2>一分钟白纸</h2><p>写下一个主题，合上资料，凭记忆写出要点。时间到后自己核对遗漏。</p><input id=labTopic placeholder="例如：算法的五个特性"><div id=labTime>01:00</div><textarea id=labRecall rows=4 placeholder="从记得的第一点开始写…"></textarea>'+row(btn('开始回忆','labTimer','primary')+btn('重置计时','labReset'))+'</section></div><p class=muted>临时练习 · 不上传、不保存，离开页面后清空。</p>'
}
let labTimer
function labAction(a,b){
 if(a==='labFlip'){b.classList.toggle('hiddenInk');b.setAttribute('aria-expanded',String(!b.classList.contains('hiddenInk')));return}
 if(a==='labCover'||a==='labShuffle'){
  const lines=$('#labSource').value.split(/\n/).map(x=>x.split(/[|｜]/)).filter(x=>x[0]?.trim()&&x[1]?.trim())
  if(!lines.length)return toast('用竖线隔开提示和答案，每行一条')
  if(a==='labShuffle')for(let n=lines.length-1;n;n--){let j=Math.floor(Math.random()*(n+1));[lines[j],lines[n]]=[lines[n],lines[j]]}
  $('#covered').innerHTML=lines.map(([q,...rest])=>split('<span>'+E(q)+'</span>'+btn('<span>'+E(rest.join('|'))+'</span>','labFlip','hiddenInk','aria-expanded="false" aria-label="切换答案"'))).join('')
  return
 }
 clearInterval(labTimer)
 const face=$('#labTime'),start=$('[data-a=labTimer]')
 face.textContent='01:00';start.disabled=a==='labTimer'
 if(start.disabled){
  const end=Date.now()+60000;$('#labRecall').focus()
  labTimer=setInterval(()=>{
   const left=Math.max(0,Math.ceil((end-Date.now())/1000))
   face.textContent=left?time(left).slice(3):'时间到 · 核对要点'
   if(!left||!face.isConnected){clearInterval(labTimer);start.disabled=false}
  },250)
 }
}

function removeWord(w){
 const heading='删除单词',word=w.word,title=w.word+' · '+w.meaning,lines=['此词的释义和例句',w.tries+' 次练习的进度及复习计划']
 const dialog=$('dialog')
 modal('<div class=removal><section><header>'+trash+'<h2>'+heading+'？</h2></header><p>将永久删除 <strong>'+E(title)+'</strong>，此操作无法撤销。</p><ul>'+lines.map(t=>'<li>'+E(t)+'</li>').join('')+'</ul><p class=remains>'+'保留其他词条和已有试卷。</p><div class=proofRow>输入 '+btn('<code>'+E(word)+'</code>'+copyShape,'copyProof','proofCopy','aria-label="复制确认内容" title="复制确认内容"')+' 以确认<span id=copyState role=status></span></div><input id=proofInput aria-label="输入'+'英文单词'+'以确认" placeholder="'+E(word)+'" autocomplete=off spellcheck=false autocapitalize=off><div class=proofMessage role=alert></div></section><footer>'+btn('取消','close','cancelRemoval')+btn('永久删除','confirmRemoval','confirmRemoval','disabled')+'</footer></div>')
 const input=$('#proofInput'),confirm=$('.confirmRemoval'),copy=$('.proofCopy'),cancel=$('.cancelRemoval'),msg=$('.proofMessage')
 const block=e=>{if(busy)e.preventDefault()}
 dialog.addEventListener('cancel',block)
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',block),{once:true})
 input.oninput=()=>{confirm.disabled=input.value!==word;msg.textContent=''}
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(word);$('#copyState').textContent='已复制';input.focus()}
  catch{const r=document.createRange();r.selectNodeContents(copy.querySelector('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);$('#copyState').textContent='已选中，请手动复制'}
 }
 confirm.onclick=async()=>{
  if(busy||input.value!==word)return
  busy=true;confirm.disabled=cancel.disabled=input.disabled=copy.disabled=true;confirm.textContent='正在删除…'
  try{

   await api('word',{action:'delete',id:w.id,confirm:input.value,tries:w.tries})
   dialog.close();await go(10);toast('单词已删除')
  }catch(e){msg.textContent=e.message;cancel.disabled=false;confirm.textContent='永久删除';if(e.status!==409)input.disabled=confirm.disabled=copy.disabled=false}
  finally{busy=false}
 }
}

function gaps(){return [...document.querySelectorAll('.gapLetter')]}
function focusGap(){
 const fields=gaps()
 ;(fields.find(x=>!x.value)||fields[0])?.focus({preventScroll:true})
}
function keepGaps(){
 const r=readRound()
 if(!r||r.lock)return
 r.typed=Object.fromEntries(gaps().map(el=>[el.dataset.pos,el.value]))
 saveRound(r)
}
document.addEventListener('focusin',e=>{if(e.target.matches('.gapLetter'))e.target.select()})
document.addEventListener('click',e=>{if(e.target.matches('.gapLetter'))e.target.select()})
document.addEventListener('input',e=>{
 const el=e.target
 if(!el.matches('.gapLetter')||e.isComposing)return
 el.value=el.value.replace(/[^A-Za-z]/g,'').slice(-1)
 const fields=gaps()
 keepGaps()
 if(el.value)(fields[fields.indexOf(el)+1]||fields.find(x=>!x.value))?.focus()
})
document.addEventListener('keydown',e=>{
 if(!e.target.matches('.gapLetter')||e.isComposing)return
 const fields=gaps(),i=fields.indexOf(e.target)
 if(e.key==='Backspace'&&!e.target.value&&i>0){
  e.preventDefault();fields[i-1].value='';fields[i-1].focus();keepGaps()
 }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();fields[i+(e.key==='ArrowLeft'?-1:1)]?.focus()
 }
})
document.addEventListener('paste',e=>{
 if(!e.target.matches('.gapLetter'))return
 markHint();e.preventDefault()
 const fields=gaps(),start=fields.indexOf(e.target),letters=e.clipboardData.getData('text').replace(/[^a-z]/gi,'')
 for(let i=0;i<letters.length&&start+i<fields.length;i++)fields[start+i].value=letters[i]
 keepGaps();focusGap()
})

paths.push('M3 5h18v16H3zM3 10h18M8 3v5M16 3v5M8 15l3 3 5-5')
