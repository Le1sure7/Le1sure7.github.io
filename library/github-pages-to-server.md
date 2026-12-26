---
id: github-pages-to-server
title: 把博客从 GitHub Pages 搬到自己的服务器
date: 2026-12-26
category: 技术
tags: [AIGC, 未审查, GitHub Pages, Hugo, Caddy]
summary: "拿本站做一次迁移演练。从打包静态文件、通过 SSH 预览，到切换域名、验证 HTTPS 和回退旧版。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

准备给博客搬家了。假设你上个月收藏了我的第一篇文章，过段时间再点开，应该还能读到它吧？

这个问题比“怎么让服务器显示首页”麻烦一点。旧书签里有两样东西，域名和文章路径。把 `first-blog.html` 原样复制过去，能保住路径。可书签开头的 `le1sure7.github.io` 归 GitHub 管，没法在自己的 DNS 控制台里把它指到新服务器。

所以先让两个站都能访问，最后再处理旧入口。这篇是搬家前的演练，假设本机用 Windows，服务器用 Ubuntu，网站放在自有域名的根路径。GitHub 继续存代码，服务器用 Caddy 提供静态文件。

# 先给旧书签留条路

本站以前用过 `post.html?id=first-blog`，现在的独立文章页是 `first-blog.html`。前一个地址今天还能用，是因为 `post.html` 会读取文章 ID，跳到对应的新页面，并保留其他查询参数和锚点。

迁移时要照顾两种读者。

- **收藏了 github.io 地址的人**仍会先到 GitHub Pages。我打算保留旧站，在旧站首页和文章页放迁址提示，链接到新域名下的同一篇文章。只改首页，会漏掉从搜索引擎直接进入正文的人。
- **一直使用自有域名的人**可以沿用这个域名。先记下旧 DNS 记录的类型、值和 TTL（缓存时间），等新站验收通过再切换。旧服务要继续运行一段时间，照顾仍在用旧解析的访客。

> **注意事项**　关掉 Pages 以后，旧页面里的迁址提示也会消失。若旧站绑定过自有域名，解绑前还要检查有没有指向 GitHub 的残留 DNS 记录。具体操作见 [GitHub Pages 的域名管理说明](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)。

# 本站到底要搬哪些文件

拿一篇带公式和音乐的文章举例。浏览器先取 HTML，再请求样式表、KaTeX 字体和播放器脚本。等你按下播放键，它才会请求音频。于是，**即使首页和文章都能打开，也可能一首歌都放不出来**。

这个博客用 Hugo 生成页面，外面还包了一层 Node.js 脚本。翻一下 `scripts/build.mjs` 就知道，脚本只把生成的 HTML 和 `sitemap.xml` 写回仓库根目录。壁纸、字体和媒体一直留在原处。只上传 `.hugo/public/` 会漏掉它们。

正式给新站打包时，在本地单独的发布副本里把 `hugo.toml` 的 `baseURL` 改成真实新网址，例如 `https://blog.example.com/`，再递增 `params.version`。这样可以单独核对文章的 canonical 链接和站点地图，旧站仍用原来的配置。

用项目约定的 Node.js 和 Hugo 版本，在仓库根目录逐条运行。首次安装依赖或锁文件有变化时再跑第一行。

```powershell
npm ci
npm run build
npm test
```

任何一步报错都先停下来。然后在仓库**外面**新建一个空的 `release` 目录，照下面这份清单放文件，保留原来的相对路径。

1. 放入 `index.html`、`post.html`、`content.js` 清单里每个 ID 对应的 HTML，以及 `sitemap.xml`。清单本身只在构建时使用。
2. 放入 `style.css`、`theme.js`、`app.js`、`article.js`、`music-player.js` 和 `pdf-viewer.js`。
3. 复制公开的 `assets/`、`vendor/`、`wallpaper_day/` 和 `wallpaper_night/`，保留手机和桌面两套尺寸。
4. 按页面实际引用补齐 `media/` 下的预览图、封面、音视频和 PDF。比如页面引用的是 `照片.preview.jpg`，就放这张预览图。
5. 再扫一遍正文里的站内链接。比如本站的 [Markdown 手册](./markdown-reference.html) 链接到根目录的 `README.md`。漏掉它，整篇手册都能正常显示，偏偏点“博客写作说明”时会报 404。可以放一份确认能公开的说明，或者在构建前把链接改到公开文档。

> **注意事项**　不要把整个仓库当作网站根目录。本站的媒体目录里还放着相机原片和修图记录。逐项确认哪些文件可以公开，尤其留意照片定位信息、草稿、备份、密钥和未获授权的素材。关闭目录列表也挡不住知道文件地址的人。

在 `release` 里面启动临时预览。用浏览器访问 `http://127.0.0.1:1313/`，打开开发者工具的网络面板，刷新后再试一次播放和翻页。如果文件在电脑上存在，却没进发布包，仓库里的测试可能全过了，这里却会出现 404。

```powershell
python -m http.server 1313 --bind 127.0.0.1
```

# 不改域名，先预览服务器上的博客

