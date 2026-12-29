import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, parseLog, validateResults } from './results.mjs';

// The input catalog may select a workload subset. Keep the complete
// result format covered independently of which scenes will run on device.
const originalCases = [
  { name: 'flex-layout-16', checks: ['layout changed'] },
  { name: 'flex-layout-96', checks: ['layout changed'] },
  { name: 'grid-layout-64', checks: ['layout changed'] },
  { name: 'class-update', checks: ['selection updated'] },
  { name: 'matching-sibling-update', checks: ['selection updated'] },
  { name: 'text-update', checks: ['text updated'] },
  { name: 'scroll-16', checks: ['scroll moved'] },
  { name: 'scroll-96', checks: ['scroll moved'] },
  { name: 'rounded-scroll', checks: ['scroll moved'] },
  { name: 'nested-scroll', checks: ['scroll moved', 'outer stayed stationary'] },
  { name: 'horizontal-swipe', checks: ['scroll moved'] },
  { name: 'vertical-drag', checks: ['scroll moved'] },
  { name: 'momentum-flick', checks: ['scroll moved', 'momentum continued after release'] },
  { name: 'minimal-box-1', checks: ['layout changed'] },
  { name: 'minimal-boxes-4', checks: ['layout changed'] },
  { name: 'minimal-text-12', checks: ['text updated'] },
  { name: 'wrapped-layout-96', checks: ['layout changed'] },
  { name: 'selector-cascade-256', checks: ['selection updated'] },
  {
    name: 'dashboard-mixed-96',
    checks: ['layout changed', 'selection updated', 'text updated', 'scroll moved'],
  },
];

function verificationRows(cases = catalog.cases) {
  return cases.map((fixture) => ({
    mode: 'verification',
    name: fixture.name,
    ok: true,
    samples: catalog.samples,
    warmup: catalog.warmup,
    node_bytes: 128,
    geometry_hash: '123',
    pixel_hash: '456',
    checks: Object.fromEntries(fixture.checks.map((name) => [name, true])),
    observations: {},
  }));
}

test('untimed CSS verification requires all real catalog checks and output hashes', () => {
  assert.equal(originalCases.length, 19);
  assert.ok(catalog.cases.length > 0);
  for (const cases of [originalCases, catalog.cases]) {
    const rows = verificationRows(cases);

    const log =
      rows.map((row) => 'CSS_BENCH RESULT ' + JSON.stringify(row)).join('\n') +
      `\nCSS_BENCH DONE cases=${rows.length} ok=true\n`;

    assert.deepEqual(parseLog(log, { verification: true, cases }), rows);
    for (const [index, fixture] of cases.entries()) {
      assert.ok(fixture.checks.length > 0);
      for (const check of fixture.checks) {
        rows[index].checks[check] = false;
        assert.throws(
          () => validateResults(rows, { verification: true, cases }),
          /Failed or missing fixture checks/,
        );
        rows[index].checks[check] = true;
      }
    }
  }
});

test('missing, duplicated or failed CSS scenes cannot pass verification', () => {
  assert.throws(
    () => validateResults(verificationRows().slice(1), { verification: true }),
    /Missing/,
  );
  const duplicate = verificationRows();
  duplicate[1] = duplicate[0];
  assert.throws(() => validateResults(duplicate, { verification: true }), /duplicate/);
  const failed = verificationRows();
  failed[0].checks[catalog.cases[0].checks[0]] = false;
  assert.throws(
    () => validateResults(failed, { verification: true }),
    /Failed or missing fixture checks/,
  );
});

test('timed rows and invalid hashes cannot stand in for untimed verification', () => {
  const timed = verificationRows();
  timed[0].work_p50_us = 1;
  assert.throws(() => validateResults(timed, { verification: true }), /Timed output/);
  const invalid = verificationRows();
  invalid[0].pixel_hash = 'NaN';
  assert.throws(() => validateResults(invalid, { verification: true }), /Invalid node\/geometry/);
  assert.throws(() => validateResults(verificationRows()), /Invalid metric/);
});

test('a CSS log requires successful completion after all scenes', () => {
  const log = verificationRows()
    .map((row) => 'CSS_BENCH RESULT ' + JSON.stringify(row))
    .join('\n');

  assert.throws(() => parseLog(log, { verification: true }), /Missing successful suite completion/);
});
