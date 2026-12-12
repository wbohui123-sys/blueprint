# Blueprint

**一张蓝图，掌控全局。**

Blueprint 是 DeepSeek Harness 的多智能体协作插件。它把一项复杂任务分配给画布上的多个 AI 节点，各节点分工完成；每个节点的进度、对话与产出都集中在同一张图上，随时可查看、可干预。

## 核心功能

- **三种开始方式**：在首页输入目标后选择——
  - **想明白**：需求尚未明确时使用。通过对话厘清目标，产出设计文档。
  - **帮我分工**：目标明确、任务较大时使用。制定执行方案与节点结构，确认后创建节点。
  - **直接做**：创建一个通用节点，立即开始执行。
- **灵活扩展**：可随时添加通用节点、自定义专家节点（基于岗位说明，跨项目复用），或将独立任务交由 **Codex**、**Claude Code** 执行（使用你自己的 ChatGPT / Claude 账号）。
- **逐节点控制**：每个节点可单独启动、暂停、重置，并可在画布上自由排布；新建节点默认处于暂停状态。
- **项目模板**：内置「3D 游戏开发（示例）」「个人网站开发（示例）」两套模板，也支持自定义。
- **本地文件夹**：每张蓝图对应本地的一个文件夹，节点产出全部保存在其中；也可通过首页「打开文件夹」在已有项目中工作。
- **中英文界面**。

## 安装

**前提**：已安装 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 并完成模型配置。Blueprint 使用 DeepSeek Harness 中配置的模型，费用由模型服务商按用量计费。

1. 打开 DeepSeek Harness 的「插件」页，点击「添加插件」。
2. 输入包名并安装：

   ```
   @wbohui123/blueprint
   ```

3. 安装完成后，点击侧栏底部的 **Blueprint** 进入；如未出现，请重启 DeepSeek Harness。点击顶栏「切到 dsh」可返回 DeepSeek Harness 原界面。

安装 Blueprint 不会修改 DeepSeek Harness 的原有设置。

### 可选：Codex 与 Claude Code

如需使用 Codex 或 Claude Code 节点，在 Blueprint 的「Agent 选择」页点击「安装」，并按提示登录相应账号。不使用时无需安装。

## 使用建议

多个节点同时运行时，token 消耗高于单个对话；大型任务可能持续数十分钟至数小时。建议首次使用时先以小型任务熟悉分工方式与成本。

## 兼容性

- DeepSeek Harness：已在 0.2.2-rc.5 上测试。
- 操作系统：已在 macOS 上测试，Windows 尚未测试。

## 问题反馈

[GitHub Issues](https://github.com/wbohui123-sys/blueprint/issues)

## 许可证

AGPL-3.0-only

---

## English

**One blueprint. The whole picture.**

Blueprint is a multi-agent collaboration plugin for DeepSeek Harness. It distributes a complex task across several AI nodes on a canvas; each node works on its own part, and every node's progress, conversation and output stay visible and controllable in one view. Each blueprint is a folder on your computer.

**Install:** in DeepSeek Harness, open the Plugins page, click "Add plugin" and enter `@wbohui123/blueprint`. Then click **Blueprint** at the bottom of the sidebar (restart DeepSeek Harness if it does not appear). "Switch to dsh" in the top bar returns to the original interface. Codex and Claude Code nodes are optional and can be installed from the "Agent choice" page inside Blueprint.

**Compatibility:** tested on DeepSeek Harness 0.2.2-rc.5 on macOS; Windows is untested. The interface is available in Chinese and English.
