# 太极镜

[选择今天的练习](https://rose-mys.github.io/TaiChi-Mirror/) · [二十四式太极拳](https://rose-mys.github.io/TaiChi-Mirror/taichi/) · [站式八段锦](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/)

首页可以直接选课。进入练习后，点左上角的“选课”即可切换。二十四式使用教学与演练原声，八段锦配有中文合成口令。三维示范尚未经专业教练审定。

## 二十四式太极拳

[打开三维练习](https://rose-mys.github.io/TaiChi-Mirror/taichi/) · [播放整套视频](https://rose-mys.github.io/TaiChi-Mirror/taichi24-v1.mp4?v=2) · [原声与整套视频](https://github.com/Rose-MYS/TaiChi-Mirror/releases/tag/taichi-v4.2.0) · [下载课程资源](https://github.com/Rose-MYS/TaiChi-Mirror/releases/tag/taichi-v4.1.0)

分步教学 13 分 58 秒，整套演练 5 分 48 秒。两种节奏各有 24 式、84 个动作要点。分步学可选单式、衔接和循环，跟练可以压缩停顿，自己记会在衔接处留时间回忆下一式。

- 分步学和跟着练默认使用教学片原声，从原片第 12 秒起。整套演练默认使用邱慧芳演练片原声，从原片第 18 秒起。右上角可手动切换合成口令或静音，切换模式或变速会保留声音选择。
- 拖动旋转，滚轮或双指缩放。可切第一人称看手脚，或用三视图同步观察。左右以演示者自身为准。
- 男教练、女教练和奶蛙可切换。奶蛙提供原貌、青竹太极服、朱红练功服和运动装。
- 三维练习需要 WebGL 2 和支持流式解压的浏览器。浏览器会在本机保存选式、造型和倍速。也可直接使用整套视频。

## 站式八段锦

[打开三维练习](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/) · [打开双视角视频](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/video.html) · [下载 MP4](https://github.com/Rose-MYS/TaiChi-Mirror/releases/download/baduanjin-v1.0.0/baduanjin-v1.mp4) · [下载中文字幕](https://rose-mys.github.io/TaiChi-Mirror/baduanjin.srt)

全程 10 分 38 秒，包含 11 章和 200 条中文合成口令。首次进入由奶蛙带练，随时能换装或切换到女教练、男教练，动作和口令保持在同一进度。浏览器会分别记住两门课的选式、角色和倍速。

- **分步学**  选一式，点次数或左右侧，再点动作要点。例如练第二式时，点「右2」再点「开弓」就能看第二轮右侧的定势。可循环本式或连下一式。
- **整套跟练**  选择背面同向跟练，支持准备倒计时和下式预告。三维版可在 0.25 到 4 倍速之间拖动调速。选「自己记」可在衔接处停下来回想下一式。
- **看细节**  拖动旋转，滚轮或双指缩放。第一人称可看手脚，三视图可同步比较三个方向，也可打开手腕轨迹、脚印和重心投影。
- **双视角视频**  在三维版和原视频之间切换可接着当前时间练。视频也可单独播放，左侧看背面，右侧看辅助角度，支持 0.5 到 1.5 倍速。浏览器不支持三维渲染时可直接打开视频。

课程包含预备势、八式和收势，按[体育总局的练习次数说明](https://www.sport.gov.cn/qgzx/n5407/c880826/content.html)编排。三维动作是模拟示范，尚未经专业教练审定。练习时量力而行，出现不适请停止。

## 本地运行

在全新的仓库副本中使用 Node.js、Python 3 和已登录的 GitHub CLI。下列命令把四个版本的公开资源下载到新的构建目录。也可在 Releases 手动下载同名的六个文件。

```sh
npm ci --no-audit --no-fund
mkdir downloads
gh release download baduanjin-v1.0.0 -R Rose-MYS/TaiChi-Mirror -p baduanjin-v1.mp4 --dir downloads
gh release download baduanjin-v2.0.0 -R Rose-MYS/TaiChi-Mirror -p baduanjin-3d-v2.zip --dir downloads
gh release download taichi-v4.1.0 -R Rose-MYS/TaiChi-Mirror -p taichi-assets-v1.zip --dir downloads
gh release download taichi-v4.2.0 -R Rose-MYS/TaiChi-Mirror -p taichi-lesson-v2.m4a -p taichi-routine-v2.m4a -p taichi24-v2.mp4 --dir downloads
node site/build.mjs downloads output
python -m http.server 8000 --bind 127.0.0.1 --directory output
```

访问 [本地首页](http://127.0.0.1:8000/)。两门课通过 HTTP 按角色读取模型与动画，四套奶蛙造型共用一套动作。站点仅使用二十四式两段获准公开的原声音频，原始参考视频画面未随站点发布。八段锦动画和配音制作见[制作说明](../baduanjin/README.md)。

如需八段锦离线版，构建时可加第三个目录参数，例如 `node site/build.mjs downloads output offline`。在 offline 目录打开「太极镜-八段锦-三维互动.html」即可离线练习。要在两种模式之间切换，请保留同目录下的双视角页面和视频。

安装 Chrome 后，可以保持本地服务器运行，在另一个终端检查两套课程。

```sh
node site/check.mjs evidence http://127.0.0.1:8000/
node site/check-audio.mjs evidence http://127.0.0.1:8000/
node baduanjin/check-practice.mjs evidence http://127.0.0.1:8000/baduanjin/
node baduanjin/check-player.mjs downloads/course http://127.0.0.1:8000/baduanjin/video.html
```

## 发布

已有授权原片时，可用 `python site/taichi/audio.py lesson.mp4 routine.mp4 taichi24-v1.mp4 new-folder` 重新生成音频和整套视频。依赖 imageio-ffmpeg，三个输入依次为 14:16 教学片、6:07 演练片和旧版三维渲染。只保留两段指定音频和三维渲染画面。发布新文件时须同步更新校验值。为兼容已有链接，站点继续使用 taichi24-v1.mp4 作为整套视频的路径。

[Pages 工作流](workflows/pages.yml)通过手动触发从主分支校验六个 Release 文件的 SHA-256，再把选课首页、两套三维练习页、八段锦双视角页、模型、动作、视频、字幕和[三维渲染库许可](../THREE-LICENSE.txt)一起部署。站点无需登录或第三方播放器。
