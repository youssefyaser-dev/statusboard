import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, percentile, dayStatus, dailyBars, incidents, overall, currentStatus, budget, fmtDuration, DAY } from '../src/uptime.js';
import { buildReport, toMarkdown } from '../src/report.js';
import { sampleServices, NOW } from '../src/sample.js';

const M = 60000;
const mk = (pattern, step = 5 * M, t0 = 0) => [...pattern].map((c, i) => ({ t: t0 + i * step, ok: c === '.', ms: c === '.' ? 100 + i : 0 }));

test('percentile picks the nearest rank', () => {
  assert.equal(percentile([5, 1, 3, 2, 4], 50), 3);
  assert.equal(percentile([1, 2, 3, 4], 95), 4);
  assert.equal(percentile([], 50), null);
});
test('summarize counts uptime and latency of successful checks only', () => {
  const s = summarize(mk('..x.'));
  assert.equal(s.checks, 4); assert.equal(s.uptime, 75); assert.equal(s.p95Ms, 103);
  assert.deepEqual(summarize([]), { checks: 0, uptime: null, avgMs: null, p95Ms: null });
});
test('summarize respects the window', () => {
  const s = summarize(mk('x...'), 5 * M, 20 * M); assert.equal(s.checks, 3); assert.equal(s.uptime, 100);
});
test('day status thresholds', () => {
  assert.equal(dayStatus(null), 'nodata'); assert.equal(dayStatus(100), 'operational');
  assert.equal(dayStatus(99.5), 'degraded'); assert.equal(dayStatus(98), 'outage');
  assert.equal(dayStatus(100, 900, 500), 'degraded');
});
test('daily bars cover each day and mark gaps', () => {
  const checks = [{ t: DAY * 10 + 1, ok: true, ms: 1 }, { t: DAY * 12 + 1, ok: false, ms: 0 }];
  const bars = dailyBars(checks, 4, DAY * 12 + 5);
  assert.deepEqual(bars.map((b) => b.status), ['nodata', 'operational', 'nodata', 'outage']);
});
test('incidents: one failed check is noise, two are an incident', () => {
  assert.equal(incidents(mk('..x..')).length, 0);
  const i = incidents(mk('..xx..'));
  assert.equal(i.length, 1); assert.equal(i[0].start, 10 * M); assert.equal(i[0].end, 20 * M);
  assert.equal(i[0].duration, 10 * M); assert.equal(i[0].ongoing, false);
});
test('incidents: minFails 1 and separate incidents', () => {
  assert.equal(incidents(mk('.x.x.'), { minFails: 1 }).length, 2);
  assert.equal(incidents(mk('.xx.xxx.')).length, 2);
});
test('incidents: still failing at the end is ongoing', () => {
  const i = incidents(mk('..xxx'));
  assert.equal(i[0].ongoing, true); assert.equal(i[0].end, 20 * M + 5 * M);
});
test('incident severity depends on how long it lasted', () => {
  assert.equal(incidents(mk('.xxx.'))[0].severity, 'minor');
  assert.equal(incidents(mk('.' + 'x'.repeat(25) + '.'))[0].severity, 'major');
});
test('overall and current status', () => {
  assert.equal(overall(['operational', 'degraded', 'nodata']), 'degraded');
  assert.equal(overall(['operational', 'outage', 'degraded']), 'outage');
  assert.equal(currentStatus(mk('...'), 99 * M), 'operational');
  assert.equal(currentStatus(mk('..x'), 99 * M), 'degraded');
  assert.equal(currentStatus(mk('xxx'), 99 * M), 'outage');
  assert.equal(currentStatus([], 1), 'nodata');
});
test('error budget', () => {
  const b = budget(99.9, 30 * DAY, 20 * M);
  assert.ok(Math.abs(b.allowedMs - 43.2 * M) < 1); assert.equal(b.met, true); assert.ok(b.burn < 0.5);
  assert.equal(budget(99.9, 30 * DAY, 60 * M).met, false);
});
test('duration formatting', () => {
  assert.equal(fmtDuration(20000), '<1m'); assert.equal(fmtDuration(45 * M), '45m');
  assert.equal(fmtDuration(90 * M), '1h 30m'); assert.equal(fmtDuration(26 * 60 * M), '1d 2h');
});

const svcs = sampleServices();
test('sample data has 90 days of checks per service', () => {
  assert.equal(svcs.length, 5); assert.ok(svcs[0].checks.length > 4300);
});
test('report finds the planned incidents', () => {
  const r = buildReport(svcs, NOW, { windowDays: 90 });
  const by = Object.fromEntries(r.services.map((s) => [s.name, s]));
  assert.ok(by.Website.incidents.length >= 2); assert.ok(by.Checkout.incidents.some((i) => i.ongoing) || by.Checkout.incidents.length >= 3);
  assert.ok(by.Dashboard.incidents.length >= 1);
});
test('report status follows the worst current service', () => {
  const r = buildReport(svcs, NOW);
  assert.ok(['degraded', 'outage'].includes(r.status));
});
test('markdown report lists services and incidents', () => {
  const md = toMarkdown(buildReport(svcs, NOW, { windowDays: 90 }));
  assert.match(md, /^# Status: /); assert.match(md, /\| Checkout \|/); assert.match(md, /## Incidents/);
});
