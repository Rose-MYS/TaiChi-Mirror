"""Standing Baduanjin. One clock for choreography, cues, voice and MP4 chapters."""
from pathlib import Path
import json,sys
out=Path(sys.argv[1])
sections=[]; blocks=[]; cues=[]; now=0
def chapter(name,focus,view=0):
    sections.append(dict(title=name,focus=focus,start=now,view=view))
def block(action,seconds,label,*lines):
    global now
    blocks.append(dict(action=action,start=now,end=now+seconds,label=label,section=len(sections)-1))
    for i,(offset,text,*say) in enumerate(lines):
        t=now+offset
        end=now+(lines[i+1][0] if i+1<len(lines) else seconds)
        assert t<end
        cues.append(dict(start=t,end=end,text=text,**({'say':say[0]} if say else {})))
    now+=seconds
def opening(n,name,focus,view=0):
    chapter(name,focus,view)
    s='第'+'一二三四五六七八'[n-1]+'式，'+name+'。'
    block('title'+str(n),4,'准备换式',(0,s,s.replace('攒拳','握拳')))
def times(n,N):return f'第 {n+1} 次  /  共 {N} 次'
def pair(n,s):return f'第 {n+1} 轮  /  {s}侧'
chapter('练前准备','请先热身，留出开步和伸臂的空间')
block('welcome',17,'练前提示',(.5,'今天一起练习站式八段锦。'),(4,'请先热身，四周留出足够的空间。'),(8.5,'跟着背影做，左右和你一致。'),(12,'自然呼吸。如有疼痛或头晕，请停下。'))
chapter('预备势','脚尖朝前，肩膀放松，目视前方')
block('prepare',13,'开步抱球',(0,'两脚并拢，头顶轻轻向上领。'),(4,'重心移到右腿，左脚打开至肩宽。'),(8.5,'屈膝松肩，双手在腹前抱球。'))
opening(1,'两手托天理三焦','掌根上托，肩膀放松，收下巴平视')
for i,lines in enumerate([
[(0,'掌心向上，十指交叉。'),(3,'提到胸前，翻掌上托。'),(6,'收下巴，看前方。'),(8.5,'分手，两侧慢慢落下。')],
[(0,'腹前交指，向上提。'),(3.5,'翻掌，眼睛跟着手。'),(6.5,'平视。'),(8.5,'屈膝，捧回腹前。')],
[(0,'第三次，手指交叉。'),(4,'向上托，肩膀放松。'),(8.5,'手臂画弧下落。')],
[(0,'第四次。'),(3.5,'翻掌，向上伸展。'),(8.5,'松腰，落掌。')],
[(0,'第五次，慢慢提起。'),(4,'掌根向上。'),(8.5,'双手分开，放下。')],
[(0,'最后一次。'),(3.5,'翻掌上托，平视。'),(8.5,'双手落回腹前。')]]):
    block('sky',12,times(i,6),*lines)
opening(2,'左右开弓似射雕','掌推向一侧，另一侧的肘平着拉开')
for i in range(3):
    for s,o in [('左','右'),('右','左')]:
        close='收右脚，停在肩宽。' if i==2 and s=='右' else f'收{s}脚，双掌捧回。'
        block('bow'+s+str(i),13,pair(i,s),
              (0,f'{s}脚开步，搭腕，{s}手在外。' if i==0 else f'向{s}开步，胸前搭腕。'),
              (3.5,f'屈膝，{s}推{o}拉。' if i!=1 else f'{s}手拇指和食指张开。'),
              (6.5,f'眼看{s}手。' if i==0 else '肘与肩平。'),
              (8.5,f'展开{o}臂。'),(10.25,close))
opening(3,'调理脾胃须单举','一掌向上托，一掌向下按，躯干居中')
for i in range(3):
    for s,o in [('左','右'),('右','左')]:
        block('lift'+s+('end' if i==2 and s=='右' else ''),9,pair(i,s),
              (0,f'{s}掌经胸前上托。' if i==0 else f'{s}手向上，{o}手向下。'),
              (3.25,f'{o}掌按向胯旁。' if i==0 else ('身体保持正直。' if i==1 else '上下伸展。')),
              (6,'双掌按在胯旁。' if i==2 and s=='右' else '屈膝，双手收回。'))
opening(4,'五劳七伤往后瞧','两肩保持水平，转头时胸口朝前')
for i in range(3):
    for s in '左右':
        block('look'+s+('end' if i==2 and s=='右' else ''),9,pair(i,s),
              (0,'双臂外旋，展开肩膀。' if i==0 else '慢慢起身，展肩。'),
              (3,f'向{s}后方看，别仰头。' if i==0 else f'轻轻向{s}转头。'),
              (6.25,'回正，捧手。' if i==2 and s=='右' else '回正，屈膝下按。'))
