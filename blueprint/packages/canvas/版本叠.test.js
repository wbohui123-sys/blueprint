// 节点的版本叠（段三 2.4，11-24 样稿乙「原地上下翻」）：一摞里有哪几张、每张在焦点不同时摆在哪、时间怎么写。
import test from 'node:test';
import assert from 'node:assert/strict';
import { 版本张们, 版本张位, 版本叠尺寸 as 尺, 版本时间, 多久前 } from './版本叠.js';

test('一摞：版本照第几版排、最后一张是重置；停在现在用的那版；没有当前的（刚重置）补一张新的当当前、不垫重置', () => {
  const { 张们, 起 } = 版本张们([{ 第几版: 3, 当前: true }, { 第几版: 1 }, { 第几版: 2 }]);
  assert.deepEqual(张们.map(x => x.键), ['v1', 'v2', 'v3', '重置']);
  assert.equal(起, 2);
  const 刚重置 = 版本张们([{ 第几版: 1 }, { 第几版: 2 }]);
  assert.deepEqual(刚重置.张们.map(x => [x.键, x.种]), [['v1', '版'], ['v2', '版'], ['新', '新']], '新的那版本来就干净，不再垫重置');
  assert.equal(刚重置.起, 2);
  assert.equal(刚重置.张们[2].版.第几版, 3);
  assert.deepEqual(版本张们([]).张们.map(x => x.键), ['新']);
});

test('摆法：焦点那张在原位整张；上面的往上叠、下面的往下叠，相邻两条叠 10；越远越小越淡，超过 3 张看不见', () => {
  const H = 100;
  assert.deepEqual(版本张位(2, 2, H), { top: 0, height: H, scale: 1, opacity: 1, z: 20, 露: 'mid' });
  const 上1 = 版本张位(1, 2, H), 上2 = 版本张位(0, 2, H);
  assert.equal(上1.top + 上1.height, -尺.间, '上面第一张底边离原位一个间隔');
  assert.equal(上1.top - 上2.top, 尺.条高 - 尺.叠, '一条一条往上');
  assert.ok(上2.scale < 上1.scale && 上2.opacity < 上1.opacity && 上2.z < 上1.z);
  const 下1 = 版本张位(3, 2, H);
  assert.equal(下1.top, H + 尺.间);
  assert.equal(版本张位(7, 2, H).opacity, 0, '超过 3 张收起来');
});

test('时间：今年的写 月-日 时:分；最后动写多久前', () => {
  const 今年 = new Date(new Date().getFullYear(), 10, 24, 10, 12).getTime();
  assert.equal(版本时间(今年), '11-24 10:12');
  assert.equal(版本时间('不是时间'), '');
  const 现在 = Date.now();
  assert.equal(多久前(现在 - 30_000, 现在), '刚才');
  assert.equal(多久前(现在 - 5 * 60_000, 现在), '5 分钟前');
  assert.equal(多久前(现在 - 3 * 3600_000, 现在), '3 小时前');
});
