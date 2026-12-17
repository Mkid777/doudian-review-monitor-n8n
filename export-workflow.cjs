// Rebuild the import file after changing the example or the rules.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const source = read('inspect.cjs').split('module.exports =')[0];
const names = ['手动演示', '合成双表', '校验并分级', '复核清单'];
const scripts = [
  'return [{json: ' + read('batch.json') + '}];',
  source + '\nreturn [{json: inspect($input.first().json)}];',
  'const r = $input.first().json;\nreturn [{json: {近七天记录:r.records, 优先复核:r.P1, 待跟进:r.P2, 重复线索:r.P3, 操作:r.next}}];'
];
const nodes = names.map((name, index) => ({
  id: 'step-' + index, name, position: [index * 260, 0],
  type: 'n8n-nodes-base.' + (index ? 'code' : 'manualTrigger'),
  typeVersion: index ? 2 : 1,
  parameters: index ? {mode: 'runOnceForAllItems', jsCode: scripts[index - 1]} : {}
}));
const connections = Object.fromEntries(names.slice(1).map((node, i) =>
  [names[i], {main: [[{node, type: 'main', index: 0}]]}]));
const workflow = {name: '晨检复核 · 合成双表', active: false, nodes, connections, settings: {executionOrder:'v1'}};
fs.writeFileSync(path.join(__dirname, 'review.workflow.json'), JSON.stringify(workflow, null, 2) + '\n');
