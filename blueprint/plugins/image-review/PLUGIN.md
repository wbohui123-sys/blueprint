---
name: image-review
title: 看图请你看
summary: 节点看自己做出来的画面时，提醒它拿一张请你看：好不好看是你判的。
icon: eye
version: 1
protocol: 1
kinds: [普通, 专家]
code: ./code.js
hooks:
  - when: step
    run: 看图
    order: 70
---

流 153、155。11-22 自由蓝图：适用的从种类（owner、worker）改成类型（普通、专家：自己干活的两种；plan 不干活，codex、claude-code 不跑 dsh 的插件）；solo 撤了，那半句跟着撤。
