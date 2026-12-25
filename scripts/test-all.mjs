import {spawn} from 'node:child_process'
import {readdirSync} from 'node:fs'
function test(cmd,args){
 return new Promise(resolve=>{
 const child=spawn(cmd,args,{stdio:'inherit',shell:process.platform==='win32'})
 child.on('error',()=>resolve(false));child.on('close',code=>{console.log(code===0?'PASS':'FAIL',args.join(' '));resolve(code===0)})
 })
}
if(!await test(process.execPath,['scripts/build-api.mjs']))process.exit(1)
let ok=await test(process.execPath,['--check','api/_worker.js'])
const files=readdirSync('tests')
for(const f of files.filter(x=>x.endsWith('.mjs')&&x!=='fixture.mjs'))if(!await test(process.execPath,['tests/'+f]))ok=false
if(!process.argv.includes('--node')){
 const results=await Promise.all(files.filter(x=>/^(phase.*-ui|browser|practice-ui)\.py$/.test(x)).map(x=>test(process.env.PYTHON||'python',['tests/'+x])))
 if(!results.every(Boolean))ok=false
}
if(!ok)process.exitCode=1
