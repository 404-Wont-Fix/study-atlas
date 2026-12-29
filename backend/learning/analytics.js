// Optional aggregate telemetry. D1 remains authoritative. Never emit answers or IDs.
// Schema (blob1): v1 counters · v2 exam pacing · v3 study abilities · v4 exam summary · v5 ai calls · v6 mini games.
// Every point carries the app version so releases can be compared side by side.
const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
let windowStart=0,writes=0
export function emit(env,kind,count=1,correct=0,seconds=0){
 if(!gate(env))return
 send(env,{indexes:[kind],blobs:['v1',kind,VERSION],doubles:[count,correct,seconds]})
}
// v2: exam pacing aggregates. One point per (subject,type,status); no answers, no IDs.
export function emitExamPace(env,{s='',questions=[],answers=[]}){
 if(!gate(env))return
 const by={}
 for(let i=0;i<questions.length;i++){
  const q=questions[i],r=answers[i]
  if(!q||!r)continue
  const type=String(q.t||'single'),status=['guessed','unknown','unmarked'].includes(r.c)?r.c:'unmarked'
  const key=type+'|'+status
  const a=by[key]||(by[key]={count:0,good:0,seconds:0,pts:0,possible:0,guessed:0,unknown:0})
  a.count++
  if(Number(r.earned)>0)a.good++
  a.seconds+=Math.max(0,Math.min(86400,Number(r.seconds)||0))
  a.possible+=Math.max(0,Number(q.pts)||0)
  a.pts+=Math.max(0,Number(r.earned)||0)
  if(status==='guessed')a.guessed++
  if(status==='unknown')a.unknown++
 }
 for(const [key,a] of Object.entries(by)){
  const [type,status]=key.split('|')
  send(env,{indexes:[s||''],blobs:['v2',s||'',type,status,VERSION],doubles:[a.count,a.good,a.seconds,a.pts,a.possible,a.guessed,a.unknown]})
 }
}
// v3: one point per ability per batch so a hot ability cannot starve the rest of the sampling pool.
export function emitStudyAbilities(env,logs=[],events=[]){
 if(!gate(env))return
 const by=new Map()
 for(let i=0;i<logs.length;i++){
  const log=logs[i],event=events[i]||{}
  const ability=String(log.ability||'exposure')
  const a=by.get(ability)||{n:0,ok:0,solo:0,seconds:0,retry:0,helped:0,guessed:0}
  a.n++
  a.ok+=Number(log.ok)?1:0
  a.solo+=Number(log.solo)?1:0
  a.seconds+=Math.max(0,Math.min(86400,Number(log.seconds)||0))
  a.retry+=log.retry?1:0
  a.helped+=event.help?1:0
  a.guessed+=event.guess?1:0
  by.set(ability,a)
 }
 for(const [ability,a] of by){
  send(env,{indexes:[ability],blobs:['v3',ability,VERSION],doubles:[a.n,a.ok,a.solo,a.seconds,a.retry,a.helped,a.guessed]})
 }
}
// v4: one point per submitted paper: score, paper weight, size and doubts. Enough for pass-rate trends.
export function emitExamSummary(env,{s='',score=0,total=0,questions=0,doubts=0,seconds=0}={}){
 if(!gate(env))return
 send(env,{indexes:[s||''],blobs:['v4',s||'',VERSION],doubles:[
  1,Math.max(0,Number(score)||0),Math.max(0,Number(total)||0),Math.max(0,Number(questions)||0),Math.max(0,Number(doubts)||0),Math.max(0,Math.min(86400,Number(seconds)||0))]})
}
// v5: one point per AI call: task, model, outcome, latency. No prompt or answer content.
export function emitAI(env,{task='',model='',outcome='ok',ms=0}={}){
 if(!gate(env))return
 send(env,{indexes:[task||'unknown'],blobs:['v5',task||'unknown',VERSION,String(outcome||'ok').slice(0,16)],doubles:[
  1,Math.max(0,Math.min(600000,Number(ms)||0))]})
}
// v6: one point per mini-game attempt, indexed by game so each mode keeps its own sample rate.
export function emitGame(env,{game='',ok=false,assisted=false,seconds=0}={}){
 if(!gate(env))return
 send(env,{indexes:[game||'unknown'],blobs:['v6',game||'unknown',VERSION],doubles:[
  1,ok?1:0,assisted?1:0,Math.max(0,Math.min(600,Number(seconds)||0))]})
}
// v7: answer-action rollup per (subject,type). Only counts and durations, never content.
const ACTION_BUCKET={'首次选择':'edit','首次输入':'edit','追加选择':'edit','改选':'edit','选择':'edit','输入':'edit','清空':'edit','标记':'flag','存疑':'flag','不会':'mark','蒙猜':'mark','草稿纸':'scratch','数学键盘':'math','跳题':'jump','跳下一题':'jump'}
export function emitExamActions(env,{s='',questions=[],acts=[]}={}){
 if(!gate(env))return
 const by=new Map()
 for(const act of acts){
  const q=questions[act.i]
  if(!q)continue
  const type=String(q.t||'single')
  const r=by.get(type)||{n:0,actions:0,edit:0,flag:0,jump:0,scratch:0,scratchMs:0,math:0,mathMs:0}
  r.actions++
  const bucket=ACTION_BUCKET[act.k]||'other'
  if(bucket==='edit')r.edit++
  else if(bucket==='flag')r.flag++
  else if(bucket==='jump')r.jump++
  else if(bucket==='scratch'){r.scratch++;r.scratchMs+=Math.max(0,Math.min(600000,Number(act.m)||0))}
  else if(bucket==='math'){r.math++;r.mathMs+=Math.max(0,Math.min(600000,Number(act.m)||0))}
  by.set(type,r)
 }
 for(const [type,r] of by){
  const n=questions.filter(q=>String(q.t||'single')===type).length
  send(env,{indexes:[s||''],blobs:['v7',s||'',type,VERSION],doubles:[
   n,r.actions,r.edit,r.flag,r.jump,r.scratch,Math.round(r.scratchMs/1000),r.math,Math.round(r.mathMs/1000)]})
 }
}
function gate(env){
 if(env.ANALYTICS_ENABLED!=='true'||!env.ANALYTICS)return false
 try{
  if(Date.now()-windowStart>=60000){windowStart=Date.now();writes=0}
  if(++writes>Math.max(1,Math.min(500,Number(env.AE_PER_MINUTE)||60)))return false
  return true
 }catch{return false}
}
function send(env,point){try{const sent=env.ANALYTICS.writeDataPoint(point);sent?.catch?.(()=>{})}catch{}}
export async function overview(db,days){
 const start=new Date(Date.now()+28800000-(days-1)*86400000).toISOString().slice(0,10)
 const query=(q)=>db.prepare(q).bind(start)
 const where=" FROM word_events w LEFT JOIN event_evidence e USING(event_key) WHERE w.day>=? AND w.entry_type='word' AND w.kind!='初识' "
 const [daily,stats,games,skills,weak,followup,forecast,levels]=await db.batch([
  query("SELECT day,count(*) n,sum(seconds) seconds,sum(ok) good"+where+" GROUP BY day ORDER BY day"),
  query(`SELECT count(DISTINCT day) days,count(DISTINCT session_id) sessions,count(DISTINCT entry_id) words,
  count(*) n,sum(ok) good,sum(CASE WHEN e.event_key IS NOT NULL THEN solo END) independent,sum(seconds) seconds,sum(retry) retries,sum(helped) hints,sum(guessed) guesses,
  sum(CASE WHEN retry=0 THEN ok END) first_good,count(*) FILTER(WHERE retry=0) first_n,count(e.event_key) known,
  (SELECT count(*) FROM word_meta WHERE mastery>=4) mastered,
  (SELECT count(*) FROM word_ability WHERE due>0 AND due<=unixepoch() AND ability IN ('meaning_en_zh','meaning_zh_en','context')) due`+where),
  query('SELECT game,count(*) n,sum(ok) good,sum(ok AND NOT assisted) solo,sum(seconds) seconds,sum(assisted) assists FROM game_attempts WHERE day>=? GROUP BY game'),
  query('SELECT ability,count(*) n,sum(ok) good,count(e.event_key) known,sum(CASE WHEN e.event_key IS NOT NULL THEN solo END) independent'+where+' GROUP BY ability ORDER BY avg(ok),n DESC'),
  query('SELECT entry_id id,sum(CASE WHEN e.event_key IS NULL THEN 1-ok ELSE 1-solo END) misses'+where+' GROUP BY entry_id HAVING misses>0 ORDER BY misses DESC LIMIT 30'),
  query(`WITH per_word AS (
   SELECT word_id,day,max(received) last FROM game_attempts WHERE day>=? GROUP BY word_id,day
  ), next_day AS (
   SELECT p.word_id,p.day,(SELECT w.solo FROM word_events w JOIN event_evidence e USING(event_key)
     WHERE w.word_id=p.word_id AND w.day=date(p.day,'+1 day') AND w.ability IN ('meaning_en_zh','meaning_zh_en','context')
     AND e.retry=0 ORDER BY w.at,w.seq LIMIT 1) AS recalled FROM per_word p
  ) SELECT count(recalled) n,sum(recalled) good FROM next_day`),
  db.prepare("SELECT max(0,cast(julianday(date(due,'unixepoch','+8 hours'))-julianday(date('now','+8 hours')) AS INTEGER)) d,count(*) n,count(DISTINCT word_id) words FROM word_ability WHERE due>0 AND due<unixepoch(date('now','+8 hours','+30 days'),'-8 hours') GROUP BY d ORDER BY d"),
  db.prepare("SELECT mastery,count(*) n FROM word_book WHERE seen=1 GROUP BY mastery")
  ])
 return {start,days,forecast:forecast.results,levels:levels.results,followup:followup.results[0],daily:daily.results,stats:stats.results[0],games:games.results,skills:skills.results,weak:weak.results}
}

