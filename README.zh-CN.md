# Blueprint 2.0

[English](README.md)

Blueprint 是 DeepSeek Harness（DSH）的可视化多智能体协作插件。写下目标，在一张画布上给节点分工、看进度，随时介入，并打开节点交回的结果。

## 安装

1. 安装 [DeepSeek Harness 桌面端](https://www.deepseek.com/download/)，选择 Windows 或 Apple 芯片 Mac 对应的版本。在 DSH 中配置一个能正常对话的模型。
2. 打开 DSH 左侧「插件」→「添加插件」，输入 `@wbohui123/blueprint@2.0.4`。
3. 安装后点 DSH 侧栏底部的 **Blueprint**。入口没有出现时，重启 DSH。

插件已发布到 npm 和大陆 npmmirror。也可以从 [Blueprint 2.0 Release](https://github.com/wbohui123-sys/blueprint/releases/tag/v2.0.4) 下载单文件 `.tgz`，在「添加插件」里填入该文件的完整路径。Windows 和 macOS 使用同一个插件包。插件已在 DSH 0.2.2-rc.5 验证。

## 第一次使用

在首页写下目标，点输入框右下角的 **↑** 开始。在画布点选节点，即可在右侧「对话」里查看回复和交付，在「文件廊」里找产出的文件。点顶栏小 **B** 左侧的书本图标，可随时翻阅三页「使用说明」。

## 源码和反馈

- 插件源码在 [blueprint/](blueprint/)。
- 使用中的问题可发到 [GitHub Issues](https://github.com/wbohui123-sys/blueprint/issues)。

[AGPL-3.0](LICENSE)
