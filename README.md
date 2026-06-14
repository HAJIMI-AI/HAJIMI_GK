# 🐱 哈基米助手 - 子应用开发模版

基于 **React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Shadcn UI** 的哈基米助手子应用开发模版。

## ✨ 特性

- **现代技术栈** — React 19 + Vite 8 + TypeScript + Tailwind CSS 4
- **Shadcn UI 组件** — 开箱即用的高质量 UI 组件库
- **Claude 快速开发** — 通过 `claude.env` 配置，一键启动 Claude Code 辅助编码
- **热更新开发** — Vite HMR，修改即时生效
- **离线打包** — 构建产物可直接导入哈基米助手运行

## 📦 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

开发服务器默认运行在 `http://localhost:5173`，可通过浏览器直接访问进行开发调试。

## 🤖 Claude 快速开发

本项目配置了 Claude Code 辅助开发，让 AI 帮你快速实现功能。

### 配置 claude.env

编辑 `claude.env` 文件，填入你的 API 配置：

```env
# Claude Code 使用的 API 地址（兼容 OpenAI/DeepSeek 等接口）
ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic

# 你的 API Key
ANTHROPIC_API_KEY=sk-your-api-key-here
```

### 启动 Claude Code

```bash
npm run claude
```

### 快速接入哈基米助手功能

启动 Claude 后，直接告诉它：

> "阅读 HJM.md 文件，了解平台 API，帮我接入 XXX 功能"

Claude 会自动读取 `HJM.md`（哈基米助手平台 API 文档）并帮你编码实现：

- **Agent 调用** — 调用 AI 智能体执行任务
- **文件操作** — 读写应用目录文件
- **KV 存储** — 持久化应用数据
- **MQTT 通信** — 跨设备/跨进程通信
- **HTTP 代理** — 绕过 CORS 请求外部 API
- **更多能力** — 详见 [HJM.md](./HJM.md)

## 🔧 开发指南

### 目录结构

```
template/
├── src/                # 源码目录
│   ├── main.tsx        # 应用入口
│   ├── App.tsx         # 根组件
│   ├── components/     # UI 组件
│   └── lib/            # 工具函数
├── public/             # 静态资源（打包时一并复制到 dist）
│   └── icon.png        # 应用图标
├── hsq.config.json     # 哈基米助手应用配置
├── claude.env          # Claude Code 环境变量
├── HJM.md              # 哈基米助手平台 API 文档
├── index.html          # HTML 入口
└── vite.config.ts      # Vite 构建配置
```

### URL 运行模式

开发时直接通过 Vite 开发服务器运行：

```bash
npm run dev
```

在哈基米助手中：⚙️ → **应用管理** → **导入应用** → 选择 **远程** → 输入 `http://localhost:5173`

> 远程模式下哈基米助手会加载该 URL，适合开发调试阶段。

### 打包导入模式

构建生产版本：

```bash
npm run build
```

构建产物在 `dist/` 目录，包含：
- `index.html` — 应用入口
- `assets/` — JS/CSS 静态资源
- `hsq.config.json` — 应用配置（自动复制）
- `icon.png` — 应用图标（自动复制）

在哈基米助手中：⚙️ → **应用管理** → **导入应用** → 选择 **本地** → 选择 `dist/` 目录

> 本地模式下应用完全离线运行，无需网络。

## 🐛 开发者模式调试

哈基米助手内置开发者模式，方便子应用调试：

1. 打开哈基米助手 → ⚙️ **环境设置**
2. 开启 **开发者模式**
3. 开发者模式提供以下能力：
   - **DevTools** — 打开子应用窗口的 Chrome DevTools 进行调试
   - **热重载** — 修改代码后自动刷新应用
   - **日志查看** — 查看主进程和渲染进程日志
   - **API 调试** — 在控制台直接调用 `window.eventCenter` 测试平台 API

## 🔌 MQTT 通信模式

如果你想使用 MQTT 进行跨设备/跨进程通信，请参考：

👉 **[HAJIMI MQTT Test](https://github.com/HAJIMI-AI/HAJIMI_MQTT_TEST)** — 官方 MQTT 测试仓库，包含完整的 MQTT 连接、消息收发示例代码。

MQTT 模式启用后，子应用可通过 MQTT Broker 调用平台全部服务，无需 Electron IPC，适合：
- 硬件设备控制（语音采集 → MQTT → Agent 执行）
- 跨设备协同（手机/平板控制桌面应用）
- 独立进程通信（Python/Node.js 后端调用 AI 服务）

### 快速连接示例

```ts
// 子应用中通过 MQTT 调用 Agent
const result = await window.eventCenter.runAgentWithModel({
  agentName: 'claude',
  prompt: '帮我分析这段代码',
  allowTools: true
})
```

> 📚 更多 MQTT 用法详见 [HJM.md](./HJM.md) 中的「MQTT 远程通信模式」章节。

## 📄 应用配置

`hsq.config.json` 配置说明：

```json
{
  "appId": "my_app",           // 应用唯一标识
  "appName": "我的应用",        // 应用名称
  "appVersion": "1.0.0",       // 版本号
  "appDescription": "应用描述", // 应用描述
  "gitUrl": "https://...",     // Git 仓库地址
  "mode": "local"              // 运行模式：local | remote
}
```

## 🛠️ 技术栈

| 技术 | 版本 | 说明 |
|------|------|------|
| React | 19 | UI 框架 |
| Vite | 8 | 构建工具 |
| TypeScript | 6 | 类型系统 |
| Tailwind CSS | 4 | CSS 框架 |
| Shadcn UI | 4 | 组件库 |

## 📄 License

MIT
