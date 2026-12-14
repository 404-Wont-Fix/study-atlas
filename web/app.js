'use strict'
const $=s=>document.querySelector(s),root=$('#root'),ls=localStorage,standard=location.hostname==='study.tianjiaji.top'?'https://api-study.tianjiaji.top':'https://api-study-atlas.pages.dev',names=['学习概览','试卷中心','答题记录','错题本','知识点','学习统计','教学档案','系统设置','专注答题','答题结果']
const paths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5','M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5M12 7v5l4 2','M5 3h14v18l-7-5-7 5zM10 8l4 4m0-4-4 4','M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5','M4 20V10m8 10V4m8 16v-6','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14','M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-7 2v4','M21 12a9 9 0 1 1-9-9 9 9 0 0 0 9 9z','M21 11a9 9 0 1 0-2 7M21 4v7h-7','M4 12h16m-7-7 7 7-7 7','M4 12l5 5L20 6']
const icon=i=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>',logo='<div class="logo"><i>'+icon(6)+'</i><span>拾页<small>STUDY ATLAS</small></span></div>'

const E=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),btn=(label,a,cls='',extra='')=>'<button type=button data-a="'+E(a)+'" class="'+cls+'" '+extra+'>'+label+'</button>',card=(s,c='')=>'<section class="card '+c+'">'+s+'</section>',row=s=>'<div class=row>'+s+'</div>',split=s=>'<div class=split>'+s+'</div>',tag=s=>'<span class=pill>'+E(s)+'</span>',empty=(s='暂无记录',i=6)=>'<div class=empty><div class=tile>'+icon(i)+'</div>'+s+'</div>',bar=n=>'<div class=bar><i style="width:'+n+'%"></i></div>',pct=(n,d)=>d?Math.round(n/d*100)+'%':'—',sum=(a,k)=>a.reduce((s,x)=>s+x[k],0),time=n=>[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':'),date=x=>new Date(x.replace(' ','T')+'Z').toLocaleString('zh-CN',{hour12:false}),choose=(id,list,v)=>'<select aria-label="'+E(list[0][1])+'" id="'+id+'">'+list.map(([k,t])=>'<option value="'+E(k)+'" '+(v==k?'selected':'')+'>'+E(t)+'</option>').join('')+'</select>'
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
if(!res.ok||val.error)throw Object.assign(Error(val.error||'请求失败'),{status:res.status})
return val}
async function api(path,data){try{return await request(base,token,path,data)}catch(e){if(e.status===401)connect(e.message);throw e}}

