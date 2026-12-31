# L’Atelier 微醺手记 & 手作咖啡厅 — 项目设计与功能架构文档

> **项目定位**：零构建、静奢美学（Quiet Luxury）的 **3D 交互式调酒与精品手作咖啡 H5 / iOS PWA 应用**，兼具真实酒吧级配方教学、物理密度分层模拟、体感交互、双人 3D 云干杯社交与特调实验室。

---

## 1. 核心架构与技术栈

| 维度 | 技术选型与实现说明 |
| :--- | :--- |
| **前端架构** | 纯原生 ES Modules (`HTML5 + CSS3 + JS`)，零打包构建依赖，内嵌 Three.js `r170` (`vendor/three.module.min.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`) |
| **3D 渲染引擎** | `js/renderer3d.js` — Three.js PBR 物理材质、`ACESFilmic` 色调映射、程序化吧台 `PMREM` 环境反射、精确内壁函数 `innerR(y)` 液体拟合、20 套 Blender 雕塑 `.glb` 资产 |
| **音频合成** | `js/audio.js` — 纯 Web Audio API 实时程序化合成（倒酒液位变调、冰块碰撞、压汁、摇和、水晶碰杯、落豆、锥刀磨豆、30 lb 压粉咔哒、9-Bar 泵压萃取、微米奶泡蒸汽） |
| **手机体感** | `js/sensors.js` — `DeviceOrientationEvent`（倾斜控速倒酒）+ `DeviceMotionEvent`（摇一摇 Shake / 碰杯）+ 触觉震动，桌面端无缝降级为拖拽与长按 |
| **PWA 离线与适配** | `manifest.webmanifest` + `sw.js`，支持 iOS 添加到主屏幕全屏无底边白条、竖屏与手机横屏自适应 |
| **本地热更新** | `dev_server.py` — 零依赖 Python HTTP + SSE `/__livereload` + `Cache-Control: no-store` |
| **双端发布** | GitHub Pages（HTTPS，支持 iOS PWA 与体感传感器）+ 腾讯云 Nginx 静态托管（国内高速访问） |

---

## 2. 双空间与核心功能矩阵

### 2.1 空间一：微醺酒吧 (`L’ATELIER DU BAR`)
- **10 款经典与炫彩分层鸡尾酒**（[js/recipes.js](../js/recipes.js)）：
  - 威士忌酸、莫吉托、玛格丽特、内格罗尼、金汤力、龙舌兰日出、蓝色泻湖、红蓝霓虹、热带彩虹、经典干马天尼。
- **独立「无酒精 · 驾车友好」版区（5 款 0.0% ABV）**：
  - 专属 `无酒精 · 驾车 5` 筛选标签、`0.0% 驾车友好` 翡翠徽章，并支持搜索「开车 / 驾车 / 无酒精 / 0度」。
  - 配方：无酒精莫吉托、秀兰邓波儿、蔚蓝海风 · 0度、接骨木草本汤力、洛神花红宝石 · 0度。
  - 专属零酒精风味基底：接骨木花糖浆、无酒精蓝柑糖浆、冷萃洛神花茶、无酒精姜汁啤酒。
- **完整 6 步 3D 调酒流程**：
  1. **加冰 (`ice`)**：不锈钢冰夹 3D 投冰，旋转老冰物理防穿模约束。
  2. **量酒 / 鲜榨 (`jigger`)**：日式铃铛盎司杯精准控流；青柠/柠檬汁自动切换为**不锈钢手动压汁器**鲜榨。
  3. **摇和 / 搅拌 (`shake` / `stir`)**：摇酒壶 6 秒硬核三段式摇和与壶身动态结霜，或螺旋吧勺旋涡降温搅拌。
  4. **滤酒 / 倒饮分层 (`strain` / `mixer`)**：基于真实液体密度（`density` / `sinks` / `floats`）实时呈现红石榴沉底、橙汁过渡、蓝柑橘漂浮与上升气泡。
  5. **装饰 (`garnish`)**：6 种 3D Blender 装饰（薄荷枝、青柠片、炙烤橙皮卷、酒渍樱桃、迷迭香枝、海盐杯边）。
  6. **成品品鉴 (`complete`)**：360° 自由旋转赏鉴、可折叠 `Tasting Note` 评分卡、4 种灯光（暖烛/霓虹/日落/追光）+ 4 种动态氛围（流光/星尘/微雨/静谧）。

