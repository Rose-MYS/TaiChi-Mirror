"""Motion in metres. +Y up, toes point to -Z. Offline retarget from the approved takes."""
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d
import json,sys,struct
X,Y,Z=np.eye(3)
def unit(a):return a/np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def rot(a,v):return R.from_euler(a,v[:,None] if np.ndim(v)==1 else v,degrees=True).as_matrix()
def turn(m,f):
    return R.from_rotvec(R.from_matrix(m).as_rotvec()*np.asarray(f)[...,None]).as_matrix()
def between(m,n,f):return m@turn(m.transpose(0,2,1)@n,f)
def mv(m,p):return np.einsum('...ij,...j->...i',m,p)
def swing(a,b):
    axis=np.cross(a,b)
    return R.from_rotvec(unit(axis)*np.arctan2(np.linalg.norm(axis,axis=-1),np.sum(a*b,axis=-1))[...,None]).as_matrix()
def smooth(v,s):return gaussian_filter1d(v,s,axis=0,mode='nearest')
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def source(path):
    b=(path/'taichi24.glb').read_bytes()
    h=struct.unpack_from('<I',b,12)[0]+20
    d=json.loads(b[20:h]);clip=d['animations'][0]
    def arr(i):
        a=d['accessors'][i];j=d['bufferViews'][a['bufferView']]
        return np.frombuffer(b,np.float32,a['count']*(4 if a['type']=='VEC4' else 1),h+8+j.get('byteOffset',0)).reshape(-1,4)
    ns=d['nodes'];parent={ns[i]['name']:n['name'] for n in ns for i in n.get('children',[])}
    m={}
    for c in clip['channels']:
        prop=c['target']['path'];n=ns[c['target']['node']]['name']
        if prop not in ('rotation','weights'):continue
        out=arr(clip['samplers'][c['sampler']]['output'])
        if prop=='weights':m['curl']=out
        if prop!='rotation':continue
        mat=R.from_quat(out).as_matrix()
        m[n]=m[parent[n]]@mat if n!='Root' else mat
    return read(path/'lesson.json'),dict(np.load(path/'joints.npz')),m
