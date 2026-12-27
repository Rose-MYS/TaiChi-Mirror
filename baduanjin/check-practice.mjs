// Exercise the public site or the self-contained HTML in a clean Chrome profile.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const [out,source]=process.argv.slice(2)
const online=/^https?:/.test(source)
const url=online?source:pathToFileURL(source).href
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
let phase='load'
try{
 const page=await browser.newPage({viewport:{width:1366,height:810},offline:!online})
 const errors=[]
 page.setDefaultTimeout(online?60000:22000)
 page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
 page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url().slice(0,140))})
 const shot=name=>page.screenshot({path:out+'/silk-'+name+'.jpg',quality:89,fullPage:true})
 const state=()=>page.evaluate(()=>practice.state)
 const ready=()=>page.waitForFunction(()=>!!window.practice?.state.ready)
 const choose=i=>page.selectOption('#form',String(i))
 const click=selector=>page.locator(selector).click()
 const role=async (button,target=button)=>{
   await click('[data-role="'+button+'"]')
   await page.waitForFunction(r=>practice.state.role===r,target)
 }
 await page.goto(url,{waitUntil:'domcontentloaded'})
 await ready()
 assert.equal((await state()).role,'plain')
 assert.deepEqual(await page.evaluate(()=>[practice.p.c.duration,practice.p.c.cues.length,practice.p.steps.length]),[638,200,11])
 await shot('welcome')
 phase='chapters and landmarks'
 const positions=[10,27,41.6,117.2,196.6,255.5,322.5,415.1,516,584,624]
 const sample=async name=>{
   const passed=await page.evaluate(times=>times.map((t,i)=>{
     const {p,update}=practice
     p.jump(i);p.seek(t);update()
     const {index,at}=practice.state
     return index===i&&at===t&&document.querySelector('h1').textContent===p.steps[i].title&&
       document.querySelector('#speech').textContent===p.c.cues.findLast(c=>c.start<=t).text
   }),positions)
   assert(passed.every(Boolean),name+' failed at '+passed.indexOf(false))
 }
 await sample('plain')
 for(const name of ['jade','man','frog','sport','bamboo','red']){
   await role(name,name==='frog'?'plain':name)
   await sample(name)
   if(name==='jade'||name==='man'){
     await choose(2);await click('#marks button:nth-child(3)');await shot(name)
   }
 }
 console.log('All chapters on both coaches and all four outfits passed')
 await choose(3)
 await click('#rounds button:nth-child(4)')
 assert.equal((await state()).time,149)
 await click('#marks button:nth-child(3)')
 assert.equal((await state()).time,156.2)
 await role('man');await role('frog','red')
 assert.equal((await state()).time,156.2)
 await shot('bow')
 phase='camera controls'
 for(let i=0;i<6;i++){
   await page.locator('nav button').nth(i).click()
   assert.equal((await state()).mode,i)
 }
 await choose(2);await click('#marks button:nth-child(3)')
 await shot('overhead')
 // Both wrists must actually project inside the stage when the camera looks
 // straight up and then past vertical towards the toes.
 for(const name of ['jade','man','frog']){
   await role(name,name==='frog'?'red':name)
   const labels=await page.evaluate(()=>{
     const ctx=document.querySelector('#ink').getContext('2d')
     const original=ctx.fillText
     let hands
     ctx.fillText=function(text,...args){
       if(text==='左手'||text==='右手')hands.push(text)
       return original.call(this,text,...args)
     }
     try{
       return [41.6,415.1].map(t=>{
         hands=[]
         practice.p.seek(t);practice.update()
         return hands
       })
     }finally{ctx.fillText=original}
   })
   assert.deepEqual(labels,[['左手','右手'],['左手','右手']],name+' wrist visibility')
 }
 await shot('fold')
 await choose(2);await click('#marks button:nth-child(3)')
 await click('#faceview button:last-child')
 assert.equal((await state()).gaze,'feet')
 await click('#triple');await page.selectOption('#lens','5')
 assert.equal((await state()).layout,'triple')
 await shot('triple')
 await click('#triple')
 for(let i=0;i<3;i++){
   await page.locator('#closeups button').nth(i).click()
   assert.equal((await state()).mode,i+6)
 }
 await click('#reset')
 const b=await page.locator('#scene').boundingBox()
 const x=b.x+.50*b.width,y=b.y+.48*b.height
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+85,y+28,{steps:4});await page.mouse.up()
 await page.mouse.wheel(0,-100)
 await page.waitForFunction(()=>practice.state.zoom!==1&&Math.abs(practice.state.yaw)>5)
 for(const feature of ['auto','feet','trail','com','upper','lower','best'])await click('#'+feature)
 await click('#reset')
 for(const feature of ['feet','trail','com','lower'])await click('#'+feature)
 await click('#laugh')
 await page.waitForFunction(()=>practice.state.fun>0)
 await click('#laugh')
 assert.equal((await state()).time,41.6)
 console.log('Cameras, drag, zoom, details, overlays, costume memory and laugh passed')
 phase='playback'
 await page.locator('#rateSlider').evaluate(e=>{e.value=.75;e.dispatchEvent(new Event('input'))})
 await click('#play')
 const audible=()=>page.waitForFunction(()=>{
   const a=document.getElementById('guide')
   return !a.paused&&!a.muted&&a.volume>0&&a.playbackRate===.75&&a.webkitAudioDecodedByteCount>0&&
     !a.seeking&&Math.abs(a.currentTime-practice.state.time)<.36
 })
 await audible()
 await role('jade')
 await audible()
 assert((await state()).playing&&(await state()).time>41.6)
 await page.selectOption('#voice','off')
 assert(await page.locator('#guide').evaluate(a=>a.paused))
 await page.selectOption('#voice','guide');await audible()
 await click('#play')
 await role('frog','red')
 await choose(3);await click('#loop')
 const loop=await page.evaluate(()=>{
   const {p,update}=practice
   p.seek(187.9);p.play();p.tick(.4);p.pause();update()
   return p.t
 })
 assert(Math.abs(loop-106.2)<.01)
 await click('#loop')
 await click('#modes button:nth-child(2)');await click('#whole')
 await page.waitForFunction(()=>practice.state.playing&&practice.state.time>0)
 assert.equal((await state()).index,0)
 await click('#skip')
 await page.waitForFunction(()=>practice.state.playing&&practice.state.time>17)
 await click('#play')
 await click('#modes button:nth-child(3)')
 assert(await page.locator('#spoken').isHidden())
 await page.evaluate(()=>{practice.p.tick(25);practice.update()})
 await click('#reveal')
 assert.equal((await state()).index,1)
 await click('#modes button:first-child')
 console.log('Continuous spoken audio, mute, rate, loop, full routine and recall passed')
 phase='responsive layout'
 await choose(6)
 for(const [width,height] of [[1280,720],[1024,768],[844,390],[821,760],[820,1060],[412,810],[390,844],[320,640]]){
   await page.setViewportSize({width,height})
   const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('html,header,#cast,#clothes,#roles,#rounds,.bar,#modes,aside'))
     .filter(e=>e.clientWidth&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.id||e.className||e.tagName))
   assert.deepEqual(overflow,[],'Overflow at '+width+' in '+overflow)
   if(width===390)await shot('phone')
 }
 phase='switch to video'
 await choose(3);await click('#marks button:nth-child(3)')
 await click('header .film')
 await page.waitForFunction(()=>{const v=document.querySelector('video');return v?.readyState>=1&&!v.seeking&&Math.abs(v.currentTime-117.2)<.1})
 await page.locator('video').evaluate(v=>{v.currentTime=584})
 await page.waitForFunction(()=>!document.querySelector('video').seeking)
 await click('a.practice')
 await ready()
 assert(Math.abs((await state()).time-584)<.1)
 assert.equal((await state()).role,'red')
 assert.equal((await state()).speed,.75)
 assert.deepEqual(errors,[])
 console.log('Responsive layouts and video round trip passed')
 phase='fallback'
 await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...opts){
     return type.startsWith('webgl')?null:original.call(this,type,...opts)
   }
 })
 await page.goto(url,{waitUntil:'domcontentloaded'})
 await click('#error .film')
 await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1)
 assert.equal(await page.locator('video').evaluate(v=>Math.round(v.duration)),638)
 console.log(online?'Web':'Offline','Baduanjin 3D and fallback OK')
}catch(e){
 console.error(phase,String(e.message).slice(0,420),e.stack?.split('\n').filter(x=>x.includes('check-practice.mjs:')).pop()?.slice(-145))
 process.exitCode=1
}finally{await browser.close()}
