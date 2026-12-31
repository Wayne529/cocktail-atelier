# Project Agent Guide & Archived Skills (`agent/`)

本目录收录了 **L’Atelier 微醺手记 & 手作咖啡厅** 项目在视觉规范、3D Blender 建模、本地热更新开发流及双端发布中沉淀的所有 Agent Skills 与工程约束，供后续接手开发的 AI Agent 直接查阅与复用。

## 收录的 Skills 清单

| Skill 名称 | 路径 | 适用场景 |
| :--- | :--- | :--- |
| **`cocktail-h5-visual-standards`** | [skills/cocktail-h5-visual-standards/SKILL.md](./skills/cocktail-h5-visual-standards/SKILL.md) | 视觉美学（零 Emoji、静奢配色）、9 种透明水晶杯型与防穿模老冰、拉丝 304 不锈钢质感、液体内壁精确贴合与体感交互规范 |
| **`blender`** | [skills/blender/SKILL.md](./skills/blender/SKILL.md) | 通过官方 Blender Lab MCP (`blender_blender`) 建模与导出 `.glb`（禁止调用 `read_factory_settings()`；Blender 5.3 中文界面按 `node.type == 'BSDF_PRINCIPLED'` 查找节点） |
| **`game-local-dev-workflow`** | [skills/game-local-dev-workflow/SKILL.md](./skills/game-local-dev-workflow/SKILL.md) | 本地热更新优先（保持 `dev_server.py` 运行），**严禁未经用户明确指令自动推送 GitHub 或部署服务器** |
| **`deploy-web-dual`** | [skills/deploy-web-dual/SKILL.md](./skills/deploy-web-dual/SKILL.md) | 收到用户明确部署指令后，同步发布到 GitHub Pages (`Wayne529/cocktail-atelier`) 与腾讯云服务器 (`81.68.249.211:/var/www/cocktail-atelier/`) |

## 项目关键技术约定（防踩坑备忘）
1. **零构建纯静态 + Three.js r170 本地化**：所有依赖均在 `vendor/` 下，确保国内弱网与离线 PWA 稳定加载。
2. **Blender 5.3 中文界面节点查找**：脚本中务必用 `next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')`，不要用英文名 `nodes['Principled BSDF']`。
3. **iOS Standalone PWA & 传感器**：
   - 海报手写体需走 `fonts.loli.net` 并在 `document.fonts.load(..., sampleText)` 中传入具体汉字触发分片下载；
   - iOS 陀螺仪/加速度计权限必须在单次点击事件内用 `Promise.allSettled` 并行申请；
   - 全屏高度需保留 `@media (display-mode: standalone)` 与 `screen.height` 兜底。
4. **B 站站内视频嵌入**：`iframe` 必须携带 `isOutside=true&aid=...&bvid=...&cid=...&p=1&danmaku=0` 且不加 `sandbox` 属性。
5. **发布前检查清单**：递增 `sw.js` 缓存版本号、对 `js/*.js` 执行 `node --check` 语法校验，确认新 `.glb` 与图片资源均纳入部署同步。
