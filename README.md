# <img src="electron/assets/brand.png" width="40" alt=""> OneApp

多功能开发工具桌面应用，集成个人网址导航、统一编辑器（Markdown / HTML 自动识别）、数据工具（JSON / YAML / CSV / SQL / XML / JSONPath）、文本对比、文本处理、生成器（含二维码）、时间与 Cron、正则测试、编码工具合集、Agent 研讨室和应用级更新检查。

## 界面预览

| 统一编辑器 | 数据工具 |
|------------|-----------|
| ![统一编辑器](docs/screenshots/editor.png) | ![数据工具](docs/screenshots/json.png) |

| 文本对比 | 时间工具 |
|----------|----------|
| ![文本对比](docs/screenshots/diff.png) | ![时间工具](docs/screenshots/time.png) |

| 正则测试器 | 网址导航 |
|------------|----------|
| ![正则测试器](docs/screenshots/regex.png) | ![网址导航](docs/screenshots/portal.png) |

## 功能特性

### 工作台导航
- 顶部以「导航 / 编辑器 / 数据 / 文本 / 编码 / 时间 / 生成 / 研讨室」八类任务组织入口，设置、搜索与主题按钮独立
- 第二行直达具体工具（如 JSON/YAML/CSV、Base64/URL/JWT），编辑器、研讨室和设置直接进入内容；`Cmd/Ctrl+K` 可搜索工具与操作
- 数字直达、`Ctrl+Tab` / `Ctrl+Shift+Tab` 与分组最近工具记忆保持同步，返回分组可继续上次工作

### 网址导航
- 首次进入提供搜索、视频、新闻、社区、开发、设计协作 6 类公开网站。示例可以编辑和删除，已保存的个人目录优先，清空后不会重新填入。
- 按 `Cmd/Ctrl+Shift+L` 打开导航，点击「设为启动页」后下次启动直接进入。默认仍打开编辑器。
- 点击「添加网站」，填写名称和网址，可选择分类或输入新分类。点击网站名称在系统默认浏览器打开主页，点击铅笔可以修改或删除。
- 点击卡片下方「+ 二级菜单」或数字按钮添加、编辑、排序和删除子链接，前两项直接显示在卡片上。点星标加入常用，在「整理」中调整顺序。
- 按 `/` 搜索站点、域名或子菜单，回车打开首项。在其他工具内也可使用 `Cmd/Ctrl+K` 搜索网址。
- 目录仅保存在本机，首用提供可删除的公开示例。「导出」可保存 JSON 备份，「导入」预览后确认替换整个目录。文件为明文，包含完整网址，请妥善保管。
- 默认补全 HTTPS，也允许显式填写 HTTP。拒绝其他协议和带有账号密码的地址，不向站点请求图标。

### 编辑器（Markdown / HTML）
- 按文件后缀自动识别类型：`.md` 使用 Markdown 预览（支持 GFM，双向滚动同步），`.html`/`.htm` 使用 iframe 沙箱实时预览（脚本/样式隔离）
- 文件管理：新建（Markdown / HTML 各有模板）、打开、保存、另存为、静态导出（Markdown → HTML / PDF）；写入失败或取消保留稿件，匿名替换与关闭检查全部未保存文件
- **目录树浏览**：侧边栏内像文件管理器一样浏览子目录、切换目录根、直接点开文件；缩进与展开文件夹图标清晰表达层级
- **系统文件对话框**：可打开工作目录外的任意 `.md` / `.html` / `.htm` 文件
- 编辑器行号随字号和换行对齐，可分别隐藏文件列表、编辑器或预览区；分隔条支持拖动、方向键调节与 Home 重置，HTML 默认不换行
- 文件列表、编辑区和预览区是可并存的独立面板；新建与 Markdown 导出使用支持完整键盘操作的上下文菜单

