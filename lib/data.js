import fs from 'node:fs';

const numericFields = ['requests', 'errors', 'p95_ms', 'cost_usd'];

export function cleanRows(input) {
  if (!Array.isArray(input)) throw new TypeError('Dataset must be an array');
  const seen = new Set();
  const rows = [];
  let duplicates = 0;
  let invalidCosts = 0;
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const service = typeof item.service === 'string' ? item.service.trim().toLowerCase() : '';
    const date = typeof item.date === 'string' ? item.date : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !service) continue;
    if (!numericFields.every((field) => item[field] == null || Number.isFinite(Number(item[field])))) continue;
    const row = {
      date, service, region: String(item.region ?? 'unknown'),
      requests: Number(item.requests), errors: Number(item.errors),
      p95_ms: item.p95_ms == null ? null : Number(item.p95_ms),
      cost_usd: Number(item.cost_usd),
    };
    if (row.requests <= 0 || row.errors < 0 || row.errors > row.requests || (row.p95_ms != null && row.p95_ms < 0)) continue;
    const key = JSON.stringify(row);
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    if (row.cost_usd < 0) invalidCosts++;
    rows.push(row);
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return { rows, quality: { duplicates, invalidCosts, missingLatency: rows.filter(r => r.p95_ms == null).length } };
}

export function readDataset(path = new URL('../service-usage.json', import.meta.url)) {
  return cleanRows(JSON.parse(fs.readFileSync(path, 'utf8')));
}
