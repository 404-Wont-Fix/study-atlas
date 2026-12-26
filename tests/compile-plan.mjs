import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {webcrypto} from 'node:crypto'

const context={
 crypto:webcrypto,
 structuredClone,
 console,
 setTimeout,
 clearTimeout,
 document:{addEventListener(){},querySelectorAll(){return[]}},
 $(){throw new Error('DOM helper should not be used')},
 ls:{getItem(){return null}},
 prefix:'test.',
 plan4:()=>({}),
 api(){throw new Error('api should not be used')},
 scope4:[],
 mix:rows=>rows.slice().reverse(),
 prompt4:(r,i,kind)=>({i,kind}),
 lesson:()=>({}),
}
vm.createContext(context)
vm.runInContext(readFileSync('web/js/learning/night.js','utf8'),context,{filename:'web/js/learning/night.js'})
const compile5=context.compile5
assert.equal(typeof compile5,'function')

const seen=(id,word)=>({id,word,seen:true,state:{},info:{}})
const fresh=(id,word)=>({id,word,seen:false,state:{},info:{}})

// Seen words must never enter newIds / receive study=true.
let r=compile5(
 {modes:['初识','拼写'],counts:{},size:3,rounds:1,flow:'ordered'},
 {rows:[seen('a','alpha'),fresh('b','bravo'),seen('c','charlie')],pool:[]}
)
assert.deepEqual([...r.newIds], [1])
assert.equal(r.phase,'deal')
assert.equal(r.queue.filter(q=>q.study).length,1)
assert.equal(r.queue.find(q=>q.study).i,1)

// An all-seen review pass must not re-deal cards or mark study.
r=compile5(
 {modes:['初识','拼写'],counts:{},size:3,rounds:1,flow:'ordered'},
 {rows:[seen('a','alpha'),seen('b','bravo'),seen('c','charlie')],pool:[]}
)
assert.equal(r.newIds.length,0)
assert.equal(r.phase,'test')
assert.equal(r.queue.length,3)
assert.equal(r.queue.filter(q=>q.study).length,0)
assert.equal(r.queue[0].study,false)

// A fresh-only pass still deals the one new word.
r=compile5(
 {modes:['初识','拼写'],counts:{},size:3,rounds:1,flow:'ordered'},
 {rows:[fresh('a','alpha')],pool:[]}
)
assert.deepEqual([...r.newIds], [0])
assert.equal(r.queue[0].study,true)

console.log('Plan compiler newIds and study flags passed')
