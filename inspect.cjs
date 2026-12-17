// Pure function shared with the manual workflow. No clock, file or network access.
function inspect(batch) {
  const reject = why => { throw new Error('拒报：' + why); };
  const now = batch?.minute;
  if (!Number.isSafeInteger(now)) reject('缺少模拟时钟');
  const { reviews, returns } = batch;
  const seen = new Set();
  const rows = [];
  for (const [kind, sheet] of [['评价', reviews], ['售后', returns]]) {
    if (!sheet || !Array.isArray(sheet.rows) || sheet.complete !== true || sheet.count !== sheet.rows.length) reject(kind + '表不完整');
    if (typeof sheet.batch !== 'string' || !/^batch-[a-z]+$/.test(sheet.batch) || sheet.batch !== reviews.batch)
      reject('批次不一致');
    const age = now - sheet.exported;
    if (!Number.isSafeInteger(sheet.exported) || age < 0 || age > 60)
      reject(kind + '表时间异常');
    for (const r of sheet.rows) {
      if (!r || typeof r.ref !== 'string' || typeof r.item !== 'string' ||
          !/^case-[a-z]+$/.test(r.ref) || !/^item-[a-z]+$/.test(r.item) ||
          seen.has(r.ref) || !Number.isSafeInteger(r.at) || r.at > sheet.exported ||
          !['包装','泵头','其他'].includes(r.issue)) reject('无效或重复记录');
      seen.add(r.ref);
      if (kind === '评价') {
        if (![1,2,3,4,5].includes(r.stars) || typeof r.answered !== 'boolean' ||
            typeof r.text !== 'string' || typeof r.follow !== 'string') reject('评价字段缺失');
      } else if (!['争议','待办','已处理','冲突'].includes(r.status)) reject('售后状态异常');
      if (now - r.at < 7 * 24 * 60) rows.push({ ...r, kind });
    }
  }
  const flags = { P1: [], P2: [], P3: [] };
  const groups = new Map();
  for (const row of rows) {
    const { kind, item, ref, issue } = row;
    const reasons = [];
    if (kind === '评价') {
      if ([row.text, row.follow].some(t => /刺痛|红肿|灼热/.test(t))) reasons.push('安全线索');
      if (row.stars <= 2 && !row.answered) reasons.push('未回低星');
      if (/待核实|说不清/.test(row.text + row.follow)) reasons.push('描述不清');
    } else if (row.status !== '已处理') reasons.push(row.status);
    if (reasons.length) {
      const priority = ['争议','安全线索'].includes(reasons[0]) ? 'P1' : 'P2';
      flags[priority].push({ ref, item, reasons });
    }
    if (issue !== '其他') {
      const key = item + ':' + issue;
      groups.set(key, (groups.get(key) || 0) + 1);
    }
  }
  for (const [topic, signals] of groups) {
    if (signals >= 2) flags.P3.push({ topic, signals });
  }
  return { records: rows.length, ...flags, next: '人工回平台复核，不自动处置' };
}
module.exports = { inspect };
