import {normalize} from './speed.mjs'
export function validate(course,duration){
 const seen=new Set()
 if(!course.steps.length)throw Error('课程没有步骤')
 let end=0
 course.steps.forEach((s,i)=>{
  if(!s.id||seen.has(s.id)||s.start!==end||!Number.isFinite(s.end)||s.end<=s.start)
   throw Error('请检查第 '+(i+1)+' 步的编号与时间')
  seen.add(s.id);end=s.end
 })
 if(end!==course.duration||!Number.isFinite(duration)||Math.abs(duration-end)>.04)throw Error('动画与课程时长不符')
}
export class Player{
 constructor(course,storage){
  this.base=course;this.flow=false;this.c=course;this.steps=course.steps;this.storage=storage
  this.key='mirror:'+course.id+':'+course.revision
  this.last=this.steps.length-1
  let p={}
  try{p=JSON.parse(storage.getItem(this.key))||{}}catch{}
  this.speed=normalize(p.speed)
  this.labels=p.labels!==false
  this.review=new Set(Array.isArray(p.review)?p.review.filter(i=>Number.isInteger(i)&&i>=0&&i<this.last):[])
  this.mode='learn';this.loop=false;this.join=false;this.prep=false;this.hint=true
  this.jump(Number.isInteger(p.i)&&this.steps[p.i]?p.i:0)
 }
 save(){
  try{this.storage.setItem(this.key,JSON.stringify({i:this.index,speed:this.speed,labels:this.labels,review:[...this.review]}))}catch{}
 }
 at(t){const n=this.steps.findIndex(s=>s.end>t);return n<0?this.last:n}
 get index(){return this.phase==='ask'||this.phase==='rate'?this.anchor:this.at(this.t)}
 get compact(){return this.mode==='follow'&&this.flow&&!!this.c.flow}
 clock(t){
   const a=this.c.flow
   if(!this.compact)return t
   if(t>=this.c.duration)return a.at(-1)
   const x=t*10,i=Math.floor(x)
   return a[i]+(x-i)*(a[i+1]-a[i])
 }
 source(t){
   if(!this.compact)return t
   const a=this.c.flow
   if(t>=a.at(-1))return this.c.duration
   let l=0,r=a.length-1
   while(l+1<r){
     const m=(l+r)>>1
     if(a[m]<=t)l=m;else r=m
   }
   return (l+(t-a[l])/(a[r]-a[l]))/10
 }
 get videoRate(){
   if(!this.compact)return this.speed
   const a=this.c.flow,i=Math.min(a.length-2,Math.floor(this.t*10))
   return this.speed*.1/(a[i+1]-a[i])
 }
 get end(){return this.steps[Math.min(this.last,this.anchor+Number(this.join))].end}
 pause(){this.playing=false;this.wait=0}
 jump(i){
  this.pause();this.phase='play';this.anchor=Math.min(Math.max(i,0),this.last)
  this.t=this.steps[this.anchor].start
  if(this.anchor===this.last)this.join=false
 }
 change(mode){
  const i=this.index;this.mode=mode;this.loop=false;this.join=false
  this.c=mode==='routine'?this.base.performance:this.base
  this.steps=this.c.steps
  this.jump(mode==='recall'||mode==='routine'?0:i)
 }
 seek(t){
  if(this.mode==='recall')return
  this.wait=0;this.t=Math.max(0,Math.min(t,this.c.duration))
  if(!(this.loop&&this.t>=this.steps[this.anchor].start&&this.t<this.end)){
   this.anchor=this.at(this.t);this.join=false
  }
 }
 play(){
  if(this.phase!=='play')return
  if(this.t===this.c.duration)this.jump(this.loop?this.anchor:0)
  if((this.mode==='follow'||this.mode==='routine')&&this.prep&&this.t===this.steps[this.anchor].start)this.wait=3
  this.playing=true
 }
 tick(dt){
  if(!this.playing)return
  if(this.wait){const elapsed=Math.min(this.wait,dt);this.wait-=elapsed;dt-=elapsed}
  this.t=this.source(this.clock(this.t)+dt*this.speed)
  if(this.mode==='recall'){
   if(this.t>=this.end){
    this.t=this.end;this.pause()
    if(this.join){this.anchor++;this.join=false}
    this.phase=this.anchor===0?'ask':'rate'
   }
  }else if(this.loop&&this.t>=this.end){
   const a=this.steps[this.anchor].start
   this.t=a+(this.t-a)%(this.end-a);return 'replay'
  }else if(this.t>=this.c.duration){this.t=this.c.duration;this.pause()}
 }
 reveal(){
  if(this.phase!=='ask')return
  this.jump(this.anchor+1);this.play()
 }
 rate(ok){
  if(this.phase!=='rate')return
  if(ok){this.phase=this.anchor===this.last?'done':'ask'}
  else{
   this.review.add(this.anchor-1);this.jump(this.anchor-1)
   this.join=true;this.play()
  }
 }
 pair(i){
  this.change('learn');this.jump(i);this.loop=this.join=true;this.play()
 }
}