// Fixed, aggregate-only query. No API token, dataset identifier or SQL accepted from clients.
const snapshots=new Map()
export async function remoteUsage(env,days){
 if(env.ANALYTICS_READ!=='true')return {status:'disabled'}
 const {AE_ACCOUNT:account,AE_DATASET:dataset,AE_TOKEN:token}=env
 if(!/^[a-f0-9]{32}$/.test(account||'')||!/^atlas_(qa|prod)_[a-z0-9_]+$/.test(dataset||'')||
   !dataset.startsWith('atlas_'+env.AE_STAGE+'_')||!token||![7,28,90].includes(days))return {status:'unconfigured'}
  const key=account+'/'+dataset+'/'+days
  const hit=snapshots.get(key)
  if(hit?.until>Date.now())return hit.value
  const value=(async()=>{
   try{
    // Workers 运行时只支持 follow/manual（error 需要额外兼容标记），手动模式同样能拦住重定向。
    const ask=(sql)=>fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/analytics_engine/sql',{
     method:'POST',redirect:'manual',signal:AbortSignal.timeout(4000),headers:{Authorization:'Bearer '+token},body:sql
    }).then(r=>r.ok?r.json():r.text().then(t=>Promise.reject(Error('AE HTTP '+r.status+' '+String(t).replace(/\s+/g,' ').slice(0,120)))))
    const where=`WHERE timestamp >= NOW() - INTERVAL '${days}' DAY`
    const [usage,pace,ability,exam,ai,game,action]=await Promise.all([
     ask(`SELECT blob2 AS kind, SUM(_sample_interval * double1) AS events FROM ${dataset} ${where} AND blob1='v1' GROUP BY blob2 LIMIT 12 FORMAT JSON`),
     ask(`SELECT blob2 AS s, blob3 AS type, blob4 AS status, SUM(_sample_interval * double1) AS n, SUM(_sample_interval * double2) AS good, SUM(_sample_interval * double3) AS seconds, SUM(_sample_interval * double4) AS pts, SUM(_sample_interval * double5) AS possible, SUM(_sample_interval * double6) AS guessed, SUM(_sample_interval * double7) AS unknown FROM ${dataset} ${where} AND blob1='v2' GROUP BY blob2,blob3,blob4 LIMIT 60 FORMAT JSON`),
     ask(`SELECT blob2 AS a, SUM(_sample_interval * double1) AS n, SUM(_sample_interval * double2) AS ok, SUM(_sample_interval * double3) AS solo, SUM(_sample_interval * double4) AS seconds, SUM(_sample_interval * double5) AS retry, SUM(_sample_interval * double6) AS helped, SUM(_sample_interval * double7) AS guessed FROM ${dataset} ${where} AND blob1='v3' GROUP BY blob2 LIMIT 20 FORMAT JSON`),
     ask(`SELECT blob2 AS s, SUM(_sample_interval * double2) AS score, SUM(_sample_interval * double3) AS total, SUM(_sample_interval * double1) AS papers, SUM(_sample_interval * double4) AS questions, SUM(_sample_interval * double5) AS doubts, SUM(_sample_interval * double6) AS seconds FROM ${dataset} ${where} AND blob1='v4' GROUP BY blob2 LIMIT 20 FORMAT JSON`),
     ask(`SELECT blob2 AS task, blob4 AS outcome, SUM(_sample_interval * double1) AS n, SUM(_sample_interval * double2) AS ms FROM ${dataset} ${where} AND blob1='v5' GROUP BY blob2,blob4 LIMIT 20 FORMAT JSON`),
     ask(`SELECT blob2 AS game, SUM(_sample_interval * double1) AS n, SUM(_sample_interval * double2) AS ok, SUM(_sample_interval * double3) AS assisted, SUM(_sample_interval * double4) AS seconds FROM ${dataset} ${where} AND blob1='v6' GROUP BY blob2 LIMIT 20 FORMAT JSON`),
     ask(`SELECT blob2 AS s, blob3 AS type, SUM(_sample_interval * double1) AS n, SUM(_sample_interval * double2) AS actions, SUM(_sample_interval * double3) AS edits, SUM(_sample_interval * double4) AS flags, SUM(_sample_interval * double5) AS jumps, SUM(_sample_interval * double6) AS scratch, SUM(_sample_interval * double7) AS scratchMs, SUM(_sample_interval * double8) AS math, SUM(_sample_interval * double9) AS mathMs FROM ${dataset} ${where} AND blob1='v7' GROUP BY blob2,blob3 LIMIT 40 FORMAT JSON`)
    ])
    const num=n=>Math.round(Number(n)||0)
    return {status:'sampled',version:VERSION,
     rows:(usage.data||[]).map(x=>({kind:String(x.kind),events:num(x.events)})),
     pace:(pace.data||[]).map(x=>({s:String(x.s||''),type:String(x.type||''),status:String(x.status||''),n:num(x.n),good:num(x.good),seconds:num(x.seconds),pts:num(x.pts),possible:num(x.possible),guessed:num(x.guessed),unknown:num(x.unknown)})),
     abilities:(ability.data||[]).map(x=>({a:String(x.a||''),n:num(x.n),ok:num(x.ok),solo:num(x.solo),seconds:num(x.seconds),retry:num(x.retry),helped:num(x.helped),guessed:num(x.guessed)})),
     exams:(exam.data||[]).map(x=>({s:String(x.s||''),papers:num(x.papers),score:num(x.score),total:num(x.total),questions:num(x.questions),doubts:num(x.doubts),seconds:num(x.seconds)})),
     ai:(ai.data||[]).map(x=>({task:String(x.task||''),outcome:String(x.outcome||''),n:num(x.n),ms:num(x.ms)})),
     games:(game.data||[]).map(x=>({game:String(x.game||''),n:num(x.n),ok:num(x.ok),assisted:num(x.assisted),seconds:num(x.seconds)})),
     actions:(action.data||[]).map(x=>({s:String(x.s||''),type:String(x.type||''),n:num(x.n),actions:num(x.actions),edits:num(x.edits),flags:num(x.flags),jumps:num(x.jumps),scratch:num(x.scratch),scratchMs:num(x.scratchMs),math:num(x.math),mathMs:num(x.mathMs)}))}
   }catch(e){
    const text=String(e?.message||e)
    const timeout=e?.name==='TimeoutError'||/abort|timeout/i.test(text)
    return {status:'unavailable',reason:timeout?'timeout':/HTTP 403/.test(text)?'denied':/HTTP/.test(text)?'http':'query',detail:text.replace(/\s+/g,' ').slice(0,140)}
   }
  })()
  // 失败结果不入缓存，重试会真正重新查询；成功结果缓存 15 分钟。
  const tracked=value.then(v=>{if(v.status!=='sampled')snapshots.delete(key);return v})
  snapshots.set(key,{until:Date.now()+900000,value:tracked})
  return tracked
}
