import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'atlas-check-'))
try{
 const before=join(dir,'before.sqlite'),copy=join(dir,'after.sqlite')
 const src=new DatabaseSync(before)
 const read=file=>readFileSync(file,'utf8')
 src.exec(read('tests/fixtures/phase2.sql'));src.exec(read('tests/fixtures/migrations/upgrade-6.1.sql'))
 src.exec("INSERT INTO vocabulary(id,s,word,meaning) VALUES('abc','en','home','家'); INSERT OR REPLACE INTO word_ability(word_id,ability,stability,due) VALUES('abc','meaning_en_zh',6.5,1234567)")
 src.close()
 const snapshot=()=>spawnSync(process.execPath,['scripts/snapshot.mjs',before,copy])
 assert.equal(snapshot().status,0)
 assert.notEqual(snapshot().status,0)
 const restored=new DatabaseSync(copy)
 restored.exec(read('tests/fixtures/migrations/upgrade-6.2.sql'))
 const row=restored.prepare("SELECT stability,due FROM word_ability WHERE word_id='abc'").get()
 assert.equal(row.stability,6.5);assert.equal(row.due,1234567)
 restored.close()
 console.log('Before-upgrade SQLite backup, overwrite refusal and evidence recovery OK')
}finally{rmSync(dir,{recursive:true,force:true})}
