# freecode 简体中文汉化包（freecode-zh-hans）

> 包名：`freecode-zh-hans`　版本：`v0.1.0-rc.2046-zh.1`　适用：freecode Desktop **v0.1.0-rc.2046（Windows x64）**

为 [freecode](https://freecode.sh) 桌面端制作的简体中文语言包。该版本 Electron 客户端（Electron 44.9.3）**没有预置中文，也没有官方/社区中文语言包**，界面为纯英文，因此本项目采用「渲染层运行时翻译 + 主进程菜单本地化 + 重打包 asar 并同步内嵌哈希」的方式实现汉化。

## 汉化效果

- 左侧栏：新建对话、插件、项目、对话、支持、加入我们的 Discord、有可用更新
- 主界面：你想构建什么？/ 或打开 一个项目 / 描述你想构建的内容 / 浏览模板
- 顶栏菜单与原生菜单：文件 / 编辑 / 视图（撤销、重做、剪切、复制、粘贴、删除、全选、重新加载、强制重新加载、开发者工具、实际大小、放大、缩小、切换全屏、检查更新…、退出）
- 词典共 **1196 条**，另含动态文案规则（如 `Update available: …` → `有可用更新：…`、`Resets in …` → `… 后重置`、`New chat in …` → `在 … 中新建对话`、`Approval mode: …` → `审批模式：…`）

## 目录结构

```
freecode-zh-hans/
├─ install-zh.ps1                # 一键安装/重新应用汉化
├─ restore-orig.ps1              # 一键还原英文原版
├─ assets/zh-hans.js             # 运行时翻译引擎（MutationObserver）
├─ assets/zh-hans-dict.js.gz.b64 # 词典（1196 条，gzip+base64 压缩存放，构建时自动解码）
├─ tools/build-asar.mjs          # asar 重打包脚本（不修改其它字节，仅重算 offset/size/integrity）
├─ tools/asar-lib/               # 内置的 @electron/asar 4.3.4 Pickle/Integrity 模块（MIT，免 npm install）
└─ backup/                       # 安装时自动生成的原版 app.asar 备份
```

## 使用方法

### 环境要求

- 已安装 **freecode Desktop v0.1.0-rc.2046（Windows x64）**，默认安装目录 `D:\Program Files (x86)\freecode`
- **Node.js ≥ 18**（用于运行重打包脚本，无其他 npm 依赖，无需 `npm install`）
- PowerShell（`pwsh` 或 Windows PowerShell 5.1）

### 一键安装

```powershell
pwsh -File .\install-zh.ps1
# 如安装在其他目录：
pwsh -File .\install-zh.ps1 -InstallDir "C:\Program Files\freecode"
```

脚本会自动完成：

1. 结束正在运行的 freecode 进程；
2. 首次安装时把原版 `resources\app.asar` 备份到 `backup\app.asar.orig`；
3. 用 `assets/` 中的翻译脚本对原始 asar 做内存级重打包（保留全部原文件字节、解包条目与条目顺序，只修改 7 个已有文件、新增 2 个脚本：向 6 个入口 HTML 注入翻译脚本、把 `desktop/main.cjs` 的菜单标签替换为中文）；
4. 计算新 asar header 的 SHA-256，改写 `freecode.exe` 内嵌的旧 header 哈希（ASCII 十六进制，位于 exe 偏移 245563967，64 字节），以通过 Electron 的 `EnableEmbeddedAsarIntegrityValidation` 完整性校验；
5. 替换 `resources\app.asar`。

完成后启动 `freecode.exe` 即可看到中文界面。

### 还原英文原版

```powershell
pwsh -File .\restore-orig.ps1
```

脚本会把 `backup\app.asar.orig` 恢复回去，并把 `freecode.exe` 内嵌哈希改回原值。

### 手动构建

```powershell
# 生成中文版 asar（不修改已安装程序）
node .\tools\build-asar.mjs .\backup\app.asar.orig .\build\app.zh.asar .\assets
# 替换（替换前关闭 freecode）并同步 exe 内嵌哈希：直接运行 install-zh.ps1 即可
```

## 工作原理

1. **渲染层 DOM 运行时翻译**：`build-asar.mjs` 在 6 个入口 HTML（`local.html`/`index.html`/`cloud.html`/`profile-menu.html`/`rail-overlay.html`/`permission-helper.html`）的 `<script type="module">` 前注入 `zh-hans-dict.js` 与 `zh-hans.js`。引擎监听 DOM 变化，翻译文本节点、`placeholder/title/aria-label/alt/aria-placeholder/data-tooltip/data-title` 属性、按钮 `value` 与 `document.title`；跳过 `SCRIPT/STYLE/CODE/PRE/TEXTAREA`、编辑器和代码块；顶栏菜单按钮（`data-menu=freecode/edit/view`）固定为「文件 / 编辑 / 视图」。
   - 引擎使用 `setTimeout` 合批而非 `requestAnimationFrame`：窗口不可见/被遮挡时 rAF 会被 Electron 冻结，导致翻译不生效。
2. **主进程原生菜单**：`build-asar.mjs` 把 `desktop/main.cjs` 中 Electron 菜单模板的英文标签替换为中文。
3. **asar 完整性与重打包**：应用开启了 `EnableEmbeddedAsarIntegrityValidation`，直接修改 asar 会触发 `FATAL: Integrity check failed for asar archive entry '<header>'`。因此基于原始 asar 重打包，重算每个被修改文件的 `size/offset/integrity`（SHA-256 分块校验），再改写 exe 内嵌的 header 哈希。

## 注意事项

- **应用自动更新后汉化会失效**：freecode 更新时会替换 `freecode.exe` 与 `app.asar`，新版本需重新运行 `install-zh.ps1`（若新版本结构变化，脚本中的匹配规则可能需适配）。
- **修改了 `freecode.exe` 的内嵌哈希**：exe 的 Authenticode 数字签名会失效，应用启动和功能不受影响；如介意可运行 `restore-orig.ps1` 还原。
- 本包仅适用于 **v0.1.0-rc.2046（Windows x64）**，其它版本请先确认 asar 结构 / exe 哈希偏移是否一致。
- 翻译基于运行时 DOM 匹配，极少数动态拼接长句、模型/服务端下发的文案可能仍为英文。
- 请先自行从 freecode 官网（https://freecode.sh）下载安装官方安装包，本项目不包含 freecode 本体程序。
- 本汉化包仅供个人学习与本地化使用；freecode 及其图标、代码版权归其原作者所有。
