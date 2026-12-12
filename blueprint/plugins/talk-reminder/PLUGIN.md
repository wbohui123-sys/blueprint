---
name: talk-reminder
title: 边做边说
summary: 连着三步没说话、过了一分钟，提醒它先用一两句话告诉你在做什么。
icon: chat
version: 1
protocol: 1
code: ./code.js
hooks:
  - when: step
    run: 说一声
    order: 60
---

流 144，照 Claude Code。
