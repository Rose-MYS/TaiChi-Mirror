import {T,vec} from './stage.mjs'
export function studio(scene){
 const base=new T.Group()
 scene.add(base)
 const ring=(r,w,color,opacity)=>{
   const obj=new T.Mesh(new T.RingGeometry(r-w,r,144),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}))
   obj.rotation.x=-Math.PI/2;base.add(obj);return obj
 }
 const circle=ring(.997,.002,0x58837e,.48)
 const trim=ring(1.037,.0018,0x58837e,.26)
 const mark=ring(.085,.014,0xcb5635,.96)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 gradient.addColorStop(0,'#183b36');gradient.addColorStop(.55,'#183b3655');gradient.addColorStop(1,'#183b3600')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(canvas)
 function shadow(w,h){
   const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
   obj.rotation.x=-Math.PI/2;base.add(obj);return obj
 }
 const body=shadow(1.66,.95),feet=[shadow(.35,.55),shadow(.35,.55)]
 function tick(a,show=true,weight=false){
    base.visible=show
    if(!show)return
    const p=a.pos('Root');p.y=-.003
    for(const o of [circle,trim,body])o.position.copy(p)
    body.material.opacity=.18
    const center=vec()
    for(const [n,k] of [['Root',.31],['Chest',.22],['Head',.1],['ShinR',.095],['ShinL',.095],['HandR',.045],['HandL',.045],['FootR',.045],['FootL',.045]])center.addScaledVector(a.pos(n),k)
    mark.visible=weight;mark.position.copy(center);mark.position.y=.002
    for(const [i,s] of ['L','R'].entries()){
       const foot=a.joints['Foot'+s],p=a.pos('Foot'+s)
       const z=vec(0,0,1).applyQuaternion(foot.getWorldQuaternion(new T.Quaternion()))
       const o=feet[i]
       o.position.copy(p).addScaledVector(z,-.042)
       o.position.y=-.001;o.rotation.set(-Math.PI/2,Math.atan2(z.x,z.z),0,'YXZ')
       o.material.opacity=.53*Math.exp(-Math.max(0,p.y-.082)*10)
    }
 }
 return tick
}
export function frame(a,role){
 const compact=!!a.joints.ShinL&&a.joints.ShinL.position.length()<.22
 const h=compact?1.51:role==='jade'?1.98:role==='man'?2.13:role==='old'?2.28:1.88
 const p=a.pos('Root'),hi=Math.max(a.pos('Head').y+(compact?.327:.25),a.pos('HandR').y+.17,a.pos('HandL').y+.17)
 p.y=Math.max(h*.36,hi*.5)
 p.x=p.x*.74+.13*(a.pos('FootL').x+a.pos('FootR').x)
 p.z=p.z*.74+.13*(a.pos('FootL').z+a.pos('FootR').z)
 return [p,Math.max(h*.92,hi+.29)]
}
export const yawFor=(n)=>({1:0,3:90,16:208}[n])

