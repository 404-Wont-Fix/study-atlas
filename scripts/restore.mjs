// Offline recovery intentionally writes only to a new database.
import fs from 'node:fs'
import {DatabaseSync,backup} from 'node:sqlite'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [, , file, target]=process.argv
const b=JSON.parse(fs.readFileSync(file,'utf8'))
const list=JSON.parse(fs.readFileSync('backend/app.js','utf8').match(/const tables=(\[.*?\])/)[1].replaceAll("'",'"'))
const data=b.backup_version===2?b.data:b
if(b.backup_version===2){
 assert.equal(b.schema_version,'6.2')
 assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),b.sha256)
 for(const t of ['repair_events','response_clock','exam_actions'])if(!Object.hasOwn(data,t)&&!Object.hasOwn(b.counts,t))list.splice(list.indexOf(t),1)
 assert.deepEqual(Object.keys(data).sort(),[...list].sort())
 for(const t of list)assert.equal(data[t].length,b.counts[t])
}else{
 assert.equal(b.schema,'1.0')
 console.warn('旧版缺少部分数据，不能恢复缺失的进度。')
}
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('database/init.sql','utf8'))
const triggers=db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger'").all()
db.exec('PRAGMA foreign_keys=OFF; BEGIN')
for(const x of triggers)db.exec('DROP TRIGGER "'+x.name+'"')
for(const t of list){
 if(!Object.hasOwn(data,t))continue
 assert(Array.isArray(data[t]))
 const cols=db.prepare('PRAGMA table_info('+t+')').all().map(x=>x.name)
 db.exec('DELETE FROM '+t)
 const q=db.prepare('INSERT INTO '+t+' VALUES('+cols.map(()=>'?').join(',')+')')
 for(const row of data[t]){
  assert.deepEqual(Object.keys(row).sort(),[...cols].sort())
  q.run(...cols.map(c=>row[c]))
 }
 assert.equal(db.prepare('SELECT count(*) n FROM '+t).get().n,data[t].length)
 console.log(t,data[t].length)
}
for(const x of triggers)db.exec(x.sql)
db.exec('COMMIT; PRAGMA foreign_keys=ON')
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
if(target){
 const fd=fs.openSync(target,'wx',0o600)
 fs.closeSync(fd);await backup(db,target)
 console.log('恢复完成',target)
}else console.log('预览通过，未写文件。指定第二个参数以创建全新 SQLite 文件。')
