// Repeated sections keep their own landmarks and captions. Selecting a
// repetition is a seek, never an alternative animation or audio clock.
export function rounds(player,redraw){
 const get=id=>document.getElementById(id)
 const strip=get('rounds'),caption=get('spoken'),line=get('partName')
 let previous,selected,priorMark,priorCue
 function move(t){
   player.pause()
   player.seek(t)
   redraw()
 }
 function control(container,label,time,description){
   const b=document.createElement('button')
   b.type='button'
   b.textContent=label
   b.title=description
   b.setAttribute('aria-label',description)
   b.onclick=()=>move(time)
   container.append(b)
 }
 function highlight(container,index){
   Array.from(container.children).forEach((b,i)=>{
     b.classList.toggle('active',i===index)
     b.setAttribute('aria-pressed',String(i===index))
   })
 }
 return function render(){
   const {steps,index,t,mode,c}=player
   const step=steps[index],recall=mode==='recall'
   const j=Math.max(0,step.parts.findLastIndex(part=>t>=part.start))
   const part=step.parts[j]
   const showParts=step.parts.length>1&&!recall
   strip.hidden=line.hidden=!showParts
   if(previous!==step||selected!==part){
     if(previous!==step){
       strip.replaceChildren()
       step.parts.forEach(({short,start,label})=>control(strip,short,start,'定位到'+label))
     }
     previous=step;selected=part
     line.textContent=part.label
     highlight(strip,j)
     const box=get('marks')
     box.replaceChildren()
     for(const [time,text] of part.marks)control(box,text,time,part.label+' · '+text)
     priorMark=null
   }
   const k=part.marks.findLastIndex(([time])=>time<=t+.005)
   if(priorMark!==k){highlight(get('marks'),k);priorMark=k}
   caption.hidden=recall
   const cue=c.cues.findLastIndex(line=>line.start<=t)
   if(priorCue!==cue){
     priorCue=cue
     get('speech').textContent=c.cues[Math.max(0,cue)].text
   }
   const label=t<c.preview.until?'开弓预览':t<part.start?'准备换式':part.label
   if(get('part').textContent!==label)get('part').textContent=label
 }
}