### 数据工具
- 每种格式都可以在空白页点击「运行示例」，查看输入和处理结果
- JSON 格式化（美化）
- JSON 压缩（最小化）
- JSON 验证（语法检查，定位错误行/列）
- JSON 反转义处理
- JSONPath 查询，展示匹配数量、结果路径和值摘要，并输出完整匹配结果 JSON
- JSON → YAML 转换，输出易读的 block-style YAML
- YAML → JSON 转换，输出格式化 JSON
- YAML 单文档校验，多文档输入会明确提示暂不支持
- CSV → JSON 转换，按表头输出对象数组
- JSON → CSV 转换，支持对象数组字段并集
- CSV 表格预览，只读展示二维表并支持横向滚动
- SQL 格式化与压缩
- XML 格式化、压缩与明显结构错误提示
- 语法高亮显示

### 文本对比
- 并排对比模式：左右对照显示差异
- 统一对比模式：类似 git diff 格式
- 差异统计：新增、删除、修改行数
- 支持水平/垂直滚动同步
- 对比后可返回编辑并保留两侧内容，支持单侧清空后继续下一轮对比

### 文本处理
- 文本统计：字符数、字数、行数、非空行数、UTF-8 字节数
- 大小写与命名风格转换：大写、小写、首字母大写、camelCase、PascalCase、snake_case、kebab-case
- 按行排序：A-Z / Z-A
- 按行去重：保留首次出现顺序，并展示原始行数、保留行数和移除行数
- 纯前端离线处理，结果支持一键复制

### 生成器
- UUID v4：支持单个和批量生成，批量结果每行一个
- 随机密码：支持长度、大小写、数字、符号、排除易混字符
- Lorem 占位文本：支持按词、句、段生成
- 二维码：输入文本或 URL 生成 PNG 预览，支持尺寸、纠错级别、下载和复制 PNG
- 纯前端离线生成，结果支持一键复制
- UUID、密码与 Lorem 的上次成果在修改配置后仍可复制；二维码变更后需重新生成，结果注明实际原文与配置

### 时间工具
- 「时间转换 / 时间加减 / 时间差 / Cron / 多时区」共享本地时钟和 Unix 时间戳，可切换秒、毫秒并复制。切换工具保留会话草稿。
- **时间加减**默认跟随当前时间，也可手填或选择起点。年、月、日、时、分、秒初始均为 0，可直接填写或选择「2天23小时」等快捷时长。点击「减」倒推，「清零」将六项恢复为 0，「用作起点」继续推算。
- **推算顺序** 先合并年月，目标月份没有对应日期时取月末，再加减日、时、分、秒。例如 2024 年 1 月 31 日加 1 个月得到 2 月 29 日，再加 1 天得到 3 月 1 日。1 天为 24 小时，跨夏令时的本地钟点可能变化。
- **快捷推算** 可将 `2天23小时` 或 `2d 23h` 粘贴到任一时长框，或按 `Cmd/Ctrl+K` 输入 `+1年2个月`、`当前时间+2天23小时` 或 `-90m` 后回车。缩写中 `y` 表示年、`mo` 表示月、`m` 表示分钟。点击「撤销」恢复上次推算。
- **时间差** 显示结束时间减去开始时间的结果。可交换起止时间，复制总秒数、总分钟或总小时。分钟和小时最多保留六位小数。
- 时间戳转日期（支持秒/毫秒，多种输出格式）
- 日期转时间戳（同时输出秒和毫秒）
- Cron 表达式解释器：支持标准 5 位 Cron，首次进入即展示合法默认表达式的可读解释和未来 5 次本地时间执行点
- 多时区对照表：预置常用城市，可添加/移除并显示今天/明天/昨天日期差异
- 一键复制结果

