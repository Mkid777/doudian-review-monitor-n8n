const { inspect } = require('./inspect.cjs');
const batch = require('./batch.json');
if (process.argv.includes('--stale')) batch.minute += 31;
try {
  const result = inspect(batch);
  console.log('晨检日报 · 模拟近七天 · ' + result.records + ' 条记录');
  for (const key of ['P1', 'P2', 'P3']) {
    console.log(key, result[key].length);
    for (const entry of result[key]) {
      console.log('  ', entry.ref ?? entry.topic, entry.reasons?.join('、') ?? (entry.signals + ' 条信号'));
    }
  }
  console.log(result.next);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