function connect(msg=''){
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
stamp=Date.now();if(resume&&await resumeDesk())return;await go(page===8?1:page)
}
async function list(key,size=50){if(cache[key])return cache[key];let all=key==='history'?[...H.history]:await api(key);while(all.length%size===1&&all.length>size){all.pop();let next=await api(key+'?offset='+all.length);all.push(...next);if(next.length<=size)break}return cache[key]=all}
const selected=a=>a.filter(x=>!sub||x.s===sub),subject=s=>H.subjects.find(x=>x.s===s)?.name||s,ds=p=>drafts.find(x=>x.p===p.p&&x.v===p.v),count=p=>H.counts.find(x=>x.p===p.p&&x.v===p.v),complete=r=>r.x.length||r.c==='unknown',progress=d=>d.answers.filter(complete).length
const mark='<svg width="43" height="44" viewBox="0 0 44 44" aria-hidden="true"><path fill="#fc542e" d="M3 11 29 2v31L3 42z"/><path fill="#ff9678" d="m9 8 30 4v29L9 37z"/><path fill="#ff542e" d="M9 8h22l10 10v19H9z"/><path fill="#972e1e" d="M31 8v10h10z"/><path stroke="#fff8dd" stroke-width="2.6" d="M15 19h10m-10 6h19m-19 6h12"/></svg>'
const brand='<div class=brand>'+mark+'拾页<span>STUDY<br>ATLAS</span></div>'
const navTitles=['学习桌','试卷夹','答题记录','错题本','知识点','学习统计','教学档案','设置']
const dateNow=new Date(),folio=()=>'<div class=folio><b>'+String(dateNow.getMonth()+1).padStart(2,'0')+' / '+String(dateNow.getDate()).padStart(2,'0')+'</b>　星期'+'日一二三四五六'[dateNow.getDay()]+'</div>'
const motif=(s,i)=>{
let k=({en:0,ds:1,math:2,cs:3})[s]??i%4
let paths=[
'<text x="8" y="76" font-family="Georgia,serif" font-size="83" font-style="italic" fill="currentColor">Aa</text><path d="M9 83Q52 74 104 85" stroke-width="3" fill="none" stroke="currentColor"/><path d="m91 17 6 7 13-19" stroke="currentColor" stroke-width="4" fill="none"/>',
'<g stroke="currentColor" stroke-width="3" fill="none"><path d="M54 15 23 49 9 82M23 49l21 32m10-66 34 34 20 31M88 49 74 80"/><circle cx="54" cy="15" r="11" fill="currentColor"/><circle cx="23" cy="49" r="10" fill="var(--folder)"/><circle cx="88" cy="49" r="10" fill="currentColor"/><circle cx="9" cy="82" r="7" fill="currentColor"/><circle cx="44" cy="82" r="8" fill="var(--folder)"/><circle cx="74" cy="82" r="8" fill="var(--folder)"/><circle cx="108" cy="82" r="7" fill="currentColor"/></g>',
'<g fill="none" stroke="currentColor"><path d="M4 54H114l-7-5m7 5-7 5M32 94V7l-5 6m5-6 5 6" stroke-width="2"/><path d="M2 77Q19 93 38 52T78 42 115 23" stroke-width="4"/><path d="M48 34v19m8-28v29m8-30v30m8-22v22m8-10v10" stroke-width="3" opacity=".6"/></g><circle cx="61" cy="23" r="5" fill="currentColor"/>',
'<g transform="rotate(-8 60 52)" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="9" y="10" width="98" height="66" rx="9" fill="currentColor"/><rect x="9" y="5" width="98" height="65" rx="9" fill="var(--folder)"/><path d="M9 21h97M26 32l13 11-13 10m21 0h22M57 76v12m-24 0h49" fill="none"/><circle cx="20" cy="13" r="1.5"/><circle cx="28" cy="13" r="1.5"/></g>'
]
return '<svg class=motif viewBox="0 0 120 100" aria-hidden="true">'+paths[k]+'</svg>'}
const clipArt='<svg class=clip viewBox="0 0 52 96" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M38 35V20C38-2 9-2 9 20v52c0 25 35 25 35 0V32c0-17-23-17-23 0v36c0 8 11 8 11 0V40" stroke="#24201e36" stroke-width="6" transform="translate(1 2)"/><path d="M38 35V20C38-2 9-2 9 20v52c0 25 35 25 35 0V32c0-17-23-17-23 0v36c0 8 11 8 11 0V40" stroke="#ec4c2c" stroke-width="4"/></svg>'
const spine='<div class=spine></div>'
function shell(){
root.innerHTML='<div class=top><div class=mast>'+brand+'<nav>'+navTitles.slice(0,7).map((n,i)=>btn(n,'nav:'+i,i===page?'active':'')).join('')+'</nav>'+row(btn(icon(8),'theme','','aria-label="切换主题"')+btn(icon(7),'nav:7',page===7?'active':'','aria-label="系统设置"'))+'</div></div><main><header class=split><div class=row><h1>'+(page===0?'我的学习桌':page===1?'试卷夹':names[page])+'</h1>'+(page===0?folio():'')+'</div>'+(page===7?'<span class=p-tip>'+icon(7)+' 本机设置</span>':row('<span id=net>'+(navigator.onLine?'已连接':'离线')+'</span>'+(page===8?'':(page===0?btn('全部学科','subject:-1',sub?'':'active'):choose('sub',[['','全部学科'],...H.subjects.map(x=>[x.s,x.name])],sub))+btn(icon(9)+'刷新','refresh','','aria-label="刷新"'))))+'</header><div id=view class=stack><div class=inline-wait role=status><i></i>正在加载…</div></div></main>'
}
function folder(s,i){
let ps=H.papers.filter(x=>x.s===s.s),n=ps.filter(x=>!count(x)||ds(x)).length
return btn('<small>NO. '+String(i+1).padStart(2,'0')+'</small><b>'+E(s.name)+'</b><span>'+(n?n+' 套待完成':ps.length?'已完成 '+ps.length+' 套':'尚未发卷')+'</span>'+motif(s.s,i),'subject:'+i,'folder f'+i%4+(sub===s.s?' picked':''),'aria-pressed="'+(sub===s.s)+'"')
}
let noteText='';let reqKind='综合复习',reqCount='10',reqSub='',reqNum='1'
function slip(){
return '<section class=slip>'+clipArt+'<small class=mono>REQUEST　/　01</small><h2>出卷便笺</h2><label>学科 '+choose('reqSub',H.subjects.map(x=>[x.s,x.name]),sub||reqSub)+'</label><label>训练方向 '+choose('reqKind',['综合复习','专项强化','错题复测','阶段测验'].map(x=>[x,x]),reqKind)+'</label><label>数量 '+row(choose('reqNum',[1,2,3,4,5].map(x=>[x,x+' 套']),reqNum)+choose('reqCount',[5,8,10,15,20,30,50,80,100,150,200,300,400].map(x=>[x,x+' 题 / 套']),reqCount))+'</label><textarea id=scope rows=2 maxlength=1200 placeholder="补充范围，例如只考前两课，不加新词">'+E(noteText)+'</textarea>'+btn('复制出卷指令 '+icon(10),'request','primary')+'<small>粘贴到已连接 Cloudflare 的 ChatGPT 对话。</small></section>'
}
function dashboard(){
let ps=selected(H.papers),todo=ps.filter(p=>!count(p)||ds(p)).sort((a,b)=>(ds(b)?.updated||0)-(ds(a)?.updated||0)),p=todo[0],h=selected(H.history),tasks=selected(H.tasks),submitted=sum(H.counts.filter(c=>ps.some(p=>p.p===c.p)),'times')
return '<div class=folders>'+H.subjects.map(folder).join('')+'</div><div class=desk><div class=pad>'+spine+split('<h2>'+(p&&ds(p)?'上次停在这里':'待答试卷')+' <sup>'+todo.length+'</sup></h2>'+btn('试卷夹 ↗','nav:1','link'))+(p?'<div class=activepaper>'+split(tag(subject(p.s))+'<small>'+E(p.p)+'　/　V.'+p.v+'</small>')+'<h2>'+E(p.title)+'</h2><p>'+E(p.type)+'　·　'+p.n+' 题　·　'+p.total+' 分</p>'+ (ds(p)?bar(progress(ds(p))*100/p.n)+'已完成 '+progress(ds(p))+' 题　':'')+btn((ds(p)?'继续答题':'开始答题')+icon(10),'start:'+p.p,'primary')+'</div>'+todo.slice(1,4).map(x=>'<div class="line split"><b>'+E(x.title)+'</b>'+btn(ds(x)?'继续':'开始','start:'+x.p,'link')+'</div>').join(''):'<div class=first><div class=stamp>拾 页<br>待 印</div><b>'+(ps.length?'已完成当前试卷':'这里等着你的第一份试卷')+'</b><p>'+(ps.length?'可以回顾作答，或用便笺安排复测。':'在出卷便笺选好范围，复制给 ChatGPT。<br>收到发布回执后，刷新学习桌。')+'</p>'+btn(icon(9)+' 查收新试卷','refresh')+'</div>')+'<div class=footnote>'+btn('<em>'+selected(drafts).length+'</em> 本机草稿','draftlist')+btn('<em>'+submitted+'</em> 交卷记录','nav:2')+btn('<em>'+tasks.length+'</em> 复习任务','nav:6')+'</div></div>'+slip()+'</div><div class=bottomdesk><section>'+split('<h2>最近交卷</h2>'+btn('全部记录 ↗','nav:2','link'))+(h.slice(0,3).map(record).join('')||'<p>尚无交卷记录</p>')+'</section><section><h2>复习计划</h2>'+(tasks.slice(0,3).map(task).join('')||selected(H.subjects).filter(x=>x.progress).map(x=>rich(x.progress)).join('')||'<p>暂无复习计划。</p>')+'</section></div>'
}
function paperCard(p){
let d=ds(p),c=count(p),i=H.subjects.findIndex(x=>x.s===p.s)
return '<article class="paper f'+i%4+'">'+split('<b>'+E(subject(p.s))+'</b><small>'+E(p.p)+'　v'+p.v+'</small>')+'<h3>'+E(p.title)+'</h3><small>'+E(p.type)+'　/　'+p.n+' 题　/　'+p.total+' 分<br>'+date(p.created)+'</small>'+rich(p.note)+(d?bar(progress(d)*100/p.n):'')+'<div class=tear>'+split('<small>'+(d?(d.pending?'等待重试':'已答 '+progress(d)+' / '+p.n):c?'已完成 · '+c.times+' 次':'待完成')+'</small>'+row((c?btn('历史','past:'+p.p,'link'):'')+btn(d?'继续答题':c?'再做一次':'开始答题','start:'+p.p,'primary')))+'</div></article>'}

