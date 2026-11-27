import { dailyBars, fmtDuration, DAY } from './src/uptime.js';
import { buildReport } from './src/report.js';
import { sampleServices, NOW } from './src/sample.js';

const $ = (id) => document.getElementById(id);
const COL = { operational: 'var(--ok)', degraded: 'var(--degraded)', outage: 'var(--outage)', nodata: 'var(--nodata)' };
const LABEL = { operational: 'All systems operational', degraded: 'Some systems are degraded', outage: 'Outage in progress' };
const svcs = sampleServices();
const d = (t) => new Date(t).toISOString().slice(0, 10);
const at = (t) => new Date(t).toISOString().slice(5, 16).replace('T', ' ');

function render() {
  const days = +$('win').value, target = +$('target').value;
  const rep = buildReport(svcs, NOW, { windowDays: days, target });
  const ongoing = rep.services.filter((s) => s.status !== 'operational').map((s) => s.name);
  $('banner').style.setProperty('--c', COL[rep.status]);
  $('banner').innerHTML = `<i></i><div><b>${LABEL[rep.status]}</b><br><span>${ongoing.length ? ongoing.join(', ') + ' affected' : 'No incidents right now'} · updated ${at(NOW)} UTC</span></div>`;
  $('svc').innerHTML = rep.services.map((r, i) => {
    const bars = dailyBars(svcs[i].checks, days, NOW, r.p95Ms ? r.p95Ms * 2.2 : Infinity);
    const burn = Math.min(1, r.budget.burn);
    return `<div class="card"><div class="top"><b style="--c:${COL[r.status]}"><i></i>${r.name}</b><span>${r.uptime === null ? 'n/a' : r.uptime.toFixed(2) + '% uptime'}</span></div>
<div class="bars">${bars.map((b) => `<div style="--c:${COL[b.status]}" title="${d(b.day)}: ${b.uptime === null ? 'no data' : b.uptime.toFixed(2) + '%'}"></div>`).join('')}</div>
<div class="ax"><span>${days} days ago</span><span>Today</span></div>
<div class="meta"><span>p95 <u>${r.p95Ms} ms</u></span><span>incidents <u>${r.incidents.length}</u></span><span>down <u>${fmtDuration(r.downMs)}</u></span><span>budget <u>${Math.round(r.budget.burn * 100)}%</u> of ${target}%</span></div>
<div class="bud"><div style="--c:${r.budget.met ? 'var(--ok)' : 'var(--outage)'};width:${burn * 100}%"></div></div></div>`;
  }).join('');
  const all = rep.services.flatMap((r) => r.incidents.map((i) => ({ ...i, name: r.name }))).sort((a, b) => b.start - a.start);
  $('inc').innerHTML = all.length ? all.map((i) => `<div class="in"><b>${i.name}<span class="tag" style="--c:${i.ongoing ? 'var(--outage)' : i.severity === 'major' ? 'var(--degraded)' : 'var(--mut)'}">${i.ongoing ? 'ongoing' : i.severity}</span></b><span>${at(i.start)} UTC · ${fmtDuration(i.duration)}</span></div>`).join('') : '<span>Nothing in this window.</span>';
}
$('win').onchange = $('target').onchange = render;
$('theme').onclick = () => { const e = document.documentElement; e.dataset.theme = e.dataset.theme === 'dark' ? '' : 'dark'; };
render(); window.__ready = true;
