export const DAY = 86400000;
export const STATUS = ['nodata', 'operational', 'degraded', 'outage'];
const rank = (s) => STATUS.indexOf(s);

export const dayStart = (t) => Math.floor(t / DAY) * DAY;
export const sortChecks = (checks) => [...checks].sort((a, b) => a.t - b.t);

export function percentile(values, p) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))];
}

// checks: [{ t: ms, ok: bool, ms: latency }]
export function summarize(checks, from = -Infinity, to = Infinity) {
  const c = checks.filter((x) => x.t >= from && x.t < to);
  if (!c.length) return { checks: 0, uptime: null, avgMs: null, p95Ms: null };
  const up = c.filter((x) => x.ok), lat = up.map((x) => x.ms);
  return { checks: c.length, uptime: (up.length / c.length) * 100, avgMs: lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null, p95Ms: percentile(lat, 95) };
}

export function dayStatus(uptime, p95 = null, slowMs = Infinity) {
  if (uptime === null) return 'nodata';
  if (uptime < 99) return 'outage';
  if (uptime < 99.9 || (p95 !== null && p95 > slowMs)) return 'degraded';
  return 'operational';
}

export function dailyBars(checks, days, endTime, slowMs = Infinity) {
  const last = dayStart(endTime), out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = last - i * DAY, s = summarize(checks, d, d + DAY);
    out.push({ day: d, ...s, status: dayStatus(s.uptime, s.p95Ms, slowMs) });
  }
  return out;
}

// Group consecutive failing checks into incidents. A single failed check is treated as noise unless minFails is 1.
export function incidents(checks, { minFails = 2, interval } = {}) {
  const c = sortChecks(checks);
  if (!interval) { const gaps = c.slice(1).map((x, i) => x.t - c[i].t).sort((a, b) => a - b); interval = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 60000; }
  const out = []; let cur = null;
  for (let i = 0; i < c.length; i++) {
    if (!c[i].ok) { if (!cur) cur = { start: c[i].t, last: c[i].t, fails: 0 }; cur.fails++; cur.last = c[i].t; }
    if (cur && (c[i].ok || i === c.length - 1)) {
      const recovered = c[i].ok ? c[i].t : null;
      if (cur.fails >= minFails) out.push({ start: cur.start, end: recovered ?? cur.last + interval, ongoing: recovered === null, fails: cur.fails, duration: (recovered ?? cur.last + interval) - cur.start, severity: cur.fails * interval >= 7200000 ? 'major' : 'minor' });
      cur = null;
    }
  }
  return out;
}

export function overall(statuses) { return statuses.reduce((w, s) => (rank(s) > rank(w) && s !== 'nodata' ? s : w), 'operational'); }
export function currentStatus(checks, now, recent = 3) {
  const c = sortChecks(checks).filter((x) => x.t <= now).slice(-recent);
  if (!c.length) return 'nodata';
  const bad = c.filter((x) => !x.ok).length;
  return bad === 0 ? 'operational' : bad === c.length ? 'outage' : 'degraded';
}

// Error budget for a target such as 99.9 over a window.
export function budget(target, windowMs, downMs) {
  const allowed = windowMs * (1 - target / 100);
  return { allowedMs: allowed, usedMs: downMs, remainingMs: Math.max(0, allowed - downMs), burn: allowed ? downMs / allowed : Infinity, met: downMs <= allowed };
}

export function fmtDuration(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return '<1m'; if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60), r = m % 60; if (h < 24) return r ? `${h}h ${r}m` : `${h}h`;
  const d = Math.floor(h / 24); return `${d}d ${h % 24}h`;
}
