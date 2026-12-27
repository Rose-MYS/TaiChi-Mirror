import {rounds} from './rounds.mjs'
import {bindSpeed} from '../v2/speed.mjs'
import {soundtrack} from '../v2/sound.mjs'
import {init} from './view.mjs'
import {Player,validate} from '../v2/player.mjs'
import {names as clothes,frog} from './rig.mjs'
const data=JSON.parse(document.getElementById('assets').textContent)
const lesson=data.course
const $=q=>document.querySelector(q),box=$('#stage'),seek=$('#seek')
function button(parent,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(parent).append(b);return b
}
const toggle=(q,on)=>{const b=$(q);b.classList.toggle('active',on);b.ariaPressed=String(on)}
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
async function boot(){
 const course=lesson
 for(const c of [course,course.performance].filter(Boolean))validate(c,c.duration)
 let storage
 try{storage=window.localStorage;storage.getItem('mirror')}catch{$('#store').textContent='当前浏览器无法保存进度'}
 const p=new Player(course,storage)
 const repetition=course.cues?rounds(p,update):null
 if(repetition){
   const at=new URLSearchParams(location.hash.slice(1)).get('t')
   if(at&&Number.isFinite(Number(at)))p.seek(Number(at))
 }
 const castKey=data.castKey||'mirror:cast4'
 let role=data.defaultRole||(data.online?'man':'plain'),outfit='plain',layout='solo',com=false,fun=-1,prior=false,lock=0,loading=false
 try{
   const v=JSON.parse(storage.getItem(castKey))
   if(v&&Object.hasOwn(clothes,v.role))role=v.role
   if(v&&Object.hasOwn(clothes,v.outfit)&&frog(v.outfit))outfit=v.outfit
 }catch{}
 const model=await init(box,data,role)
 $('#load').hidden=true
 const roles=['plain','jade','man'],looks=['plain','bamboo','red','sport']
 function picker(id,k,text){
   const b=button(id,text,()=>wear(k==='frog'?outfit:k))
   const pic=document.createElement('img');pic.src=data.icons[k==='frog'?'plain':k];pic.alt=''
   b.prepend(pic);b.dataset.role=k;b.title=text;return b
 }
 const cast=roles.map((k,i)=>picker('#roles',i?k:'frog',i?clothes[k]:'奶蛙'))
 const wardrobe=looks.map(k=>picker('#clothes',k,clothes[k]))
 function active(b,on){b.classList.toggle('active',on);b.ariaPressed=String(on)}
 function dress(){
    cast.forEach((b,i)=>active(b,i?role===roles[i]:frog(role)))
    wardrobe.forEach((b,i)=>active(b,role===looks[i]))
    $('#clothes').hidden=$('#laugh').hidden=!frog(role)
    $('#laugh').textContent=fun>=0?'回到练习':'高兴模式'
    $('#emote').hidden=fun<0
    document.body.classList.toggle('happy',fun>=0)
    for(const q of ['aside','section','.bar','.lens','#faceview','#videoBox'])$(q).inert=fun>=0
 }
 async function wear(k){
    const serial=++lock
    if(k===role){$('#load').hidden=true;return}
    $('#load').hidden=false;$('#load').textContent='正在换装…'
    try{
       const next=await model.get(k)
       if(serial!==lock)return
       if(fun>=0&&!frog(k))endLaugh()
       role=k;if(frog(k))outfit=k
       try{storage.setItem(castKey,JSON.stringify({role,outfit}))}catch{}
       model.wear(k,next);dress();update()
    }catch(e){$('#help').textContent='换装失败，'+e.message}
    finally{if(lock===serial)$('#load').hidden=true}
 }
 function endLaugh(){
    fun=-1;p.playing=prior;prior=false;dress()
 }
 $('#laugh').onclick=()=>{
    if(fun>=0)endLaugh()
    else{prior=p.playing;p.playing=false;fun=0;dress()}
    update()
 }
 dress()
 $('#title').textContent=course.title;$('#note').textContent=course.sourceNote
 seek.max=course.duration;$('#total').textContent=stamp(course.duration)
 $('#speed').value=p.speed
 let feet=false,trail=false,raw=false,resume=false,dirty=true,last=0,raf=0,popUntil=0,cache='',saved=''
 let eye=false
 const cameras=['背面','正面','左侧','右侧','俯视','第一人称','左手','右手','步法']
 const views=cameras.map((s,i)=>button(i<6?'nav':'#closeups',s,()=>view(i)))
 function mark(i){views.forEach((v,j)=>active(v,i===j))}
 function view(i,custom){
   toggle('#auto',false)
   eye=i===5
   if(layout==='triple'||eye&&layout!=='solo')arrange('solo')
   if(i>=5)raw=false
   $('#faceview').hidden=!eye
   model.view(i,custom);mark(custom==null?i:-1)
   box.querySelector('.hint').textContent=eye?'拖动调整视线':'拖动旋转 · 双指缩放'
   update()
 }
 const gaze=['ahead','hands','feet'].map((k,i)=>button('#faceview',['平视','看手','看脚'][i],()=>{
    model.gaze(k);gaze.forEach((b,j)=>active(b,j===i))
 }))
 active(gaze[1],true)
 function follow(on){
    model.follow(on);toggle('#auto',on);mark(-1)
 }
 $('#auto').onclick=()=>{
    if(model.state.auto)view(1)
    else{view(1);follow(true)}
 }
 box.addEventListener('manual',()=>toggle('#auto',false))
 for(const k of ['upper','lower']){
    $('#'+k).onclick=()=>{
       const next=model.state.focus===k?'':k
       if(raw){raw=false;update()}
       model.fade(next);toggle('#upper',next==='upper');toggle('#lower',next==='lower')
    }
 }
 if(data.startView==null)follow(true)
 else{model.view(data.startView);mark(data.startView)}
 $('#reset').onclick=()=>view(1)
 $('#scene').addEventListener('pointermove',e=>{if(e.buttons&&!eye&&fun<0&&model.state.mode<5)mark(-1)})
 function arrange(k){
   layout=k;model.layout(k)
   $('#lens').hidden=k!=='triple'
   toggle('#compare',k==='compare');toggle('#triple',k==='triple')
   box.classList.toggle('multi',k!=='solo')
 }
 async function split(k){
   if(loading)return
   if(layout===k){arrange('solo');update();return}
   if(k==='compare'){
      loading=true;$('#compare').textContent='载入中…'
      try{await model.legacy()}catch(e){$('#help').textContent='对照失败，'+e.message;return}
      finally{loading=false;$('#compare').textContent='新旧对照'}
   }
   if(attached)closeVideo()
   if(eye||k==='triple')view(1)
   raw=false;arrange(k);update()
 }
 $('#lens').onchange=()=>model.third(Number($('#lens').value))
 $('#compare').onclick=()=>split('compare')
 $('#triple').onclick=()=>split('triple')
 const names=['learn','follow','recall']
 const captions=['分步学',repetition?'整套跟练':'跟着练','自己记']
 if(course.performance){names.push('routine');captions.push('整套演练')}
 const modes=captions.map((s,i)=>button('#modes',s,()=>{
   if(p.mode===names[i])return
   if(attached&&(names[i]==='routine'||p.mode==='routine'))closeVideo()
   const step=p.index,from=p.steps[step],oldTime=p.t,priorMode=p.mode
   p.change(names[i])
   if(p.mode!=='recall'&&priorMode!=='recall'){
      const times=s=>[s.start,...s.marks.map(([t])=>t),s.end]
      const a=times(from),b=times(p.steps[step])
      const j=Math.min(a.length-2,Math.max(0,a.findLastIndex(t=>t<=oldTime)))
      p.jump(step);p.seek(b[j]+(oldTime-a[j])*(b[j+1]-b[j])/(a[j+1]-a[j]))
   }
   if(p.mode==='routine'||p.mode==='recall')raw=false
   if(i===2)p.play()
   update()
 }))
 const voice=soundtrack(data.sound,update)
 if(repetition){
    $('#whole').onclick=()=>{p.jump(0);p.play();update()}
    $('#skip').onclick=()=>{p.jump(1);p.play();update()}
 }
 const video=$('video'),videoBox=$('#videoBox')
 let url='',attached=false,visible=false,navKey='',lastMark=-1
 const help=$('#help').textContent
 function closeVideo(){
   attached=false;video.pause();video.removeAttribute('src');video.load()
   if(url)URL.revokeObjectURL(url)
   url='';$('#source').value='';$('#help').textContent=help;cache='';update()
 }
 $('#closeVideo').onclick=closeVideo
 $('#attach').onclick=()=>attached?closeVideo():$('#source').click()
 $('#source').onchange=async e=>{
   const file=e.target.files[0],target=p.c
   if(!file)return
   p.pause();update()
   $('#help').textContent='正在本机核对视频版本…'
   try{
    if(!crypto.subtle)throw Error('当前浏览器无法校验原片，请使用新版 Chrome 或 Edge')
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
    if(target!==p.c){e.target.value='';return}
    if(hash!==target.sourceHash)throw Error(p.mode==='routine'?'视频版本不匹配，请选择 6 分 07 秒的邱慧芳整套演练。':'视频版本不匹配，请选制作本课的完整 14 分 16 秒原片。')
    $('#videoBox div').firstChild.textContent=p.mode==='routine'?'整套参考 ':'原片同步 '
    url=URL.createObjectURL(file)
    video.onloadedmetadata=()=>{if(target!==p.c){closeVideo();return}arrange('solo');attached=true;cache='';update()}
    video.onerror=()=>{if(url){closeVideo();$('#help').textContent='浏览器无法解码原片，请试用 Chrome 或 Edge'}}
    video.src=url
   }catch(err){$('#help').textContent=err.message;$('#source').value=''}
 }
 function syncVideo(){
   const on=attached&&p.mode!=='recall'&&fun<0
   if(visible!==on){
     visible=on;videoBox.hidden=!on;$('article').classList.toggle('duo',on)
     $('#attach').textContent=on?'关闭对照':'＋ 原片对照'
   }
   if(!on){if(!video.paused)video.pause();return}
   const t=p.t+p.c.sourceStart,playing=p.playing&&!p.wait
   const rate=Math.max(.25,Math.min(16,p.videoRate))
   if(Math.abs(video.playbackRate-rate)>.045)video.playbackRate=rate
   if(!playing&&!video.paused)video.pause()
   if(Math.abs(video.currentTime-t)>(playing?.15:.017))video.currentTime=t
   if(playing&&video.paused)video.play().catch(()=>{})
   $('#sourceTime').textContent=stamp(t)
 }
 $('#form').onchange=e=>{p.jump(Number(e.target.value));update()}
 const list=course.steps.map((s,i)=>{
   $('#form').add(new Option((s.code||String(i+1).padStart(2,'0'))+'  '+s.title,i))
   const b=button('#list','',()=>{p.jump(i);update()})
   b.innerHTML='<em>'+(s.code||String(i+1).padStart(2,'0'))+'</em>'+s.title+'<small>'+stamp(s.start)+'</small>'
   if(i){const tick=document.createElement('span');tick.style.left=s.start/course.duration*100+'%';$('#ticks').append(tick)}
   return b
 })
 function sync(){
  const i=p.index,s=p.steps[i],rec=p.mode==='recall',routine=p.mode==='routine',follow=p.mode==='follow',blocked=p.phase!=='play'
  const key=[i,p.mode,p.phase,p.playing,p.flow,p.labels,p.loop,p.join,p.prep,p.hint,p.speed,p.anchor,feet,trail,raw,com,...p.review].join('|')
  if(cache===key)return
  cache=key;$('#title').textContent=rec?'动作回忆':p.c.title
  for(const [j,m] of modes.entries()){
   m.classList.toggle('active',p.mode===names[j]);$('#'+names[j]).hidden=p.mode!==names[j]
  }
  for(const [q,v] of Object.entries({loop:p.loop,join:p.join,flow:p.flow,prep:p.prep,hint:p.hint,labels:p.labels,feet,trail,raw,com}))toggle('#'+q,v)
  toggle('#ready',p.prep);toggle('#advance',p.hint)
  $('#attach').textContent=attached&&!rec?'关闭对照':routine?'＋ 演练对照':'＋ 原片对照'
  $('#join').disabled=p.index===p.last&&!p.join
  $('#loop').textContent=p.join?'↻ 循环两式':'↻ 循环本式'
  $('#list').hidden=$('#jump').hidden=$('#marks').hidden=$('#fine').hidden=rec
  if(repetition)$('#skip').hidden=rec||i!==0
  $('#best').disabled=rec
  $('#auto').disabled=raw&&!rec
  for(const k of ['com','upper','lower'])$('#'+k).disabled=raw&&!rec
  $('#attach').disabled=rec
  if(navKey!==i+'-'+p.mode){
   navKey=i+'-'+p.mode
   $('#form').value=String(i)
   for(const [j,b] of list.entries())b.lastElementChild.textContent=stamp(p.steps[j].start)
   $('#scrub').max=s.end-s.start-1/30
   if(!repetition)$('#marks').replaceChildren()
   lastMark=-1
   if(!rec){
     const el=list[i],parent=$('#list')
     const y=el.getBoundingClientRect().top-parent.getBoundingClientRect().top
     if(y<0||y+el.offsetHeight>parent.clientHeight)parent.scrollTop+=y-parent.clientHeight*.35
     if(!repetition)for(const [t,label] of s.marks||[]){
      const b=button('#marks',label,()=>{p.pause();p.seek(t);update()})
      b.title='定位至 '+stamp(t)
     }
   }
  }
  list.forEach((el,j)=>el.classList.toggle('active',j===i))
  $('#count').textContent=routine?'整套演练 · 第 '+(i+1)+' / 24 式':rec?'自我评估 · '+(i+1)+' / '+p.steps.length:s.count||'第 '+(i+1)+' 式 / 共 '+p.steps.length+' 式'
  $('h1').textContent=({ask:'接下来怎么做？',rate:'这次记住了吗？',done:'本轮完成'})[p.phase]||s.title
  $('#cue').textContent=({ask:'回想下一式，做完再看示范核对。',rate:'刚看完「'+s.title+'」。点再练一次，将前后两式加入复习。',done:p.review.size?'选择下面的衔接，重新练习。':'本轮没有标记待练衔接。'})[p.phase]||s.cue
  for(const [id,phase] of Object.entries({yes:'rate',no:'rate',reveal:'ask',again:'done'}))$('#'+id).hidden=p.phase!==phase
  $('#prev').disabled=rec||i===0;$('#next').disabled=rec||i===p.last
  seek.disabled=rec;$('#ticks').hidden=rec
  if(!rec)Array.from($('#ticks').children).forEach((el,j)=>el.style.left=100*p.clock(p.steps[j+1].start)/p.clock(p.c.duration)+'%')
  $('#play').disabled=blocked;$('#play').ariaLabel=p.playing?'暂停':'播放';$('#play').textContent=p.playing?'Ⅱ':'▶'
  for(const q of ['#trail','#raw','#feet'])$(q).disabled=rec||(routine&&q==='#raw')||(raw&&q!=='#raw')
  $('#total').textContent=stamp(p.clock(p.c.duration))
  $('#help').textContent=routine?(attached?'邱慧芳演练 · 从参考片 0:18 起对照，动作细节可能有差异。':'整套演练 5:48 · 按招式报口令 · 可选择 6:07 的邱慧芳演练视频对照。'):p.compact?'紧凑节奏 · 按动作速度缩短停顿，时间显示为跟练时长。目录沿用原课时间。':attached&&!rec?'原片仅在本机播放 · 原片时间比原课多 12 秒':help
  if(data.online&&routine)$('#help').textContent='整套演练 5:48 · 按招式报口令 · 左右以人物自身为准'
  $('#note').textContent=raw&&!rec?'自动估计 · 存在遮挡误差':course.sourceNote
  box.classList.toggle('hidden',!p.labels)
  model.options(feet&&!rec,trail&&!rec,raw&&!rec,com)
  const r=$('#reviews')
  r.replaceChildren()
  if((!rec||p.phase==='done')&&p.review.size){
   r.textContent='待练衔接'
   for(const k of p.review)button('#reviews',p.steps[k].title+' → '+p.steps[k+1].title,()=>{p.pair(k);update()})
  }
  const state=[i,p.labels,p.speed,...p.review].join(',')
  if(saved!==state){saved=state;p.save()}
 }
 function draw(){
  sync();syncVideo()
  voice?.(p.t,p.playing&&!p.wait,p.speed,p.compact,p.mode==='recall',p.mode==='routine'?p.c:null)
  if(repetition)repetition()
  const mark=repetition?-1:p.steps[p.index].marks?.findLastIndex(([t])=>t<=p.t+.01)??-1
  if(mark!==lastMark){
    lastMark=mark
    Array.from($('#marks').children).forEach((b,j)=>b.classList.toggle('active',j===mark))
  }
  if(dirty){
    const clip=course.preview
    const t=clip&&p.t<clip.until?clip.from+p.t*clip.rate:p.t
    model.draw(t,p.mode==='routine',fun);dirty=false
  }
  const step=p.steps[p.index],scrub=$('#scrub')
  scrub.value=p.t-step.start
  scrub.style.setProperty('--progress',100*(p.t-step.start)/(step.end-step.start)+'%')
  scrub.title=(p.t-step.start).toFixed(1)+' / '+(step.end-step.start)+' 秒'
  seek.max=p.clock(p.c.duration);seek.value=p.clock(p.t)
  seek.parentElement.style.setProperty('--pos',100*p.clock(p.t)/p.clock(p.c.duration)+'%')
  $('#now').textContent=stamp(p.clock(p.t))
  const msg=p.wait?'准备　'+Math.ceil(p.wait):(p.mode==='follow'||p.mode==='routine')&&p.hint&&p.playing&&p.index<p.last&&p.clock(p.steps[p.index].end)-p.clock(p.t)<=1?'接下来 · '+p.steps[p.index+1].title:performance.now()<popUntil?'从头重播':''
  $('#pop').textContent=msg;$('#pop').hidden=!msg
 }
 function frame(now){
  if(fun>=0){
    // The first RAF timestamp may precede the click in this same browser frame.
    fun=(fun+Math.max(0,now-last)/1000)%3.6;last=Math.max(last,now)
    model.draw(p.t,p.mode==='routine',fun);raf=requestAnimationFrame(frame);return
  }
  const prev=p.t
  if(p.tick(Math.max(0,now-last)/1000)==='replay')popUntil=now+650
  dirty=prev!==p.t;last=now;draw()
  if(p.playing||fun>=0)raf=requestAnimationFrame(frame)
 }
 function update(){
  cancelAnimationFrame(raf);popUntil=0;dirty=true;draw();last=performance.now()
  if(p.playing||fun>=0)raf=requestAnimationFrame(frame)
 }
 const fine=t=>{
   const step=p.steps[p.index]
   p.pause();p.seek(Math.max(step.start,Math.min(step.end-1/30,t)))
   update()
 }
 $('#scrub').oninput=e=>fine(p.steps[p.index].start+Number(e.target.value))
 const recommended=[26,55,102,121,57,116,136,302,31,16,20,120,95,20,265,300,300,338,303,277,77,64,26,4]
 const actions={
  best:()=>view(1,p.steps[p.index].view??recommended[p.index]),com:()=>com=!com,
  back:()=>fine(p.t-1),forward:()=>fine(p.t+1),
  play:()=>p.playing?p.pause():p.play(),
  prev:()=>p.jump(p.index-1),next:()=>p.jump(p.index+1),
  restart:()=>{if(p.mode==='recall')p.change('recall');else p.jump(p.loop?p.anchor:0);p.play()},
  loop:()=>{if(!p.loop&&!p.join)p.anchor=p.index;p.loop=!p.loop;if(!p.loop)p.join=false},
  join:()=>{const value=!p.join;p.jump(p.join?p.anchor:p.index);p.join=value;p.loop=value;if(value)p.play()},
  begin:()=>{p.jump(0);p.play()},ready:()=>{p.prep=!p.prep;if(!p.prep)p.wait=0},advance:()=>p.hint=!p.hint,
  flow:()=>{p.flow=!p.flow},prep:()=>{p.prep=!p.prep;if(!p.prep)p.wait=0},hint:()=>p.hint=!p.hint,
  labels:()=>p.labels=!p.labels,feet:()=>feet=!feet,trail:()=>trail=!trail,raw:()=>{if(model.state.mode>=5||model.state.auto)view(1);arrange('solo');raw=!raw},
  reveal:()=>p.reveal(),yes:()=>p.rate(true),no:()=>p.rate(false),again:()=>{p.change('recall');p.play()}
 }
 for(const [id,fn] of Object.entries(actions))$('#'+id).onclick=()=>{fn();update()}
 bindSpeed($('#speed'),p.speed,value=>{
   if(p.playing){
     const now=performance.now()
     p.tick(Math.max(0,now-last)/1000);last=now
   }
   p.speed=value
   update()
 })
 seek.onpointerdown=e=>{seek.setPointerCapture(e.pointerId);resume=p.playing;p.pause();update()}
 seek.oninput=()=>{p.seek(p.source(+seek.value));update()}
 seek.onlostpointercapture=()=>{if(resume){p.play();p.wait=0}resume=false;update()}
 $('#clear').onclick=()=>{p.pause();update();$('#confirm').returnValue='';$('#confirm').showModal()}
 $('#confirm').onclose=()=>{if($('#confirm').returnValue==='reset'){p.change('learn');p.review.clear();p.jump(0);update()}}
 document.onvisibilitychange=()=>{if(document.hidden){resume=prior=false;if(fun>=0)endLaugh();p.pause();update()}}
 document.onkeydown=e=>{
   if(e.code==='Escape'&&fun>=0){endLaugh();update()}
   if(e.code==='Space'&&fun<0&&!e.repeat&&!e.target.matches('input,button,select,a')&&!$('#confirm').open){e.preventDefault();$('#play').click()}
 }
 window.practice={p,model,update,get state(){return {...model.state,ready:true,modeName:p.mode,time:p.t,index:p.index,playing:p.playing,attached,visible,speed:p.speed}}}
 update()
}
boot().catch(err=>{
 $('main').hidden=true;$('#error').hidden=false
 $('#error p').textContent=(data.online?'未能载入三维练习。请检查网络和浏览器 WebGL 支持，或直接跟练整套视频。':'无法启动三维视图，请检查浏览器 WebGL 和硬件加速。')+err.message
})
