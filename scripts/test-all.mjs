import {spawn} from 'node:child_process'
import {readdirSync} from 'node:fs'
function test(cmd,args){
 return new Promise(resolve=>{
 const child=spawn(cmd,args,{stdio:'inherit'})
 child.on('error',()=>resolve(false));child.on('close',code=>{console.log(code===0?'PASS':'FAIL',args.join(' '));resolve(code===0)})
 })
}
if(!await test(process.execPath,['scripts/build-api.mjs']))process.exit(1)
let ok=await test(process.execPath,['--check','api/_worker.js'])
const files=readdirSync('tests')
for(const f of files.filter(x=>x.endsWith('.mjs')&&x!=='fixture.mjs'))if(!await test(process.execPath,['tests/'+f]))ok=false
if(!process.argv.includes('--node')){
 const browser=files.filter(x=>/^(dashboard13|core101-ui|design10|routes10|mathpad|scratch|phase.*-ui|atelier|rail|rail-touch|typewriter|journey|smoke-ui|phase8-.*|practice-ui)\.py$/.test(x))
 for(const x of browser)if(!await test(process.env.PYTHON||'python',['tests/'+x]))ok=false
}
if(!ok)process.exitCode=1
