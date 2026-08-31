# User Instruction Memory

This file records user instructions, preferences, and teachings for reference in future interactions.

## Format

### User Instruction Entry
User instruction entries should follow this format:

[User Instruction Summary]
- Date: [YYYY-MM-DD]
- Context: [Mentioned scenario or time]
- Instructions:
  - [Content of user teaching or instruction, described line by line]

### Project Knowledge Entry
Entries discovered by the Agent during task execution should follow this format:

[Project Knowledge Summary]
- Date: [YYYY-MM-DD]
- Context: Discovered by Agent while performing [specific task description]
- Category: [Operations & Deployment|Build Methods|Testing Methods|Troubleshooting & Debugging|Workflow & Collaboration|Environment Configuration]
- Instructions:
  - [Specific knowledge points, described line by line]

## Deduplication Strategy
- Before adding a new entry, check for similar or identical instructions.
- If a duplicate is found, skip the new entry or merge it with the existing one.
- When merging, update the context or date information.

## Entries

[Project Knowledge Summary]
- Date: 2026-08-31
- Context: Agent 初始化 VULNGRID 前端项目（frontend/ 目录）
- Category: Operations & Deployment
- Instructions:
  - 该项目为纯前端项目（React 19 + Vite 6 + Tailwind CSS 4），无后端，全部数据来自 src/data/mock.ts 的 Mock 数据
  - 开发服务器：在 frontend/ 目录执行 npm run dev，端口 5173，vite.config.ts 已配置 allowedHosts 与 /api 无关的纯静态预览
  - 构建验证：cd /workspace/frontend && npm run build（tsc -b + vite build，严格 TS，未使用导入会报错）
  - 深浅主题通过 html 根元素 class（dark/light）+ CSS 变量切换，用户选择持久化在 localStorage 的 vg-theme 键

[Project Knowledge Summary]
- Date: 2026-08-31
- Context: 修复「组件库页面点开没有内容」bug（React 19 StrictMode + framer-motion 冻结问题）
- Category: Troubleshooting & Debugging
- Instructions:
  - 动效规范：所有"必须出现"的 UI（页面切换、Modal、Drawer、Toast、搜索浮层、图标切换）一律用纯 CSS 关键帧动画（src/index.css 中的 animate-* token）；关闭即卸载，不做退出动画
  - framer-motion 仅用于非关键路径：Segmented layoutId、卡片 hover/layout、行级 stagger 入场（initial+animate 模式，配 isAnimationActive={false} 的 recharts）
  - 已知坑：React 19 StrictMode 下 AnimatePresence mode="wait" 会把路由切换后的新页面冻结在 opacity:0；recharts 默认挂载动画会造成主线程饥饿
  - 无头测试教训：getComputedStyle 的 opacity 在节流无头浏览器下有假象，以截图为最终判据；测试脚本在 /tmp/opencode/*.mjs（playwright-core + chromium-headless-shell）
