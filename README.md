# Le1sure7's Home Page
- 网址：https://le1sure7.github.io/
- 网站目前正在建设中，欢迎访问！
- 这是我的个人主页兼Blog，主要用于记录我的学习笔记、技术分享以及个人兴趣爱好等内容。希望能与大家一起交流和成长。

## Hugo 本地构建

安装 Node.js 24 和 Hugo（本机验证版本 0.173.1）。Hugo 可在 PATH、项目的 `.codex/hugo/hugo.exe`，也可用环境变量 `HUGO_BIN` 指定。首次运行 `npm ci`，以后在仓库根目录执行：

```sh
npm run build
npm test
```

直接打开根目录的 `index.html` 预览。需要 HTTP 时运行 `python -m http.server 1313 --bind 127.0.0.1`，打开 http://127.0.0.1:1313/ 。构建不会推送或修改媒体。

`scripts/markdown.mjs` 沿用 Markdown-it、KaTeX、Highlight.js 和 Obsidian 语法。`scripts/build.mjs` 把正文和搜索数据交给 Hugo，临时目录为 `.hugo/`。Hugo 使用 `layouts/` 模板生成页面和站点地图。只把生成的 HTML 和 sitemap.xml 写回仓库根目录，保持 GitHub Pages 从 main 根目录发布。不要手改生成的网页。原有 `post.html?id=…` 会转到对应的独立页面，保留查询和锚点。删除文章时也要移除对应的根目录 HTML。

## 写博客

在 `library/` 新建 Markdown 文件，文件名与 id 一致。在 `content.js` 的 `libraryFiles` 中按展示顺序登记 id。未登记的笔记不会生成文章页。示例：

```md
---
id: study-note
title: 学习笔记
date: 2026-12-25
category: 学习
tags: [数学]
summary: 本周的复习记录
---
# 第一节

正文
```

可在 YAML 头中增加 `titleEn`。正文不需要 JavaScript 转义。旧的单个 `tag` 仍然有效。标题自动进入文章目录，阅读时间按正文估算。有日期的文章按年月归档。首页筛选可以组合使用，点击搜索结果会打开文章并定位到第一处正文匹配。

- 代码围栏可以使用三个反引号或三个波浪号。标注 `cpp`（也支持 `c++`）、`python` 或 `javascript`（也支持 `js`）可启用语法高亮。代码块支持一键复制。
- 行内公式使用 `$E=mc^2$` 或 `\(E=mc^2\)`。独立公式使用 `$$…$$` 或 `\[…\]`。
- 图片使用 `![图片说明](assets/example.png)`，视频使用 `![视频说明](assets/example.mp4)`。可用的文件扩展名为 `.mp4`、`.webm` 和 `.ogv`，播放取决于浏览器支持的编码。站内资源路径相对于 `index.html` 和 `post.html`。
- 给视频添加封面时，在 YAML 头中写 `videoPosters: { 'assets/example.mp4': 'assets/example.jpg' }`。视频开始播放时，正文和悬浮播放器里的音乐都会暂停。
- 把自包含的 HTML、CSS 或内联 JavaScript 放进标注为 `animation` 的代码围栏。读者展开后，动画在沙盒内运行，关闭即停止。动画中的 CSS 会遵守系统的减少动态效果设置。

正文顶层内容从行首写起，列表可用空格缩进。原始草稿可以放在 `Essays/`。

## 在 Obsidian 和博客中使用照片