opening(5,'摇头摆尾去心火','先向右，头与髋相对绕弧，幅度宜小')
block('widen',8,'开步扶腿',(0,'右脚开步，两手向斜上方托起。'),(4,'屈膝，手轻扶在膝盖上方。'))
for i in range(3):
    for s,o in [('右','左'),('左','右')]:
        block('sway'+s,13,pair(i,s),
          (0,f'稍起，重心移向{s}边。' if i==0 else f'稍起，向{s}侧倾。'),
          (3.5,f'俯身，看{s}脚。'),(6,f'移向{o}边，仍看{s}脚。' if i!=1 else f'向{o}移，双手轻扶。'),
          (9,'头和髋相对绕弧，回正。' if i!=2 else '收下巴，回到马步。'))
block('narrow',6,'收步下按',(0,'收右脚，双臂上举。'),(3,'向下按到小腹前。'))
opening(6,'两手攀足固肾腰','沿腿下滑，量力而行，无需够到脚面',77)
for i in range(6):
    block('fold'+('start' if i==0 else 'end' if i==5 else ''),16,times(i,6),
      (0,'举臂，再向胸前按。' if i==0 else (f'第{"一二三四五六"[i]}次，向下按。')),
      (3,'翻掌，经腋下到背后。' if i<2 else '双手转到背后。'),
      (6,'沿腰臀向下，俯身。' if i%2==0 else '从髋部慢慢前屈。'),
      (9,'滑到舒适的高度。' if i%2==0 else '膝盖放松，别硬够。'),
      (11.75,'先向前伸臂，再慢慢立起。' if i==5 else ('先向前伸臂，再带动身体立起。' if i<2 else '手臂带着身体起立。')))
block('settle',3,'落掌收回',(0,'双臂向前，慢慢下按。'))
opening(7,'攒拳怒目增气力','拳眼向上，缓缓出拳，肘部留一点弯曲',-34)
block('ready',6,'马步握固',(0,'左脚开步，屈膝成马步。'),(3,'拇指在内，握拳收腰。'))
for i in range(3):
    for s in '左右':
        block('punch'+s,10,pair(i,s),(0,f'缓出{s}拳，拳眼朝上。' if i==0 else f'{s}拳向前，眼看拳。'),
              (3,'开掌，慢慢旋腕。' if i!=1 else '转动手腕，肩膀放松。'),(7,'拇指先收，握拳收腰。' if i==0 else '握固，收回。'))
block('join',5,'并步站立',(0,'重心右移，收左脚，双手放松。'))
opening(8,'背后七颠百病消','缓慢起落，保持平衡，脚跟轻轻着地',78)
for i in range(7):
    block('heels',5,times(i,7),(0,['一，慢慢提起脚跟。','二，头顶向上领。','三，保持平衡。','四，提起。','五，肩放松。','六，慢慢提。','七，稳住。'][i]),
          (3,'轻轻落地。' if i in (0,2,6) else '落。'))
chapter('收势','双手叠放小腹前，呼吸自然，静立片刻')
block('end',21,'静立调息',(0,'收势。双臂轻轻打开。'),(3.5,'两掌相叠，放在小腹前。'),(7,'放松肩膀，自然呼吸。'),(13,'双手分开，落在身体两侧。'),(17,'练习结束，辛苦了。'))
def save(name,s): (out/name).write_text(s,encoding='utf-8')
data=dict(duration=now,sections=sections,blocks=blocks,cues=cues)
save('course.json',json.dumps(data,ensure_ascii=False,indent=1))
meta=';FFMETADATA1\ntitle=太极镜 · 站式八段锦 | 双视角跟练\n'
for i,x in enumerate(sections):
    end=sections[i+1]['start'] if i+1<len(sections) else now
    meta+=f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={x['start']*1000}\nEND={end*1000}\ntitle={x['title']}\n"
save('chapters.txt',meta)
def stamp(t):return f'00:{int(t//60):02}:{int(t%60):02},{round(t%1*1000):03}'
save('lesson.srt','\n'.join(f"{i+1}\n{stamp(x['start'])} --> {stamp(x['end'])}\n{x['text']}\n" for i,x in enumerate(cues)))
print('duration',now,'seconds;',len(cues),'cues')
for s in sections:print(stamp(s['start']),s['title'])
