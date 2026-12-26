import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync('tests/fixtures/phase2.sql','utf8'))
const upgrade=readFileSync('tests/fixtures/migrations/upgrade-6.1.sql','utf8')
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
preview.exec(readFileSync('tests/fixtures/preview.sql','utf8'))
preview.prepare("INSERT INTO ai_providers(id,name,kind,base_url,model,api_key_cipher,params) VALUES('oldpreview','Old Preview','openai','https://old.example/v1','old-model','v1.x.y','{}')").run()
preview.exec(readFileSync('tests/fixtures/migrations/upgrade-6.1-preview.sql','utf8'))
preview.exec(upgrade)
const repaired=preview.prepare('SELECT * FROM ai_providers WHERE id=?').get('oldpreview')
assert.equal(repaired.name,'Old Preview')
assert.equal(repaired.currency,'USD')
assert.equal(repaired.input_price_per_m,null)
assert.equal(repaired.free_confirmed,0)
assert.ok(preview.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ai_cost_budget'").get())
console.log('Phase 3 migration is additive and repeatable (including preview repair)')
const patch=readFileSync('tests/fixtures/migrations/upgrade-6.2.sql','utf8')
db.exec(patch);db.exec(patch)
const clean=new DatabaseSync(':memory:')
clean.exec(readFileSync('database/init.sql','utf8'))
for(const name of ['study_events','event_evidence','ai_leases','game_attempts']){
 const schema=x=>x.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(name).sql
 assert.equal(schema(clean),schema(db))
}
const old=new DatabaseSync(':memory:')
for(const path of ['tests/fixtures/phase2.sql','tests/fixtures/preview.sql','tests/fixtures/migrations/upgrade-6.1-preview.sql','tests/fixtures/migrations/upgrade-6.1.sql','tests/fixtures/migrations/upgrade-6.2.sql'])old.exec(readFileSync(path,'utf8'))
assert.equal(old.prepare("SELECT count(*) n FROM smart_migrations WHERE id='6.2-evidence-v2'").get().n,1)
console.log('Upgrade 6.2 / preview / idempotence passed')
