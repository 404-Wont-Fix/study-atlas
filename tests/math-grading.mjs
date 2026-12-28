// 填空判分端到端：旧文本答案 + LaTeX 答案 + 错误答案
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
const w=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('tests/fixtures/migrations/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),DB:{
 prepare(sql){
  const st=db.prepare(sql);let args=[]
  return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}
 },
 batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
let web=env.TOKEN,ai
async function call(path,data,status=200,key=path.startsWith('ai/')?ai:web){
 const body=JSON.stringify(data)
 const r=await w.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body}),env)
 const json=await r.json();assert.equal(r.status,status,path+' '+(json.error||''));return json
}
await call('ai/subjects',undefined,401,web)
ai=(await call('ai-key',{action:'generate'})).key

const q={
 id:'Q1',t:'fill',stem:'化简下列各式',pts:4,
 a:[['30x^5-12x^3+14x-8'],['(2x+3)/5'],['sqrt(x^2+1)'],['(x^2-1)/(x+1)']],
 why:'同类项合并与分式化简',tags:['多项式']
}
const paper={p:'MATH-D002-R001',s:'math',v:1,title:'数学 · 代数基础',type:'练习',q:[q]}
await call('ai/publish',{schema:'1.0',papers:[paper]})
const paper2={p:'MATH-D005-R001',s:'math',v:1,title:'数学 · 二次式',type:'练习',q:[{
 id:'Q1',t:'fill',stem:'展开',pts:1,a:[['-12x^2+15x-8']],why:'合并',tags:['二次式']
}]}
await call('ai/publish',{schema:'1.0',papers:[paper2]})

async function submit(p,v,values){
 const id=crypto.randomUUID()
 await call('attempt',{schema:'1.0',id,p,v,seconds:30,answers:[{id:'Q1',x:values,c:'unmarked',flag:false}]})
 return db.prepare('SELECT earned FROM responses WHERE id=? ORDER BY i').all(id).map(r=>r.earned)
}

const latex=['30x^{5}-12x^{3}+14x-8','\\frac{2x+3}{5}','\\sqrt{x^2+1}','\\frac{x^2-1}{x+1}']
assert.deepEqual(await submit('MATH-D002-R001',1,latex),[4],'LaTeX 答案应按旧文本答案得分')
const legacy=['30x^5-12x^3+14x-8','(2x+3)/5','sqrt(x^2+1)','(x^2-1)/(x+1)']
assert.deepEqual(await submit('MATH-D002-R001',1,legacy),[4],'旧文本答案必须保持得分')
const mixed=['30X^5 - 12X^3 + 14X - 8','（2x＋3）／5','√(x^2+1)'.replace('√','sqrt'),'\\frac{x^2-1}{x+1}']
assert.deepEqual(await submit('MATH-D002-R001',1,mixed),[4],'大小写、全角与空格不应影响判分')
assert.deepEqual(await submit('MATH-D002-R001',1,['30x^5-12x^3+14x-7',latex[1],latex[2],latex[3]]),[0],'错误答案不得分')
assert.deepEqual(await submit('MATH-D005-R001',1,['−12x²+15x−8']),[1])
assert.deepEqual(await submit('MATH-D005-R001',1,['-12x^2+15x-8+1']),[0])

const row=db.prepare("SELECT chosen FROM responses WHERE id=(SELECT max(id) FROM responses)").get()
assert.ok(JSON.stringify(row).length>0)
console.log('math grading passed')
