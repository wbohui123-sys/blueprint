/**
 * 记忆（全局底座 memory 的默认做法 `experience-memory`，`blueprint/plugins/experience-memory/` 的代码）。怎么做的见同目录 README。
 * 11-30 起（要求账记 37、38）：影子撤了（缩略由机器从每轮最后的话取，`流水.js` 的 记一轮），search_history、read_history 也撤了。
 * 剩下的都不经插件钩子：原话流水（`流水.js`，宿主和外部节点各自记）、dreaming（`梦.js`，记了原话就自己查）。
 * 原来的影子、转录工具在 `回收站/驾驶舱-2026-11-30/`。
 */
export const tools = []
export const hooks = {}
