# 开发与发布指南

本目录是 Tasks Dashboard 插件的发布仓库。插件为**纯 JavaScript 单文件**实现，无需编译或打包步骤。

## 目录结构

```
obsidianTaskDashboard/
├── main.js            # 插件全部逻辑（入口，module.exports = TasksDashboardPlugin）
├── manifest.json      # 插件清单（id / 版本 / 描述 / 作者）
├── styles.css         # 全部样式
├── versions.json      # 插件版本 → 最低 Obsidian 版本映射（市场发布必需）
├── package.json       # 元数据（无构建依赖）
├── LICENSE            # MIT
├── README.md          # 用户文档
├── scripts/
│   └── validate-release.mjs # 发版校验（版本号、产物、语法、发布默认值）
├── .github/workflows/
│   └── release.yml    # tag push 后自动校验并创建 GitHub Release
├── docs/
│   └── DEVELOPMENT.md # 本文件
└── .gitignore         # 忽略 data.json（个人配置不入库）
```

## 代码结构（main.js 内部）

| 区块 | 内容 |
| --- | --- |
| 常量区 | 视图/分组/排序选项、状态与优先级映射、筛选字段配置、自定义图标 SVG |
| 工具函数 | 日期格式化与相对时间解析（`resolveRelativeDate`）、任务行元数据编辑（`applyStatusChange` / `applyPriorityChange` / `applyDateChange`）、任务块定位与缩进（`getTaskBlockEnd` / `dedentBlock`）、任务定位（`locateTaskLine`） |
| `TasksDashboardView` | 看板主视图：左导航、工具栏、列表/日历/时间线三种渲染、右键编辑面板、拖拽 |
| `ProjectFilterPanel` | 项目（文件）筛选器弹窗 |
| `CustomListPopover` | 自定义清单创建/编辑弹窗 |
| `AddTaskPopover` | 添加任务浮层 |
| `TasksDashboardSettingTab` | 插件设置页 |
| `TasksDashboardPlugin` | 插件入口：设置持久化、Tasks apiV1 封装（查询 / 勾选 / 更新 / 移动 / 删除） |

关键依赖：`app.plugins.plugins["obsidian-tasks-plugin"].apiV1`（`queryTasks` / `executeToggleTaskDoneCommand`）。这是 Tasks 插件对外暴露的接口，但**不属于 Obsidian 官方稳定 API**，Tasks 大版本更新时需回归验证。

## 本地开发流程

1. 开发库：`I:\AgentSpace\leijie助手的iMate专属磁盘\workNote`
   开发版插件位于其 `.obsidian/plugins/tasks-dashboard/`
2. 修改 `main.js` / `styles.css` / `manifest.json` 后，在 Obsidian 中
   「设置 → 第三方插件」将插件关闭再开启（或重启 Obsidian）即可加载新代码
3. 语法检查：`node --check main.js`

### 同步发布目录 ⇄ 开发目录

- 开发 → 发布：复制 `main.js` / `styles.css` 到本目录后，
  **需要中性化默认值**（见下文"发布差异"），确认 `Z-归档`、`收集箱`、`template` 等本库专属字样不存在
- 发布 → 开发：直接复制三个文件回开发插件目录；个人配置存于开发库 `data.json`，不受默认值影响

### 发布差异（重要）

发布版 `main.js` 与开发版唯一的差异是**默认值中性化**，避免把个人库的习惯带给所有用户：

| 默认值 | 开发版（本库） | 发布版 |
| --- | --- | --- |
| `DEFAULT_INBOX` | `0-Task/收集箱.md` | 空字符串（需用户在设置中填写） |
| `createDefaultProjectFilters()` | 排除 Z-归档 / template 两个条件 | 空筛选树（所有 md 文件均为候选项目） |

已有用户的配置存于各自 `data.json`，升级时不受默认值变化影响。

> 任务池的基准查询（`not done` / 显示已完成开关）为内置逻辑，用户不可配置；
> 全局的任务范围完全由「项目筛选器」决定——只有通过筛选的文件中的任务才会进入看板。

## 发布清单（发版步骤）

1. 更新 `manifest.json` 与 `package.json` 中的 `version`
2. 在 `versions.json` 中追加 `"<新版本>": "<minAppVersion>"`，值必须与
   `manifest.json` 的 `minAppVersion` 一致
3. 更新 README（新功能 / 截图 / 更新说明）
4. 本地执行 `npm run build`，确认版本号、语法和发布默认值校验通过
5. 确认发布版默认值已中性化：`rg 'Z-归档|收集箱' main.js` 应无结果；
   同时确认设置页只有「任务范围（说明）」和「任务 Inbox 文件」两项
6. 提交 Git 并推送版本 tag（不要带 `v` 前缀，且必须与 `manifest.json` 的
   `version` 完全一致）：`git tag -a 1.0.0 -m "1.0.0" && git push origin 1.0.0`
7. 等待 GitHub Actions `Release Obsidian plugin` 完成。流水线会校验产物，
   并创建 GitHub Release，附件为根目录下的 `main.js`、`manifest.json`、`styles.css`
8. 如需修改 Release 说明，到 GitHub Releases 页面编辑即可
9. 首次上架到 [Obsidian Community](https://community.obsidian.md)：登录并绑定
   GitHub 后添加本仓库。目录读取默认分支 HEAD 的 `manifest.json`，安装时从
   与 `version` 同名的 GitHub Release 下载上述三个附件
10. 等待审核；常见反馈点：需要英文说明、需要处理插件错误时的健壮性、
    依赖其他插件 API 的风险说明（README 已包含）

## 提交前检查项

- [ ] `manifest.json` 中 `authorUrl` 指向真实仓库/主页（当前为占位 `https://github.com/guyu-guyu`）
- [ ] 确认插件 id 未与社区市场现有插件冲突（搜索 obsidian-releases 的 `community-plugins.json`）
- [ ] README 含英文简介（已含）
- [ ] 空库/首次启动体验：无 Tasks 插件时的报错提示、Inbox 未配置时的提示均已实现
- [ ] 市场审核要求代码不可压缩混淆——本插件为手写源码，满足
