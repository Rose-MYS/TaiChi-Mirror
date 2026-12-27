import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export {T}
export const vec=(...p)=>new T.Vector3(...p)
const loader=new GLTFLoader()
export async function actor(bytes){
  const {scene,animations}=await loader.parseAsync(bytes.buffer,'')
  const mixer=new T.AnimationMixer(scene),joints={}
  scene.traverse(o=>{
    if(o.isMesh)o.frustumCulled=false
    if(o.isBone||o.name==='Root')joints[o.name]=o
  })
  let action
  function pose(name,t){
    if(action?.getClip().name!==name){
      mixer.stopAllAction()
      action=mixer.clipAction(animations.find(a=>a.name===name)||animations[0])
      action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
    }
    action.paused=false;action.time=Math.min(action.getClip().duration,t)
    mixer.update(0);scene.updateMatrixWorld(true)
  }
  return {scene,joints,pose,pos:n=>joints[n].getWorldPosition(vec()),clips:animations}
}
export function stage(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(23,1,.017,65)
  scene.add(new T.HemisphereLight(0xfff8ee,0xe7efef,1.68))
  for(const [x,y,z,k,color] of [[3,5,-3,2.02,0xfff6ee],[-3,3,3,2.18,0xfffff2],[-3,1,-2,.56,0xdbeaff]]){
    const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l)
  }
  function size(w,h){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  function aim(target,yaw,height,tilt=5){
    const r=height/(2*Math.tan(cam.fov*Math.PI/360))
    cam.position.copy(target).add(vec(0,0,-r).applyAxisAngle(vec(1,0,0),tilt*Math.PI/180).applyAxisAngle(vec(0,1,0),yaw*Math.PI/180))
    cam.lookAt(target)
  }
  return {renderer,cam,scene,size,aim,render:()=>renderer.render(scene,cam)}
}
