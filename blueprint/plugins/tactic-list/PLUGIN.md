---
name: tactic-list
title: Selector
summary: 你的活分成几段、Selector 怎么判、每一段交回什么。装着两页以上 tactic 的节点开工时放，列出它装着的每一页（标题、什么时候、交回什么）；只有一页或没有页的不放。
icon: dot
version: 1
protocol: 1
code: ./code.js
hooks:
  - when: start
    run: 分段开场
    order: 32
---

节点前的一块（11-19，用户：「我们在节点prompt 写清Selector机制是什么以及对应的 tactic」，要求账构 101）。排在岗位页后面。
字在 `packages/defaults/提示词/分段说明.md`（初稿），{{几段}} 由程序照这个节点装着的 tactic 现填：每页一行，什么时候取 PLUGIN.md 的 `cue`，交回什么取 `handback`（`packages/defaults/src/插件/开场块.js` 的 分段开场）。用户加页、删页，这一块自己跟着变。