### 正则测试器
- 结构化输入 `/ pattern / flags`，flags（g/i/m/s/u/y）可点击切换
- 实时匹配：编辑 pattern 或测试文本即时刷新结果
- 测试文本「编辑 / 高亮预览」分栏，匹配片段染色，多个捕获组用不同颜色
- 匹配结果列表（序号、位置、匹配值、各捕获组值），与预览高亮双向 hover 联动
- 输入变化后立即隐藏旧快照的高亮和结果；结果区高度支持拖动、上下方向键调整与恢复默认
- 右侧速查抽屉：常用模式（邮箱/URL/IP…点击填入）、语法元字符（点击插入光标处）、flags 说明
- 正则匹配在 Web Worker 中执行并设超时兜底，灾难性回溯也不会冻结界面

### 编码工具合集
页面内工具栏切换 6 个子工具，纯前端离线、零数据外传：
- **Base64**：文本 ⇄ Base64，正确支持中文 / emoji（UTF-8）
- **URL**：文本 ⇄ URL 编码（`encodeURIComponent`）
- **JWT**：解码展示 Header / Payload / Signature 三段，`exp` / `iat` / `nbf` 附人类可读时间（不验签）
- **Hash**：一次性输出 MD5 / SHA-1 / SHA-256 / SHA-512（hex 小写）
- **进制**：Dec / Hex / Oct / Bin 四框联动，基于 BigInt 支持大整数
- **Unicode**：文本 ⇄ 转义，格式三选一（`\u` / `\u{}` / HTML 实体），正确处理 emoji

### Agent 研讨室
- 让多个本地 AI 编码 agent（V1 支持 **Codex** 与 **ClaudeCode**）在**只读**模式下独立审视所选本地仓库，再交叉评审、由主持 agent 汇总出实现方案
- 固定流程：第一轮独立提案 → 第二轮交叉评审（单 agent 时为自我评审，仅第一轮成功的 agent 进入第二轮）→ 主持 agent 最终汇总
- 前端按「准备 → 运行 → 结果」三阶段组织：准备阶段聚焦配置与启动，运行阶段聚焦进度和时间线，结果阶段集中历史记录、导出与新研讨入口
- **只读安全多重保障**：以 Codex 内核级只读沙箱、ClaudeCode plan 模式 + 只读工具白名单为主防线；每阶段 `git status` 快照比对为咨询式二次防线，发现工作区变化仅提示、不中断
- **输出安全渲染**：Agent 输出经 DOMPurify 消毒后再展示，剥离脚本 / 事件属性 / `javascript:` 链接
- 自动检测 CLI 安装与登录态，仅「就绪」agent 可参与；研讨记录可恢复查看，左侧进度 chip 可快速定位对应消息，并可导出为 Markdown
- **网络 / 代理**：可为研讨调用配置全局代理（启用开关 / 代理 URL / 可选 `ALL_PROXY`），解决 Dock 启动时主进程不继承终端代理变量的问题；关闭时清理继承的代理变量。另提供按需「测试连接」，用与正式研讨相同的代理注入执行最小实调验证连通（不消耗于自动检测、不写入研讨记录）
- 开始前提示预计调用次数与首次成本（会真实调用本地 CLI、消耗对应服务用量）
- 连接测试与正式研讨双向互斥；关闭/退出时可取消，或停止并等待子进程清理后关闭
- 平台：目前仅 **macOS / Linux** 可用，Windows 暂显示「暂不支持」

### 设置与更新
- 设置页按常用设置、最近文件、快捷键和关于分区，展示当前版本、构建日期、主题与字号
- macOS 原生菜单提供新建、打开、保存、另存为、设置与搜索；`⌘,` 打开设置，可返回之前工具，`⌘W` 关闭窗口，Dock 激活重开，`⌘Q` 退出
- 支持跟随系统/浅色/深色主题及窗口大小恢复；保留旧用户主题，最近文件可打开或移除，磁盘失效时明确提示，未保存缓存优先恢复
- 新版本详情完整显示更新说明的标题、列表与代码，内容独立滚动，底部保留稍后、发布页与下载入口；语法帮助、发送确认和搜索采用相同弹窗交互
- 「检查更新」由主进程读取当前运行版本并请求 GitHub Releases 最新正式版本；有新版时会匹配当前系统与架构的安装包，可直接在浏览器中下载，未匹配时回退到发布页
- 可选“启动时每天检查一次更新”（默认关闭）；请求超时、GitHub 限流或异常响应会给出明确提示
- 应用级提示统一使用带 OneApp 图标的系统消息框，图标不可用时自动降级为系统默认样式

