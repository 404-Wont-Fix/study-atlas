'use strict'
const SCRATCH_KEY='atlas.scratch.v1'
const SCRATCH_SKINS=['clear','glass','paper']
const SCRATCH_PAPERS=['rule','grid','plain']
const SCRATCH_PAPER_LABEL={rule:'横线',grid:'方格',plain:'空白'}
const SCRATCH_WIDTHS=[2,3.5,6]
const SCRATCH_WIDTH_LABEL=['细','中','粗']
const SCRATCH_MAX_ACTIONS=1200
const SCRATCH_MAX_POINTS=40000
const SCRATCH_EXPORT_INK={ink:'#26292b',red:'#c0392b',blue:'#1f5f9e'}
const SCRATCH_EXPORT_PAPER='#fbf7e9'
const SCRATCH_EXPORT_RULE='#c9d0c4'
const SCRATCH_EXPORT_MARGIN='#d98d7c'

let scratchPadEl=null,scratchSheet=null,scratchCanvas=null,scratchCtx=null,scratchBar=null,scratchCue=null,scratchTopEl=null
let scratchOn=false,scratchSkin='clear',scratchPaper='rule',scratchTool='pen',scratchColor='ink',scratchWidth=1,scratchHand=false
let scratchBase={w:0,h:0},scratchView={s:1,ox:0,oy:0,dpr:1},scratchPos=null
let scratchActions=[],scratchPoints=0,scratchLive=null,scratchSaveTimer=0,scratchDraftId=''
let scratchKeys=null,scratchWarnAt=0,scratchQuota=false

function scratchRemoveRecord(){
 try{sessionStorage.removeItem(SCRATCH_KEY)}catch{}
}

function scratchReadRecord(){
 try{
  const raw=sessionStorage.getItem(SCRATCH_KEY)
  if(!raw)return null
  const r=JSON.parse(raw)
  if(!r||r.v!==1||!r.base)return null
  if(!(+r.base.w>0)||!(+r.base.h>0))return null
  if(!Array.isArray(r.actions))return null
  return r
 }catch{return null}
}

function scratchWarn(msg){
 const now=Date.now()
 if(now-scratchWarnAt<1400)return
 scratchWarnAt=now
 if(typeof toast==='function')toast(msg)
}

function scratchRecount(){
 scratchPoints=scratchActions.reduce((n,a)=>n+(a&&a.k==='s'&&Array.isArray(a.p)?Math.floor(a.p.length/2):0),0)
}

function scratchStorageOk(){
 return typeof sessionStorage!=='undefined'
}

function scratchPersistNow(){
 if(!scratchOn||!scratchDraftId||scratchQuota||!scratchStorageOk())return
 const data={
  v:1,id:scratchDraftId,base:{w:scratchBase.w,h:scratchBase.h},
  pos:scratchPos?{x:Math.round(scratchPos.x),y:Math.round(scratchPos.y)}:null,
  skin:scratchSkin,paper:scratchPaper,actions:scratchActions
 }
 try{sessionStorage.setItem(SCRATCH_KEY,JSON.stringify(data))}
 catch{
  scratchQuota=true
  scratchWarn('本机缓存空间不足，草稿只在当前页面保留')
 }
}

function scratchScheduleSave(){
 clearTimeout(scratchSaveTimer)
 scratchSaveTimer=setTimeout(scratchPersistNow,300)
}

function scratchSaveNow(){
 clearTimeout(scratchSaveTimer)
 scratchPersistNow()
}

function scratchSetTransform(){
 if(!scratchCtx)return
 const v=scratchView
 scratchCtx.setTransform(v.dpr*v.s,0,0,v.dpr*v.s,v.dpr*v.ox,v.dpr*v.oy)
}

function scratchClearBacking(){
 if(!scratchCtx||!scratchCanvas)return
 scratchCtx.setTransform(1,0,0,1,0,0)
 scratchCtx.clearRect(0,0,scratchCanvas.width,scratchCanvas.height)
 scratchSetTransform()
}