桌面版 Obsidian 安装好 [uv](https://docs.astral.sh/uv/) 并在「设置 → 第三方插件」启用 **Blog Photo Preview** 后，直接把 HEIC、HEIF 或 DNG 拖入笔记库即可。默认附件目录是 `media/attachments/`。也可以把照片复制到 `media/` 下自己的相册。插件会批量生成预览，打开的图片和嵌入照片会自动刷新。照片在本机处理，首次运行需要下载依赖。

把同名 AAE 或导出的同名 JPG 放在原片旁边，插件会更新对应预览。单独导入 AAE 时会等待照片。重新打开笔记库时，插件会补生成缺失的预览，并更新原文件修改时间较新的预览。需要手动重建时，可以在仓库根目录运行 `npm run build:photos`，或用 `npm run build:photos -- media/相册` 只处理一个目录。

每组照片生成一个同目录的 `文件名.preview.jpg`，长边最多 2400 像素，保留色彩配置，去掉 EXIF。原文件保持不变。同名 JPG 或 JPEG 成片优先，其次是 HEIC、HEIF 和 DNG。DNG 优先使用相机内嵌的大图，没有合适的大图时解码原片。

AAE 保存苹果「照片」中的编辑记录，单独一个 AAE 无法生成照片。工具会尝试应用简单的矩形裁剪，列出未应用的调整。要保留滤镜、调色、景深等效果，请从「照片」导出编辑后的同名 JPG 再生成预览。

博客正文支持下面几种写法，任选一种即可。路径从仓库根目录写起，保留文件名大小写。发布文章时提交用到的 `.preview.jpg`，原片和 AAE 可以留在本地。

```md
![[media/相册/照片.HEIC|600]]
![[media/相册/照片.DNG|600x800]]
![[media/相册/照片.AAE|照片说明]]
![照片说明](<media/相册/照片.HEIC>)
![[media/相册/照片.preview.jpg|600]]
```

在 Obsidian 中用 `![[路径]]` 在正文显示照片，用 `[[路径]]` 插入可点击的文件链接。移动端可读取从电脑同步的预览，直接嵌入 `.preview.jpg` 无需插件。插件的内嵌预览用到了 Obsidian 的内部接口，已在 1.15.1 测试。

博客也支持常用图片、站内音频和视频的 `![[路径]]` 写法。用 `[[文章标题|显示文字]]`、`[[文章 id#小节标题]]` 或 `[[#本页小节]]` 跳转。只有已登记的文章能解析为跨文章链接。笔记仍需按上面的流程登记到文章库才会发布。

## 在文章中添加音乐播放器

把音频放进仓库的 `media/` 或它的子目录，再在文章正文里写下面这一行。

```md
![fil... - Ayumi.](<media/fl/Ayumi_ - fil____EG.flac>)
```

方括号内是播放器上显示的标题。路径从网站根目录的 `media/` 开始，文件名有空格时用尖括号包裹。支持识别 `.flac`、`.mp3`、`.m4a`、`.aac`、`.wav`、`.ogg`、`.oga`、`.opus` 和 `.weba`，实际能否播放取决于浏览器支持的编码。播放器由读者手动开始播放。

点击封面或时间左侧的按钮可播放或暂停。鼠标悬停喇叭可展开音量滑块，点击喇叭可静音或恢复。触屏点喇叭展开面板，使用面板内的喇叭切换静音。正文与悬浮条音量同步，默认 30%。开始播放后，正文播放器完全滚出视野时，页面下方会出现悬浮播放器。两个位置共用同一段音频和播放进度。拖动歌曲信息可移动悬浮条，缩小时改为拖动封面。拖动悬浮条上下边可调整高度，拖动左右边可调整宽度。缩到最小只显示封面，拖动任意一边可以重新展开。鼠标悬停在悬浮条上时会显示「回到播放器」。把悬浮条拖过屏幕边缘会收成拉片，鼠标悬停拉片可展开，移开后会收回。触屏点拉片可展开，点外面可收回。也可以按住拉片向屏幕内拖，把悬浮播放器拉出来。

要显示专辑封面和同步歌词，在 YAML 头中添加可选的 `audio` 字段。键使用 Markdown 中的音频相对路径，值可以提供 `artist`、`album`、`cover`、`lyrics` 和 `translation`。封面放在 `media/` 或它的子目录。`lyrics` 填带时间戳的 LRC 内容，直接从 `.lrc` 文件复制到 YAML 多行字段即可。双击 HTML 本地预览时也能显示歌词。可选的 `translation` 同样用 LRC 格式，使用与原歌词相同的时间戳，译文会显示在原句下方。鼠标悬停在歌词行时显示该行时间戳，移开后渐隐。点击原句或译文可跳到该时间。

```yaml
audio:
  media/example.flac:
    artist: 演唱者
    album: 专辑名
    cover: media/example.jpg
    lyrics: |
      [00:12.50]First line
      [00:16.80]Second line
    translation: |
      [00:12.50]第一句译文
      [00:16.80]第二句译文
```

## 导入 PDF

将文件复制到 `media/` 的子目录，在已登记的文章中单独写一行，重新运行 `npm run build` 和 `npm test`。题目和解析各用一个文件，方便分别下载。两种写法均可：

```md
![[media/相册/试卷.pdf|题目册]]

![答案解析](<media/相册/试卷 解析.pdf>)
```

HTTP 预览和线上站点使用本地托管的 PDF.js，点击预览后才加载，可翻页、跳页、缩放和下载。双击 HTML 时预览链接交给浏览器自带的 PDF 阅读器。需要更新阅读器时，更新 `pdfjs-dist` 依赖并运行 `npm run build:pdf`，提交 `vendor/pdfjs/` 和锁文件。

## 发布更新与网页缓存

更新页面、文章或资源时，将 `hugo.toml` 的 `params.version` 更新为 `YYYYMMDD-N`，同日递增序号。重新构建、测试，连同生成的 HTML、站点地图及新增资源一起提交。更新 Markdown 依赖时另运行 `npm run build:vendor` 并提交锁文件和 vendor 产物。发布后打开带新版本号的首页，检查文章和搜索结果。入口仍有旧缓存时可按 Ctrl + Shift + R。
