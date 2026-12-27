"""Generate a continuous skeletal take. Feet pivot about planted forefeet, hands use world targets."""
import sys,json
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Slerp
from scipy.interpolate import PchipInterpolator
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v3'))
from anatomy import Body,R,unit,mv,rot,between,swing,smooth,X,Y,Z
from tailor import Model
from bake import glb
from moves import keyframes
from fit import Mascot,fit_keys

def dot(a,b):return (a*b).sum(-1)
def mag(a):return np.linalg.norm(a,axis=-1)
def scale(v,a):return v*np.asarray(a)[...,None]
def xyz(*args):return np.column_stack(args)
def palm(y,z):
    y=unit(y); x=unit(np.cross(y,z))
    return np.stack((x,y,np.cross(x,y)),axis=2)
def solve(a,w,l,u,pole):
    line=unit(w-a);d=mag(w-a)
    reach=(l*l-u*u+d*d)/(2*d)
    bend=unit(pole-scale(line,dot(line,pole)))
    return a+scale(line,reach)+scale(bend,np.sqrt(np.maximum(1e-8,l*l-reach*reach)))
def axis(d,x):
    y=-unit(d);z=unit(np.cross(x,y))
    return np.stack((np.cross(y,z),y,z),axis=-1)


def animate(lesson,who='jade'):
    body=Mascot() if who=='frog' else Body(who)
    rig=body.rig
    keys=keyframes(lesson)
    fit_keys(keys,body)
    t=np.arange(lesson['duration']*24+1)/24
    times,values=zip(*keys)
    raw=lambda name:np.array([d[name] for d in values])
    def curve(a,sigma=1.9):
        p=PchipInterpolator(times,a)(t)
        return smooth(p,sigma) if sigma else p
    c={name:curve(raw(name),0 if name in ['lx','ll','rx','rl'] else 1.8) for name in values[0]}
    root=xyz(c['x'],c['y'],c['z'])
    M={};pos={'Root':root}
    def place(n):
        p,q=rig[n]
        pos[n]=pos[p]+mv(M[p],q-rig[p][1])
        return pos[n]
    def core(f,g):
        return rot('z',-c['tilt']*g)@rot('x',-c['pitch']*f)@rot('y',c['turn']*g)
    breath=np.sin(t*2*np.pi/5.6)
    M.update(Root=core(.43 if body.frog else .635,.07),Lumbar=core(.832,.54),Spine=core(.962,.83),Chest=core(1,1)@rot('x',.55*breath))
    M['Head']=rot('z',-c['roll'])@rot('y',c['look'])@rot('x',-c['nod'])
    M['Neck']=between(M['Chest'],M['Head'],.47)
    sides=[('L',-1),('R',1)]
    # Both knees respect the reachable envelope of the planted ankle, even during weight transfer.
    feet={}
    for name,s in sides:
        leg=.45*body.l; foot=rot('x',-c['heel']); off=body.l*np.array([0,-.082,-.178])
        ankle=xyz(c[name.lower()+'x'],c[name.lower()+'l'],t*0+off[2])-mv(foot,off)
        feet[name]=ankle,foot
        hip=root+mv(M['Root'],rig['Thigh'+name][1])
        maxHeight=ankle[:,1]+np.sqrt((leg*1.998)**2-((hip-ankle)[:,[0,2]]**2).sum(1))
        root[:,1]-=np.logaddexp(0,480*(hip[:,1]-maxHeight))/480
    for q in ['Lumbar','Spine','Chest','Neck','Head']:place(q)
    sway=next(b['start'] for b in lesson['blocks'] if b['action']=='sway右')
    end=next(b['start'] for b in lesson['blocks'] if b['action']=='narrow')
    knees=np.interp(t,[sway-1.49,sway,end,end+1],[0,1,1,0])
    for name,s in sides:
        def f(n):return n+name
        ankle,foot=feet[name];H=place(f('Thigh'))
        K=solve(H,ankle,leg,leg,xyz(c['ab']*s,t*0,t*0-1))
        thigh=M[f('Thigh')]=swing(-Y,unit(K-H))
        shin=M[f('Shin')]=swing(-Y,unit(ankle-K))
        M[f('Knee')]=between(thigh,shin,.49)
        M[f('Hem')]=M['Root'] if body.frog else between(M['Root'],thigh,.68)
        M[f('Ankle')]=between(shin,foot,.52);M[f('Foot')]=foot;M[f('Toe')]=rot('x',-.15*c['heel'])
        place(f('Shin'));place(f('Foot'));place(f('Toe'))
        assert mag(pos[f('Foot')]-ankle).max()<1e-5
        v=c[name];mirror=np.array([s,1,1])
        inc=np.clip((v[:,1]-.22)/.5,0,1)
        M[f('Collar')]=M['Chest']@rot('z',s*(5.5*inc+.38*breath))@rot('y',s*4.7*inc)
        place(f('Collar'));A=place(f('Arm'))
        goal=root+v[:,:3]*mirror
        # The wrist follows the upper thigh while the torso circles over the legs.
        sideHeight=np.clip((A[:,1]-K[:,1]-.4)*2.35,.22,.88)
        contact=K+scale(H-K,sideHeight)+[.025*s,.057,-.084]
        if body.frog:
            # Short legs sit below a broad abdomen. Support the hands on the
            # outer thighs and reach around the abdomen without folding it flat.
            contact=K+.33*(H-K)+[s*.096,.027,-.094]
        goal+=scale(contact-goal,knees)
        pole=v[:,9:12]*mirror
        pole+=scale([s*.55,0,.35],knees)
        along=unit(goal-A);u=.305*body.u;l=.262*body.u
        if body.frog:
            # Distribute a small, smooth extension over both segments. This gives
            # the mascot room for palms over the crown and across the belly.
            face=pos['Head']+mv(M['Head'],[0,.103,-.015])
            folding=np.clip((c['pitch']-2)/15,0,1)
            close=np.logaddexp(0,80*(.349-mag(goal-face)))/80
            goal[:,0]+=s*1.12*smooth(close*folding,2.5)
            along=unit(goal-A)
            high=np.clip((v[:,1]-.46)/.454,0,1)
            lace=np.clip((.202-v[:,0])/.085,0,1)
            extra=.079*high*lace+.023*high
            maximum=.454+.144*high+.025*folding
            maximum+=.084*np.clip((.24-v[:,0])/.2,0,1)
            extension=.406+np.logaddexp(0,65*(mag(goal-A)-.406))/65+extra
            stretch=smooth((maximum-np.logaddexp(0,65*(maximum-extension))/65)/(l+u),1.35)
            u,l=u*stretch,l*stretch
        d=np.maximum(.153,.989*(l+u)-np.logaddexp(0,200*(.989*(l+u)-mag(goal-A)))/200)
        W=A+scale(along,d);E=solve(A,W,u,l,pole)
        pos[f('Hand')]=W
        pos[f('Fore')]=E
        normal=unit(np.cross(E-A,W-E))
        normal=unit(smooth(normal,2.8))
        upper=M[f('Arm')]=axis(E-A,normal)
        lower=M[f('Fore')]=axis(W-E,normal)
        M[f('Elbow')]=between(upper,lower,.48);M[f('Sleeve')]=between(upper,lower,.105)
        if body.frog:
            pos[f('stretch')]=stretch
        hands=raw(name)
        qm=palm(hands[:,3:6]*mirror,hands[:,6:9]*mirror)
        q=Slerp(times,R.from_matrix(qm))(t).as_quat()
        q[1:]*=np.cumprod(np.where(dot(q[1:],q[:-1])<0,-1,1))[:,None]
        P=R.from_quat(smooth(q,2.5)).as_matrix()
        finger=P[:,:,1];along=unit(W-E)
        arc=np.cross(finger,along)
        angle=np.arctan2(mag(arc),dot(finger,along))
        ease=np.logaddexp(0,22*(angle-np.deg2rad(69)))/22
        M[f('Hand')]=R.from_rotvec(scale(unit(arc),ease)).as_matrix()@P
        M[f('Twist')]=lower@rot('y',smooth(dot(lower[:,:,2],P[:,:,0])*23,3))
        M[f('Lid')]=M['Head'];M[f('Rib')]=M['Chest']@rot('x',1.11*breath)
        close=v[:,12];blade=v[:,13]
        if body.frog:
            close=close*.85
            blade=blade*.85
        for j in range(5):
            parent=f('Hand')
            for g in range(3):
                n=f('D%d%d'%(j,g))
                a=[5,7,4][g]+(j-2)*1.3+.41*breath
                a=a+close*[72,83,49][g]+blade*(j>1)*[51,62,47][g]
                spread=s*([-32,-5,-1,3,7][j]*(1-close*.85) if not g else 0)
                if j==0:
                    fold=np.minimum(1,close*1.2)
                    a=[22,12,8][g]-fold*[14,7,5][g]
                    if not g:spread=s*(-32+106*fold-23*blade)
                M[n]=M[parent]@rot('z',spread)@rot('x',a);parent=n
        for sample in (0,2,3,6,7,8):
            st,en=lesson['sections'][sample]['start'],lesson['sections'][sample+1]['start']
            mismatch=mag(W-goal)*((t>=st)&(t<en))
            print(name,sample,'arm reach clamps',round(mismatch.max(),3),'at',t[np.argmax(mismatch)])
    result={'Root':{'translation':root}}
    blink=np.exp(-(((t+1.7)%4.67-2.335)/.066)**2)
    for n,(p,bind) in rig.items():
        m=M[n] if p is None else M[p].transpose(0,2,1)@M[n]
        q=R.from_matrix(m).as_quat()
        q[1:]*=np.cumprod(np.where(dot(q[1:],q[:-1])<0,-1,1))[:,None]
        result.setdefault(n,{})['rotation']=q
        delta=np.degrees(2*np.arccos(np.minimum(1,dot(q[1:],q[:-1]))))
        if delta.max()>11:print(n,round(delta.max(),2),'at',np.argmax(delta)/24)
        if n.startswith('Lid') and not body.frog:result[n]['scale']=xyz(t*0+1,1-.96*blink,1-.45*blink)
    if body.frog:
        for side in 'LR':
            for bone in ('Elbow','Fore','Twist','Hand','Sleeve'):
                name=bone+side
                parent,point=rig[name]
                result[name]['translation']=scale(point-rig[parent][1],pos['stretch'+side])
            result['Hem'+side]['scale']=xyz(t*0+1,np.clip((root[:,1]-.026)/.234,.35,1),t*0+1)
    return body,t,result,pos,c

if __name__=='__main__':
    out=Path(sys.argv[1])
    lesson=json.loads((out/'course.json').read_text(encoding='utf8'))
    body,t,result,pos,_=animate(lesson)
    np.savez_compressed(out/'markers.npz',**pos)
    glb(Model(body,'jade'),[(dict(name='silk',duration=lesson['duration']),t,result)],out/'jade.glb')
