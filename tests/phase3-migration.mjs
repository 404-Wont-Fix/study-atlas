import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const db=new DatabaseSync(':memory:')
db.exec(execFileSync('git',['show','4455776:database/init.sql'],{encoding:'utf8'}))
const upgrade=readFileSync('database/upgrade-6.1.sql','utf8')
db.exec(upgrade)
db.exec(upgrade)
for(const table of ['learner_settings_user','ai_config','ai_budget','ai_requests','ai_cache','ai_usage','ai_providers','ai_cost_budget','ai_cost_usage']){
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table),table)
}
const columns=db.prepare('PRAGMA table_info(ai_providers)').all().map(row=>row.name)
for(const column of ['currency','input_price_per_m','output_price_per_m','cached_input_price_per_m','daily_cost_limit','free_confirmed']){
  assert.ok(columns.includes(column),column)
}
assert.ok(!columns.includes('input_neurons_per_m'))
assert.ok(db.prepare('PRAGMA table_info(ai_cost_budget)').all().some(row=>row.name==='limit_cost'))
assert.ok(db.prepare('PRAGMA table_info(ai_cost_usage)').all().some(row=>row.name==='cached_tokens'))
const config=JSON.parse(db.prepare('SELECT json FROM ai_config WHERE singleton=1').get().json)
assert.equal(config.enabled,false)
assert.ok(config.allowedModels.includes('@cf/google/gemma-4-26b-a4b-it'))
db.prepare('INSERT INTO learner_settings_user(user_key,json) VALUES(?,?)').run('u1','{"dailyNew":0}')
assert.equal(db.prepare('SELECT count(*) n FROM learner_settings_user').get().n,1)

const preview=new DatabaseSync(':memory:')
preview.exec(execFileSync('git',['show','a2a27d4:database/upgrade-6.1.sql'],{encoding:'utf8'}))
preview.prepare("INSERT INTO ai_providers(id,name,kind,base_url,model,api_key_cipher,params) VALUES('oldpreview','Old Preview','openai','https://old.example/v1','old-model','v1.x.y','{}')").run()
preview.exec(readFileSync('database/upgrade-6.1-preview.sql','utf8'))
preview.exec(upgrade)
const repaired=preview.prepare('SELECT * FROM ai_providers WHERE id=?').get('oldpreview')
assert.equal(repaired.name,'Old Preview')
assert.equal(repaired.currency,'USD')
assert.equal(repaired.input_price_per_m,null)
assert.equal(repaired.free_confirmed,0)
assert.ok(preview.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ai_cost_budget'").get())
console.log('Phase 3 migration is additive and repeatable (including preview repair)')
