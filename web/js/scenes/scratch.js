'use strict'
const SCRATCH_KEY='atlas.scratch.v2'
const SCRATCH_KEY_V1='atlas.scratch.v1'
const SCRATCH_SKINS=['clear','glass','paper']
const SCRATCH_PAPERS=['rule','grid','plain']
const SCRATCH_PAPER_LABEL={rule:'横线',grid:'方格',plain:'空白'}
const SCRATCH_WIDTHS=[2,3.5,6]
const SCRATCH_WIDTH_LABEL=['细','中','粗']
const SCRATCH_MAX_ACTIONS=1200
const SCRATCH_MAX_POINTS=40000
const SCRATCH_MAX_HISTORY=60
const SCRATCH_MIN_ZOOM=0.4
const SCRATCH_MAX_ZOOM=4
const SCRATCH_EXPORT_INK={ink:'#26292b',red:'#c0392b',blue:'#1f5f9e'}
const SCRATCH_EXPORT_PAPER='#fbf7e9'
const SCRATCH_EXPORT_RULE='#c9d0c4'
const SCRATCH_EXPORT_MARGIN='#d98d7c'

let scratchPadEl=null,scratchSheet=null,scratchCanvas=null,scratchCtx=null,scratchBar=null,scratchCue=null,scratchTopEl=null
let scratchOverlay=null,scratchOverlayCtx=null,scratchFormulaLayer=null,scratchSelBar=null
let scratchOn=false,scratchSkin='clear',scratchPaper='rule',scratchTool='pen',scratchColor='ink',scratchWidth=1,scratchHand=false
let scratchBase={w:0,h:0},scratchView={s:1,ox:0,oy:0,dpr:1,z:1,px:0,py:0},scratchPos=null
let scratchObjects=[],scratchPoints=0,scratchLive=null,scratchSaveTimer=0,scratchDraftId=''
let scratchKeys=null,scratchWarnAt=0,scratchQuota=false,scratchOpenedAt=0,scratchOpenedIdx=0
let scratchSel=[],scratchDrag=null,scratchMarquee=null,scratchAutoPan=null,scratchDragCache=null
let scratchUndoStack=[],scratchRedoStack=[],scratchClipboard=[]
let scratchInserting=false,scratchInsertPoint=null,scratchKatexPending=false,scratchKatexCssCache=null

