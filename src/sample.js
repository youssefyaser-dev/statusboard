import { DAY } from './uptime.js';
export const NOW = Date.UTC(2026, 10, 27, 12, 0, 0);
function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const HOUR = 3600000;

// [service, base latency, [[daysAgo, hourOfDay, durationHours, mode]]] where mode is down or slow
const DEF = [
  ['Website', 140, [[58, 3, 1, 'down'], [21, 14, 1.5, 'down']]],
  ['Public API', 90, [[71, 9, 2.5, 'down'], [34, 22, 1, 'down'], [12, 6, 4, 'slow'], [3, 10, 1, 'down']]],
  ['Checkout', 220, [[44, 16, 3, 'down'], [9, 11, 1, 'down'], [0, 11, 2, 'down']]],
  ['Email delivery', 400, [[27, 1, 6, 'slow'], [15, 4, 1, 'down']]],
  ['Dashboard', 180, [[80, 12, 1, 'down']]],
];

export function sampleServices() {
  return DEF.map(([name, base, events], si) => {
    const r = rng(7 + si * 13), checks = [];
    for (let t = NOW - 90 * DAY; t <= NOW; t += 30 * 60000) {
      let ok = true, ms = Math.round(base * (0.8 + r() * 0.5));
      for (const [ago, hour, dur, mode] of events) {
        const start = Math.floor((NOW - ago * DAY) / DAY) * DAY + hour * HOUR;
        if (t >= start && t < start + dur * HOUR) { if (mode === 'down') ok = false; else ms *= 4; }
      }
      checks.push({ t, ok: ok && !(r() < 0.0004), ms: ok ? ms : 0 });
    }
    return { name, checks: checks.filter((c) => c.t <= NOW) };
  });
}
