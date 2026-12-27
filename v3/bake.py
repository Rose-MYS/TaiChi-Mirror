"""Write independent, fully skinned glTF 2.0 files without intermediate FBX."""
from anatomy import Body,takes,unit,read
from tailor import Model
from pathlib import Path
import struct,json,sys,numpy as np

def glb(model,clips,path):
    rig=model.b.rig;names=list(rig)
    data=bytearray()
    nodes=[];views=[];access=[];animations=[];mats=[];meshes=[]
    roots=[0]
    def store(arr,ty,typ=5126,limits=False):
        a=np.ascontiguousarray(arr,{5126:'<f4',5125:'<u4',5123:'<u2'}[typ])
        assert np.isfinite(a).all()
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes))
        data.extend(a.tobytes())
        while len(data)%4:data.append(0)
        q=dict(bufferView=len(views)-1,count=len(a),type=ty,componentType=typ)
        if limits:q.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
        access.append(q)
        return len(access)-1
    ib=[]
    for n,(p,v) in rig.items():
        node=dict(name=n,translation=(v-rig[p][1] if p else v).tolist())
        if p:nodes[names.index(p)].setdefault('children',[]).append(len(nodes))
        nodes.append(node)
        T=np.eye(4);T[:3,3]=-v;ib.append(T.T)
    skin=dict(joints=list(range(len(rig))),inverseBindMatrices=store(ib,'MAT4'),skeleton=0)
    groups={}
    for (part,color),vals in model.mesh.items():
        V,F,J,W,C=[np.concatenate(v) for v in vals[:5]]
        N=np.zeros_like(V)
        a,b,c=V[F].transpose(1,0,2)
        normal=np.cross(b-a,c-a)
        for i in range(3):np.add.at(N,F[:,i],normal)
        N=unit(N)
        N[np.linalg.norm(N,axis=1)<.1]=[0,1,0]
        assert np.allclose(W.sum(1),1)
        rgb=np.array(list(bytes.fromhex(color)))/255
        tint=np.repeat(np.minimum(1,C),3,axis=1)
        if hasattr(model,'paint'):
            rgb,tint=model.paint(part,color,V,rgb,tint)
        elif model.bare and part=='Suit' and color==model.skin:
            x,y,z=V.T
            mask=np.exp(-((x/.168)**2+((y-.133)/.162)**2)**2)*np.clip(-z/.11,0,1)
            tint*=((rgb+.055)/1.055)**2.4*(1+mask[:,None]*np.array([0,.275,10.5]))
            rgb=np.ones(3)
        gold=color==model.gold
        mats.append(dict(name=part+color,pbrMetallicRoughness=dict(baseColorFactor=[*(((rgb+.055)/1.055)**2.4),1.],metallicFactor=.26 if gold else 0,roughnessFactor=.43 if gold else .78)))
        attrs=dict(POSITION=store(V,'VEC3',limits=True),NORMAL=store(N,'VEC3'),JOINTS_0=store(J,'VEC4',5123),WEIGHTS_0=store(W,'VEC4'),COLOR_0=store(tint,'VEC3'))
        groups.setdefault(part,[]).append(dict(attributes=attrs,indices=store(F.ravel(),'SCALAR',5125),material=len(mats)-1))
    for part,prim in groups.items():
        roots.append(len(nodes));nodes.append(dict(name=part,mesh=len(meshes),skin=0))
        meshes.append(dict(name=part,primitives=prim))
    for info,t,z in clips:
        sam=[];ch=[];time={}
        for n,props in z.items():
            for prop,A in props.items():
                if prop=='rotation' and np.abs(A-A[0]).max()<1e-6 and np.linalg.norm(A[0]-[0,0,0,1])<1e-5:continue
                step=3 if n.startswith('D') else 1
                ii=np.unique(np.r_[0:len(t):step,len(t)-1])
                if step not in time:time[step]=store(t[ii],'SCALAR',limits=True)
                sam.append(dict(input=time[step],output=store(A[ii],'VEC4' if prop=='rotation' else 'VEC3')))
                ch.append(dict(sampler=len(sam)-1,target=dict(node=names.index(n),path=prop)))
        animations.append(dict(name=info['name'],channels=ch,samplers=sam))
    desc=dict(asset=dict(version='2.0',generator='TaiChi Mirror / 3'),scene=0,scenes=[dict(nodes=roots)],nodes=nodes,meshes=meshes,materials=mats,skins=[skin],animations=animations,accessors=access,bufferViews=views,buffers=[dict(byteLength=len(data))])
    h=json.dumps(desc,separators=(',',':')).encode()
    h+=b' '*(-len(h)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(h)+len(data),len(h),b'JSON')+h+struct.pack('<I4s',len(data),b'BIN\0')+data)
    print(path.name,sum(x[-1] for x in model.mesh.values()),'vertices',path.stat().st_size,flush=True)
if __name__=='__main__':
    old,out=map(Path,sys.argv[1:3]);out.mkdir(exist_ok=True,parents=True)
    movements=list(takes(old))
    (out/'clips.json').write_text(json.dumps([d[0] for d in movements],ensure_ascii=False,indent=2),encoding='utf8')
    cache={}
    for s in sys.argv[3:] or ['jade','man','plain','bamboo','red','sport']:
        kind=s if s in ['jade','man'] else 'frog'
        b=Body(kind);model=Model(b,s)
        if kind not in cache:cache[kind]=[(info,t,b.perform(j,m,t,info)) for info,j,m,t in movements]
        glb(model,cache[kind],out/(s+'.glb'))