async function go(n){if(n!==8)stop();page=n;let seq=++epoch;drafts=(await local('getAll','d:')).sort((a,b)=>b.updated-a.updated);shell();scrollTo(0,0);let view=$('#view'),html=await [dashboard,papers,historyView,errors,mastery,stats,teaching,settings,exam,result][n]();if(seq!==epoch)return;view.innerHTML=html;renderRich();if(n===8){tick();if(!restoring&&D.mode==='all'&&D.index)seek('q',D.index)}}
function metric(t,n,i,b){return card(row('<div class=tile style="background:var(--'+b+')">'+icon(i)+'</div><div><small>'+t+'</small><strong>'+n+'</strong></div>'),'metric')}
function record(a){return '<div class="split line"><div><b>'+E(a.title)+'</b><br><small>'+E(a.p)+' · v'+a.v+' · '+date(a.created)+' · '+time(a.seconds)+'</small></div>'+row('<b>'+a.score+' / '+a.total+'</b>'+btn('查看结果','result:'+a.id))+'</div>'}
function search(hint){return '<input id=query placeholder="'+hint+'" value="'+E(query)+'">'}
function papers(){let ps=selected(H.papers);return row(search('搜索标题或编号')+choose('filter',[['','全部状态'],['todo','待完成'],['draft','有草稿'],['done','已提交']],filter)+choose('kind',[['','全部类型'],...[...new Set(ps.map(p=>p.type))].map(t=>[t,t])],kind))+'<div class=grid id=items>'+paperItems()+'</div>'}
function paperItems(){return selected(H.papers).filter(p=>(p.p+p.title).toLowerCase().includes(query.toLowerCase())&&(!kind||p.type===kind)&&(!filter||({todo:!count(p)||ds(p),draft:ds(p),done:count(p)})[filter])).map(paperCard).join('')||card(empty('没有匹配的试卷',1)+btn('查看发布说明','guide'))}
function historyItems(){return selected(cache.history).filter(a=>(a.p+a.title).toLowerCase().includes(query.toLowerCase())&&(!day||new Date(a.created.replace(' ','T')+'Z').toLocaleDateString('sv-SE')===day)).map(record).join('')||empty()}
async function historyView(){await list('history');return row(search('试卷编号或标题')+'<input aria-label="日期" id=day type=date value="'+day+'">')+'<section class=card id=items>'+historyItems()+'</section>'}
let md,loading
const rich=s=>s?'<div class=rich data-md="'+E(s)+'">'+E(s)+'</div>':''
function script(path){return new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/'+path;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function libs(){
let css=document.createElement('link');css.rel='stylesheet';css.href='https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css';document.head.append(css)
await Promise.allSettled(['markdown-it@14.1.1/dist/markdown-it.min.js','katex@0.16.22/dist/katex.min.js','@highlightjs/cdn-assets@11.11.1/highlight.min.js'].map(script))
if(!window.markdownit)throw Error('富文本加载失败，已保留原文')
md=window.markdownit({html:false,breaks:true,linkify:false});md.disable(['image','link','autolink'])
md.renderer.rules.fence=(ts,i)=>{let {info,content}=ts[i],lang=info.trim().split(/\s/)[0]||'text';return '<pre>'+split(E(lang)+btn('复制','copy'))+'<code>'+(window.hljs&&hljs.getLanguage(lang)?hljs.highlight(content,{language:lang,ignoreIllegals:true}).value:E(content))+'</code></pre>'}
md.inline.ruler.before('escape','formula',(s,silent)=>{
let start=s.pos;if(s.src[start]!=='$')return false
let block=s.src[start+1]==='$',del=block?'$$':'$',i=start+del.length,end=s.src.indexOf(del,i)
while(end>0&&s.src[end-1]==='\\')end=s.src.indexOf(del,end+del.length)
if(end<=i||(!block&&(/\s/.test(s.src[i])||/\s/.test(s.src[end-1])||/\d/.test(s.src[end+1]||''))))return false
if(!silent){let token=s.push('math','',0);token.content=s.src.slice(i,end);token.block=block}
s.pos=end+del.length;return true})
md.renderer.rules.math=(ts,i)=>{try{return katex.renderToString(ts[i].content,{displayMode:ts[i].block,trust:false,maxExpand:200,maxSize:12,throwOnError:true})}catch{return '<code>'+E(ts[i].content)+'</code>'}}
}
async function renderRich(scope=document){if(scope===document){setupSlip();setupNumberScroll();watchGroups()}if(!scope.querySelector('[data-md]'))return;try{await(loading??=libs());scope.querySelectorAll('[data-md]').forEach(el=>{el.innerHTML=md.render(el.dataset.md);el.removeAttribute('data-md')})}catch(e){toast(e.message)}}
let startAt,elapsed
function stop(){clearInterval(timer);if(release){release();release=null}}
function seconds(){return elapsed+Math.floor((Date.now()-startAt)/1000)}
function tick(){clearInterval(timer);timer=setInterval(()=>{if(!$('#clock')||D.pending)return;$('#clock').textContent=time(seconds());if(seconds()-D.seconds>=10)run(save)},1000)}
async function save(){if(!D.pending)D.seconds=seconds();D.updated=Date.now();let badge=$('#saved');if(badge)badge.textContent='保存中…';await local('put','d:'+D.p+':'+D.v+':'+D.id,D);if(badge)badge.textContent='✓ 已存本机'}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page===8&&release&&!D.pending)run(save)})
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
elapsed=D.seconds;startAt=Date.now();await save();await go(8)
}catch(e){stop();throw e}}
const types={single:'单选题',multi:'多选题',tf:'判断题'}
function question(i){
let q=P.q[i],r=D.answers[i],disabled=D.pending?'disabled':''
return '<section class="card question" id="q'+i+'">'+split(row(tag(types[q.t])+'<small>第 '+(i+1)+' 题 · '+q.pts+' 分</small>')+btn(r.flag?'★ 待检查':'☆ 待检查','flag:'+i,r.flag?'active':'',disabled))+'<br>'+(q.g?'<div class=material>'+rich(P.groups[q.g])+'</div>':'')+rich(q.stem)+Object.entries(q.o).map(([k,v])=>'<label class=option><input '+disabled+' type='+(q.t==='multi'?'checkbox':'radio')+' name="opt'+i+'" data-i="'+i+'" value="'+k+'" '+(r.x.includes(k)?'checked':'')+'><b>'+k+'</b>'+rich(v)+'</label>').join('')+row(btn('这道题我不会','unknown:'+i,r.c==='unknown'?'active':'',disabled)+btn('有印象，是猜的','guessed:'+i,r.c==='guessed'?'active':'',disabled)+btn('清空','clear:'+i,'link',disabled))+'</section>'
}
function numbers(){return D.answers.map(numberButton).join('')}
function numberButton(r,i){return btn((i+1)+(r.c==='unknown'?' ×':r.c==='guessed'?' ?':r.x.length?' ✓':'')+(r.flag?'★':''),'jump:'+i,(complete(r)?'active ':'')+(i===D.index?'now':''))}
function exam(){let i=D.index,one=D.mode==='one'
return split('<h3>'+E(P.title)+'</h3>'+row(btn(one?'切换整卷':'切换逐题','mode')+btn('返回试卷中心','nav:1')))+rich(P.note)+'<div class=exam><div class=stack>'+(one?question(i):chunks(P.q.length,question,'q'))+split((one&&i?btn('上一题','jump:'+(i-1)):'<span></span>')+(one&&i<P.q.length-1?btn('下一题 →','jump:'+(i+1),'primary'):btn(D.pending?'重试交卷':'提交试卷','submit','primary')))+'</div>'+card(clipArt+split('<b id=progress>已答 '+progress(D)+' / '+P.q.length+'</b><b id=clock>'+time(D.seconds)+'</b>')+'<div id=bar>'+bar(progress(D)/P.q.length*100)+'</div><small id=saved>✓ 已存本机</small><div class=numbers>'+numbers()+'</div><small>✓ 已答　? 猜测　× 不会　★ 检查</small><br><br>'+btn(D.pending?'重试交卷':'提交试卷','submit','primary')+(D.pending?'<p>已保留原提交，重试时不会重复计分。</p>':''),'side')+'</div>'}
function repaint(i){if(i!=null)$('#q'+i).outerHTML=question(i);refreshNumber(i);$('#progress').textContent='已答 '+progress(D)+' / '+P.q.length;$('#bar').innerHTML=bar(progress(D)*100/P.q.length);renderRich($('#q'+i));run(save)}
function modal(html){let el=$('dialog');el.innerHTML=html;el.showModal()}
function confirmSubmit(){let rs=D.answers,n=rs.filter(r=>r.c==='guessed'&&!r.x.length).length
modal('<h2>确认交卷</h2>'+[ ['总题数',rs.length],['正常作答',rs.filter(r=>r.x.length&&r.c==='unmarked').length],['猜测作答',rs.filter(r=>r.x.length&&r.c==='guessed').length],['主动不会',rs.filter(r=>r.c==='unknown').length],['未作答',rs.length-progress(D)],['待检查',rs.filter(r=>r.flag).length],['用时',time(D.pending?D.seconds:seconds())]].map(([t,v])=>split(t+'<b>'+v+'</b>')).join('')+(n?'<p>'+n+' 道猜测题没有选择，将按漏答提交。</p>':'')+'<br>'+split(btn('返回检查','close')+btn('确认提交','send','primary'))+'<p id=problem></p>')}
async function send(){
if(busy)return;busy=true;let b=$('[data-a=send]');b.disabled=true;b.textContent='提交中…'
try{
if(!D.pending){D.seconds=seconds();let {id,p,v,schema,seconds:duration,answers}=D;D.pending={id,p,v,schema,seconds:duration,answers:answers.map(r=>r.c==='guessed'&&!r.x.length?{...r,c:'unmarked'}:r)}}
await save();let r=await api('attempt',D.pending);if(r.id!==D.id)throw Error('未收到有效回执')
await local('delete','d:'+D.p+':'+D.v+':'+D.id);$('dialog').close();stop();currentId=r.id;page=9;cache={};await home()
}catch(e){$('dialog').close();if(page===8&&H){$('#view').innerHTML=exam();renderRich()}toast(e.message+' · '+(page===8?'草稿已保留':'请刷新记录'))}finally{busy=false}}
function answerStatus(r){return r.c==='unknown'?'主动不会':r.c==='guessed'?(r.earned?'猜对':'猜错'):r.chosen==='[]'?'漏答':r.earned?'正常答对':'正常答错'}
function detail(q,r,i,groups){return card(split(tag(answerStatus(r))+'<small>第 '+(i+1)+' 题 · '+r.earned+' / '+q.pts+' 分 '+(r.flag?'★':'')+'</small>')+(q.g&&groups?rich(groups[q.g]):'')+rich(q.stem)+Object.entries(q.o).map(([k,v])=>row('<b>'+E(k)+'</b>'+rich(v))).join('')+'<hr><b>你的答案 '+E(JSON.parse(r.chosen).join('、')||'—')+'　标准答案 '+E(q.a.join('、'))+'</b>'+rich(q.why)+'<small>'+E(q.tags.join(' · '))+'</small>')}
async function result(){let {a,doc,rows,changes}=await api('result?id='+currentId),n=t=>rows.filter(x=>answerStatus(x)===t).length,next=selected(H.papers).find(p=>!count(p)&&p.p!==a.p)
return card(split('<h2>'+E(a.title)+' · v'+a.v+'</h2>'+tag('已交卷'))+'<h1>'+a.score+' / '+a.total+'　'+pct(a.score,a.total)+'</h1><p>正常正确率 '+pct(n('正常答对'),n('正常答错')+n('正常答对'))+'　耗时 '+time(a.seconds)+'</p>'+row(['正常答对','正常答错','猜对','猜错','主动不会','漏答'].map(t=>tag(t+' '+n(t))).join(''))+'<div class=numbers>'+rows.map((r,i)=>btn((i+1)+' '+(r.c==='unknown'?'×':r.c==='guessed'?(r.earned?'?✓':'?×'):r.chosen==='[]'?'–':r.earned?'✓':'✕'),'locate:'+i,r.c==='guessed'?'guess':r.earned?'good':r.chosen==='[]'&&r.c!=='unknown'?'miss':'bad','title="'+answerStatus(r)+'"')).join('')+'</div><small>点题号查看解析　·　? 猜测　× 不会　– 漏答</small>'+changes.map(x=>'<p>重判 v'+x.revision+' · '+E(x.reason)+' · 原分 '+sum(rows,'original')+'</p>').join(''),'receipt')+row(btn('试卷中心','nav:1')+btn('历史记录','nav:2')+(next?btn('下一套','start:'+next.p,'primary'):''))+chunks(rows.length,i=>'<div class=resultitem id="r'+i+'">'+detail(doc.q[i],rows[i],i,doc.groups)+'</div>','r')}
function task(t){return '<div class=line>'+split(E(t.k)+'<small>'+E(t.due)+' · '+E(t.p)+'</small>')+rich(t.advice)+'</div>'}

