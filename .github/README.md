# 太极镜

[选择今天的练习](https://rose-mys.github.io/TaiChi-Mirror/) · [二十四式太极拳](https://rose-mys.github.io/TaiChi-Mirror/taichi/) · [站式八段锦](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/)

首页可以直接选课。进入练习后，点左上角的“选课”即可切换。两套课程均使用中文合成口令。三维示范尚未经专业教练审定。

## 二十四式太极拳

[打开三维练习](https://rose-mys.github.io/TaiChi-Mirror/taichi/) · [播放整套视频](https://rose-mys.github.io/TaiChi-Mirror/taichi24-v1.mp4) · [下载课程资源](https://github.com/Rose-MYS/TaiChi-Mirror/releases/tag/taichi-v4.1.0)

分步教学 13 分 58 秒，整套演练 5 分 48 秒。两种节奏各有 24 式、84 个动作要点。分步学可选单式、衔接和循环，跟练可以压缩停顿，自己记会在衔接处留时间回忆下一式。

- 拖动旋转，滚轮或双指缩放。可切第一人称看手脚，或用三视图同步观察。左右以演示者自身为准。
- 男教练、女教练和奶蛙可切换。奶蛙提供原貌、青竹太极服、朱红练功服和运动装。
- 三维练习需要 WebGL 2 和支持流式解压的浏览器。浏览器会在本机保存选式、造型和倍速。也可直接使用整套视频。

## 站式八段锦

[打开视频练习](https://rose-mys.github.io/TaiChi-Mirror/baduanjin/) · [下载 MP4](https://github.com/Rose-MYS/TaiChi-Mirror/releases/download/baduanjin-v1.0.0/baduanjin-v1.mp4) · [下载中文字幕](https://rose-mys.github.io/TaiChi-Mirror/baduanjin.srt)

一套三维跟练课程。画面左侧看教练的背影，跟着同一方向开步。右侧从正面、侧面或斜前方观察动作。第七式和第八式另有手腕与脚跟特写。

点选姿势进入任意一式，可反复播放当前段，也可以从头连练。拖动滑块可在 0.5 到 1.5 倍速之间调整。全片 10 分 38 秒，有 11 个章节和 200 条中文合成语音口令。

课程包含预备势、八式和收势，按[体育总局的练习次数说明](https://www.sport.gov.cn/qgzx/n5407/c880826/content.html)编排。三维动作是模拟示范，尚未经专业教练审定。练习时量力而行，出现不适请停止。

## 本地运行

在全新的仓库副本中使用 Node.js、Python 3 和已登录的 GitHub CLI。下列命令把两个版本的公开资源下载到新的构建目录。也可在 Releases 手动下载同名的三个文件。

```sh
npm ci --no-audit --no-fund
mkdir downloads
gh release download baduanjin-v1.0.0 -R Rose-MYS/TaiChi-Mirror -p baduanjin-v1.mp4 --dir downloads
gh release download taichi-v4.1.0 -R Rose-MYS/TaiChi-Mirror -p taichi-assets-v1.zip -p taichi24-v1.mp4 --dir downloads
node site/build.mjs downloads output
python -m http.server 8000 --bind 127.0.0.1 --directory output
```

访问 [本地首页](http://127.0.0.1:8000/)。二十四式网页通过 HTTP 按角色读取模型与动画，四套奶蛙造型共用一套动作。站点不包含原始参考视频或老师录音。八段锦动画和配音制作见[制作说明](../baduanjin/README.md)。

安装 Chrome 后，可以保持本地服务器运行，在另一个终端检查两套课程。

```sh
node site/check.mjs evidence http://127.0.0.1:8000/
node baduanjin/check-player.mjs downloads/course http://127.0.0.1:8000/baduanjin/
```

## 发布

[Pages 工作流](workflows/pages.yml)通过手动触发从主分支校验三个 Release 文件的 SHA-256，再把选课首页、两个练习页、模型、动作、视频、字幕和[三维渲染库许可](../THREE-LICENSE.txt)一起部署。站点无需登录或第三方播放器。
