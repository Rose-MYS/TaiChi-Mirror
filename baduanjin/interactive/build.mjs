import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {validate} from '../../v2/player.mjs'
import {practiceCourse} from './score.mjs'

const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
export function buildPractice(work,out,wardrobe,app,offline=false){
 const source=read(path.join(work,'course.json'))
 const pack=JSON.parse(read(path.join(work,'silk/manifest.json')))
 if(createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex')!==pack.score)
   throw Error('The animation and lesson clocks come from different score revisions')
 const course=practiceCourse(JSON.parse(source))
 validate(course,638)
 if(course.cues.length!==200||course.steps.length!==11)throw Error('Incomplete Baduanjin score')
 const data={course,defaultRole:'plain',castKey:'mirror:cast-silk',startView:1,online:!offline,
   icons:wardrobe.icons,mesh:{},motion:pack.motion,heading:pack.heading,prints:pack.prints,sound:pack.sound}
 if(!offline)fs.mkdirSync(path.join(out,'silk'),{recursive:true})
 function asset({url},common=false){
   const prefix=common?'assets/':'silk/'
   if(!url.startsWith(prefix)||!/^\w+\/[a-z-]+-[a-f0-9]{12}\.(bin|mp3)$/.test(url))
      throw Error('Unexpected lesson filename')
   const src=path.join(work,url)
   if(offline)return fs.readFileSync(src,'base64')
   // Load the existing cached Tai Chi meshes without duplicating them.
   if(!common)fs.copyFileSync(src,path.join(out,url))
   return {url:(common?'../taichi/':'')+url}
 }
 for(const name of ['jade','man','plain','bamboo','red','sport'])
   data.mesh[name]=asset(wardrobe.mesh[name],true)
 for(const who of ['jade','man','frog']){
   const record=data.motion[who].class
   if(record.duration!==course.duration)throw Error('Incomplete animation: '+who)
   record.body=asset(record.body)
 }
 const laugh=wardrobe.motion.frog.laugh
 data.motion.frog.laugh={...laugh,body:asset(laugh.body,true)}
 data.sound.guide=asset(data.sound.guide)
 const home=offline?'':'<a class="home" href="../" aria-label="返回选课首页">‹ 选课</a>'
 const video=offline?'太极镜-八段锦-双视角视频.html':'video.html'
 const link='<a class="film" href="'+video+'">双视角视频</a>'
 const script=`
   document.querySelectorAll('a.film').forEach(a=>{
     a.onclick=()=>{
       const t=window.practice?.state.time
       if(t!=null)a.hash='t='+t.toFixed(2)
     }
   })
 `
 const html=read('v4/index.html')
   .replace('<title>太极镜 · 奶蛙与二十四式</title>','<title>站式八段锦 · 太极镜</title>')
   .replace('/*CSS*/',()=>['v4/style.css','site/taichi/web.css','baduanjin/interactive/style.css'].map(read).join('\n'))
   .replace('<header>','<header>'+home)
   .replace('简化太极拳 · 二十四式','站式八段锦')
   .replace('<small id="note">V4.0 · 本地练习</small>',link+'<small id="note">站式八段锦</small>')
   .replace('正在准备二十四式…','正在载入八段锦…')
   .replace('<div class="bar">','<div class="bar"><div id="spoken"><span id="part"></span><span id="speech"></span></div>')
   .replace('<div id="marks">','<div id="partName"></div><div id="rounds" role="group" aria-label="选择练习次数"></div><div id="marks">')
   .replace('<div id="fine">','<button id="skip" hidden>跳到预备势 ›</button><div id="fine">')
   .replace('<button id="flow"','<button id="whole">从头跟练</button><button hidden id="flow"')
   .replace('<strong>二十四式</strong>','<strong>分式练习</strong>')
   .replace('从起势开始','从练前准备开始')
   .replace('左右以人物自身为准 · 罗盘以起势为前，箭头表示胸口朝向 · 空格播放或暂停','左右以人物自身为准 · 可选背面同向跟练 · 三维示范供参考，量力而行')
   .replace('>重试</button>','>重试</button>'+link)
   .replace('/*ASSETS*/',()=>JSON.stringify(data).replaceAll('<','\\u003C'))
   .replace('/*APP*/',()=>app.replaceAll('</script','<\\/script')+'\n'+script)
 fs.writeFileSync(path.join(out,offline?'太极镜-八段锦-三维互动.html':'index.html'),html)
}
