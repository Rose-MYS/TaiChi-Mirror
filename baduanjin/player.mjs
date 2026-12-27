// Package a single local HTML companion. Its sibling MP4 is independently playable.
import fs from 'node:fs'
import path from 'node:path'
const [dir,target,filename='太极镜-站式八段锦-双视角跟练.mp4']=process.argv.slice(2)
const {sections,duration}=JSON.parse(fs.readFileSync(path.join(dir,'course.json')))
const still=path.join(dir,'chapter-art-v2.json')
if(!fs.existsSync(still)){
 const {build}=await import('esbuild')
 const {chromium}=await import('playwright')
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const js=await build({stdin:{contents:"export * from './v3/stage.mjs';export * from './v3/landscape.mjs'; export * from './v3/floor.mjs'",resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'lib',write:false})
  await page.addScriptTag({content:js.outputFiles[0].text})
  const assets=await page.evaluate(async(raw)=>{
    const a=await lib.actor(Uint8Array.fromBase64(raw)),g=lib.stage(document.createElement('canvas'))
    g.scene.add(a.scene)
    g.size(134,138)
    const icons=[8,29,41.9,117,197,255,322.5,415.1,515.9,584.5,625].map((t,i)=>{
      a.pose('silk',t)
      const c=a.pos('Root')
      c.y=i===7?.57:[2,4].includes(i)?1.01:.84
      if(i===7)c.z=-.28
      g.aim(c,[15,0,0,0,0,-9,4,80,-51,75,8][i],i===7?1.45:[2,4].includes(i)?2.17:1.8,3)
      g.render()
      return g.renderer.domElement.toDataURL('image/png')
    })
    const cover=document.createElement('canvas')
    lib.landscape(cover,1440,810)
    const shade=lib.studio(g.scene)
    g.scene.traverse(o=>{if(o.geometry?.type==='RingGeometry')o.visible=false})
    a.pose('silk',130);shade(a)
    g.size(830,810)
    g.aim(lib.vec(.36,.862,0),-16,2.04,4)
    g.render()
    cover.getContext('2d').resetTransform()
    cover.getContext('2d').drawImage(g.renderer.domElement,570,0)
    return {cover:cover.toDataURL('image/jpeg',.955),icons}
  },fs.readFileSync(path.join(dir,'jade.glb'),'base64'))
  fs.writeFileSync(still,JSON.stringify(assets))
  fs.writeFileSync(path.join(dir,'poster.jpg'),Buffer.from(assets.cover.split(',')[1],'base64'))
 }finally{await browser.close()}
}
const {cover,icons}=JSON.parse(fs.readFileSync(still))
let html=fs.readFileSync('baduanjin/player.html','utf8')
if(process.argv.includes('--web')){
 const back='<a class="home" href="../" aria-label="返回选课首页">‹ 选课</a>'
 const css='header .home{color:inherit;text-decoration:none;font-size:15px;line-height:40px;white-space:nowrap;font-weight:600;padding-right:14px;border-right:1px solid #c9d9d2}header .home:hover{text-decoration:underline}@media(max-width:480px){header .home{padding-right:7px;font-size:14px}header{gap:8px}header .brand{font-size:21px}header svg{width:24px}}'
 html=html.replace('<header>','<header>'+back).replace('</style>',css+'</style>')
   .replace('<div class="extras">','<div class="extras"><a href="../baduanjin.srt" download>下载字幕</a>')
}
if(process.argv.includes('--interactive')){
 const practice=process.argv.includes('--web')?'./':'太极镜-八段锦-三维互动.html'
 const link='<a class="practice" href="'+practice+'">三维互动</a>'
 const css='header .practice{white-space:nowrap;border:1px solid #b8d4c8;border-radius:10px;padding:8px 12px;font-size:14px;text-decoration:none;font-weight:600;color:var(--jade)}header .practice:hover{background:#e1efe9}@media(max-width:760px){header small{display:none}header .practice{margin-left:auto;padding:7px;font-size:13px}}@media(max-width:380px){header strong,header hr{display:none}}'
 html=html.replace('<small>背面跟练',link+'<small>背面跟练').replace('</style>',css+'</style>')
}
const gettime=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
const links=sections.map(({title,start},i)=>`<button class="step" data-i="${i}"><img alt="" src="${icons[i]}"><span>${title}</span><time>${gettime(start)}</time></button>`).join('')
for(const [key,str] of Object.entries({links,source:filename,cover,sections:JSON.stringify(sections),duration:String(duration),length:gettime(duration)}))
   html=html.replaceAll('%%'+key+'%%',()=>str)
fs.writeFileSync(target,html)
console.log('Written',target,html.length)