function scratchUid(){return 'o'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function scratchWarn(msg){
 const now=Date.now()
 if(now-scratchWarnAt<1400)return
 scratchWarnAt=now
 if(typeof toast==='function')toast(msg)
}
function scratchStorageOk(){return typeof sessionStorage!=='undefined'}
function scratchObjById(id){return scratchObjects.find(o=>o.id===id)||null}
function scratchClone(obj){return JSON.parse(JSON.stringify(obj))}
function scratchRecount(){
 scratchPoints=scratchObjects.reduce((n,o)=>n+(o.k==='s'&&Array.isArray(o.p)?Math.floor(o.p.length/2):0),0)
}
function scratchViewK(){return Math.max(.05,scratchView.s*scratchView.z)}
function scratchViewX(){return scratchView.ox+scratchView.px}
function scratchViewY(){return scratchView.oy+scratchView.py}

/* ---------- 记录读写与迁移 ---------- */

function scratchLoadRecord(){
 try{
  const raw=sessionStorage.getItem(SCRATCH_KEY)
  if(raw){
   const r=JSON.parse(raw)
   if(!r||r.v!==2||!r.base||!(+r.base.w>0)||!(+r.base.h>0)||!Array.isArray(r.objects))return null
   return r
  }
  const old=sessionStorage.getItem(SCRATCH_KEY_V1)
  if(!old)return null
  return scratchMigrate(JSON.parse(old))
 }catch{return null}
}

function scratchMigrate(raw){
 if(!raw||raw.v!==1||!raw.base||!Array.isArray(raw.actions))return null
 if(!(+raw.base.w>0)||!(+raw.base.h>0))return null
 let start=0
 for(let i=0;i<raw.actions.length;i++)if(raw.actions[i]&&raw.actions[i].k==='c')start=i+1
 const objects=[]
 for(let i=start;i<raw.actions.length;i++){
  const a=raw.actions[i]
  if(!a||a.k!=='s'||!Array.isArray(a.p)||a.p.length<2)continue
  objects.push(scratchNormalizeObject({
   k:'s',id:scratchUid(),c:a.c||'ink',w:+a.w||3.5,e:a.e?1:0,
   p:a.p.map(n=>Math.round(+n||0)),tx:0,ty:0,ts:1,gid:'',lock:0
  }))
 }
 return {v:2,id:raw.id,base:{w:+raw.base.w,h:+raw.base.h},pos:raw.pos||null,
  skin:raw.skin,paper:raw.paper,view:{z:1,px:0,py:0},objects}
}

function scratchNormalizeObject(o){
 if(!o||!o.id)return null
 if(o.k==='s'){
  if(!Array.isArray(o.p)||o.p.length<2)return null
  o.ts=Number.isFinite(+o.ts)&&+o.ts>0?+o.ts:1
  o.tx=Number.isFinite(+o.tx)?+o.tx:0
  o.ty=Number.isFinite(+o.ty)?+o.ty:0
  o.w=Number.isFinite(+o.w)&&+o.w>0?+o.w:3.5
  o.e=o.e?1:0
  if(!['ink','red','blue'].includes(o.c))o.c='ink'
  o.gid=typeof o.gid==='string'?o.gid:''
  o.lock=o.lock?1:0
  return o
 }
 if(o.k==='f'){
  if(typeof o.latex!=='string')return null
  o.x=Number.isFinite(+o.x)?+o.x:0
  o.y=Number.isFinite(+o.y)?+o.y:0
  o.tx=Number.isFinite(+o.tx)?+o.tx:0
  o.ty=Number.isFinite(+o.ty)?+o.ty:0
  o.ts=Number.isFinite(+o.ts)&&+o.ts>0?+o.ts:1
  o.size=Number.isFinite(+o.size)&&+o.size>8?+o.size:28
  o.bw=Number.isFinite(+o.bw)&&+o.bw>0?+o.bw:0
  o.bh=Number.isFinite(+o.bh)&&+o.bh>0?+o.bh:0
  o.gid=typeof o.gid==='string'?o.gid:''
  o.lock=o.lock?1:0
  return o
 }
 return null
}

function scratchPersistNow(){
 if(!scratchOn||!scratchDraftId||scratchQuota||!scratchStorageOk())return
 const data={
  v:2,id:scratchDraftId,base:{w:scratchBase.w,h:scratchBase.h},
  pos:scratchPos?{x:Math.round(scratchPos.x),y:Math.round(scratchPos.y)}:null,
  skin:scratchSkin,paper:scratchPaper,view:{z:+scratchView.z||1,px:Math.round(scratchView.px),py:Math.round(scratchView.py)},
  objects:scratchObjects
 }
 try{
  sessionStorage.setItem(SCRATCH_KEY,JSON.stringify(data))
  try{sessionStorage.removeItem(SCRATCH_KEY_V1)}catch{}
 }catch{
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

function scratchRemoveRecord(){
 try{sessionStorage.removeItem(SCRATCH_KEY)}catch{}
 try{sessionStorage.removeItem(SCRATCH_KEY_V1)}catch{}
}

/* ---------- 视图 ---------- */

function scratchSetTransform(){
 if(!scratchCtx)return
 const v=scratchView,k=scratchViewK()
 scratchCtx.setTransform(v.dpr*k,0,0,v.dpr*k,v.dpr*scratchViewX(),v.dpr*scratchViewY())
}

function scratchClearBacking(){
 if(!scratchCtx||!scratchCanvas)return
 scratchCtx.setTransform(1,0,0,1,0,0)
 scratchCtx.clearRect(0,0,scratchCanvas.width,scratchCanvas.height)
 scratchSetTransform()
}

function scratchLayoutSheet(){
 if(!scratchSheet)return
 const k=scratchViewK()
 scratchSheet.style.left=scratchViewX()+'px'
 scratchSheet.style.top=scratchViewY()+'px'
 scratchSheet.style.width=(scratchBase.w*k)+'px'
 scratchSheet.style.height=(scratchBase.h*k)+'px'
 if(scratchFormulaLayer)scratchFormulaLayer.style.transform='translate('+scratchViewX()+'px,'+scratchViewY()+'px) scale('+k+')'
}

function scratchClampView(){
 if(!scratchBase.w||!scratchBase.h)return
 const k=scratchViewK(),vw=Math.max(1,innerWidth),vh=Math.max(1,innerHeight)
 const w=scratchBase.w*k,h=scratchBase.h*k
 const loX=Math.min(80,vw-80)-w,hiX=vw-80
 const loY=Math.min(80,vh-80)-h,hiY=vh-80
 const ex=Math.max(loX,Math.min(hiX,scratchViewX()))
 const ey=Math.max(loY,Math.min(hiY,scratchViewY()))
 scratchView.px=ex-scratchView.ox
 scratchView.py=ey-scratchView.oy
}

function scratchResize(){
 if(!scratchPadEl||!scratchCanvas||!scratchCtx)return
 const vw=Math.max(1,innerWidth),vh=Math.max(1,innerHeight)
 if(!scratchBase.w||!scratchBase.h)scratchBase={w:vw,h:vh}
 const s=Math.min(1,vw/scratchBase.w,vh/scratchBase.h)
 const ox=(vw-scratchBase.w*s)/2,oy=(vh-scratchBase.h*s)/2
 const dpr=Math.min(window.devicePixelRatio||1,2)
 const z=Math.max(SCRATCH_MIN_ZOOM,Math.min(SCRATCH_MAX_ZOOM,+scratchView.z||1))
 const px=Number.isFinite(+scratchView.px)?+scratchView.px:0
 const py=Number.isFinite(+scratchView.py)?+scratchView.py:0
 scratchView={s,ox,oy,dpr,z,px,py}
 scratchClampView()
 scratchCanvas.width=Math.round(vw*dpr)
 scratchCanvas.height=Math.round(vh*dpr)
 scratchCanvas.style.width=vw+'px'
 scratchCanvas.style.height=vh+'px'
 if(scratchOverlay){
  scratchOverlay.width=Math.round(vw*dpr)
  scratchOverlay.height=Math.round(vh*dpr)
  scratchOverlay.style.width=vw+'px'
  scratchOverlay.style.height=vh+'px'
 }
 if(scratchLive){scratchLive=null;scratchScheduleSave()}
 scratchLayoutSheet()
 scratchPaint()
 scratchApplyPosition()
}

function scratchPoint(e){
 const k=scratchViewK()
 return {
  x:(e.clientX-scratchViewX())/k,
  y:(e.clientY-scratchViewY())/k
 }
}

function scratchZoomAt(clientX,clientY,factor){
 const k=scratchViewK()
 const z=Math.max(SCRATCH_MIN_ZOOM,Math.min(SCRATCH_MAX_ZOOM,(k*factor)/scratchView.s))
 const k2=scratchView.s*z
 if(Math.abs(k2-k)<.0001)return
 const ex=scratchViewX(),ey=scratchViewY()
 const bx=(clientX-ex)/k,by=(clientY-ey)/k
 scratchView.z=z
 scratchView.px=clientX-bx*k2-scratchView.ox
 scratchView.py=clientY-by*k2-scratchView.oy
 scratchClampView()
 scratchLayoutSheet()
 scratchPaint()
 scratchScheduleSave()
}

/* ---------- 几何 ---------- */

function scratchStrokeBox0(o){
 const p=o.p
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
 for(let i=0;i<p.length;i+=2){
  const x=p[i],y=p[i+1]
  if(x<x0)x0=x;if(x>x1)x1=x
  if(y<y0)y0=y;if(y>y1)y1=y
 }
 if(!Number.isFinite(x0))x0=y0=x1=y1=0
 const pad=(+o.w||3.5)/2
 return [x0-pad,y0-pad,x1+pad,y1+pad]
}

function scratchObjBox(o){
 if(o.k==='f'){
  const bw=o.bw||Math.max(24,(o.latex||'').length*o.size*.52),bh=o.bh||o.size*1.45
  return [o.x+o.tx,o.y+o.ty,bw*o.ts,bh*o.ts]
 }
 const b=scratchStrokeBox0(o)
 const k=o.ts||1
 return [b[0]*k+o.tx,b[1]*k+o.ty,(b[2]-b[0])*k,(b[3]-b[1])*k]
}

function scratchUnionBox(list){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
 for(const o of list){
  const b=scratchObjBox(o)
  x0=Math.min(x0,b[0]);y0=Math.min(y0,b[1])
  x1=Math.max(x1,b[0]+b[2]);y1=Math.max(y1,b[1]+b[3])
 }
 if(!Number.isFinite(x0))return null
 return [x0,y0,x1-x0,y1-y0]
}

function scratchBoxScreen(b){
 const k=scratchViewK()
 return [b[0]*k+scratchViewX(),b[1]*k+scratchViewY(),b[2]*k,b[3]*k]
}

function scratchSegDist(px,py,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy
 let t=len?((px-ax)*dx+(py-ay)*dy)/len:0
 t=Math.max(0,Math.min(1,t))
 return Math.hypot(px-(ax+t*dx),py-(ay+t*dy))
}

function scratchHitObject(o,x,y,slop){
 if(o.k==='f'){
  const b=scratchObjBox(o)
  return x>=b[0]-slop&&x<=b[0]+b[2]+slop&&y>=b[1]-slop&&y<=b[1]+b[3]+slop
 }
 const p=o.p,k=o.ts||1,tx=o.tx||0,ty=o.ty||0
 const limit=(+o.w||3.5)*k/2+slop
 if(p.length===2)return scratchSegDist(x,y,p[0]*k+tx,p[1]*k+ty,p[0]*k+tx+.01,p[1]*k+ty)<=limit
 for(let i=2;i<p.length;i+=2){
  if(scratchSegDist(x,y,p[i-2]*k+tx,p[i-1]*k+ty,p[i]*k+tx,p[i+1]*k+ty)<=limit)return true
 }
 return false
}

function scratchHitTest(pt){
 const slop=8/scratchViewK()
 for(let i=scratchObjects.length-1;i>=0;i--){
  const o=scratchObjects[i]
  if(o.hidden||o.e)continue
  if(scratchHitObject(o,pt.x,pt.y,slop))return o
 }
 return null
}

function scratchSelectGroupOf(o){
 if(!o||!o.gid)return o?[o]:[]
 return scratchObjects.filter(x=>x.gid===o.gid)
}

/* ---------- 历史 ---------- */

function scratchCapture(ids){
 const out=[]
 for(const id of ids){
  const index=scratchObjects.findIndex(o=>o.id===id)
  out.push({id,index,obj:index>=0?scratchClone(scratchObjects[index]):null})
 }
 return out
}

function scratchRestore(list){
 const kill=new Set()
 for(const x of list)if(x.obj)kill.add(x.obj.id)
 for(const x of list)if(!x.obj)kill.add(x.id)
 const keep=[]
 for(const o of scratchObjects)if(!kill.has(o.id))keep.push(o)
 const inserts=list.filter(x=>x.obj).slice().sort((a,b)=>a.index-b.index)
 for(const x of inserts){
  const copy=scratchClone(x.obj)
  const at=Math.max(0,Math.min(keep.length,x.index))
  keep.splice(at,0,copy)
 }
 scratchObjects=keep
}

function scratchCommit(before){
 const ids=before.map(x=>x.obj?x.obj.id:x.id).filter(Boolean)
 const after=scratchCapture(ids)
 let changed=false
 for(let i=0;i<before.length;i++){
  const a=before[i].obj,b=after[i].obj
  if(!a||!b||JSON.stringify(a)!==JSON.stringify(b)||before[i].index!==after[i].index){changed=true;break}
 }
 if(!changed)return
 scratchUndoStack.push({before,after})
 if(scratchUndoStack.length>SCRATCH_MAX_HISTORY)scratchUndoStack.shift()
 scratchRedoStack.length=0
 scratchRecount()
 scratchApplyUI()
}

function scratchApplyEntry(list){
 scratchRestore(list)
 scratchSel=scratchSel.filter(id=>scratchObjById(id))
 scratchRecount()
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchUndo(){
 if(scratchLive||scratchDrag)return
 const entry=scratchUndoStack.pop()
 if(!entry)return
 scratchApplyEntry(entry.before)
 scratchRedoStack.push(entry)
 scratchApplyUI()
}

function scratchRedo(){
 if(scratchLive||scratchDrag)return
 const entry=scratchRedoStack.pop()
 if(!entry)return
 scratchApplyEntry(entry.after)
 scratchUndoStack.push(entry)
 scratchApplyUI()
}

function scratchClear(){
 if(scratchLive||scratchDrag)return
 if(!scratchObjects.length)return
 const before=scratchCapture(scratchObjects.map(o=>o.id))
 scratchObjects=[]
 scratchSel=[]
 scratchPoints=0
 scratchQuota=false
 scratchCommit(before)
 scratchPaint()
 scratchSaveNow()
}

/* ---------- 绘制 ---------- */

function scratchResolveColors(){
 const cs=scratchPadEl?getComputedStyle(scratchPadEl):null
 const read=(name,fallback)=>cs?((cs.getPropertyValue(name)||'').trim()||fallback):fallback
 return {ink:read('--scratch-ink','#26292b'),red:read('--scratch-red','#c0392b'),blue:read('--scratch-blue','#1f5f9e')}
}

function scratchStrokeStyle(g,o,colors){
 g.globalCompositeOperation=o&&o.e?'destination-out':'source-over'
 g.lineWidth=o&&o.w?o.w:3.5
 g.lineCap='round'
 g.lineJoin='round'
 g.strokeStyle=o&&o.e?'rgba(0,0,0,1)':(colors[o&&o.c?o.c:'ink']||colors.ink)
}

function scratchDrawPath(g,p){
 if(!Array.isArray(p)||p.length<2)return
 g.beginPath()
 g.moveTo(p[0],p[1])
 if(p.length===2)g.lineTo(p[0]+.01,p[1])
 else for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
 g.stroke()
}

function scratchPaintObject(g,o,colors){
 if(o.k!=='s')return
 g.save()
 g.translate(o.tx||0,o.ty||0)
 g.scale(o.ts||1,o.ts||1)
 scratchStrokeStyle(g,o,colors)
 scratchDrawPath(g,o.p)
 g.restore()
}

function scratchPaint(){
 if(!scratchCtx||!scratchCanvas)return
 scratchCtx.setTransform(1,0,0,1,0,0)
 scratchCtx.clearRect(0,0,scratchCanvas.width,scratchCanvas.height)
 scratchSetTransform()
 const colors=scratchResolveColors()
 for(const o of scratchObjects)scratchPaintObject(scratchCtx,o,colors)
 scratchSyncFormulaLayer()
 scratchDrawOverlay()
 scratchLayoutSelectionBar()
}

function scratchSyncFormulaLayer(){
 if(!scratchFormulaLayer)return
 const alive=new Set()
 for(const o of scratchObjects){
  if(o.k!=='f')continue
  alive.add(o.id)
  let el=scratchFormulaLayer.querySelector('[data-fid="'+o.id+'"]')
  if(!el){
   el=document.createElement('div')
   el.className='scratchFormula'
   el.dataset.fid=o.id
   el.setAttribute('role','img')
   el.addEventListener('dblclick',ev=>{
    ev.preventDefault();ev.stopPropagation()
    scratchEditFormula(o.id)
   })
   scratchFormulaLayer.append(el)
  }
  el.style.left=o.x+'px'
  el.style.top=o.y+'px'
  el.style.fontSize=o.size+'px'
  el.style.transform='translate('+(o.tx||0)+'px,'+(o.ty||0)+'px) scale('+(o.ts||1)+')'
  el.dataset.latex=o.latex
  if(el.dataset.rendered!==o.latex){
   el.dataset.rendered=o.latex
   scratchRenderFormula(el,o)
  }
 }
 scratchFormulaLayer.querySelectorAll('[data-fid]').forEach(el=>{
  if(!alive.has(el.dataset.fid))el.remove()
 })
 scratchFormulaLayer.classList.toggle('picking',scratchTool==='select')
 scratchFormulaLayer.classList.toggle('inserting',scratchInserting)
}

function scratchRenderFormula(el,o){
 if(window.katex){
  try{el.innerHTML=window.katex.renderToString(o.latex||'',{throwOnError:false,displayMode:false})}
  catch{el.textContent=o.latex||''}
 }else{
  el.textContent=o.latex||''
  if(!scratchKatexPending&&typeof libs==='function'){
   scratchKatexPending=true
   libs().then(()=>{scratchKatexPending=false;scratchSyncFormulaLayer();scratchMeasureFormulas()}).catch(()=>{scratchKatexPending=false})
  }
 }
}

function scratchMeasureFormulas(){
 let touched=false
 for(const o of scratchObjects){
  if(o.k!=='f')continue
  const el=scratchFormulaLayer&&scratchFormulaLayer.querySelector('[data-fid="'+o.id+'"]')
  if(!el)continue
  const w=el.offsetWidth,h=el.offsetHeight
  if(w>0&&h>0&&(Math.abs(w-(o.bw||0))>1||Math.abs(h-(o.bh||0))>1)){
   o.bw=w;o.bh=h;touched=true
  }
 }
 if(touched){scratchDrawOverlay();scratchLayoutSelectionBar();scratchScheduleSave()}
}

function scratchAccent(){
 if(!scratchPadEl)return '#fc5a30'
 return (getComputedStyle(scratchPadEl).getPropertyValue('--accent')||'').trim()||'#fc5a30'
}

function scratchDrawOverlay(){
 if(!scratchOverlayCtx||!scratchOverlay)return
 const g=scratchOverlayCtx,dpr=scratchView.dpr
 g.setTransform(dpr,0,0,dpr,0,0)
 g.clearRect(0,0,scratchOverlay.width/dpr,scratchOverlay.height/dpr)
 const accent=scratchAccent()
 if(scratchMarquee){
  const r=scratchMarquee
  const x=Math.min(r.x0,r.x1),y=Math.min(r.y0,r.y1),w=Math.abs(r.x1-r.x0),h=Math.abs(r.y1-r.y0)
  g.fillStyle=accent
  g.globalAlpha=.10
  g.fillRect(x,y,w,h)
  g.globalAlpha=1
  g.strokeStyle=accent
  g.lineWidth=1.2
  g.setLineDash([5,4])
  g.strokeRect(x+.5,y+.5,Math.max(0,w-1),Math.max(0,h-1))
  g.setLineDash([])
 }
 if(scratchInsertPoint){
  const p=scratchBoxScreen([scratchInsertPoint.x,scratchInsertPoint.y,0,0])
  g.strokeStyle=accent
  g.lineWidth=1.4
  g.beginPath()
  g.moveTo(p[0]-8,p[1]);g.lineTo(p[0]+8,p[1])
  g.moveTo(p[0],p[1]-8);g.lineTo(p[0],p[1]+8)
  g.stroke()
 }
 const selected=scratchObjects.filter(o=>scratchSel.includes(o.id))
 if(!selected.length)return
 for(const o of selected){
  const b=scratchBoxScreen(scratchObjBox(o))
  g.strokeStyle=accent
  g.globalAlpha=.55
  g.lineWidth=1
  g.strokeRect(b[0]+.5,b[1]+.5,Math.max(0,b[2]-1),Math.max(0,b[3]-1))
  g.globalAlpha=1
 }
 const ub=scratchBoxScreen(scratchUnionBox(selected))
 if(!ub)return
 g.strokeStyle=accent
 g.lineWidth=1.4
 g.setLineDash([6,4])
 g.strokeRect(ub[0]+.5,ub[1]+.5,Math.max(0,ub[2]-1),Math.max(0,ub[3]-1))
 g.setLineDash([])
 if(scratchSel.length){
  g.fillStyle=accent
  g.fillRect(ub[0]+ub[2]-4,ub[1]+ub[3]-4,8,8)
  g.strokeStyle='#fff'
  g.lineWidth=1
  g.strokeRect(ub[0]+ub[2]-4.5,ub[1]+ub[3]-4.5,9,9)
 }
}

function scratchLayoutSelectionBar(){
 if(!scratchSelBar)return
 const selected=scratchObjects.filter(o=>scratchSel.includes(o.id))
 if(!selected.length||!scratchOn){
  scratchSelBar.hidden=true
  return
 }
 const ub=scratchBoxScreen(scratchUnionBox(selected))
 if(!ub){scratchSelBar.hidden=true;return}
 scratchSelBar.hidden=false
 const r=scratchSelBar.getBoundingClientRect()
 const w=r.width||240,h=r.height||40
 const vw=innerWidth
 let x=ub[0]+ub[2]/2-w/2
 x=Math.max(8,Math.min(vw-w-8,x))
 let y=ub[1]-h-10
 if(y<8)y=ub[1]+ub[3]+10
 if(y+h>innerHeight-8)y=Math.max(8,innerHeight-h-8)
 scratchSelBar.style.left=x+'px'
 scratchSelBar.style.top=y+'px'
 const oneFormula=selected.length===1&&selected[0].k==='f'
 const locked=selected.every(o=>o.lock)
 scratchSelBar.querySelectorAll('[data-x]').forEach(b=>{
  const a=b.dataset.x
  if(a==='edit'||a==='fill')b.hidden=!oneFormula
  if(a==='ungroup')b.hidden=!selected.some(o=>o.gid)
  if(a==='group')b.hidden=selected.some(o=>o.gid)
  b.disabled=!!locked&&a!=='lock'
  if(a==='lock')b.setAttribute('aria-pressed',String(locked)),b.textContent=locked?'解锁':'锁定'
 })
}

/* ---------- 指针交互 ---------- */

function scratchFinishStroke(){
 if(!scratchLive)return
 const o=scratchLive.obj
 scratchLive=null
 if(!o||!Array.isArray(o.p)||o.p.length<4){
  if(o)scratchObjects=scratchObjects.filter(x=>x!==o)
  scratchRecount()
 }else{
  scratchCommit([{index:scratchObjects.length-1,obj:null,id:o.id}])
 }
 scratchApplyUI()
 scratchPaint()
 scratchScheduleSave()
}

function scratchDown(e){
 if(!scratchOn||scratchHand||!e.isPrimary||(e.button!==undefined&&e.button!==0))return
 if(document.querySelector('dialog[open]'))return
 if(!scratchCtx||scratchLive||scratchDrag)return
 if(scratchInserting){
  e.preventDefault()
  const p=scratchPoint(e)
  scratchInsertPoint={x:p.x,y:p.y}
  scratchDrawOverlay()
  if(window.MathPad&&typeof MathPad.setInsertPoint==='function')MathPad.setInsertPoint({x:p.x,y:p.y})
  else scratchWarn('数学键盘未就绪')
  return
 }
 if(scratchTool==='select'){scratchSelectDown(e);return}
 if(scratchTool==='pan'){scratchPanDown(e);return}
 if(scratchActionsLimit())return
 e.preventDefault()
 const p=scratchPoint(e)
 const eraser=scratchTool==='eraser'
 const o={k:'s',id:scratchUid(),c:eraser?'':scratchColor,w:eraser?SCRATCH_WIDTHS[scratchWidth]*5:SCRATCH_WIDTHS[scratchWidth],
  p:[Math.round(p.x),Math.round(p.y)],tx:0,ty:0,ts:1,gid:'',lock:0}
 if(eraser)o.e=1
 scratchObjects.push(o)
 scratchPoints+=1
 scratchLive={id:e.pointerId,obj:o}
 try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
 scratchSetTransform()
 scratchPaintObject(scratchCtx,o,scratchResolveColors())
 scratchApplyUI()
}

function scratchActionsLimit(){
 if(scratchObjects.length>=SCRATCH_MAX_ACTIONS||scratchPoints>=SCRATCH_MAX_POINTS){
  scratchWarn('草稿纸内容较多，请先清空后再继续')
  return true
 }
 return false
}

function scratchMove(e){
 if(scratchDrag){
  if(scratchDrag.pointerId!==e.pointerId)return
  if(scratchDrag.mode==='marquee')scratchMarqueeMove(e)
  else if(scratchDrag.mode==='pan')scratchPanMove(e)
  else if(scratchDrag.mode==='objects')scratchDragMove(e)
  else if(scratchDrag.mode==='scale')scratchScaleMove(e)
  return
 }
 if(!scratchLive||scratchLive.id!==e.pointerId)return
 const o=scratchLive.obj,p=o.p
 const lastX=p[p.length-2],lastY=p[p.length-1]
 const pt=scratchPoint(e)
 if(Math.hypot(pt.x-lastX,pt.y-lastY)<1.2/scratchViewK())return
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
 if(scratchDrag){
  if(scratchDrag.pointerId!==e.pointerId)return
  try{scratchCanvas.releasePointerCapture(e.pointerId)}catch{}
  if(scratchDrag.mode==='marquee')scratchMarqueeEnd(e)
  else if(scratchDrag.mode==='pan')scratchPanEnd(e)
  else if(scratchDrag.mode==='objects')scratchDragEnd(e)
  else if(scratchDrag.mode==='scale')scratchScaleEnd(e)
  return
 }
 if(!scratchLive||scratchLive.id!==e.pointerId)return
 try{scratchCanvas.releasePointerCapture(e.pointerId)}catch{}
 scratchFinishStroke()
}

function scratchSelectDown(e){
 e.preventDefault()
 const pt=scratchPoint(e)
 const handle=scratchScaleHandleAt(e.clientX,e.clientY)
 if(handle){scratchScaleBegin(e,handle);return}
 const hit=scratchHitTest(pt)
 const slop=10/scratchViewK()
 const insideSel=scratchSel.length&&scratchUnionBox(scratchObjects.filter(o=>scratchSel.includes(o.id)))
 if(hit){
  const group=scratchSelectGroupOf(hit)
  if(e.shiftKey){
   const ids=group.map(o=>o.id)
   const all=ids.every(id=>scratchSel.includes(id))
   scratchSel=all?scratchSel.filter(id=>!ids.includes(id)):Array.from(new Set([...scratchSel,...ids]))
  }else if(!scratchSel.includes(hit.id)){
   scratchSel=group.map(o=>o.id)
  }
  scratchDragBeginObjects(e,pt)
 }else if(insideSel&&pt.x>=insideSel[0]-slop&&pt.x<=insideSel[0]+insideSel[2]+slop&&pt.y>=insideSel[1]-slop&&pt.y<=insideSel[1]+insideSel[3]+slop&&!e.shiftKey){
  scratchDragBeginObjects(e,pt)
 }else{
  if(!e.shiftKey)scratchSel=[]
  scratchDrag={mode:'marquee',pointerId:e.pointerId,x0:e.clientX,y0:e.clientY,moved:false}
  scratchMarquee={x0:e.clientX,y0:e.clientY,x1:e.clientX,y1:e.clientY}
  try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
  scratchDrawOverlay()
  scratchApplyUI()
 }
 scratchLayoutSelectionBar()
}

function scratchDragBeginObjects(e,pt){
 const obj=scratchObjects.filter(o=>scratchSel.includes(o.id)&&!o.lock)
 if(!obj.length)return
 scratchDrag={
  mode:'objects',pointerId:e.pointerId,startBase:pt,moved:false,
  snaps:obj.map(o=>({id:o.id,tx:o.tx||0,ty:o.ty||0})),
  before:scratchCapture(scratchSel)
 }
 try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
 scratchBuildDragCache()
}

function scratchBuildDragCache(){
 if(!scratchCanvas)return
 const k=scratchViewK(),dpr=scratchView.dpr
 const c=document.createElement('canvas')
 c.width=scratchCanvas.width
 c.height=scratchCanvas.height
 const g=c.getContext('2d')
 if(!g){scratchDragCache=null;return}
 g.setTransform(dpr*k,0,0,dpr*k,dpr*scratchViewX(),dpr*scratchViewY())
 const colors=scratchResolveColors()
 for(const o of scratchObjects)if(!scratchSel.includes(o.id))scratchPaintObject(g,o,colors)
 scratchDragCache=c
}

function scratchPaintDragging(){
 if(!scratchCtx||!scratchCanvas)return
 scratchCtx.setTransform(1,0,0,1,0,0)
 scratchCtx.clearRect(0,0,scratchCanvas.width,scratchCanvas.height)
 if(scratchDragCache)scratchCtx.drawImage(scratchDragCache,0,0)
 scratchSetTransform()
 const colors=scratchResolveColors()
 for(const o of scratchObjects)if(scratchSel.includes(o.id))scratchPaintObject(scratchCtx,o,colors)
 scratchSyncFormulaLayer()
 scratchDrawOverlay()
 scratchLayoutSelectionBar()
}

function scratchDragMove(e){
 const d=scratchDrag
 if(!d)return
 const pt=scratchPoint(e)
 let dx=pt.x-d.startBase.x,dy=pt.y-d.startBase.y
 if(!d.moved&&Math.hypot(dx,dy)*scratchViewK()<3)return
 d.moved=true
 for(const s of d.snaps){
  const o=scratchObjById(s.id)
  if(!o||o.lock)continue
  o.tx=s.tx+dx
  o.ty=s.ty+dy
 }
 scratchPaintDragging()
 scratchAutoScroll(e)
}

function scratchDragEnd(e){
 const d=scratchDrag
 scratchDrag=null
 scratchStopAutoScroll()
 if(scratchOverlay){
  const g=scratchOverlayCtx
  g.setTransform(1,0,0,1,0,0)
  g.clearRect(0,0,scratchOverlay.width,scratchOverlay.height)
 }
 scratchDragCache=null
 if(d&&d.moved)scratchCommit(d.before)
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchMarqueeMove(e){
 if(!scratchMarquee||!scratchDrag)return
 scratchMarquee.x1=e.clientX
 scratchMarquee.y1=e.clientY
 scratchDrag.moved=scratchDrag.moved||Math.hypot(scratchMarquee.x1-scratchMarquee.x0,scratchMarquee.y1-scratchMarquee.y0)>3
 scratchDrawOverlay()
}

function scratchMarqueeEnd(e){
 const r=scratchMarquee
 const shift=e.shiftKey
 scratchMarquee=null
 scratchDrag=null
 scratchSetTransform()
 if(!r)return
 const x0=Math.min(r.x0,r.x1),y0=Math.min(r.y0,r.y1),w=Math.abs(r.x1-r.x0),h=Math.abs(r.y1-r.y0)
 if(w<4&&h<4){if(!shift)scratchSel=[];scratchPaint();return}
 const k=scratchViewK()
 const bx=(x0-scratchViewX())/k,by=(y0-scratchViewY())/k,bw=w/k,bh=h/k
 const ids=[]
 for(const o of scratchObjects){
  const b=scratchObjBox(o)
  if(b[0]>=bx-1&&b[1]>=by-1&&b[0]+b[2]<=bx+bw+1&&b[1]+b[3]<=by+bh+1)ids.push(o.id)
 }
 scratchSel=shift?Array.from(new Set([...scratchSel,...ids])):ids
 scratchPaint()
 scratchApplyUI()
}

function scratchPanDown(e){
 e.preventDefault()
 scratchDrag={mode:'pan',pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,px:scratchView.px,py:scratchView.py}
 try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
 scratchCanvas.style.cursor='grabbing'
}

function scratchPanMove(e){
 const d=scratchDrag
 if(!d)return
 scratchView.px=d.px+e.clientX-d.startX
 scratchView.py=d.py+e.clientY-d.startY
 scratchClampView()
 scratchLayoutSheet()
 scratchPaint()
}

function scratchPanEnd(){
 scratchDrag=null
 scratchCanvas.style.cursor=''
 scratchScheduleSave()
}

function scratchScaleHandleAt(cx,cy){
 if(scratchSel.length!==1)return null
 const o=scratchObjById(scratchSel[0])
 if(!o||o.lock)return null
 const b=scratchBoxScreen(scratchObjBox(o))
 return Math.abs(cx-(b[0]+b[2]))<=12&&Math.abs(cy-(b[1]+b[3]))<=12?{id:o.id,b,center:[b[0]+b[2]/2,b[1]+b[3]/2]}:null
}

function scratchScaleBegin(e,handle){
 e.preventDefault()
 scratchDrag={mode:'scale',pointerId:e.pointerId,id:handle.id,before:scratchCapture([handle.id]),
  center:[handle.b[0]+handle.b[2]/2,handle.b[1]+handle.b[3]/2],
  startDist:Math.max(20,Math.hypot(e.clientX-handle.center[0],e.clientY-handle.center[1])),
  base:scratchClone(scratchObjById(handle.id))}
 try{scratchCanvas.setPointerCapture(e.pointerId)}catch{}
 scratchBuildDragCache()
}

function scratchScaleMove(e){
 const d=scratchDrag
 if(!d||d.mode!=='scale')return
 const dist=Math.max(12,Math.hypot(e.clientX-d.center[0],e.clientY-d.center[1]))
 const factor=Math.max(.2,Math.min(6,dist/d.startDist))
 const o=scratchObjById(d.id)
 if(!o)return
 scratchScaleObject(o,d.base,factor,d.center)
 scratchPaintDragging()
}

function scratchScaleObject(o,base,factor,center){
 const k=base.ts||1
 const ck=scratchViewK()
 const cx=(center[0]-scratchViewX())/ck,cy=(center[1]-scratchViewY())/ck
 if(o.k==='f'){
  const nx=(o.x+base.tx-cx)*factor+cx
  const ny=(o.y+base.ty-cy)*factor+cy
  o.tx=nx-o.x
  o.ty=ny-o.y
 }else{
  o.tx=(base.tx-cx)*factor+cx
  o.ty=(base.ty-cy)*factor+cy
 }
 o.ts=Math.max(.15,Math.min(8,k*factor))
}

function scratchScaleEnd(){
 const d=scratchDrag
 scratchDrag=null
 scratchDragCache=null
 if(scratchOverlay){
  const g=scratchOverlayCtx
  g.setTransform(1,0,0,1,0,0)
  g.clearRect(0,0,scratchOverlay.width,scratchOverlay.height)
 }
 if(d)scratchCommit(d.before)
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchAutoScroll(e){
 const margin=44
 const edge=ev=>{
  let dx=0,dy=0
  if(!ev)return {dx:0,dy:0}
  if(ev.clientX<margin)dx=1
  else if(ev.clientX>innerWidth-margin)dx=-1
  if(ev.clientY<margin)dy=1
  else if(ev.clientY>innerHeight-margin)dy=-1
  return {dx,dy}
 }
 const dir=edge(e)
 if(!dir.dx&&!dir.dy){scratchStopAutoScroll();return}
 if(scratchAutoPan)return
 const step=()=>{
  const d=scratchDrag
  if(!d||d.mode!=='objects'){scratchAutoPan=null;return}
  const now=edge(scratchView.lastPointer||e)
  if(!now.dx&&!now.dy){scratchAutoPan=null;return}
  scratchView.px+=now.dx*8
  scratchView.py+=now.dy*8
  scratchClampView()
  scratchLayoutSheet()
  const pt=scratchView.lastPointer?scratchPoint(scratchView.lastPointer):null
  if(pt){
   for(const s of d.snaps){
    const ob=scratchObjById(s.id)
    if(!ob||ob.lock)continue
    ob.tx=s.tx+pt.x-d.startBase.x
    ob.ty=s.ty+pt.y-d.startBase.y
   }
  }
  scratchPaintDragging()
  scratchAutoPan=requestAnimationFrame(step)
 }
 scratchAutoPan=requestAnimationFrame(step)
}

function scratchStopAutoScroll(){
 if(scratchAutoPan)cancelAnimationFrame(scratchAutoPan)
 scratchAutoPan=null
}

/* ---------- 选择操作 ---------- */

function scratchSelectedObjects(){return scratchObjects.filter(o=>scratchSel.includes(o.id))}

function scratchDeleteSelected(){
 const list=scratchSelectedObjects().filter(o=>!o.lock)
 if(!list.length)return
 const before=scratchCapture(list.map(o=>o.id))
 const ids=new Set(list.map(o=>o.id))
 scratchObjects=scratchObjects.filter(o=>!ids.has(o.id))
 scratchSel=scratchSel.filter(id=>!ids.has(id))
 scratchCommit(before)
 scratchPaint()
 scratchSaveNow()
}

function scratchCopySelected(){
 const list=scratchSelectedObjects()
 if(!list.length)return
 scratchClipboard=list.map(scratchClone)
 if(typeof toast==='function')toast('已复制 '+list.length+' 个对象')
}

function scratchPasteClipboard(offset){
 if(!scratchClipboard.length)return
 const map={}
 const created=[]
 const startAt=scratchObjects.length
 for(const src of scratchClipboard){
  const copy=scratchClone(src)
  copy.id=scratchUid()
  if(copy.gid){if(!map[copy.gid])map[copy.gid]=scratchUid();copy.gid=map[copy.gid]}
  copy.tx=(copy.tx||0)+(offset?16:0)
  copy.ty=(copy.ty||0)+(offset?16:0)
  created.push(copy)
 }
 const before=created.map((o,i)=>({index:startAt+i,obj:null,id:o.id}))
 scratchObjects.push(...created)
 scratchSel=created.map(o=>o.id)
 scratchCommit(before)
 scratchPaint()
 scratchSaveNow()
 scratchLayoutSelectionBar()
}

function scratchSelectAll(){
 scratchSel=scratchObjects.filter(o=>!o.hidden).map(o=>o.id)
 scratchPaint()
 scratchApplyUI()
}

function scratchNudge(dx,dy){
 const list=scratchSelectedObjects().filter(o=>!o.lock)
 if(!list.length)return
 const before=scratchCapture(list.map(o=>o.id))
 for(const o of list){o.tx=(o.tx||0)+dx;o.ty=(o.ty||0)+dy}
 scratchCommit(before)
 scratchPaint()
 scratchScheduleSave()
}

function scratchSetColor(color){
 if(!['ink','red','blue'].includes(color))return
 const list=scratchSelectedObjects().filter(o=>!o.lock&&o.k==='s'&&!o.e)
 if(!list.length)return
 const before=scratchCapture(list.map(o=>o.id))
 for(const o of list)o.c=color
 scratchCommit(before)
 scratchPaint()
 scratchSaveNow()
}

function scratchToggleGroup(){
 const list=scratchSelectedObjects()
 if(list.length<2)return
 const before=scratchCapture(list.map(o=>o.id))
 const gid=scratchUid()
 for(const o of list)o.gid=gid
 scratchCommit(before)
 scratchApplyUI()
 scratchSaveNow()
}

function scratchUngroup(){
 const list=scratchSelectedObjects().filter(o=>o.gid)
 if(!list.length)return
 const before=scratchCapture(list.map(o=>o.id))
 const gid=list[0].gid
 for(const o of scratchObjects)if(o.gid===gid)o.gid=''
 scratchCommit(before)
 scratchApplyUI()
 scratchSaveNow()
}

function scratchScaleBy(factor){
 const list=scratchSelectedObjects().filter(o=>!o.lock)
 if(!list.length)return
 const union=scratchUnionBox(list)
 if(!union)return
 const center=[union[0]+union[2]/2,union[1]+union[3]/2]
 const k=scratchViewK()
 const screenCenter=[center[0]*k+scratchViewX(),center[1]*k+scratchViewY()]
 const before=scratchCapture(list.map(o=>o.id))
 for(const o of list)scratchScaleObject(o,scratchClone(o),factor,screenCenter)
 scratchCommit(before)
 scratchPaint()
 scratchSaveNow()
}

function scratchToggleLock(){
 const list=scratchSelectedObjects()
 if(!list.length)return
 const before=scratchCapture(list.map(o=>o.id))
 const next=list.every(o=>o.lock)?0:1
 for(const o of list)o.lock=next
 scratchCommit(before)
 scratchPaint()
 scratchApplyUI()
 scratchSaveNow()
}

function scratchEditFormula(id){
 const o=scratchObjById(id)
 if(!o||o.k!=='f')return
 if(window.MathPad&&typeof MathPad.open==='function'){
  MathPad.open({mode:'edit',objectId:o.id,latex:o.latex,onSave:latex=>{
   const current=scratchObjById(id)
   if(!current)return
   const before=scratchCapture([id])
   current.latex=latex
   current.bw=0;current.bh=0
   scratchCommit(before)
   scratchSyncFormulaLayer()
   scratchMeasureFormulas()
   scratchPaint()
   scratchSaveNow()
  }})
 }else scratchWarn('数学键盘未加载')
}

function scratchFillFormula(id){
 const o=scratchObjById(id)
 if(!o||o.k!=='f')return
 if(window.MathPad&&typeof MathPad.fillAnswer==='function')MathPad.fillAnswer(o.latex)
 else scratchWarn('暂无可用答案空位')
}

/* ---------- 工具与工具栏 ---------- */

function scratchMeasure(){
 return {ok:scratchObjects.length>0,canUndo:scratchUndoStack.length>0,canRedo:scratchRedoStack.length>0}
}

function scratchApplyUI(){
 if(!scratchBar||!scratchPadEl)return
 scratchPadEl.dataset.skin=scratchSkin
 scratchPadEl.dataset.paper=scratchPaper
 scratchPadEl.dataset.tool=scratchTool
 scratchPadEl.dataset.hand=String(scratchHand)
 scratchPadEl.dataset.sel=String(scratchSel.length)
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
 const formula=scratchBar.querySelector('[data-s="formula"]')
 if(formula){
  formula.setAttribute('aria-pressed',String(scratchInserting))
  formula.title=scratchInserting?'在草稿纸上点击公式位置':'插入数学公式'
 }
 const zoom=scratchBar.querySelector('[data-s="zoom"]')
 if(zoom)zoom.textContent=Math.round(scratchViewK()*100)+'%'
 const {ok,canUndo,canRedo}=scratchMeasure()
 const undo=scratchBar.querySelector('[data-s="undo"]')
 if(undo)undo.disabled=!canUndo
 const redo=scratchBar.querySelector('[data-s="redo"]')
 if(redo)redo.disabled=!canRedo
 const clear=scratchBar.querySelector('[data-s="clear"]')
 if(clear)clear.disabled=!ok
 const exp=scratchBar.querySelector('[data-s="export"]')
 if(exp)exp.disabled=!ok
 if(scratchCanvas){
  scratchCanvas.style.cursor=scratchHand?'default':scratchInserting?'crosshair':scratchTool==='pan'?(scratchDrag?'grabbing':'grab'):scratchTool==='select'?'default':scratchTool==='eraser'?'cell':'crosshair'
 }
 if(scratchCue)scratchCue.textContent=scratchInserting?'点击草稿纸选择公式插入位置':
  scratchTool==='select'?'框选或点选对象 · 拖动整体移动 · Esc 取消选择':
  scratchTool==='pan'?'拖动画布平移 · 滚轮缩放':
  scratchSkin==='paper'?'拖动书写 · 纸张样式可切换':'拖动书写 · 点「手」可操作原页面'
 const triggers=document.querySelectorAll('[data-a="scratch"]')
 triggers.forEach(trigger=>{
  trigger.classList.toggle('active',scratchOn)
  trigger.setAttribute('aria-pressed',String(scratchOn))
 })
 scratchLayoutSelectionBar()
 if(scratchSelBar)scratchSelBar.querySelectorAll('[data-x="color"]').forEach(b=>b.setAttribute('aria-pressed',String(scratchColor===b.dataset.v)))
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
 if(!['pen','eraser','select','pan'].includes(tool))return
 scratchTool=tool
 scratchHand=false
 scratchInserting=false
 scratchInsertPoint=null
 if(tool!=='select')scratchSel=[]
 scratchApplyUI()
 scratchPaint()
}

function scratchToggleHand(){
 if(scratchSkin==='paper')return
 scratchHand=!scratchHand
 scratchApplyUI()
}

function scratchArmInsert(){
 if(typeof window.MathPad==='undefined'||!window.MathPad){
  scratchWarn('数学键盘未加载，请检查网络')
  return
 }
 scratchInserting=true
 scratchInsertPoint=null
 scratchSel=[]
 scratchSetTool('select')
 scratchInserting=true
 scratchApplyUI()
 scratchDrawOverlay()
 if(typeof MathPad.open==='function')MathPad.open({mode:'insert'})
}

function scratchStopInsert(){
 scratchInserting=false
 scratchInsertPoint=null
 if(scratchOn){scratchApplyUI();scratchDrawOverlay()}
}

/* ---------- 快捷键 ---------- */

function scratchBindKeys(){
 scratchUnbindKeys()
 if(!window.AbortController)return
 scratchKeys=new AbortController()
 addEventListener('keydown',e=>{
  if(!scratchOn)return
  if(document.querySelector('dialog[open]'))return
  const t=e.target
  if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"],math-field,.mathPad,[role="textbox"]'))return
  const mod=e.ctrlKey||e.metaKey
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation()
   if(scratchDrag){scratchCancelDrag();return}
   if(scratchInserting){scratchInserting=false;scratchInsertPoint=null;scratchApplyUI();scratchDrawOverlay();if(window.MathPad)MathPad.close?.();return}
   if(scratchSel.length){scratchSel=[];scratchPaint();scratchApplyUI();return}
   scratchClose();return
  }
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();scratchDeleteSelected();return}
  if(mod&&!e.shiftKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();scratchUndo();return}
  if(mod&&e.shiftKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();scratchRedo();return}
  if(mod&&!e.shiftKey&&(e.key==='c'||e.key==='C')){e.preventDefault();scratchCopySelected();return}
  if(mod&&!e.shiftKey&&(e.key==='v'||e.key==='V')){e.preventDefault();scratchPasteClipboard();return}
  if(mod&&!e.shiftKey&&(e.key==='d'||e.key==='D')){e.preventDefault();scratchPasteClipboard(true);return}
  if(mod&&!e.shiftKey&&(e.key==='a'||e.key==='A')){e.preventDefault();scratchSelectAll();return}
  if(mod)return
  const step=e.shiftKey?10:1
  if(e.key==='ArrowLeft'){e.preventDefault();scratchNudge(-step,0)}
  else if(e.key==='ArrowRight'){e.preventDefault();scratchNudge(step,0)}
  else if(e.key==='ArrowUp'){e.preventDefault();scratchNudge(0,-step)}
  else if(e.key==='ArrowDown'){e.preventDefault();scratchNudge(0,step)}
 },{signal:scratchKeys.signal})
}

function scratchCancelDrag(){
 scratchStopAutoScroll()
 const d=scratchDrag
 scratchDrag=null
 scratchDragCache=null
 if(d&&d.mode==='objects')scratchApplyEntry(d.before)
 else if(d&&d.mode==='scale')scratchApplyEntry(d.before)
 else if(d&&d.mode==='marquee'){scratchMarquee=null;scratchPaint()}
 else if(d&&d.mode==='pan'){scratchPaint()}
}

function scratchUnbindKeys(){
 if(scratchKeys){scratchKeys.abort();scratchKeys=null}
}

/* ---------- 导出 ---------- */

async function scratchFormulaCss(){
 if(scratchKatexCssCache!==null)return scratchKatexCssCache
 try{
  const res=await fetch('/vendor/katex/katex.min.css?v=__VERSION__')
  if(!res.ok)throw Error('css')
  let css=await res.text()
  css=css.replace(/url\((['"]?)fonts\//g,'url($1/vendor/katex/fonts/')
  scratchKatexCssCache=css
 }catch{scratchKatexCssCache=''}
 return scratchKatexCssCache
}

async function scratchRasterFormula(o,scale){
 if(!window.katex||!o.latex)return null
 const css=await scratchFormulaCss()
 if(!css)return null
 const bw=Math.max(8,o.bw||Math.max(24,o.latex.length*o.size*.52)),bh=Math.max(8,o.bh||o.size*1.45)
 const w=Math.ceil((bw+6)*scale),h=Math.ceil((bh+6)*scale)
 let html=''
 try{html=window.katex.renderToString(o.latex,{throwOnError:false,displayMode:false})}catch{return null}
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+
  '<foreignObject width="100%" height="100%">'+
  '<div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:3px;font-size:'+(o.size*scale)+'px;line-height:1.2;color:'+(o.e?'#000':'#26292b')+'">'+
  '<style>'+css+'</style>'+html+'</div></foreignObject></svg>'
 const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 try{
  const img=await new Promise((ok,no)=>{
   const i=new Image()
   i.onload=()=>ok(i)
   i.onerror=()=>no(Error('image'))
   i.src=url
  })
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  const g=c.getContext('2d')
  if(!g)return null
  g.drawImage(img,0,0)
  return c
 }catch{return null}
}

async function scratchExport(){
 if(!scratchObjects.some(o=>o.k==='s'||o.k==='f'))return scratchWarn('草稿纸还是空的')
 scratchMeasureFormulas()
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
   for(let y=32;y<h;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
  }
  if(scratchPaper==='grid'){
   for(let x=32;x<w;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}
  }
  g.strokeStyle=SCRATCH_EXPORT_MARGIN
  g.beginPath();g.moveTo(48,0);g.lineTo(48,h);g.stroke()
 }
 // 笔迹与公式按对象顺序合成，保持遮挡关系
 for(const o of scratchObjects){
  if(o.k==='s'){
   g.save()
   g.translate(o.tx||0,o.ty||0)
   g.scale(o.ts||1,o.ts||1)
   g.globalCompositeOperation=o.e?'destination-out':'source-over'
   g.lineWidth=o.w
   g.lineCap='round'
   g.lineJoin='round'
   g.strokeStyle=o.e?'rgba(0,0,0,1)':(SCRATCH_EXPORT_INK[o.c]||SCRATCH_EXPORT_INK.ink)
   scratchDrawPath(g,o.p)
   g.restore()
  }else if(o.k==='f'){
   const img=await scratchRasterFormula(o,scale)
   if(img){
    g.globalCompositeOperation='source-over'
    g.drawImage(img,o.x+(o.tx||0)-3,o.y+(o.ty||0)-3,(o.bw+6)*(o.ts||1),(o.bh+6)*(o.ts||1))
   }else{
    g.globalCompositeOperation='source-over'
    g.fillStyle='#888'
    g.font=(o.size*(o.ts||1))+'px serif'
    g.fillText((o.latex||'').slice(0,80),o.x+(o.tx||0),o.y+(o.ty||0)+o.size*(o.ts||1))
    scratchWarn('部分公式未能导出为图片')
   }
  }
 }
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

/* ---------- 构建 DOM ---------- */

function scratchBuild(){
 if(scratchPadEl)return
 const el=document.createElement('div')
 el.className='scratchPad'
 el.hidden=true
 el.setAttribute('role','group')
 el.setAttribute('aria-label','草稿纸')
 Atlas.markup(el,'<div class="scratchSheet" aria-hidden="true"></div>'+
  '<canvas class="scratchInk" aria-label="草稿纸画布，使用鼠标或触控笔书写">草稿纸画布</canvas>'+
  '<canvas class="scratchOverlay" aria-hidden="true"></canvas>'+
  '<div class="scratchFormulaLayer" aria-hidden="true"></div>'+
  '<div class="scratchSelBar" role="toolbar" aria-label="选中对象工具" hidden></div>'+
  '<div class="scratchTop"><div class="scratchCue" aria-hidden="true">拖动书写 · 点「手」可操作原页面</div>'+
  '<div class="scratchBar" role="toolbar" aria-label="草稿纸工具"></div></div>')
 document.body.append(el)
 scratchPadEl=el
 scratchSheet=el.querySelector('.scratchSheet')
 scratchCanvas=el.querySelector('.scratchInk')
 scratchCtx=scratchCanvas.getContext('2d')
 scratchOverlay=el.querySelector('.scratchOverlay')
 scratchOverlayCtx=scratchOverlay.getContext('2d')
 scratchFormulaLayer=el.querySelector('.scratchFormulaLayer')
 scratchSelBar=el.querySelector('.scratchSelBar')
 scratchBar=el.querySelector('.scratchBar')
 scratchCue=el.querySelector('.scratchCue')
 scratchTopEl=el.querySelector('.scratchTop')
 Atlas.markup(scratchBar,'<span class="scratchGrip" data-s="drag" role="button" tabindex="0" title="拖动工具条" aria-label="拖动草稿纸工具条">'+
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
    '<button type="button" data-s="tool" data-v="select" aria-label="选择工具" title="选择与框选">选择</button>'+
    '<button type="button" data-s="tool" data-v="pen">笔</button>'+
    '<button type="button" data-s="tool" data-v="eraser">橡皮</button>'+
    '<button type="button" data-s="tool" data-v="pan" aria-label="移动画布" title="移动画布">移动</button>'+
   '</span>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<span class="scratchDots" role="group" aria-label="墨色">'+
    '<button type="button" data-s="color" data-v="ink" aria-label="墨黑"></button>'+
    '<button type="button" data-s="color" data-v="red" aria-label="朱红"></button>'+
    '<button type="button" data-s="color" data-v="blue" aria-label="靛蓝"></button>'+
   '</span>'+
   '<button type="button" data-s="width" data-v="1">中</button>'+
   '<button type="button" data-s="formula" aria-label="插入数学公式" title="插入数学公式">ƒ(x)</button>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<button type="button" data-s="undo">撤销</button>'+
   '<button type="button" data-s="redo">重做</button>'+
   '<button type="button" data-s="clear">清空</button>'+
   '<span class="scratchSep" aria-hidden="true"></span>'+
   '<button type="button" data-s="zoomOut" aria-label="缩小画布">−</button>'+
   '<button type="button" data-s="zoom" aria-label="重置缩放">100%</button>'+
   '<button type="button" data-s="zoomIn" aria-label="放大画布">+</button>'+
   '<button type="button" data-s="hand" aria-pressed="false">手</button>'+
   '<button type="button" data-s="export">存图</button>'+
  '</div>'+
  '<button type="button" class="scratchClose" data-s="close" aria-label="收起草稿纸">×</button>')
 Atlas.markup(scratchSelBar,'<span class="scratchSelLabel">已选</span>'+
  '<button type="button" data-x="copy">复制</button>'+
  '<button type="button" data-x="delete">删除</button>'+
  '<span class="scratchSelDots" role="group" aria-label="选中对象墨色">'+
   '<button type="button" data-x="color" data-v="ink" aria-label="墨黑"></button>'+
   '<button type="button" data-x="color" data-v="red" aria-label="朱红"></button>'+
   '<button type="button" data-x="color" data-v="blue" aria-label="靛蓝"></button>'+
  '</span>'+
  '<button type="button" data-x="group">组合</button>'+
  '<button type="button" data-x="ungroup">拆组</button>'+
  '<button type="button" data-x="smaller" title="等比缩小">缩小</button>'+
  '<button type="button" data-x="bigger" title="等比放大">放大</button>'+
  '<button type="button" data-x="lock" aria-pressed="false">锁定</button>'+
  '<button type="button" data-x="edit">编辑公式</button>'+
  '<button type="button" data-x="fill">填入答案</button>')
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
  else if(s==='color'){scratchColor=b.dataset.v;if(scratchSel.length)scratchSetColor(b.dataset.v);scratchApplyUI();scratchSaveNow()}
  else if(s==='width'){scratchWidth=(scratchWidth+1)%SCRATCH_WIDTHS.length;scratchApplyUI();scratchSaveNow()}
  else if(s==='formula')scratchArmInsert()
  else if(s==='undo')scratchUndo()
  else if(s==='redo')scratchRedo()
  else if(s==='clear')scratchClear()
  else if(s==='zoomIn')scratchZoomAt(innerWidth/2,innerHeight/2,1.2)
  else if(s==='zoomOut')scratchZoomAt(innerWidth/2,innerHeight/2,1/1.2)
  else if(s==='zoom'){scratchView.z=1;scratchView.px=0;scratchView.py=0;scratchClampView();scratchLayoutSheet();scratchPaint();scratchApplyUI();scratchSaveNow()}
  else if(s==='hand')scratchToggleHand()
  else if(s==='export')scratchExport()
  else if(s==='close')scratchClose()
 })
 scratchSelBar.addEventListener('click',e=>{
  const b=e.target.closest('[data-x]')
  if(!b||b.disabled)return
  e.preventDefault()
  const a=b.dataset.x
  if(a==='copy')scratchCopySelected()
  else if(a==='delete')scratchDeleteSelected()
  else if(a==='color')scratchSetColor(b.dataset.v)
  else if(a==='group')scratchToggleGroup()
  else if(a==='ungroup')scratchUngroup()
  else if(a==='smaller')scratchScaleBy(1/1.15)
  else if(a==='bigger')scratchScaleBy(1.15)
  else if(a==='lock')scratchToggleLock()
  else if(a==='edit'&&scratchSel.length===1)scratchEditFormula(scratchSel[0])
  else if(a==='fill'&&scratchSel.length===1)scratchFillFormula(scratchSel[0])
 })
 scratchCanvas.addEventListener('pointerdown',scratchDown)
 scratchCanvas.addEventListener('pointermove',e=>{scratchView.lastPointer=e;scratchMove(e)})
 scratchCanvas.addEventListener('pointerup',scratchUp)
 scratchCanvas.addEventListener('pointercancel',scratchUp)
 scratchCanvas.addEventListener('dblclick',e=>{
  if(scratchTool!=='select')return
  const hit=scratchHitTest(scratchPoint(e))
  if(hit&&hit.k==='f'){e.preventDefault();scratchSel=[hit.id];scratchPaint();scratchEditFormula(hit.id)}
 })
 scratchCanvas.addEventListener('contextmenu',e=>e.preventDefault())
 scratchCanvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(!scratchOn)return
  scratchZoomAt(e.clientX,e.clientY,e.deltaY<0?1.1:1/1.1)
 },{passive:false})
 addEventListener('resize',()=>{if(scratchOn)scratchResize()})
 addEventListener('orientationchange',()=>{if(scratchOn)scratchResize()})
 addEventListener('pagehide',()=>{if(scratchOn)scratchPersistNow()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&scratchOn)scratchPersistNow()})
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(scratchOn)scratchMeasureFormulas()})
}

/* ---------- 工具条位置 ---------- */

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

/* ---------- 生命周期 ---------- */

function scratchClose(){
 if(!scratchOn)return
 if(typeof atlasAct==='function')atlasAct('草稿纸',scratchOpenedAt?Date.now()-scratchOpenedAt:0,scratchOpenedIdx)
 scratchOpenedAt=0
 scratchOpenedIdx=0
 scratchPersistNow()
 clearTimeout(scratchSaveTimer)
 scratchOn=false
 scratchLive=null
 scratchDrag=null
 scratchMarquee=null
 scratchStopAutoScroll()
 scratchInserting=false
 scratchInsertPoint=null
 if(scratchPadEl){
  scratchPadEl.hidden=true
  scratchPadEl.classList.remove('cue')
 }
 if(scratchCue)scratchCue.classList.remove('show')
 if(scratchSelBar)scratchSelBar.hidden=true
 scratchUnbindKeys()
 scratchApplyUI()
 if(window.MathPad&&typeof MathPad.close==='function')MathPad.close()
}

function scratchDiscard(){
 clearTimeout(scratchSaveTimer)
 if(window.MathPad)MathPad.close({silent:true})
 scratchOn=false
 scratchLive=null
 scratchDraftId=''
 scratchObjects=[]
 scratchPoints=0
 scratchBase={w:0,h:0}
 scratchPos=null
 scratchSel=[]
 scratchDrag=null
 scratchMarquee=null
 scratchInserting=false
 scratchInsertPoint=null
 scratchUndoStack=[]
 scratchRedoStack=[]
 scratchClipboard=[]
 scratchStopAutoScroll()
 scratchRemoveRecord()
 scratchApplyPosition()
 if(scratchPadEl){
  scratchPadEl.hidden=true
  scratchPadEl.classList.remove('cue')
 }
 if(scratchCue)scratchCue.classList.remove('show')
 if(scratchSelBar)scratchSelBar.hidden=true
 if(scratchFormulaLayer)scratchFormulaLayer.innerHTML=''
 scratchClearBacking()
 scratchUnbindKeys()
 scratchApplyUI()
}

function scratchPrepare(id){
 if(!id)return
 const rec=scratchLoadRecord()
 if(rec&&rec.id!==id)scratchRemoveRecord()
 if(scratchOn&&scratchDraftId&&scratchDraftId!==id)scratchDiscard()
 else if(scratchDraftId&&scratchDraftId!==id){
  scratchObjects=[]
  scratchPoints=0
  scratchBase={w:0,h:0}
  scratchPos=null
  scratchSel=[]
  scratchUndoStack=[]
  scratchRedoStack=[]
  scratchDraftId=''
 }
}

function scratchOpen(){
 if(page!==8)return
 if(typeof D==='undefined'||!D||D.pending)return
 scratchOpenedAt=Date.now()
 scratchOpenedIdx=typeof activeIndex==='function'?activeIndex():0
 scratchBuild()
 scratchTool='pen'
 scratchColor='ink'
 scratchWidth=1
 scratchHand=false
 scratchInserting=false
 scratchInsertPoint=null
 scratchSel=[]
 scratchUndoStack=[]
 scratchRedoStack=[]
 if(!(scratchDraftId===D.id&&scratchBase.w>0&&scratchBase.h>0)){
  const rec=scratchLoadRecord()
  if(rec&&rec.id===D.id){
   scratchDraftId=D.id
   scratchBase={w:+rec.base.w,h:+rec.base.h}
   scratchSkin=SCRATCH_SKINS.includes(rec.skin)?rec.skin:'clear'
   scratchPaper=SCRATCH_PAPERS.includes(rec.paper)?rec.paper:'rule'
   scratchObjects=(Array.isArray(rec.objects)?rec.objects:[]).map(scratchNormalizeObject).filter(Boolean)
   scratchRecount()
   scratchPos=rec.pos&&Number.isFinite(+rec.pos.x)&&Number.isFinite(+rec.pos.y)?{x:+rec.pos.x,y:+rec.pos.y}:null
   const v=rec.view||{}
   scratchView.z=Number.isFinite(+v.z)&&+v.z>0?+v.z:1
   scratchView.px=Number.isFinite(+v.px)?+v.px:0
   scratchView.py=Number.isFinite(+v.py)?+v.py:0
  }else{
   scratchRemoveRecord()
   scratchDraftId=D.id
   scratchBase={w:Math.max(1,innerWidth),h:Math.max(1,innerHeight)}
   scratchSkin='clear'
   scratchPaper='rule'
   scratchObjects=[]
   scratchPoints=0
   scratchPos=null
   scratchView.z=1
   scratchView.px=0
   scratchView.py=0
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
 if(typeof libs==='function')libs().then(()=>{if(scratchOn){scratchSyncFormulaLayer();scratchMeasureFormulas()}}).catch(()=>{})
}

function scratchToggle(){
 if(scratchOn)scratchClose()
 else scratchOpen()
}
// 交卷前由 app.js 调用：结清仍打开的草稿计时。
window.scratchFlush=function(){if(scratchOn)scratchClose()}


// 供数学键盘调用
function scratchInsertFormula(latex,point){
 if(!scratchOn)return null
 const at=point||scratchInsertPoint||{x:scratchBase.w/2,y:scratchBase.h/2}
 const o={k:'f',id:scratchUid(),x:Math.round(at.x),y:Math.round(at.y),latex:String(latex||''),
  size:28,tx:0,ty:0,ts:1,bw:0,bh:0,gid:'',lock:0}
 scratchObjects.push(o)
 const before=[{index:scratchObjects.length-1,obj:null,id:o.id}]
 scratchCommit(before)
 scratchInserting=false
 scratchInsertPoint=null
 scratchSel=[o.id]
 scratchTool='select'
 scratchPaint()
 scratchSyncFormulaLayer()
 scratchMeasureFormulas()
 scratchApplyUI()
 scratchSaveNow()
 return o.id
}

window.scratchInsertFormula=scratchInsertFormula

