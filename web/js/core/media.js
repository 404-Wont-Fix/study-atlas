// One playback channel. Optional remote playback is handled by the TypeScript adapter.
let speechSeq=0,audioTrack,finishTrack,voiceRate=.92,voiceID='',recorder,mic,clipURL,recordSeq=0,recordStop
const voices=()=>window.speechSynthesis?.getVoices?.()?.filter(v=>/^en[-_]/i.test(v.lang))||[]
function feedbackAudio(msg){
 const box=$('dialog[open] #soundStatus')||$('#soundStatus')
 if(box)box.textContent=msg
 else if(msg&&msg!=='播放中')toast(msg)
}
function stopSound(){
 speechSeq++
 Atlas.stopRemote()
 if(audioTrack){audioTrack.pause();audioTrack.onended=audioTrack.onerror=null;audioTrack=null}
 window.speechSynthesis?.cancel()
 finishTrack?.(false);finishTrack=null
 document.querySelectorAll('.playing').forEach(x=>x.classList.remove('playing'))
 feedbackAudio('')
}
function sound(src,{speech=false,rate=1,loop=false,el,words}={}){
 if(recorder?.state==='recording'){feedbackAudio('请先停止录音');return Promise.resolve(false)}
 stopSound()
 const seq=speechSeq
 return new Promise(resolve=>{
  let timeout,tracking
  const finish=(ok,msg='')=>{
   clearTimeout(timeout)
   if(seq!==speechSeq)return resolve(false)
   tracking?.clear();finishTrack=null
   feedbackAudio(msg);el?.classList.remove('playing')
   if(ok&&loop&&$('#repeatVoice')?.checked){setTimeout(()=>{if(seq===speechSeq)sound(src,{speech,rate,loop,el})},500)}
   resolve(ok)
  }
  finishTrack=()=>{tracking?.clear();clearTimeout(timeout);resolve(false)}
  try{
   el?.classList.add('playing');if($('#soundStatus'))feedbackAudio('播放中')
   if(speech){
    const browser=()=>{
    if(seq!==speechSeq)return
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return finish(false,'设备不支持语音合成，请换用支持英语语音的浏览器。')
    if(!src.trim())return finish(false,'请先输入英文内容')
    const u=new SpeechSynthesisUtterance(src),list=voices(),voice=list.find(v=>v.voiceURI===voiceID)||list.find(v=>v.lang===voice6.lang&&v.localService)||list.find(v=>v.lang===voice6.lang)||list.find(v=>v.lang==='en-GB'&&v.localService)||list.find(v=>v.lang==='en-GB')||list[0]
    if(voice)u.voice=voice
    u.lang=voice?.lang||'en-GB';u.rate=rate;u.volume=voice6.volume;u.pitch=voice6.pitch
    if(words){tracking=follow53(words,rate,el);u.onboundary=e=>{if(seq===speechSeq&&finishTrack)tracking.boundary(e)}}
    u.onstart=()=>{if(seq===speechSeq&&finishTrack){tracking?.start();el?.closest('.work4')?.classList.add('receiving')}};u.onend=()=>finish(true);u.onerror=()=>finish(false,'朗读失败，请检查英语语音包、音色及音量。')
    window.speechSynthesis.speak(u)
    timeout=setTimeout(()=>{if(seq===speechSeq){finish(false,'朗读超时，请更换音色');window.speechSynthesis.cancel()}},Math.max(12000,src.length*950))
    }
    if(!Atlas.remoteSpeech(src,rate,voice6.volume,{
     start:()=>{if(words){tracking=follow53(words,rate,el);tracking.start()}},
     done:()=>finish(true),cancelled:()=>finish(false),fallback:()=>{try{browser()}catch{finish(false,'浏览器朗读失败')}}
    }))browser()
   }else{
    const t=audioTrack=new Audio(src)
    t.playbackRate=rate;t.onended=()=>finish(true)
    t.onerror=()=>finish(false,'音频加载失败，请重试')
    t.play().catch(()=>finish(false,'未能播放，请再次点击播放按钮'))
   }
  }catch{finish(false,'设备未能播放音频')}
 })
}
function pronounce(word,opts={}){return sound(word,{speech:true,rate:voiceRate,...opts})}
const hear=(file,el,rate=1)=>sound('/audio/'+file+'.mp3',{el,rate})
function refreshVoices(){
 const sel=document.querySelector('#voices')
 if(!sel)return
 sel.innerHTML='<option value="">自动选择 · 优先英音</option>'+voices().map(v=>'<option value="'+E(v.voiceURI)+'">'+E(v.name)+' · '+E(v.lang)+'</option>').join('')
 sel.value=voiceID
 sel.onchange=()=>{stopSound();voiceID=sel.value;voice6.uri=voiceID;voice6.lang=voices().find(v=>v.voiceURI===voiceID)?.lang||'en-GB';saveAudio6()}
}
window.speechSynthesis?.addEventListener('voiceschanged',refreshVoices)
function stopMic(){
 clearTimeout(recordStop)
 if(recorder?.state==='recording')recorder.stop()
 mic?.getTracks().forEach(t=>t.stop());mic=null
}
function disposeRecording(){
 recordSeq++;stopMic();recorder=null
 if(clipURL)URL.revokeObjectURL(clipURL)
 clipURL=null
}
async function recordVoice(){
 stopSound()
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return feedbackAudio('当前浏览器不支持录音。请使用 HTTPS 和支持录音的设备。')
 if(recorder?.state==='recording'){stopMic();return}
 disposeRecording()
 const key=recordSeq,b=$('#micStart');b.disabled=true
 try{
  feedbackAudio('等待麦克风授权…')
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(key!==recordSeq||!b.isConnected){stream.getTracks().forEach(t=>t.stop());return}
  mic=stream
  const m=recorder=new MediaRecorder(stream),chunks=[]
  m.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  m.onerror=()=>{stopMic();feedbackAudio('录音中断，请检查设备')}
  m.onstop=()=>{
   if(key!==recordSeq)return
   stopMic();b.textContent='重新录制';b.classList.remove('tracking')
   if(!chunks.length)return feedbackAudio('未收到音频，请重新录制')
   clipURL=URL.createObjectURL(new Blob(chunks,{type:m.mimeType}))
   feedbackAudio('录音已就绪 · 关闭工具即清除')
  }
  m.start();b.classList.add('tracking');b.textContent='停止录音';feedbackAudio('录音中 · 最长 60 秒');recordStop=setTimeout(stopMic,60000)
 }catch(e){if(key===recordSeq){stopMic();feedbackAudio(e.name==='NotAllowedError'?'未授权麦克风，可在浏览器权限中开启。':'找不到可用麦克风，或设备正被占用。')}}
 finally{b.disabled=false}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSound();stopMic()}})
window.addEventListener('pagehide',()=>{stopSound();disposeRecording()})
