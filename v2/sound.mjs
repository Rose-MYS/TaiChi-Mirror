// The animation clock owns seeking and loops. Guide audio may be a cue bank or a continuous take.
export function soundtrack(assets,redraw){
 const head=document.querySelector('header')
 const panel=document.createElement('div')
 panel.id='soundtrack'
 panel.innerHTML='<select id="voice" aria-label="声音"><option value="teacher">老师原声</option><option value="guide">中文口令</option><option value="off">静音</option></select><input type="range" min="0" max="100" value="85" aria-label="音量" id="volume"><button id="unlock" hidden>点此开声</button>'
 head.append(panel)
 const mode=panel.querySelector('select'),gain=panel.querySelector('input'),retry=panel.querySelector('button')
 const style=document.createElement('style')
 style.textContent=`#soundtrack{display:flex;align-items:center;margin-left:14px;gap:10px}header small{margin-left:auto}#voice{background:#e1efe9;color:#1c6157;font-size:13px;border:1px solid #cbded5;border-radius:11px;padding:0 7px;min-height:37px;cursor:pointer}#volume{margin:0;padding:0;width:76px;min-width:0;height:38px;cursor:pointer;accent-color:#19685d;appearance:auto}#volume::-webkit-slider-thumb{appearance:auto}#unlock{font-size:13px;padding:0 6px;color:#8a3f19}#soundtrack audio{display:none}#soundtrack [hidden]{display:none!important}#soundtrack select:disabled{opacity:.6}#original{position:absolute;bottom:6px;right:7px;font-size:12px;background:#f0faf5ed;min-height:35px}#original:disabled{opacity:1;color:#48655c}@media(max-width:860px){#volume{display:none}#soundtrack{margin-left:0;gap:2px}#voice{padding:0 3px;font-size:12px}header{gap:4px}header #note{font-size:10px;max-width:76px}}@media(max-width:420px){header #title{max-width:83px}header #note{max-width:65px}}@media(max-width:357px){header #title{display:none}}`
 document.head.append(style)
 function track(name){
   const source=assets[name]
   const a=document.createElement('audio')
   a.id=name;a.preload=name==='routineAudio'?'none':'auto';a.preservesPitch=true;a.volume=.85
   if(source.url)a.src=source.url
   else{
     const encoded=source.base64||source
     const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),s=>s.charCodeAt(0))
     a.src=URL.createObjectURL(new Blob([bytes],{type:source.type||'audio/mpeg'}))
   }
   panel.append(a)
   a.onerror=()=>{retry.hidden=false;retry.textContent='音频解码失败'}
   return a
 }
 const teacher=assets.teacher?track('teacher'):null,guide=track('guide')
 if(!teacher){mode.options[0].hidden=true;mode.value='guide'}
 const routine=assets.routineAudio?track('routineAudio'):null
 const tracks=[teacher,routine,guide].filter(Boolean)
 if(routine)mode.options[1].textContent='合成口令'
 const box=document.querySelector('#videoBox')
 const origin=document.createElement('button')
 if(box&&teacher){
   origin.id='original';box.append(origin)
   origin.onclick=()=>{mode.value=mode.value==='teacher'?'guide':'teacher';mode.onchange()}
 }
 const titles=(assets.cues||[]).flatMap((cue,i)=>cue[3]?[i]:[])
 let priorSequence=false
 let choice=mode.value,current='',wasPlaying=false,previous=-1,index=-1,token=0,timer,blocked=false
 function pause(){
   clearTimeout(timer);token++;for(const track of tracks)track.pause()
 }
 function start(audio){
   const serial=++token
   audio.play().then(()=>{if(serial===token)retry.hidden=true}).catch(e=>{
     if(serial!==token||e.name==='AbortError')return
     blocked=true;retry.hidden=false
   })
 }
 function speak(k){
   const [,offset,duration]=assets.cues[k]
   clearTimeout(timer);guide.pause();guide.currentTime=offset
   const end=offset+duration+.025
   start(guide)
   const serial=token
   function check(){
     if(token!==serial)return
     if(guide.currentTime>=end){guide.pause();return}
     timer=setTimeout(check,Math.min(100,Math.max(10,800*(end-guide.currentTime))))
   }
   check()
 }
 retry.onclick=()=>{blocked=false;wasPlaying=false;redraw()}
 mode.onchange=()=>{
   choice=mode.value
   if(choice!=='off'&&Number(gain.value)===0){gain.value=85;gain.oninput()}
   blocked=false;retry.hidden=true;redraw()
 }
 gain.oninput=()=>{for(const track of tracks)track.volume=Number(gain.value)/100}
 return (t,playing,speed,compact=false,recall=false,sequence=null,sourceRate=speed)=>{
   if(!!sequence!==priorSequence){
     pause();wasPlaying=false;index=-1;priorSequence=!!sequence
     blocked=false;retry.hidden=true
   }
   const original=sequence?routine:teacher
   // Earlier courses have no routine recording or variable-rate original.
   const forceGuide=!original||(!routine&&(compact||speed<.5||recall))
   const active=forceGuide&&choice==='teacher'?'guide':choice
   if(routine)mode.options[0].textContent=sequence?'演练原声':'老师原声'
   mode.options[0].disabled=forceGuide
   mode.value=active
   mode.title=original?'切换原声、口令或静音':'切换中文口令或静音'
   origin.disabled=forceGuide
   origin.textContent=forceGuide?'短口令模式':active==='teacher'?'关闭原声':'开启原声'
   if(active!==current){pause();wasPlaying=false;current=active}
   if(!playing||active==='off'||blocked){
     if(wasPlaying)pause()
     wasPlaying=false;return
   }
   const reset=!wasPlaying||t<previous-.005
   if(active==='teacher'||assets.continuous){
     const track=active==='teacher'?original:guide
     // The compact clock only accelerates pauses. Keep the source cursor on
     // the same pose even when the requested rate exceeds the media limit.
     const rate=Math.max(.25,Math.min(16,Math.round(sourceRate*100)/100))
     if(Math.abs(track.playbackRate-rate)>.009)track.playbackRate=rate
     if(reset||(!track.seeking&&Math.abs(track.currentTime-t)>.22))track.currentTime=t
     if(track.paused)start(track)
   }else{
     const k=sequence?titles[sequence.steps.findLastIndex(s=>s.start<=t)]:assets.cues.findLastIndex(([at,,duration,title])=>at-(title?0:.72)<=t)
     if(k>=0&&(reset||k!==index))speak(k)
     index=k
   }
   previous=t;wasPlaying=true
 }
}