### 安全与会话边界
- Markdown 与 HTML 预览、Markdown 静态导出禁脚本并消毒；保存 HTML 文件保留用户源码。外链只允许 HTTPS，相对文件链接明确提示暂不支持
- 文件访问来自系统面板选择的文件、目录及保存目标，每次读写复核真实路径；最近记录本身不授予权限，目录外文件重启后需重新选择
- 普通关闭保护仅覆盖编辑器会话草稿，其他工具输入不跨窗口/重启保存；尚未提供崩溃恢复、断电保护或外部编辑冲突检查
- Electron runtime 与主窗口 sandbox 升级仍是独立维护项，详见 [macOS 维护评估](docs/macos-maintenance-assessment.md)

## 系统要求

| 操作系统 | 状态 | 版本要求 |
|----------|------|----------|
| **macOS** | ✅ 已支持 | 10.15+ (Intel/Apple Silicon) |
| **Windows** | ✅ 已支持 | 10+ (64 位) |
| **Linux** | ✅ 已支持 | Ubuntu 20.04+ / Debian 10+ |

> 💡 自 **v1.4.0** 起，每次发布由 CI 自动构建三平台安装包并上传到 [GitHub Releases](https://github.com/kaituoC/OneApp/releases)。（v1.3.0 及更早仅提供 macOS 包。）

---

## 安装与运行

前往 [GitHub Releases](https://github.com/kaituoC/OneApp/releases) 下载最新版本对应平台的安装包。产物命名格式为 `OneApp-<版本>-<平台>-<架构>.<扩展名>`。

### 🍎 macOS

- Apple Silicon：`OneApp-<版本>-mac-arm64.dmg`（或 `-mac-arm64.zip`）
- Intel：`OneApp-<版本>-mac-x64.dmg`（或 `-mac-x64.zip`）

打开 DMG，拖拽 OneApp 到 Applications。应用未签名，首次打开请**右键 →「打开」**，或在「系统设置 → 隐私与安全性」中点「仍要打开」。

### 🪟 Windows

- `OneApp-<版本>-win-x64.exe` — NSIS 安装包（推荐，可选安装路径、创建快捷方式）
- `OneApp-<版本>-win-x64.zip` — 便携版（解压即用）

### 🐧 Linux

- `OneApp-<版本>-linux-x86_64.AppImage` — 通用格式，免安装单文件
- `OneApp-<版本>-linux-amd64.deb` — Debian / Ubuntu 系统安装

**AppImage 运行：**

```bash
# 加可执行权限后直接运行（或右键 → 属性 → 勾选「允许作为程序执行」）
chmod +x OneApp-<版本>-linux-x86_64.AppImage
./OneApp-<版本>-linux-x86_64.AppImage
```

> ⚠️ **FUSE 提示**：部分发行版（如 Ubuntu 22.04+）默认缺少旧版 FUSE，运行时可能报 `dlopen(): error loading libfuse.so.2`。二选一解决：
> - 安装 FUSE：`sudo apt install libfuse2`
> - 或免 FUSE 解压运行：`./OneApp-<版本>-linux-x86_64.AppImage --appimage-extract-and-run`

**deb 安装：** `sudo apt install ./OneApp-<版本>-linux-amd64.deb`（或 `sudo dpkg -i OneApp-<版本>-linux-amd64.deb`）

---

### 🔧 从源码构建（所有平台）

需 Node.js 20+（推荐 20 LTS）与 Git：

```bash
git clone https://github.com/kaituoC/OneApp.git
cd OneApp
npm install            # 国内用户可用 ./install.sh（已配镜像）
npm run dist:mac       # 或 dist:win / dist:linux，产物输出到 dist/
```

---

### 快速安装（推荐）

国内用户建议使用自动化安装脚本，已配置淘宝镜像和 Electron 国内镜像：

```bash
# 赋予执行权限
chmod +x install.sh

# 一键安装依赖
./install.sh
```

脚本功能：
- 🧹 自动清理旧的 `node_modules` 和 `package-lock.json`
- ⚙️ 自动配置 npm 淘宝镜像
- 📦 自动配置 Electron 国内镜像
- 🔄 安装失败自动重试（最多 3 次）
- ✅ 安装完成后验证关键依赖

### 手动安装

```bash
# 安装依赖
npm install

# 或手动指定镜像源
npm install --registry=https://registry.npmmirror.com
```

### 开发模式

使用 `npm run check:privacy` 在本机检查当前文件中的疑似敏感信息。它不会上传文件内容，也不会扫描 Git 历史或识别图片文字。

应用图标源为 `electron/assets/icon.png`。在 macOS 上运行 `npm run icons` 可重新生成各平台图标。日常构建直接使用仓库内的成品。

```bash
# 本地开发模式
npm run dev

# 构建生产版本
npm run build

# 预览生产版本
npm run preview

# 打包分发（三平台 target；单平台用 dist:mac / dist:win / dist:linux）
npm run dist
```

编辑器默认目录、编辑、预览三栏，目录树支持双向滚动查看大量文件和完整长文件名。切换已打开文件保留未保存草稿；数据、文本和生成子工具保留本次会话状态。输入或配置变化时，旧结果显示「待更新」，跨工具发送遇到已有输入可选择替换、追加或取消。

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| Cmd/Ctrl + K | 搜索工具、操作和网址 |
| Cmd/Ctrl + Shift + L | 打开网址导航 |
| Ctrl/Cmd + N | 新建文件 |
| Ctrl/Cmd + O | 打开文件 |
| Ctrl/Cmd + S | 保存文件 |
| Ctrl/Cmd + W | 关闭当前文件 |
| Ctrl/Cmd + R / F5 | 刷新页面 |
| Ctrl + Tab | 切换下一个工具（macOS 同样使用 Ctrl，保留系统 Cmd+Tab） |
| Ctrl + Shift + Tab | 切换上一个工具 |
| macOS：Cmd + 1~9 / 0；Windows/Linux：Ctrl + 1~9 / 0 | 切换到指定工具 |
| F12 | 打开/关闭调试工具 |

## 技术栈

- Electron 28
- Vue 3 (Composition API)
- electron-vite 构建工具
- marked (Markdown 解析)
- yaml (YAML 解析与序列化)
- papaparse (CSV 解析与序列化)
- sql-formatter (SQL 格式化)
- fast-xml-parser (XML 验证/解析)
- diff-match-patch (文本对比)
- CodeMirror 6 (JSON 编辑器)
- js-md5 (MD5 计算，SHA 系列走原生 Web Crypto)
- electron-store (配置持久化)

## 项目结构

```
OneApp/
├── electron/
│   ├── main.js          # 主进程入口
│   └── assets/          # 应用图标
├── preload.cjs          # 预加载脚本（IPC 桥接）
├── src/shared/          # 主进程与界面共用的纯逻辑
├── src/renderer/
│   ├── App.vue          # 根组件
│   ├── components/      # UI 组件
│   ├── composables/     # 偏好保存与交互状态
│   ├── utils/           # 工具函数
│   └── styles/          # 全局样式
├── electron.vite.config.js  # 构建配置
└── package.json         # 项目配置
```

## 许可证

MIT License
