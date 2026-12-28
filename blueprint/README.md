# Blueprint

**一张蓝图，掌控全局。**

Blueprint 是 DeepSeek Harness 的多智能体协作插件。它把一项复杂任务分配给画布上的多个 AI 节点，各节点分工完成；每个节点的进度、对话与产出都集中在同一张图上，随时可查看、可干预。

## 核心功能

- **三种开始方式**：在首页输入目标后选择——
  - **想明白**：需求尚未明确时使用。通过对话厘清目标，产出设计文档。
  - **帮我分工**：目标明确、任务较大时使用。制定执行方案与节点结构，确认后创建节点。
  - **直接做**：创建一个通用节点，立即开始执行。
- **灵活扩展**：可随时添加通用节点、自定义专家节点（基于岗位说明，跨项目复用），或将独立任务交由外部 Agent 执行，使用该 Agent 自己的账号与模型。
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

### 可选：外部 Agent

在 Blueprint 的「Agent 选择」页安装对应的 CLI、登录账号，检测通过后开启，即可在图纸中新建该 Agent 的节点。支持 Codex、Claude Code、Google Antigravity、Pi、Kimi Code、MiniMax Code、Grok Build、ZCode、豆包工作、TRAE、Qoder、CodeBuddy、Qwen Code、GitHub Copilot、Devin 和 OpenCode。

## 可灵与即梦会员

在左侧「API → 媒体会员账号」选择可灵中国区、可灵国际版或即梦中国区。即梦需先填单次积分上限。点击「登录并授权」，在官方页面确认，回到 Blueprint 查看会员等级、余额和可用模型。若浏览器没有自动打开，可点「打开授权页」。在账号卡片里可以更新余额和模型、修改即梦上限或断开并退出。

首次连接会在本机 `~/.blueprint-media-cli/` 下载并校验对应的官方程序。可灵使用独立的 `KLING_HOME`，即梦使用 `blueprint` 登录配置和个人空间。无需 API Key。可灵的中国区和国际版分别登录、分别扣费。即梦网页端的无限生成活动不适用于 CLI。

授权对所有项目生效。内部节点和开启 Blueprint 工具共享的外部 Agent 通过 `media_catalog` 选择账号、模型和模式，通过 `media_call` 生成图片、视频或音频。参考文件会上传给所选服务商。即梦每个生成任务使用独立画布，单次上限分别生效，并发任务的合计消费可能超过这个数。可灵按实际生成扣除灵感值，当前没有单次硬上限。

异步任务返回本地 `job`，用 `action=status` 和同一编号查询、下载或恢复。成品保存在项目的 `素材/AI生成/`。断开连接会移除该账号的模型，已提交的任务仍可能在服务商处运行。重新连接原账号后可继续查询。

## 使用建议

多个节点同时运行时，token 消耗高于单个对话；大型任务可能持续数十分钟至数小时。建议首次使用时先以小型任务熟悉分工方式与成本。

## 图纸与节点商店

打开已有工作节点的项目后，可在画布工具栏点击「提炼图纸」。系统自带的「图纸大师」根据当前项目的分工、用户决定和交付线索生成草稿。通过「打开图纸草稿」查看结构与待验证事项，编辑后可保存为个人模板。

首页的资源区包含「图纸商店」「我的模板」「节点商店」「我的节点」。从加节点面板也可以打开节点商店，返回时保留当前图纸。两个商店都可以直接使用已有的本机副本，获取新版会保留原来的副本。使用图纸会先打开可编辑预览，开始工作时才创建项目。

首页左侧「模板」旁的「管理」可直达本机模板库。星标模板和星标节点各自在本机库中排在前面，也可按来源、星标筛选或搜索。示例模板和示例节点可修改、改名、发布、移入回收站或恢复。

在「我的图纸」或「我的节点」中点「修改」进入编辑器。编辑已有作品时，停下输入约一秒会自动保存到本机，也可按 ⌘S 或 Ctrl+S。未命名或暂时无法保存的内容会留在本机草稿，回到个人库可继续编辑。改名需要手动确认。

