import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'

const [dir,src]=process.argv.slice(2)
const web=/^https?:/.test(src)
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
let phase='load'
try{
 const p=await browser.newPage({offline:!web,viewport:{width:1280,height:800}})
 p.setDefaultTimeout(45000)
 const failures=[]
 p.on('pageerror',e=>failures.push(e.message.slice(0,120)))
 await p.goto(web?src+'taichi/':pathToFileURL(src).href,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>!!window.practice?.state.ready)
 const click=selector=>p.locator(selector).click()
 const active=async (id,duration)=>{
   phase=id+' playback'
   assert.equal(await p.inputValue('#voice'),'teacher')
   await p.waitForFunction(([id,duration])=>{
      const track=document.getElementById(id)
      return !track.paused&&!track.muted&&track.volume>0&&!track.seeking&&track.webkitAudioDecodedByteCount>0&&
             Math.abs(track.duration-duration)<.08&&Math.abs(track.currentTime-practice.state.time)<.35&&
             [...document.querySelectorAll('audio')].every(a=>a===track||a.paused)
   },[id,duration])
 }
 const silent=async()=>assert(await p.evaluate(()=>[...document.querySelectorAll('audio')].every(a=>a.paused)))
 const rate=n=>p.locator('#rateSlider').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},n)
 const mode=n=>p.locator('#modes button').nth(n).click()
 await click('#play')
 await active('teacher',838)
 await click('#play')
 await silent()
 await p.selectOption('#form','14')
 await rate(.6)
 await click('#play')
 await active('teacher',838)
 assert.equal(await p.locator('#teacher').evaluate(a=>a.playbackRate),.6)
 await mode(3)
 await silent()
 await click('#play')
 await active('routineAudio',348)
 await rate(1.35)
 await active('routineAudio',348)
 await p.selectOption('#voice','off')
 await silent()
 await mode(0)
 await click('#play')
 assert.equal(await p.inputValue('#voice'),'off')
 await silent()
 await p.selectOption('#voice','teacher')
 await active('teacher',838)
 await mode(1)
 await click('#flow')
 await click('#play')
 await active('teacher',838)
 await click('#flow')
 await rate(.4)
 await active('teacher',838)
 await rate(1)
 await mode(2)
 await active('teacher',838)
 await mode(0)
 await p.selectOption('#voice','guide')
 await click('#play')
 phase='manual guide'
 await p.waitForFunction(()=>document.querySelector('#guide').webkitAudioDecodedByteCount>0)
 await p.selectOption('#voice','teacher')
 await active('teacher',838)
 await click('#play')
 await mode(3)
 for(const width of [390,320]){
    await p.setViewportSize({width,height:760})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(width===390)await p.screenshot({path:dir+'/routine-audio.jpg',quality:85})
 }
 assert.deepEqual(failures,[])
 console.log(web?'Web':'Offline','Both original tracks, mode changes, seeks, 0.4/0.6/1.35x, compact, recall, mute and optional guide OK')
}catch(e){console.error(phase,e.message.slice(0,270),e.stack.split('\n').at(-1).slice(-96));process.exitCode=1}
finally{await browser.close()}
