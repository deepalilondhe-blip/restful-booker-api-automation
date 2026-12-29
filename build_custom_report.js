const fs = require('fs');

const data = JSON.parse(fs.readFileSync('newman-results.json', 'utf-8'));
const stats = data.run.stats;
const timings = data.run.timings;
const executions = data.run.executions || [];

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const formatUrl = (u) => {
  if (!u) return '';
  if (typeof u === 'string') return u;
  if (u.host && u.path) {
    const proto = u.protocol ? u.protocol + '://' : 'https://';
    const host = Array.isArray(u.host) ? u.host.join('.') : u.host;
    const pathPart = Array.isArray(u.path) ? u.path.join('/') : u.path;
    return `${proto}${host}/${pathPart}`;
  }
  return u.raw || '';
};

const decodeBody = (res) => {
  if (!res || !res.stream) return '';
  const bytes = Array.isArray(res.stream) ? res.stream : (res.stream.data || []);
  const text = Buffer.from(bytes).toString('utf-8');
  try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
};

const totalAssertions = stats.assertions.total || 0;
const failedAssertions = stats.assertions.failed || 0;
const passedAssertions = totalAssertions - failedAssertions;
const passRate = totalAssertions ? Math.round((passedAssertions / totalAssertions) * 100) : 100;
const durationSec = ((timings.completed - timings.started) / 1000).toFixed(2);
const avgMs = Math.round(timings.responseAverage || 0);
const maxMs = Math.max(1, ...executions.map(e => (e.response && e.response.responseTime) || 0));

const totalIterations = stats.iterations.total || 1;
const iterButtons = Array.from({ length: totalIterations }, (_, i) =>
  `<button class="pill" data-iter="${i}" onclick="filterIter(${i}, this)">Iteration ${i + 1}</button>`
).join('');

const cards = executions.map((ex, idx) => {
  const iter = ex.cursor ? ex.cursor.iteration : 0;
  const method = (ex.request && ex.request.method) || 'GET';
  const url = formatUrl(ex.request && ex.request.url);
  const code = ex.response ? ex.response.code : 'ERR';
  const statusText = ex.response ? ex.response.status : 'Failed';
  const ms = ex.response ? ex.response.responseTime : 0;
  const barPct = Math.min(100, Math.max(6, Math.round((ms / maxMs) * 100)));
  const assertions = ex.assertions || [];
  const hasFail = assertions.some(a => a.error) || !ex.response;
  const reqBody = ex.request && ex.request.body && ex.request.body.raw ? ex.request.body.raw : '';
  const resBody = decodeBody(ex.response);

  const checksHtml = assertions.map(a => `
    <div class="check ${a.error ? 'check-fail' : 'check-pass'}">
      <span>${a.error ? '&#10007;' : '&#10003;'}</span>
      <div>
        <strong>${esc(a.assertion)}</strong>
        ${a.error ? `<div class="err-msg">${esc(a.error.message)}</div>` : ''}
      </div>
    </div>
  `).join('');

  return `
  <div class="req-card" data-status="${hasFail ? 'fail' : 'pass'}" data-iter="${iter}" data-search="${esc((ex.item.name + ' ' + method + ' ' + url).toLowerCase())}">
    <div class="req-top">
      <div class="req-left">
        <span class="iter-tag">Iter ${iter + 1}</span>
        <span class="method m-${esc(method)}">${esc(method)}</span>
        <div>
          <div class="req-name">${esc(ex.item ? ex.item.name : 'Request ' + (idx + 1))}</div>
          <div class="req-url">${esc(url)}</div>
        </div>
      </div>
      <div class="req-right">
        <span class="http-badge ${Number(code) >= 400 && !hasFail ? 'http-warn' : hasFail ? 'http-bad' : 'http-ok'}">${esc(code)} ${esc(statusText)}</span>
        <span class="ms-pill">${ms} ms</span>
        <span class="state-pill ${hasFail ? 'st-fail' : 'st-pass'}">${hasFail ? 'FAILED' : 'PASSED'}</span>
      </div>
    </div>
    <div class="lat-track"><div class="lat-fill" style="width:${barPct}%"></div></div>
    <div class="checks">${checksHtml}</div>
    ${(reqBody || resBody) ? `
      <details>
        <summary>View Request &amp; Response Payloads</summary>
        <div class="payload-grid">
          ${reqBody ? `<div><h4>Request Body</h4><pre>${esc(reqBody)}</pre></div>` : ''}
          ${resBody ? `<div><h4>Response Body</h4><pre>${esc(resBody)}</pre></div>` : ''}
        </div>
      </details>
    ` : ''}
  </div>`;
}).join('');

