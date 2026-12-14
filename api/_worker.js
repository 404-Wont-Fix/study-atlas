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
  const url=new URL(req.url), path=url.pathname.slice(5), origin=req.headers.get('Origin');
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
    if(url.pathname==='/'||url.pathname==='/api/health') return reply({service:'study-atlas-api',version:'1.0',api:1,release:'1.3'});
    check(url.pathname.startsWith('/api/'),'接口不存在',404);
    const post=req.method==='POST';
    check(post||req.method==='GET','方法无效',405);
    const auth=req.headers.get('Authorization')||'';
    check(/^Bearer sy1_[a-f0-9]{64}$/.test(auth),'请检查拾页 Token',401);
    const key=auth.slice(7), seed=await hash(env.TOKEN||'');
    check(/^sy1_[a-f0-9]{64}$/.test(env.TOKEN||''),'请配置 TOKEN',503);
    const owner=await first('SELECT digest FROM owner_auth WHERE singleton=1');
    // Rotations apply only to the current deployment token.
    const active=owner?.digest.startsWith(seed+'.')?owner.digest.slice(65):seed;
    check(await hash(key)===active,'Token 已失效，请重新绑定',401);
    if(path==='check')return reply({version:(await first('SELECT version FROM system_meta')).version});
    let data;
    if(post){
      check(req.headers.get('content-type')?.startsWith('application/json'));
      check(Number(req.headers.get('content-length')??Infinity)<=131072,'请求超过 128 KB',413);
      try {data=await req.json()}catch{check(false)}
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
    if(path==='home'){
      const queries=['SELECT version FROM system_meta','SELECT * FROM subjects','SELECT * FROM v_ai_paper_summary ORDER BY created DESC,p LIMIT 101 OFFSET ?','SELECT * FROM history ORDER BY seq DESC LIMIT 51','SELECT t.*,a.p,b.s FROM tasks t JOIN attempts a USING(id) JOIN papers b USING(p,v) WHERE done=0 ORDER BY due LIMIT 100','SELECT p,v,count(*) times FROM attempts GROUP BY p,v'];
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