async function teaching(){return selected(H.subjects).map(s=>card('<h3>'+E(s.name)+'</h3><b>教学规范</b>'+ (rich(s.rules)||' · 暂无')+'<br><b>学习进度</b>'+(rich(s.progress)||' · 暂无')+H.tasks.filter(t=>t.s===s.s).map(task).join(''))).join('')||card(empty('暂无教学档案'))}
async function errors(){await Promise.all([list('errors'),list('mastery',100)]);return row(search('筛选知识点')+choose('filter',[['','全部待巩固'],...['正常答错','猜错','猜对','主动不会','漏答'].map(t=>[t,t])],filter))+'<div id=items class=stack>'+errorItems()+'</div>'}
function errorItems(){let all=selected(cache.errors);return all.filter(r=>(!filter||answerStatus(r)===filter)&&JSON.parse(r.question).tags.some(k=>k.includes(query))).map(r=>{let q=JSON.parse(r.question),times=all.filter(x=>x.p===r.p&&x.q===r.q&&!x.earned).length;return card(split(tag(answerStatus(r))+'<small>'+E(r.p)+' · 同题失分 '+times+' 次</small>')+rich(q.stem)+row(q.tags.map(k=>{let a=cache.mastery.find(y=>y.k===k&&y.s===r.s);return tag(k+(a&&a.streak>=a.goal?' · 阶段通过':' · 待强化'))}).join(''))+'<details><summary>查看答案与解析</summary><p>作答 '+E(JSON.parse(r.chosen).join()||'—')+'　答案 '+E(q.a.join())+'</p>'+rich(q.why)+'</details>'+row(btn('原卷详情','result:'+r.id,'link')+btn('同卷记录','past:'+r.p,'link')))}).join('')||card(empty('暂无匹配记录',3))}
async function mastery(){let a=selected(await list('mastery',100));return '<div class=grid>'+(a.map(x=>card(split('<h3>'+E(x.k)+'</h3>'+tag(x.streak>=x.goal?'阶段通过':x.learned?'已学':x.rounds?'已考查':'未学'))+'<small>'+E(subject(x.s))+' · '+E(x.category)+' · '+x.rounds+' 轮</small><p>正确 '+x.good+'　失分 '+(x.n-x.good)+'　猜测 '+x.guesses+'　不会 '+x.unknowns+'</p>连续有效通过 '+x.streak+' / '+x.goal+bar(Math.min(100,x.streak/x.goal*100))+'<small>最近考查 '+(x.last?date(x.last):'—')+'</small><br>'+btn('关联作答','point:'+cache.mastery.indexOf(x),'link'))).join('')||card(empty('发布试卷后可查看知识点',4)))+'</div>'}
async function stats(){let a=selected(await list('history')),m=selected(await list('mastery',100)),n=sum(a,'n')
return '<div class=metrics>'+metric('交卷次数',a.length,1,'blue')+metric('总题次',n,6,'gold')+metric('总正确率',pct(sum(a,'good'),n),5,'tint')+metric('学习分钟',Math.round(sum(a,'seconds')/60),2,'purple')+'</div>'+card('<h3>最近 12 次交卷 · 得分率</h3>'+(a.slice(0,12).reverse().map(x=>'<div class=line>'+split(E(x.p)+'<b>'+pct(x.score,x.total)+'</b>')+bar(100*x.score/x.total)+'<small>正确 '+pct(x.good,x.n)+'　猜测 '+pct(x.guesses,x.n)+'　不会 '+pct(x.unknowns,x.n)+'</small></div>').join('')||empty()))+'<div class=cols>'+card('<h3>学科表现</h3>'+selected(H.subjects).map(s=>{let b=a.filter(x=>x.s===s.s),c=m.filter(x=>x.s===s.s);return '<div class=line>'+E(s.name)+' · 正确率 '+pct(sum(b,'good'),sum(b,'n'))+' · 覆盖 '+c.filter(x=>x.rounds).length+'/'+c.length+'</div>'}).join(''))+card('<h3>薄弱知识点</h3>'+ (m.filter(x=>x.good<x.n||x.guesses).sort((x,y)=>y.n-y.good-x.n+x.good).map(x=>split(E(x.k)+'<small>失分 '+(x.n-x.good)+' / '+x.n+'</small>')).join('')||empty()))+'</div><small>仅统计正式提交，重做单计。正确率包含猜对，分母含漏答。时间取自浏览器答题计时。</small>'}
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
return '<div class=prefs><section class="p-panel p-preferences"><div class=p-title><h2>学习偏好</h2><small>'+icon(11)+' 自动保存到本机</small></div><h3>界面主题</h3><div class=p-swatches>'+swatch('light','浅色')+swatch('dark','深色')+swatch('auto','跟随系统')+'</div><h3>默认答题方式</h3><div class=p-layouts>'+layoutOption('one','逐题模式','每次专注一道题')+layoutOption('all','整卷模式','上下滚动浏览全卷')+'</div><small>新试卷使用此设置，已有草稿保留上次的答题方式。</small></section>'+source()+'<section class="p-panel p-storage"><div class=p-title><h2>本机与备份</h2>'+btn(prefIcon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',16)+'导出学习记录','backup','p-export')+'</div><div id=vault>'+vaultRows(cached)+'</div><small>清除试卷缓存会保留草稿。请勿在交卷前清除浏览器站点数据。</small></section><section class="p-panel p-links"><h2>使用手册</h2>'+btn(icon(6)+'如何让 ChatGPT 出卷 <span>→</span>','guide')+'<a target="_blank" rel=noopener href="/ai/">'+icon(4)+'AI 使用目录 <span>↗</span></a><a target="_blank" rel=noopener href="/README.md">'+icon(1)+'操作与部署文档 <span>↗</span></a></section></div>'
}

