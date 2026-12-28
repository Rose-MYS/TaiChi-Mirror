// The public site ships only the two practice players and the listed assets.
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {buildPractice} from '../baduanjin/interactive/build.mjs'
import {validate} from '../v2/player.mjs'

const [input,output,offline]=process.argv.slice(2)
if (!input || !output) throw Error('Usage: node site/build.mjs downloads output')
const python=process.env.PYTHON || (process.platform==='win32'?'python':'python3')
const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
const copy=(file,target)=>fs.copyFileSync(file,path.join(output,target))
const tai=path.join(output,'taichi'),eight=path.join(output,'baduanjin'),work=path.join(input,'course')
for(const dir of [tai,eight,work])fs.mkdirSync(dir,{recursive:true})

const releases={
 'baduanjin-3d-v2.zip':'e69f60bdcccdc0e6b07a2842ed067419916aa8ead3db56970a98dc19351a66dd',
 'baduanjin-v1.mp4':'8865bb4c22f5193653bfd87fb73086d4d495986cb2bef0d1c478b8675b0d1346',
 'taichi-lesson-v2.m4a':'5159d81c6e8ea898f7bfad1b1d4cae5ae99dd41d1633e5ded7ed7b2e0f97c5a8',
 'taichi-routine-v2.m4a':'bc53a830eaf154237492b054e80e5a0e4db04b1d7df2f993b158ce0d6313ba36',
 'taichi24-v2.mp4':'1f831b63075fbe4b1347d55831ee465b21ec1969e9a9f4a66e2371e59fb4be3c',
 'taichi-assets-v1.zip':'d072195061dc735cd9e5bdb12587ce0d7dd5dae8482799e478f262806d859ae6'
}
for(const [file,digest] of Object.entries(releases)){
 const source=path.join(input,file), hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(source))hash.update(chunk)
 if(hash.digest('hex')!==digest)throw Error('Unexpected release asset: '+file)
 if(file.endsWith('.zip'))execFileSync(python,['-B','-m','zipfile','-e',source,work])
 // Preserve the original Pages video URL for existing bookmarks.
 else copy(source,file==='taichi24-v2.mp4'?'taichi24-v1.mp4':file)
}

const manifest=read(path.join(work,'assets/manifest.json'))
const data=JSON.parse(manifest)
if(!data.online||data.sound.teacher||data.old||data.raw)throw Error('Expected the public course pack')
data.sound.teacher={url:'../taichi-lesson-v2.m4a'}
data.sound.routineAudio={url:'../taichi-routine-v2.m4a'}
for(const lesson of [data.course,data.course.performance])validate(lesson,lesson.duration)
fs.mkdirSync(path.join(tai,'assets'),{recursive:true})
const clips=Object.values(data.motion).flatMap(rig=>Object.values(rig).map(c=>c.body))
for(const {url} of [...Object.values(data.mesh),...clips]){
 if(!/^assets\/[a-z-]+-[0-9a-f]{12}\.bin$/.test(url))throw Error('Invalid asset path')
 copy(path.join(work,url),'taichi/'+url)
}
const bundle=await build({entryPoints:['v4/app.mjs'],bundle:true,minify:true,write:false,target:'es2022',legalComments:'inline'})
const home='<a class="home" href="../" aria-label="返回选课首页">‹ 选课</a>'
const film='<a class="film" href="../taichi24-v1.mp4?v=2">原声视频 · 5:48</a>'
const html=read('v4/index.html')
 .replace('<title>太极镜 · 奶蛙与二十四式</title>','<title>二十四式太极拳 · 太极镜</title>')
 .replace('/*CSS*/',()=>read('v4/style.css')+'\n'+read('site/taichi/web.css'))
 .replace('<header>','<header>'+home)
 .replace('<small id="note">V4.0 · 本地练习</small>','<small id="note">三维互动练习</small>')
 .replace('正在准备二十四式…','正在载入三维教练与动作…')
 .replace('<footer>','<footer>'+film)
 .replace('>重试</button>','>重试</button>'+film)
 .replace('/*ASSETS*/',()=>JSON.stringify(data).replaceAll('<','\\u003C'))
 .replace('/*APP*/',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))
fs.writeFileSync(path.join(tai,'index.html'),html)

fs.copyFileSync('site/chapter-art-v2.json',path.join(work,'chapter-art-v2.json'))
execFileSync(python,['-B','-X','utf8','baduanjin/lesson.py',work],{stdio:'inherit'})
execFileSync(process.execPath,['baduanjin/player.mjs',work,path.join(eight,'video.html'),'../baduanjin-v1.mp4','--web','--interactive'],{stdio:'inherit'})
buildPractice(work,eight,data,bundle.outputFiles[0].text)
if(offline){
 fs.mkdirSync(offline,{recursive:true})
 buildPractice(work,offline,data,bundle.outputFiles[0].text,true)
 const movie='太极镜-站式八段锦-双视角跟练.mp4'
 execFileSync(process.execPath,['baduanjin/player.mjs',work,path.join(offline,'太极镜-八段锦-双视角视频.html'),movie,'--interactive'],{stdio:'inherit'})
 for(const [src,target] of [[path.join(input,'baduanjin-v1.mp4'),movie],[path.join(work,'lesson.srt'),'太极镜-八段锦-口令字幕.srt'],['THREE-LICENSE.txt','THREE-LICENSE.txt']])
   fs.copyFileSync(src,path.join(offline,target))
}
copy(path.join(work,'lesson.srt'),'baduanjin.srt')
copy('THREE-LICENSE.txt','THREE-LICENSE.txt')
for(const file of ['index.html','tai.webp','eight.webp'])copy('site/home/'+file,file)
console.log('Ready:',output)
