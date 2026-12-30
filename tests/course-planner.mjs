import assert from 'node:assert/strict'
import {composeCourse} from '../backend/learning/course.js'
const course=composeCourse({
  words:[{id:'a',word:'apple',meaning:'苹果',seen:false,mastery:0},{id:'b',word:'coffee',meaning:'咖啡',seen:true,mastery:1}],
  history:[{word:'coffee',ok:0,help:1,retry:0}],max:8,
})
assert.equal(course.source,'deterministic')
assert.ok(course.steps.length > 0)
assert.ok(course.steps.every(x => ['image','meaning','listen'].includes(x.plugin)))
assert.ok(course.steps.every(x => x.pluginVersion === 1 && typeof x.guided === 'boolean'))
assert.ok(course.plugins.some(x => x.id === 'talk'))
console.log('Deterministic course planner contract passed')
