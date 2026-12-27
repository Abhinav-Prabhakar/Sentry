const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const d3 = require('../vendor/d3.min.js');
const P = vm.runInNewContext(
  fs.readFileSync(require.resolve('../data/dashboard-data.js'), 'utf8') + '\nPortfolio',
  { window: {}, d3 },
);
const header = 'ID,Asset,Region,Latitude,Longitude,Risk,Score,Date\n';
const row = 'A1,Station,Europe,50,14,heat,';
test('risk boundaries', () => {
  assert.deepEqual([0, 34, 35, 64, 65, 84, 85, 100].map(P.level), [
    'Low',
    'Low',
    'Moderate',
    'Moderate',
    'High',
    'High',
    'Critical',
    'Critical',
  ]);
});
test('demo passes backup validation without losing readings', () => {
  const demo = P.demo();
  assert.equal(
    JSON.stringify(P.validate(demo).assets.map((a) => a.history)),
    JSON.stringify(demo.assets.map((a) => a.history)),
  );
});
test('CSV sorts readings, carries scores forward and omits days before first reading', () => {
  const { assets } = P.parseCsv(header + row + '83,' + P.day() + '\n' + row + '39,' + P.day(-2), 75);
  const rows = P.series(assets, 7, 75);
  assert.equal(rows.length, 3);
  assert.equal(rows[1].mean, 39);
  assert.equal(rows[2].alerts, 1);
  assert.equal(rows[2].mean, 83);
});
test('rejects invalid imports', () => {
  const valid = row + '80,' + P.day();
  for (const data of [
    row + '102,' + P.day(),
    row + '30,2025-02-31',
    valid + '\n' + valid,
    valid.replace('heat', 'wind'),
    valid.replace('50', '99'),
    row + '25,' + P.day(1),
  ])
    assert.throws(() => P.parseCsv(header + data, 75));
});
