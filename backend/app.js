import {speechRoute} from './ai/speech.js'
import {scopeOf,evidence} from './learning/scope.js'
// Study Atlas · Cloudflare Pages Functions (advanced mode)
import {emit,emitExamPace,emitStudyAbilities,emitExamSummary,emitExamActions,emitAI,emitGame,overview,remoteUsage} from './learning/analytics.js'
import {processLearningBatch} from './learning/engine.js'
import {ABILITIES} from './learning/abilities.js'
import {ABILITY_LEVEL_LABELS} from './learning/mastery.js'
import {formsFor} from './learning/forms.js'
import {buildDailyPlan} from './learning/plan.js'
import {getAIStatus,loadAIConfig,runAITask,updateAIConfig} from './ai/service.js'
import {deleteProvider,listProviderModels,listProviders,saveProvider,setDefaultProvider,testProvider} from './ai/providers.js'
import {REASON_LABELS} from './learning/reason.js'
import {pluginManifest} from './learning/plugins.js'
import {composeCourse} from './learning/course.js'
import {deterministicScenePlan,sceneManifest,validateScenePlan,SCENE_TEMPLATES} from './learning/scenes.js'
import {LESSON_PLUGINS} from './learning/plugins.js'
import {PHONICS_FIELDS,auditRows,knownAudio,learnerMapPayload,legacySegments,normalizeWord,searchPhonics,validateSegments,verifyGate} from './learning/phonics.js'
import {sameAnswer} from './math/answer.js'
const rates = new Map();
function allow(ip) {
  const now = Date.now();
  let r = rates.get(ip);
  if (!r || now-r.start >= 60000) {
    if (rates.size >= 5000) rates.delete(rates.keys().next().value);
    rates.set(ip, r = {start:now, count:0});
  }
  return ++r.count <= 60;
}
async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
}
function check(ok, msg='提交格式有误', status=400, code) {
  if (!ok) throw {status,msg,...(code?{code}:{})};
}
function json(value, fallback = {}) {
  try { return value ? JSON.parse(value) : fallback } catch { return fallback }
}
const ABILITY_COLUMNS=['n','good','errors','first_result','solo','streak','best_streak','last_at','last_solo_at','last_round','weak','lapses','due','mastered','difficulty','stability','retrievability','fsrs_state','reps','scheduled_days','learning_steps','last_review','error_types','bad_positions','solo_days','last_solo_day','context_solos','solo_contexts','legacy','legacy_merged']
function abilityUpsert(table,idColumn){
  const sets=ABILITY_COLUMNS.map(c=>c+'=excluded.'+c).join(',')
  return `INSERT INTO ${table}(${idColumn},ability,form,${ABILITY_COLUMNS.join(',')}) SELECT value->>'${idColumn}',value->>'ability',coalesce(value->>'form',''),${ABILITY_COLUMNS.map(c=>`value->>'${c}'`).join(',')} FROM json_each(?) WHERE true ON CONFLICT(${idColumn},ability,form) DO UPDATE SET ${sets},updated=CURRENT_TIMESTAMP`
}
const EVENT_COLUMNS=['event_key','batch','session_id','round_id','entry_type','entry_id','word_id','ability','kind','form','fresh','day','at','ok','solo','reason','stage','question_id','context_id','input_len','seconds','duration_ms','gap_seconds','error_type','bad_positions','mastery_before','mastery_after','client_reason','source','phonics_phoneme','phonics_letters','phonics_start','phonics_direction']
const PHONICS_EVENT_COLUMNS=new Set(['phonics_phoneme','phonics_letters','phonics_start','phonics_direction'])
function eventInsert(columns=EVENT_COLUMNS){
  return `INSERT INTO word_events(${columns.join(',')}) SELECT ${columns.map(c=>`value->>'${c}'`).join(',')} FROM json_each(?)`
}
const tables=['subjects','points','attempts','responses','tasks','audit','system_meta','doubts','vocabulary','exam_clock','exam_plans','exam_pin','learning_batches','day_marks','lesson_notes','word_path','study_receipt','papers','reviews','corrections','word_ability','word_meta','word_events','learning_sessions','learner_settings','phrases','phrase_ability','word_forms','word_contexts','vocabulary_occurrences','event_evidence','game_attempts','repair_events','response_clock','exam_actions'];
export default {
 async fetch(req,env) {
  const url=new URL(req.url),origin=req.headers.get('Origin');let path=url.pathname.slice(5);
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const reply=(obj,status=200)=>Response.json(obj,{status,headers});
  const db=env.DB, stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
    const first=(...args)=>stmt(...args).first(), all=async(...args)=>(await stmt(...args).all()).results;
    let eventColsPromise
    const eventColumns=()=>eventColsPromise||(eventColsPromise=all('PRAGMA table_info(word_events)').then(rows=>{
      const have=new Set(rows.map(x=>x.name))
      return EVENT_COLUMNS.filter(c=>!PHONICS_EVENT_COLUMNS.has(c)||have.has(c))
    }).catch(()=>EVENT_COLUMNS.filter(c=>!PHONICS_EVENT_COLUMNS.has(c))))
  const hasPhonics=async()=>!!(await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='phonics_segments'"));
  const phonicsRowsFor=async(words)=>{
    const keys=[...new Set((words||[]).map(normalizeWord).filter(Boolean))].slice(0,200);
    if(!keys.length)return [];
    return all('SELECT * FROM phonics_segments WHERE word IN(SELECT value FROM json_each(?)) ORDER BY word,start',JSON.stringify(keys));
  };
  try {
    if(origin && origin!==url.origin) {
      check((env.ORIGIN||'').split(',').map(s=>s.trim()).includes(origin),'来源未授权',403);
      Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'86400'});
    }
    if(req.method==='OPTIONS') return reply({});
    check(allow(req.headers.get('CF-Connecting-IP')||'local'),'请求频繁，请稍后重试',429);
    if(url.pathname==='/'||url.pathname==='/api/health') return reply({service:'study-atlas-api',version:'1.0',api:1,release:'10.3.0'});
    check(url.pathname.startsWith('/api/'),'接口不存在',404);
    const post=req.method==='POST';
    check(post||req.method==='GET','方法无效',405);
    const auth=req.headers.get('Authorization')||'';
    const isAI=path.startsWith('ai/');let seed,owner;
    if(isAI){
      check(/^Bearer sai_[a-f0-9]{64}$/.test(auth),'需要独立的 AI 密钥',401);
      const access=await first('SELECT digest FROM atlas_ai_access WHERE singleton=1');
      check(access && await hash(auth.slice(7))===access.digest,'AI 密钥无效或已撤销',401);
      path=path.slice(3);
      const routes=post?['words','publish','subject','category','regrade']:['brief','review-slice','folio','insights','calendar','skills','words','check','subjects','context','papers','paper','attempts','answers','report','shelf','catalog','mistakes','point'];
      check(routes.includes(path),'此操作不向 AI 开放',403);
    }else{
    check(/^Bearer sy1_[a-f0-9]{64}$/.test(auth),'请检查拾页 Token',401);
    const key=auth.slice(7);seed=await hash(env.TOKEN||'');
    check(/^sy1_[a-f0-9]{64}$/.test(env.TOKEN||''),'请配置 TOKEN',503);
    owner=await first('SELECT digest FROM owner_auth WHERE singleton=1');
    // Rotations apply only to the current deployment token.
    const active=owner?.digest.startsWith(seed+'.')?owner.digest.slice(65):seed;
    check(await hash(key)===active,'Token 已失效，请重新绑定',401);
    }
    if(path==='check')return reply({version:(await first('SELECT version FROM system_meta')).version});
    let data;
    if(post){
      check(req.headers.get('content-type')?.startsWith('application/json'));
      const max=!isAI&&path==='speech/play'?10032768:isAI&&path==='publish'?524288:path==='attempt'?2097152:131072;check(Number(req.headers.get('content-length')??0)<=max,'请求体过大',413);
      const bytes=await req.arrayBuffer();check(bytes.byteLength<=max,'请求体过大',413);try {data=JSON.parse(new TextDecoder().decode(bytes))}catch{check(false)}
      check(data && typeof data==='object');
    }
    if(post && path==='rotate'){
      const next='sy1_'+(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const r=await stmt("INSERT INTO owner_auth(singleton,digest) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET digest=excluded.digest,updated=CURRENT_TIMESTAMP WHERE digest=?",seed+'.'+await hash(next),owner?.digest||'').run();
      check(r.meta.changes===1,'Token 已更新',409);
      return reply({key:next});
    }
    if(path==='lesson/assets'&&!post&&!isAI){
      if(!await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_svg'"))return reply({assets:[]})
      const {results}=await stmt("SELECT asset,svg,rev FROM lesson_svg WHERE length(svg)<50000 ORDER BY asset LIMIT 64").all()
      return reply({assets:results})
    }
    if(path==='lesson/assets'&&post&&!isAI){
      const list=Array.isArray(data.assets)?data.assets:[data]
      check(list.length>=1&&list.length<=64,'素材数量无效')
      for(const item of list){
        check(item&&typeof item.asset==='string'&&/^[a-z][a-z0-9_-]{0,48}$/.test(item.asset),'素材名称无效')
        check(typeof item.svg==='string'&&item.svg.length>20&&item.svg.length<50000&&/^<svg[\s>]/i.test(item.svg),'SVG 格式无效')
        check(!/<\/?script|on[a-z]+\s*=|javascript:|<foreignObject/i.test(item.svg),'SVG 含有不安全内容')
      }
      await db.batch(list.map(item=>stmt('INSERT INTO lesson_svg(asset,svg,rev) VALUES(?,?,1) ON CONFLICT(asset) DO UPDATE SET svg=excluded.svg,rev=lesson_svg.rev+1',item.asset,item.svg)))
      return reply({ok:true,assets:await all('SELECT asset,rev FROM lesson_svg WHERE asset IN(SELECT value FROM json_each(?))',JSON.stringify(list.map(x=>x.asset)))})
    }
    if(!isAI&&['speech/config','speech/play'].includes(path))return speechRoute(db,env,path,post,data,reply)
    if(path==='ai-service/status'&&!post)return reply(await getAIStatus({db,env}))
    if(path==='ai-service/config'&&!post){      return reply({config:await loadAIConfig(db),scope:'app'})
    }
    if(path==='ai-service/config'&&post&&!isAI){      try{return reply({ok:true,config:await updateAIConfig({db,env,data})})}
      catch(e){check(false,e.message,e.status||400)}
    }
    async function activeLessonCatalog(){
      const exists=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_catalog'")
      const rows=exists?await all('SELECT id,kind,enabled FROM lesson_catalog'):[]
      const enabled=(kind,id)=>!rows.some(row=>row.kind===kind&&row.id===id&&!row.enabled)
      const plugins=pluginManifest().filter(x=>enabled('plugin',x.id))
      const templates=sceneManifest().filter(x=>enabled('scene',x.id)).map(x=>({...x,plugins:x.plugins.filter(id=>enabled('plugin',id))}))
      return {templates,plugins}
    }
    if(path==='ai-service/task'&&post&&!isAI){
      try{
        const started=Date.now();
        let taskInput=data.input;
        if(['story','scene'].includes(data.task)){
          const requested=Array.isArray(data.input?.words)?data.input.words.slice(0,10):[]
          const terms=[...new Set(requested.map(x=>String(x?.word||'').toLowerCase()))]
          const rows=await all('SELECT word,meaning,seen FROM word_book WHERE lower(word) IN(SELECT value FROM json_each(?))',JSON.stringify(terms))
          const rules=await first("SELECT 1 FROM sqlite_master WHERE name='lesson_knowledge'")?await all("SELECT kind,key,status FROM lesson_knowledge"):[]
          const scope=scopeOf(rules,rows.filter(x=>x.seen).map(x=>x.word),terms)
          const words=terms.flatMap(word=>{
            const row=rows.find(x=>x.word.toLowerCase()===word)
            return !row||scope.deny.includes('word:'+word)?[]:[{word,history:!!row.seen,zh:row.meaning.slice(0,80),miss:requested.some(x=>x?.word===word&&x.miss)}]
          })
          if(!words.length)return reply({result:null,reason:'没有允许使用的词'})
          taskInput={...data.input,strict:true,words,structures:scope.test.filter(x=>/^(grammar|phrase):/.test(x)).slice(0,12),blocked:scope.deny.filter(x=>x.startsWith('word:')).map(x=>x.slice(5))}
        }
        if(data.task==='story'){
          const {templates,plugins}=await activeLessonCatalog()
          if(!templates.some(x=>x.id==='story-node')||!['talk','tiles'].every(id=>plugins.some(x=>x.id===id)))
            return reply({result:null,reason:'故事或词块插件已停用'})
        }
        if(data.task==='scene'){
          const catalog=await activeLessonCatalog()
          const supports=(kind,id)=>!Array.isArray(data.input?.[kind])||data.input[kind].some(x=>x?.id===id)
          const plugins=catalog.plugins.filter(x=>supports('plugins',x.id))
          const templates=catalog.templates.filter(x=>supports('templates',x.id)).map(x=>({...x,plugins:x.plugins.filter(id=>plugins.some(p=>p.id===id))})).filter(x=>x.plugins.length)
          if(!templates.length)return reply({result:null,reason:'无可用练习模板'})
          const requestedWords=taskInput.words;
          const requestedAssets=Array.isArray(data.input?.assets)?data.input.assets.slice(0,64):[];
          const words=requestedWords.length?await all('SELECT word,meaning FROM word_book WHERE lower(word) IN(SELECT lower(value->>\'word\') FROM json_each(?))',JSON.stringify(requestedWords)):[];
          const ids=requestedAssets.map(x=>typeof x==='string'?x:x?.asset)
          const assets=ids.length&&await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_svg'")?await all('SELECT asset FROM lesson_svg WHERE asset IN(SELECT value FROM json_each(?))',JSON.stringify(ids)):[]
          taskInput={words:words.map(x=>({word:x.word,zh:x.meaning,miss:requestedWords.some(w=>w.word.toLowerCase()===x.word.toLowerCase()&&w.miss)})),templates,plugins,assets}
        }
        const result=await runAITask({db,env,task:data.task,input:taskInput,requestId:data.requestId});
        emit(env,result.degraded?'ai_degraded':result.cached?'ai_cache':'ai');emitAI(env,{task:data.task,model:result.model||'',outcome:result.degraded?'degraded':result.cached?'cached':'ok',ms:Date.now()-started});return reply(result)
      }
      catch(e){check(false,e.message,e.status||500)}
    }
    const param=k=>url.searchParams.get(k), off=Number(param('offset')||0);
    check(Number.isSafeInteger(off)&&off>=0);
    if(path==='brief'&&!post){
      const s=param('s')
      if(!s)return reply({subjects:await all('SELECT s,name FROM subjects ORDER BY s')})
      const x=await first('SELECT * FROM v_tutor7 WHERE s=?',s)
      check(x,'学科不存在',404)
      for(const k of ['recent','focus','pending','repairs','week','due','games']){
        if(x[k]==null)delete x[k];else x[k]=JSON.parse(x[k])
      }
      const rev=(await hash(JSON.stringify(x))).slice(0,24)
      if(param('rev')===rev)return reply({s,rev,unchanged:true})
      return reply({...x,rev})
    }
    if(path==='review-slice'&&!post){
      const s=param('s'),id=param('id'),k=param('k')||'',i=param('i')
      check(s,'需要学科代码')
      const args=[s],filters=['s=?']
      if(param('days')){
        const days=+param('days');check([7,28,90].includes(days))
        filters.push("date(created,'+8 hours')>=?");args.push(new Date(Date.now()+28800000-(days-1)*86400000).toISOString().slice(0,10))
      }
      if(id){filters.push('id=?');args.push(id)}
      if(i!==null&&i!==undefined&&i!==''){
        check(id&&Number.isInteger(+i)&&+i>=0)
        filters.push('i=?');args.push(+i)
      }else filters.push("(earned=0 OR c='guessed')")
      if(k){filters.push("EXISTS(SELECT 1 FROM json_each(question,'$.tags') WHERE value=?)");args.push(k)}
      const process=param('process')==='1'
      const fields=isAI?"id,i,p,v,q,c,earned,chosen,substr(question->>'stem',1,180) stem,question->'$.tags' tags,question->'$.a' answer":"id,i,p,v,q,c,earned,chosen,pair,created,question,json_extract(groups_md,'$.'||json_quote(json_extract(question,'$.g'))) material"
      const size=isAI?6:10
      const processFields=process?`,(SELECT seconds FROM response_clock r WHERE r.id=d.id AND r.i=d.i) AS seconds,
        (SELECT min(at) FROM exam_actions r WHERE r.id=d.id AND r.i=d.i AND kind IN ('首次选择','首次输入')) AS firstAnswer,
        (SELECT sum(kind='改选') FROM exam_actions r WHERE r.id=d.id AND r.i=d.i) AS revisions,
        (SELECT sum(ms) FROM exam_actions r WHERE r.id=d.id AND r.i=d.i AND kind IN ('数学键盘','草稿纸')) AS toolMs`:''
      const rows=await all('SELECT '+fields+processFields+' FROM v_ai_attempt_details d WHERE '+filters.join(' AND ')+' ORDER BY seq DESC,i LIMIT ? OFFSET ?',...args,size+1,off)
      return reply({rows:rows.slice(0,size),next:rows.length>size?off+size:null})
    }
    if(!isAI&&path==='repair'&&post){
      const {nonce,id,i,ok,assisted}=data
      check(typeof nonce==='string'&&/^[a-f0-9-]{36}$/.test(nonce)&&typeof id==='string'&&Number.isInteger(i)&&typeof ok==='boolean'&&typeof assisted==='boolean')
      await stmt('INSERT OR IGNORE INTO repair_events(nonce,attempt,idx,revision,ok,assisted) SELECT ?,id,i,revision,?,? FROM grades WHERE id=? AND i=?',nonce,+ok,+assisted,id,i).run()
      check(await first('SELECT 1 FROM repair_events WHERE nonce=? AND attempt=? AND idx=? AND ok=? AND assisted=?',nonce,id,i,+ok,+assisted),'请刷新原卷后重试',409)
      return reply({ok:true})
    }
    if(!isAI&&path==='ai-ledger'&&!post){
      return reply({rows:await all(`SELECT r.task,r.updated,r.status,r.error,r.model,r.spent,u.neurons,u.input_tokens,u.output_tokens,c.currency,c.cost FROM ai_requests r LEFT JOIN ai_usage u USING(request_key) LEFT JOIN ai_cost_usage c USING(request_key) ORDER BY r.updated DESC LIMIT 16`),analytics:!!env.ANALYTICS&&env.ANALYTICS_ENABLED==='true',read:env.ANALYTICS_READ==='true'})
    }
    if(!isAI&&path==='practice-pool'&&!post){
      const rows=await all(`SELECT b.id,b.word,b.meaning,b.example,b.seen,b.mastery,b.due,coalesce(m.misses,0) misses FROM word_book b LEFT JOIN
       (SELECT entry_id,sum(CASE WHEN e.event_key IS NULL THEN 1-ok ELSE 1-solo END) misses
        FROM word_events w LEFT JOIN event_evidence e USING(event_key)
        WHERE w.entry_type='word' AND w.kind!='初识' AND w.day>=date('now','+8 hours','-27 days') GROUP BY entry_id) m ON m.entry_id=b.id
       WHERE b.seen=1 ORDER BY b.seq DESC LIMIT 501 OFFSET ?`,off)
      return reply({rows:rows.slice(0,500),next:rows.length>500?off+500:null})
    }
    if(!isAI&&path==='exam-map'&&!post){
      const s=param('s')||'',days=Number(param('days')||28)
      check([7,28,90].includes(days))
      const start=new Date(Date.now()+28800000-(days-1)*86400000).toISOString().slice(0,10)
      const filter=" WHERE date(created,'+8 hours')>=? AND (?='' OR s=?)"
      const range=(sql,end)=>stmt(sql+filter+end,start,s,s)
      const stats="count(*) n,sum(earned>0) good,sum(c='unmarked' AND earned>0) solo,sum(c='guessed') guessed,sum(c='unknown') unsure,sum(c='unmarked' AND chosen='[]') missed"
      const result=await db.batch([
        range('SELECT s,'+stats+' FROM grades',' GROUP BY s ORDER BY n DESC'),
        range("SELECT question->>'t' kind,"+stats+' FROM v_ai_attempt_details',' GROUP BY kind'),
        range("SELECT s,k,sum(n) n,sum(good) good,sum(guesses) guesses,sum(unknowns) unsure FROM evidence",' GROUP BY s,k HAVING sum(n-good+guesses)>0 ORDER BY sum(n-good+guesses) DESC LIMIT 12'),
        range('SELECT s,id,p,title,n,good,score,total,seconds,created FROM history',' ORDER BY seq DESC LIMIT 10'),
        range('SELECT count(*) n,sum(ok AND NOT assisted) solo FROM (SELECT r.created,r.ok,r.assisted,g.s FROM repair_events r JOIN grades g ON r.attempt=g.id AND r.idx=g.i AND g.revision=r.revision)',''),
        range("SELECT date(created,'+8 hours') day,sum(seconds) seconds,sum(n) n,sum(good) good FROM history",' GROUP BY day ORDER BY day')
      ])
      const [subjects,types,topics,recent,repairs,daily]=result.map(r=>r.results)
      return reply({start,subjects,types,topics,recent,repairs:repairs[0],daily})
    }

    if(path==='ai-service/providers'&&!post){
      const config=await loadAIConfig(db)
      return reply({providers:await listProviders(db,config.defaultProviderId),defaultProviderId:config.defaultProviderId})
    }
    if(path==='ai-service/providers'&&post&&!isAI){
      try{return reply({ok:true,provider:await saveProvider({db,env,data})})}
      catch(e){check(false,e.message,e.status||400)}
    }
    if(path==='ai-service/providers/delete'&&post&&!isAI){
      try{return reply({ok:true,...await deleteProvider(db,data.id)})}
      catch(e){check(false,e.message,e.status||400)}
    }
    if(path==='ai-service/providers/test'&&post&&!isAI){
      try{return reply(await testProvider({db,env,config:await loadAIConfig(db),id:data.id||''}))}
      catch(e){check(false,e.message,e.status||502)}
    }
    if(path==='ai-service/providers/models'&&!post){
      try{return reply(await listProviderModels({db,env,config:await loadAIConfig(db),id:param('id')||''}))}
      catch(e){check(false,e.message,e.status||502)}
    }
    if(path==='ai-service/providers/default'&&post&&!isAI){
      try{return reply({ok:true,config:await setDefaultProvider({db,env,config:await loadAIConfig(db),id:data.id||''})})}
      catch(e){check(false,e.message,e.status||400)}
    }
    if(!isAI&&path==='ai-key'){
      if(!post)return reply(await first('SELECT created FROM atlas_ai_access WHERE singleton=1')||{created:null});
      if(data.action==='revoke'){
        await stmt('DELETE FROM atlas_ai_access WHERE singleton=1').run();
        return reply({revoked:true});
      }
      check(data.action==='generate');
      const value='sai_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
      await stmt('INSERT INTO atlas_ai_access(singleton,digest) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET digest=excluded.digest,created=CURRENT_TIMESTAMP',await hash(value)).run();
      return reply({key:value});
    }
    const current=cnDay()
    const validDate=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
    const realDay=d=>validDate(d)&&d<=current
    const record=(batch,kind,events)=>stmt("INSERT INTO learning_batches(batch,kind,events) VALUES(?,?,?)",batch,kind,JSON.stringify(events))
    const goals='SELECT e.*,p.id IS NOT NULL pinned FROM exam_plans e LEFT JOIN exam_pin p USING(id) ORDER BY pinned DESC,day,title'
    if(path==='folio'&&!post){
      const mode=param('mode')||'mix',size=Number(param('size')||8)
      check(Number.isInteger(size)&&size>=1&&size<=40)
      const filters={mix:'1',fresh:'NOT seen',due:'seen AND due<=unixepoch()',weak:"EXISTS(SELECT 1 FROM word_ability a WHERE a.word_id=word_book.id AND a.weak=1)",all:'1',studied:'seen'}
      check(Object.hasOwn(filters,mode))
      const order=param('order')==='az'?'word':param('order')==='old'?'seq':'added DESC,CASE WHEN added IS NULL THEN -seq ELSE seq END'
      const summary=await first(`SELECT count(*) total,count(*) FILTER(WHERE NOT seen) fresh,count(*) FILTER(WHERE seen AND due<=unixepoch()) due,count(*) FILTER(WHERE ${filters.weak}) weak,count(*) FILTER(WHERE NOT seen AND date(added,'unixepoch','+8 hours')=?) todayNew,(SELECT count(distinct item) FROM study_events WHERE day=? AND kind IN ('初识','拼写','独立回忆','词义认读','听写','听音选词','听音选义','近音词','自然拼读') AND item IN(SELECT id FROM vocabulary)) done FROM word_book`,current,current)
      const masteryRows=await all('SELECT mastery,count(*) n FROM word_book GROUP BY mastery')
      const mastery=Object.fromEntries(masteryRows.map(x=>[String(x.mastery),x.n]))
      if(!param('mode')){const today=await first("SELECT count(distinct entry_id) newDone FROM word_events WHERE fresh=1 AND day=? AND entry_type='word' AND entry_id IN(SELECT id FROM vocabulary)",current);return reply({...summary,mastery,...today,recent:await all('SELECT word FROM word_book WHERE last>0 ORDER BY last DESC LIMIT 5')})}
      const take=(where,by,n)=>all('SELECT * FROM word_book WHERE '+where+' ORDER BY '+by+' LIMIT ? OFFSET ?',n,off)
      let rows
      if(mode==='mix'){
        const n=Math.min(summary.due,Math.max(1,Math.ceil(size*.4)))
        const fresh=await take(filters.fresh,order,size-n)
        rows=[...fresh,...await take(filters.due,'due,errors DESC,seq',size-fresh.length)]
      }else rows=await take(filters[mode],mode==='due'?'due,errors DESC':mode==='weak'?'due,errors DESC,seq':order,size)
      const abilityRows=rows.length?await all('SELECT * FROM word_ability WHERE word_id IN(SELECT value FROM json_each(?))',JSON.stringify(rows.map(r=>r.id))):[]
      const abilityByWord=new Map()
      for(const a of abilityRows){
        if(!abilityByWord.has(a.word_id))abilityByWord.set(a.word_id,{})
        abilityByWord.get(a.word_id)[a.ability]=a
      }
      const pool=isAI?[]:await all('SELECT id,word,meaning FROM vocabulary ORDER BY rowid DESC LIMIT 120')
      return reply({summary:{...summary,mastery},rows:rows.map(w=>({...w,info:json(w.info,{}),state:json(w.state,{}),abilities:abilityByWord.get(w.id)||{}})),pool})
    }
    if(path==='folio'&&post&&!isAI){
      const {batch,events,round,session}=data
      check([batch,round].every(x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x))&&(!session||/^[a-f0-9-]{36}$/.test(session))&&Array.isArray(events)&&events.length&&events.length<=250)
      const digest=await hash(JSON.stringify(data))
      const receipt=()=>first('SELECT digest FROM study_receipt WHERE batch=?',batch)
      const wordIds=[...new Set(events.filter(e=>e.entryType!=='phrase').map(e=>e.id))]
      const phraseIds=[...new Set(events.filter(e=>e.entryType==='phrase').map(e=>e.id))]
      const done4=async(extra={})=>{
        const rows=(await all("SELECT id,tries,rev,state,due,level,streak,errors,recalls,seen,met,mastery FROM word_book WHERE lastBatch=?",batch)).map(w=>({...w,state:json(w.state,{})}))
        const wAbilities=rows.length?await all('SELECT * FROM word_ability WHERE word_id IN(SELECT value FROM json_each(?))',JSON.stringify(rows.map(r=>r.id))):[]
        const byWord=new Map()
        for(const a of wAbilities){if(!byWord.has(a.word_id))byWord.set(a.word_id,{});byWord.get(a.word_id)[a.ability]=a}
        for(const w of rows)w.abilities=byWord.get(w.id)||{}
        let phrases=[]
        if(phraseIds.length){
          phrases=await all('SELECT * FROM phrases WHERE id IN(SELECT value FROM json_each(?))',JSON.stringify(phraseIds))
          const pAbilities=await all('SELECT * FROM phrase_ability WHERE phrase_id IN(SELECT value FROM json_each(?))',JSON.stringify(phraseIds))
          const byPhrase=new Map()
          for(const a of pAbilities){if(!byPhrase.has(a.phrase_id))byPhrase.set(a.phrase_id,{});byPhrase.get(a.phrase_id)[a.ability]=a}
          phrases=phrases.map(p=>({...p,info:json(p.info,{}),examples:json(p.examples,[]),abilities:byPhrase.get(p.id)||{}}))
        }
        return reply({ok:true,rows,phrases,...extra})
      }
      const old=await receipt()
      if(old){check(old.digest===digest,'同步编号冲突',409);return await done4()}
      const words=wordIds.length?await all('SELECT * FROM word_book WHERE id IN(SELECT value FROM json_each(?))',JSON.stringify(wordIds)):[]
      const phrases=phraseIds.length?await all('SELECT * FROM phrases WHERE id IN(SELECT value FROM json_each(?))',JSON.stringify(phraseIds)):[]
      check(words.length===wordIds.length&&phrases.length===phraseIds.length,'词条不存在，请重新加载',409,'ENTRY_MISSING')
      const now=Math.floor(Date.now()/1000)
      const wordMap=new Map(words.map(w=>[w.id,w]))
      const phraseMap=new Map(phrases.map(p=>[p.id,p]))
      const entries=new Map()
      let phonicsMap={}
      if(words.length&&await hasPhonics()){
        const segments=await all("SELECT * FROM phonics_segments WHERE status='verified' AND word IN(SELECT value FROM json_each(?)) ORDER BY word,start",JSON.stringify([...new Set(words.map(w=>normalizeWord(w.word)))]))
        phonicsMap=learnerMapPayload(segments)
      }
      for(const w of words){
        const info=json(w.info,{})
        const mapped=phonicsMap[normalizeWord(w.word)]
        entries.set('word:'+w.id,{entryType:'word',id:w.id,word:w.word,meaning:w.meaning,example:w.example,info,seen:!!w.seen,met:w.met,last:w.last,mastery:Number(w.mastery)||0,level:w.level,rev:w.rev,tries:w.tries,...(mapped&&mapped.length?{phonics:{segments:mapped,status:'verified'}}:{})})
      }
      for(const p of phrases){
        entries.set('phrase:'+p.id,{entryType:'phrase',id:p.id,word:p.text,meaning:p.meaning,example:p.example,info:json(p.info,{}),seen:!!p.seen,met:p.met,last:p.last,mastery:Number(p.mastery)||0,level:0,rev:p.rev,tries:0})
      }
      const wordAbilityRows=wordIds.length?await all('SELECT * FROM word_ability WHERE word_id IN(SELECT value FROM json_each(?))',JSON.stringify(wordIds)):[]
      const phraseAbilityRows=phraseIds.length?await all('SELECT * FROM phrase_ability WHERE phrase_id IN(SELECT value FROM json_each(?))',JSON.stringify(phraseIds)):[]
      const abilities=new Map()
      for(const a of wordAbilityRows)abilities.set('word:'+a.word_id+':'+a.ability+':'+a.form,a)
      for(const a of phraseAbilityRows)abilities.set('phrase:'+a.phrase_id+':'+a.ability+':'+a.form,a)
      for(const e of events){
        const type=e.entryType==='phrase'?'phrase':'word'
        check(typeof e.id==='string'&&typeof e.kind==='string'&&['初识','独立回忆','拼写','听音选词','听音选义','听写','词义认读','自然拼读','英选中','中选英','句中词义','语境'].includes(e.kind),'学习事件格式有误')
        check(realDay(e.day)&&Number.isInteger(e.seconds)&&e.seconds>=0&&e.seconds<=600&&typeof e.input==='string'&&e.input.length<=200,'学习事件格式有误')
        const entry=entries.get(type+':'+e.id)
        check(entry,'词条不存在：'+e.id,409,'ENTRY_MISSING')
        if(type==='word'){
          const w=wordMap.get(e.id)
          check(w&&w.rev===e.rev&&w.tries===e.base,'词库已在其他设备变化，请重新加载',409,'WORD_REV_CONFLICT')
        }else{
          const p=phraseMap.get(e.id)
          check(p&&(e.rev===undefined||p.rev===e.rev),'短语已在其他设备变化，请重新加载',409,'PHRASE_REV_CONFLICT')
        }
      }
      const submittedContexts=events.filter(e=>e.ability==='context'||e.kind==='句中词义')
      if(submittedContexts.length){
        const verified=await all("SELECT id,word_id FROM word_contexts WHERE status='verified' AND id IN(SELECT value FROM json_each(?))",JSON.stringify(submittedContexts.map(e=>e.contextId)))
        for(const e of submittedContexts)if(!verified.some(c=>c.id===e.contextId&&c.word_id===e.id))e.contextId=null
      }
      const prefs=json((await first('SELECT json FROM learner_settings WHERE singleton=1'))?.json,{})
      const result=await processLearningBatch({events:events.map(e=>{
        const at=Math.max(1,Math.min(now,Number(e.at)||now))
        return {...e,at,day:dayAt(at),entryType:e.entryType==='phrase'?'phrase':'word'}
      }),desiredRetention:prefs.desiredRetention,entries,abilities,now,batch,session:session||round,round})
      const wordUpdates=result.updates.filter(u=>u.entryType==='word')
      const phraseUpdates=result.updates.filter(u=>u.entryType==='phrase')
      const wordChanges=wordUpdates.map(u=>{
        const w=wordMap.get(u.id)
        return {id:u.id,rev:w.rev,base:w.tries,met:u.met,last:u.last,mastery:u.mastery,state:u.state,tries:u.legacy.tries,errors:u.legacy.errors,level:u.legacy.level,streak:u.legacy.streak,recalls:u.legacy.recalls,due:u.legacy.due||now+600}
      })
      const phraseChanges=phraseUpdates.map(u=>{
        const p=phraseMap.get(u.id)
        return {id:u.id,rev:p.rev,seen:u.seen,met:u.met,last:u.last,mastery:u.mastery}
      })
      const groups=new Map()
      for(const e of result.logs){
        const kind=e.kind||'词义认读'
        const groupKind=e.entry_type==='phrase'?'短语'+kind:kind
        if(!groups.has(groupKind))groups.set(groupKind,[])
        groups.get(groupKind).push({
          key:e.entry_id,day:e.day,seconds:e.seconds,fresh:e.fresh,ok:e.ok,solo:e.solo,
          reason:e.reason,clientReason:e.client_reason,retry:e.retry,
          receipt:batch,hour:new Date((e.at+28800)*1000).getUTCHours(),
          reasonLabel:REASON_LABELS[e.reason]||e.reason,error:e.error_type,
        })
      }
      const ops=[stmt("INSERT INTO study_receipt VALUES(?,?)",batch,digest)]
      if(submittedContexts.length)ops.push(stmt("UPDATE word_contexts SET last_used=? WHERE id IN(SELECT value FROM json_each(?))",now,JSON.stringify(submittedContexts.map(e=>e.contextId))))
      if(wordChanges.length){
        ops.push(stmt(`WITH edits AS (SELECT value j FROM json_each(?)) UPDATE vocabulary AS v SET tries=j->>'tries',errors=j->>'errors',level=j->>'level',streak=j->>'streak',recalls=j->>'recalls',due=j->>'due',lastBatch=? FROM edits WHERE v.id=j->>'id' AND v.tries=j->>'base' AND coalesce((SELECT rev FROM word_path WHERE id=v.id),0)=j->>'rev'`,JSON.stringify(wordChanges),batch))
      }
      if(wordUpdates.length)ops.push(stmt(abilityUpsert('word_ability','word_id'),JSON.stringify(result.abilityRows.filter(a=>a.word_id))))
      if(wordUpdates.length)ops.push(stmt(`INSERT INTO word_ability(word_id,ability,form,due)
        SELECT j.value->>'id',c.value,'',? FROM json_each(?) j CROSS JOIN json_each('["meaning_en_zh","meaning_zh_en"]') c WHERE true
        ON CONFLICT(word_id,ability,form) DO UPDATE SET due=excluded.due WHERE word_ability.due=0 AND word_ability.n=0`,now+600,JSON.stringify(wordChanges)))
      if(phraseUpdates.length)ops.push(stmt(abilityUpsert('phrase_ability','phrase_id'),JSON.stringify(result.abilityRows.filter(a=>a.phrase_id))))
      if(result.logs.length)ops.push(stmt(eventInsert(await eventColumns()),JSON.stringify(result.logs)))
      const evidence=result.logs.map((log,i)=>{
        const e=events[i]
        check(!e.actionId||/^[a-f0-9-]{36}$/.test(e.actionId),'事件编号错误')
        return [log.event_key,e.actionId||log.event_key,log.retry,+!!e.help,+!!e.guess,e.retry?(e.questionId?2:null):1,now,
          JSON.stringify({masteryVersion:2,questionType:e.kind,firstCorrect:e.retry?null:log.ok,route:data.route==='plan'?'plan':'extra'})]
      })
      ops.push(stmt(`INSERT INTO event_evidence(event_key,action_id,retry,helped,guessed,attempt_index,received_at,extensions)
        SELECT value->>0,value->>1,value->>2,value->>3,value->>4,value->>5,value->>6,value->>7 FROM json_each(?)`,JSON.stringify(evidence)))
      if(wordUpdates.length)ops.push(stmt('INSERT INTO word_meta(word_id,mastery,legacy) SELECT value->>\'id\',value->>\'mastery\',1 FROM json_each(?) WHERE true ON CONFLICT(word_id) DO UPDATE SET mastery=excluded.mastery,updated=CURRENT_TIMESTAMP',JSON.stringify(wordUpdates)))
      for(const [kind,items] of groups)ops.push(record(kind.startsWith('短语')?batch+':phrase:'+kind:kind==='拼写'?batch:'book:'+batch+':'+kind,kind,items))
      if(wordChanges.length)ops.push(stmt(`INSERT INTO word_path(id,met,last,rev,state) SELECT value->>'id',value->>'met',value->>'last',(value->>'rev')+1,value->'state' FROM json_each(?) WHERE true ON CONFLICT(id) DO UPDATE SET met=excluded.met,last=excluded.last,rev=excluded.rev,state=excluded.state`,JSON.stringify(wordChanges)))
      if(phraseChanges.length)ops.push(stmt(`WITH edits AS (SELECT value j FROM json_each(?)) UPDATE phrases SET seen=j->>'seen',met=j->>'met',last=j->>'last',mastery=j->>'mastery',rev=rev+1,updated=CURRENT_TIMESTAMP FROM edits WHERE phrases.id=j->>'id'`,JSON.stringify(phraseChanges)))
      if(session||round)ops.push(stmt(`INSERT INTO learning_sessions(session_id,started_at,ended_at,plan_json,stats_json,rounds) VALUES(?,?,?,?,?,1) ON CONFLICT(session_id) DO UPDATE SET ended_at=excluded.ended_at,stats_json=excluded.stats_json,rounds=rounds+1`,session||round,now,now,JSON.stringify({version:2,dailyNew:prefs.dailyNew??10,minutes:prefs.dailyMinutes??25,route:data.route==="plan"?"plan":"extra",entryIds:[...wordIds,...phraseIds]}),JSON.stringify(result.reasons)))
      try{await db.batch(ops);emit(env,'study',events.length,result.logs.filter(e=>e.solo).length,result.logs.reduce((s,e)=>s+e.seconds,0));emitStudyAbilities(env,result.logs,events)}catch(e){if((await receipt())?.digest!==digest)check(false,'同步未完成，请核对词库版本',409)}
      return await done4({reasons:result.reasons})
    }
    if(path==='solo-audit'&&!post){
      const days=Math.min(90,Math.max(1,Math.floor(Number(param('days')||7)||7)))
      const from=new Date(Date.parse(current)-86400000*(days-1)).toISOString().slice(0,10)
      const reasons=await all(`SELECT coalesce(json_extract(j.value,'$.reason'),'legacy_unknown') reason,coalesce(json_extract(j.value,'$.kind'),'unknown') kind,count(*) n,sum(CASE WHEN CAST(json_extract(j.value,'$.solo') AS INTEGER)=1 THEN 1 ELSE 0 END) solo,sum(CASE WHEN coalesce(json_extract(j.value,'$.clientReason'),'')<>'' AND coalesce(json_extract(j.value,'$.clientReason'),'')<>coalesce(json_extract(j.value,'$.reason'),'legacy_unknown') THEN 1 ELSE 0 END) mismatches FROM learning_batches,json_each(events) j WHERE json_extract(j.value,'$.day')>=? GROUP BY reason,kind ORDER BY n DESC`,from)
      const words=await first('SELECT count(*) total,sum(seen) seen,sum(seen AND due<=unixepoch()) due,sum(CASE WHEN due IS NULL OR due<>due THEN 1 ELSE 0 END) invalidDue FROM word_book')
      const wp=await first('SELECT min(met) minMet,max(met) maxMet,min(last) minLast,max(last) maxLast FROM word_path')
      return reply({days,from,total:reasons.reduce((n,r)=>n+r.n,0),solo:reasons.reduce((n,r)=>n+r.solo,0),reasons,words,path:wp})
    }
    if(path==='lesson/rewards'&&!post){
      const has=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='learner_streak'")
      if(!has)return reply({currentDays:0,bestDays:0,totalDays:0,xp:0,rewards:[],achievements:[]})
      const streak=await first('SELECT * FROM learner_streak WHERE singleton=1')
      const rewards=await all('SELECT day,kind,amount,source FROM learning_rewards ORDER BY day DESC,created DESC LIMIT 100')
      const stats=await first("SELECT count(*) n,sum(ok) good,sum(solo) solo,count(DISTINCT day) days,count(DISTINCT entry_id) words FROM word_events WHERE kind!='初识'")
      const achievements=[
        {id:'first-step',label:'第一步',description:'完成第一次有效练习',unlocked:Number(stats?.n)>0},
        {id:'ten-words',label:'十词启程',description:'练习过 10 个不同单词',unlocked:Number(stats?.words)>=10},
        {id:'seven-days',label:'连续一周',description:'连续学习 7 天',unlocked:Number(streak?.best_days)>=7},
        {id:'hundred-answers',label:'百题磨练',description:'完成 100 次练习',unlocked:Number(stats?.n)>=100},
        {id:'independent-ten',label:'独立回忆',description:'独立答对 10 次',unlocked:Number(stats?.solo)>=10},
      ]
      return reply({currentDays:Number(streak?.current_days)||0,bestDays:Number(streak?.best_days)||0,totalDays:Number(streak?.total_days)||0,xp:Number(streak?.xp)||0,rewards,achievements})
    }
    if(path==='lesson/rewards'&&post&&!isAI){
      const has=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='learner_streak'")
      check(has,'请先执行学习成长迁移',409)
      const day=typeof data.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(data.day)?data.day:current
      const previous=await first('SELECT * FROM learner_streak WHERE singleton=1')
      const source=String(data.source||'lesson').slice(0,60)
      const already=await first('SELECT 1 FROM learning_rewards WHERE day=? AND kind=? AND source=?',day,'study_day',source)
      if(already)return reply({ok:true,currentDays:Number(previous?.current_days)||0,bestDays:Number(previous?.best_days)||0,totalDays:Number(previous?.total_days)||0,xp:Number(previous?.xp)||0,duplicate:true})
      const last=previous?.last_day||''
      const gap=last?Math.round((Date.parse(day)-Date.parse(last))/86400000):null
      check(realDay(day)&&day<=current&&(!last||day>=last),'签到日期无效',409)
      const currentDays=gap===1?Number(previous.current_days||0)+1:gap===0?Number(previous.current_days||0):1
      const xp=Math.max(0,Number(previous?.xp)||0)+10
      await db.batch([
        stmt(`INSERT INTO learner_streak(singleton,last_day,current_days,best_days,total_days,xp) VALUES(1,?,?,?,?,?) ON CONFLICT(singleton) DO UPDATE SET last_day=excluded.last_day,current_days=excluded.current_days,best_days=max(learner_streak.best_days,excluded.best_days),total_days=learner_streak.total_days+(CASE WHEN learner_streak.last_day=excluded.last_day THEN 0 ELSE 1 END),xp=excluded.xp,updated=CURRENT_TIMESTAMP`,day,currentDays,Math.max(Number(previous?.best_days)||0,currentDays),1,xp),
        stmt('INSERT OR IGNORE INTO learning_rewards(day,kind,amount,source) VALUES(?,?,?,?)',day,'study_day',10,source),
      ])
      return reply({ok:true,currentDays,bestDays:Math.max(Number(previous?.best_days)||0,currentDays),totalDays:Number(previous?.total_days||0)+(last===day?0:1),xp})
    }
    if(path==='lesson/phonics'&&!post){
      const exists=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='phonics_patterns'")
      const q=(param('q')||'').trim().toLowerCase()
      const rows=exists?await all(`SELECT * FROM phonics_patterns WHERE status='verified' ${q?'AND (instr(lower(pattern),?)>0 OR instr(lower(phoneme),?)>0 OR instr(lower(label),?)>0)':''} ORDER BY pattern,phoneme LIMIT 100`,...(q?[q,q,q]:[])):[]
      return reply({rows:rows.map(x=>({...x,examples:json(x.examples,[])}))})
    }
    if(path==='lesson/phonics'&&post&&!isAI){
      const list=Array.isArray(data.rows)?data.rows:[data]
      check(list.length>=1&&list.length<=100,'拼读规律数量无效')
      const statuses=new Set(['guided','verified','retired'])
      for(const item of list){
        check(item&&typeof item.pattern==='string'&&/^[A-Za-z]{1,12}$/.test(item.pattern)&&typeof item.phoneme==='string'&&item.phoneme.length>0&&item.phoneme.length<=24&&typeof item.label==='string'&&item.label.length>0&&item.label.length<=160&&statuses.has(item.status),'拼读规律格式有误')
        check(Array.isArray(item.examples)&&item.examples.length<=30&&item.examples.every(x=>typeof x==='string'&&/^[A-Za-z][A-Za-z'-]{0,47}$/.test(x)),'拼读示例格式有误')
      }
      await db.batch(list.map(item=>stmt(`INSERT INTO phonics_patterns(pattern,phoneme,label,examples,mouth,audio,status,source) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(pattern,phoneme) DO UPDATE SET label=excluded.label,examples=excluded.examples,mouth=excluded.mouth,audio=excluded.audio,status=excluded.status,source=excluded.source,updated=CURRENT_TIMESTAMP`,item.pattern.toLowerCase(),item.phoneme,item.label,JSON.stringify(item.examples),String(item.mouth||'').slice(0,240),String(item.audio||'').slice(0,200),item.status,String(item.source||'manual').slice(0,40))))
      return reply({ok:true})
    }
    if(path==='lesson/catalog'&&!post){
      const exists=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_catalog'")
      if(!exists)return reply({rows:[],templates:sceneManifest(),plugins:pluginManifest()})
      const rows=await all('SELECT * FROM lesson_catalog ORDER BY kind,id')
      for(const [kind,items] of [['scene',sceneManifest()],['plugin',pluginManifest()]])for(const {id,label,version,...definition} of items){
        if(!rows.some(x=>x.id===id))rows.push({kind,id,label,version,enabled:1,definition:JSON.stringify(definition)})
      }
      return reply({rows:rows.map(x=>({...x,definition:json(x.definition,{})})),templates:sceneManifest(),plugins:pluginManifest()})
    }
    if(path==='lesson/catalog'&&post&&!isAI){
      const list=Array.isArray(data.rows)?data.rows:[data]
      check(list.length>=1&&list.length<=100,'目录条目数量无效')
      for(const item of list){
        check(item&&['plugin','scene'].includes(item.kind)&&typeof item.id==='string'&&/^[a-z][a-z0-9-]{1,47}$/.test(item.id),'目录条目无效')
        check(Number.isInteger(item.version)&&item.version>0&&item.version<1000&&typeof item.label==='string'&&item.label.length>0&&item.label.length<=100,'目录版本或名称无效')
        check(typeof item.definition==='object'&&!Array.isArray(item.definition),'目录定义无效')
        check(JSON.stringify(item.definition).length<=12000,'目录定义过大')
      }
      await db.batch(list.map(item=>stmt('INSERT INTO lesson_catalog(id,kind,version,label,definition,enabled) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,version=excluded.version,label=excluded.label,definition=excluded.definition,enabled=excluded.enabled,updated=CURRENT_TIMESTAMP',item.id,item.kind,item.version,item.label,JSON.stringify(item.definition),item.enabled===false?0:1)))
      return reply({ok:true})
    }
    if(path==='lesson/scenes'&&!post)return reply(await activeLessonCatalog())
    if(path==='lesson/scene-plan'&&!post){
      const words=await all('SELECT id,word,meaning FROM word_book WHERE seen=1 ORDER BY last DESC,seq LIMIT 20')
      return reply(deterministicScenePlan(words))
    }
    if(path==='lesson/scene-plan'&&post&&!isAI){
      const words=await all('SELECT id,word,meaning FROM word_book WHERE id IN(SELECT value FROM json_each(?))',JSON.stringify(Array.isArray(data.wordIds)?data.wordIds.slice(0,20):[]))
      const assets=await all("SELECT asset FROM lesson_svg WHERE asset IN(SELECT value FROM json_each(?))",JSON.stringify(Array.isArray(data.assetIds)?data.assetIds.slice(0,64):[])).catch(()=>[])
      const {templates,plugins}=await activeLessonCatalog()
      return reply(validateScenePlan(data.plan,{words,assets,templates,plugins}))
    }
    if(path==='lesson/knowledge'&&!post){
      const exists=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_knowledge'")
      return reply({rows:exists?await all('SELECT * FROM lesson_knowledge WHERE status<>\'retired\' ORDER BY kind,key'):[]})
    }
    if(path==='lesson/knowledge'&&post&&!isAI){
      const list=Array.isArray(data.rows)?data.rows:[data]
      check(list.length>=1&&list.length<=100,'知识条目数量无效')
      const allowedKinds=new Set(['word','phrase','grammar','phonics'])
      const allowedStatus=new Set(['guided','verified','retired'])
      for(const item of list){
        check(item&&allowedKinds.has(item.kind)&&allowedStatus.has(item.status)&&typeof item.key==='string'&&item.key.length>0&&item.key.length<=120&&typeof item.label==='string'&&item.label.length>0&&item.label.length<=240,'知识条目格式有误')
      }
      await db.batch(list.map(item=>stmt(`INSERT INTO lesson_knowledge(kind,key,label,status,source,metadata) VALUES(?,?,?,?,?,?) ON CONFLICT(kind,key) DO UPDATE SET label=excluded.label,status=excluded.status,source=excluded.source,metadata=excluded.metadata,updated=CURRENT_TIMESTAMP`,item.kind,item.key,item.label,item.status,String(item.source||'manual').slice(0,40),JSON.stringify(item.metadata&&typeof item.metadata==='object'?item.metadata:{}))))
      return reply({ok:true,rows:await all('SELECT * FROM lesson_knowledge WHERE key IN(SELECT value FROM json_each(?))',JSON.stringify(list.map(x=>x.key)))})
    }
    if(path==='lesson/phonics/audit'&&!post){
      const ready=await hasPhonics()
      if(!ready)return reply({migrated:false,dictionary:PHONICS_FIELDS,rows:[],missing:[],counts:{}})
      const q=(param('q')||'').trim().toLowerCase(),status=param('status')||'',type=param('type')||'word'
      const stored=await all('SELECT * FROM phonics_segments ORDER BY word,start')
      const byWord=new Map()
      for(const row of stored){const key=normalizeWord(row.word);if(!byWord.has(key))byWord.set(key,[]);byWord.get(key).push(row)}
      const sourceRows=await all('SELECT v.word,l.info FROM vocabulary v LEFT JOIN lesson_notes l USING(id) ORDER BY (l.info IS NULL) DESC,v.rowid LIMIT 200')
      const entries=sourceRows.map(w=>{
        const key=normalizeWord(w.word)
        const info=json(w.info,{})
        return {word:key,rows:byWord.get(key)||[],legacy:legacySegments(key,info.parts)}
      })
      const audit=auditRows(entries)
      let rows=audit.rows.map(row=>({...row,mapped:!!(byWord.get(row.word)||[]).length}))
      if(type==='pattern'){
        const patterns=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='phonics_patterns'")
        const list=patterns?await all('SELECT * FROM phonics_patterns ORDER BY pattern,phoneme LIMIT 200'):[]
        rows=list.map(p=>({word:p.pattern,origin:'pattern',status:p.status,verified:p.status==='verified',mapped:true,segments:[],issues:[],audioMissing:knownAudio(p.audio)?[]:[p.phoneme],sourceMissing:p.source?[]:[p.phoneme],pattern:{phoneme:p.phoneme,label:p.label,examples:json(p.examples,[]),mouth:p.mouth,audio:p.audio}}))
      }
      if(q)rows=rows.filter(x=>String(x.word).toLowerCase().includes(q))
      if(status)rows=rows.filter(x=>x.status===status)
      const missing=audit.missing.filter(x=>!q||x.word.includes(q))
      const counts={}
      for(const x of missing)counts[x.code]=Number(counts[x.code]||0)+1
      return reply({migrated:true,dictionary:PHONICS_FIELDS,rows,missing,counts,types:['word','pattern'],statuses:['guided','verified','retired']})
    }
    if(path==='lesson/phonics/audit'&&post&&!isAI){
      check(await hasPhonics(),'请先执行 upgrade-11.2-phonics.sql 建立拼读映射表',409,'PHONICS_MIGRATION')
      const list=Array.isArray(data.rows)?data.rows:[data]
      check(list.length>=1&&list.length<=50,'拼读映射数量无效')
      const touched=[]
      const ops=[]
      for(const item of list){
        const word=normalizeWord(item&&item.word)
        check(/^[a-z][a-z'-]{0,47}$/.test(word)&&Array.isArray(item.segments)&&item.segments.length>=1&&item.segments.length<=13,'拼读映射格式有误')
        const checked=validateSegments(word,item.segments)
        if(!checked.ok){
          const bad=checked.fatal[0]
          throw {status:400,msg:bad.message,code:'PHONICS_'+bad.code,field:bad.field,at:Number.isInteger(bad.at)?bad.at:undefined}
        }
        const verify=item.verify===true||item.segments.some(s=>s&&s.status==='verified')
        if(verify){
          const gate=verifyGate(word,checked.segments)
          if(!gate.ok){
            const bad=gate.blocked[0]
            throw {status:400,msg:bad.message,code:'PHONICS_'+bad.code,field:bad.field,at:Number.isInteger(bad.at)?bad.at:undefined}
          }
        }
        const existing=await all('SELECT status FROM phonics_segments WHERE word=?',word)
        const wasVerified=existing.some(x=>x.status==='verified')
        const status=verify?'verified':wasVerified?'guided':'guided'
        ops.push(stmt('DELETE FROM phonics_segments WHERE word=?',word))
        for(const s of checked.segments){
          ops.push(stmt(`INSERT INTO phonics_segments(word,start,end,letters,phoneme,phonemes,position,audio,accent,silent,status,origin,source,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            word,s.start,s.end,s.letters,s.phoneme,JSON.stringify(s.phonemes),s.position,s.audio,s.accent,s.silent?1:0,status,'manual',s.source,s.note))
        }
        touched.push({word,status})
      }
      await db.batch(ops)
      const rows=await all('SELECT * FROM phonics_segments WHERE word IN(SELECT value FROM json_each(?)) ORDER BY word,start',JSON.stringify(touched.map(x=>x.word)))
      return reply({ok:true,rows:rows.map(x=>({...x,phonemes:json(x.phonemes,[]),audioReady:knownAudio(x.audio)})),touched})
    }
    if(path==='lesson/sounds'&&!post&&!isAI){
      if(!await hasPhonics())return reply({rows:[],migrated:false})
      const offset=Math.max(0,Math.min(1000000,parseInt(param('offset'))||0))
      const term=String(param('q')||'').trim().slice(0,48)
      const mode=['phoneme','letters','word','auto'].includes(param('mode'))?param('mode'):'auto'
      const review=param('review')==='1'
      const words=await all('SELECT id,word,meaning,seen,mastery FROM word_book ORDER BY seen DESC,mastery,word,id LIMIT 5000')
      const keys=words.map(x=>normalizeWord(x.word))
      const segments=keys.length?await all('SELECT * FROM phonics_segments WHERE word IN(SELECT value FROM json_each(?)) ORDER BY word,start',JSON.stringify([...new Set(keys)])):[]
      const byWord=new Map()
      for(const row of segments){
        const key=normalizeWord(row.word)
        if(!byWord.has(key))byWord.set(key,[])
        byWord.get(key).push(row)
      }
      const entries=words.map(w=>({...w,segments:byWord.get(normalizeWord(w.word))||[]}))
      const found=searchPhonics(entries,{term,mode,review})
      const included=found.rows.filter(x=>x.included).map(x=>({
        id:x.id,word:x.word,meaning:x.meaning,mastery:Number(words.find(w=>w.id===x.id)?.mastery)||0,
        seen:true,
        segments:(()=>{const seen=new Set();return x.segments.filter(s=>{const k=s.start+':'+s.end;if(seen.has(k))return false;seen.add(k);return true}).map((s,i)=>({...s,position:i}))})(),
      }))
      const list=included.slice(offset,offset+24)
      const samples=found.rows.filter(x=>!x.included).slice(0,6).map(x=>({
        word:x.word,reasons:x.reasons,
        segments:x.segments.slice(0,3).map(s=>({start:s.start,end:s.end,letters:s.letters,phoneme:s.phoneme})),
      }))
      return reply({migrated:true,more:included.length>offset+24,rows:list,samples,counts:found.counts,mode,review})
    }
    if(path==='lesson/phonics/search'&&!post&&!isAI){
      if(!await hasPhonics())return reply({rows:[],migrated:false})
      const offset=Math.max(0,Math.min(1000000,parseInt(param('offset'))||0))
      const term=String(param('q')||'').trim().slice(0,48)
      const mode=['phoneme','letters','word','auto'].includes(param('mode'))?param('mode'):'auto'
      const review=param('review')==='1'
      const words=await all('SELECT id,word,meaning,seen,mastery FROM word_book ORDER BY seen DESC,mastery,word,id LIMIT 5000')
      const keys=words.map(x=>normalizeWord(x.word))
      const segments=keys.length?await all('SELECT * FROM phonics_segments WHERE word IN(SELECT value FROM json_each(?)) ORDER BY word,start',JSON.stringify([...new Set(keys)])):[]
      const byWord=new Map()
      for(const row of segments){
        const key=normalizeWord(row.word)
        if(!byWord.has(key))byWord.set(key,[])
        byWord.get(key).push(row)
      }
      const found=searchPhonics(words.map(w=>({...w,segments:byWord.get(normalizeWord(w.word))||[]})),{term,mode,review})
      return reply({migrated:true,mode,review,counts:found.counts,more:found.rows.length>offset+24,
        rows:found.rows.slice(offset,offset+24).map(x=>({...x,segments:x.segments.map((s,i)=>({...s,position:s.position??i}))}))})
    }
    if(path==='lesson/phonics/report'&&!post&&!isAI){
      const has=await first("SELECT 1 FROM pragma_table_info('word_events') WHERE name='phonics_phoneme'")
      if(!has)return reply({migrated:false,rows:[],detail:[]})
      const days=Math.max(1,Math.min(365,parseInt(param('days'))||90))
      const start=new Date(Date.now()+28800000-(days-1)*86400000).toISOString().slice(0,10)
      const rows=await all(`SELECT phonics_phoneme phoneme,coalesce(phonics_letters,'') letters,coalesce(phonics_direction,'') direction,
        count(*) n,sum(CASE WHEN coalesce(e.retry,0)=0 THEN 1 ELSE 0 END) first_n,sum(CASE WHEN coalesce(e.retry,0)=0 AND ok=1 THEN 1 ELSE 0 END) first_ok,
        sum(CASE WHEN ok=0 THEN 1 ELSE 0 END) errors,sum(CASE WHEN e.helped=1 THEN 1 ELSE 0 END) helped,
        count(DISTINCT day) days
        FROM word_events w LEFT JOIN event_evidence e USING(event_key)
        WHERE w.ability='phonics' AND w.day>=? AND phonics_phoneme IS NOT NULL
        GROUP BY phonics_phoneme,phonics_letters,phonics_direction ORDER BY n DESC,phoneme LIMIT 200`,start)
      const detail=await all(`SELECT w.entry_id id,v.word,w.phonics_phoneme phoneme,w.phonics_letters letters,w.phonics_direction direction,
        w.ok,coalesce(e.retry,0) retry,w.day,w.kind FROM word_events w LEFT JOIN word_book v ON v.id=w.entry_id
        LEFT JOIN event_evidence e USING(event_key)
        WHERE w.ability='phonics' AND w.day>=? AND w.phonics_phoneme IS NOT NULL
        ORDER BY w.at DESC LIMIT 200`,start)
      return reply({migrated:true,days,start,rows,detail})
    }
    if(path==='lesson/phonics/map'&&!post){
      const ready=await hasPhonics()
      if(!ready)return reply({migrated:false,rows:{}})
      const keys=(param('words')||'').split(',').map(normalizeWord).filter(Boolean).slice(0,24)
      const stored=await phonicsRowsFor(keys)
      const verified=stored.filter(x=>x.status==='verified')
      return reply({migrated:true,rows:learnerMapPayload(verified)})
    }
    if(path==='lesson/course'&&!post){
      const size=Math.max(1,Math.min(100,Number(param('size')||24)||24))
      const rows=await all('SELECT id,word,meaning,seen,mastery FROM word_book ORDER BY CASE WHEN seen THEN 1 ELSE 0 END,seq LIMIT ?',size)
      const recent=await all('SELECT e.entry_id,e.ok,d.retry,v.word FROM word_events e LEFT JOIN event_evidence d USING(event_key) JOIN word_book v ON v.id=e.entry_id WHERE entry_type=\'word\' ORDER BY e.seq DESC LIMIT 100')
      const knowledge=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lesson_knowledge'")
      const verified=knowledge?await all("SELECT key FROM lesson_knowledge WHERE kind='word' AND status='verified'"):[]
      const verifiedWords=new Set(verified.map(x=>String(x.key).toLowerCase()))
      const phonicsTable=await first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='phonics_patterns'")
      const phonics=phonicsTable?await all("SELECT pattern,phoneme,examples FROM phonics_patterns WHERE status='verified' LIMIT 100"):[]
      return reply({...composeCourse({words:rows.map(x=>({...x,known:verifiedWords.has(String(x.word).toLowerCase()),weak:Number(x.mastery||0)<2})),history:recent,max:24}),phonics:phonics.map(x=>({...x,examples:json(x.examples,[])}))})
    }
    if(path==='meta/learning'&&!post){
      return reply({abilities:ABILITIES,reasons:REASON_LABELS,plugins:pluginManifest(),mastery:['未学习','已接触','初步认识','稳定识别','语境掌握','主动回忆'],abilityLabels:ABILITY_LEVEL_LABELS})
    }
    if(path==='study/plan'&&post&&!isAI){
      const raw=await first('SELECT json FROM learner_settings WHERE singleton=1')
      const prev={mode:'exam',dailyNew:10,dailyMinutes:25,reviewTarget:20,weakTarget:8,contextTarget:8,desiredRetention:0.9,fatigue:true,...json(raw?.json,{})}
      const next={...prev}
      const {dailyNew,dailyMinutes,desiredRetention,fatigue}=data
      if(dailyNew!==undefined){check(Number.isInteger(dailyNew)&&dailyNew>=0&&dailyNew<=100,'每日新词需为 0–100');next.dailyNew=dailyNew}
      if(dailyMinutes!==undefined){check(Number.isInteger(dailyMinutes)&&dailyMinutes>=5&&dailyMinutes<=180,'每日时间预算需为 5–180 分钟');next.dailyMinutes=dailyMinutes}
      if(desiredRetention!==undefined){check(Number.isFinite(Number(desiredRetention))&&Number(desiredRetention)>=0.7&&Number(desiredRetention)<=0.99,'目标保持率需在 0.70–0.99');next.desiredRetention=Number(desiredRetention)}
      if(fatigue!==undefined){check(typeof fatigue==='boolean');next.fatigue=fatigue}
      await stmt('INSERT INTO learner_settings(singleton,json) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET json=excluded.json,updated=CURRENT_TIMESTAMP',JSON.stringify(next)).run()
      return reply({ok:true,settings:next,scope:'owner'})
    }
    if(path==='study/plan'&&!post){
      const raw=await first('SELECT json FROM learner_settings WHERE singleton=1')
      const settings={mode:'exam',dailyNew:10,dailyMinutes:25,reviewTarget:20,weakTarget:8,contextTarget:8,desiredRetention:0.9,fatigue:true,...json(raw?.json,{})}
      const now=Math.floor(Date.now()/1000)
      const todayNew=await first("SELECT count(distinct entry_id) n FROM word_events WHERE fresh=1 AND day=? AND entry_type='word' AND entry_id IN(SELECT id FROM vocabulary)",current)
      const done=Number(todayNew?.n)||0
      const target=Math.max(0,Math.min(100,Number(settings.dailyNew)||0))
      const freshLimit=Math.max(0,target-done)
      const knowledgeReady=await first("SELECT 1 FROM sqlite_master WHERE name='lesson_knowledge'")
      const rules=knowledgeReady?await all("SELECT kind,key,status FROM lesson_knowledge"):[]
      const retired=JSON.stringify(rules.filter(x=>x.kind==='word'&&x.status==='retired').map(x=>x.key.toLowerCase()))
      const fresh=freshLimit?await all("SELECT v.id,v.word,v.meaning,coalesce(m.mastery,0) mastery FROM word_book v LEFT JOIN word_meta m ON m.word_id=v.id WHERE NOT v.seen AND lower(v.word) NOT IN(SELECT value FROM json_each(?)) ORDER BY v.added DESC,v.seq LIMIT ?",retired,freshLimit):[]
      const due=await all(`SELECT a.word_id id,v.word,v.meaning,a.ability,a.due,a.retrievability,a.stability,a.difficulty,a.weak,a.lapses,a.errors,a.n,a.streak,a.last_at,a.last_solo_at,a.last_review,coalesce(m.mastery,0) mastery,coalesce(m.exam_weight,1) exam_weight,
        CASE WHEN a.ability='context' AND NOT EXISTS(SELECT 1 FROM word_contexts c WHERE c.word_id=a.word_id AND c.status='verified') THEN 0 ELSE 1 END context_ready
        FROM word_ability a JOIN vocabulary v ON v.id=a.word_id LEFT JOIN word_meta m ON m.word_id=a.word_id
        WHERE a.due>0 AND a.due<=? AND a.ability IN ('meaning_en_zh','meaning_zh_en','context','recall','spelling','dictation','audio_word','audio_meaning','phonics')
        AND lower(v.word) NOT IN(SELECT value FROM json_each(?)) ORDER BY a.due LIMIT 2000`,now,retired)
      const dueStats=await all("SELECT ability,count(*) count FROM word_ability WHERE due>0 AND due<=? AND ability IN ('meaning_en_zh','meaning_zh_en','context','recall','spelling','dictation','audio_word','audio_meaning','phonics') GROUP BY ability",now)
      const pressure=dueStats.filter(x=>['meaning_en_zh','meaning_zh_en','context'].includes(x.ability)).reduce((t,x)=>t+Number(x.count),0)
      const reviewFirst=param('focus')==='review'
      const plan=buildDailyPlan({now,settings,newWords:reviewFirst?[]:fresh,due,dueStats,newDone:done,date:current})
      plan.reviewFirst=reviewFirst
      plan.suggestReview=pressure>0&&plan.budget.insufficient
      if(reviewFirst){plan.new.shortfall=0;plan.new.deferred=fresh.length}
      plan.settings={...plan.settings,scope:'owner'}

      const selectedIds=[...new Set(plan.items.map(item=>item.id))]
      const past=await all("SELECT id,word,meaning FROM word_book WHERE seen>0 ORDER BY last DESC LIMIT 32")
      const scope=scopeOf(rules,past.map(x=>x.word),[])
      plan.guided=scope.guide.filter(x=>x.startsWith('word:')).map(x=>x.slice(5))
      plan.history=past.filter(x=>scope.test.includes('word:'+x.word.toLowerCase())).slice(0,8)
      plan.evidence=evidence(await all("SELECT entry_id,ability,ok,solo,retry FROM word_events LEFT JOIN event_evidence USING(event_key) WHERE entry_type='word' AND kind!='初识' ORDER BY seq DESC LIMIT 240"))
      const wordRows=selectedIds.length?await all('SELECT * FROM word_book WHERE id IN(SELECT value FROM json_each(?))',JSON.stringify(selectedIds)):[]
      const rowMap=new Map(wordRows.map(w=>[w.id,{...w,state:json(w.state,{}),info:json(w.info,{})}]))
      if(wordRows.length&&await hasPhonics()){
        const keys=[...new Set(wordRows.map(w=>normalizeWord(w.word)))]
        const segments=await all("SELECT * FROM phonics_segments WHERE status='verified' AND word IN(SELECT value FROM json_each(?)) ORDER BY word,start",JSON.stringify(keys))
        const map=learnerMapPayload(segments)
        for(const w of rowMap.values()){
          const list=map[normalizeWord(w.word)]
          if(list&&list.length)w.phonics={segments:list,status:'verified'}
        }
      }
      const contexts=selectedIds.length?await all(`SELECT id,word_id,sentence,kind,translation,options,answer_key FROM word_contexts WHERE status='verified' AND word_id IN(SELECT value FROM json_each(?)) ORDER BY last_used,created,id`,JSON.stringify(selectedIds)):[]
      for(const c of contexts){const w=rowMap.get(c.word_id);if(w&&!w.verifiedContext&&(' '+c.sentence.toLowerCase().replace(/[^a-z'’]+/g,' ')+' ').includes(' '+w.word.toLowerCase()+' '))w.verifiedContext=c}
      plan.items=plan.items.map(item=>({...item,row:rowMap.get(item.id)||null}))
      plan.items=plan.items.filter(x=>!scope.deny.includes("word:"+x.row?.word?.toLowerCase()))
      let spend=0
      plan.recommended=plan.items.filter(item=>{if(spend+item.estimateSec>plan.budget.seconds)return false;spend+=item.estimateSec;return true}).map(item=>[item.id,item.ability])
      const masteryRows=await all('SELECT mastery,count(*) n FROM word_book GROUP BY mastery')
      const recent=await all("SELECT ok,solo,seconds FROM word_events WHERE day=? AND kind!='初识' ORDER BY seq DESC LIMIT 20",current)
      const last10=recent.slice(0,10)
      const fatigue={level:'ok',suggestBreak:false,reason:''}
      if(settings.fatigue!==false&&last10.length>=5&&last10.filter(x=>!x.ok).length>=3){
        fatigue.level='tired'
        fatigue.suggestBreak=true
        fatigue.reason='最近 10 题错误较多，建议休息或先做低难度复习。'
      }
      return reply({...plan,counts:plan.counts,due:{...plan.due,available:plan.due.total},mastery:Object.fromEntries(masteryRows.map(x=>[String(x.mastery),x.n])),fatigue,dataWindow:{from:current,to:current}})
    }
    if(path==='phrases'&&!post){
      const mode=param('mode')||'all',size=Math.max(1,Math.min(50,Number(param('size')||20)||20))
      const q=(param('q')||'').trim().toLowerCase()
      const filters={
        all:'1',fresh:'seen=0',due:'seen=1 AND EXISTS(SELECT 1 FROM phrase_ability a WHERE a.phrase_id=phrases.id AND a.due<=unixepoch())',
        weak:"EXISTS(SELECT 1 FROM phrase_ability a WHERE a.phrase_id=phrases.id AND a.weak=1)",studied:'seen=1'
      }
      check(Object.hasOwn(filters,mode))
      const rows=await all(`SELECT * FROM phrases WHERE s=(SELECT s FROM subjects WHERE name='英语') AND ${filters[mode]} ${q?'AND (instr(lower(text),?)>0 OR instr(lower(meaning),?)>0)':''} ORDER BY seen,last DESC,created DESC LIMIT ? OFFSET ?`,...(q?[q,q]:[]),size+1,off)
      const abilities=rows.length?await all('SELECT * FROM phrase_ability WHERE phrase_id IN(SELECT value FROM json_each(?))',JSON.stringify(rows.map(p=>p.id))):[]
      const by=new Map()
      for(const a of abilities){if(!by.has(a.phrase_id))by.set(a.phrase_id,{});by.get(a.phrase_id)[a.ability]=a}
      return reply({rows:rows.slice(0,size).map(p=>({...p,info:json(p.info,{}),examples:json(p.examples,[]),tags:json(p.tags,[]),abilities:by.get(p.id)||{}})),next:rows.length>size?off+size:null})
    }
    if(path==='phrases'&&post&&!isAI){
      const list=Array.isArray(data.phrases)?data.phrases:[data]
      check(list.length>=1&&list.length<=50,'每批 1–50 条')
      const en=await first("SELECT s FROM subjects WHERE name='英语'")
      check(en,'请先创建英语学科',409)
      const clean=list.map(p=>{
        check(p&&typeof p.text==='string'&&/^[A-Za-z][A-Za-z' -]{0,119}$/.test(p.text.trim())&&typeof p.meaning==='string'&&p.meaning.trim()&&p.meaning.length<=240,'请检查短语和释义')
        const text=p.text.trim().replace(/\s+/g,' '),normalized=text.toLowerCase()
        const kind=['phrase','collocation','pattern','grammar'].includes(p.kind)?p.kind:'phrase'
        return {text,normalized,kind,meaning:p.meaning.trim(),example:String(p.example||'').slice(0,240),examples:JSON.stringify(Array.isArray(p.examples)?p.examples.slice(0,8):[]),info:JSON.stringify(p.info&&typeof p.info==='object'?p.info:{}),course_id:String(p.course_id||'').slice(0,60),difficulty:Math.max(1,Math.min(5,Number(p.difficulty)||1)),tags:JSON.stringify(Array.isArray(p.tags)?p.tags.slice(0,20):[]),source:String(p.source||'manual').slice(0,40)}
      })
      const ops=clean.map(p=>stmt(`INSERT OR IGNORE INTO phrases(s,text,normalized,kind,meaning,example,examples,info,course_id,difficulty,tags,source) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,en.s,p.text,p.normalized,p.kind,p.meaning,p.example,p.examples,p.info,p.course_id,p.difficulty,p.tags,p.source))
      await db.batch(ops)
      const rows=await all('SELECT * FROM phrases WHERE s=? AND normalized IN(SELECT value FROM json_each(?))',en.s,JSON.stringify(clean.map(p=>p.normalized)))
      return reply({rows:rows.map(p=>({...p,info:json(p.info,{}),examples:json(p.examples,[]),tags:json(p.tags,[])}))})
    }
    if(path==='forms'&&!post){
      const id=param('id')
      check(id,'缺少词条 id')
      const row=await first('SELECT id,word FROM vocabulary WHERE id=?',id)
      check(row,'词条不存在',404)
      const stored=await all('SELECT * FROM word_forms WHERE base_id=? ORDER BY form',id)
      return reply({word:row.word,forms:stored,generated:formsFor(row.word)})
    }
    if(path==='forms'&&post&&!isAI){
      const {id,form,formType,irregular}=data
      check(typeof id==='string'&&typeof form==='string'&&/^[A-Za-z'-]{1,48}$/.test(form),'请检查词形')
      const base=await first('SELECT id,word FROM vocabulary WHERE id=?',id)
      check(base,'词条不存在',404)
      const type=['third_person','plural','past','past_participle','present_participle','irregular','other'].includes(formType)?formType:'other'
      await stmt('INSERT INTO word_forms(base_id,form,form_type,irregular,source) VALUES(?,?,?,?,?) ON CONFLICT(base_id,form) DO UPDATE SET form_type=excluded.form_type,irregular=excluded.irregular',id,form.toLowerCase(),type,irregular?1:0,'manual').run()
      return reply({ok:true})
    }
    if(path==='study/context'&&!post){
      const wordId=param('word_id')
      check(wordId,'缺少 word_id')
      const row=await first('SELECT id,word_id,kind,sentence,translation FROM word_contexts WHERE word_id=? AND status=\'verified\' ORDER BY last_used,created LIMIT 1',wordId)
      check(row,'暂无可用语境内容',404)
      await stmt('UPDATE word_contexts SET last_used=unixepoch() WHERE id=?',row.id).run()
      return reply({question:row})
    }
    if(path==='study/feedback'&&post&&!isAI){
      const {contextId,reason}=data
      check(typeof contextId==='string'&&typeof reason==='string'&&reason.length<=200,'请填写反馈')
      const r=await stmt("UPDATE word_contexts SET status='candidate' WHERE id=? AND status='verified'",contextId).run()
      check(r.meta.changes===1,'语境不存在或已下架',404)
      return reply({ok:true})
    }

    if(path==='insights'&&!post){
      const span=Number(param('days')||28),s=param('s')||''
      check([7,28,90].includes(span))
      const since=n=>new Date(Date.parse(current)-86400000*(n-1)).toISOString().slice(0,10)
      const from=since(span),prior=since(span*2)
      const exam="SELECT date(created,'+8 hours') day,s,count(*) exams,sum(n) n,sum(good) good,sum(guesses) guessed,sum(unknowns) unknowns FROM history WHERE (?='' OR s=?) GROUP BY day,s"
      const grade="SELECT question->>'t' type,count(*) n,sum(earned>0) good,sum(earned>0 AND c='unmarked') solo,sum(c='guessed') guessed,sum(c='unknown') unknowns FROM v_ai_attempt_details WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY type"
      const batch=await db.batch([
       stmt(`SELECT CASE WHEN w.entry_type='phrase' THEN '短语'||w.kind ELSE w.kind END kind,count(*) covered,sum(w.solo) independent
        FROM word_events w JOIN event_evidence e USING(event_key)
        WHERE w.day BETWEEN ? AND ? AND w.source IS NOT 'legacy_import' AND (?='' OR ?=(SELECT s FROM subjects WHERE name='英语')) GROUP BY 1`,from,current,s,s),
       stmt(exam,s,s),stmt(grade,s,s,from),
       stmt("SELECT s,j.key day,sum(j.value) seconds FROM exam_clock JOIN attempts USING(id) JOIN papers USING(p,v),json_each(days) j WHERE (?='' OR s=?) GROUP BY s,j.key",s,s),
       stmt("SELECT day,kind,count(*) n,sum(ok) good,sum(solo) solo,sum(seconds) seconds,sum(fresh) fresh FROM study_events WHERE ?='' OR ?=(SELECT s FROM subjects WHERE name='英语') GROUP BY day,kind",s,s),
       stmt("SELECT s,k,n,good,streak,goal FROM v_ai_mastery WHERE n>0 AND (?='' OR s=?) ORDER BY n-good DESC LIMIT 80",s,s),
       stmt("SELECT word,errors,due FROM vocabulary WHERE errors>0 ORDER BY errors DESC LIMIT 8"),
       stmt("SELECT count(*) total,count(*) FILTER(WHERE NOT seen) fresh,count(*) FILTER(WHERE seen AND due<=unixepoch()) due,count(*) FILTER(WHERE seen AND due BETWEEN unixepoch()+1 AND unixepoch()+86400) soon,count(*) FILTER(WHERE seen AND due>unixepoch()+86400) later,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM word_ability a WHERE a.word_id=word_book.id AND a.streak>=2)) passed,count(*) FILTER(WHERE mastery>=4) mastery4 FROM word_book"),
       stmt("SELECT day,kind FROM attendance ORDER BY day"),
       stmt("SELECT count(distinct p) papers FROM papers WHERE ?='' OR s=?",s,s),
       stmt("SELECT count(distinct p) done FROM history WHERE ?='' OR s=?",s,s),
       stmt("SELECT date(created,'+8 hours') day,sum(earned>0 AND c='unmarked') solo FROM grades WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY day",s,s,prior),
       stmt("SELECT CAST(strftime('%H',at,'unixepoch','+8 hours') AS INTEGER)/6 slot,count(*) n FROM word_events WHERE day>=? GROUP BY slot",from),
       stmt("SELECT error_type reason,count(*) n FROM word_events WHERE kind IN ('拼写','独立回忆','听写') AND day>=? AND error_type IS NOT NULL GROUP BY error_type ORDER BY n DESC LIMIT 6",from),
       stmt("SELECT s,k,sum(CASE WHEN date(created,'+8 hours')>=? THEN n ELSE 0 END) n,sum(CASE WHEN date(created,'+8 hours')>=? THEN good ELSE 0 END) good,sum(n) total,sum(good) allGood FROM evidence WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY s,k HAVING total>sum(CASE WHEN date(created,'+8 hours')>=? THEN n ELSE 0 END) LIMIT 80",from,from,s,s,prior,from),
       stmt("SELECT t.value tag,count(*) n,sum(d.earned>0) good,sum(d.c='guessed') guessed,sum(d.c='unknown') unknowns,sum(coalesce(rc.seconds,0)) seconds FROM v_ai_attempt_details d JOIN json_each(d.question,'$.tags') t LEFT JOIN response_clock rc ON rc.id=d.id AND rc.i=d.i WHERE (?='' OR d.s=?) AND date(d.created,'+8 hours')>=? GROUP BY t.value ORDER BY (count(*)-sum(d.earned>0)) DESC,count(*) DESC LIMIT 40",s,s,from),
       stmt("SELECT d.question->>'t' type,count(*) n,sum(d.earned>0) good,sum(coalesce(rc.seconds,0)) seconds,count(rc.seconds) timed,sum(d.question->>'pts') pts,sum(d.earned) earned FROM v_ai_attempt_details d LEFT JOIN response_clock rc ON rc.id=d.id AND rc.i=d.i WHERE (?='' OR d.s=?) AND date(d.created,'+8 hours')>=? GROUP BY type",s,s,from),
       stmt("SELECT d.s s,c.value opt,count(*) n FROM v_ai_attempt_details d,json_each(d.chosen) c WHERE d.earned=0 AND (d.question->>'t')!='fill' AND NOT EXISTS(SELECT 1 FROM json_each(d.question,'$.a') a WHERE a.value=c.value) AND (?='' OR d.s=?) AND date(d.created,'+8 hours')>=? GROUP BY d.s,c.value ORDER BY n DESC LIMIT 24",s,s,from),
       stmt("SELECT g.s s,coalesce(json_extract(dp.pair,'$[0]'),'?')||' / '||coalesce(json_extract(dp.pair,'$[1]'),'?') pair,count(*) n FROM doubts dp JOIN grades g ON g.id=dp.id AND g.i=dp.i WHERE (?='' OR g.s=?) AND date(g.created,'+8 hours')>=? GROUP BY g.s,dp.pair ORDER BY n DESC LIMIT 16",s,s,from),
       stmt("SELECT CAST(strftime('%H',d.created,'+8 hours') AS INTEGER)/6 slot,count(*) n,sum(d.earned>0) good,sum(coalesce(rc.seconds,0)) seconds FROM v_ai_attempt_details d LEFT JOIN response_clock rc ON rc.id=d.id AND rc.i=d.i WHERE (?='' OR d.s=?) AND date(d.created,'+8 hours')>=? GROUP BY slot ORDER BY slot",s,s,from),
       stmt("SELECT count(*) n,sum(earned>0) good,sum(c='guessed') guessed,sum(c='guessed' AND earned>0) lucky,sum(c='guessed' AND earned=0) guessWrong,sum(c='unknown') unknowns,sum(flag=1) flagged,sum(flag=1 AND earned>0) flaggedGood,sum(c='unmarked' AND earned=0) wrong FROM v_ai_attempt_details WHERE (?='' OR s=?) AND date(created,'+8 hours')>=?",s,s,from)
      ])
      const [evidence,exams,types,clock,tools,points,hard,[words],marks,[papers],[done],solo,hours,errors4,change4,tags,pace,wrongOpts,doubts,hourExam,[quality]]=batch.map(x=>x.results)
      return reply({evidence,hours,errors4,change4,current,from,prior,exams,types,clock,tools,points,hard,words,marks,...papers,...done,solo,tags,pace,wrongOpts,doubts,hourExam,quality})
    }
    if(path==='calendar'&&!post){
      const month=param('month')||current.slice(0,7)
      check(validDate(month+'-01'))
      const range=[month+'-01',month+'-31']
      const q=[
        stmt('SELECT day,kind FROM attendance ORDER BY day'),
        stmt(goals),stmt("SELECT day FROM day_marks WHERE day=? AND kind='off'",current),
        stmt("SELECT date(h.created,'+8 hours') day,s,count(*) papers,sum(n) n,sum(good) good,sum(guesses) guesses,sum(CASE WHEN c.id IS NULL THEN 1 ELSE 0 END) legacy FROM history h LEFT JOIN exam_clock c USING(id) WHERE date(h.created,'+8 hours') BETWEEN ? AND ? GROUP BY day,s",...range),
        stmt('SELECT j.key day,sum(j.value) seconds FROM exam_clock c,json_each(c.days) j WHERE j.key BETWEEN ? AND ? GROUP BY j.key',...range),
        stmt('SELECT day,kind,count(*) n,sum(ok) good,sum(solo) solo,sum(seconds) seconds,sum(fresh) fresh FROM study_events WHERE day BETWEEN ? AND ? GROUP BY day,kind',...range)
      ]
      const [marks,plans,canceled,papers,clock,tools]=(await db.batch(q)).map(x=>x.results)
      return reply({today:current,off:!!canceled.length,marks,plans,papers,clock,tools})
    }
    if(path==='mark'&&post&&!isAI){
      const {day,on}=data
      check(realDay(day)&&typeof on==='boolean','日期无效或尚未到来')
      await stmt("INSERT INTO day_marks(day,kind) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET kind=excluded.kind WHERE day_marks.kind='off' OR excluded.kind='off'",day,on?(day===current?'manual':'makeup'):'off').run()
      return reply({day})
    }
    if(path==='plan'&&post&&!isAI){
      const {action,title,day,main}=data,id=data.id||crypto.randomUUID()
      check(typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id))
      if(action==='delete'){
        check(typeof title==='string'&&validDate(day))
        const r=await stmt('DELETE FROM exam_plans WHERE id=? AND title=? AND day=?',id,title,day).run()
        check(r.meta.changes===1,'计划已变更，请刷新',409)
      }else{
        check(action==='save'&&validDate(day)&&typeof title==='string'&&title.trim()&&title.length<=60&&typeof main==='boolean','请填写考试名称和有效日期')
        const create=!data.id
        const change=create?stmt('INSERT INTO exam_plans VALUES(?,?,?,?)',id,title.trim(),day,current):stmt('UPDATE exam_plans SET title=?,day=? WHERE id=?',title.trim(),day,id)
        const out=await db.batch([change,main?stmt('INSERT OR REPLACE INTO exam_pin VALUES(1,?)',id):stmt('DELETE FROM exam_pin WHERE id=?',id),stmt('SELECT id FROM exam_plans WHERE id=?',id)])
        check(out[2].results.length,'计划已删除',409)
      }
      return reply({id})
    }
    if(path==='skills'&&!post){
      const key=param('id')
      if(key&&param('smart')==='1')return reply(await all('SELECT * FROM word_ability WHERE word_id=? ORDER BY ability,form',key))
      if(key)return reply(await all('SELECT kind,n,good,independent,last FROM skill_totals WHERE item=?',key))
      const rows=await all('SELECT * FROM skill_totals WHERE item IS NOT NULL ORDER BY last DESC,kind,item LIMIT 101 OFFSET ?',off)
      return reply({rows:rows.slice(0,100),next:rows.length>100?off+100:null})
    }
    if(path==='training'&&post&&!isAI){
      const {batch,kind,events}=data
      check(typeof batch==='string'&&/^[a-f0-9-]{36}$/.test(batch)&&['字母配对','字母听辨','字母音标','音标认读','音素听辨','相近音素','听音选词','听音选义','听写','近音词','词义认读','自然拼读','字母浏览','音标浏览'].includes(kind))
      check(Array.isArray(events)&&events.length>0&&events.length<=50)
      const clean=events.map(e=>{
        check(e&&realDay(e.day)&&typeof e.key==='string'&&e.key.length<=64&&[0,1].includes(e.ok)&&Number.isInteger(e.seconds)&&e.seconds>=0&&e.seconds<=600)
        return {day:e.day,key:e.key,ok:e.ok,seconds:e.seconds,solo:e.ok&&!e.help&&!kind.endsWith('浏览')?1:0,fresh:0}
      })
      const row=await first('SELECT events,kind FROM learning_batches WHERE batch=?',batch)
      if(row)check(row.kind===kind&&row.events===JSON.stringify(clean),'批次已使用',409)
      else await record(batch,kind,clean).run()
      return reply({batch})
    }
    if(path==='word-batch'&&post&&!isAI){
      check(data.action==='delete'&&Array.isArray(data.rows)&&data.rows.length>=1&&data.rows.length<=50&&data.confirm==='删除'+data.rows.length+'个单词')
      const list=JSON.stringify(data.rows)
      const r=await stmt("WITH targets AS (SELECT v.id FROM vocabulary v JOIN json_each(?) j ON v.id=j.value->>'id' AND v.tries=j.value->>'tries' AND v.word=j.value->>'word' WHERE v.s=(SELECT s FROM subjects WHERE name='英语')) DELETE FROM vocabulary WHERE id IN (SELECT * FROM targets) AND (SELECT count(distinct id) FROM targets)=?",list,data.rows.length).run()
      check(r.meta.changes===data.rows.length,'词条已变化，请刷新',409)
      return reply({removed:r.meta.changes})
    }
    if(path==='lesson'&&post&&!isAI){
      check(typeof data.id==='string'&&data.info&&typeof data.info==='object'&&!Array.isArray(data.info)&&JSON.stringify(data.info).length<=4000)
      await stmt('INSERT INTO lesson_notes(id,info) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET info=excluded.info',data.id,JSON.stringify(data.info)).run()
      return reply({ok:true})
    }

    if(!isAI&&post&&path==='word'){
      const {id,action,tries,confirm}=data
      const en=await first("SELECT s FROM subjects WHERE name='英语'")
      check(en,'请先创建英语学科',409)
      check(['create','edit','delete'].includes(action))
      if(action!=='create')check(typeof id==='string'&&Number.isSafeInteger(tries))
      let r
      if(action==='delete'){
        check(typeof confirm==='string'&&confirm.length>0)
        r=await stmt('DELETE FROM vocabulary WHERE s=? AND id=? AND tries=? AND word=? COLLATE BINARY',en.s,id,tries,confirm).run()
      }else{
        const {word,meaning,example=''}=data
        check(typeof word==='string'&&/^[A-Za-z]{1,48}$/.test(word)&&typeof meaning==='string'&&meaning.trim()&&meaning.length<=160&&typeof example==='string'&&example.length<=240,'请检查拼写、中文释义和例句')
        if(action==='create')r=await stmt('INSERT OR IGNORE INTO vocabulary(s,word,meaning,example) VALUES(?,?,?,?)',en.s,word,meaning.trim(),example).run()
        else{
          const prev=await first('SELECT word FROM vocabulary WHERE id=? AND s=?',id,en.s)
          check(prev,'词条已变动，请刷新',409)
          const reset=prev.word.toLowerCase()!==word.toLowerCase()
          check(!reset||data.reset===true,'修改拼写需要确认重置')
          r=await stmt('UPDATE OR IGNORE vocabulary SET word=?,meaning=?,example=?,id=lower(hex(randomblob(12)))'+(reset?',tries=0,streak=0,errors=0,recalls=0,due=0,level=0,lastBatch=NULL':'')+' WHERE s=? AND id=? AND tries=?',word,meaning.trim(),example,en.s,id,tries).run()
        }
      }
      check(r.meta.changes===1,'单词已存在或记录已变化，请刷新核对',409)
      return reply({ok:true})
    }
    if(path==='words'){
      if(post&&isAI&&Array.isArray(data.rows)&&!data.words){
        data.words=data.rows.map(r=>{
          check(Array.isArray(r)&&r.length>=2&&r.length<=3,'每行填写单词、释义和可选例句')
          return {word:r[0],meaning:r[1],example:r[2]||''}
        })
      }
      const en=await first("SELECT s FROM subjects WHERE name='英语'")
      check(en,'请先创建英语学科',409)
      if(post){
        check(Array.isArray(data.words)&&data.words.length>=1&&data.words.length<=50,'每批 1–50 词')
        const payload=JSON.stringify(data.words)
        let out
        try{
          // 先记录已存在的词，再批量写入；之后仅为本次新增的词恢复导出文件中的进度
          out=await db.batch([
            stmt("SELECT word FROM vocabulary WHERE s=? AND word IN (SELECT trim(value->>'word') FROM json_each(?))",en.s,payload),
            stmt('INSERT INTO add_words(payload) VALUES(?)',payload),
            stmt("SELECT word,meaning FROM vocabulary WHERE s=? AND word IN (SELECT trim(value->>'word') FROM json_each(?))",en.s,payload)
          ])
        }catch(e){check(false,'请核对单词、释义和例句格式',400)}
        // 进度迁移（仅网页端导入备份）：AI 通道不允许代写进度
        const before=new Set(out[0].results.map(x=>x.word.toLowerCase()))
        const stamp=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max?x:0
        const restore=isAI?[]:data.words.filter(w=>w&&typeof w.word==='string'&&!before.has(w.word.trim().toLowerCase())&&w.state&&typeof w.state==='object'&&!Array.isArray(w.state)&&JSON.stringify(w.state).length<=4000)
        if(restore.length){
          const ops=[]
          for(const w of restore){
            // tries=0 兜底：若写入后该词已被练过，则不再覆盖进度
            ops.push(stmt('UPDATE vocabulary SET tries=?,errors=?,recalls=?,level=?,streak=?,due=? WHERE s=? AND word=? AND tries=0',stamp(w.tries,1e6),stamp(w.errors,1e6),stamp(w.recalls,1e6),stamp(w.level,4),stamp(w.streak,1e6),stamp(w.due,4102444800),en.s,w.word.trim()))
            ops.push(stmt('UPDATE word_path SET added=coalesce(?,added),met=?,last=?,state=? WHERE id=(SELECT id FROM vocabulary WHERE s=? AND word=?)',stamp(w.added,4102444800)||null,stamp(w.met,4102444800)||null,stamp(w.last,4102444800)||null,JSON.stringify(w.state),en.s,w.word.trim()))
          }
          await db.batch(ops)
        }
        return reply({rows:out[2].results})
      }
      const now=Math.floor(Date.now()/1000)
      const mode=param('mode')||'all'
      const filter={all:'',due:' AND seen=1 AND due<='+now,mastered:' AND level=4',studied:' AND seen=1',weak:' AND errors>0',new:' AND seen=0',deck:' AND due<='+now}
      check(Object.hasOwn(filter,mode))
      const limit=mode==='deck'?5:!isAI&&param('bulk')==='1'?100:20
        const columns=isAI&&param('detail')!=='1'?'word,meaning,level,streak,tries,errors,recalls,due':'id,word,meaning,example,level,streak,tries,errors,recalls,due,info,met,added,last,state,seen,rev,mastery'
      const order=mode==='deck'?'tries=0,due,seq':param('sort')==='az'?'word':param('sort')==='errors'?'errors DESC,seq':param('sort')==='due'?'due,seq':'seq'
      const term=(param('q')||'').trim().toLowerCase()
      const exact=param('exact')==='1'&&!!term;const search=exact?' AND word=?':term?' AND (instr(lower(word),?) OR instr(meaning,?))':''
      const batch=await db.batch([stmt('SELECT count(*) total,count(*) FILTER(WHERE level=4) mastered,count(*) FILTER(WHERE seen=0) fresh,count(*) FILTER(WHERE seen=1 AND due<=?) due,min(due) upcoming FROM word_book WHERE s=?',now,en.s),stmt('SELECT '+columns+' FROM word_book WHERE s=?'+filter[mode]+search+' ORDER BY '+order+' LIMIT ? OFFSET ?',en.s,...(exact?[term]:term?[term,term]:[]),limit+1,off)])
      const rows=batch[1].results
      return reply({summary:batch[0].results[0],rows:rows.slice(0,limit).map(w=>w.info?{...w,info:JSON.parse(w.info)}:w),next:rows.length>limit?off+limit:null})
    }
    if(path==='practice'&&post&&!isAI){
      const {batch,events}=data
      check(typeof batch==='string'&&/^[a-f0-9-]{36}$/.test(batch)&&Array.isArray(events)&&events.length>0&&events.length<=40)
      for(const e of events)check(e&&typeof e.id==='string'&&typeof e.input==='string'&&/^[A-Za-z]{0,48}$/.test(e.input)&&typeof e.blind==='boolean'&&Number.isSafeInteger(e.tries))
      if(await first("SELECT 1 FROM learning_batches WHERE batch=? AND kind='拼写'",batch))return reply({ok:true})
      const recalled=new Set();const log=[];const compat=[];const ids=[...new Set(events.map(e=>e.id))]
      const rows=await all("SELECT v.* FROM vocabulary v JOIN subjects u USING(s) WHERE u.name='英语' AND v.id IN(SELECT value FROM json_each(?))",JSON.stringify(ids))
      check(rows.length===ids.length,'词库已变更，请重新开始',409)
      if(rows.every(w=>w.lastBatch===batch))return reply({ok:true})
      const now=Math.floor(Date.now()/1000),currentDay=dayAt(now),original=new Map(rows.map(w=>[w.id,w.tries]))
      for(const e of events){
        const w=rows.find(x=>x.id===e.id)
        check(e.tries===w.tries,'其他设备已更新进度，请重新开始',409)
        const fresh=Number(!w.tries)
        if(e.day&&e.blind&&recalled.has(w.id))e.blind=false
        const ok=gradeWord(w,e,now)
        if(e.blind&&ok)recalled.add(w.id)
        const day=realDay(e.day)?e.day:currentDay
        const solo=+(ok&&e.blind&&!e.help&&!e.guess&&!fresh)
        const reason=!ok?'incorrect':e.guess?'guessed':e.help?'hinted':fresh?'first_exposure':solo?'independent_correct':'legacy_unknown'
        log.push({day,at:now,key:w.id,seconds:Number.isInteger(e.seconds)?Math.min(600,Math.max(0,e.seconds)):0,fresh,ok:+ok,solo,reason})
        compat.push({event_key:batch+':compat:'+compat.length,batch,session_id:null,round_id:null,entry_type:'word',entry_id:w.id,word_id:w.id,ability:'spelling',kind:'拼写',form:'',fresh,day,at:now,ok:+ok,solo,reason,stage:null,seconds:Number.isInteger(e.seconds)?Math.min(600,Math.max(0,e.seconds)):0,client_reason:reason,source:'legacy_practice'})
      }
      const changes=rows.map(w=>[w.id,original.get(w.id),w.tries,w.errors,w.level,w.streak,w.recalls,w.due])
      const edit=stmt(`WITH edits AS (SELECT value j FROM json_each(?))
      UPDATE vocabulary AS v SET tries=j->>2,errors=j->>3,level=j->>4,streak=j->>5,recalls=j->>6,due=j->>7,lastBatch=?
      FROM edits WHERE v.id=j->>0 AND NOT EXISTS(SELECT 1 FROM edits e LEFT JOIN vocabulary z ON z.id=e.j->>0 WHERE z.tries IS NOT (e.j->>1))`,JSON.stringify(changes),batch)
      const pathEdit=stmt('UPDATE word_path SET met=coalesce(met,?),last=?,rev=rev+1 WHERE id IN(SELECT value FROM json_each(?))',now,now,JSON.stringify(ids))
      const lastByWord=new Map(compat.map(c=>[c.word_id,c]))
      const stateOps=rows.map(w=>{
        const last=lastByWord.get(w.id)
        return stmt(`UPDATE word_path SET state=json_set(state,'$."拼写"',json_object('at',?,'round',?,'streak',?,'weak',?,'n',?,'solo',?,'errors',?,'due',?)) WHERE id=?`,now,batch,w.streak,last&&last.ok&&last.solo?0:1,w.tries,w.recalls,w.errors,w.due,w.id)
      })
      const abilityOps=compat.map(c=>stmt(`INSERT INTO word_ability(word_id,ability,form,n,good,errors,first_result,solo,streak,best_streak,last_at,last_solo_at,last_round,weak,due,legacy)
      VALUES(?,'spelling','',1,?,?,?,?,?,?,?,?,?,?,?,1)
      ON CONFLICT(word_id,ability,form) DO UPDATE SET n=word_ability.n+1,good=word_ability.good+excluded.good,errors=word_ability.errors+excluded.errors,first_result=CASE WHEN word_ability.first_result IS NULL THEN excluded.first_result ELSE word_ability.first_result END,solo=word_ability.solo+excluded.solo,streak=CASE WHEN excluded.solo=1 THEN word_ability.streak+1 ELSE 0 END,best_streak=max(word_ability.best_streak,CASE WHEN excluded.solo=1 THEN word_ability.streak+1 ELSE word_ability.streak END),last_at=excluded.last_at,last_solo_at=CASE WHEN excluded.solo=1 THEN excluded.last_solo_at ELSE word_ability.last_solo_at END,last_round=excluded.last_round,weak=CASE WHEN excluded.good=0 THEN 1 WHEN excluded.solo=1 THEN 0 ELSE word_ability.weak END,due=excluded.due,legacy=1,updated=CURRENT_TIMESTAMP`,
        c.word_id,c.ok,c.ok?0:1,c.ok,c.solo,c.solo,c.solo,c.at,c.solo?c.at:null,c.batch,c.ok&&c.solo?0:1,rows.find(w=>w.id===c.word_id).due))
      try{await db.batch([edit,record(batch,'拼写',log),stmt(eventInsert(await eventColumns()),JSON.stringify(compat)),...abilityOps,pathEdit,...stateOps])}catch(e){
        if(!await first('SELECT 1 FROM learning_batches WHERE batch=?',batch))check(false,'进度冲突，请刷新',409)
      }
      return reply({ok:true})
    }
    if(isAI){
      const s=param('s'),p=param('p'),id=param('id'),v=Number(param('v')||0);
      async function paged(sql,args=[],size=20){
        const rows=await all(sql+' LIMIT ? OFFSET ?',...args,size+1,off);
        return reply({rows:rows.slice(0,size),next:rows.length>size?off+size:null});
      }
      if(path==='subjects')return paged('SELECT s,name FROM subjects ORDER BY s');
      if(path==='context'){
        check(s,'请指定 s');
        const x=await first('SELECT * FROM v_ai_context WHERE s=?',s);
        check(x,'学科不存在',404);
        return reply(x);
      }
      if(path==='papers'){
        const args=[],where=[];
        if(s){args.push(s);where.push('s=?')}
        if(p){args.push(p);where.push('p=?')}
        return paged('SELECT p,s,v,title,type,n,total,created FROM v_ai_paper_summary'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY created DESC,p',args);
      }
      if(path==='paper'){
        check(p&&Number.isSafeInteger(v)&&v>=0,'请指定卷号和有效版本');
        const paper=await first('SELECT doc FROM papers WHERE p=? AND (?=0 OR v=?) ORDER BY v DESC LIMIT 1',p,v,v);
        check(paper,'试卷不存在',404);
        const doc=JSON.parse(paper.doc),q=doc.q;
        const pos=param('i')===null?off:Number(param('i')),size=param('i')===null?10:1;
        check(Number.isInteger(pos)&&pos>=0&&pos<q.length,'题号超出范围',400);
        const part=q.slice(pos,pos+size);
        return reply({...doc,groups:Object.fromEntries(part.filter(t=>t.g).map(t=>[t.g,doc.groups?.[t.g]])),q:part,n:q.length,offset:pos,next:pos+size<q.length?pos+size:null});
      }
      if(path==='attempts'){
        const filters=[],args=[];
        for(const [k,value] of [['s',s],['p',p],['id',id]])if(value){filters.push(k+'=?');args.push(value)}
        return paged('SELECT * FROM history'+(filters.length?' WHERE '+filters.join(' AND '):'')+' ORDER BY seq DESC',args);
      }
      if(path==='answers'){
        check(id,'必须指定提交 id');
        const args=[id],where=['id=?'];
        if(param('i')!==null){
          const i=Number(param('i'));check(Number.isSafeInteger(i)&&i>=0);args.push(i);where.push('i=?')
        }
        if(param('weak')==='1')where.push("(earned=0 OR c='guessed')");
        const full=param('detail')==='1';
        const fields=full?"*,json_extract(groups_md,'$.'||json_quote(json_extract(question,'$.g'))) material":"id,p,v,s,i,q,chosen,pair,c,flag,original,earned,revision";
        const rows=await all('SELECT '+fields.replace('*,','id,p,v,s,i,q,chosen,pair,c,flag,original,earned,revision,question,')+' FROM '+(full?'v_ai_attempt_details':'grades')+' WHERE '+where.join(' AND ')+' ORDER BY i LIMIT ? OFFSET ?',...args,full?11:31,off);
        const size=full?10:30;
        if(!rows.length&&!off)check(await first('SELECT id FROM attempts WHERE id=?',id),'提交不存在',404);
        return reply({rows:rows.slice(0,size).map(r=>({...r,chosen:JSON.parse(r.chosen),pair:JSON.parse(r.pair||'[]'),...(full?{question:JSON.parse(r.question)}:{})})),next:rows.length>size?off+size:null});
      }
      if(path==='publish'){
        if(data.schema==='compact-1'&&Array.isArray(data.papers)){
          data={schema:'1.0',papers:data.papers.map(b=>{
            check(b&&Array.isArray(b.rows),'需要试题行')
            const {rows,...meta}=b
            return {...meta,q:rows.map((r,i)=>{
              check(Array.isArray(r)&&r.length>=6&&r.length<=8,'题目字段不全')
              const [t,stem,options,a,why,tags,pts=1,g]=r
              check(Array.isArray(options)&&options.length<=26&&Array.isArray(a),'请核对选项和答案')
              return {id:'q'+(i+1),t,stem,...(t==='fill'?{}:{o:Object.fromEntries(options.map((v,n)=>[String.fromCharCode(65+n),v]))}),a,why,tags,pts,...(g?{g}:{})}
            })}
          })}
        }
        check(data.schema==='1.0'&&Array.isArray(data.papers)&&data.papers.length>0&&data.papers.length<=20,'每批 1 至 20 卷');
        const seen=new Set();
        for(const b of data.papers){
          check(b&&typeof b.p==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(b.p)&&typeof b.s==='string'&&Number.isSafeInteger(b.v)&&b.v>0&&Array.isArray(b.q)&&b.q.length>0&&b.q.length<=400,'请核对 p、s、v 和题量');
          check(!seen.has(b.p),'一批内卷号不可重复');seen.add(b.p);
          check(new TextEncoder().encode(JSON.stringify(b)).length<=400000,'单卷超过 400000 字节',413);
        }
        const json=JSON.stringify(data);
        try{
          const out=await db.batch([
            stmt('INSERT INTO publish(payload) VALUES(?)',json),
            stmt("SELECT b.p,b.s,b.v,b.doc->>'title' title,json_array_length(b.doc,'$.q') n,b.doc=json(j.value) matched FROM json_each(?,'$.papers') j JOIN papers b ON b.p=j.value->>'p' AND b.v=j.value->>'v' ORDER BY j.key",json)
          ]);
          const rows=out[1].results;
          check(rows.length===seen.size&&rows.every(x=>x.matched===1),'请核对卷号和版本',409);
          return reply({verified:true,papers:rows.map(({matched,...x})=>x)});
        }catch(e){
          if(e.status)throw e;
          if(/version conflict|unique constraint/i.test(e.message))check(false,'卷号版本已存在且内容不同',409);
          if(/constraint|invalid|abort|schema or count|check failed|duplicate|foreign key/i.test(e.message))check(false,'发布失败，请检查学科、版本、题目和 JSON 格式',422);
          throw e;
        }
      }
      if(path==='regrade'){
        check(data.confirm===true&&typeof data.id==='string'&&Number.isInteger(data.revision)&&typeof data.reason==='string'&&data.reason.trim(),'需要明确确认和重判理由');
        try{await stmt('INSERT INTO regrade(id,revision,reason) VALUES(?,?,?)',data.id,data.revision,data.reason).run()}
        catch{check(false,'重判失败，请核对原提交、版本与可修订字段',409)}
        return reply(await first('SELECT id,p,v,revision,score,total FROM history WHERE id=?',data.id));
      }
    }
    if(post&&path==='subject'){
      if(isAI&&data.s)check(['rules','progress','goal'].every(k=>Object.hasOwn(data,k)),'修改时需提交完整档案');
      const {name,rules='',progress='',goal=2}=data
      check(typeof name==='string'&&name.trim().length>0&&name.length<=40&&typeof rules==='string'&&typeof progress==='string'&&rules.length<=3000&&progress.length<=3000&&Number.isInteger(goal)&&goal>=1&&goal<=99,'请检查名称、范围和目标')
      const s=data.s||(name.trim()==='英语'&&!await first("SELECT s FROM subjects WHERE s='en'")?'en':'s_'+crypto.randomUUID().slice(0,12))
      const r=await (data.s?stmt('UPDATE OR IGNORE subjects SET name=?,rules=?,progress=?,goal=?,updated=CURRENT_TIMESTAMP WHERE s=?',name.trim(),rules,progress,goal,s):stmt('INSERT OR IGNORE INTO subjects(name,rules,progress,goal,s) VALUES(?,?,?,?,?)',name.trim(),rules,progress,goal,s)).run()
      check(r.meta.changes===1,'学科重名或已变更',409)
      return reply({s})
    }
    if(post&&path==='category'){
      check(typeof data.category==='string'&&data.category.length<=48)
      const r=await stmt('UPDATE points SET category=? WHERE s=? AND k=?',data.category.trim(),data.s,data.k).run()
      check(r.meta.changes===1,'知识点不存在',404)
      return reply({ok:true})
    }
    if(!isAI&&path==='subject-delete'){
      const s=post?data.s:param('s')
      check(typeof s==='string'&&s.length>0,'请指定学科')
      const row=await first('SELECT * FROM subject_delete_preview WHERE s=?',s)
      check(row,'学科已不存在，请刷新',404)
      const {snapshot,...info}=row
      const proof=await hash(JSON.stringify([s,snapshot]))
      if(!post)return reply({...info,proof})
      check(data.confirm===row.name&&data.proof===proof,'学科或关联数据已变化，请关闭后重新核对',409)
      try{
        await stmt('INSERT INTO subject_delete_preview(s,name,snapshot) VALUES(?,?,?)',s,data.confirm,snapshot).run()
      }catch(e){
        if(/subject changed|paper changed/.test(e.message))check(false,'记录已变更，请重新核对',409)
        throw e
      }
      return reply({ok:true,...info})
    }
    if(post&&path==='erase'){
      check(data.p&&data.p===data.confirm&&Number.isInteger(data.v)&&Number.isInteger(data.n)&&typeof data.created==='string','请核对卷号')
      try{await stmt('INSERT INTO erase_request(p,v,n,stamp) VALUES(?,?,?,?)',data.p,data.v,data.n,data.created).run()}
      catch{check(false,'删除未完成，请刷新并重新核对版本和记录数',409)}
      return reply({ok:true})
    }
    const subject=param('s')||'', term=param('q')||'', type=param('type')||''
    if(path==='shelf'){
      const section=param('section'),args=[],clauses=[]
      let source,order,fields='*'
      function where(expr,value){clauses.push(expr);args.push(value)}
      if(subject)where('s=?',subject)
      if(section==='history'){
        source='history';order='seq DESC'
        if(term)where('instr(lower(p||title),lower(?))>0',term)
        if(type){where("date(created,?)=?",Math.max(-840,Math.min(840,Number(param('tz'))||0))+' minutes');args.push(type)}
      }else if(section==='errors'){
        check(subject)
        source='v_ai_attempt_details';order='seq DESC,i'
        fields="id,p,s,v,i,q,c,earned,chosen,pair,created,question,json_extract(groups_md,'$.'||json_quote(json_extract(question,'$.g'))) material"
        clauses.push("(earned=0 OR c='guessed')")
        if(term)where("instr(lower(json_extract(question,'$.tags')||json_extract(question,'$.stem')),lower(?))>0",term)
        if(type)where("CASE WHEN c='unknown' THEN '主动不会' WHEN c='guessed' THEN CASE WHEN earned>0 THEN '猜对' ELSE '猜错' END WHEN chosen='[]' THEN '漏答' ELSE '正常答错' END=?",type)
      }else if(section==='mastery'){
        check(subject)
        source='v_ai_mastery';order='category,k'
        if(type)where("coalesce(nullif(category,''),'未分类')=?",type)
        if(term)where('instr(lower(k),lower(?))>0',term)
      }else if(section==='tasks'){
        source='tasks JOIN attempts USING(id) JOIN papers USING(p,v)';fields='k,due,advice,p';order='due';clauses.push('done=0')
      }else check(false)
      const n=section==='errors'?5:section==='tasks'?3:section==='history'?7:6
      const rows=await all('SELECT '+fields+' FROM '+source+(clauses.length?' WHERE '+clauses.join(' AND '):'')+' ORDER BY '+order+' LIMIT ? OFFSET ?',...args,n+1,off)
      return reply({rows:rows.slice(0,n),more:rows.length>n})
    }
    if(path==='catalog'){
      return reply(await all("SELECT s,coalesce(nullif(category,''),'未分类') category,count(*) n FROM points GROUP BY s,2 ORDER BY s,2"))
    }
    if(path==='mistakes')return reply(await all("SELECT s,count(*) n FROM grades WHERE earned=0 OR c='guessed' GROUP BY s"))
    if(path==='report'){
      const cond=subject?' WHERE s=?':'',args=subject?[subject]:[]
      const batches=await db.batch([
        stmt("SELECT count(*) runs, sum(seconds) seconds,sum(n) n,sum(good) good,sum(unknowns) unknowns,sum(guesses) guesses,sum(missed) missed,sum(score) score,sum(total) total FROM history"+cond,...args),
        stmt("SELECT title,created,score,total FROM history"+cond+" ORDER BY seq DESC LIMIT 12",...args),
        stmt("SELECT s,k,sum(n-good) lost,sum(guesses) guesses,sum(n) n FROM evidence"+cond+" GROUP BY s,k HAVING sum(n-good)+sum(guesses)>0 ORDER BY lost DESC,guesses DESC,k LIMIT 4",...args)
      ])
      return reply({totals:batches[0].results[0],trend:batches[1].results.reverse(),weak:batches[2].results})
    }
    if(path==='home'){
      const queries=['SELECT version FROM system_meta','SELECT * FROM subjects','SELECT z.*,(SELECT count(*) FROM papers b WHERE b.p=z.p) versions FROM v_ai_paper_summary z ORDER BY created DESC,p LIMIT 101 OFFSET ?','SELECT * FROM history ORDER BY seq DESC LIMIT 51','SELECT t.*,a.p,b.s FROM tasks t JOIN attempts a USING(id) JOIN papers b USING(p,v) WHERE done=0 ORDER BY due LIMIT 100','SELECT p,v,count(*) times FROM attempts GROUP BY p,v', "SELECT (SELECT kind FROM attendance WHERE day=date('now','+8 hours')) mark,(SELECT 1 FROM day_marks WHERE day=date('now','+8 hours') AND kind='off') off,(SELECT title FROM exam_plans JOIN exam_pin USING(id)) title,(SELECT day FROM exam_plans JOIN exam_pin USING(id)) day"];
      const rows=await db.batch(queries.map(s=>s.includes('?')?stmt(s,off):stmt(s)));
      return reply(Object.fromEntries(['meta','subjects','papers','history','tasks','counts','today'].map((k,i)=>[k,rows[i].results])));
    }
    if(path==='history')return reply(await all('SELECT * FROM history ORDER BY seq DESC LIMIT 51 OFFSET ?',off));
    if(path==='paper'){
      const b=await first('SELECT doc FROM papers WHERE p=? AND v=?',param('p'),param('v'));
      check(b,'没有找到此版本',404);
      const {p,v,s,title,type,note,groups,q}=JSON.parse(b.doc);
      return reply({p,v,s,title,type,note,groups,q:q.map(({id,t,stem,o,pts,g,a})=>({id,t,stem,o,pts,g,...(t==='fill'?{blanks:a.length}:{})}))});
    }
    if(path==='attempt'&&post){
      const {id,p,v,seconds,answers}=data;
      check(data.schema==='1.0'&&typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)&&typeof p==='string'&&Number.isSafeInteger(v)&&Number.isInteger(seconds)&&seconds>=0&&seconds<31536000&&Array.isArray(answers));
      const b=await first('SELECT doc,s FROM papers WHERE p=? AND v=?',p,v);
      check(b,'无此试卷',404);
      const {q}=JSON.parse(b.doc);
      check(answers.length===q.length);
      const doubts=[];const normalized=q.map(({id:key,t,o,a,pts},i)=>{
        const r=answers[i];
        check(r&&r.id===key&&Array.isArray(r.x)&&typeof r.flag==='boolean'&&['guessed','unknown','unmarked'].includes(r.c));
        const x=r.x;
        if(r.pair?.length){
          check(t!=='fill'&&r.c==='guessed'&&Array.isArray(r.pair)&&r.pair.length===2&&new Set(r.pair).size===2&&r.pair.every(k=>typeof k==='string'&&Object.hasOwn(o,k)))
          doubts.push([i,r.pair])
        }
        if(t==='fill'){
          check((!x.length||x.length===a.length)&&x.every(z=>typeof z==='string'&&z.length<=120&&!z.includes('\0')))
          const values=x.map(z=>z.trim())
          const chosen=values.some(Boolean)?values:[]
          check((r.c!=='unknown'||!chosen.length)&&(r.c!=='guessed'||chosen.length))
          const ok=a.every((options,j)=>chosen[j]&&options.some(z=>sameAnswer(z,chosen[j])))
          return [key,chosen,r.c,+r.flag,ok?pts:0]
        }
        check(x.every(z=>typeof z==='string'&&Object.hasOwn(o,z))&&new Set(x).size===x.length&&(t==='multi'||x.length<=1)&&(r.c!=='guessed'||x.length)&&(r.c!=='unknown'||!x.length));
        return [key,x.sort(),r.c,+r.flag,JSON.stringify(x)===JSON.stringify(a.sort())?pts:0];
      });
      const days=data.days||{}
      check(typeof days==='object'&&!Array.isArray(days)&&Object.entries(days).every(([d,n])=>realDay(d)&&Number.isInteger(n)&&n>=0)&&Object.values(days).reduce((a,b)=>a+b,0)<=seconds+1,'请检查有效答题时间')
      const times=Array.isArray(data.times)?data.times:null
      if(times)check(times.length===q.length&&times.every(t=>Number.isInteger(t)&&t>=0&&t<=86400)&&times.reduce((a,b)=>a+b,0)<=seconds+q.length*3,'请检查每道题的作答时间')
      const acts=Array.isArray(data.acts)?data.acts:[]
      check(acts.length<=800&&acts.every(x=>x&&Number.isInteger(x.i)&&x.i>=-1&&x.i<q.length&&typeof x.k==='string'&&x.k.length>=1&&x.k.length<=24&&Number.isInteger(x.m)&&x.m>=0&&x.m<=600000&&Number.isInteger(x.at)&&x.at>=0&&x.at<=seconds+30),'请检查作答动作记录')
      const h=await hash(JSON.stringify([p,v,seconds,normalized,...(doubts.length?[doubts]:[])]));
      let old=await first('SELECT h FROM attempts WHERE id=?',id);
      if(!old){
        try{
          await db.batch([stmt('INSERT INTO attempts(id,h,p,v,seconds) SELECT ?,?,?,?,? WHERE ?=(SELECT max(v) FROM papers WHERE p=?)',id,h,p,v,seconds,v,p),stmt("INSERT INTO responses SELECT ?,key,value->>0,value->1,value->>2,value->>3,value->>4 FROM json_each(?)",id,JSON.stringify(normalized)),stmt("INSERT INTO exam_clock VALUES(?,?)",id,JSON.stringify(days)),...(times?[stmt("INSERT OR IGNORE INTO response_clock(id,i,seconds) SELECT ?,key,value FROM json_each(?)",id,JSON.stringify(times))]:[]),...(acts.length?[stmt("INSERT INTO exam_actions(id,seq,i,at,kind,ms) SELECT ?,CAST(j.key AS INTEGER),CAST(j.value->>'i' AS INTEGER),CAST(j.value->>'at' AS INTEGER),substr(j.value->>'k',1,24),CAST(j.value->>'m' AS INTEGER) FROM json_each(?) j",id,JSON.stringify(acts))]:[]),...(doubts.length?[stmt("INSERT INTO doubts SELECT ?,value->>0,value->1 FROM json_each(?)",id,JSON.stringify(doubts))]:[])]);
        }catch(e){
          old=await first('SELECT h FROM attempts WHERE id=?',id);
          if(!old){check((await first('SELECT max(v) v FROM papers WHERE p=?',p)).v===v,'已有新版，请保留草稿并打开新版',409);throw e}
        }
      }
      check(!old||old.h===h,'提交编号冲突，原记录已保留',409);
      if(!old){emit(env,'exam',1,0,seconds);emitExamPace(env,{s:b.s||'',questions:q,answers:q.map((x,i)=>({c:normalized[i][2],earned:normalized[i][4],seconds:times?times[i]||0:0}))});emitExamSummary(env,{s:b.s||'',score:normalized.reduce((sum,x)=>sum+(Number(x[4])||0),0),total:q.reduce((sum,x)=>sum+(Number(x.pts)||0),0),questions:q.length,doubts:doubts.length,seconds});if(acts.length)emitExamActions(env,{s:b.s||'',questions:q,acts})}return reply({id});
    }
    if(path==='result'){
      const id=param('id'),a=await first('SELECT * FROM history WHERE id=?',id);
      check(a,'未找到已交卷记录',404);
      return reply({a,doc:JSON.parse((await first('SELECT doc FROM papers WHERE p=? AND v=?',a.p,a.revision||a.v)).doc),rows:await all('SELECT * FROM grades WHERE id=? ORDER BY i',id),changes:await all('SELECT * FROM corrections WHERE id=?',id)});
    }
    if(path==='attempt-actions'&&!isAI&&!post){
      const id=param('id')
      check(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),'作答编号错误')
      const a=await first('SELECT id,p,s,v,seconds,created FROM grades WHERE id=? LIMIT 1',id)
      check(a,'未找到已交卷记录',404)
      const rows=await all('SELECT i,at,kind,ms FROM exam_actions WHERE id=? ORDER BY seq',id)
      const clock=await all('SELECT i,seconds FROM response_clock WHERE id=? ORDER BY i',id)
      const grades=await all('SELECT i,c,earned,flag FROM grades WHERE id=? ORDER BY i',id)
      const by={}
      for(const r of rows){
        const q=by[r.i]||(by[r.i]={i:r.i,acts:0,edits:0,flags:0,jumps:0,scratch:0,scratchMs:0,math:0,mathMs:0,first:null,last:null})
        q.acts++
        q.first=q.first===null?r.at:Math.min(q.first,r.at)
        q.last=q.last===null?r.at:Math.max(q.last,r.at)
        if(['首次选择','首次输入'].includes(r.kind))q.firstAnswer??=r.at
        if(r.kind==='改选')q.revisions=(q.revisions||0)+1
        if(['首次选择','首次输入','追加选择','改选','选择','输入','清空'].includes(r.kind))q.edits++
        else if(['标记','存疑'].includes(r.kind))q.flags++
        else if(r.kind==='跳题'||r.kind==='跳下一题')q.jumps++
        else if(r.kind==='草稿纸'){q.scratch++;q.scratchMs+=r.ms}
        else if(r.kind==='数学键盘'){q.math++;q.mathMs+=r.ms}
      }
      // 首答时刻是开考后的绝对秒数；换算成"本题从开始到首次作答"的用时，避免逐题累加看起来像用时。
      let cursor=0
      const startAt={}
      for(const g of grades){
        startAt[g.i]=cursor
        cursor+=Math.max(0,Number(clock.find(c=>c.i===g.i)?.seconds)||0)
      }
      return reply({exam:{id:a.id,p:a.p,s:a.s,v:a.v,seconds:a.seconds,created:a.created},
        questions:grades.map(g=>{
          const q=by[g.i]||{acts:0,edits:0,flags:0,jumps:0,scratch:0,scratchMs:0,math:0,mathMs:0,first:null,last:null}
          const at=q.firstAnswer==null?null:q.firstAnswer
          const firstAnswer=at==null?null:Math.max(0,at-(startAt[g.i]||0))
          return {i:g.i,seconds:clock.find(c=>c.i===g.i)?.seconds??null,status:g.c,earned:g.earned,flagged:!!g.flag,revisions:0,...q,firstAnswer,firstAnswerAt:at}
        }).sort((a,b)=>a.i-b.i),
        events:rows.slice(0,800)})
    }
    if(path==='point')return reply(await all('SELECT * FROM evidence WHERE s=? AND k=? ORDER BY seq DESC LIMIT 40',param('s'),param('k')));
    if(path==='mastery')return reply(await all('SELECT * FROM v_ai_mastery ORDER BY s,k LIMIT 101 OFFSET ?',off));
    if(path==='errors')return reply(await all("SELECT id,p,s,v,q,c,earned,chosen,pair,created,question FROM v_ai_attempt_details WHERE earned=0 OR c='guessed' ORDER BY seq DESC,i LIMIT 51 OFFSET ?",off));
    if(path==='study/verify-example'&&post&&!isAI){
      const {wordId,sentence,translation}=data
      check(typeof wordId==='string'&&typeof sentence==='string'&&sentence.length<=240&&typeof translation==='string'&&translation.length<=240&&translation.trim().length>0)
      const w=await first('SELECT word FROM vocabulary WHERE id=?',wordId)
      check(w&&sentence.toLowerCase().split(/[^a-z]+/).includes(w.word.toLowerCase()),'例句中需要包含独立的目标单词')
      const checksum=await hash(sentence.toLowerCase().trim().replace(/[^a-z]+/g,' '))
      await db.batch([stmt(`INSERT INTO word_contexts(id,word_id,sentence,translation,source,status,checksum)
       VALUES(?,?,?,?,'owner','verified',?) ON CONFLICT(word_id,checksum) DO UPDATE SET translation=excluded.translation,status='verified'`,crypto.randomUUID(),wordId,sentence,translation,checksum),
       stmt("INSERT OR IGNORE INTO word_ability(word_id,ability,due) VALUES(?,'context',unixepoch())",wordId),
       stmt("UPDATE word_ability SET due=unixepoch() WHERE word_id=? AND ability='context' AND n=0 AND due=0",wordId)])
      return reply({ok:true})
    }
    if(path==='analytics-shadow'&&!isAI&&!post)return reply(await remoteUsage(env,Number(param('days')||28)))
    if(path==='learning-report'&&!isAI&&!post){
      const days=Number(param('days')||28);check([7,28,90].includes(days))
      return reply(await overview(db,days))
    }
    if(path==='game-attempt'&&!isAI&&post){
      const {id,session,word,game,ok,assisted,seconds}=data
      check([id,session].every(x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x))&&typeof word==='string'&&word.length<=100)
      check(['chunk','parts','letters','pairs','sentence','choice','radio','court','town','letter','dive','speed','story'].includes(game)&&typeof ok==='boolean'&&typeof assisted==='boolean'&&Number.isInteger(seconds)&&seconds>=0&&seconds<=600)
      const r=await stmt("INSERT OR IGNORE INTO game_attempts(id,session,word_id,game,ok,assisted,seconds,day,received) SELECT ?,?,?,?,?,?,?,date('now','+8 hours'),unixepoch() WHERE EXISTS(SELECT 1 FROM vocabulary WHERE id=?)",id,session,word,game,+ok,+assisted,seconds,word).run()
      if(r.meta.changes){emit(env,'game',1,+ok,seconds);emitGame(env,{game,ok,assisted,seconds})}
      else check(await first('SELECT 1 FROM game_attempts WHERE id=? AND word_id=? AND game=? AND ok=? AND session=?',id,word,game,+ok,session),'练习记录冲突',409)
      return reply({ok:true})
    }
    if(path==='backup-manifest'&&!isAI&&!post){
      const pages=await db.batch(tables.map(t=>stmt('SELECT * FROM '+t+' ORDER BY rowid LIMIT 16')))
      return reply({tables,version:'10.3.0',data:Object.fromEntries(tables.map((t,i)=>[t,pages[i].results]))})
    }
    if(path==='export'){
      const table=param('table');
      check(tables.includes(table));
      return reply(await all('SELECT * FROM '+table+' ORDER BY rowid LIMIT 100 OFFSET ?',off));
    }
    return reply({error:'接口不存在'},404);
  } catch(e){if(!e.status||e.status>=500)console.error('API_ERROR',e?.message||e,e?.stack||'');return reply({error:e.msg||'服务暂不可用，请重试',...(e.code?{code:e.code}:{}),...(e.field?{field:e.field}:{}),...(Number.isInteger(e.at)?{at:e.at}:{})},e.status||500)}
 }
};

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

function dayAt(at){return new Date((Number(at)+28800)*1000).toISOString().slice(0,10)}
function cnDay(){return dayAt(Math.floor(Date.now()/1000))}

