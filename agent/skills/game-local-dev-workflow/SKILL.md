---
name: game-local-dev-workflow
description: >-
  Local-first development workflow for game and interactive H5/Canvas/PWA projects on this machine:
  always keep a local dev server running with hot reload / live reload after every change,
  and NEVER push to GitHub or deploy to Tencent Cloud until explicitly instructed by the user.
---

# 游戏类项目本地热更新与手动发布规范

适用于本机所有 **游戏类项目**（H5 / Canvas / WebGL / PWA / 小游戏 / 前端互动游戏）。

## 1. 每次改动必须：本地运行 + 热更新（Local Live Reload）
每次修改代码、样式或美术素材后：
1. **保持本地服务运行**：确保项目已在本地端口运行（如已有运行中的后台 dev server 则直接复用，无需重复启动）。
2. **优先启用热更新 / 自动刷新**：
   - **有构建工具的项目**（Vite / Webpack / Next / Parcel 等）：使用 `IsDaemon: true` 启动项目自带的 HMR 开发服务（如 `npm run dev`）。
   - **零构建纯静态 HTML/CSS/JS 游戏**：
     - 启动带 **无缓存响应头（`Cache-Control: no-store`）+ 文件变更自动热刷新（Live Reload / SSE）** 的本地静态服务器（`IsDaemon: true`），避免浏览器或 PWA Service Worker 缓存旧文件。
     - 若项目含 `sw.js` 或资源 `?v=` 参数，改动后仍需同步递增本地版本号，确保刷新即见最新资源。
3. **验证并给出本地预览地址**：
   - 对改动的 JS 文件执行语法校验（如 `node --check`）。
   - 回复用户时提供可点击的本地预览地址（如 `http://localhost:8765/`），方便用户直接在本地实时体验修改效果。

## 2. 远程发布硬性约束：听指令再推送（Manual Deploy Gate）
- **严禁自动发布**：完成本地改动、验证或修 Bug 后，**绝对不要**自动执行 `git push`、GitHub API 推送或 `rsync` / SSH 部署到腾讯云服务器（`81.68.249.211`）。
- **等待明确指令**：只有当用户明确下达发布指令（如「发布」「部署」「推到 GitHub」「同步到服务器」「上线」）时，才执行远程推送与服务器同步（具体双端发布步骤参见全局技能 `deploy-web-dual`）。
- 本地 `git commit` 可在阶段性改动完成或准备发布前整理，但不得擅自推送到远端。

## 3. 零构建静态游戏快速本地热更新参考（Python 零依赖）
对于无 `package.json` 的纯静态游戏，可用零依赖 Python HTTP + SSE 热刷新脚本作为后台守护进程启动：
- 监听项目目录下 `.html` / `.css` / `.js` / `.svg` / `.png` / `.jpg` 文件的 `mtime` 变更；
- 对 HTML 响应自动注入轻量 SSE 客户端监听 `/__livereload`，文件一保存浏览器立即热刷新；
- 所有响应强制附带 `Cache-Control: no-store, must-revalidate`。
