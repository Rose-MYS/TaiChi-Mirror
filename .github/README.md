# 太极镜 · 站式八段锦

[打开练习页](https://rose-mys.github.io/TaiChi-Mirror/) · [下载 MP4](https://github.com/Rose-MYS/TaiChi-Mirror/releases/download/baduanjin-v1.0.0/baduanjin-v1.mp4) · [下载中文字幕](https://rose-mys.github.io/TaiChi-Mirror/baduanjin.srt)

一套三维跟练课程。画面左侧看教练的背影，跟着同一方向开步。右侧从正面、侧面或斜前方观察动作。第七式和第八式另有手腕与脚跟特写。

## 练习

点选姿势进入任意一式，可反复播放当前段，也可以从头连练。拖动滑块可在 0.5 到 1.5 倍速之间调整。全片 10 分 38 秒，有 11 个章节和 200 条中文合成语音口令。

课程包含预备势、八式和收势，按[体育总局的练习次数说明](https://www.sport.gov.cn/qgzx/n5407/c880826/content.html)编排。三维动作是模拟示范，尚未经专业教练审定。练习时量力而行，出现不适请停止。

## 本地运行

在仓库根目录使用 Node.js、Python 3 和 GitHub CLI。下列示例使用新的构建目录。也可以从上面的下载链接取得视频，保留文件名并放到生成的网页旁。

```sh
mkdir course output
cp site/chapter-art-v2.json course/
python3 -B -X utf8 baduanjin/lesson.py course
node baduanjin/player.mjs course output/index.html baduanjin-v1.mp4
gh release download baduanjin-v1.0.0 -R Rose-MYS/TaiChi-Mirror -p baduanjin-v1.mp4 -D output
```

打开 `output/index.html` 即可。重新生成动画、配音和视频请看[制作说明](../baduanjin/README.md)。[三维渲染库许可](../THREE-LICENSE.txt)随站点分发。

## 发布

[Pages 工作流](workflows/pages.yml)通过手动触发从主分支生成播放页，校验对应 Release 视频的 SHA-256，再把视频、字幕、页面和许可文件一起部署。站点无需登录或第三方播放器。
