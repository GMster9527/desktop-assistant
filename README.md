# 桌面私人助理（desktop-assistant）

一个常驻桌面置顶的私人助理小工具，用 **Electron + 原生 HTML/CSS/JS** 实现，无前端框架，代码简单、便于二次开发。

## 功能一览

| 标签页 | 功能 |
|---|---|
| 统计 | 需求表格录入，分数按「项目类型分值 × 数量」自动计算，底部自动求和 |
| 文案 | 常用文案，点卡片即复制到剪贴板 |
| 网页 | 常用网页，点卡片用默认浏览器打开 |
| 备忘 | 随手记，带时间戳 |

## 运行方式

需要本机已安装 Node.js（≥ 18）。

```bash
# 1. 安装依赖
npm install

# 2. 启动
npm start
```

> 国内安装 Electron 慢时，可先执行（Windows CMD）：
> `set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`
> 再执行 `npm install --registry=https://registry.npmmirror.com`

## 目录结构

```
desktop-assistant/
├─ main.js            # Electron 主进程：窗口、置顶、剪贴板、打开网页、窗口控制
├─ preload.js         # 预加载：向页面安全暴露 window.api
├─ package.json       # 依赖与启动脚本
├─ .gitignore
└─ renderer/
   ├─ index.html      # 界面结构
   ├─ styles.css      # 界面样式
   └─ app.js          # 全部业务逻辑
```

## 数据存储

所有数据存在 Electron 的 `localStorage` 里（重启不丢失），按模块分 key：

| key | 内容 |
|---|---|
| `stats.config` | 统计的项目类型与分值（数组 `{type, score}`） |
| `stats.rows`   | 统计表格行数据 |
| `snippets`     | 常用文案 `{id, title, content}` |
| `links`        | 常用网页 `{id, name, url}` |
| `memos`        | 备忘 `{id, title, content, time}` |

## 统计计分规则

- 公式：`分数 = 项目类型分值 × 数量`
- 默认分值（可在软件「统计」页右上角「计分设置」里修改）：

| 项目类型 | 分值 |
|---|---|
| 常规视频 | 0.65 |
| 宠物视频 | 2 |
| 活动视频 | 7.2 |

- 未列出的项目类型按 0 计算。

## 二次开发提示（给 AI / 开发者）

- 界面改 `renderer/index.html` + `renderer/styles.css`；逻辑全在 `renderer/app.js`。
- 系统能力（复制、开网页、窗口控制）通过 `window.api` 调用，定义在 `preload.js` / `main.js`。
- 新增功能：在 `index.html` 加一个标签页 `section` + 在 `app.js` 里写渲染/交互逻辑即可，数据照上面的 key 存 localStorage。

## 当前行为与后续计划

- 窗口默认常驻置顶、无边框，可拖动标题栏移动；「—」最小化，「×」退出程序。
- 后续可加：系统托盘常驻、打包成 exe、数据导出/导入、更多统计维度。
