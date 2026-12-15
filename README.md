# 智比价 SmartCompare

> 输入想买的商品，先跨平台列出相关款式；选定你要的那一款，再把各平台领完券的到手价摊开比 —— 最低价在哪、能省多少，一眼看清。

一个**零依赖、零构建工具**的纯静态智能比价网站：不依赖框架、打包器、在线字体或 CDN，双击 `index.html` 即可离线打开，也可以直接发布到 GitHub Pages。

- 在线体验：<https://1992589555-cmd.github.io/smartcompare/>
- 仓库地址：<https://github.com/1992589555-cmd/smartcompare>

## 核心流程

1. **搜商品**：在搜索框输入任意商品关键词（如「雪地靴」「降噪耳机」「咖啡机」「手机壳」），网站直接汇总各平台检索到的相关品牌与款式，最多展示 8 款，支持按类目标签筛选、按券后价 / 省钱 / 好评排序。
2. **选商品**：在结果卡片上看券后最低价、原价、已领券金额、比均价省多少；可点右上角心形关注（保存在本地浏览器）。
3. **领券比价**：点「看券后比价」，弹窗按**券后到手价从低到高**列出 6 大平台（京东、天猫、淘宝、拼多多、苏宁易购、唯品会）可叠加的平台券与店铺券，最低价高亮，并给出直达最低价平台的「领券购买」链接。

## 功能一览

- 36 款已收录热门商品（实拍图 + 6 平台券后价）+ 110 多个品类蓝图，任意关键词都能生成一组相关款式候选（标记「模拟检索」，程序化品类插画，不依赖外链图片）
- 券后比价弹窗：平台券（百亿补贴 / 特卖券 / 满减）+ 店铺券、原价划线、券后立减、券后到手价、比均价省、最低价一键直达
- 我的关注抽屉：保存商品快照（含模拟检索商品），可随时打开比价，支持旧版收藏自动迁移
- 完整键盘可达性：Esc 关闭、Tab 焦点循环、关闭后焦点恢复、`aria-*` 语义标注
- 响应式布局：320px–1920px 宽度下无横向溢出

## 技术栈与目录

纯 HTML + CSS + 原生 JavaScript（IIFE），无任何运行时依赖与第三方库。

```
.
├── index.html                  # 页面结构：首屏、三步说明、今日好价、比价弹窗、关注抽屉
├── styles.css                  # 全部样式（设计令牌、响应式、券后比价弹窗）
├── app.js                      # 全部逻辑：检索、品类蓝图、券后价模型、渲染与交互
├── assets/
│   ├── favicon.svg             # ¥ 造型站点图标
│   └── img/                    # 36 张已收录商品图（900×700 JPG）
├── scripts/
│   ├── build.mjs               # 构建脚本：语法检查 + 复制产物 + 引用完整性校验 → dist/
│   └── serve.mjs               # 零依赖本地预览服务
├── .github/workflows/
│   └── deploy-pages.yml        # GitHub Actions：推送 main 自动构建并发布到 GitHub Pages
├── package.json                # 仅声明脚本，无任何依赖
└── .gitignore
```

## 本地使用

**方式一：直接打开**

双击 `index.html`，或用浏览器打开 `file:///…/index.html`（`index.html`、`styles.css`、`app.js`、`assets/` 保持相对路径，离线可用）。

**方式二：构建后预览**

```bash
npm run build      # 校验并产出 dist/
npm run preview    # 启动本地预览 http://127.0.0.1:4173/
```

> 需要 Node.js ≥ 18；项目没有任何 npm 依赖，无需 `npm install`。

## 构建命令

```bash
npm run build
```

`scripts/build.mjs` 做四件事：

1. 用 `node --check` 校验 `app.js` 与脚本语法；
2. 清理并重建 `dist/`，复制 `index.html`、`styles.css`、`app.js`、`assets/`，写入 `.nojekyll`；
3. 校验 HTML / CSS / JS 中所有本地引用（页面、样式、脚本、图片）都能在 `dist/` 命中，并拒绝在线字体 / CDN 等外链资源；
4. 输出构建摘要（文件数、体积、图片数、校验通过的引用条数）。

任何一项校验不通过都会以非零退出码终止构建。

## 部署到 GitHub Pages

仓库已配置 `.github/workflows/deploy-pages.yml`：

- 推送到 `main` 分支（或在 Actions 页面手动 `workflow_dispatch`）触发；
- `build` 任务：检出代码 → 安装 Node 20 → `npm run build` → `actions/configure-pages` → 上传 `dist/` 产物；
- `deploy` 任务：`actions/deploy-pages` 发布到 `github-pages` 环境，并在运行摘要中输出页面地址。

**前置设置**：仓库 `Settings → Pages → Build and deployment → Source` 需为 **GitHub Actions**（本仓库已开启）。注：`GITHUB_TOKEN` 不能代替人工首次创建 Pages 站点，因此不在工作流里自动开启；若在全新仓库复刻，请先到 Settings → Pages 把 Source 选为 GitHub Actions 再推送。

首次部署完成后，站点地址为：<https://1992589555-cmd.github.io/smartcompare/>

## 数据说明与免责声明

- 本项目为演示版：跨平台检索结果、价格与优惠券均为**本地确定性生成的示例数据**（同一关键词每次结果一致），不代表任何电商平台的实时售价。
- 卡片与比价弹窗中的「领券购买」链接跳转到对应平台的搜索页，而非具体商品的领券页；要接入实时价格与真实优惠券，需要对接各平台开放接口或联盟推广接口并由服务端聚合。
- 商品图片为演示用 AI 生成示意图，仅用于展示界面效果。