编辑器里的时钟按钮和个人库的「… → 历史版本」都能打开时间线。可给版本命名、与当前稿比较、另存副本，或恢复整版、单个图纸节点的配置、节点职责、技能、模型和文字插槽。恢复前会保留当前稿。自动记录随时间合并，命名、发布和项目引用的版本保留。新项目可从来源入口回看当时使用的版本。历史只在本机保存。

从编辑器点「发布」，或在个人库选「… → 发布到市场」。发布前可预览市场页面，填写公开简介、图文介绍并上传一张封面和最多三张展示图。留空时使用结构预览。发布后从「管理发布」修改展示资料、发布新版、撤回待审稿或下架。单改资料保留版本号和已有授权。首次发布为 v1.0，后续默认递增小版本，勾选「重大更新」递增主版本。公开下载会包含岗位职责和文字插槽。发布新版或下架会使旧授权失效，已安装的本机副本保留。

两个商店支持「推荐」「获取最多」「最新上架」排序，也可只看收藏。收藏保存在本机，云端排行只累计首次获取成功的条目。图纸可填写 `tags` 提供最多 4 个公开标签，浏览时可点击或搜索标签。`publishedAt` 可用于记录首次上架日期，格式为 `YYYY-MM-DD`。

首发示例由腾讯云的 `https://renshengyice.com/blueprint-store/catalog.json` 提供，公开浏览和获取。作者目录从 `packages/studio/src/商店目录.json` 开始。核心条目标记 `access: "restricted"`，在 `preview` 写公开介绍。图纸可以用 `previewNodes` 提供专门的缩略结构。完整图纸、岗位说明和插槽仍写在作者目录的原有字段里。

用 `node blueprint/商店发布.mjs <作者目录.json> <公开目录.json> --private-dir <私有包目录>` 校验并生成发布文件。公开目录放在服务器的 `/var/www/blueprint-store/catalog.json`，私有包先传到 `/var/lib/blueprint-store/private` 对应的版本路径。免费示例可沿用原来的两参数发布命令。私有版本内容改动后，递增版本再发布。

授权码按条目和版本签发。服务器上运行 `sudo -u blueprint-store node /opt/blueprint-store/授权.mjs issue <blueprint|node> <id> <version> [有效小时]`，把 `accessCode` 发给获授权的人，并保留 `grantId` 供撤销。撤销用 `sudo -u blueprint-store node /opt/blueprint-store/授权.mjs revoke <grantId>`。用户在 Blueprint 的商品详情输入授权码即可获取，已保存到用户本地的副本仍可使用。

自运营者可以用 `blueprint-studio` 的 `storeCatalogUrl` 或启动环境变量 `BLUEPRINT_STORE_CATALOG_URL` 指向自己的 HTTPS 目录。授权下载使用同目录的 `/download`，Nginx 与 systemd 配置在 `商店服务/部署/`。将环境变量设为空字符串可切到包内示例。

## 兼容性

- DeepSeek Harness 已在 0.4.0-rc.1 上验证插件加载、项目列表和节点对话，保留旧版工作区与工具窗接口。
- 已在 macOS 上实测。Windows 已覆盖盘符、共享目录、PowerShell 路径和重定向的文档目录等模拟测试，尚未在 Windows 真机验证。

## 问题反馈

[GitHub Issues](https://github.com/wbohui123-sys/blueprint/issues)

## 许可证

AGPL-3.0-only

---

## English

**One blueprint. The whole picture.**

Blueprint is a multi-agent collaboration plugin for DeepSeek Harness. It distributes a complex task across several AI nodes on a canvas; each node works on its own part, and every node's progress, conversation and output stay visible and controllable in one view. Each blueprint is a folder on your computer.

**Install:** in DeepSeek Harness, open the Plugins page, click "Add plugin" and enter `@wbohui123/blueprint`. Then click **Blueprint** at the bottom of the sidebar (restart DeepSeek Harness if it does not appear). "Switch to dsh" in the top bar returns to the original interface. External agents can be installed, checked, and enabled from Blueprint's "Agent choice" page.

**Compatibility** — Plugin loading, project listing and node conversations were tested on DeepSeek Harness 0.4.0-rc.1 on macOS. Windows path handling has been tested with simulated inputs. Native Windows behavior has not been verified. The interface is available in Chinese and English.
