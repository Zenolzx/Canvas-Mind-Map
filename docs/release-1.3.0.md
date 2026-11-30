# Canvas Mind Map 1.3.0 — Ordered maps, clearer reading

This release makes document navigation predictable and improves reading in large maps.

## What's new

- **Source-order layouts.** Automatic layouts follow the document outline. Two-sided maps split consecutive sections between the two sides, each read from top to bottom. Native radial sectors follow source order clockwise. Manual free-canvas positions remain intact.
- **Independent layout and density.** Organic and Composer offer radial or horizontal layouts, plus comfortable or compact spacing. Compact density keeps the normal font sizes. Saved legacy compact layouts migrate to radial with compact density.
- **Outline navigation.** Switch between map and outline with shared selection and folding. Long flat outlines use temporary section groups without changing the source document.
- **Readable long documents.** New long documents open in a horizontal layout. When a large overview makes titles too small, use Read current node or Outline. Fit to view still contains the complete visible map.
- **Auto-fit that yields to you.** Auto-fit follows pane size and fold changes. Manual navigation or editing pauses it; Fit to view resumes it. Restored saved viewports retain their framing until you explicitly resume auto-fit.
- **Sequential reading and better search.** The reader adds breadcrumbs, previous/next section controls and reading in source order. Search titles or full text with section paths and excerpts.
- **Export preview and scope.** Preview SVG/PNG output, choose the entire structure, selected branch or visible structure, and optionally include themed paper. Whole-structure and branch exports include folded descendants.
- **Quieter startup and clearer recovery.** Canvas integration retries transient startup failures and deduplicates persistent notices. Draft status distinguishes plugin drafts from generated Markdown notes, and source changes offer a reload action.

- **Parser security updates.** Update markdown-it to 15.0.3 and fflate to 0.8.3, including upstream fixes for pathological Markdown parsing and malformed ZIP64 archives.

## Updating

Obsidian **1.7.7 or later** is required. Update using **Settings → Community plugins → Check for updates**. For manual installation, download `main.js`, `manifest.json` and `styles.css` from this release into `.obsidian/plugins/canvas-mind-map/`, then reload Obsidian. Keep your existing `data.json`.

Existing Native Canvas maps may need **Rearrange entire map** to adopt the updated automatic ordering. Mobile has not been validated for this release. PDF stays read-only; DOCX editing remains limited to supported structure and plain-text sections.

[User guide](https://github.com/Zenolzx/Canvas-Mind-Map/blob/1.3.0/docs/user-guide.en.md)

---

# Canvas Mind Map 1.3.0 — 顺序导图与清晰阅读

本次更新让文档导航顺序更稳定，并改善长文档导图的阅读体验。

## 主要更新

- **按原文顺序排布。** 自动布局遵循文档大纲，双侧导图按连续章节分组、两侧分别自上而下；原生放射布局按顺序顺时针展开。自由画布中的手动位置继续保留。
- **布局与密度分离。** Organic 和 Composer 提供放射／水平布局，独立选择舒适／紧凑间距；紧凑保留正常字号。旧紧凑布局迁移为放射布局＋紧凑密度。
- **大纲导航。** 脑图与大纲共享选中和折叠状态，长篇平级大纲采用临时章节分组，不修改原文。
- **长文档可读性。** 新打开的长文档默认水平布局；大量节点缩得过小时，可选择“阅读当前节点”或“大纲”。“适应窗口”仍完整展示当前可见结构。
- **尊重手动操作的自动适应。** 跟随面板大小和折叠变化；手动导航或编辑后暂停，点击“适应窗口”恢复。恢复已有视野时保留原来的构图，用户可主动重新启用自动适应。
- **顺序阅读与搜索。** 正文面板增加章节路径、上一节／下一节和按顺序阅读；标题／全文搜索显示章节路径与摘要。
- **导出预览与范围。** 预览 SVG／PNG，可选整份结构、当前分支或当前可见结构，以及主题纸面；整份与分支导出包含折叠的后代节点。
- **启动与恢复反馈。** Canvas 接入对短暂启动异常重试，持续异常提示去重；草稿状态明确区分插件草稿与生成的 Markdown 笔记，来源变化提供重新加载入口。

- **解析依赖安全更新。** 升级 markdown-it 至 15.0.3、fflate 至 0.8.3，包含上游对异常 Markdown 解析和损坏 ZIP64 文件卡死问题的修复。

## 安装与更新

要求 **Obsidian 1.7.7 或更高版本**。在**设置 → 第三方插件 → 检查更新**中更新。手动安装请下载本 Release 的 `main.js`、`manifest.json`、`styles.css`，放入 `.obsidian/plugins/canvas-mind-map/` 后重新加载，保留已有 `data.json`。

已有原生 Canvas 导图可能需要执行“重新排列整图”来应用新的自动排序。本次未验证移动端；PDF 继续只读，DOCX 编辑仍限于受支持的结构与纯文本章节。

[使用手册](https://github.com/Zenolzx/Canvas-Mind-Map/blob/1.3.0/docs/user-guide.zh-CN.md)