function scratchResolveColors(){
 const cs=scratchPadEl?getComputedStyle(scratchPadEl):null
 const read=(name,fallback)=>cs?((cs.getPropertyValue(name)||'').trim()||fallback):fallback
 return {ink:read('--scratch-ink','#26292b'),red:read('--scratch-red','#c0392b'),blue:read('--scratch-blue','#1f5f9e')}
}

function scratchStrokeStyle(g,a,colors){
 g.globalCompositeOperation=a&&a.e?'destination-out':'source-over'
 g.lineWidth=a&&a.w?a.w:3.5
 g.lineCap='round'
 g.lineJoin='round'
 g.strokeStyle=a&&a.e?'rgba(0,0,0,1)':(colors[a&&a.c?a.c:'ink']||colors.ink)
}

function scratchDrawPath(g,p){
 if(!Array.isArray(p)||p.length<2)return
 g.beginPath()
 g.moveTo(p[0],p[1])
 if(p.length===2)g.lineTo(p[0]+.01,p[1])
 else for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
 g.stroke()
}

function scratchReplay(a,colors){
 if(!scratchCtx)return
 if(a.k==='c'){scratchClearBacking();return}
 if(a.k!=='s')return
 scratchStrokeStyle(scratchCtx,a,colors)
 scratchDrawPath(scratchCtx,a.p)
}

function scratchPaint(){
 if(!scratchCtx||!scratchCanvas)return
 scratchCtx.setTransform(1,0,0,1,0,0)
 scratchCtx.clearRect(0,0,scratchCanvas.width,scratchCanvas.height)
 scratchSetTransform()
 const colors=scratchResolveColors()
 for(const a of scratchActions)scratchReplay(a,colors)
}

function scratchResize(){
 if(!scratchPadEl||!scratchCanvas||!scratchCtx)return
 const vw=Math.max(1,innerWidth),vh=Math.max(1,innerHeight)
 if(!scratchBase.w||!scratchBase.h)scratchBase={w:vw,h:vh}
 const s=Math.min(1,vw/scratchBase.w,vh/scratchBase.h)
 const ox=(vw-scratchBase.w*s)/2,oy=(vh-scratchBase.h*s)/2
 const dpr=Math.min(window.devicePixelRatio||1,2)
 scratchView={s,ox,oy,dpr}
 scratchCanvas.width=Math.round(vw*dpr)
 scratchCanvas.height=Math.round(vh*dpr)
 scratchCanvas.style.width=vw+'px'
 scratchCanvas.style.height=vh+'px'
 if(scratchSheet){
  scratchSheet.style.left=ox+'px'
  scratchSheet.style.top=oy+'px'
  scratchSheet.style.width=(scratchBase.w*s)+'px'
  scratchSheet.style.height=(scratchBase.h*s)+'px'
 }
 if(scratchLive){scratchLive=null;scratchScheduleSave()}
 scratchPaint()
 scratchApplyPosition()
}

function scratchPoint(e){
 const v=scratchView
 let x=(e.clientX-v.ox)/v.s,y=(e.clientY-v.oy)/v.s
 x=Math.max(0,Math.min(scratchBase.w,x))
 y=Math.max(0,Math.min(scratchBase.h,y))
 return {x,y}
}

function scratchFinishStroke(){
 if(!scratchLive)return
 scratchLive=null
 scratchApplyUI()
 scratchScheduleSave()
}

function scratchDown(e){
 if(!scratchOn||scratchHand||!e.isPrimary||(e.button!==undefined&&e.button!==0))return
 if(!scratchCtx||scratchLive)return
 if(scratchActions.length>=SCRATCH_MAX_ACTIONS||scratchPoints>=SCRATCH_MAX_POINTS){
  scratchWarn('草稿纸内容较多，请先清空后再继续')
  return
 }
 e.preventDefault()
 const p=scratchPoint(e)
 const eraser=scratchTool==='eraser'
 const a={k:'s',c:eraser?'':scratchColor,w:eraser?SCRATCH_WIDTHS[scratchWidth]*5:SCRATCH_WIDTHS[scratchWidth],p:[Math.round(p.x),Math.round(p.y)]}
 if(eraser)a.e=1
 scratchActions.push(a)
 scratchPoints+=1
 scratchLive={id:e.pointerId,a}
 try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
 scratchSetTransform()
 scratchStrokeStyle(scratchCtx,a,scratchResolveColors())
 scratchDrawPath(scratchCtx,a.p)
 scratchApplyUI()
}