假设已经可以用普通账号 `deploy` 通过 SSH 登录，服务器按 [Caddy 官方安装说明](https://caddyserver.com/docs/install) 安装好了系统服务。下面的 `203.0.113.10` 是文档示例地址，账号、IP 和域名都要换成自己的。

在服务器上为第一次发布准备一个空目录。这里用 `v1` 表示第一版，以后每次换一个新名字。

```bash
sudo install -d -o deploy -g deploy -m 755 /srv/blog/v1
```

本地按 Ctrl+C 结束预览，回到 `release` 的上一级目录，再上传。

```powershell
scp -r ./release deploy@203.0.113.10:/srv/blog/v1/
```

在服务器上确认 Caddy 能读到首页。注意这里多了一层 `release`，写错一层就会遇到 404。

```bash
sudo -u caddy test -r /srv/blog/v1/release/index.html && echo OK
```

先把下面这段放进 `/etc/caddy/Caddyfile`，只在服务器本机监听。已有其他站点时先备份配置，保留原有站点块。

```text
http://127.0.0.1:8080 {
    root * /srv/blog/v1/release
    file_server
}
```

每次改完配置都先检查，通过后再重载。[Caddy 服务管理文档](https://caddyserver.com/docs/running) 也列出了日志位置和目录权限要求。

```bash
sudo caddy validate --config /etc/caddy/Caddyfile &&
sudo systemctl reload caddy
```

在电脑上另开一个 PowerShell 窗口，建立 SSH 隧道。

```powershell
ssh -N -L 127.0.0.1:18080:127.0.0.1:8080 deploy@203.0.113.10
```

保持这个窗口开着，电脑访问 `http://127.0.0.1:18080/`。这次看到的文件已经来自服务器。先用浏览器的手机模式看窄屏布局，正式域名启用后再用真机切到移动网络复测。

> **注意事项**　手机上的 `127.0.0.1` 指向手机自己。上面的隧道只供这台电脑使用，不需要为预览向公网开放 8080 或 18080。若首页正常、某张图独独打不开，先核对文件名的大小写。

# 切换域名，确认 HTTPS 生效

如果用的是新域名，可以先做下面的操作，验收完再向读者公布。若要沿用已有域名，先用临时子域名走一遍流程。正式域名的证书仍要单独验证，切换时要给签发和 DNS 缓存留出时间。

1. 检查云平台安全组和系统防火墙，允许公网访问 TCP 80 和 443。确认端口没有被其他服务占用，保留自己的 SSH 管理通道。
2. 将博客主机名的 A 记录指向服务器公网 IPv4。如果有指向 Pages 的同名 CNAME，先记下旧值，再替换它。只有服务器的 IPv6 确实可用时才配置 AAAA，同时检查有没有遗留的旧 AAAA。
3. 把刚才 Caddy 配置第一行的 `http://127.0.0.1:8080` 换成真实域名，示例如下。重新检查并重载配置。

```text
blog.example.com {
    root * /srv/blog/v1/release
    file_server
}
```

在这种公网直连的配置下，Caddy 会尝试为域名申请和续订证书，并将 HTTP 请求转到 HTTPS。遇到证书错误时，先对照 [自动 HTTPS 的前提条件](https://caddyserver.com/docs/automatic-https)，再在服务器运行 `sudo journalctl -u caddy -n 50 --no-pager` 查看日志。

在本机检查解析和响应。第一条看解析到了哪里，第二条看 HTTP 是否转到正确的 HTTPS 地址，第三条看旧文章能否直接打开。

```powershell
Resolve-DnsName blog.example.com
curl.exe -I http://blog.example.com/
curl.exe -I https://blog.example.com/first-blog.html
```

> **注意事项**　如果电脑正常、手机却偶尔访问旧站，先分别查 A 和 AAAA 记录。两台设备可能走了不同的网络。别急着反复改配置，也别靠忽略证书错误来通过验收。

# 真正的验收，从一条旧链接开始

我会先在手机上关掉 Wi-Fi，打开新域名下的 `/post.html?id=first-blog#story`。要看到[我的第一篇 Blog](./first-blog.html#story)的正文，地址应变成 `/first-blog.html#story`。这一步得用浏览器做，单看 HTTP 状态码看不到页面里的 JavaScript 跳转。

然后沿着平时逛博客的路线走一遍。

- 回首页搜“SSH 隧道”，点进这篇文章，看能否定位到匹配的段落。再切一次夜间模式，看看代码块能否在手机上横向滚动。
- 打开[期末 Mock](./final-mock.html)，预览 PDF 并翻到第二页。这样能一起检查 PDF 文件和后台加载的阅读器脚本。
- 打开一篇音乐文章，点播放，再把进度条拖到中间。如果每次拖动都要等整首歌下载完，检查网络面板里带 Range 请求头的请求有没有收到 `206 Partial Content`。
- 找一篇已有评论的文章，核对讨论串。本站的 Giscus 用文章 ID 匹配 GitHub Discussions。保留原来的 ID、仓库和讨论分类，再检查新域名能否加载评论。
- 随手输入一个不存在的路径，确认返回 404。最后查看文章源码里的 canonical 地址和 `/sitemap.xml`，确认它们指向新域名。

# 更新出错，怎么退回来

假设下次发布到 `/srv/blog/v2/release`，首页正常，读者却发现 PDF 全部打不开。先把 Caddy 的 `root` 改回 `/srv/blog/v1/release`，检查配置并重载。随即拿刚才打不开的那份 PDF 复测，再慢慢查第二版漏了什么。这个过程中，域名可以一直指向同一台服务器。

如果问题出在新服务器本身，沿用自有域名的站点可以恢复先前记下的 DNS 记录，前提是旧服务和证书还有效。解析缓存需要时间过期。像本站这样从 `github.io` 换到新域名的情况，则可以让读者暂时继续用旧网址。

最后给以后的自己留个提醒。每次发文，除了保存 Markdown，也要在服务器之外备份媒体、构建配置和 Caddyfile。哪天要再搬一次家，拿一份备份就能在空目录里重新打开那篇最早的 Blog，才算真的留好了退路。
