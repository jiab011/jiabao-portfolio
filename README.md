# 李佳宝 · 个人简介

[公开主页](https://jiabao-li.abuzzcraft64.chatgpt.site/) · [研究成果](https://jiabao-li.abuzzcraft64.chatgpt.site/#research) · [实习经历](https://jiabao-li.abuzzcraft64.chatgpt.site/#internships)

中英文个人主页，含交互式三维点云、论文、校园工作、实习、荣誉与生活照片。仓库包含经筛选的展示素材和三篇论文（含在审稿）。请保持仓库私有，分享时使用公开主页链接。

## 一键更新已有的阿里云简历服务

在配好 `aliyun-main` 的 Windows 电脑上，打开本仓库所在文件夹，双击 **deploy.cmd**。脚本部署本机 main 分支最新提交。它不主动拉取代码，也不会在 GitHub 推送后自动上线。

1. 其他电脑提交过改动时，先运行 `git pull --ff-only`。本地修改请先测试并提交，工作区不干净时脚本会停止。
2. 可先运行 `node scripts/deploy.mjs --check` 只读核对目标服务和数据库。部署需要 Git、Node.js 24 或 26、OpenSSH，以及现有 SSH 主机配置、可信主机指纹和服务器管理权限。
3. 双击后会打包已提交的应用和页面，校验目标、压缩包和脚本语法，在独立目录生成新版本。仅切换 `/srv/jiabao-portfolio/current` 并重启 `jiabao-portfolio.service`。重启期间简历服务会短暂中断，需要重新登录。
4. 新版本未通过健康检查时，脚本会尝试切回旧版本并重启。旧版本保留在 releases 目录，终端会显示新旧路径。数据库不随版本切换，变更数据库结构前另行备份。
5. 使用原有的「打开云端主页.cmd」建立 SSH 转发，访问 [私人预览](http://127.0.0.1:14371/)。部署不开放公网端口、不修改域名、Nginx 或其他服务。此脚本仅适配现有主机，主机、服务路径或站点访问协议更换后先更新预检。

部署不上传 papers 目录，不替换云端论文、账号或投递数据。服务器版的论文由原有管理入口控制。发布脚本不读取 GitHub 令牌或复制 SSH 私钥。

## 本地维护

在仓库根目录运行以下命令。无需安装 npm 依赖。

| 操作 | 命令 |
| --- | --- |
| 测试静态构建、服务端文件与访客权限 | `node scripts/test.mjs` |
| 启动本机版 | `node app/server.mjs` |
| 生成纯展示站点 | `node scripts/build.mjs` |
| 只测试部署打包 | `node scripts/deploy.mjs --package-test` |

本机版默认地址为 http://127.0.0.1:4371/ 。若端口被占用，可在 PowerShell 中先运行 `$env:PORT=4372`。首次启动生成本机独立数据库和 `app/private/首次设密.html`，仅限本人打开。不要上传 private 目录或将整个仓库作为静态网站根目录。

- 经历与论文摘要在 `简历主页选稿/assets/portfolio.js`。荣誉与照片在 `a-gallery.js` 和 `site.js`，新增素材时同步维护构建清单。
- 静态构建只在本地生成 `dist/`，内含三篇可下载的 PDF，去掉了登录及投递功能。更换论文须核对公开授权并更新 `scripts/build.mjs` 中对应的 SHA-256 前缀。文件名变化后清理旧构建再验证。
- GitHub、阿里云和 ChatGPT Sites 独立更新。网页源代码以本仓库为准。将来发布静态站点时只发布构建后的 `dist/`。