const circumference = 2 * Math.PI * 34;
const dashOffset = circumference - (passRate / 100) * circumference;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Restful Booker API — Newman Report</title>
  <style>
    :root {
      --bg: #f1f5f9; --card: #ffffff; --text: #0f172a; --muted: #64748b;
      --border: #e2e8f0; --code-bg: #0f172a; --code-text: #7dd3fc;
    }
    body.dark {
      --bg: #0b1120; --card: #162033; --text: #f1f5f9; --muted: #94a3b8;
      --border: #293548; --code-bg: #020617; --code-text: #38bdf8;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); transition: 0.2s; }
    .hero { background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 48%, #06b6d4 100%); color: #fff; padding: 28px 24px 64px; }
    .wrap { max-width: 1120px; margin: 0 auto; }
    .hero-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
    .hero h1 { margin: 0 0 6px; font-size: 26px; font-weight: 700; }
    .hero p { margin: 0; opacity: 0.92; font-size: 14px; }
    .theme-btn { background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.35); color: #fff; padding: 8px 14px; border-radius: 999px; cursor: pointer; font-weight: 600; }
    .kpi-row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 14px; margin-top: -42px; padding: 0 24px; }
    .kpi { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 16px; box-shadow: 0 10px 25px rgba(15,23,42,0.06); display: flex; flex-direction: column; justify-content: center; min-width: 0; }
    .kpi-wide { grid-column: span 2; flex-direction: row; align-items: center; justify-content: flex-start; gap: 16px; }
    @media (max-width: 960px) { .kpi-row { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); } .kpi-wide { grid-column: span 2; } }
    @media (max-width: 520px) { .kpi-wide { grid-column: span 1; } }
    .kpi strong { display: block; font-size: 22px; line-height: 1.2; }
    .kpi span { font-size: 11px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
    .ring-wrap { position: relative; width: 80px; height: 80px; flex-shrink: 0; }
    .ring-label { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 800; font-size: 16px; color: #10b981; }
    .controls { margin: 22px auto 16px; padding: 0 24px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; }
    .pill { border: 1px solid var(--border); background: var(--card); color: var(--text); padding: 7px 14px; border-radius: 999px; cursor: pointer; font-weight: 600; font-size: 13px; }
    .pill.active { background: #4f46e5; color: #fff; border-color: #4f46e5; }
    .search { padding: 9px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); color: var(--text); min-width: 240px; font-size: 14px; }
    .list { padding: 0 24px 40px; }
    .req-card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 4px 12px rgba(15,23,42,0.04); }
    .req-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .req-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .req-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .iter-tag { background: #e0e7ff; color: #3730a3; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; }
    .method { font-size: 11px; font-weight: 800; padding: 4px 9px; border-radius: 6px; color: #fff; letter-spacing: 0.4px; }
    .m-POST { background: #10b981; } .m-GET { background: #0ea5e9; } .m-PUT { background: #f59e0b; } .m-DELETE { background: #f43f5e; }
    .req-name { font-weight: 700; font-size: 15px; }
    .req-url { font-size: 12px; color: var(--muted); word-break: break-all; }
    .http-badge { font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 8px; }
    .http-ok { background: #dcfce7; color: #166534; } .http-warn { background: #fef3c7; color: #92400e; } .http-bad { background: #fee2e2; color: #991b1b; }
    .ms-pill { font-size: 12px; color: var(--muted); font-weight: 600; background: var(--bg); padding: 4px 9px; border-radius: 8px; }
    .state-pill { font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 999px; }
    .st-pass { background: #10b981; color: #fff; } .st-fail { background: #ef4444; color: #fff; }
    .lat-track { height: 5px; background: var(--bg); border-radius: 999px; margin: 12px 0; overflow: hidden; }
    .lat-fill { height: 100%; background: linear-gradient(90deg, #06b6d4, #6366f1); border-radius: 999px; }
    .checks { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px; }
    .check { display: flex; gap: 8px; align-items: start; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
    .check-pass { background: rgba(16,185,129,0.1); color: #059669; } .check-fail { background: rgba(239,68,68,0.12); color: #dc2626; }
    .err-msg { font-size: 12px; margin-top: 2px; opacity: 0.9; }
    details { margin-top: 12px; border-top: 1px dashed var(--border); padding-top: 10px; }
    summary { cursor: pointer; font-size: 13px; font-weight: 600; color: #6366f1; }
    .payload-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; margin-top: 10px; }
    .payload-grid h4 { margin: 0 0 6px; font-size: 12px; color: var(--muted); text-transform: uppercase; }
    pre { margin: 0; background: var(--code-bg); color: var(--code-text); padding: 12px; border-radius: 10px; font-size: 12px; overflow-x: auto; max-height: 240px; }
  </style>
</head>
<body>
  <div class="hero">
    <div class="wrap hero-top">
      <div>
        <h1>Restful Booker API — Newman Report</h1>
        <p>Powered by Newman CLI &bull; Collection: ${esc(data.collection.info.name)} &bull; ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC</p>
      </div>
      <button class="theme-btn" onclick="document.body.classList.toggle('dark')">Toggle Dark / Light</button>
    </div>
  </div>
  <div class="wrap kpi-row">
    <div class="kpi kpi-wide">
      <div class="ring-wrap">
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="34" stroke="#e2e8f0" stroke-width="7" fill="none"/>
          <circle cx="40" cy="40" r="34" stroke="#10b981" stroke-width="7" fill="none" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}" stroke-linecap="round" transform="rotate(-90 40 40)"/>
        </svg>
        <div class="ring-label">${passRate}%</div>
      </div>
      <div><strong>${passedAssertions}/${totalAssertions}</strong><span>Assertions Passed</span></div>
    </div>
    <div class="kpi"><strong>${stats.iterations.total}</strong><span>CSV Iterations</span></div>
    <div class="kpi"><strong>${stats.requests.total}</strong><span>Total Requests</span></div>
    <div class="kpi"><strong style="color:${failedAssertions ? '#ef4444' : '#10b981'}">${failedAssertions}</strong><span>Failed Tests</span></div>
    <div class="kpi"><strong>${durationSec}s</strong><span>Total Duration</span></div>
    <div class="kpi"><strong>${avgMs} ms</strong><span>Avg Response</span></div>
  </div>
  <div class="wrap controls">
    <div class="pills">
      <button class="pill active" onclick="filterStatus('all', this)">All</button>
      <button class="pill" onclick="filterStatus('pass', this)">Passed</button>
      <button class="pill" onclick="filterStatus('fail', this)">Failed</button>
      ${iterButtons}
    </div>
    <input class="search" type="text" placeholder="Search request or URL..." oninput="searchCards(this.value)" />
  </div>
  <div class="wrap list" id="cards">${cards}</div>
  <script>
    let curStatus = 'all', curIter = 'all', curText = '';
    function applyFilters() {
      document.querySelectorAll('.req-card').forEach(c => {
        const sOk = curStatus === 'all' || c.dataset.status === curStatus;
        const iOk = curIter === 'all' || c.dataset.iter === String(curIter);
        const tOk = !curText || c.dataset.search.includes(curText);
        c.style.display = (sOk && iOk && tOk) ? '' : 'none';
      });
    }
    function filterStatus(s, btn) { curStatus = s; curIter = 'all'; document.querySelectorAll('.pill').forEach(b => b.classList.remove('active')); btn.classList.add('active'); applyFilters(); }
    function filterIter(i, btn) { curIter = i; curStatus = 'all'; document.querySelectorAll('.pill').forEach(b => b.classList.remove('active')); btn.classList.add('active'); applyFilters(); }
    function searchCards(v) { curText = v.trim().toLowerCase(); applyFilters(); }
  </script>
</body>
</html>`;

fs.writeFileSync('custom-report.html', html, 'utf-8');
console.log('Fixed custom-report.html generated!');
