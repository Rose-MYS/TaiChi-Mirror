import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'

const [dir,base]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[],requests=[]
 p.setDefaultTimeout(60000)
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('request',req=>requests.push(req.url()))
 p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())})
 const shot=name=>p.screenshot({path:path.join(dir,name+'.jpg'),fullPage:true,quality:90})
 const fit=async (width,height)=>{
    await p.setViewportSize({width,height})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow at '+width)
 }
 await p.goto(base,{waitUntil:'load'})
 assert.equal(await p.locator('.course').count(),2)
 assert(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth===1440)))
 assert(!requests.some(x=>/\.(mp4|bin)/.test(x)),'Homepage prefetched a course')
 await shot('home')
 await p.click('button.tips')
 await p.keyboard.press('Escape')
 await p.mouse.move(0,0)
 await p.evaluate(()=>document.activeElement.blur())
 for(const [w,h] of [[1366,768],[990,720],[810,1024],[390,844],[320,640]]){
    await fit(w,h)
    if([1366,390].includes(w))await shot('home-'+w)
 }
 await fit(1366,856)
 await p.click('[href="taichi/"]')
 await p.waitForFunction(()=>!!window.practice||document.querySelector('#error')?.hidden===false)
 assert.equal(await p.locator('#error').isVisible(),false,await p.locator('#error').innerText())
 await shot('tai')
 const state=()=>p.evaluate(()=>practice.state)
 assert.equal((await state()).role,'man')
 assert.equal(await p.locator('#form option').count(),24)
 assert.equal(await p.locator('#voice').inputValue(),'teacher')
 assert.equal(await p.locator('#teacher').count(),1)
 assert.equal(requests.filter(x=>x.endsWith('.bin')).length,3)
 await p.evaluate(()=>{window.spoken=0;document.querySelector('#teacher').addEventListener('playing',()=>window.spoken++)})
 await p.click('#play')
 await p.waitForFunction(()=>practice.state.time>.15&&window.spoken>0&&document.querySelector('#teacher').currentTime>0)
 await p.click('#play')
 await p.locator('#rateSlider').evaluate(e=>{e.value=1.35;e.dispatchEvent(new Event('input'))})
 assert.equal((await state()).speed,1.35)
 const checkSteps=async routine=>{
   const results=await p.evaluate(()=>{
     const {p,update}=practice
     return p.steps.map((s,i)=>{
       p.jump(i);p.seek(s.marks[0][0]);update()
       const {index,flow,at}=practice.state
       return [index===i&&at===s.marks[0][0]&&document.querySelector('h1').textContent.includes(s.title),flow,s.marks.length]
     })
   })
   assert(results.length===24&&results.every(([ok,flow])=>ok&&flow===routine))
   assert.equal(results.reduce((n,r)=>n+r[2],0),84)
 }
 await checkSteps(false)
 await p.locator('#modes button').nth(3).click()
 await checkSteps(true)
 await p.click('#play')
 await p.waitForFunction(()=>{
   const audio=document.querySelector('#routineAudio')
   return audio.webkitAudioDecodedByteCount>0&&!audio.paused&&Math.abs(audio.currentTime-practice.state.time)<.35
 })
 await p.click('#play')
 assert.equal(await p.locator('#voice').inputValue(),'teacher')
 assert(await p.evaluate(()=>document.querySelector('#teacher').paused&&document.querySelector('#guide').paused))
 await p.selectOption('#form','15')
 await p.click('#feet')
 await p.click('#trail')
 await p.locator('nav button').nth(5).click()
 await p.locator('#faceview button').last().click()
 assert.equal((await state()).gaze,'feet')
 await p.click('#triple')
 assert.equal(await p.locator('#lens').isVisible(),true)
 await p.click('#triple')
 await p.click('#reset')
 console.log('Tai Chi: 24+24 forms, 84+84 marks, voice, speed and cameras OK')
 for(const [button,role] of [['jade','jade'],['frog','plain'],['bamboo','bamboo'],['red','red'],['sport','sport']]){
    await p.locator('[data-role="'+button+'"]').first().click()
    await p.waitForFunction(x=>practice.state.role===x||document.querySelector('#help').textContent.includes('失败'),role)
    assert.equal((await state()).role,role)
 }
 await p.click('#laugh')
 await p.waitForFunction(()=>practice.state.fun>0)
 await p.click('#laugh')
 assert.equal(new Set(requests.filter(x=>x.endsWith('.bin'))).size,13)
 for(const [w,h] of [[1024,768],[810,1024],[390,844],[320,640]]){
    await fit(w,h)
    if(w===390)await shot('taichi-mobile')
 }
 await p.click('a.home')
 await p.waitForSelector('[href="baduanjin/"]')
 await p.click('[href="baduanjin/"]')
 await p.waitForFunction(()=>window.practice?.state.ready)
 assert.equal(await p.locator('#form option').count(),11)
 await p.click('header .film')
 await p.waitForSelector('.step')
 assert.equal(await p.locator('.step').count(),11)
 assert.equal(await p.locator('video').evaluate(v=>v.currentSrc||v.src),base+'baduanjin-v1.mp4')
 await p.click('a.home')
 await p.waitForSelector('.course')
 console.log('Three characters, four outfits, two-way links and 6 sizes OK')
 const fallback=await browser.newPage()
 await fallback.addInitScript(()=>{
   const context=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...args){
     return type.startsWith('webgl')?null:context.call(this,type,...args)
   }
 })
 await fallback.goto(base+'taichi/')
 await fallback.waitForSelector('#error .film')
 await fallback.click('#error .film')
 await fallback.waitForFunction(()=>document.querySelector('video')?.readyState>=1)
 assert.equal(await fallback.locator('video').evaluate(v=>Math.round(v.duration)),348)
 assert.deepEqual(errors,[])
 console.log('No WebGL: 348-second video OK')
}finally{await browser.close()}
