import { summarize, incidents, budget, fmtDuration, currentStatus, overall, DAY } from './uptime.js';

export function buildReport(services, now, { windowDays = 30, target = 99.9 } = {}) {
  const from = now - windowDays * DAY;
  const rows = services.map((s) => {
    const sum = summarize(s.checks, from, now + 1);
    const inc = incidents(s.checks.filter((c) => c.t >= from && c.t <= now));
    const down = inc.reduce((a, i) => a + i.duration, 0);
    return { name: s.name, status: currentStatus(s.checks, now), ...sum, incidents: inc, downMs: down, budget: budget(target, windowDays * DAY, down) };
  });
  return { now, windowDays, target, status: overall(rows.map((r) => r.status)), services: rows };
}

export function toMarkdown(rep) {
  const f = (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
  const lines = [`# Status: ${rep.status}`, '', `Last ${rep.windowDays} days, target ${rep.target}%`, '', '| Service | Uptime | p95 | Incidents | Downtime | Budget |', '| --- | --- | --- | --- | --- | --- |'];
  for (const r of rep.services) lines.push(`| ${r.name} | ${r.uptime === null ? 'n/a' : r.uptime.toFixed(2) + '%'} | ${r.p95Ms ?? 'n/a'} ms | ${r.incidents.length} | ${fmtDuration(r.downMs)} | ${r.budget.met ? 'ok' : 'exceeded'} (${Math.round(r.budget.burn * 100)}%) |`);
  const all = rep.services.flatMap((r) => r.incidents.map((i) => ({ ...i, name: r.name }))).sort((a, b) => b.start - a.start);
  if (all.length) { lines.push('', '## Incidents', ''); for (const i of all) lines.push(`- ${i.name}, ${f(i.start)} UTC, ${fmtDuration(i.duration)}, ${i.severity}${i.ongoing ? ', ongoing' : ''}`); }
  return lines.join('\n') + '\n';
}
