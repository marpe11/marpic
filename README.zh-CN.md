# Marpic

**剪贴板管理器 + 截图工具**，支持 Windows、macOS 和 Linux。

![License](https://img.shields.io/badge/许可证-MIT-blue)
![Platforms](https://img.shields.io/badge/平台-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Version](https://img.shields.io/badge/版本-0.1.0-green)
![Electron](https://img.shields.io/badge/Electron-44-47848f?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)

**[Português](README.md)** | **[English](README.en.md)** | **中文**

---

二合一应用：你复制的所有内容都会保存到可搜索的历史记录中，你截取的每张截图也会自动进入同一个历史记录。灵感来自 [Pasta](https://apps.apple.com/app/pasta-clipboard-manager/id1438389787)（剪贴板）和 [Lightshot](https://app.prntscr.com/)（截图），以自由开源的方式重新构建。

![Marpic 历史记录](docs/screenshots/history.png)

## 为什么选择 Marpic？

- **按下 Print → 保存 → 随时找回。** 复制的截图会立即成为剪贴板历史记录中的一条。再也不用在文件夹里寻找丢失的文件。
- **面板跟随光标。** `Ctrl+Alt+V` 在你正在工作的位置打开历史记录；按 `Enter` 直接粘贴回之前的应用。
- **完整的截图编辑器。** 选区实时显示尺寸，支持箭头、矩形、马克笔、文字、模糊——Lightshot 风格。
- **Code Shot（代码截图）。** 将选区嵌入 macOS 风格的窗口，配上渐变背景（ray.so/carbon 美学）——分享代码的完美选择。
- **本地优先，注重隐私。** 所有数据保存在本机 SQLite 中。无账号、无同步、无遥测。

## 功能特性

### 📋 剪贴板

- 自动记录所有复制的内容：**文本、URL、电子邮件、颜色、图片、截图和文件**
- **按日期分组的网格**（今天/昨天/日期），侧边栏可按**来源应用**、**类型**、**收藏**和自定义**合集**筛选
- **搜索**支持内容、应用、类型和窗口标题——还支持同义词（`photo` 可找到图片，`password` 可找到密码）
- **密码模糊化**：自动识别密码管理器，内容默认打码，按住 `Alt` 才显示
- `空格` 预览，右键菜单（复制、复制为纯文本、粘贴、打开、在文件夹中显示、删除），**删除可撤销/重做**
- 系统托盘图标支持暂停捕获、清空历史，并在每个操作旁显示快捷键

### 📸 截图

- **每个显示器**独立的全屏覆盖层，带淡入动画，选中区域保持全亮度
- 选区带**实时尺寸标签**（`560×360`），支持 8 个区域移动/调整大小，双击 = 全屏，方向键移动 1px，`Shift+方向键` 调整大小
- 工具：**铅笔、直线、箭头、椭圆、矩形、马克笔、文字、模糊和取色器**（滚轮或 `Ctrl +/-` 调整粗细）
- 操作：**保存** PNG、**复制**（同时进入剪贴板*和*历史记录）、**打印** 和 **Code Shot**

![截图编辑器](docs/screenshots/overlay.png)

### 🪟 窗口截图（Window Shot）

`Alt+PrintScreen` 打开一个选择器，显示**所有打开窗口的实时缩略图**——选择一个即可以完整分辨率捕获，并在编辑器中预先选中。

![窗口截图](docs/screenshots/winshot.png)

### ⚙️ 偏好设置

**开机自启**（macOS 登录项 / Windows Run 注册表项）、可重新配置的快捷键（点击后按下新组合即可录制）、按数量限制历史记录，更多功能即将推出。

![偏好设置](docs/screenshots/settings.png)

## 快捷键

| 快捷键 (Windows/Linux) | 快捷键 (macOS) | 功能 |
|---|---|---|
| `Ctrl+Alt+V` | `⌘⌥V` | 显示/隐藏历史记录面板 |
| `PrintScreen` | `⌘⇧9` | 截图（选区覆盖层） |
| `Alt+PrintScreen` | `⌘⇧8` | 窗口截图（Window Shot） |
| `Ctrl+1–9` | `⌘1–9` | 复制对应位置的条目（面板内） |
| `Ctrl+F` | `⌘F` | 搜索 |
| `Ctrl+L` | `⌘L` | 收藏条目 |
| `Ctrl+Backspace` | `⌘⌫` | 删除条目 |
| `空格` | `空格` | 预览条目 |
| `Enter` | `Enter` | 默认操作（复制/粘贴） |
| `Esc` | `Esc` | 关闭面板 / 取消截图 |

所有全局快捷键都可以在偏好设置中重新配置。

## 安装

从 [**Releases**](https://github.com/marpe11/marpic/releases) 页面下载安装包：

| 平台 | 文件 |
|---|---|
| Windows | `Marpic Setup x.y.z.exe`（x64 和 arm64） |
| macOS | `.dmg` |
| Linux | `.AppImage` / `.deb` |

或者从源码自行构建：

```bash
npm install
npm run dist   # 安装包输出到 dist/
```

## 开发

```bash
npm install        # 安装依赖（含 better-sqlite3 重新编译）
npm run dev        # electron-vite 开发模式，支持热重载
npm run typecheck  # 类型检查（node + web）
npm run build      # 生产构建到 out/
npm run dist       # 使用 electron-builder 打包到 dist/
```

### 技术栈

| 层次 | 选择 |
|---|---|
| 框架 | Electron + electron-vite + TypeScript |
| UI | React 18，自定义 CSS（深色，Pasta 风格） |
| 持久化 | better-sqlite3（WAL）+ 磁盘 blob 存储 |
| 屏幕捕获 | `desktopCapturer`（三大平台原生支持） |
| 打包分发 | electron-builder（NSIS / dmg / AppImage） |

### 项目结构

```
marpic/
├── docs/                  # 产品规格（SPEC.md）+ 逆向工程文档
├── src/
│   ├── main/              # 主进程（Node）
│   │   ├── clipboard/     # 监听器、分类器、过滤器
│   │   ├── storage/       # SQLite、blob、数据库迁移
│   │   ├── screenshot/    # 截图、每显示器覆盖层、窗口截图
│   │   ├── windows/       # 主窗口、覆盖层、设置
│   │   ├── tray.ts        # 系统托盘图标
│   │   └── shortcuts.ts   # 全局快捷键
│   ├── preload/           # IPC 桥接（window.marpic）
│   └── renderer/
│       ├── history/       # 历史记录面板（React）
│       ├── overlay/       # 截图编辑器（React）
│       ├── winshot/       # 窗口选择器（React）
│       └── settings/      # 偏好设置（React）
└── scripts/               # 端到端探针和截图生成脚本
```

本 README 中的截图可通过以下脚本复现生成（无需使用真实屏幕）：

```bash
npx electron scripts/readme-shots-history.js
npx electron scripts/readme-shots-overlay.js
```

## 路线图（第二阶段）

- 上传到自托管图床 + URL 分享
- Google 反向图片搜索
- 多设备间可选同步

## 许可证

[MIT](LICENSE)