### 2.2 空间二：手作咖啡厅 (`L’ATELIER DU CAFÉ`)
- 通过酒单顶部 **「微醺酒吧 ↔ 手作咖啡厅」** 胶囊自由切换，拥有独立搜索、分类筛选与 6 款实拍风格菜单图：
  - **脏咖啡 Dirty**、**生椰拿铁**、**橙 C 美式**、**冰美式汤力**、**抹茶鸳鸯拿铁**、**意式摇晃冰咖 (Caffè Shakerato)**。
- **全链路 6 步精品咖啡师互动体验**：
  1. **称豆 (`weigh`)**：精准电子秤 + 接粉杯，长按落豆 + `+0.3g` 微调至黄金粉量 `18.0g`。
  2. **磨豆 (`grind`)**：单剂量锥刀磨豆机实时轰鸣与落粉粒子流，无底手柄粉堆实时隆起。
  3. **压粉 (`tamp`)**：58mm 校准压粉锤垂直压实粉饼至 `30 lb` 触发清脆校准咔哒声与震动。
  4. **半自动咖啡机萃取 (`extract`)**：E61 意式机 `9 Bar · 28s` 萃取黄金虎斑浓缩，直接落入接水盘上的真实 3D 杯中。
  5. **打奶泡 (`steam`)**：万向蒸汽棒 + 拉花缸，滑动控制蒸汽棒入液深度保持在**微米奶泡甜区**，打发至 `62°C`（蒸汽音调随深浅实时变化）。
  6. **互动拉花 (`latte_art`)**：俯视咖啡油脂表面自由拖动倾倒奶泡，或一键**大师示范（爱心 / 郁金香 / 树叶）**，完成后自动烘焙为 3D `CanvasTexture` 贴图渲染到成品咖啡杯顶面！

### 2.3 特调实验室 (`js/bespoke.js`)
酒单右上角 **「灵感特调」** 弹窗提供双模式创作：
- **模式一 · 灵感生成**：输入今日心情、口味、颜色、开车/无酒精或咖啡需求，自动解析并生成中英文诗意命名、匹配杯型与精准 `ml/oz` 配方，支持「换个方案」与一键开调。
- **模式二 · 自由配方 DIY**：自定义酒名、9 种水晶杯型、3 种技法、绵密泡沫开关、18 种基酒/风味基底、9 种软饮/奶底、6 种装饰物，支持 `ml` 步进微调与实时 `ABV%` / 总容量计算。

### 2.4 双人 3D 云干杯 (`Cheers`) 与手记海报 (`js/poster.js`)
- **双人干杯之约**：调完酒后生成 `?cheers=...` URL-safe Base64 邀请链接；好友打开后调制自己的酒，即可进入 **3D 双杯同台干杯舞台**（含大理石黄铜杯垫、摇曳烛台、香槟冰桶 Blender 场景模型），支持**点击或摇晃手机触发清脆水晶碰杯 + 金色光环**，并可切换 **5 种 3D 节日氛围**（跨年烟花 / 圣诞飘雪 / 浪漫玫瑰 / 生日礼花 / 经典吧台）。
- **高级手写体手记海报**：通过 `fonts.loli.net` 按需加载中文字形（`Ma Shan Zheng` / `Long Cang`），输出杂志级竖版成品海报与双人干杯纪念海报。
- **酒单浏览与教学**：支持 3D 封面画廊 / 极简列表双视图切换、实时关键词搜索、卡片翻转查看现实配方，以及 B 站站内直播教学视频（红斌-调酒的아저씨）+ 抖音/B站/小红书一键唤起。