function scratchMove(e){
 if(!scratchLive||scratchLive.id!==e.pointerId)return
 const a=scratchLive.a,p=a.p
 const lastX=p[p.length-2],lastY=p[p.length-1]
 const pt=scratchPoint(e)
 if(Math.hypot(pt.x-lastX,pt.y-lastY)<1.2)return
 p.push(Math.round(pt.x),Math.round(pt.y))
 scratchPoints+=1
 scratchCtx.beginPath()
 scratchCtx.moveTo(lastX,lastY)
 scratchCtx.lineTo(p[p.length-2],p[p.length-1])
 scratchCtx.stroke()
 if(scratchPoints>=SCRATCH_MAX_POINTS){
  scratchFinishStroke()
  scratchWarn('草稿纸内容较多，请先清空后再继续')
 }
}

function scratchUp(e){
 if(!scratchLive||scratchLive.id!==e.pointerId)return
 try{scratchCanvas.releasePointerCapture(e.pointerId)}catch{}
 scratchFinishStroke()
}

function scratchMeasure(){
 const last=scratchActions.length?scratchActions[scratchActions.length-1]:null
 return {ok:!!last&&last.k!=='c',canUndo:scratchActions.length>0}
}

function scratchApplyUI(){
 if(!scratchBar||!scratchPadEl)return
 scratchPadEl.dataset.skin=scratchSkin
 scratchPadEl.dataset.paper=scratchPaper
 scratchPadEl.dataset.tool=scratchTool
 scratchPadEl.dataset.hand=String(scratchHand)
 scratchBar.querySelectorAll('[data-s="skin"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===scratchSkin)))
 scratchBar.querySelectorAll('[data-s="tool"]').forEach(b=>b.setAttribute('aria-pressed',String(!scratchHand&&b.dataset.v===scratchTool)))
 scratchBar.querySelectorAll('[data-s="color"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===scratchColor)))
 const paper=scratchBar.querySelector('[data-s="paper"]')
 if(paper){
  paper.textContent=SCRATCH_PAPER_LABEL[scratchPaper]||'横线'
  paper.dataset.v=scratchPaper
  paper.disabled=scratchSkin!=='paper'
  paper.title=scratchSkin==='paper'?'切换纸张样式':'切换到纸张后可用'
 }
 const width=scratchBar.querySelector('[data-s="width"]')
 if(width){
  width.textContent=SCRATCH_WIDTH_LABEL[scratchWidth]||'中'
  width.dataset.v=String(scratchWidth)
  width.setAttribute('aria-label','笔触粗细 '+SCRATCH_WIDTH_LABEL[scratchWidth])
 }
 const hand=scratchBar.querySelector('[data-s="hand"]')
 if(hand){
  hand.setAttribute('aria-pressed',String(scratchHand))
  hand.disabled=scratchSkin==='paper'
  hand.title=scratchSkin==='paper'?'纸张模式不可操作原页面':scratchHand?'回到书写':'暂时操作原页面'
 }
 const {ok,canUndo}=scratchMeasure()
 const undo=scratchBar.querySelector('[data-s="undo"]')
 if(undo)undo.disabled=!canUndo
 const clear=scratchBar.querySelector('[data-s="clear"]')
 if(clear)clear.disabled=!ok
 const exp=scratchBar.querySelector('[data-s="export"]')
 if(exp)exp.disabled=!ok
 if(scratchCanvas)scratchCanvas.style.cursor=scratchHand?'default':scratchTool==='eraser'?'cell':'crosshair'
 if(scratchCue)scratchCue.textContent=scratchSkin==='paper'?'拖动书写 · 纸张样式可切换':'拖动书写 · 点「手」可操作原页面'
 const triggers=document.querySelectorAll('[data-a="scratch"]')
 triggers.forEach(trigger=>{
  trigger.classList.toggle('active',scratchOn)
  trigger.setAttribute('aria-pressed',String(scratchOn))
 })
}

function scratchSetSkin(skin){
 if(!SCRATCH_SKINS.includes(skin))return
 if(skin==='paper')scratchHand=false
 scratchSkin=skin
 scratchApplyUI()
 scratchSaveNow()
}

function scratchCyclePaper(){
 const i=SCRATCH_PAPERS.indexOf(scratchPaper)
 scratchPaper=SCRATCH_PAPERS[(i+1)%SCRATCH_PAPERS.length]
 scratchApplyUI()
 scratchSaveNow()
}

function scratchSetTool(tool){
 if(tool!=='pen'&&tool!=='eraser')return
 scratchTool=tool
 scratchHand=false
 scratchApplyUI()
}

function scratchToggleHand(){
 if(scratchSkin==='paper')return
 scratchHand=!scratchHand
 scratchApplyUI()
}

function scratchUndo(){
 if(scratchLive||!scratchActions.length)return
 scratchActions.pop()
 scratchRecount()
 scratchQuota=false
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchClear(){
 if(scratchLive)return
 if(!scratchActions.length||scratchActions[scratchActions.length-1].k==='c')return
 scratchActions.push({k:'c'})
 scratchPoints=0
 scratchQuota=false
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchExport(){
 if(!scratchActions.some(a=>a.k==='s'))return scratchWarn('草稿纸还是空的')
 const w=Math.max(1,Math.round(scratchBase.w)),h=Math.max(1,Math.round(scratchBase.h))
 const scale=Math.min(2,4096/Math.max(w,h))
 const c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(w*scale))
 c.height=Math.max(1,Math.round(h*scale))
 const g=c.getContext('2d')
 if(!g)return scratchWarn('当前浏览器无法导出图片')
 g.setTransform(scale,0,0,scale,0,0)
 g.globalCompositeOperation='source-over'
 const paper=scratchSkin==='paper'
 g.fillStyle=paper?SCRATCH_EXPORT_PAPER:'#ffffff'
 g.fillRect(0,0,w,h)
 if(paper&&scratchPaper!=='plain'){
  g.strokeStyle=SCRATCH_EXPORT_RULE
  g.lineWidth=1
  if(scratchPaper==='rule'||scratchPaper==='grid'){
   for(let y=32;y<h;y+=32){
    g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()
   }
  }
  if(scratchPaper==='grid'){
   for(let x=32;x<w;x+=32){
    g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()
   }
  }
  g.strokeStyle=SCRATCH_EXPORT_MARGIN
  g.beginPath();g.moveTo(48,0);g.lineTo(48,h);g.stroke()
 }
 const ink=document.createElement('canvas')
 ink.width=c.width
 ink.height=c.height
 const ig=ink.getContext('2d')
 if(!ig)return scratchWarn('当前浏览器无法导出图片')
 ig.setTransform(scale,0,0,scale,0,0)
 let start=0
 for(let i=0;i<scratchActions.length;i++)if(scratchActions[i].k==='c')start=i+1
 for(let i=start;i<scratchActions.length;i++){
  const a=scratchActions[i]
  if(a.k!=='s')continue
  ig.globalCompositeOperation=a.e?'destination-out':'source-over'
  ig.lineWidth=a.w
  ig.lineCap='round'
  ig.lineJoin='round'
  ig.strokeStyle=a.e?'rgba(0,0,0,1)':(SCRATCH_EXPORT_INK[a.c]||SCRATCH_EXPORT_INK.ink)
  scratchDrawPath(ig,a.p)
 }
 g.setTransform(1,0,0,1,0,0)
 g.globalCompositeOperation='source-over'
 g.drawImage(ink,0,0)
 const pid=(typeof D!=='undefined'&&D&&D.p?String(D.p):'paper').replace(/[^\w-]+/g,'_')
 const name='草稿-'+(pid||'paper')+'-'+Date.now()+'.png'
 const done=blob=>{
  if(!blob)return scratchWarn('导出失败，请稍后再试')
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=name
  a.rel='noopener'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
  if(typeof toast==='function')toast('草稿图片已导出')
 }
 try{c.toBlob(done,'image/png')}catch{scratchWarn('导出失败，请稍后再试')}
}

function scratchBuild(){
 if(scratchPadEl)return
 const el=document.createElement('div')
 el.className='scratchPad'
 el.hidden=true
 el.setAttribute('role','group')
 el.setAttribute('aria-label','草稿纸')
 el.innerHTML='<div class="scratchSheet" aria-hidden="true"></div>'+
  '<canvas class="scratchInk" aria-label="草稿纸画布，使用鼠标或触控笔书写">草稿纸画布</canvas>'+
  '<div class="scratchTop"><div class="scratchCue" aria-hidden="true">拖动书写 · 点「手」可操作原页面</div>'+
  '<div class="scratchBar" role="toolbar" aria-label="草稿纸工具"></div></div>'
 document.body.append(el)
 scratchPadEl=el
 scratchSheet=el.querySelector('.scratchSheet')
 scratchCanvas=el.querySelector('.scratchInk')
 scratchCtx=scratchCanvas.getContext('2d')
 scratchBar=el.querySelector('.scratchBar')
 scratchCue=el.querySelector('.scratchCue')
 scratchTopEl=el.querySelector('.scratchTop')
 scratchBar.innerHTML='<span class="scratchGrip" data-s="drag" role="button" tabindex="0" title="拖动工具条" aria-label="拖动草稿纸工具条">'+
   '<svg viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><circle cx="4" cy="4" r="1.5"/><circle cx="10" cy="4" r="1.5"/><circle cx="4" cy="9" r="1.5"/><circle cx="10" cy="9" r="1.5"/><circle cx="4" cy="14" r="1.5"/><circle cx="10" cy="14" r="1.5"/></svg></span>'+
  '<div class="scratchScroll">'+
   '<span class="scratchStamp">DRAFT / 草稿</span>'+
   '<span class="scratchGroup scratchSkins" role="group" aria-label="背景">'+
    '<button type="button" data-s="skin" data-v="clear">透明</button>'+
    '<button type="button" data-s="skin" data-v="glass">毛玻璃</button>'+
    '<button type="button" data-s="skin" data-v="paper">纸张</button>'+
   '</span>'+
   '<button type="button" class="scratchPaper" data-s="paper" data-v="rule">横线</button>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<span class="scratchGroup scratchTools" role="group" aria-label="工具">'+
    '<button type="button" data-s="tool" data-v="pen">笔</button>'+
    '<button type="button" data-s="tool" data-v="eraser">橡皮</button>'+
   '</span>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<span class="scratchDots" role="group" aria-label="墨色">'+
    '<button type="button" data-s="color" data-v="ink" aria-label="墨黑"></button>'+
    '<button type="button" data-s="color" data-v="red" aria-label="朱红"></button>'+
    '<button type="button" data-s="color" data-v="blue" aria-label="靛蓝"></button>'+
   '</span>'+
   '<button type="button" data-s="width" data-v="1">中</button>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<button type="button" data-s="undo">撤销</button>'+
   '<button type="button" data-s="clear">清空</button>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<button type="button" data-s="hand" aria-pressed="false">手</button>'+
   '<button type="button" data-s="export">存图</button>'+
  '</div>'+
  '<button type="button" class="scratchClose" data-s="close" aria-label="收起草稿纸">×</button>'
 const grip=scratchBar.querySelector('.scratchGrip')
 if(grip){grip.addEventListener('pointerdown',scratchGripDown);grip.addEventListener('keydown',scratchGripKey)}
 scratchBar.addEventListener('click',e=>{
  const b=e.target.closest('[data-s]')
  if(!b||b.disabled)return
  e.preventDefault()
  const s=b.dataset.s
  if(s==='skin')scratchSetSkin(b.dataset.v)
  else if(s==='paper')scratchCyclePaper()
  else if(s==='tool')scratchSetTool(b.dataset.v)
  else if(s==='color'){scratchColor=b.dataset.v;scratchApplyUI();scratchSaveNow()}
  else if(s==='width'){scratchWidth=(scratchWidth+1)%SCRATCH_WIDTHS.length;scratchApplyUI();scratchSaveNow()}
  else if(s==='undo')scratchUndo()
  else if(s==='clear')scratchClear()
  else if(s==='hand')scratchToggleHand()
  else if(s==='export')scratchExport()
  else if(s==='close')scratchClose()
 })
 scratchCanvas.addEventListener('pointerdown',scratchDown)
 scratchCanvas.addEventListener('pointermove',scratchMove)
 scratchCanvas.addEventListener('pointerup',scratchUp)
 scratchCanvas.addEventListener('pointercancel',scratchUp)
 scratchCanvas.addEventListener('contextmenu',e=>e.preventDefault())
 scratchCanvas.addEventListener('wheel',e=>e.preventDefault(),{passive:false})
 addEventListener('resize',()=>{if(scratchOn)scratchResize()})
 addEventListener('orientationchange',()=>{if(scratchOn)scratchResize()})
 addEventListener('pagehide',()=>{if(scratchOn)scratchPersistNow()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&scratchOn)scratchPersistNow()})
}

function scratchBindKeys(){
 scratchUnbindKeys()
 if(!window.AbortController)return
 scratchKeys=new AbortController()
 addEventListener('keydown',e=>{
  if(!scratchOn)return
  if(document.querySelector('dialog[open]'))return
  const t=e.target
  if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"]'))return
  if(e.key==='Escape'){e.preventDefault();scratchClose()}
  else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();scratchUndo()}
 },{signal:scratchKeys.signal})
}

function scratchUnbindKeys(){
 if(scratchKeys){scratchKeys.abort();scratchKeys=null}
}

function scratchShowCue(){
 if(scratchCue){
  scratchCue.classList.remove('show')
  void scratchCue.offsetWidth
  scratchCue.classList.add('show')
 }
 if(scratchPadEl){
  scratchPadEl.classList.remove('cue')
  void scratchPadEl.offsetWidth
  scratchPadEl.classList.add('cue')
 }
}

function scratchApplyPosition(){
 if(!scratchTopEl)return
 if(!scratchPos){
  scratchTopEl.style.left=''
  scratchTopEl.style.top=''
  scratchTopEl.style.bottom=''
  scratchTopEl.style.transform=''
  return
 }
 const r=scratchTopEl.getBoundingClientRect()
 const w=r.width||1,h=r.height||1
 const x=Math.max(4,Math.min(Math.max(4,innerWidth-w-4),scratchPos.x))
 const y=Math.max(4,Math.min(Math.max(4,innerHeight-h-4),scratchPos.y))
 scratchPos={x,y}
 scratchTopEl.style.left=x+'px'
 scratchTopEl.style.top=y+'px'
 scratchTopEl.style.bottom='auto'
 scratchTopEl.style.transform='none'
}

function scratchGripDown(e){
 if(!scratchOn||!scratchTopEl||!e.isPrimary||(e.button!==undefined&&e.button!==0))return
 e.preventDefault()
 const grip=e.currentTarget
 const r=scratchTopEl.getBoundingClientRect()
 scratchPos={x:r.left,y:r.top}
 scratchApplyPosition()
 const startX=e.clientX,startY=e.clientY,left=r.left,top=r.top
 grip.classList.add('dragging')
 try{grip.setPointerCapture(e.pointerId)}catch{}
 const move=ev=>{
  scratchPos={x:left+ev.clientX-startX,y:top+ev.clientY-startY}
  scratchApplyPosition()
 }
 const end=()=>{
  grip.classList.remove('dragging')
  grip.removeEventListener('pointermove',move)
  grip.removeEventListener('pointerup',end)
  grip.removeEventListener('pointercancel',end)
  scratchSaveNow()
 }
 grip.addEventListener('pointermove',move)
 grip.addEventListener('pointerup',end)
 grip.addEventListener('pointercancel',end)
}

function scratchGripKey(e){
 if(!scratchOn||!scratchTopEl)return
 const step=e.shiftKey?40:12
 let dx=0,dy=0
 if(e.key==='ArrowLeft')dx=-step
 else if(e.key==='ArrowRight')dx=step
 else if(e.key==='ArrowUp')dy=-step
 else if(e.key==='ArrowDown')dy=step
 else return
 e.preventDefault()
 const r=scratchTopEl.getBoundingClientRect()
 scratchPos={x:r.left+dx,y:r.top+dy}
 scratchApplyPosition()
 scratchSaveNow()
}

function scratchClose(){
 if(!scratchOn)return
 scratchPersistNow()
 clearTimeout(scratchSaveTimer)
 scratchOn=false
 scratchLive=null
 if(scratchPadEl){
  scratchPadEl.hidden=true
  scratchPadEl.classList.remove('cue')
 }
 if(scratchCue)scratchCue.classList.remove('show')
 scratchUnbindKeys()
 scratchApplyUI()
}

function scratchDiscard(){
 clearTimeout(scratchSaveTimer)
 scratchOn=false
 scratchLive=null
 scratchDraftId=''
 scratchActions=[]
 scratchPoints=0
 scratchBase={w:0,h:0}
 scratchPos=null
 scratchRemoveRecord()
 scratchApplyPosition()
 if(scratchPadEl){
  scratchPadEl.hidden=true
  scratchPadEl.classList.remove('cue')
 }
 if(scratchCue)scratchCue.classList.remove('show')
 scratchClearBacking()
 scratchUnbindKeys()
 scratchApplyUI()
}

function scratchPrepare(id){
 if(!id)return
 const rec=scratchReadRecord()
 if(rec&&rec.id!==id)scratchRemoveRecord()
 if(scratchOn&&scratchDraftId&&scratchDraftId!==id)scratchDiscard()
 else if(scratchDraftId&&scratchDraftId!==id){
  scratchActions=[]
  scratchPoints=0
  scratchBase={w:0,h:0}
  scratchPos=null
  scratchDraftId=''
 }
}

function scratchOpen(){
 if(page!==8)return
 if(typeof D==='undefined'||!D||D.pending)return
 scratchBuild()
 scratchTool='pen'
 scratchColor='ink'
 scratchWidth=1
 scratchHand=false
 if(!(scratchDraftId===D.id&&scratchBase.w>0&&scratchBase.h>0)){
  const rec=scratchReadRecord()
  if(rec&&rec.id===D.id){
   scratchDraftId=D.id
   scratchBase={w:+rec.base.w,h:+rec.base.h}
   scratchSkin=SCRATCH_SKINS.includes(rec.skin)?rec.skin:'clear'
   scratchPaper=SCRATCH_PAPERS.includes(rec.paper)?rec.paper:'rule'
   scratchActions=rec.actions.filter(a=>a&&(a.k==='c'||(a.k==='s'&&Array.isArray(a.p)&&a.p.length>=2)))
   scratchRecount()
   scratchPos=rec.pos&&Number.isFinite(+rec.pos.x)&&Number.isFinite(+rec.pos.y)?{x:+rec.pos.x,y:+rec.pos.y}:null
  }else{
   scratchRemoveRecord()
   scratchDraftId=D.id
   scratchBase={w:Math.max(1,innerWidth),h:Math.max(1,innerHeight)}
   scratchSkin='clear'
   scratchPaper='rule'
   scratchActions=[]
   scratchPoints=0
   scratchPos=null
  }
 }
 scratchOn=true
 scratchPadEl.hidden=false
 scratchApplyUI()
 scratchResize()
 scratchApplyPosition()
 scratchBindKeys()
 scratchShowCue()
 scratchPersistNow()
}

function scratchToggle(){
 if(scratchOn)scratchClose()
 else scratchOpen()
}
