import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const db=new DatabaseSync(':memory:')
db.exec(execFileSync('git',['show','4455776:database/init.sql'],{encoding:'utf8'}))
const upgrade=readFileSync('database/upgrade-6.1.sql','utf8')
db.exec(upgrade)
db.exec(upgrade)
for(const table of ['learner_settings_user','ai_config','ai_budget','ai_requests','ai_cache','ai_usage']){
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table),table)
}
const config=JSON.parse(db.prepare('SELECT json FROM ai_config WHERE singleton=1').get().json)
assert.equal(config.enabled,false)
assert.ok(config.allowedModels.includes('@cf/google/gemma-4-26b-a4b-it'))
db.prepare('INSERT INTO learner_settings_user(user_key,json) VALUES(?,?)').run('u1','{"dailyNew":0}')
assert.equal(db.prepare('SELECT count(*) n FROM learner_settings_user').get().n,1)
console.log('Phase 3 migration is additive and repeatable')