---

## 3. Blender 3D 资产清单 (`assets/models/`)

共 **20 套** Blender 5.3 雕塑导出 `.glb` 资产：

| 分类 | 模型文件 |
| :--- | :--- |
| **植物与水果装饰 (5)** | `mint_sprig.glb`, `lime_wheel.glb`, `orange_twist.glb`, `cherry_pick.glb`, `rosemary.glb` |
| **专业吧台器具 (8)** | `bar_spoon.glb`, `bell_jigger.glb`, `citrus_squeezer.glb`, `citrus_half.glb`, `craft_bottle.glb`, `cut_crystal_rocks.glb`, `hawthorne_shaker.glb`, `ice_tongs.glb` |
| **双人干杯舞台 (1)** | `cheers_stage.glb`（大理石黄铜杯垫、琥珀棱纹烛台、香槟冰桶） |
| **手作咖啡厅设备 (6)** | `espresso_machine.glb`, `coffee_grinder.glb`, `portafilter.glb`, `coffee_tamper.glb`, `coffee_scale.glb`, `milk_pitcher.glb` |

---

## 4. 目录结构

```text
cocktail-atelier/
├── index.html              # 主页面、酒单/咖啡厅双空间、特调实验室、干杯与拉花台
├── manifest.webmanifest    # iOS/Android PWA 清单
├── sw.js                   # Service Worker 离线缓存
├── dev_server.py           # 本地无缓存 + SSE 热刷新开发服务器
├── css/style.css           # 静奢视觉样式、移动端横竖屏与 PWA 适配
├── js/
│   ├── app.js              # 状态机、交互控制器、酒单/咖啡厅/拉花/干杯编排
│   ├── recipes.js          # 9 种杯型、30+ 原料、15 款酒吧配方 + 6 款咖啡厅配方
│   ├── bespoke.js          # 灵感生成引擎 + 自由配方 DIY 构建器
│   ├── renderer3d.js       # Three.js PBR 3D 引擎（调酒台 + 干杯舞台 + 咖啡师台）
│   ├── audio.js            # Web Audio API 调酒与咖啡师音效合成器
│   ├── poster.js           # 高级手写体手记海报 & 双人干杯海报生成器
│   └── sensors.js          # 陀螺仪/加速度计体感管理
├── vendor/                 # 本地化 Three.js r170 核心与 GLTFLoader
├── assets/
│   ├── models/             # 20 套 Blender 3D .glb 资产
│   ├── cocktails/          # 10 张酒单实拍图
│   ├── coffee/             # 6 张咖啡厅实拍风格菜单图
│   ├── bg/                 # 极简吧台背景图
│   └── icons/              # PWA 与桌面图标 (SVG / PNG)
├── docs/
│   └── PROJECT_DESIGN.md   # 本文档
└── agent/                  # 项目级 Agent 规范与收录的 Skills
    ├── README.md
    └── skills/
```

---

## 5. 本地开发与发布约定

- **本地开发**：`PORT=8766 python3 dev_server.py` → 访问 `http://localhost:8766/`（自动热刷新）。
- **语法校验**：`node --check js/recipes.js js/bespoke.js js/audio.js js/renderer3d.js js/app.js`
- **发布约束**：遵循 [agent/skills/game-local-dev-workflow/SKILL.md](../agent/skills/game-local-dev-workflow/SKILL.md) 与 [agent/skills/deploy-web-dual/SKILL.md](../agent/skills/deploy-web-dual/SKILL.md)，仅在用户明确指示时推送 GitHub Pages (`https://wayne529.github.io/cocktail-atelier/`) 并同步腾讯云 (`http://81.68.249.211/cocktail-atelier/`)。
