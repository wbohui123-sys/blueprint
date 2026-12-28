# 示例模板

模板保存一组相连的协作节点。在首页选中模板后可以预览和修改，第一次开始工作时创建项目。

示例首次导入本机模板库 `~/.blueprint/templates/` 后即可照常修改、删除和恢复。已有同名模板会保留。

```
<名字>/
  TEMPLATE.yaml        name、summary、nodes，可选 links
  大师/<名>/MASTER.md   树里用到的、用户自己存的大师卡（系统自带的不带）
```

`nodes` 记录节点名称、类型、职责与可选的模型和位置设置。`key` 是模板内的节点标识，`after` 和 `parallelGroup` 表示归属与并行。如果图上还有单独编辑的连线，`links` 记录全部实际连线，每条包含节点标识 `from` 和 `to`。

读写在 `packages/host/src/模板.js`。
