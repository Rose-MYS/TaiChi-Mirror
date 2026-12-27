import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [dir,file]=process.argv.slice(2)
const {sections,duration}=JSON.parse(fs.readFileSync(dir+'/course.json'))
const online=/^https?:\/\//.test(file)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const failures=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:810},offline:!online})
 p.on('pageerror',e=>failures.push(e.message))
 p.setDefaultTimeout(online?60000:25000)
 await p.goto(online?file:pathToFileURL(file).href,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>document.querySelector('video').readyState>=1)
 await p.screenshot({path:dir+'/practice-desktop.png',fullPage:true})
 assert.ok(Math.abs(await p.locator('video').evaluate(v=>v.duration)-duration)<.08)
 assert.equal(await p.locator('#recover').isVisible(),false)
 assert.ok(await p.evaluate(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0)))
 await p.click('#cover')
 await p.waitForFunction(()=>film.currentTime>.12&&!film.paused)
 await p.waitForFunction(()=>film.videoWidth===1280&&film.videoHeight===720&&film.webkitAudioDecodedByteCount>0)
 await p.evaluate(()=>film.pause())
 for(let i=sections.length-1;i>=0;i--){
    await p.locator('.step').nth(i).click()
    await p.waitForFunction(t=>!film.paused&&!film.seeking&&film.currentTime>=t&&film.currentTime<t+4,sections[i].start)
    assert.equal(await p.locator('#now').innerText(),sections[i].title)
    assert.equal(await p.locator('.step[aria-current="true"]').count(),1)
 }
 await p.locator('.step').nth(5).click()
 await p.waitForFunction(()=>!film.seeking&&film.readyState>1)
 await p.click('#repeat')
 await p.evaluate(t=>{film.currentTime=t-.5},sections[6].start)
 await p.waitForFunction(t=>!film.seeking&&!film.paused&&film.currentTime>=t&&film.currentTime<t+3,sections[5].start)
 await p.click('#repeat')
 await p.evaluate(t=>{film.currentTime=t-.3},sections[6].start)
 await p.waitForFunction(()=>document.querySelector('#now').textContent==='摇头摆尾去心火')
 await p.click('#again')
 await p.waitForFunction(t=>!film.seeking&&film.currentTime>=t&&film.currentTime<t+3,sections[6].start)
 await p.evaluate(()=>film.pause())
 for(const r of [.5,.75,1.15,1.5]){
    await p.locator('#speed').evaluate((x,s)=>{x.value=s;x.dispatchEvent(new Event('input'))},r)
    await p.waitForFunction(s=>film.playbackRate===s&&byId('rate').textContent===s.toFixed(2)+'×',r)
 }
 await p.click('#normal')
 await p.waitForFunction(()=>film.playbackRate===1)
 for(const [width,height] of [[1024,768],[810,1024],[390,844],[320,600]]){
    await p.setViewportSize({width,height})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    if(width===390)await p.screenshot({path:dir+'/practice-mobile.png',fullPage:true})
 }
 assert.deepEqual(failures,[])
 console.log(online?'Online':'Offline','Chrome: poster, play, 11 sections, loop + exit, replay, rates, sound enabled',await p.evaluate(()=>!film.muted&&film.volume>0),'and 5 sizes OK.')
}finally{await browser.close()}
