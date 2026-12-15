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
const tables=['subjects','points','attempts','responses','tasks','audit','system_meta'];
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
    if(url.pathname==='/'||url.pathname==='/api/health') return reply({service:'study-atlas-api',version:'1.0',api:1,release:'2.2'});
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
      const routes=post?['publish','subject','category','regrade']:['check','subjects','context','papers','paper','attempts','answers','report','shelf','catalog','mistakes','point'];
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
      const max=isAI&&path==='publish'?524288:131072;check(Number(req.headers.get('content-length')??0)<=max,'请求体过大',413);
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
        const fields=full?"*,json_extract(groups_md,'$.'||json_quote(json_extract(question,'$.g'))) material":"id,p,v,s,i,q,chosen,c,flag,original,earned,revision";
        const rows=await all('SELECT '+fields.replace('*,','id,p,v,s,i,q,chosen,c,flag,original,earned,revision,question,')+' FROM '+(full?'v_ai_attempt_details':'grades')+' WHERE '+where.join(' AND ')+' ORDER BY i LIMIT ? OFFSET ?',...args,full?11:31,off);
        const size=full?10:30;
        if(!rows.length&&!off)check(await first('SELECT id FROM attempts WHERE id=?',id),'提交不存在',404);
        return reply({rows:rows.slice(0,size).map(r=>({...r,chosen:JSON.parse(r.chosen),...(full?{question:JSON.parse(r.question)}:{})})),next:rows.length>size?off+size:null});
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
      const s=data.s||'s_'+crypto.randomUUID().slice(0,12)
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
        fields="id,p,s,v,i,q,c,earned,chosen,created,question,json_extract(groups_md,'$.'||json_quote(json_extract(question,'$.g'))) material"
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
      const queries=['SELECT version FROM system_meta','SELECT * FROM subjects','SELECT z.*,(SELECT count(*) FROM papers b WHERE b.p=z.p) versions FROM v_ai_paper_summary z ORDER BY created DESC,p LIMIT 101 OFFSET ?','SELECT * FROM history ORDER BY seq DESC LIMIT 51','SELECT t.*,a.p,b.s FROM tasks t JOIN attempts a USING(id) JOIN papers b USING(p,v) WHERE done=0 ORDER BY due LIMIT 100','SELECT p,v,count(*) times FROM attempts GROUP BY p,v'];
      const rows=await db.batch(queries.map(s=>s.includes('?')?stmt(s,off):stmt(s)));
      return reply(Object.fromEntries(['meta','subjects','papers','history','tasks','counts'].map((k,i)=>[k,rows[i].results])));
    }
    if(path==='history')return reply(await all('SELECT * FROM history ORDER BY seq DESC LIMIT 51 OFFSET ?',off));
    if(path==='paper'){
      const b=await first('SELECT doc FROM papers WHERE p=? AND v=?',param('p'),param('v'));
      check(b,'没有找到此版本',404);
      const {p,v,s,title,type,note,groups,q}=JSON.parse(b.doc);
      return reply({p,v,s,title,type,note,groups,q:q.map(({id,t,stem,o,pts,g})=>({id,t,stem,o,pts,g}))});
    }
    if(path==='attempt'&&post){
      const {id,p,v,seconds,answers}=data;
      check(data.schema==='1.0'&&typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)&&typeof p==='string'&&Number.isSafeInteger(v)&&Number.isInteger(seconds)&&seconds>=0&&seconds<31536000&&Array.isArray(answers));
      const b=await first('SELECT doc FROM papers WHERE p=? AND v=?',p,v);
      check(b,'无此试卷',404);
      const {q}=JSON.parse(b.doc);
      check(answers.length===q.length);
      const normalized=q.map(({id:key,t,o,a,pts},i)=>{
        const r=answers[i];
        check(r&&r.id===key&&Array.isArray(r.x)&&typeof r.flag==='boolean'&&['guessed','unknown','unmarked'].includes(r.c));
        const x=r.x;
        check(x.every(z=>typeof z==='string'&&Object.hasOwn(o,z))&&new Set(x).size===x.length&&(t==='multi'||x.length<=1)&&(r.c!=='guessed'||x.length)&&(r.c!=='unknown'||!x.length));
        return [key,x.sort(),r.c,+r.flag,JSON.stringify(x)===JSON.stringify(a.sort())?pts:0];
      });
      const h=await hash(JSON.stringify([p,v,seconds,normalized]));
      let old=await first('SELECT h FROM attempts WHERE id=?',id);
      if(!old){
        try{
          await db.batch([stmt('INSERT INTO attempts(id,h,p,v,seconds) SELECT ?,?,?,?,? WHERE ?=(SELECT max(v) FROM papers WHERE p=?)',id,h,p,v,seconds,v,p),stmt("INSERT INTO responses SELECT ?,key,value->>0,value->1,value->>2,value->>3,value->>4 FROM json_each(?)",id,JSON.stringify(normalized))]);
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
    if(path==='errors')return reply(await all("SELECT id,p,s,v,q,c,earned,chosen,created,question FROM v_ai_attempt_details WHERE earned=0 OR c='guessed' ORDER BY seq DESC,i LIMIT 51 OFFSET ?",off));
    if(path==='export'){
      const table=param('table');
      check(tables.includes(table));
      return reply(await all('SELECT * FROM '+table+' ORDER BY rowid LIMIT 100 OFFSET ?',off));
    }
    return reply({error:'接口不存在'},404);
  } catch(e){return reply({error:e.msg||'服务暂不可用，请重试'},e.status||500)}
 }
};

