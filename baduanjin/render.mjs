// Offline twin-camera rendering. No web assets or external browser sessions.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
const [dir,file,...args]=process.argv.slice(2)
const course=JSON.parse(fs.readFileSync(path.join(dir,'course.json')))
const fps=24, duration=course.duration
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
 const page=await browser.newPage()
 const library=await build({stdin:{contents:"export * from './v3/stage.mjs'; export * from './v3/floor.mjs'; export * from './v3/landscape.mjs'",resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'lib',write:false})
 await page.addScriptTag({content:library.outputFiles[0].text})
 console.log(await page.evaluate(async({raw,course,fps})=>{
  const {blocks,cues,sections,duration}=course
  const a=await lib.actor(Uint8Array.fromBase64(raw))
  const g=lib.stage(document.createElement('canvas')),shade=lib.studio(g.scene)
  g.scene.add(a.scene);g.size(640,550)
  g.scene.traverse(o=>{if(o.geometry?.type==='RingGeometry')o.visible=false})
  const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
  const bg=make(1280,720),canvas=make(1280,720)
  lib.landscape(bg,1280,720)
  const c=canvas.getContext('2d',{alpha:false})
  const jade='#163f3b',red='#a84329',ivory='#fffcf3',green='#45685e'
  function box(x,y,w,h,color,r=0){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function ink(s,x,y,n,t=jade,font='Microsoft YaHei',w=400,align='left'){
    c.textAlign=align;c.font=w+' '+n+'px '+font;c.fillStyle=t;c.fillText(s,x,y)
  }
  const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
  const centers=[]
  for(let i=0;i<=duration*6;i++){
    a.pose('silk',i/6)
    centers.push((a.pos('FootL').x+a.pos('FootR').x)/2)
  }
  const track=centers.map((v,i)=>{
    let s=0,k=0
    for(let j=-11;j<=11;j++){
      const w=Math.exp(-j*j/41)
      s+=w*centers[Math.min(centers.length-1,Math.max(i+j,0))];k+=w
    }
    return s/k
  })
  const draw=t=>{
    const b=blocks.findLast(row=>row.start<=t),i=b.section,section=sections[i],q=cues.findLast(row=>row.start<=t)||cues[0]
    const m=Math.floor(6*t),x=track[m]+(track[Math.min(m+1,track.length-1)]-track[m])*(6*t-m)
    const form=i>=2&&i<=9
    const heading=form?'第'+'一二三四五六七八'[i-2]+'式':i===0?'导  练':i===1?'开  始':'完  成'
    c.drawImage(bg,0,0)
    box(0,66,1280,546,'#fffcf335')
    box(639,102,1,469,'#3e726c43')
    a.pose('silk',t);shade(a)
    const high=[2,4,6,7].includes(i),h=high?2.28:1.93
    for(const j of [0,1]){
      const yaw=j?section.view:180
      const offset=i===7&&j?.37:0
      g.aim(lib.vec(x,high?1.011:.853,-offset),yaw,h,4)
      g.render()
      c.drawImage(g.renderer.domElement,j*640,65)
    }
    if(i===9||b.action.startsWith('punch')){
      const foot=i===9,side=b.action.includes('左')?'L':'R'
      const point=foot?a.pos('FootL').lerp(a.pos('ToeL'),.38):a.pos('Hand'+side).lerp(a.pos('D20'+side),.85)
      if(foot)point.y=.087
      g.aim(point,foot?90:side==='R'?-23:23,foot?1.23:.845,foot?1:8)
      g.render()
      const x=1167,y=409,r=86
      c.save();c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle='#fffdf4e8';c.fill()
      c.strokeStyle='#638b7c';c.lineWidth=2;c.stroke();c.clip()
      c.drawImage(g.renderer.domElement,x-320,y-275)
      c.restore()
      ink(foot?'起落看脚跟':(side==='R'?'右手':'左手')+'特写',x,y+r+31,20,jade,'Microsoft YaHei',500,'center')
    }
    box(0,0,1280,68,'#fdfaf1f5')
    box(0,67,1280,1,'#64897d65')
    box(32,16,36,36,red,5);ink('镜',34,45,31,ivory,'KaiTi',700)
    ink('太极镜',79,45,30,jade,'SimSun',700)
    box(188,23,1,23,'#87a79d')
    ink('站式八段锦',209,43,23,green)
    ink(heading,432,42,22,red,'Microsoft YaHei',600)
    ink(section.title,526,48,38,jade,'KaiTi',700)
    ink(b.label,1247,43,23,green,'Microsoft YaHei',500,'right')
    for(const [ox,label] of [[33,'背面跟练'],[674,section.view===0?'正面示范':section.view<0?'斜前示范':'侧面示范']]){
       box(ox,95,4,21,red,2);ink(label,ox+14,114,21,jade,'Microsoft YaHei',600)
    }
    ink('左',50,538,24,green,'KaiTi',700)
    ink('右',564,538,24,green,'KaiTi',700)
    if(t<8.5){
      c.drawImage(bg,0,0)
      box(0,0,1280,612,'#fff9e91c')
      a.pose('silk',110+t*.94);shade(a)
      g.aim(lib.vec(.08,.848,0),22-1.7*t,1.86,3.5);g.render()
      c.drawImage(g.renderer.domElement,590,41)
      box(91,115,43,43,red,6);ink('镜',94,150,37,ivory,'KaiTi',700)
      ink('太 极 镜',149,151,38,jade,'SimSun',700)
      ink('站  式',94,230,31,red,'Microsoft YaHei',600)
      ink('八段锦',78,368,139,jade,'KaiTi',700)
      box(93,409,419,2,'#43716883')
      ink('双视角跟练     ·     中文口令',94,463,30,jade,'Microsoft YaHei',500)
      ink('三维动作示范      /      '+clock(duration),95,512,21,green)
    }
    box(0,612,1280,108,'#133f3b')
    box(0,612,1280,5,'#72938a')
    box(0,612,t/duration*1280,5,'#f3c289')
    for(const s of sections.slice(1))box(s.start/duration*1280,612,3,5,'#173934')
    ink(q.text,36,664,34,ivory,'Microsoft YaHei',600)
    ink('要领',38,701,21,'#f3c289','Microsoft YaHei',600)
    ink(section.focus,105,701,21,'#d2e6df')
    ink(clock(t)+'  /  '+clock(duration),1246,660,23,ivory,'Consolas',400,'right')
    ink(i<sections.length-1?'接下来   '+sections[i+1].title:'练习结束后，请稍作休息',1246,699,19,'#c9e1da','Microsoft YaHei',400,'right')
    return canvas.toDataURL('image/jpeg',.94).split(',')[1]
  }
  window.framesAt=times=>times.map(draw)
  const gl=g.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
 },{raw:fs.readFileSync(path.join(dir,'jade.glb'),'base64'),fps,course}))
 const frames=times=>page.evaluate(v=>window.framesAt(v),times)
 if(file==='preview'){
   for(const t of args)fs.writeFileSync(path.join(dir,'pose-'+t+'.jpg'),Buffer.from((await frames([+t]))[0],'base64'))
 }else{
   const bench=file==='bench'
   const proc=bench?null:spawn(process.env.FFMPEG,['-v','error','-nostdin','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-i',dir+'/voice.wav','-f','ffmetadata','-i',dir+'/chapters.txt','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','libx264','-preset','veryfast','-threads','4','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',path.join(dir,file)],{stdio:['pipe','ignore','inherit'],windowsHide:true})
   const done=proc&&once(proc,'close'),start=Date.now()
   const stop=(bench?4:duration)*fps
   for(let n=0;n<stop;n+=8){
     const data=await frames(Array.from({length:8},(_,i)=>(n+i)/fps+(bench?113:0)))
     if(proc)for(const x of data)if(!proc.stdin.write(Buffer.from(x,'base64')))await once(proc.stdin,'drain')
     if(n%(fps*20)===0||n+8===stop)console.log(n+8,stop,((n+8)/((Date.now()-start)/1000)).toFixed(2),'fps')
   }
   if(proc){proc.stdin.end();if((await done)[0])throw Error('Encoding failed')}
 }
}finally{await browser.close()}
