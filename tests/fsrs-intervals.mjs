import assert from 'node:assert/strict'
import {newAbilityCard, reviewAbility} from '../backend/learning/scheduler.js'

const DAY=86400
let row=await newAbilityCard('meaning_en_zh',DAY,'fsrs:test')
row={...row,n:0,good:0,solo:0,streak:0,solo_days:0,reps:0}

let last=0
for(const days of [1,3,7,30]){
 const at=(days+1)*DAY
 const before=Number(row.stability)||0
 const reviewed=await reviewAbility('meaning_en_zh',row,{at,ok:true,solo:true,help:false,guess:false,durationMs:3000,cardKey:'fsrs:test'})
 row={...row,...reviewed,n:row.n+1,good:row.good+1,solo:row.solo+1,streak:row.streak+1,reps:row.reps+1,solo_days:row.solo_days+1}
 assert.ok(row.due>at,'due should be in the future at day '+days)
 assert.ok(Number(row.stability)>=before,'stability should not decrease at day '+days)
 assert.ok(row.due>=last,'due should not move backwards at day '+days)
 last=row.due
}
const stable=Number(row.stability)
const lapses=Number(row.lapses)
const failed=await reviewAbility('meaning_en_zh',row,{at:40*DAY,ok:false,solo:false,help:false,guess:false,durationMs:3000,cardKey:'fsrs:test'})
assert.ok(Number(failed.stability)<=stable,'Again should not increase stability')
assert.ok(Number(failed.lapses)>=lapses,'Again should record a lapse')
console.log('FSRS 1/3/7/30 day interval checks passed')
