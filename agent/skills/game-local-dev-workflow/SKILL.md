---
name: game-local-dev-workflow
description: >-
  Local-first development workflow for game and interactive H5/Canvas/PWA projects on this machine:
  always keep a local dev server running with hot reload / live reload after every change,
  and NEVER push to GitHub or deploy to Tencent Cloud until explicitly instructed by the user.
---

# 游戏类项目本地热更新与手动发布规范

适用于本机所有 **游戏类项目**（H5 / Canvas / WebGL / PWA / 小游戏 / 前端互动游戏）。

## 1. 每次改动必须：本地运行 + 热更新 + 真实浏览器零报错门禁（Zero-Crash Gate）
每次修改代码、样式或美术素材后：
1. **保持本地服务运行**：确保项目已在本地端口运行（如已有运行中的后台 dev server 则直接复用，无需重复启动）。
2. **优先启用热更新 / 自动刷新**：
   - **有构建工具的项目**（Vite / Webpack / Next / Parcel 等）：使用 `IsDaemon: true` 启动项目自带的 HMR 开发服务（如 `npm run dev`）。
   - **零构建纯静态 HTML/CSS/JS 游戏**：
     - 启动带 **无缓存响应头（`Cache-Control: no-store`）+ 文件变更自动热刷新（Live Reload / SSE）** 的本地静态服务器（`IsDaemon: true`），避免浏览器或 PWA Service Worker 缓存旧文件。
     - 若项目含 `sw.js` 或资源 `?v=` 参数，改动后仍需同步递增本地版本号，确保刷新即见最新资源。
3. **编辑防呆（杜绝误替换导致语法崩坏）**：
   - 使用 `edit_file` 时，`Target` **必须包含至少 3–5 行唯一上下文（含所属函数/注释标识）**，严禁用单行通用分支（如 `if (state.step === 'xxx') {`）作为 `Target`；
   - 每次调用后核对返回的替换计数，若预期 1 处却出现多处替换，必须立刻回查 diff，防止跨函数误粘贴造成重复 `const` 声明白屏。
4. **硬性验证门禁（未过门禁严禁交付、严禁部署！）**：
   - **禁止只靠 `node --check` 就宣称完成**：`node --check` 在无 `package.json` 的纯静态 ES Module 项目中会漏检模块级语法/重复声明，也测不出运行时报错（如 `ReferenceError: dt is not defined`、`TypeError: xxx is not a function`、404 缺失模块）。
   - **真实浏览器冒烟必检**：在回复用户“已完成”或执行任何远程部署前，**必须通过 `browser` 子代理打开本地预览页**，等待加载并点击进入核心主舞台及本次新增/修改的页面与标签页，逐项确认：
     1. **控制台错误数为 `0`**（零 `SyntaxError` / `ReferenceError` / `TypeError` / 未捕获 Promise 异常）；
     2. **网络失败请求数为 `0`**（零 404 的 `.js` / `.glb` / `.jpg` / `.css` / 依赖模块）；
     3. **视觉非空壳**：画布与核心交互元素真实渲染出来，不是只剩静态 HTML 外壳。
   - 若浏览器检查发现任何报错，必须全部修完并**再次在浏览器复测至 0 报错**后才可交付或推送上线。
5. **给出本地预览地址**：验证通过后，回复用户时提供可点击的本地预览地址（如 `http://localhost:8766/`）。

## 2. 远程发布硬性约束：听指令再推送（Manual Deploy Gate）
- **严禁自动发布**：完成本地改动、验证或修 Bug 后，**绝对不要**自动执行 `git push`、GitHub API 推送或 `rsync` / SSH 部署到腾讯云服务器（`81.68.249.211`）。
- **等待明确指令**：只有当用户明确下达发布指令（如「发布」「部署」「推到 GitHub」「同步到服务器」「上线」）时，才执行远程推送与服务器同步（具体双端发布步骤参见全局技能 `deploy-web-dual`）。
- 本地 `git commit` 可在阶段性改动完成或准备发布前整理，但不得擅自推送到远端。

## 3. 零构建静态游戏快速本地热更新参考（Python 零依赖）
对于无 `package.json` 的纯静态游戏，可用零依赖 Python HTTP + SSE 热刷新脚本作为后台守护进程启动：
- 监听项目目录下 `.html` / `.css` / `.js` / `.svg` / `.png` / `.jpg` 文件的 `mtime` 变更；
- 对 HTML 响应自动注入轻量 SSE 客户端监听 `/__livereload`，文件一保存浏览器立即热刷新；
- 所有响应强制附带 `Cache-Control: no-store, must-revalidate`。
