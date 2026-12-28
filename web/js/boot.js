(()=>{
const el=id=>document.getElementById(id)
try{let t=localStorage.theme;document.documentElement.classList.toggle('dark',t==='dark'||(!t||t==='auto')&&matchMedia('(prefers-color-scheme: dark)').matches)}catch{}
let rendered=false,styled=false,done=false,failMessage=''
const setNote=msg=>{if(el('opening-note'))el('opening-note').textContent=msg}
const finish=()=>{if(!rendered||!styled||done)return;done=true;clearTimeout(slow);clearTimeout(timeout);const s=el('splash');el('root').removeAttribute('inert');el('root').removeAttribute('aria-busy');s.setAttribute('aria-hidden','true');s.classList.add('leave');setTimeout(()=>s.remove(),280)}
const slow=setTimeout(()=>setNote('连接稍慢，正在等待学习桌…'),4800)
const timeout=setTimeout(()=>fail('加载时间过长，请检查网络后重试。'),24000)
function fail(msg){if(done)return;clearTimeout(slow);clearTimeout(timeout);failMessage=msg;if(el('splash')){el('splash').classList.add('failed');setNote(msg)}}
window.atlasStart={ready(){rendered=true;finish()},fail}
addEventListener('error',e=>{if(!done&&(e.target?.id==='atlas-app'||e.target?.id==='atlas-style'||e.filename?.includes('/app.js')))fail('学习桌没有加载成功，请刷新重试。')},true)
addEventListener('unhandledrejection',()=>{if(!done)fail('学习桌暂时无法打开，请重试。')})
document.addEventListener('DOMContentLoaded',()=>{if(failMessage)fail(failMessage)})
let style=document.createElement('link');style.id='atlas-style';style.rel='stylesheet';style.media='print';style.href='/css/style.css?v=9000';style.onload=()=>{style.media='all';styled=true;finish()};document.head.insertBefore(style,el('matsu'))
// 注册离线缓存（静态资源壳），失败不影响正常使用
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))
})()
