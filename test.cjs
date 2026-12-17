const test = require('node:test');
const assert = require('node:assert/strict');
const { inspect } = require('./inspect.cjs');
const sample = () => structuredClone(require('./batch.json'));

test('高星追评与争议优先，过期记录排除，跨表只统计同款同问题', () => {
  const r = inspect(sample());
  assert.equal(r.records, 7);
  assert.deepEqual(r.P1.map(x => x.ref), ['case-a', 'case-g']);
  assert.deepEqual(r.P2.map(x => x.ref), ['case-b','case-c','case-f','case-h']);
  assert.deepEqual(r.P3, [{topic:'item-rose:包装',signals:2}]);
  assert.ok(!JSON.stringify(r).includes('刺痛'));
});
for (const [name, change] of [
  ['缺表', b => delete b.returns], ['批次混入', b => b.returns.batch = 'batch-other'],
  ['未来导出', b => b.reviews.exported = b.minute + 1],
  ['超时一分钟', b => b.minute += 31], ['数量不符', b => b.reviews.rows.pop()],
  ['未完成', b => b.returns.complete = false], ['重复', b => b.returns.rows[0].ref = 'case-a'],
  ['追评字段缺失', b => delete b.reviews.rows[0].follow]
]) test(name + '时拒报', () => {
  const b = sample(); change(b); assert.throws(() => inspect(b), /拒报/);
});
test('一小时含边界，七天不含边界，同一条就高保留原因', () => {
  const b = sample();
  b.minute += 30;
  b.reviews.rows[1].follow = '红肿';
  b.reviews.rows[3].at = b.minute - 7*24*60;
  const r = inspect(b);
  assert.equal(r.records, 6);
  assert.deepEqual(r.P1[1].reasons, ['安全线索','未回低星']);
  assert.ok(!r.P2.some(x => x.ref === 'case-b'));
});
test('逐个运行工作流内的三个代码节点，核对出口字段', () => {
  const flow = require('./review.workflow.json');
  assert.equal(flow.active, false);
  assert.equal(flow.nodes[0].type, 'n8n-nodes-base.manualTrigger');
  let item;
  for (const [i, node] of flow.nodes.entries()) {
    if (!i) continue;
    assert.equal(flow.connections[flow.nodes[i-1].name].main[0][0].node, node.name);
    assert.equal(node.type, 'n8n-nodes-base.code');
    const rows = require('node:vm').runInNewContext('(function(){' + node.parameters.jsCode + '\n})()',
      {$input:{first: () => item}}, {timeout: 1500});
    item = rows[0];
  }
  const r = inspect(sample());
  assert.deepEqual(JSON.parse(JSON.stringify(item.json)), {
    近七天记录: r.records, 优先复核:r.P1, 待跟进:r.P2, 重复线索:r.P3, 操作:r.next
  });
});
