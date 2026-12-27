import {T,actor} from '../v3/stage.mjs'
export const frog=k=>k!=='jade'&&k!=='man'
export const names={plain:'原貌',bamboo:'青竹太极服',red:'朱红练功服',sport:'运动装',jade:'女教练',man:'男教练'}
async function unpack(s){
 if(s.url){
   const response=await fetch(s.url)
   if(!response.ok)throw Error('未能加载动作资源，请检查网络后重试。')
   const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
   return new Uint8Array(await new Response(stream).arrayBuffer())
 }
 const a=Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),x=>x.charCodeAt(0))
 const stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function animation(name,record){
 const data=await unpack(record.body),tracks=[],times={}
 let offset=0
 for(const [bone,prop,n] of record.tracks){
    const rotation=prop==='rotation',width=rotation?4:3,denom=rotation?65536:1000000
    const count=n*width,values=new Float32Array(count)
    const stamps=times[n]??=Float32Array.from({length:n},(_,i)=>i*record.duration/(n-1))
    for(let d=0;d<width;d++){
       let delta=0,total=0
       for(let j=0;j<n;j++){
          const i=offset+d*n+j
          delta+=data[i]|data[i+count]<<8|data[i+count*2]<<16|data[i+count*3]<<24
          total+=delta;values[j*width+d]=total/denom
       }
    }
    offset+=4*count
    if(rotation)for(let i=0;i<count;i+=4){
       const inv=1/Math.hypot(values[i],values[i+1],values[i+2],values[i+3])
       for(let j=0;j<4;j++)values[i+j]*=inv
    }
    const Track=rotation?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
    tracks.push(new Track(bone+'.'+(rotation?'quaternion':prop==='translation'?'position':'scale'),stamps,values))
 }
 if(offset!==data.length)throw Error('动作数据不完整')
 return new T.AnimationClip(name,record.duration,tracks)
}
// Keep each triangle on its source skin. Split the draw groups according to
// the joint with most influence, so a faded torso never hides a planted foot.
function regions(a){
 const groups=[]
 a.scene.traverse(m=>{
    if(!m.isSkinnedMesh)return
    const geom=m.geometry,tri=geom.index.array
    const ids=geom.attributes.skinIndex.array,w=geom.attributes.skinWeight.array
    const part=m.skeleton.bones.map(b=>/^(Thigh|Shin|Knee|Foot|Toe|Ankle)/.test(b.name)?2:/^(Arm|Elbow|Twist|Hand|D|Fore|Sleeve)/.test(b.name)?1:0)
    const bucket=[[],[],[]]
    const primary=i=>{
      let k=i*4
      for(let j=k+1;j<i*4+4;j++)if(w[j]>w[k])k=j
      return part[ids[k]]
    }
    for(let i=0;i<tri.length;i+=3){
       const x=primary(tri[i]),y=primary(tri[i+1]),z=primary(tri[i+2])
       bucket[y===z?y:x].push(tri[i],tri[i+1],tri[i+2])
    }
    const base=m.material
    const materials=[]
    const geometry=geom.clone()
    const ix=geometry.index.array
    let offset=0
    geometry.clearGroups()
    for(const [type,subset] of bucket.entries()){
       if(!subset.length)continue
       ix.set(subset,offset)
       geometry.addGroup(offset,subset.length,materials.length)
       const mat=base.clone();materials.push(mat)
       groups.push({type,mat})
       offset+=subset.length
    }
    m.geometry=geometry;m.material=materials
 })
 let last
 a.focus=k=>{
    if(k===last)return
    last=k
    for(const {type,mat} of groups){
       const fade=k==='torso'?type===0:k==='upper'?type!==2:k==='lower'?type===2:false
       mat.transparent=fade;mat.depthWrite=!fade;mat.opacity=fade?.14:1;mat.needsUpdate=true
    }
 }
}
export function library(data){
 const meshes={},clips={},old={}
 const read=async s=>actor(await unpack(s))
 const load=async k=>{
    const rig=frog(k)?'frog':k
    const ready=clips[rig]??=Promise.all(Object.entries(data.motion[rig]).map(([name,m])=>animation(name,m)))
      .catch(err=>{clips[rig]=null;throw err})
    const [a,animations]=await Promise.all([read(data.mesh[k]),ready])
    a.clips.push(...animations)
    regions(a)
    return a
 }
 return {get:k=>meshes[k]??=load(k).catch(err=>{meshes[k]=null;throw err}),legacy:k=>old[k]??=read(data.old[k]),raw:async()=>data.raw?new Int16Array((await unpack(data.raw)).buffer):null}
}
