# README 配图复现

在项目根目录运行以下命令。需要项目开发依赖、Chromium、Python 3 和 Pillow。

```sh
node scripts/verify-composer-browser.cjs
node scripts/capture-readme.cjs
```

脚本使用浏览器中的插件组件和模拟文档仓库，分别录制中文和英文示例《从灵感到作品》。每种语言输出五张 PNG 和三段无声 GIF。所有正文均为演示内容。

- overview 展示分栏写作，map 展示已有文档结构，ideas 展示灵感箱。
- narrow 与 writing 展示窄屏和深色主题。
- read、draft、move 分别演示双击阅读、创建并写作、拖动章节。

核对两种语言的选中节点、正文归属、文字裁切和按钮状态。GIF 不超过 5 MB，缩小后也应能判断交互结果。
