# 站式八段锦 · 三维互动与双视角视频

[三维练习](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/)与[双视角视频](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/video.html)共用同一段 638 秒的课程。直接构建网页和离线版可按[项目说明](../.github/README.md)下载六个发布资源。动作和课程时钟为本作编排。次数按[体育总局说明](https://www.sport.gov.cn/qgzx/n5407/c880826/content.html)，动作参考[逐式纠错](https://www.sport.gov.cn/qgzx/n5407/c843016/content.html)及[北京体育大学图文教材](https://www.bsu.edu.cn/docs/2020-03/340c93f032b34f69add36bb8b77f587d.pdf#page=125)。

## 从动作脚本重建视频

在仓库根目录运行。选择一个新的本地工作目录。需 Windows 本机中文 SAPI 语音、楷体、微软雅黑、Chrome 和 WebGL2。Node 使用项目的 esbuild、playwright、three。Python 环境需含 numpy、scipy、imageio-ffmpeg。脚本共用 v2/speak.ps1 和 v3 的绑定、皮肤、舞台及 GLB 导出功能。视频、模型和声音均输出到所选工作目录。

```powershell
$work = Join-Path $env:TEMP ("baduanjin-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $work
$env:FFMPEG = python -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"
$video = "太极镜-站式八段锦-双视角跟练.mp4"
$page = Join-Path $work "太极镜-八段锦-分式练习.html"
python -B -X utf8 baduanjin/lesson.py $work
python -B -X utf8 baduanjin/voice.py $work
python -B -X utf8 baduanjin/rig.py $work
node baduanjin/render.mjs $work preview 41 117 197 255 322 415 516 584
node baduanjin/render.mjs $work $video
python -B -X utf8 baduanjin/verify.py $work (Join-Path $work $video)
node baduanjin/player.mjs $work $page $video
node baduanjin/check-player.mjs $work $page
```

## 生成互动版动作包

沿用上面生成的 course.json 与 voice.wav。下列命令在同一个工作目录生成普通话 MP3 及三套动作轨道。手指以 8 Hz 采样，其余关节以 24 Hz 采样。打包前会检查脚趾落地和手腕位移。角色外观由二十四式公开资源包提供，奶蛙的四套服装共用一套动作。

```powershell
& $env:FFMPEG -v error -n -i "$work/voice.wav" -map_metadata -1 -ar 24000 -ac 1 -codec:a libmp3lame -b:a 40k "$work/guide.mp3"
python -B -X utf8 baduanjin/pack.py $work "$work/baduanjin-3d-v2.zip"
```

合成语音和编码环境可能影响打包结果。正式发布时，site/build.mjs 会核对整个发布包的 SHA-256，interactive/build.mjs 再核对课程时间表的摘要。修改课程或语音后需要重新打包并更新对应的发布校验值。

- fit.py 适配男教练和奶蛙的身体比例、腕部目标与肘部路径。预备、八式和收势都使用同一时间轴。
- interactive/score.mjs 把每轮动作和要点映射到课程秒数。v4/rounds.mjs 控制左右侧、次数、动作要点和口令字幕。v4/app.mjs 与太极拳共用播放和观察工具。
- check-practice.mjs 的第一个参数为截图目录，第二个参数可选站点的八段锦网址或本机离线三维页面路径。检查覆盖角色、换装、视角、声音、循环、进度互跳和无 WebGL 时的视频入口。

## 复核

- lesson.py 生成 11 个章节、每次重复的时间段和 200 条口令。字幕 lesson.srt、章节 chapters.txt 和 course.json 使用同一时钟。第七式的报式语音用「握拳」解释「攒拳」，式名仍按原文显示。
- moves.py 描述各段关键姿势。rig.py 用双骨骼逆向运动学约束腿、足、肘和腕，站立时限制髋高，提踵时绕前掌转动。握固、八字掌、转腕和扶腿有独立控制。模型中的掌指接触与躯干旋转为近似表现，需教练进一步审阅。
- render.mjs 在同一骨骼时间上渲染背面和辅助角度。第七、八式附加手、脚特写。片头约 8.5 秒使用开弓作为引入。成片 1280 × 720、24 fps，声音为本地合成普通话。验收检查整段视频解码、黑屏、首尾、逐句配音与源 WAV 的相关性。
- player.mjs 生成相对引用同目录 MP4 的离线页。check-player.mjs 使用隔离的离线 Chrome 检查分式跳转、循环、调速和窄屏布局。移动时保留两个文件名。
