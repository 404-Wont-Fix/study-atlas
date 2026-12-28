// 富文本与图表：Markdown、KaTeX 公式、代码高亮、Mermaid。
// 独立于页面逻辑，React 通过 window.atlasRich 复用同一条渲染管线。
let md,loading,katexLoading
const rich=s=>s?'<div class=rich data-md="'+E(s)+'">'+E(s)+'</div>':''
function script(path){return new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/'+path;s.onload=ok;s.onerror=no;document.head.append(s)})}
function localScript(src){return new Promise((ok,no)=>{let s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function libs(){
let css=document.createElement('link');css.rel='stylesheet';css.href='/vendor/katex/katex.min.css?v=__VERSION__';document.head.append(css)
await Promise.allSettled([localScript('/vendor/katex/katex.min.js?v=__VERSION__'),localScript('/vendor/markdown-it.min.js?v=__VERSION__'),localScript('/vendor/highlight.min.js?v=__VERSION__')])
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
// React owns the container; this only fills its content so React never fights the DOM.
async function renderRichElement(el,src){
 if(!el)return
 el.textContent=src
 el.dataset.md=src
 try{
  await(loading??=libs())
  el.innerHTML=md.render(src)
  el.removeAttribute('data-md')
  const graphs=el.querySelectorAll('.mermaidBlock:not([data-done])')
  if(graphs.length)await renderMermaid(graphs)
 }catch(e){
  el.textContent=src
  el.removeAttribute('data-md')
  toast(e.message)
 }
}
window.atlasRich=(el,src)=>renderRichElement(el,src)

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
