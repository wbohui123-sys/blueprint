# 节点信息面板

左侧 Prompt 分为 Agent、Blueprint Prompt、图纸信息和节点 Prompt，右侧显示 Skill。中间卡片显示节点名称、有效模型和思考档。点任意一块，在下方查看或编辑。

Blueprint Prompt 汇总实际在开场生效的静态规则。新增规则和 Skill 按节点范围存放。旧的选择机、边做边说和其他按时机插入的 Prompt 已退出宿主运行和面板。Spark、Plan 的旧节点按普通节点规格显示和运行。

源文件为 `页.js` 和 `页.css`，通过 `node blueprint/packages/platform/生成.mjs` 更新 `client.js`。节点信息和可编辑内容通过 `/studio/api/platform` 和节点信息接口读写。