class Body:
    def __init__(self,who):
        self.who=who
        self.frog=who=='frog'
        self.male=who=='man'
        # leg, shoulder level, shoulder half-span, arm scale, hand, bulk, head
        self.l,self.h,self.w,self.u,self.d,self.b,self.e={
          'jade':(.875,.507,.179,.939,.945,1.,1.),
          'man':(.946,.537,.207,1.033,1.034,1.12,1.04),
          'frog':getattr(self,'proportions',(.686,.423,.225,.867,.99,1.39,1.37))}[who]
        self.rig={}
        add=self.add
        add('Root',None,[0,0,0])
        add('Lumbar','Root',[0,.19*self.h,0])
        add('Spine','Lumbar',[0,.46*self.h,0])
        add('Chest','Spine',[0,.72*self.h,0])
        add('Neck','Chest',[0,self.h+.025,0])
        add('Head','Neck',[0,self.h+.1*self.e,-.009])
        for side,s in [('L',-1),('R',1)]:
            f=lambda n:n+side
            add(f('Lid'),'Head',[s*.034*self.e,self.h+.186*self.e,-.098*self.e])
            add(f('Collar'),'Chest',[s*.04,self.h-.018,0])
            add(f('Arm'),f('Collar'),[s*self.w,self.h,0])
            A=self.rig[f('Arm')][1];E=A-Y*.305*self.u;W=E-Y*.262*self.u
            add(f('Sleeve'),f('Arm'),A-Y*.18*self.u)
            add(f('Elbow'),f('Arm'),E)
            add(f('Fore'),f('Arm'),E)
            add(f('Twist'),f('Fore'),E-Y*.135*self.u)
            add(f('Hand'),f('Fore'),W)
            for k,(x,y,span) in enumerate(self.digits(s)):
                for j in range(3):
                    add(f('D%d%d'%(k,j)),f('Hand') if j==0 else f('D%d%d'%(k,j-1)),
                        W+self.d*np.array([x,y+sum(span[:j]),.009 if k==0 else 0]))
            H=np.array([s*.096*self.l,0,0]);K=H-Y*.45*self.l;F=K-Y*.45*self.l
            add(f('Thigh'),'Root',H)
            add(f('Hem'),'Root',H)
            add(f('Knee'),f('Thigh'),K)
            add(f('Shin'),f('Thigh'),K)
            add(f('Ankle'),f('Shin'),F)
            add(f('Foot'),f('Shin'),F)
            add(f('Toe'),f('Foot'),F+self.l*np.array([0,-.082,-.178]))
            add(f('Rib'),'Chest',[.06*s,.795*self.h,0])
    def digits(self,s):
        for x,y,length in [(.026,.041,.084),(.029,.084,.078),(.009,.089,.085),(-.011,.085,.081),(-.03,.079,.066)]:
            yield s*x,y,np.array([.455,.315,.23])*length
    def add(self,n,p,pos):self.rig[n]=(p,np.array(pos,dtype=float))
    def perform(self,j,m,t,clip):
        l,h,u,b=self.l,self.h,self.u,self.b
        root=j['Root']*l
        root[:,[0,2]]-=root[0,[0,2]]
        pelvis=m['Root']; chest=m['Chest']
        breath=np.sin(2*np.pi*t/5.4)
        # The chest carries the shoulder line. Lumbar bend and rib excursion
        # are independent of the lower-body support constraints.
        mats={'Root':pelvis,'Lumbar':between(pelvis,chest,.51),
            'Spine':between(pelvis,chest,.83),'Chest':chest@rot('x',.62*breath),
            'Neck':between(chest,m['Head'],.45),'Head':m['Head']}
        pos={'Root':root}
        def resolve(n):
            parent,bind=self.rig[n]
            pos[n]=pos[parent]+mv(mats[parent],bind-self.rig[parent][1])
            return pos[n]
        for n in ['Lumbar','Spine','Chest','Neck','Head']:resolve(n)
        for i,side in enumerate('LR'):
            f=lambda n:n+side
            s=i*2-1
            for name in ('Thigh','Shin'):mats[f(name)]=m[f(name)]@rot('x',180)
            mats[f('Hem')]=between(pelvis,mats[f('Thigh')],.68)
            foot=m[f('Foot')]
            mats[f('Foot')]=foot
            mats[f('Knee')]=between(mats[f('Thigh')],mats[f('Shin')],.49)
            mats[f('Ankle')]=between(mats[f('Shin')],foot,.53)
            # Roll the forefoot around the same contact as in the source.
            pitch=np.rad2deg(np.arcsin(foot[:,1,2]*-1))
            mats[f('Toe')]=foot@rot('x',np.clip(-pitch,0,32)*.75)
            for n in ('Thigh','Shin','Foot','Toe'):resolve(f(n))
            hand=m[f('Hand')]
            span=j[f('Hand')]-j[f('Arm')]
            # Shoulder glides up and forward with the arm.
            inc=np.clip((span[:,1]+.22)/.5,0,1)
            mats[f('Collar')]=mats['Chest']@rot('z',s*(5*inc+breath*.45))@rot('y',s*5*inc)
            resolve(f('Collar'));A=resolve(f('Arm'))
            target=A+span*u
            # Match low reaches to the leg plane, including a wider abdomen.
            local=mv(chest.transpose(0,2,1),target-root)
            belly=np.exp(-(local[:,0]/(.165*b))**4-((local[:,1]-.20)/.19)**4)
            if hasattr(self,'paws'):
                local=self.paws(local,s,inc)
            elif self.frog:
                local[:,0]+=s*.034*(1-inc)
                local[:,2]-=belly*.105
                local[:,1]+=.02*inc
            else:
                local[:,0]+=s*(.011+.038*np.clip(-local[:,1]/.06+.5,0,1))*(1-inc)
                local[:,2]-=belly*.014
            local[:,1]-=np.clip((.65*l-root[:,1])/.3,0,1)*(.086 if not self.frog else .055)
            target=root+mv(chest,local)
            # Envelope corrections in the same horizontal plane as the source.
            # A broad opening and a delayed drop precede the low threading palm.
            # Avoid the left/right label reversals in the middle of the turn.
            if 'adjust' in clip:
                target=clip['adjust'](self,i,s,t,target,root,chest)
            else:
                phase=np.interp(t,[0]+[x[0] for x in clip['marks']]+[clip['duration']],
                    {1:[0,2.921,10.15,13.68,13.8],3:[0,2.127,5.597,6.907,7.733],
                     16:[0,1.74,6.24,9.27,11.49,12.867]}[clip['number']])
                bump=lambda at,width:np.exp(-((phase-at)/width)**2)
                if clip['number']==1:
                    target[:,0]+=s*u*.035/(1+np.exp(-(phase-7.6)*3))
                    target[:,1]+=u*(.024*bump(12,.72)-.021*bump(8.3,.52))
                if clip['number']==3:
                    if not i:target[:,1]-=u*(.022*bump(2.39,.41)+.037*bump(6.36,1.42))
                if clip['number']==16:
                    if not i:
                        target[:,0]+=u*(-.068*bump(3.87,.64)+.046*bump(9.97,.82))
                        target[:,1]+=u*(.048*bump(3.95,.45)-.055*bump(5.25,.73)-.019*bump(2,.66))
                    else:
                        target[:,0]+=u*(-.074*bump(2.9,3.1)+.049*bump(11.88,1.55))
                        target[:,1]+=u*(.025*bump(3.82,1.45)-.063*bump(9.65,.78))
            L,U=.305*u,.262*u
            norm=np.linalg.norm(target-A,axis=1)
            dist=.986*(L+U)-np.logaddexp(0,170*(.986*(L+U)-norm))/170
            dist=np.maximum(dist,.158)
            axis=unit(target-A)
            W=A+axis*dist[:,None]
            bend=j[f('Fore')]-j[f('Arm')]
            old=unit(span)
            ref=mv(swing(old,axis),unit(bend-old*np.sum(old*bend,axis=1)[:,None]))
            reach=(L**2-U**2+dist**2)/(2*dist)
            E=A+reach[:,None]*axis+np.sqrt(np.maximum(0,L**2-reach**2))[:,None]*ref
            for n,v in [('Arm',E-A),('Fore',W-E)]:
                base=m[f(n)]@rot('x',180)
                mats[f(n)]=swing(-base[:,:,1],unit(v))@base
            mats[f('Elbow')]=between(mats[f('Arm')],mats[f('Fore')],.48)
            mats[f('Sleeve')]=between(mats[f('Arm')],mats[f('Fore')],.105)
            palm=swing(unit(span),axis)@hand
            along=unit(W-E);finger=palm[:,:,1]
            arc=np.cross(finger,along)
            bend=np.arctan2(np.linalg.norm(arc,axis=-1),(finger*along).sum(1))
            limit=np.radians(56+16*m['curl'][:,2+i])
            ease=np.logaddexp(0,25*(bend-limit))/25
            mats[f('Hand')]=R.from_rotvec(unit(arc)*ease[:,None]).as_matrix()@palm
            # Distribute pronation along the forearm, without twisting the cuff 180 degrees.
            twist=np.sum(mats[f('Fore')][:,:,2]*hand[:,:,0],axis=1)
            mats[f('Twist')]=mats[f('Fore')]@rot('y',smooth(twist*26,4))
            resolve(f('Fore'));resolve(f('Hand'))
            mats[f('Rib')]=mats['Chest']@rot('x',breath*1.45)
            close=m['curl'][:,i];hook=m['curl'][:,2+i]
            for k in range(5):
                p=f('Hand')
                for g in range(3):
                    n=f('D%d%d'%(k,g))
                    angle=[6,8,5][g]+(k-2)*1.6+close*[54,72,48][g]+.7*breath
                    spread=0*t
                    if g==0:
                        spread=s*([-34,-5,-1,3,8][k]*(1-hook)+hook*[16,17,6,-5,-16][k])
                        if k==0:angle+=13
                    # Oppose the thumb and converge the four fingertips in the hook.
                    folded=[[19,21,8],[41,24,5],[49,21,5],[45,22,6],[36,16,5]][k][g]
                    angle=angle*(1-hook)+folded*hook
                    mats[n]=mats[p]@rot('z',spread)@rot('x',angle)
                    p=n
            mats[f('Lid')]=mats['Head']
        blink=np.exp(-(((t+1.7)%4.67-2.335)/.065)**2)
        result={'Root':{'translation':root}}
        for name,(p,bind) in self.rig.items():
            m1=mats[name] if p is None else mats[p].transpose(0,2,1)@mats[name]
            q=R.from_matrix(m1).as_quat()
            q[1:]*=np.cumprod(np.where(np.sum(q[1:]*q[:-1],axis=1)<0,-1,1))[:,None]
            result.setdefault(name,{})['rotation']=q
            if name.startswith('Lid'):
                result[name]['scale']=np.column_stack([t*0+1,1-.965*blink,1-.45*blink])
        return result

def takes(old):
    for mode,path in [('flow',old/'routine'),('class',old)]:
        course,j,m=source(path)
        for i in [0,2,15]:
            step=course['steps'][i]
            start=round(step['start']*30);end=round(step['end']*30)
            cut=lambda d:{k:v[start:end+1] for k,v in d.items()}
            info=dict(name=mode+str(i+1),mode=mode,number=i+1,title=step['title'],cue=step['cue'],
                start=start/30,duration=(end-start)/30,offset=course['sourceStart'],marks=[[t-start/30,label] for t,label in step['marks']])
            yield info,cut(j),cut(m),np.arange(end-start+1)/30