function download(obj){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.download='study-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function backup(){let out={schema:'1.0',at:new Date()};for(let t of ['subjects','points','attempts','responses','tasks','audit','system_meta']){let a=out[t]=[];while(true){let r=await api('export?table='+t+'&offset='+a.length);a.push(...r);if(r.length<100)break}}download(out)}
function guide(){modal('<h2>让 ChatGPT 发卷</h2><p>在聊天中选择 Cloudflare，发送下面这段话，并补充学科和要求。</p><blockquote>连接 D1 study-atlas，先执行 SELECT * FROM system_meta，再按需读取 ai_help。根据已确认的学习进度命题，写入后读回验证，只回复卷号、标题、题量和发布状态。</blockquote><p>发布后点右上角刷新。</p>'+btn('知道了','close','primary'))}
function reset(){filter=kind=query=day=''}
document.oninput=e=>{if(e.target.id==='scope')noteText=e.target.value;if(e.target.id==='query'){query=e.target.value;items()}}
function items(){$('#items').innerHTML=({1:paperItems,2:historyItems,3:errorItems})[page]();renderRich()}
document.onchange=e=>run(async()=>{let el=e.target,v=el.value,id=el.id
if(el.dataset.i!=null){let i=+el.dataset.i,r=D.answers[i];if(D.pending)return;r.x=el.type==='radio'?[v]:el.checked?[...r.x,v]:r.x.filter(x=>x!==v);if(r.c==='unknown')r.c='unmarked';D.index=i;repaint(i)}
if(id==='reqKind')reqKind=v;if(id==='reqCount')reqCount=v;if(id==='reqNum')reqNum=v;if(id==='reqSub')reqSub=v;if(id==='sub'){sub=v;reset();await go(page===9?2:page)}
if(id==='filter'){filter=v;items()}if(id==='kind'){kind=v;items()}if(id==='day'){day=v;items()}
if(id==='theme'){ls.theme=v;theme()}if(id==='mode')ls.mode=v})
document.onclick=e=>{let b=e.target.closest('[data-a]');if(!b||busy)return;if(b.dataset.a==='copy')e.preventDefault()
run(async()=>{let [a,v]=b.dataset.a.split(':'),i=+v
if(a==='subject'){noteText='';reset();sub=i<0||sub===H.subjects[i].s?'':H.subjects[i].s;return go(0)}
if(a==='locate')return seek('r',i)
if(a==='draftlist'){if(selected(drafts).some(d=>!H.papers.some(p=>p.p===d.p&&p.v===d.v)))return go(7);reset();filter='draft';return go(1)}

if(a==='request'){
let s=$('#reqSub').value,k=$('#reqKind').value,c=$('#reqCount').value,n=$('#reqNum').value,t=$('#scope').value.trim()
let message='请按需读取 https://study.tianjiaji.top/ai/study-atlas/SKILL.md ，使用 Cloudflare 插件连接正式 D1 study-atlas，先查 SELECT * FROM system_meta，再按需读取 ai_help 的 context 和 publish。读取学科 '+subject(s)+'（'+s+'）的真实进度、教学规则及必要的待复习记录。请出 '+n+' 套'+k+'卷，每套 '+c+' 道客观题。'+(t?'范围要求为「'+t+'」。':'')+'若缺少必要范围，请先问我。按协议批量发布并读回核验，仅回复卷号、标题、题量和发布状态，不在聊天里展示试题或答案。'
try{await navigator.clipboard.writeText(message);toast('已复制，粘贴给 ChatGPT 即可')}catch{modal('<textarea readonly rows=10 style="width:100%">'+E(message)+'</textarea>'+btn('关闭','close'))}return}
if(a==='skin'||a==='layout'){if(a==='skin'){ls.theme=v;theme()}else ls.mode=v;reflectPrefs();return}
if(a==='copyURL'){await navigator.clipboard.writeText(base);return toast('已复制 API 地址')}
if(a==='manage')return modal(split('<h2>管理连接</h2>'+btn('关闭','close','link'))+'<div class=p-manage>'+btn('重新生成 Token<small>所有使用旧 Token 的设备都需要重新绑定。</small>','rotate')+btn('清除本机连接<small>只移除此浏览器保存的 URL 和 Token，保留草稿。</small>','logout')+'</div>')
if(a==='theme'){ls.theme=document.documentElement.classList.contains('dark')?'light':'dark';theme();reflectPrefs();return}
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
if(a==='refresh'){await home();return toast('已更新')}
if(a==='nav'){if(page===8&&!D.pending)await save();reset();return go(i)}
if(a==='past'){reset();query=v;return go(2)}
if(a==='start'){busy=true;try{await start(v)}finally{busy=false}return}
if(a==='result'){currentId=v;return go(9)}
if(a==='point'){let x=cache.mastery[i],data=await api('point?s='+encodeURIComponent(x.s)+'&k='+encodeURIComponent(x.k));modal('<h2>'+E(x.k)+'</h2>'+data.map(y=>'<div class=line>'+E(y.p)+' · '+date(y.created)+' · '+y.good+'/'+y.n+btn('查看关联试卷','result:'+y.id,'link')+'</div>').join('')+btn('关闭','close'));renderRich()}
if(a==='backup'){let old=b.innerHTML;b.disabled=true;b.textContent='正在导出…';try{await backup();toast('学习记录已生成')}finally{b.innerHTML=old;b.disabled=false}return}
if(a==='draft')return download(drafts.find(x=>x.id===v))
if(a==='clean')return modal('<h2>清除试卷缓存？</h2><p>下次打开试卷时需要重新下载。草稿、待提交记录和 Token 会保留。</p>'+split(btn('取消','close')+btn('清除缓存','purge','primary')))
if(a==='purge'){b.disabled=true;for(let p of await local('getAll','p:'))await local('delete','p:'+p.p+':'+p.v);$('dialog').close();if($('#vault'))$('#vault').innerHTML=vaultRows(0);toast('已清除公开卷缓存，保留草稿')}
if(a==='send')return send()
if(a==='submit')return confirmSubmit()
if(page!==8)return
if(a==='jump'&&D.mode==='all'){D.index=i;refreshNumber(i);seek('q',i);return save()}
if(a==='jump'||a==='mode'){if(a==='jump')D.index=i;else D.mode=D.mode==='one'?'all':'one';$('#view').innerHTML=exam();renderRich();seek('q',D.index);return save()}
if(D.pending)return
let r=D.answers[i];if(a==='flag')r.flag=!r.flag
if(a==='unknown'||a==='guessed'){r.c=r.c===a?'unmarked':a;if(r.c==='unknown'&&r.x.length){r.x=[];toast('已清空所选答案')}}
if(a==='clear'){r.c='unmarked';r.x=[]}
repaint(i)})}
addEventListener('click',e=>{if(e.target.closest('[data-a^="result:"]'))$('dialog').close()},true)
ononline=onoffline=()=>{if($('#net'))$('#net').textContent=navigator.onLine?'网络可用':'离线'}
let openDB=indexedDB.open('study-atlas',1);openDB.onupgradeneeded=()=>openDB.result.createObjectStore('data');openDB.onsuccess=()=>{db=openDB.result;remember().then(async cfg=>{if(!cfg)return connect();activate(cfg);await home(null,true)}).catch(e=>connect(e.message)).then(()=>window.atlasStart.ready())};openDB.onerror=()=>window.atlasStart.fail('无法打开本机草稿，请启用浏览器存储后重试。');openDB.onblocked=()=>window.atlasStart.fail('请关闭其他拾页标签页后重试。')


// Render nearby groups only. Each frame mounts at most four questions.
let lazyObserver, groups=new Map()
function chunks(n,draw,key){
 groups=new Map()
 let html=''
 for(let i=0;i<n;i+=4){
  const end=Math.min(n,i+4)
  groups.set(i,()=>Array.from({length:end-i},(_,j)=>draw(i+j)).join(''))
  html+='<div class="paperChunk" data-start="'+i+'" data-key="'+key+'" style="min-height:'+((end-i)*385)+'px"></div>'
 }
 return '<div class="paperStream">'+html+'</div>'
}
function mountGroup(el){
 if(!el||el.dataset.ready||!el.isConnected)return
 el.dataset.ready='1'
 lazyObserver?.unobserve(el)
 el.innerHTML=groups.get(+el.dataset.start)()
 el.style.minHeight=''
 renderRich(el)
}
function watchGroups(){
 lazyObserver?.disconnect()
 const pending=new Set()
 function frame(){
  const el=pending.values().next().value
  if(!el)return
  pending.delete(el)
  mountGroup(el)
  if(pending.size)requestAnimationFrame(frame)
 }
 lazyObserver=new IntersectionObserver(entries=>{
  const idle=!pending.size
  for(const e of entries)e.isIntersecting?pending.add(e.target):pending.delete(e.target)
  if(idle&&pending.size)requestAnimationFrame(frame)
 },{rootMargin:'900px 0px'})
 document.querySelectorAll('.paperChunk').forEach(el=>lazyObserver.observe(el))
}
function seek(key,i){
 const el=document.querySelector('.paperChunk[data-key="'+key+'"][data-start="'+(i-i%4)+'"]')
 mountGroup(el)
 const target=document.getElementById(key+i)
 target?.scrollIntoView({block:'start',behavior:'instant'})
 if(el&&loading)loading.then(()=>{if(target?.isConnected&&Math.abs(target.getBoundingClientRect().top)<900)target.scrollIntoView({block:'start',behavior:'instant'})}).catch(()=>{})
}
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
   document.addEventListener('pointerdown',ev=>{if(!menu.contains(ev.target)&&!rail.contains(ev.target))close(false)},opts)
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
  const state={base,page,sub,query,filter,kind,day,y:scrollY,nav:$('.mast nav')?.scrollLeft||0,
   numbers:$('#view .numbers')?.scrollTop||0}
  if(page===8&&D)Object.assign(state,{p:D.p,v:D.v,id:D.id,index:D.index,mode:D.mode})
  if(page===9)state.result=currentId
  if(page===0)Object.assign(state,{reqKind,reqCount,reqSub,reqNum,noteText})
  if(page===8||page===9){
   const nodes=document.querySelectorAll('#view .question[id],#view .resultitem[id]')
   for(const node of nodes){
    const r=node.getBoundingClientRect()
    if(r.bottom>Math.min(110,innerHeight/4)&&r.top<innerHeight){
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
 if(match&&((page===8&&D.mode==='all')||page===9)){
  const i=Number(match[2])
  mountGroup(document.querySelector('.paperChunk[data-start="'+(i-i%4)+'"]'))
 }
 const node=match&&document.getElementById(s.anchor)
 const box=$('#view .numbers'),nav=$('.mast nav')
 if(box)box.scrollTop=s.numbers||0
 if(nav)nav.scrollLeft=s.nav||0
 const ctrl=new AbortController()
 const stop=()=>ctrl.abort()
 const opts={signal:ctrl.signal,capture:true,passive:true}
 for(const ev of ['pointerdown','touchstart','keydown','wheel'])addEventListener(ev,stop,opts)
 function align(){
  if(seq!==epoch||ctrl.signal.aborted)return
  const y=node?.isConnected?scrollY+node.getBoundingClientRect().top-s.offset:s.y
  if(Number.isFinite(y))scrollTo({top:Math.max(0,y),behavior:'instant'})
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
 if(!s||s.base!==base||!Number.isInteger(s.page)||s.page<0||s.page>9)return false
 if(performance.getEntriesByType('navigation')[0]?.type==='navigate')return false
 restoring=true
 try{
  sub=H.subjects.some(a=>a.s===s.sub)?s.sub:''
  query=s.query||'';filter=s.filter||'';kind=s.kind||'';day=s.day||''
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
