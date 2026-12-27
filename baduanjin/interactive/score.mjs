// Action landmarks are offsets within an individual repetition in moves.py.
// They stay on the same clock as the 200 spoken cues, including preparation.
const phases={
 welcome:[[0,'动作预览'],[8.5,'练前提示']],
 prepare:[[0,'并步'],[5.8,'开步'],[8.6,'展臂'],[12.6,'抱球']],
 sky:[[2.55,'交指'],[4.85,'翻掌'],[7.6,'上托'],[10.15,'落掌']],
 bow:[[2.56,'开步'],[3.58,'搭腕'],[7.2,'开弓'],[10.24,'展臂'],[12.35,'收步']],
 lift:[[1.8,'穿掌'],[4.6,'上托下按'],[7.79,'松肩收掌']],
 look:[[1.55,'起身'],[2.96,'外旋'],[5.5,'后瞧'],[7.68,'回正']],
 widen:[[2.88,'开步'],[3.94,'托举'],[7.85,'扶腿']],
 sway:[[3.48,'侧倾'],[5.56,'俯身'],[8.64,'移重心'],[10.86,'绕弧']],
 narrow:[[1.77,'收步'],[3.24,'上举'],[5.8,'下按']],
 fold:[[3.12,'胸前按'],[5.78,'转掌'],[8.45,'俯身'],[11.1,'攀足'],[13.38,'起身']],
 settle:[[1.41,'前伸'],[2.95,'收回']],
 ready:[[2.1,'开步'],[5.8,'握固']],
 punch:[[2.9,'出拳'],[4.14,'开掌'],[5.96,'旋腕'],[7.83,'握固'],[9.8,'收腰']],
 join:[[1.83,'移重心'],[3.9,'并步']],
 heels:[[1.87,'提踵'],[2.8,'停稳'],[4.54,'落地']],
 end:[[2.9,'展臂'],[6.7,'叠掌'],[10,'静立'],[16.8,'收势']]
}

export function practiceCourse(score){
 const {duration,sections,blocks,cues}=score
 const steps=sections.map(({start,title,focus,view},i)=>{
   const end=sections[i+1]?.start??duration
   const groups=blocks.filter(b=>b.section===i&&!b.action.startsWith('title'))
   let repetition=0
   const parts=groups.map(({start,end,action,label})=>{
     const key=Object.keys(phases).find(name=>action.startsWith(name))
     if(!key)throw Error('Unknown movement '+action)
     const marks=phases[key].map(([offset,text])=>{
       if(offset<0||start+offset>=end)throw Error('Landmark outside '+action)
       return [Number((start+offset).toFixed(2)),text]
     })
     const side=action.match(/[左右]/)?.[0]
     const repeated=/^第/.test(label)
     if(repeated)repetition++
     const short=side?side+Math.ceil(repetition/2):repeated?String(repetition):
       ({widen:'开步',narrow:'收步',ready:'握固',join:'并步',settle:'落掌'})[key]||label
     return {start,end,short,label:label.replace(/\s*\/\s*/,' · '),marks}
   })
   const number=i-1
   const count=number>=1&&number<=8?'第 '+number+' 式 / 共 8 式':i===0?'站式八段锦 · 10 分 38 秒':i===1?'起始动作':'结束动作'
   const code=i===0?'引':i===1?'预':i===10?'收':'0'+number
   return {id:'silk-'+i,code,count,start,end,title,cue:focus,parts,marks:parts.flatMap(b=>b.marks),view}
 })
 return {id:'mirror-baduanjin',revision:2,title:'站式八段锦',duration,steps,cues,
   sourceNote:'三维模拟示范 · 尚未经专业教练审定',
   preview:{until:8.5,from:110,rate:.94}}
}
