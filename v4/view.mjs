import {stage,vec,T} from '../v3/stage.mjs'
import {landscape,compass} from '../v3/landscape.mjs'
import {studio,frame} from '../v3/floor.mjs'
import {frog,library} from './rig.mjs'
const rad=Math.PI/180,clamp=T.MathUtils.clamp
const sides=['L','R'],tones=['#12796d','#b55031']
const pairs=[[11,12],[11,13],[13,15],[15,19],[12,14],[14,16],[16,20],[11,23],[12,24],[23,24],[23,25],[25,27],[27,29],[29,31],[27,31],[24,26],[26,28],[28,30],[30,32],[28,32],[0,7],[0,8]]
export async function init(box,data,role){
 const lib=library(data)
 const glass=box.querySelector('#scene'),hud=box.querySelector('#ink'),sky=box.querySelector('#sky')
 const g=stage(glass),{cam,renderer:r}=g,shade=studio(g.scene),ctx=hud.getContext('2d')
 let a=await lib.get(role),old={},rawData=await lib.raw()
 let mode=1,yaw=17,pitch=6,zoom=1,headYaw=0,headTilt=0,gaze='hands',layout='solo'
 let w=0,h=0,ratio=1,at=0,flow=false,feet=false,trail=false,raw=false,com=false,fun=-1
 // The first-person floor moves with the scene in world coordinates.
 const floor=new T.Mesh(new T.PlaneGeometry(46,46),new T.MeshBasicMaterial({color:0xddebe2}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-.008;g.scene.add(floor)
 const grid=new T.GridHelper(46,92,0x8caaa0,0xb5d0c4)
 grid.material.transparent=true;grid.material.opacity=.46;grid.position.y=-.006;g.scene.add(grid)
 let third=1,footprint={},current,focus='',auto=false,funYaw=24,funPitch=5,funZoom=1
 function angleFor(clip,t){
    const curve=data.heading[clip],j=Math.floor(t*10),d=t*10-j
    return (1-d)*curve[j]+d*(curve[j+1]??curve[j])+17
 }
 function swap(x){
    if(x===current)return
    if(current)g.scene.remove(current.scene)
    g.scene.add(x.scene);current=x
 }
 function fit(){
    w=glass.clientWidth;h=glass.clientHeight
    if(w<2||h<2)return
    ratio=Math.min(devicePixelRatio,2,Math.sqrt(2500000/(w*h)))
    const x=Math.round(w*ratio),y=Math.round(h*ratio)
    g.size(x,y);landscape(sky,x,y);hud.width=x;hud.height=y;ctx.setTransform(ratio,0,0,ratio,0,0)
    paint()
 }
 function aim(obj,who,width,height,angle,kind){
    let [target,size]=frame(obj,who)
    const close=kind===6||kind===7,eye=kind===5,small=frog(who)&&who!=='old'
    const hand=n=>obj.pos('Hand'+n),foot=n=>obj.pos('Foot'+n)
    const avg=(p,q)=>p.add(q).multiplyScalar(.5)
    const face=obj.scene.getObjectByName('Face')
    if(face)face.visible=!eye
    const aspect=width/height
    cam.aspect=aspect;cam.fov=23
    if(eye){
       const m=obj.joints.Head.matrixWorld
       const start=vec(0,small?.134:.105,small?-.24:-.105).applyMatrix4(m)
       const forward=vec(0,0,-1).transformDirection(m)
       if(gaze==='feet')start.addScaledVector(forward,small?.16:.075)
       const ref=gaze==='hands'?avg(hand('L'),hand('R')):avg(foot('L'),foot('R'))
       // Pitch passes through vertical on both the overhead reach and the
       // forward fold. Use the ear-to-ear axis to keep left and right stable.
       const track=data.course.cues&&gaze!=='ahead'
       const right=vec(1,0,0).transformDirection(m)
       const heading=track?Math.atan2(-right.z,right.x):Math.atan2(-forward.x,-forward.z)
       const horizontal=heading+headYaw*rad
       const dx=ref.x-start.x,dz=ref.z-start.z
       const distance=Math.max(.29,Math.hypot(dx,dz))
       const depth=-dx*Math.sin(heading)-dz*Math.cos(heading)
       const over=T.MathUtils.smoothstep(ref.y-start.y,0,.17)
       const fold=T.MathUtils.smoothstep(-forward.y,.38,.87)
       const weight=track?Math.max(over,fold):0
       const look=Math.atan2(start.y-ref.y,T.MathUtils.lerp(distance,depth,weight))/rad
       const down=gaze==='feet'?T.MathUtils.lerp(88,look,weight):look
       const tilt=clamp((gaze==='ahead'?8:down)+headTilt,track?-115:-36,track?161:89)
       cam.position.copy(start);cam.fov=clamp((aspect<1?115:gaze==='hands'?105:91)*zoom,58,122)
       // Euler angles keep left/right stable when crossing the vertical.
       cam.rotation.set(-tilt*rad,horizontal,0,'YXZ')
    }else{
       let up=kind===4?88:fun>=0?funPitch:pitch
       if(close){
          const n=kind===6?'HandL':'HandR'
          target=obj.pos(n).addScaledVector(vec(0,1,0).transformDirection(obj.joints[n].matrixWorld),.059)
          size=.46*Math.max(1,.91/aspect)
       }else if(kind===8){
          target=avg(foot('L'),foot('R'));target.y+=.097
          size=Math.max(.62,(foot('L').distanceTo(foot('R'))+.57)/Math.min(1.7,aspect),Math.abs(foot('L').y-foot('R').y)+.60)
       }else{
          if(kind===4)target.y=.52
          if(raw&&fun<0&&who!=='old'){target.y=.90;size=2.13}
          size=Math.max(size*(height<390?1.26:1.125),(small?1.67:2.2)/aspect)
       }
       g.aim(target,angle,size*(fun>=0?funZoom:zoom),up)
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 const dot=(p,n,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(p.x,p.y,n,0,Math.PI*2);ctx.fill()}
 function path(a,b,c,width){
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
 }
 function pill(x,y,label,color,fill='#fffef2ec',size=12){
    ctx.font='600 '+size+'px "Microsoft YaHei",sans-serif'
    const half=ctx.measureText(label).width*.5+8
    ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x-half,y-11,half*2,22,11);ctx.fill()
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(label,x,y+.2)
 }
 function histories(clip,t){
   const prints=[],tails=[]
   if(feet&&!raw)for(const [i,side] of sides.entries()){
      for(const sec of data.prints[clip][i]){
        if(sec>t+3.5||sec<t-16)continue
        const k=clip+side+sec
        if(!footprint[k]){
           a.pose(clip,sec)
           const m=a.joints['Foot'+side].matrixWorld
           const p=vec(0,0,.066).applyMatrix4(m),b=vec(0,0,-.157).applyMatrix4(m)
           p.y=b.y=0;footprint[k]=[p,b]
        }
        prints.push([...footprint[k],i,sec>t])
      }
   }
   if(trail&&!raw)for(let j=16;j>=0;j--){
      a.pose(clip,Math.max(0,t-j*.09375))
      tails.push(sides.map(s=>a.pos('Hand'+s)))
   }
   return {prints,tails}
 }
 function overlays(obj,width,height,kind,history,isOld,tag){
    const project=p=>{
       const v=p.clone().project(cam)
       v.x=(v.x+1)*width/2;v.y=(1-v.y)*height/2
       return v
    }
    const basic=kind<5,hide=box.classList.contains('hidden')
    const labels=[]
    if(!isOld&&raw){
      const p=obj.pos('Root');p.y/=frog(role)?.425:role==='man'?.946:.875
      const pts=Array.from({length:33},(_,i)=>project(vec().fromArray(rawData,Math.round(at*10)*99+3*i).multiplyScalar(.001).add(p)))
      for(const [i,j] of pairs){path(pts[i],pts[j],i%2?tones[0]:tones[1],4);dot(pts[j],4,'#284c48')}
      for(const [i,k] of [15,16,27,28].entries())labels.push([pts[k],i])
    }else{
      if(!isOld){
        if(basic||kind===8)for(const [p,b,i,future] of history.prints){
          const x=project(p),y=project(b)
          ctx.setLineDash(future?[3,4]:[]);path(x,y,tones[i]+'80',clamp(x.distanceTo(y)*.29,4,17));ctx.setLineDash([])
          dot(y,3,tones[i])
        }
        for(let j=1;j<history.tails.length;j++)for(const i of [0,1]){
           const x=project(history.tails[j-1][i]),y=project(history.tails[j][i])
           if(x.z<1&&y.z<1)path(x,y,tones[i]+(38+11*j).toString(16),2.7)
        }
      }
      for(const [i,n] of ['HandL','HandR','FootL','FootR'].entries()){
         if(kind===8&&i<2||[6,7].includes(kind)&&kind-6!==i)continue
         if(kind===5&&(gaze==='feet'&&i<2||gaze==='hands'&&i>1))continue
         labels.push([project(obj.pos(n)),i])
      }
    }
    if(!hide&&width>=224&&height>=220){
       const used=[]
       for(const [p,i] of labels){
          if(p.z<-1||p.z>1||p.x<0||p.y<0||p.x>width||p.y>height)continue
          const color=tones[i%2],other=labels.find(([,j])=>j===(i^1))
          const sign=p.x<(other?other[0].x:width/2)?-1:1
          const x=clamp(p.x+sign*(width<440?40:60),24,width-24)
          let y=clamp(p.y+(i<2?-20:16),tag?35:60,height-19)
          if(used.some(v=>Math.abs(v.x-x)<49&&Math.abs(v.y-y)<23))y-=28
          used.push({x,y});path(p,{x,y},color,1.2);dot(p,3,color)
          pill(x,y,['左手','右手','左脚','右脚'][i],color)
       }
    }
    if(!tag&&kind<6)compass(ctx,width,height,cam,obj)
    if(tag)pill(width/2,17,tag,'#204840')
 }
 function paint(){
    if(!w||!h)return
    const clip=flow?'flow':'class',funny=fun>=0
    const arrangement=funny?'solo':layout
    const base=funny?0:mode
    const angle=auto&&base<5?angleFor(clip,at):yaw
    const thirdTitle={1:'正面',3:'右侧',4:'俯视',5:'第一人称'}[third]
    const cells=arrangement==='triple'?[[a,role,180,0,'背面'],[a,role,90,2,'左侧'],[a,role,third===3?-90:0,third,thirdTitle]]:
       arrangement==='compare'&&old[clip]?[[a,role,angle,base,'新版'],[old[clip],'old',angle,base,'V2.6']]:
       [[a,role,funny?funYaw:angle,base,'']]
    const rows=w/h<1.08&&cells.length>1?cells.length:1,cols=cells.length/rows
    const width=w/cols,height=h/rows
    const history=funny?{}:histories(clip,at)
    a.pose(funny?'laugh':clip,funny?fun:at)
    ctx.clearRect(0,0,w,h)
    r.setScissorTest(true)
    for(const [i,[obj,who,angle,kind,tag]] of cells.entries()){
       const x=i%cols*width,y=Math.floor(i/cols)*height
       const legacy=obj!==a
       if(legacy)obj.pose(obj.clips[0].name,at)
       swap(obj)
       obj.scene.visible=funny||!raw||legacy
       floor.visible=grid.visible=kind===5||kind===4
       const throughBody=kind===5&&(gaze==='feet'||data.course.cues&&frog(who)&&gaze==='hands')
       if(!legacy)a.focus(funny?'':focus||(throughBody||kind===8?'torso':''))
       shade(obj,!funny&&kind!==6&&kind!==7&&obj.scene.visible,com)
       aim(obj,who,width,height,angle,kind)
       const box=[Math.round(x*ratio),Math.round((h-y-height)*ratio),Math.ceil(width*ratio),Math.ceil(height*ratio)]
       r.setViewport(...box);r.setScissor(...box);g.render()
       ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip()
       if(!funny)overlays(obj,width,height,kind,history,legacy,tag)
       if(i&&cols>1)path({x:0,y:0},{x:0,y:height},'#ffffffc0',3)
       if(i&&rows>1)path({x:0,y:0},{x:width,y:0},'#ffffffc0',3)
       ctx.restore()
    }
    r.setScissorTest(false)
 }
 const touches=new Map()
 const span=()=>{const [x,y]=touches.values();return Math.hypot(x.x-y.x,x.y-y.y)}
 function scale(k){if(fun>=0)funZoom=clamp(funZoom*k,.4,2);else zoom=clamp(zoom*k,.34,2.6);paint()}
 glass.onpointerdown=e=>{glass.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY})}
 glass.onlostpointercapture=glass.onpointercancel=e=>touches.delete(e.pointerId)
 glass.onpointermove=e=>{
    const v=touches.get(e.pointerId)
    if(!v)return
    const old=touches.size===2?span():0
    const dx=e.clientX-v.x,dy=e.clientY-v.y
    v.x=e.clientX;v.y=e.clientY
    if(old>0)return scale(old/Math.max(1,span()))
    if(fun>=0){funYaw+=dx*.36;funPitch=clamp(funPitch+dy*.29,-18,80);paint();return}
    if(layout==='triple')return
    if(auto){yaw=angleFor(flow?'flow':'class',at);auto=false;box.dispatchEvent(new Event('manual'))}
    if(mode===5){headYaw+=dx*.32;headTilt-=dy*.28}
    else{yaw+=dx*.36;pitch=clamp(pitch+dy*.29,-18,88);if(mode===4)mode=1}
    paint()
 }
 glass.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.001))}
 new ResizeObserver(fit).observe(glass);fit()
 return {
   third(k){third=k;paint()},
   follow(flag){auto=flag;paint()},
   fade(k){focus=k;paint()},
   view(i,angle){auto=false;mode=i;yaw=angle??[180,0,90,-90,0,0,31,-31,yaw][i];pitch=i===4?88:i===8?21:i>5?13:6;zoom=1;headYaw=headTilt=0;paint()},
   gaze(x){gaze=x;headYaw=headTilt=0;paint()},
   async get(k){return lib.get(k)},
   wear(k,next){role=k;a=next;footprint={};paint()},
   async legacy(){[old.class,old.flow]=await Promise.all(['class','flow'].map(lib.legacy))},
   layout(k){layout=k;paint()},
   options(f,t,r,m){feet=f;trail=t;raw=r;com=m},
   draw(t,on,laugh=-1){if(fun<0&&laugh>=0){funYaw=24;funPitch=5;funZoom=1}at=t;flow=on;fun=laugh;paint()},
   get state(){return {role,layout,mode,at,flow,fun,zoom,yaw,gaze,auto,focus,funYaw,third,clips:a.clips.length,head:a.scene.getObjectByName('Face')?.visible}}
 }
}
