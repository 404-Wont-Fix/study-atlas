// 设置页与 AI 接入面板：连接信息、密钥、备份入口。
// 仅产出视图数据/HTML，所有写操作仍由 app.js 的分发器调用。
async function settings(){
 const total=(await local('getAll','p:')).length,open=drafts.filter(d=>!d.pending).length
 const loadCatalog=async()=>((await api('lesson/catalog')).rows||[])
 const catalog=await loadCatalog().catch(()=>[])
 const catalogToggle=async row=>{await api('lesson/catalog',{...row,enabled:!row.enabled});return loadCatalog()}
 return {kind:'preferences',theme:ls.theme||'auto',layout:ls.mode||'one',catalog,catalogRefresh:loadCatalog,catalogToggle,connection:{online:navigator.onLine,version:H.meta[0].version,url:base},audio:{...voice6,warning:warning6(),choices:voices().map(v=>[v.voiceURI,v.name+' · '+v.lang]),fx:ls.chime5==='yes',cards:ls.sayNew!=='no'},ai:{http:usesHTTP(),url:base},vault:{total,open,pending:drafts.length-open,rows:drafts.map(d=>{
 const p=H.papers.find(x=>x.p===d.p&&x.v===d.v)
 return {title:p?.title||d.p,note:'v'+d.v+(d.pending?' · 待提交':' · '+progress(d)+' / '+d.answers.length+' 题'),action:p?'start:'+d.p:'draft:'+d.id,canResume:!!p}
 })}}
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
