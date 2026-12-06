# One-Stroke Smash · 一笔造物：物理拆迁队（v2.0 二十关 iOS 品质版）

东方文房美学 2D 物理益智游戏。在竖屏宣纸画布上方的落墨区里一笔成形，松手后墨水化为有质量的刚体下落，借助杠杆、琉璃、弹力竹垫、钟摆、风车、断绳、冰道与爆竹，将所有朱砂目标球击碎或清出画面。

## 核心特色

- **竖屏单手 iOS 体验**：`540×960` 竖屏画布，完整适配刘海/灵动岛与底部安全区（`viewport-fit=cover`、`env(safe-area-inset-*)`），支持触觉反馈（Capacitor Taptic Engine）与 60Hz/120Hz ProMotion 确定性物理步进。
- **9 大物理元件**：原木、青石、脆性琉璃、弹力竹垫、黄铜枢轴（跷跷板/风车/钟摆/活板门）、可切断麻绳、低摩擦冰道、连锁爆竹桶、禁碎青玉（保护目标）。
- **4 大主题章节 · 20 道匠心关卡**：
  - **第一章 · 启墨工坊（Lv 1–5）**：落墨破门、巧借千斤、骨牌连环、掀瓦破檐、三层危楼
  - **第二章 · 琉璃机巧（Lv 6–10）**：破镜穿心、竹簧飞渡、一箭双雕、连环弹道、琉璃宝塔
  - **第三章 · 悬钟古阁（Lv 11–15）**：撞钟撼柱、十字风车、断绳坠石、暗门机关、古阁连环
  - **第四章 · 匠心试炼（Lv 16–20）**：惊雷初响、冰道滑石、隔山打牛、护玉拆楼、一笔惊鸿
- **完整系统与手感打磨**：
  - 3 阶渐进提示（文字思路 → 关键落点 → 动画虚线示范笔迹）
  - 带 2★/3★ 刻度线的墨水条、落墨重心准星预览、打击顿帧与最后一击慢动作
  - 零等待「立即重来」、本地存档（最高星数 / 最佳剩余墨水 / 偏好设置）
  - 零外部音频依赖：分材质程序化拟音 + 可开关东方五声音阶氛围雅乐

## 本地开发与校验

```bash
npm install
npm run verify:levels   # 无头确定性物理验算：校验全部 20 关 3 秒静态稳定 + 3 星通关
npm run dev             # 启动本地开发服务 http://127.0.0.1:5173
npm run build           # TypeScript 类型检查 + 生产构建
```

## iOS 原生工程构建与上架（Capacitor）

项目已内置 `capacitor.config.ts` 及原生插件适配（`@capacitor/haptics`、`@capacitor/status-bar`、`@capacitor/screen-orientation`）。

在 macOS（已安装 Xcode 与 CocoaPods / SPM）下执行：

```bash
npm install
npm run build
npx cap add ios         # 首次生成 ios/ Xcode 工程（若尚未生成）
npm run cap:sync        # 同步最新构建与原生插件
npx cap open ios        # 在 Xcode 中打开，配置签名后真机运行或 Archive 提审 App Store
```

也可直接在 iPhone Safari 打开网页后点击「分享 → 添加到主屏幕」体验全屏 PWA 模式。
