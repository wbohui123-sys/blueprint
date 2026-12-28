import test from 'node:test';
import assert from 'node:assert/strict';
import { 项目库目录, 项目库说明, 项目库打开时间 } from './项目库.js';

const 资料 = [
  { key: '研究', name: '课题 10', path: '/Research/design', 状态: 'ask', 说明: '设计', updated: 300, lastOpenedAt: 10, starred: true },
  { key: '游戏', name: '课题 2', path: '/games/run', 状态: 'run', updated: 100, lastOpenedAt: 60 },
  { key: '档案', name: '课题 20', path: '/archive', updated: 500, 说明: '设计', starred: true },
];

test('项目库区分最近打开与最近活动，按名称自然排序，不改首页顺序', () => {
  const 顺序 = 排序 => 项目库目录(资料, '', 'all', 排序, 'zh').可见.map(项 => 项.key);
  assert.deepEqual(顺序('recent'), ['游戏', '研究', '档案']);
  assert.deepEqual(顺序('updated'), ['档案', '研究', '游戏']);
  assert.deepEqual(顺序('name'), ['游戏', '研究', '档案']);
  assert.deepEqual(资料.map(项 => 项.key), ['研究', '游戏', '档案']);
});

test('项目库按名字、路径和说明搜索，分类计数与当前搜索一致', () => {
  const 查 = (词, 类) => 项目库目录(资料, 词, 类, 'recent', 'zh');
  assert.deepEqual(查('课题', 'all').数, { all: 3, star: 2, run: 1, ask: 1 });
  assert.deepEqual(查('设计', 'ask').数, { all: 2, star: 2, run: 0, ask: 1 });
  assert.deepEqual(查('  RESEARCH ', 'star').可见, [资料[0]]);
  assert.deepEqual(查('设计', 'run').可见, []);
  assert.deepEqual(查('课题 2', 'run').可见, [资料[1]]);
  assert.deepEqual(查('设计', 'ask').可见, [资料[0]]);
  assert.deepEqual(项目库目录([], '', 'all', 'recent', 'en').可见, []);
});

test('图纸说明优先使用项目原文，同名且没有说明时才显示区分目录', () => {
  const 说明 = 项目库说明([
    { key: '原稿', name: '网站', path: '/设计/网页/', 说明: '  首页\n 排版  ' },
    { key: '副本', name: '网站', path: 'D:\\归档\\网页', 说明: '  ' },
    { key: '定稿', name: '网站', path: '/发布/最终版' },
    { key: '独立', name: '应用', path: '/演示' },
  ]);
  assert.equal(说明.get('原稿'), '首页 排版');
  assert.equal(说明.get('副本'), '归档/网页');
  assert.equal(说明.get('定稿'), '最终版');
  assert.equal(说明.get('独立'), '');
});

test('卡片按本地日历显示上次打开时间，跨年、跨月和无打开记录分开处理', () => {
  const 现在 = new Date(2026, 0, 1, 10, 30).getTime();
  const 显示 = 项目库打开时间('zh', 现在);
  assert.equal(显示(0), '');
  assert.equal(显示(undefined), '');
  assert.equal(显示(现在 - 12 * 60000), '12分钟前');
  assert.equal(显示(现在 - 3 * 3600000), '3小时前');
  assert.equal(显示(new Date(2025, 11, 31, 23).getTime()), '昨天');
  assert.match(显示(new Date(2025, 11, 30).getTime()), /2025/);
  assert.equal(项目库打开时间('en', 现在)(现在 - 86400000), 'yesterday');
});
