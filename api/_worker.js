// Study Atlas · Cloudflare Pages Functions (advanced mode)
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
function check(ok, msg='提交格式有误', status=400) {
  if (!ok) throw {status,msg};
}
function soloReason({firstLook,fresh,skip,retry,guess,help,ok,study,prev,w,at,round}) {
  if (firstLook || fresh) return 'first_exposure';
  if (skip) return 'skipped';
  if (retry) return ok ? 'corrected' : 'retry';
  if (guess) return 'guessed';
  if (help) return 'hinted';
  if (!ok) return 'incorrect';
  if (prev.round === round) return 'same_round';
  if (study) return 'first_exposure';
  if (w.met && at - w.met < 90) return 'too_soon';
  if (Number(prev.at) > 0 && at - Number(prev.at) < 90) return 'too_soon';
  return 'independent_correct';
}
const tables=['subjects','points','attempts','responses','tasks','audit','system_meta','doubts','vocabulary','exam_clock','exam_plans','exam_pin','learning_batches','day_marks','lesson_notes','word_path','study_receipt'];
export default {
 async fetch(req,env) {
  const url=new URL(req.url),origin=req.headers.get('Origin');let path=url.pathname.slice(5);
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const reply=(obj,status=200)=>Response.json(obj,{status,headers});
  const db=env.DB, stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
  const first=(...args)=>stmt(...args).first(), all=async(...args)=>(await stmt(...args).all()).results;
  try {
    if(origin && origin!==url.origin) {
      check((env.ORIGIN||'').split(',').map(s=>s.trim()).includes(origin),'来源未授权',403);
      Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'86400'});
    }
    if(req.method==='OPTIONS') return reply({});
    check(allow(req.headers.get('CF-Connecting-IP')||'local'),'请求频繁，请稍后重试',429);
    if(url.pathname==='/'||url.pathname==='/api/health') return reply({service:'study-atlas-api',version:'1.0',api:1,release:'4.0'});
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
      const routes=post?['words','publish','subject','category','regrade']:['folio','insights','calendar','skills','words','check','subjects','context','papers','paper','attempts','answers','report','shelf','catalog','mistakes','point'];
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
      const max=isAI&&path==='publish'?524288:path==='attempt'?2097152:131072;check(Number(req.headers.get('content-length')??0)<=max,'请求体过大',413);
      const bytes=await req.arrayBuffer();check(bytes.byteLength<=max,'请求体过大',413);try {data=JSON.parse(new TextDecoder().decode(bytes))}catch{check(false)}
      check(data && typeof data==='object');
    }
    if(post && path==='rotate'){
      const next='sy1_'+(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const r=await stmt("INSERT INTO owner_auth(singleton,digest) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET digest=excluded.digest,updated=CURRENT_TIMESTAMP WHERE digest=?",seed+'.'+await hash(next),owner?.digest||'').run();
      check(r.meta.changes===1,'Token 已更新',409);
      return reply({key:next});
    }
    const param=k=>url.searchParams.get(k), off=Number(param('offset')||0);
    check(Number.isSafeInteger(off)&&off>=0);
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
      const filters={mix:'1',fresh:'NOT seen',due:'seen AND due<=unixepoch()',weak:"(errors>0 AND state='{}') OR EXISTS(SELECT 1 FROM json_each(state) WHERE value->>'weak'=1)",all:'1',studied:'seen'}
      check(Object.hasOwn(filters,mode))
      const order=param('order')==='az'?'word':param('order')==='old'?'seq':'added DESC,CASE WHEN added IS NULL THEN -seq ELSE seq END'
      const summary=await first(`SELECT count(*) total,count(*) FILTER(WHERE NOT seen) fresh,count(*) FILTER(WHERE seen AND due<=unixepoch()) due,count(*) FILTER(WHERE ${filters.weak}) weak,count(*) FILTER(WHERE NOT seen AND date(added,'unixepoch','+8 hours')=?) todayNew,(SELECT count(distinct item) FROM study_events WHERE day=? AND kind IN ('初识','拼写','独立回忆','词义认读','听写','听音选词','听音选义','近音词','自然拼读') AND item IN(SELECT id FROM vocabulary)) done FROM word_book`,current,current)
      if(!param('mode')){const today=await first("SELECT count(distinct item) newDone FROM study_events WHERE fresh=1 AND day=? AND item IN(SELECT id FROM vocabulary)",current);return reply({...summary,...today,recent:await all('SELECT word FROM word_book WHERE last>0 ORDER BY last DESC LIMIT 5')})}
      const take=(where,by,n)=>all('SELECT * FROM word_book WHERE '+where+' ORDER BY '+by+' LIMIT ? OFFSET ?',n,off)
      let rows
      if(mode==='mix'){
        const n=Math.min(summary.due,Math.max(1,Math.ceil(size*.4)))
        const fresh=await take(filters.fresh,order,size-n)
        rows=[...fresh,...await take(filters.due,'due,errors DESC,seq',size-fresh.length)]
      }else rows=await take(filters[mode],mode==='due'?'due,errors DESC':mode==='weak'?'due,errors DESC,seq':order,size)
      const pool=isAI?[]:await all('SELECT id,word,meaning FROM vocabulary ORDER BY rowid DESC LIMIT 120')
      return reply({summary,rows:rows.map(w=>({...w,info:JSON.parse(w.info),state:JSON.parse(w.state)})),pool})
    }
    if(path==='folio'&&post&&!isAI){
      const {batch,events,round}=data
      check([batch,round].every(x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x))&&Array.isArray(events)&&events.length&&events.length<=250)
      const digest=await hash(JSON.stringify(data))
      const receipt=()=>first('SELECT digest FROM study_receipt WHERE batch=?',batch)
      const done4=async(extra={})=>reply({ok:true,rows:(await all("SELECT id,tries,rev,state,due,level,streak,errors,recalls,seen,met FROM word_book WHERE lastBatch=?",batch)).map(w=>({...w,state:JSON.parse(w.state)})),...extra})
      const old=await receipt()
      if(old){check(old.digest===digest,'同步编号冲突',409);return await done4()}
      const words=await all('SELECT * FROM word_book WHERE id IN(SELECT value->>\'id\' FROM json_each(?))',JSON.stringify(events))
      const now=Math.floor(Date.now()/1000),groups=new Map(),reasons=[]
      for(const w of words){w.state=JSON.parse(w.state);w.base=w.tries}
      for(const e of events){
        const w=words.find(t=>t.id===e.id)
        check(w&&w.rev===e.rev&&w.base===e.base,'词库已在其他设备变化，请重新加载',409)
        const kind=e.kind,firstLook=kind==='初识'
        check(['初识','独立回忆','拼写','听音选词','听音选义','听写','词义认读','自然拼读'].includes(kind)&&realDay(e.day)&&Number.isInteger(e.seconds)&&e.seconds>=0&&e.seconds<=600&&typeof e.input==='string'&&e.input.length<=200)
        const prev=w.state[kind]||{},fresh=+!w.seen
        const ok=!firstLook&&(kind==='自然拼读'?JSON.parse(w.info||'{}').parts?.[e.part]?.[1]===e.input:e.input.toLowerCase()===w.word.toLowerCase())
        const at=Math.min(now,Number.isInteger(e.at)&&e.at>0?e.at:now)
        const reason=soloReason({firstLook,fresh,skip:!!e.skip,retry:!!e.retry,guess:!!e.guess,help:!!e.help,ok,study:!!e.study,prev,w,at,round})
        const solo=!!ok&&reason==='independent_correct'
        const clientReason=typeof e.reason==='string'?e.reason.slice(0,32):''
        if(fresh&&!w.tries)w.met=at
        w.seen=1;w.last=at
        if(!firstLook){
          const streak=solo?(prev.streak||0)+1:ok&&!e.help&&!e.guess?prev.streak||0:0
          w.state[kind]={at,round,streak,weak:+(!ok||e.help||e.guess||(!solo&&prev.weak===1)),n:(prev.n||0)+1,errors:(prev.errors||0)+Number(!ok),due:now+(!ok?90:!streak?180:streak===1?600:streak===2?86400:streak===3?259200:604800)}
          if(['独立回忆','拼写'].includes(kind)){
            w.tries++;if(!ok)w.errors++;if(solo)w.recalls++
            w.streak=streak
            if(kind==='独立回忆'&&streak>=2)w.level=4
            else if(kind==='独立回忆'&&!ok&&w.level===4)w.level=3
            else if(kind==='拼写'&&streak>=2)w.level=Math.max(3,w.level)
          }
        }
        if(!groups.has(kind))groups.set(kind,[])
        groups.get(kind).push({key:w.id,day:e.day,seconds:e.seconds,fresh,ok:+ok,solo:+solo,reason,clientReason,retry:+!!e.retry,receipt:batch,hour:e.hour,reasonLabel:firstLook?'view':e.study?'study':e.skip?'skip':e.help?'help':e.guess?'guess':e.retry?'retry':reason==='independent_correct'?'solo':ok?'practice':'error',error:ok||firstLook?null:String(e.error||'其他').slice(0,16)})
        reasons.push({id:e.id,kind,reason,ok:+ok,solo:+solo})
      }
      const changes=JSON.stringify(words.map(w=>{
        const dues=Object.values(w.state).map(x=>Number(x&&x.due)).filter(Number.isFinite)
        const cap=now+(Object.keys(w.state).length<3?600:604800)
        return {id:w.id,rev:w.rev,base:w.base,met:w.met,last:w.last,state:w.state,tries:w.tries,errors:w.errors,level:w.level,streak:w.streak,recalls:w.recalls,due:Math.min(dues.length?Math.min(...dues):cap,cap)}
      }))
      const ops=[stmt("INSERT INTO study_receipt VALUES(?,?)",batch,digest),
      stmt(`WITH edits AS (SELECT value j FROM json_each(?)) UPDATE vocabulary AS v SET tries=j->>'tries',errors=j->>'errors',level=j->>'level',streak=j->>'streak',recalls=j->>'recalls',due=j->>'due',lastBatch=? FROM edits WHERE v.id=j->>'id' AND v.tries=j->>'base' AND coalesce((SELECT rev FROM word_path WHERE id=v.id),0)=j->>'rev'`,changes,batch),
      ...[...groups].map(([kind,items])=>record(kind==='拼写'?batch:'book:'+batch+':'+kind,kind,items)),
      stmt(`INSERT INTO word_path(id,met,last,rev,state) SELECT value->>'id',value->>'met',value->>'last',(value->>'rev')+1,value->'state' FROM json_each(?) WHERE 1 ON CONFLICT(id) DO UPDATE SET met=excluded.met,last=excluded.last,rev=excluded.rev,state=excluded.state`,changes)]
      try{await db.batch(ops)}catch(e){if((await receipt())?.digest!==digest)check(false,'同步未完成，请核对词库版本',409)}
      return await done4({reasons})
    }
    if(path==='solo-audit'&&!post){
      const days=Math.min(90,Math.max(1,Math.floor(Number(param('days')||7)||7)))
      const from=new Date(Date.parse(current)-86400000*(days-1)).toISOString().slice(0,10)
      const reasons=await all(`SELECT coalesce(json_extract(j.value,'$.reason'),'legacy_unknown') reason,coalesce(json_extract(j.value,'$.kind'),'unknown') kind,count(*) n,sum(CASE WHEN CAST(json_extract(j.value,'$.solo') AS INTEGER)=1 THEN 1 ELSE 0 END) solo,sum(CASE WHEN coalesce(json_extract(j.value,'$.clientReason'),'')<>'' AND coalesce(json_extract(j.value,'$.clientReason'),'')<>coalesce(json_extract(j.value,'$.reason'),'legacy_unknown') THEN 1 ELSE 0 END) mismatches FROM learning_batches,json_each(events) j WHERE json_extract(j.value,'$.day')>=? GROUP BY reason,kind ORDER BY n DESC`,from)
      const words=await first('SELECT count(*) total,sum(seen) seen,sum(seen AND due<=unixepoch()) due,sum(CASE WHEN due IS NULL OR due<>due THEN 1 ELSE 0 END) invalidDue FROM word_book')
      const wp=await first('SELECT min(met) minMet,max(met) maxMet,min(last) minLast,max(last) maxLast FROM word_path')
      return reply({days,from,total:reasons.reduce((n,r)=>n+r.n,0),solo:reasons.reduce((n,r)=>n+r.solo,0),reasons,words,path:wp})
    }
    if(path==='insights'&&!post){
      const span=Number(param('days')||28),s=param('s')||''
      check([7,28,90].includes(span))
      const since=n=>new Date(Date.parse(current)-86400000*(n-1)).toISOString().slice(0,10)
      const from=since(span),prior=since(span*2)
      const exam="SELECT date(created,'+8 hours') day,s,count(*) exams,sum(n) n,sum(good) good,sum(guesses) guessed,sum(unknowns) unknowns FROM history WHERE (?='' OR s=?) GROUP BY day,s"
      const grade="SELECT question->>'t' type,count(*) n,sum(earned>0) good,sum(earned>0 AND c='unmarked') solo,sum(c='guessed') guessed,sum(c='unknown') unknowns FROM v_ai_attempt_details WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY type"
      const batch=await db.batch([
       stmt(exam,s,s),stmt(grade,s,s,from),
       stmt("SELECT s,j.key day,sum(j.value) seconds FROM exam_clock JOIN attempts USING(id) JOIN papers USING(p,v),json_each(days) j WHERE (?='' OR s=?) GROUP BY s,j.key",s,s),
       stmt("SELECT day,kind,count(*) n,sum(ok) good,sum(solo) solo,sum(seconds) seconds,sum(fresh) fresh FROM study_events WHERE ?='' OR ?=(SELECT s FROM subjects WHERE name='英语') GROUP BY day,kind",s,s),
       stmt("SELECT s,k,n,good,streak,goal FROM v_ai_mastery WHERE n>0 AND (?='' OR s=?) ORDER BY n-good DESC LIMIT 80",s,s),
       stmt("SELECT word,errors,due FROM vocabulary WHERE errors>0 ORDER BY errors DESC LIMIT 8"),
       stmt("SELECT count(*) total,count(*) FILTER(WHERE NOT seen) fresh,count(*) FILTER(WHERE seen AND due<=unixepoch()) due,count(*) FILTER(WHERE seen AND due BETWEEN unixepoch()+1 AND unixepoch()+86400) soon,count(*) FILTER(WHERE seen AND due>unixepoch()+86400) later,count(*) FILTER(WHERE state->>'$.独立回忆.streak'>=2) passed FROM word_book"),
       stmt("SELECT day,kind FROM attendance ORDER BY day"),
       stmt("SELECT count(distinct p) papers FROM papers WHERE ?='' OR s=?",s,s),
       stmt("SELECT count(distinct p) done FROM history WHERE ?='' OR s=?",s,s),
       stmt("SELECT date(created,'+8 hours') day,sum(earned>0 AND c='unmarked') solo FROM grades WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY day",s,s,prior),
       stmt("SELECT CAST(j.value->>'hour' AS INTEGER)/6 slot,count(*) n FROM learning_batches,json_each(events) j WHERE j.value->>'hour' BETWEEN 0 AND 23 AND j.value->>'day'>=? GROUP BY slot",from),
       stmt("SELECT j.value->>'error' reason,count(*) n FROM learning_batches,json_each(events) j WHERE kind IN ('拼写','独立回忆','听写') AND j.value->>'day'>=? AND j.value->>'error' IS NOT NULL GROUP BY reason ORDER BY n DESC LIMIT 6",from),
       stmt("SELECT s,k,sum(CASE WHEN date(created,'+8 hours')>=? THEN n ELSE 0 END) n,sum(CASE WHEN date(created,'+8 hours')>=? THEN good ELSE 0 END) good,sum(n) total,sum(good) allGood FROM evidence WHERE (?='' OR s=?) AND date(created,'+8 hours')>=? GROUP BY s,k HAVING total>sum(CASE WHEN date(created,'+8 hours')>=? THEN n ELSE 0 END) LIMIT 80",from,from,s,s,prior,from)
      ])
      const [exams,types,clock,tools,points,hard,[words],marks,[papers],[done],solo,hours,errors4,change4]=batch.map(x=>x.results)
      return reply({hours,errors4,change4,current,from,prior,exams,types,clock,tools,points,hard,words,marks,...papers,...done,solo})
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
      const columns=isAI&&param('detail')!=='1'?'word,meaning,level,streak,tries,errors,recalls,due':'id,word,meaning,example,level,streak,tries,errors,recalls,due,info,met,added,last,state,seen,rev'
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
      const recalled=new Set();const log=[];const ids=[...new Set(events.map(e=>e.id))]
      const rows=await all("SELECT v.* FROM vocabulary v JOIN subjects u USING(s) WHERE u.name='英语' AND v.id IN(SELECT value FROM json_each(?))",JSON.stringify(ids))
      check(rows.length===ids.length,'词库已变更，请重新开始',409)
      if(rows.every(w=>w.lastBatch===batch))return reply({ok:true})
      const now=Math.floor(Date.now()/1000),original=new Map(rows.map(w=>[w.id,w.tries]))
      for(const e of events){
        const w=rows.find(x=>x.id===e.id)
        check(e.tries===w.tries,'其他设备已更新进度，请重新开始',409)
        const fresh=Number(!w.tries)
        if(e.day&&e.blind&&recalled.has(w.id))e.blind=false
        const ok=gradeWord(w,e,now)
        if(e.blind&&ok)recalled.add(w.id)
        log.push({day:realDay(e.day)?e.day:current,key:w.id,seconds:Number.isInteger(e.seconds)?Math.min(600,Math.max(0,e.seconds)):0,fresh,ok:+ok,solo:+(ok&&e.blind&&!e.help&&!e.guess&&!fresh)})
      }
      const changes=rows.map(w=>[w.id,original.get(w.id),w.tries,w.errors,w.level,w.streak,w.recalls,w.due])
      const edit=stmt(`WITH edits AS (SELECT value j FROM json_each(?))
      UPDATE vocabulary AS v SET tries=j->>2,errors=j->>3,level=j->>4,streak=j->>5,recalls=j->>6,due=j->>7,lastBatch=?
      FROM edits WHERE v.id=j->>0 AND NOT EXISTS(SELECT 1 FROM edits e LEFT JOIN vocabulary z ON z.id=e.j->>0 WHERE z.tries IS NOT (e.j->>1))`,JSON.stringify(changes),batch)
      try{await db.batch([edit,record(batch,'拼写',log)])}catch(e){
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
      const b=await first('SELECT doc FROM papers WHERE p=? AND v=?',p,v);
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
          const norm=z=>z.replace(/^ +| +$/g,'').replace(/[A-Z]/g,c=>c.toLowerCase())
          const ok=a.every((options,j)=>chosen[j]&&options.some(z=>norm(z)===norm(chosen[j])))
          return [key,chosen,r.c,+r.flag,ok?pts:0]
        }
        check(x.every(z=>typeof z==='string'&&Object.hasOwn(o,z))&&new Set(x).size===x.length&&(t==='multi'||x.length<=1)&&(r.c!=='guessed'||x.length)&&(r.c!=='unknown'||!x.length));
        return [key,x.sort(),r.c,+r.flag,JSON.stringify(x)===JSON.stringify(a.sort())?pts:0];
      });
      const days=data.days||{}
      check(typeof days==='object'&&!Array.isArray(days)&&Object.entries(days).every(([d,n])=>realDay(d)&&Number.isInteger(n)&&n>=0)&&Object.values(days).reduce((a,b)=>a+b,0)<=seconds+1,'请检查有效答题时间')
      const h=await hash(JSON.stringify([p,v,seconds,normalized,...(doubts.length?[doubts]:[])]));
      let old=await first('SELECT h FROM attempts WHERE id=?',id);
      if(!old){
        try{
          await db.batch([stmt('INSERT INTO attempts(id,h,p,v,seconds) SELECT ?,?,?,?,? WHERE ?=(SELECT max(v) FROM papers WHERE p=?)',id,h,p,v,seconds,v,p),stmt("INSERT INTO responses SELECT ?,key,value->>0,value->1,value->>2,value->>3,value->>4 FROM json_each(?)",id,JSON.stringify(normalized)),stmt("INSERT INTO exam_clock VALUES(?,?)",id,JSON.stringify(days)),...(doubts.length?[stmt("INSERT INTO doubts SELECT ?,value->>0,value->1 FROM json_each(?)",id,JSON.stringify(doubts))]:[])]);
        }catch(e){
          old=await first('SELECT h FROM attempts WHERE id=?',id);
          if(!old){check((await first('SELECT max(v) v FROM papers WHERE p=?',p)).v===v,'已有新版，请保留草稿并打开新版',409);throw e}
        }
      }
      check(!old||old.h===h,'提交编号冲突，原记录已保留',409);
      return reply({id});
    }
    if(path==='result'){
      const id=param('id'),a=await first('SELECT * FROM history WHERE id=?',id);
      check(a,'未找到已交卷记录',404);
      return reply({a,doc:JSON.parse((await first('SELECT doc FROM papers WHERE p=? AND v=?',a.p,a.revision||a.v)).doc),rows:await all('SELECT * FROM grades WHERE id=? ORDER BY i',id),changes:await all('SELECT * FROM corrections WHERE id=?',id)});
    }
    if(path==='point')return reply(await all('SELECT * FROM evidence WHERE s=? AND k=? ORDER BY seq DESC LIMIT 40',param('s'),param('k')));
    if(path==='mastery')return reply(await all('SELECT * FROM v_ai_mastery ORDER BY s,k LIMIT 101 OFFSET ?',off));
    if(path==='errors')return reply(await all("SELECT id,p,s,v,q,c,earned,chosen,pair,created,question FROM v_ai_attempt_details WHERE earned=0 OR c='guessed' ORDER BY seq DESC,i LIMIT 51 OFFSET ?",off));
    if(path==='export'){
      const table=param('table');
      check(tables.includes(table));
      return reply(await all('SELECT * FROM '+table+' ORDER BY rowid LIMIT 100 OFFSET ?',off));
    }
    return reply({error:'接口不存在'},404);
  } catch(e){return reply({error:e.msg||'服务暂不可用，请重试'},e.status||500)}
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

function cnDay(){return new Date(Date.now()+28800000).toISOString().slice(0,10)}
