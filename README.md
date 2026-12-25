# 桌面私人助理（desktop-assistant）

一个 Windows 桌面常驻效率小工具：**悬浮球 + 玻璃拟态面板 + 系统托盘后台运行**。用 **Electron + 原生 HTML/CSS/JS** 实现，无任何前端框架，代码直白、便于交给其他 AI（如 GPT）二次开发。

> 仓库地址：https://github.com/GMster9527/desktop-assistant

---

## 1. 功能与运行规则（完整软件）

| 模块 | 功能 |
|---|---|
| 统计 | 需求表格录入，分数按「项目类型分值 × 数量」自动计算，底部自动求和 |
| 文案 | 常用文案，点卡片即复制到剪贴板 |
| 网页 | 常用网页，点卡片用默认浏览器打开 |
| 备忘 | 随手记，带时间戳 |

**运行规则（重点，改代码别破坏这些）：**

- **常驻形态**：桌面悬浮球（可拖动、记忆位置、靠近屏幕边缘自动吸附）＋ 系统托盘。
- **后台运行**：点面板右上角 X、或悬浮球 hover 菜单里的「后台」，都是**隐藏到托盘**，不退出进程；只有托盘/右键菜单里的「退出」才真正 `app.quit()`。
- **悬浮球交互**：
  - 鼠标悬停约 260ms → 弹出纵向快捷菜单（统计/文案/网页/备忘/后台），移出自动收起。
  - 单击 → 展开面板；按住拖动 → 移动；右键 → 上下文菜单。
- **托盘**：单击展开面板；右键菜单（展开 / 隐藏 / 开机自启 / 退出）。
- **开机自启**：托盘菜单勾选，用 `app.setLoginItemSettings` 实现（仅打包后的 exe 生效）。
- **全局快捷键**：`Ctrl+Alt+A` 唤起/收起面板（`globalShortcut`）。
- **置顶**：悬浮球始终置顶（小球不挡路）；面板默认不置顶，右上角图钉可手动切换。

---

## 2. 技术栈

- Electron ^31.0.0，渲染层纯 HTML/CSS/JS，无框架、无构建步骤。
- 打包：electron-builder ^24.13.3（NSIS 安装包）。
- 数据：全部存在渲染进程 `localStorage`（个人数据不入库、不上传）。

---

## 3. 目录结构

```
desktop-assistant/
├─ main.js            # 主进程：窗口/托盘/hover菜单窗口控制/剪贴板/开网页/快捷键/开机自启
├─ preload.js         # 预加载：contextBridge 向页面暴露 window.api
├─ package.json       # 依赖、启动脚本、electron-builder 打包配置
├─ .gitignore
├─ assets/            # 图标（icon.png / icon-256.png 给 exe / tray.png 给托盘）
└─ renderer/
   ├─ index.html      # 界面结构（悬浮球 + hover菜单 + 面板 + 弹窗）
   ├─ styles.css      # 全部样式（玻璃拟态主题）
   └─ app.js          # 全部业务逻辑 + 悬浮球交互
```

---

## 4. 架构与 IPC 通道

- **主进程 `main.js`**：窗口管理（单实例锁、悬浮球 64×64 / 面板 760×800 两种形态切换）、系统托盘、全局快捷键、剪贴板、`shell.openExternal`。
- **预加载 `preload.js`**：通过 `contextBridge.exposeInMainWorld('api', …)` 暴露能力，渲染层只能通过 `window.api.*` 调系统能力。
- **渲染层 `app.js`**：悬浮球交互（hover 菜单、拖动判定、单击展开）、四个功能模块的渲染与增删改、localStorage 读写。

`window.api` 暴露的方法（对应 `main.js` 里的 `ipcMain`）：

| api 方法 | 主进程通道 | 说明 |
|---|---|---|
| copyText(text) | copy-text | 写剪贴板 |
| openUrl(url) | open-url | 默认浏览器打开 |
| hide() | window-hide | 隐藏到托盘（后台） |
| close() | window-close | 真正退出 |
| showPanel() | window-show-panel | 展开面板 |
| toggleMode() | window-toggle-mode | 球/面板切换 |
| toggleOnTop() | window-toggle-ontop | 置顶切换 |
| beginDrag()/endDrag()/getBallPos()/setBallPos() | ball-* | 悬浮球拖动与位置记忆 |
| openBallMenu()/closeBallMenu() | ball-menu-* | hover 菜单的窗口展开/收回 |
| ballContextMenu() | ball-context-menu | 右键菜单 |
| onModeChanged(cb) | mode-changed(send) | 主进程主动通知模式变化 |

---

## 5. 数据存储

`localStorage` key：

| key | 内容 |
|---|---|
| `stats.config` | 计分设置 `[{type, score}]` |
| `stats.rows` | 统计表格行 `{id,startDate,needShoot,doneDate,operator,type,quantity}` |
| `snippets` | 文案 `{id,title,content}` |
| `links` | 网页 `{id,name,url}` |
| `memos` | 备忘 `{id,title,content,time}` |
| `ball.pos` | 悬浮球位置 `[x,y]` |

**统计计分规则**：`分数 = 项目类型分值 × 数量`；默认分值：常规视频 0.65、宠物视频 2、活动视频 7.2，未列出的类型按 0；在「统计」页右上角「计分设置」可改。

---

## 6. 开发 / 运行

需要 Node.js ≥ 18。

```bash
npm install
npm start
```

> 国内网络加速：
> ```bash
> # Windows CMD
> set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
> npm install --registry=https://registry.npmmirror.com
> ```

---

## 7. 打包 exe

```bash
npx electron-builder --win nsis
```

**打包必看（踩过的坑）：**

- `package.json` 里 `build.win.signAndEditExecutable=false` 是为了规避 winCodeSign 符号链接权限错误，**不要删**。
- 建议先设置镜像与关闭签名自动发现（Windows PowerShell）：
  ```powershell
  $env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
  $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
  $env:CSC_IDENTITY_AUTO_DISCOVERY="false"
  ```
- 产物：`dist/桌面私人助理 Setup 0.1.0.exe`。
- 当前**未做代码签名**，用户首次运行可能弹 SmartScreen（点「更多信息→仍要运行」）。

---

## 8. 已知待优化点（可交给 GPT 的方向）

1. **数据导出/导入**：目前只有 localStorage，重装/换机会丢；可加 JSON 导入导出。
2. **全屏自动隐藏**：悬浮球在全屏游戏/视频时自动隐藏（需检测前台窗口是否全屏）。
3. **多显示器适配**：当前用 `screen.getPrimaryDisplay()`，多屏时位置计算可能不准。
4. **统计增强**：加「目标分数 / 还差多少条」之类的目标维度。
5. **自动更新**：接入 electron-updater。
6. **代码签名**：解决 SmartScreen 提示。
7. **悬浮球菜单可配置**：hover 菜单项目前写死，可做成可自定义。

---

## 9. 二次开发提示

- 改界面 → `renderer/index.html` + `styles.css`；改逻辑 → `renderer/app.js`。
- 新增系统能力 → 在 `main.js` 加 `ipcMain.handle`，在 `preload.js` 暴露，渲染层用 `window.api.*` 调用。
- 改窗口行为前先理解第 1 节的「运行规则」，尤其：点 X 是隐藏到托盘而非退出、悬浮球默认置顶/面板默认不置顶。
