# StatusBoard

The maths behind a status page, as a small library with a page that uses it. Feed it raw checks (`{ t, ok, ms }`) and it gives you uptime, incidents, daily bars and error budgets.

![Status page](docs/screenshots/status.png)

## What it does
- **Uptime and latency** for any window, with the p95 taken from successful checks only.
- **Incident detection.** Consecutive failed checks become one incident. A single failed check is treated as noise (change it with `minFails`). An incident that is still failing at the last check is marked ongoing. Two hours or more counts as major.
- **Daily bars.** Each day is operational, degraded (under 99.9%, or p95 above a slow limit), outage (under 99%) or no data.
- **Error budgets.** For a target such as 99.9% over 30 days: allowed downtime, used, remaining and burn.
- **Markdown report** for pasting into a post-mortem or a channel.

```js
import { incidents, summarize } from './src/uptime.js';
import { buildReport, toMarkdown } from './src/report.js';

incidents(checks, { minFails: 2 });
console.log(toMarkdown(buildReport(services, Date.now(), { windowDays: 30, target: 99.9 })));
```

`src/sample.js` builds 90 days of half-hourly checks for five services, with a few planned outages and one slow period.

## Run
```
npm test
npm start   # http://localhost:8792
```
