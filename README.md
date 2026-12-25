# 桌面私人助理 · 0.3.1

Windows 桌面悬浮球，使用 Electron 31 和原生 HTML、CSS、JavaScript。包含月度需求统计、常用文案、常用网页、随手备忘和中英翻译。运行桌面版无需额外构建前端。

## 使用百度中英实时翻译

1. 在[百度翻译开放平台](https://fanyi-api.baidu.com/access/0)开通「通用文本翻译」，到[管理控制台](https://fanyi-api.baidu.com/manage/developer)查看该服务的 APP ID 和密钥。
2. 进入桌面版「中英翻译 → 百度设置」，填入 APP ID 和密钥，选择「保存并启用」。这会启用联网自动翻译，包括输入框中的现有原文。用量以[百度账户和服务计费规则](https://fanyi-api.baidu.com/product/112)为准。
3. 输入或粘贴文本，停笔约 400 毫秒后自动翻译。简体中文和英语自动识别，拼音选词期间不会发送候选内容。交换键会用译文进行反向翻译，「恢复自动识别」或清空原文可退出手动方向。
4. 关闭「百度实时翻译」开关即可切回本地模式。可在「百度设置」清除本机配置。请勿在联网模式输入敏感信息。

桌面端在主进程通过 HTTPS POST 调用[百度通用文本翻译 API](https://fanyi-api.baidu.com/product/113)。单次输入最多 1000 个字符。连续输入会撤销旧任务并忽略过期响应，实际联网请求之间至少间隔 1050 毫秒。清空、切换功能或收起面板时会取消正在等待的任务。已发出的请求可能已计入用量。

密钥保存在 Electron 的 `userData` 目录，文件名为 `baidu-translate.bin`。系统支持加密时使用 `safeStorage` 加密保存，否则仅在当前会话保留。密钥不写入网页存储、源码或 JSON 备份。换电脑后需要重新配置。浏览器预览仅提供本地自动翻译，不能填写密钥。

## 在另一台电脑上继续开发

安装 Git 和 Node.js（18 或更高版本，含 npm），打开 PowerShell。

```powershell
git clone https://github.com/GMster9527/desktop-assistant.git
cd desktop-assistant
npm ci
npm start
```

已有仓库时，先运行 `git status`，妥善保存本机改动后，在 `main` 执行 `git pull --ff-only`。依赖由 `package-lock.json` 锁定。启动前在托盘退出旧进程，避免单实例机制唤起旧版。

**换机时单独迁移数据。** Git 只同步项目代码。要带走需求、文案、链接和备忘，在原设备点击面板右上角的数据库图标，选择「导出备份」。将 JSON 私下转到新电脑，在「数据备份」中选择「导入备份」。导入会覆盖目标设备的业务数据，请先备份目标设备原有内容。不要将备份文件放进公开仓库。

### 预览与验证

| 命令 | 用途 |
| --- | --- |
| `npm start` | 运行 Electron 桌面程序 |
| `npm run preview` | 用 Node.js 生成独立的 `dist/preview.html`，双击即可试用 |
| `npm run test:translation` | 通过 Node.js 测试签名、模拟响应、限速、取消、配置和实时输入，无需真实密钥 |
| `npm test` | 在临时用户目录中运行 Electron 交互测试，需要图形桌面 |
| `npm run dist` | 在 Windows 上用 electron-builder 生成 NSIS 安装程序 |

浏览器预览可在地址末尾加 `#corner` 查看边角菜单，加 `#stats` 直达需求统计，加 `#styles` 进入样式选择页，加 `#translate` 试用本地自动翻译。预览有示例数据，悬浮球和托盘行为在页面内模拟。预览中的需求数据保存在当前浏览器，其他模块是临时演示。桌面版不预填示例，正常使用本机存储。

安装包默认输出到 `dist/`。保留 `build.win.signAndEditExecutable=false` 和现有 `appId`。当前未配置 Windows 签名。测试脚本会模拟托盘点击和全局快捷键触发，真机验收时请另查任务栏、置顶、跨屏拖动和开机自启。

## 窗口与操作规则

- 黑洞悬浮球默认置顶，原生窗口 64 × 64。按住拖动，松手后贴边并记住位置。鼠标悬停展开六个入口，靠边用半圆，靠角用单层等距圆弧。球心固定，选中图标轻微放大并显示名称。方向键可展开和切换，回车选择，Esc 收起。
- 单击悬浮球打开面板。面板窗口最大 936 × 838，按所在屏幕工作区缩小，默认不置顶，图钉可临时切换置顶。面板右上角 X 和减号都收回悬浮球，保留后台进程。
- 要连球一起隐藏，请使用「隐藏到托盘」或 Alt+F4。单击托盘恢复面板，托盘和悬浮球的右键菜单提供开机自启与退出。只有主动退出才结束应用。
- Ctrl+Alt+A 展开或收起面板。统计和收藏页用 Ctrl+N 新建、Ctrl+F 查找。弹窗中 Ctrl+Enter 提交、Esc 取消。

## 功能和计分

- **需求明细**按开始日期归月。新增时自动生成可编辑的 `YYMM-序号`。日期控件支持选月、今天与清空。跨月修改开始日期会移动记录，保留原编号。旧记录无开始日期时优先使用已保存月份，其次使用完成日期，最后使用迁移当月。
- 每月目标默认 **100 分**，点击分数旁的目标可单独修改。得分为项目类型分值乘以数量。默认常规视频 0.65、宠物视频 2、活动视频 7.2，未匹配类型计 0 分。未填完成日期的行也计分。搜索只筛选明细，不影响合计。底部按所选项目的分值向上取整估算剩余条数。
- 「计分设置」调整后会按新分值重算历史月份。删除或改名不会改写旧记录上的类型。预设运营名单跨月共用，改名或移除人员不会删除历史姓名。首次升级时从旧记录提取去重后的运营名单。
- 「换样式」按当前进度预览日出登峰、星际漫游、灯塔航线、樱花列车、极光仪表和猫咪手账。换样式只改变显示。达到目标时标记停在终点，真实得分和超过 100% 的达成率继续累加。
- 点击文案复制，点击网页使用默认浏览器打开 HTTP(S) 地址，点击备忘编辑。三类卡片支持搜索、置顶和删除确认。
- 中英翻译默认在本机查询短语库。支持内置翻译能力的环境也可使用本机语言包。启用百度后，原文直接交给百度翻译，不会切换到其他联网服务。

## 代码导航

| 文件 | 修改内容 |
| --- | --- |
| `main.js` | 单实例、窗口、跨屏定位、拖动吸附、系统托盘、快捷键和开机自启 |
| `preload.js` | 通过 contextBridge 暴露 `window.api`，渲染进程不启用 Node.js |
| `renderer/index.html`、`renderer/styles.css` | 面板结构、响应式布局、深浅色和主题样式 |
| `renderer/app.js` | `orbitLayout` 菜单位置、`fly` 弹出动效、页面切换、弹窗及数据读写 |
| `renderer/icons.js`、`renderer/symbols.js`、`assets/` | 工具栏图标、悬浮功能图标、黑洞与应用图像 |
| `renderer/stats.js`、`renderer/calendar.js` | 编号、月份、录入、计分、运营名单和日历 |
| `renderer/card-art.js`、`renderer/progress.js` | 六幅 SVG 插画、进度路径、动画、达标效果和样式选择 |
| `renderer/collections.js`、`renderer/backup.js` | 文案、网页、备忘和 JSON 导入导出、校验与回滚 |
| `baidu.js`、`baidu-settings.js` | 百度通用文本翻译请求、限速、响应解析和本机凭据存储 |
| `renderer/translate.js`、`renderer/engine.js`、`renderer/phrases.js` | 翻译界面、引擎和短语库 |
| `scripts/`、`tests/smoke.cjs` | HTML 预览生成脚本及 Electron 冒烟测试 |

扩充卡片时，在 `card-art.js` 添加 538 × 190 的静态插画，保留一条带 `id="route"` 的路径。再在 `progress.js` 的 `journeys` 注册同名主题和移动标记，并更新 `tests/smoke.cjs` 的预期数量。预览复用桌面渲染代码，修改源码后重新生成即可。

## IPC 通道

| window.api | 主进程通道 | 用途 |
| --- | --- | --- |
| `getBaiduStatus` / `saveBaiduSettings` / `clearBaiduSettings` | `baidu-status` / `baidu-save` / `baidu-clear` | 读取状态及保存、清除配置，状态不返回密钥 |
| `translateBaidu` / `cancelBaidu` | `baidu-translate` / `baidu-cancel` | 发起或取消指定编号的翻译任务 |
| `copyText` / `openUrl` | `copy-text` / `open-url` | 剪贴板、默认浏览器 |
| `showPanel` / `toggleMode` | `window-show-panel` / `window-toggle-mode` | 展开面板、切换悬浮球 |
| `toggleOnTop` | `window-toggle-ontop` | 面板置顶 |
| `hide` / `minimize` / `close` | `window-hide` / `window-minimize` / `window-close` | 隐藏、最小化、退出接口，面板 X 使用 `toggleMode` |
| `beginDrag` / `endDrag` | `ball-begin-drag` / `ball-end-drag` | 开始及结束拖动 |
| `getBallPos` / `setBallPos` | `ball-get-pos` / `ball-set-pos` | 获取和恢复屏幕坐标 |
| `openBallMenu` / `closeBallMenu` | `ball-menu-open` / `ball-menu-close` | 扩展与收回透明窗口 |
| `ballContextMenu` | `ball-context-menu` | 打开右键菜单 |
| `onModeChanged` / `onBallMenuLayout` | `mode-changed` / `ball-menu-layout` | 接收形态及球心偏移、菜单大小通知 |

## 存储与兼容性

桌面版使用本机 `localStorage`，继续使用原应用名称与数据键。开发版、安装版、浏览器可能使用独立的数据目录。

| 键 | 内容 |
| --- | --- |
| `stats.rows` | 需求行，新增 `requestNo`、`month`，保留原有字段及 ID |
| `stats.config`、`stats.estimate` | 类型分值和剩余条数估算类型 |
| `stats.goals`、`stats.operators` | 按 `YYYY-MM` 存储的目标和运营名单 |
| `stats.goal` | 旧版兼容字段，当前目标按 `stats.goals` 读取 |
| `snippets`、`links`、`memos` | 文案、网页和备忘，支持 `pinned` |
| `translate.online` | 是否启用百度实时翻译，仅保存开关状态 |
| `stats.scene`、`theme`、`ball.pos` | 进度卡样式、深浅模式和悬浮球位置，仅保存于当前设备 |

备份为明文 JSON，包含业务数据，不含主题、窗口位置和翻译内容。导入时校验字段和地址，确认后覆盖。写入出错时尝试回滚。`node_modules/`、`dist/`、`data/` 与应用生成的根目录备份文件已列入 `.gitignore`。
