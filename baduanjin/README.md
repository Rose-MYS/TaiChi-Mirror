# 站式八段锦 · 本地教学视频

独立的三维教学视频，使用原有的青衣教练和双视角渲染工具，未改动二十四式的课程数据或发布入口。动作和课程时钟为本作编排。次数按[体育总局说明](https://www.sport.gov.cn/qgzx/n5407/c880826/content.html)，动作参考[逐式纠错](https://www.sport.gov.cn/qgzx/n5407/c843016/content.html)及[北京体育大学图文教材](https://www.bsu.edu.cn/docs/2020-03/340c93f032b34f69add36bb8b77f587d.pdf#page=125)。

## 重建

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

## 复核

- lesson.py 生成 11 个章节、每次重复的时间段和 200 条口令。字幕 lesson.srt、章节 chapters.txt 和 course.json 使用同一时钟。第七式的报式语音用「握拳」解释「攒拳」，式名仍按原文显示。
- moves.py 描述各段关键姿势。rig.py 用双骨骼逆向运动学约束腿、足、肘和腕，站立时限制髋高，提踵时绕前掌转动。握固、八字掌、转腕和扶腿有独立控制。模型中的掌指接触与躯干旋转为近似表现，需教练进一步审阅。
- render.mjs 在同一骨骼时间上渲染背面和辅助角度。第七、八式附加手、脚特写。片头约 8.5 秒使用开弓作为引入。成片 1280 × 720、24 fps，声音为本地合成普通话。验收检查整段视频解码、黑屏、首尾、逐句配音与源 WAV 的相关性。
- player.mjs 生成相对引用同目录 MP4 的离线页。check-player.mjs 使用隔离的离线 Chrome 检查分式跳转、循环、调速和窄屏布局。移动时保留两个文件名。
