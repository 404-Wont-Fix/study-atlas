import assert from 'node:assert/strict'
import {deterministicScenePlan,sceneManifest,validateScenePlan} from '../backend/learning/scenes.js'
const manifest=sceneManifest()
assert.ok(manifest.some(x=>x.id==='story-node'))
assert.ok(manifest.some(x=>x.plugins.includes('talk')))
const plan=deterministicScenePlan([{id:'1',word:'apple',meaning:'苹果'}])
const valid=validateScenePlan(plan,{words:[{word:'apple'}],assets:[]})
assert.equal(valid.nodes[0].template,'word-picture')
assert.throws(()=>validateScenePlan({nodes:[{id:'x',template:'unknown',plugins:[],data:{}}]},{words:[]}))
assert.throws(()=>validateScenePlan({nodes:[{id:'x',template:'word-picture',plugins:['talk'],data:{}}]},{words:[]}))
assert.throws(()=>validateScenePlan({nodes:[{id:'x',template:'word-picture',plugins:['image'],data:{word:'secret'}}]},{words:[{word:'apple'}]}))
console.log('Scene template composition contract passed')
