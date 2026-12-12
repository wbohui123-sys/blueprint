import test from 'node:test'
import assert from 'node:assert/strict'
import { 认残留进程, 是dsh服务 } from './src/借来的/残留进程.js'

const 行 = (pid, ppid, pgid, args, 起于 = 1000) => ({ pid, ppid, pgid, 起于, tty: '??', args })

test('dsh 自己（和它装的插件）起的服务不算残留：本服务直接起的 git、程序在 dsh 包或 profile 插件目录里的，连同子孙；节点经 shell 跑的照算（11-14）', () => {
  const rows = [
    行(1, 0, 1, '/sbin/launchd'),
    行(100, 1, 90, 'node /x/node_modules/@deepseek-ai/dsh/lib/bin.js web --port 3090'),
    行(201, 100, 201, '/usr/bin/git write-tree'),
    行(202, 100, 202, '/usr/local/bin/node /Users/me/System 2/.dsh/profiles/web/node_modules/dsh-blender-plugin/lib/runtime/server.js --port 9877'),
    行(203, 202, 202, '/Applications/Blender.app/Contents/MacOS/Blender --background'),
    行(301, 100, 301, 'bash -c sleep 600'),
    行(302, 301, 301, 'sleep 600'),
    行(303, 301, 301, 'git status'),
  ]
  const 件们 = 认残留进程(rows, { 服务pid: 100, 项目根们: ['/projects'] })
  assert.deepEqual(件们.map(件 => 件.id), ['pgid:301'], '只剩节点经 shell 跑的那一组')
  assert.equal(件们[0].进程数, 3)
  assert.equal(是dsh服务('git rev-parse --show-toplevel'), true)
  assert.equal(是dsh服务('/opt/homebrew/bin/git ls-files -z'), true)
  assert.equal(是dsh服务('bash -c git status'), false)
  assert.equal(是dsh服务('/usr/local/bin/node /p/.dsh/profiles/web/node_modules/dsh-blender-plugin/lib/runtime/server.js'), true)
  assert.equal(是dsh服务('node /projects/a/server.js'), false)
})
