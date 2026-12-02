import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRows } from '../lib/data.js';

test('normalizes service case, removes exact duplicates, and retains absent latency', () => {
  const { rows, quality } = cleanRows([
    {date:'2026-10-01',service:'Payments-API',region:'ap-south-1',requests:10,errors:1,p95_ms:null,cost_usd:2},
    {date:'2026-10-01',service:'payments-api',region:'ap-south-1',requests:10,errors:1,p95_ms:null,cost_usd:2},
  ]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].service,'payments-api');
  assert.equal(rows[0].p95_ms,null);
  assert.equal(quality.duplicates,1);
  assert.equal(quality.missingLatency,1);
});

test('retains negative charges for visibility and counts them as invalid', () => {
  const { rows, quality } = cleanRows([{date:'2026-10-01',service:'search',region:'us-east-1',requests:5,errors:0,p95_ms:12,cost_usd:-4}]);
  assert.equal(rows[0].cost_usd,-4);
  assert.equal(quality.invalidCosts,1);
});
