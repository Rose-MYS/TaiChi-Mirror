"""Parametric garment panels, articulated extremities and portrait in bind space."""
import numpy as np
from math import pi,sin,cos,sqrt,exp
from anatomy import X,Y,Z,unit,rot
from scipy.interpolate import CubicSpline
def mix(a,b,k):
    if k<=0 or a==b:return a
    if k>=1:return b
    return {a:1-k,b:k}
def weights(rows,t):
    for (a,b),(c,d) in zip(rows,rows[1:]):
        if t<=c:return mix(b,d,(t-a)/(c-a))
    return rows[-1][1]
def array(x):return np.asarray(x,dtype=float)
def sphere(p,r,n=20,m=12):
    lat=np.linspace(-pi/2+.01,pi/2-.01,m+1)[:,None]
    a=np.arange(n)*2*pi/n
    return array(p)+array(r)*np.stack([np.cos(lat)*np.sin(a),np.sin(lat)+a*0,-np.cos(lat)*np.cos(a)],axis=-1)
class Model:
    def __init__(self,b,style):
        self.b=b
        self.mesh={}
        self.part='Suit'
        self.ids=list(b.rig)
        self.style=style
        self.frog=b.frog
        self.sport=style=='sport'
        self.bare=style=='plain'
        self.skin='ffcf42' if b.frog else ('d79a78' if b.male else 'f3bb98')
        self.cloth,self.pants,self.edge,self.gold={
          'jade':('b9dfd4','28665e','18554f','e7bb76'),
          'man':('29486a','1e334b','8fb7cb','f0d9a7'),
          'plain':(self.skin,self.skin,'fff5d2','ef9c35'),
          'bamboo':('64b891','285855','174e46','ffdf96'),
          'red':('c74438','862935','75242b','ffd681'),
          'sport':('fff8e7','23458c','264c9b','ff7146')}[style]
        self.jacket()
        for s,key in [(-1,'L'),(1,'R')]:
            self.arm(s,key);self.leg(s,key)
        self.part='Face'
        if b.frog:self.naiwa()
        else:self.portrait()
    def panel(self,col,P,w,shade=1.,caps=True):
        P=array(P);m,n,_=P.shape
        key=self.part,col
        if key not in self.mesh:self.mesh[key]=[[],[],[],[],[],0]
        mesh=self.mesh[key]
        a=np.arange((m-1)*n).reshape(m-1,n)
        b=np.roll(a,-1,axis=1)
        tris=np.stack([a,a+n,b,b,a+n,b+n],axis=-1).reshape(-1,3)
        if caps:
            i=np.arange(1,n-1);j=i*0
            tris=np.vstack([tris,np.stack([j,i,i+1],1),np.stack([j,i+1,i],1)+(m-1)*n])
        mesh[1].append(tris+mesh[5]);mesh[5]+=n*m
        mesh[0].append(P.reshape(-1,3))
        J=np.zeros((m,n,4),int);W=np.zeros_like(J,dtype=float)
        if not isinstance(w,list):w=[w]*m
        for i,row in enumerate(w):
            for j,q in enumerate(row if type(row)==list else [row]):
                ids=(q if isinstance(q,dict) else {q:1})
                for k,(bone,value) in enumerate(ids.items()):
                    J[i,j if type(row)==list else slice(None),k]=self.ids.index(bone)
                    W[i,j if type(row)==list else slice(None),k]=value
        mesh[2].append(J.reshape(-1,4));mesh[3].append(W.reshape(-1,4))
        mesh[4].append(np.broadcast_to(shade,(m,n)).reshape(-1,1))
    def ball(self,col,p,r,w,n=16,m=10,R=None):
        P=sphere([0,0,0],r,n,m)
        if R is not None:P=P@R.T
        self.panel(col,P+p,w,np.linspace(.79,1,m+1)[:,None])
    def tube(self,col,line,r,w,n=7,steps=0):
        q=array(line)
        if steps:q=CubicSpline(np.linspace(0,1,len(q)),q)(np.linspace(0,1,steps))
        t=unit(np.gradient(q,axis=0))
        x=np.eye(3)[np.argmin(abs(t[0]))]
        basis=[]
        for v in t:
            z=unit(np.cross(x,v));x=np.cross(v,z);basis.append([x,z])
        a=np.arange(n)*2*pi/n
        # y is the tangent. At theta 0 point towards -z.
        P=q[:,None,:]+(np.stack([np.sin(a),-np.cos(a)],1)@array(basis))*array(r).reshape(-1,1,1)
        self.panel(col,P,w)
    def loft(self,col,p,rows,w,n=28,fold=0,scale=1):
        # [height, half width, half depth, forward offset, gathering, horizontal offset]
        rings=[];shades=[];a=np.arange(n)*2*pi/n
        for i,row in enumerate(rows):
            h,x,z,d,g,u=list(row)+[0]*(6-len(row))
            f=g*fold*(np.sin(a*7+i*.38)+.56*np.sin(a*11-i*.21)+.24*np.sin(a*4+i))
            rings.append(np.stack([u+x*(1+f)*np.sin(a),0*a+h,-z*(1+f)*np.cos(a)+d],1))
            shades.append((.96+.42*f-.048*np.maximum(0,-np.cos(a)))*(1-.13*np.exp(-i/1.75)))
        self.panel(col,array(p)+array(rings)*scale,w,shades)
    def jacket(self):
        b=self.b;h=b.h
        f=b.frog
        B=b.b
        if f:
            rows=[(-.106,.158,.13,.005),(-.05,.209,.16,0),(.03,.238,.188,-.005),(.18,.25,.201,-.012),(.36,.254,.217,-.018),(.54,.239,.202,-.015),(.72,.22,.187,-.01),(.88,.221,.168,0),(1,.218,.151,0),(1.08,.174,.141,0),(1.15,.165,.129,0)]
        else:
            rows=[(-.123,.18,.129,0),(-.102,.181,.13,0),(-.018,.175,.133,.004),(.065,.165,.128,.003),(.18,.155,.117,.004),(.26,.147,.115,.002),(.31,.151,.118,0),(.39,.138,.109,0),(.5,.141,.114,-.003),(.61,.149,.119,-.004),(.72,.159,.128,-.009),(.8,.168,.132,-.012),(.875,.175,.122,-.008),(.938,.191,.108,0),(.985,.203,.098,.003),(1.033,.183,.086,.004),(1.071,.123,.073,.003),(1.107,.066,.059,0)]
            rows=[(t,x*B,z*B,c) for t,x,z,c in rows]
        def bind(y):
            return weights([(0,'Root'),(.25,'Lumbar'),(.54,'Spine'),(.86,'Chest')],y)
        def ribs(y,a):
            if y<.18 and not self.bare:
                return mix('Root','Hem'+('L' if a<0 else 'R'),min(.96,(.18-y)*(2.65 if f else 3.55))*min(1,abs(a)*2.6))
            k=max(0,1-abs(y-.8)*7)*.53
            return mix('Chest','Rib'+('L' if a<0 else 'R'),k) if k>0 else bind(y)
        self.loft(self.cloth,[0]*3,[(t*h,x,z,c,0 if f else max(0,1-t)) for t,x,z,c in rows],
            [[ribs(t,sin(i*pi/24)) for i in range(48)] for t,*_ in rows],48,.032)
        def rad(t):return [np.interp(t,array(rows)[:,0],col) for col in array(rows).T[1:]]
        def pt(t,u=0,depth=.003):
            x,z,c=rad(t)
            return [u,t*h,c-z*sqrt(max(0,1-(u/x)**2))-depth]
        if self.bare:
            # The belly tint is baked into the same vertices as the torso.
            return
        # Banded hem, stand collar and double piping.
        for y,sz,co in [(-.118,.023,self.edge),(-.089,.009,self.gold)]:
            x,z,c=rad(y)
            self.tube(co,[[sin(a)*(x+.004),h*y,c-cos(a)*(z+.004)] for a in np.linspace(0,2*pi,65)],sz*h*.49,[ribs(y,sin(a)) for a in np.linspace(0,2*pi,65)])
        r=.115 if f else .071*B
        self.loft(self.edge,[0,h,0],[(.033,r*1.11,r*1.08),(.05,r,r),(.085,r*.98,r)],'Chest',36)
        self.loft(self.gold,[0,h,0],[(.078,r*1.01,r*1.02),(.083,r*1.01,r*1.02)],'Chest',36)
        T=np.linspace(-.117,1.103,32)
        for u,color,r0 in [(0,self.edge,.005),(.005,self.gold,.0016)]:
            self.tube(color,[pt(t,u) for t in T],r0,[bind(t) for t in T])
        if self.sport:
            for s in (-1,1):
                T=np.linspace(.47,.96,21)
                for i in range(4):
                    self.tube(self.edge if i else self.gold,[pt(t,s*(.035+.308*(t-.47)+.013*i)) for t in T],.007,[bind(t) for t in T])
            return
        for t in [.16,.364,.568,.772,.976]:
            for s in (-1,1):
                arc=[pt(t+.009*sin(a),s*(.008+.030*(1-cos(a))/2),.007) for a in np.linspace(0,2*pi,13)]
                self.tube(self.edge,arc,.003,bind(t))
                self.ball(self.gold,pt(t,s*.006,.009),[.006,.006,.005],bind(t),10,6)
        # Small embroidered bamboo sprig on lapel
        for i in range(3):
            t=.642+i*.057
            self.tube(self.gold,[pt(t,.081+i*.007),pt(t+.05,.087+i*.007)],.00145,'Chest')
            for j in (-1,1):
                self.tube(self.gold,[pt(t+.045+k*.023,.087+i*.007+j*k*.011,.004) for k in range(3)],[.001,.005,.0004],'Chest')

    def arm(self,s,key):
        b=self.b
        tag=lambda n:n+key
        p=lambda n:b.rig[tag(n)][1]
        u=b.u;B=b.b;d=b.d
        arm,fore,hand=map(tag,['Arm','Fore','Hand'])
        def wt(t):return weights([(0,arm),(.21,tag('Sleeve')),(.302,tag('Elbow')),(.383,fore),(.505,tag('Twist'))],t)
        rows=[(-.025,.018),(-.017,.046),(-.001,.060),(.02,.067),(.062,.073),(.14,.068),(.185,.069),(.225,.066),(.255,.071),(.275,.067),(.30,.069),(.325,.066),(.354,.072),(.396,.073),(.445,.07),(.467,.069),(.483,.064),(.496,.068),(.51,.043),(.535,.039),(.548,.034)]
        if self.bare:rows=[(-.078,.014),(-.063,.036),(-.035,.05),(0,.057)]+[(t,.044+.012*sin(5*t)) for t,_ in rows if .04<t<.51]+[(.54,.036),(.56,.028)]
        rows=rows[::-1]
        self.loft(self.cloth,p('Arm'),[(-t*u,r*B,r*B*1.05,0,.0 if t<.08 or t>=.51 else 1) for t,r in rows],[wt(t) for t,r in rows],36,0 if self.bare else .052)
        if not self.bare:
            for t,t1,r,r1,color in [(.551,.51,.042,.05,self.edge),(.524,.516,.0495,.051,self.gold),(.553,.546,.043,.044,self.gold)]:
                self.loft(color,p('Arm'),[(-t*u,r*B,r*B),(-t1*u,r1*B,r1*B)],tag('Twist'))
            if self.sport:
                for i in (-1,1):
                    self.tube(self.edge if i==1 else self.gold,[p('Arm')+array([s*r*B*.995,-t*u,i*.01]) for t,r in rows if t<.45],[.009 for t,r in rows if t<.45],[wt(t) for t,r in rows if t<.45])
        self.part='Hands'
        fat=1.49 if b.frog else 1
        handColor='b27737' if b.frog else self.skin
        self.ball(handColor,p('Hand'),array([.028,.031,.023])*d*fat,hand)
        self.loft(handColor,p('Hand'),[(h,x*fat,z*fat) for h,x,z in [(-.016,.02,.016),(.002,.027,.019),(.038,.036,.019),(.071,.04,.016),(.084,.037,.013),(.093,.022,.008)]],hand,22,scale=d)
        for k,(_,_,span) in enumerate(b.digits(s)):
            names=[tag('D%d%d'%(k,j)) for j in range(3)]
            w=([names[0]]*3+[mix(names[0],names[1],.5),names[1],mix(names[1],names[2],.5)]+[names[2]]*4)
            a,c,L=np.cumsum(span)
            r=[.012,.0096,.0099,.0092,.0085][k]*fat
            self.loft(handColor,p('D%d0'%k),[(h,r*q,r*q) for h,q in [(-.008,.65),(0,1),(.015,.98),(a,.96),((a+c)/2,.86),(c,.84),(L-.007,.8),(L-.004,.7),(L-.001,.46),(L,.15)]],w,12,scale=d)
            if not b.frog:self.ball('f1bca5' if b.male else 'f8c8b3',p('D%d0'%k)+array([0,L-.01,-r*.73])*d,array([.005,.007,.0013])*d,names[2],10,5)
        self.part='Suit'
    def leg(self,s,key):
        b=self.b;l=b.l
        thigh,knee,shin,ankle,foot,toe=[n+key for n in ['Thigh','Knee','Shin','Ankle','Foot','Toe']]
        P=b.rig[thigh][1];F=b.rig[foot][1]
        B=1.17 if b.frog else 1
        def wt(t):return weights([(-.08,'Root'),(.117,thigh),(.35,thigh),(.449,knee),(.548,shin),(.8,shin),(.895,ankle)],t)
        rows=[(-.06,.056),(0,.079),(.075,.09),(.135,.093),(.205,.089),(.253,.084),(.322,.086),(.382,.084),(.418,.089),(.452,.086),(.478,.081),(.52,.085),(.542,.088),(.607,.087),(.684,.084),(.724,.082),(.772,.078),(.791,.082),(.816,.069),(.827,.05),(.864,.047),(.891,.043)][::-1]
        self.loft(self.pants,P,[(-t,min(.096,r*B),r*B*1.19,(.017 if t<.15 else .012) if t<.34 else 0,1 if .164<t<.825 else 0) for t,r in rows],[wt(t) for t,r in rows],36,0 if self.bare else .057,l)
        if not self.bare:
            for y,r,co in [(.872,.056,self.pants),(.844,.056,self.gold)]:
                self.loft(co,P,[(-y,r,r*1.05),(-y+(.006 if co==self.gold else .039),r+.003,r*1.11)],wt(.85),24,scale=l)
        shoe='fffcf0' if not b.male else '202d39'
        def boot(co,rows):
            rings=[];w=[]
            a=np.linspace(0,2*pi,36,endpoint=False)
            for h,x,z,d in rows:
                z1=d-z*np.cos(a)
                rings.append(np.stack([np.sin(a)*x*(1+.145*np.cos(a)),h+np.maximum(0,-.178-z1)*.48,z1],1))
                w.append([mix(foot,toe,(-k-.162)/.036) for k in z1])
            self.panel(co,F+l*array(rings),w)
        boot('e7e3cf' if not self.bare else 'ffdb7c',[(-.082,.052,.135,-.047),(-.078,.055,.14,-.047),(-.062,.055,.14,-.047)])
        boot(shoe,[(-.064,.054,.14,-.047),(-.049,.056,.139,-.047),(-.031,.054,.131,-.043),(-.014,.05,.107,-.023),(.01,.049,.076,-.006),(.034,.047,.056,.002)])
        for i in (1,-1):
            self.tube(self.edge,[F+l*array([i*x,y,z]) for x,y,z in [(.05,-.051,-.119),(.055,-.034,-.086),(.048,-.022,-.045),(.047,-.004,-.005),(.034,.009,.047)]],.005*l,foot,6,10)
        if not self.bare:
            for i in range(3):
                self.tube(self.gold,[F+l*array([x,-.021+.01*i-13*x*x,-.126+.017*i]) for x in np.linspace(-.033,.033,9)],.0025*l,foot)

    def portrait(self):
        b=self.b;m=b.male
        H=b.rig['Head'][1];e=b.e
        hair='201c24' if not m else '1c2029'
        gloss='37313a' if not m else '303039'
        self.loft(self.skin,H,[(-.097,.061,.062,0),(-.034,.048,.049,.012),(.034,.046,.051,.019),(.076,.057,.065,.021)],['Chest','Neck','Neck','Head'],24,scale=e)
        # Scalp, jaw, temples. Local negative Z is the front of the cheeks.
        rows=array([[-.005,.016,.027,-.049],[.004,.035,.049,-.031],[.019,.049 if not m else .058,.06,-.02],[.04,.061 if not m else .067,.075,-.005],[.065,.073,.088,.003],[.087,.079,.093,.006],[.113,.079,.095,.007],[.143,.079,.093,.008],[.17,.071,.08,.009],[.203,.047,.049,.012],[.218,.022,.03,.012]])
        shape=CubicSpline(rows[:,0],rows[:,1:])
        def face(x,y):
            u,v,c=np.moveaxis(shape(y),-1,0)
            def bump(a,h,w,q):return np.exp(-((abs(x)-a)/w)**2-((y-h)/q)**2)
            return c-v*np.sqrt(np.maximum(0,1-(x/u)**2))-.014*bump(0,.072,.013,.018)-.009*bump(0,.094,.011,.031)-.006*bump(.011,.067,.007,.006)-.004*bump(.031,.078,.025,.022)+.003*bump(.032,.103,.022,.013)-.003*bump(0,.044,.028,.012)-.003*bump(0,.012,.023,.009)
        t=np.linspace(-.005,.218,61)[:,None];a=np.arange(80)*pi/40
        u,v,c=np.moveaxis(shape(t),-1,0);x=u*np.sin(a)
        self.panel(self.skin,H+e*np.stack([x,t+a*0,np.where(np.cos(a)>0,face(x,t),c-v*np.cos(a))],-1),'Head',.87+.12*np.sin((t+.012)*9))
        def ball(col,p,r,w='Head',R=None,n=18):
            self.ball(col,H+array(p)*e,e*array(r),w,n,12,R)
        def draw(col,xy,r,d=.001,w='Head'):
            self.tube(col,[H+e*array([x,y,face(x,y)-d]) for x,y in xy],e*array(r),w,7)
        for s,key in [(-1,'L'),(1,'R')]:
            lid='Lid'+key
            ball(self.skin,[s*.078,.087,.002],[.013,.025,.013])
            ball('bd7763',[s*.086,.086,-.005],[.005,.015,.008])
            if not m:ball('e0b476',[s*.081,.068,-.009],[.0048]*3)
            ball('a45946',[s*.008,.063,face(.008,.063)],[.003,.0015,.0015])
            yaw=rot('y',-s*22)
            z=face(.032,.104)
            b.rig[lid]=('Head',H+e*array([s*.032,.104,z]))
            ball('fff5e7',[s*.032,.104,z-.001],[.016,.006,.0036],lid,yaw)
            ball('453133',[s*.031,.104,z-.004],[.0064,.0064,.002],lid,yaw)
            ball('211a20',[s*.0306,.104,z-.0054],[.0044,.0046,.0013],lid,yaw)
            ball('fff6e6',[s*.029-.001,.106,z-.0069],[.00145]*3,lid)
            k=np.linspace(-1,1,17)
            draw(hair,[(s*(.033+.018*t),.104+.006*(1-t*t)+t*.0019) for t in k],.00045+.0015*(1-k**2),.0038,lid)
            draw('ac6857',[(s*(.032+.016*t),.104-.0055*(1-t*t)+.002*t) for t in k],.0007,.002,lid)
            draw(gloss,[(s*(.034+.021*t),.123+.005*(1-t*t)+(.003 if m else 0)*t) for t in k],(.0037 if m else .0027)*(1-k**2*.79)*(1-.47*k),.0016)
        k=np.linspace(-1,1,21)
        for i,color in [(1,'ac6256' if m else 'ad534e'),(-1,'c77e70' if m else 'd9766b')]:
            draw(color,[(t*.019,.042+.002*t*t+i*.0018*(1-t*t)+i*.0007*sin(abs(t)*6)) for t in k],.0021*(1-k*k)+.0003,.0017)
        draw('8b4941',[(t*.019,.042+.002*t*t) for t in k],.0006,.0036)
        def cap(a,t,r=1):
            c=np.cos(a)
            low=1.98-.94*c+.11*np.cos(4*a+.82)*(np.maximum(0,c)**3)
            if m:low+=.17*np.sin(5*a+.2)*np.maximum(c,0)-.29*np.sin(a)**2-.10*(1-c)
            v=low*t
            return np.stack([.094*np.sin(a)*np.sin(v)*r,.116+(.117 if m else .119)*np.cos(v)*r,.012-.115*c*np.sin(v)*r],-1)
        a=np.arange(64)*pi/32
        self.panel(hair,H+e*array([cap(a,t) for t in np.linspace(1,.005,27)]),'Head')
        for a in np.linspace(0,2*pi,31,endpoint=False):
            t=np.linspace(.09,1,20)
            self.tube(gloss,H+e*cap(a+.54*(t-1),t,1.006),(.0013 if not m else .002)*np.sin(t*pi)+.0002,'Head',5)
        if m:
            for a in np.linspace(-1.09,1.09,15):
                t=np.linspace(.57,1.04,17)
                self.tube(hair if a<.7 else gloss,H+e*cap(a+.6*(1-t),t,1.02),.009*np.sin(t/1.06*pi)+.0006,'Head',7)
        if not m:
            ball('bc9255',[0,.086,.112],[.052,.047,.039])
            ball(hair,[0,.08,.15],[.066,.062,.061],n=30)
            for i in range(7):
                v=np.linspace(.18,pi*2,30)
                self.tube(gloss,H+e*np.stack([.061*np.sin(v)*cos(i*.19),.08+.062*np.cos(v),.15+.061*np.sin(v)*sin(i*.19)],1),.0019,'Head')
            ball('d6ac66',[.049,.09,.136],[.047,.004,.004],R=rot('z',23))
            ball('5bba9d',[.093,.109,.136],[.01]*3)
    def naiwa(self):
        b=self.b;H=b.rig['Head'][1];head='Head'
        self.loft(self.skin,H,[(y,x,z,-.028) for y,x,z in [(-.144,.102,.103),(-.101,.158,.146),(-.043,.184,.165),(.011,.195,.179),(.058,.198,.187),(.082,.197,.18),(.132,.182,.164),(.181,.156,.135),(.211,.126,.11),(.24,.076,.068),(.253,.032,.029),(.255,.012,.012)]],head,52)
        for s,key in [(-1,'L'),(1,'R')]:
            P=H+array([.122*s,.135,-.152])
            b.rig['Lid'+key]=(head,P)
            self.ball('a5b93b',P,[.049,.049,.014],head,32,16,rot('y',-s*41))
            eye=P+array([.009*s,0,-.009])
            self.ball('19151c',eye,[.026,.026,.011],'Lid'+key,28,16,rot('y',-s*41))
            self.ball('fffde3',eye+array([.005*s,.012,-.008]),[.003]*3,'Lid'+key)
        for t in [.048,.063]:self.ball('ffbf37',H+array([0,t,-.201]),[.064,.012,.017],head,32,14)
        self.tube('814324',[H+array([x,.056,-.218+x*x*2.15]) for x in np.linspace(-.051,.051,13)],.0031,head,12)

