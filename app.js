{
const SCHOOLS = {
  amjad: { key: "amjad", short: "Al-Amjad", name: "Al-Amjad International School", logo: "amjad.png", acc: "#1597cf", ar: "مدارس الأمجاد العالمية" },
  nahda: { key: "nahda", short: "Al-Nahda", name: "Al-Nahda International School", logo: "nahda.png", acc: "#1b84a6", ar: "مدارس المتقدمة العالمية – النهضة" }
};
const GS = "Google Sheets", GM = "Gmail";
const TOOLS = window.NABD_TOOLS;
const WALK_TOOL = { id: "walk", kind: "dl", label: "Walkthrough", title: "Learning Walkthrough", source: "Nabd walkthrough record", rtl: false,
  scale: [{ v: 0, t: "—" }, { v: 1, t: "No" }, { v: 2, t: "Partly" }, { v: 3, t: "Yes" }], focus: [], pre: [],
  groups: [{ name: "Look-fors", items: TOOLS.walk.map(([c, t]) => ({ k: c, title: t, look: "" })) }], voice: [], voiceLabel: "",
  debrief: [["praise", "What went well"], ["next", "One next step"]] };
/* Duty days: Al-Amjad on Monday and Tuesday, Al-Nahda on Sunday, Wednesday and Thursday */
const DUTY = { amjad: ["Mon", "Tue"], nahda: ["Sun", "Wed", "Thu"] };
const WDS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const schoolOfDay = (d) => { const w = WDS[(d || new Date()).getDay()]; return DUTY.amjad.includes(w) ? "amjad" : DUTY.nahda.includes(w) ? "nahda" : null; };
const dutyIso = (school, isoD) => { const d = new Date(isoD + "T12:00:00"); for (let i = 0; i < 8; i++) { if ((DUTY[school] || []).includes(WDS[d.getDay()])) break; d.setDate(d.getDate() + 1); } return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const nextDuty = (school) => { const t = new Date(); const ti = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); return dutyIso(school, ti); };
window.scrollTo = (x, y) => { const m = document.getElementById("view"); if (m) m.scrollTop = typeof x === "object" ? (x.top || 0) : (y || 0); };
const OBS = { name: "Mohamed Saber Ramadan", role: "Academic Director", ar: "محمد صابر رمضان – المدير الأكاديمي" };
const st = { school: "amjad", view: "home", data: {}, period: {}, teacher: null, emails: {}, visits: [], V: null, W: null, msg: {}, pdf: null, cfg: {} };
try { st.cfg = JSON.parse(localStorage.getItem("nabd.cfg") || "{}"); } catch (e) { }
const ready = () => !!(st.cfg.url && st.cfg.pin);
const $ = s => document.querySelector(s);
const view = $("#view");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isAr = s => /[؀-ۿ]/.test(s || "");
const dir = s => isAr(s) ? ' dir="rtl"' : "";
const pct = x => x == null || isNaN(x) ? "–" : Math.round(x * 100) + "%";
const grade = x => x == null ? "X" : x >= .9 ? "A" : x >= .8 ? "B" : x >= .7 ? "C" : "D";
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const nice = s => { if (!s) return ""; const d = new Date(s + "T12:00:00"); return isNaN(d) ? s : d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }); };
const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
function parseWeek(code) {
  const m = /^(W\d+)\s*\|\s*(\d+)\s+(\w{3})\s*-\s*(\d+)\s+(\w{3})\s+(\d{4})/.exec(code || ""); if (!m) return null;
  const ey = +m[6], sm = MON[m[3]], em = MON[m[5]], sy = sm > em ? ey - 1 : ey;
  const start = new Date(sy, sm, +m[2]);
  return { code, short: m[1], start, end: new Date(ey, em, +m[4]), month: start.toLocaleString("en-US", { month: "long", year: "numeric" }) };
}
const num = v => { if (v == null || v === "") return null; const s = String(v).trim(); if (s.endsWith("%")) return parseFloat(s) / 100; const n = parseFloat(s); return isNaN(n) ? null : n; };

/* ---------- backend (Google Apps Script) ---------- */
async function api(action, payload) {
  if (!ready()) throw new Error("Open Settings and add your Apps Script link and PIN.");
  let res;
  try {
    res = await fetch(st.cfg.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ action, pin: st.cfg.pin }, payload || {})) });
  } catch (e) { throw new Error("No connection to your Apps Script. Check the internet and the link in Settings."); }
  let j; try { j = await res.json(); } catch (e) { throw new Error("The Apps Script link didn't answer correctly. Use the Web app URL (ending in /exec) and set access to Anyone."); }
  if (!j.ok) throw new Error(j.error || "The Apps Script reported an error.");
  return j.data;
}
const errText = e => (e && e.message) || String(e);

const cacheGet = k => { try { return JSON.parse(localStorage.getItem("nabd.cache." + k) || "null"); } catch (e) { return null; } };
const cacheSet = (k, R) => { try { localStorage.setItem("nabd.cache." + k, JSON.stringify(R)); } catch (e) { } };
async function loadSchool(k) {
  const first = !(st.data[k] && st.data[k].teachers);
  if (first) { const c = cacheGet(k); if (c && c.R) { try { applyLoad(k, c.R, new Date(c.at)); } catch (e) { } } }
  st.data[k] = Object.assign(st.data[k] || {}, { loading: true, error: null });
  if (!st.data[k].teachers) render();
  try {
    const R = await api("load", { school: k, lite: true });
    const old = cacheGet(k); if (old && old.R && old.R.extra && !R.extra) R.extra = old.R.extra;
    applyLoad(k, R, new Date()); cacheSet(k, { R, at: Date.now() }); render(); loadPlan(k);
    api("extra", { school: k }).then(X => { R.extra = X; cacheSet(k, { R, at: Date.now() }); const d = st.data[k]; if (!d || !X || X.error) return;
      Object.assign(d, { ranks: X.ranks || null, badges: X.badges || {}, coords: X.coords || {}, recips: X.recips || "", me: X.me || "", auto: X.auto || null }); if (X.results) { st.results = st.results || {}; st.results[k] = X.results; } if (st.school === k && /home|profile|rank|coords/.test(st.view)) render(); }).catch(() => { });
  } catch (e) { if (st.data[k] && st.data[k].teachers) { st.data[k].loading = false; st.data[k].stale = errText(e); render(); } else { st.data[k] = { loading: false, error: errText(e) }; render(); } }
}
function applyLoad(k, R, at) {
  {
    const tch = R.teachers, ev = R.ev, wk = R.weeks, opt = R.opts, cl = R.classera, log = R.log;
    Object.assign(st.emails, R.emails || {});
    const evNames = new Set(ev.map(r => r[1]).filter(Boolean));
    const teachers = tch.filter(r => r[0] && r[0] !== "Total" && (!evNames.size || evNames.has(r[0]))).map(r => ({ name: r[0], subject: r[1] || "", stage: r[2] || "", periods: r[3], nat: r[4], mobile: r[5] || "", classes: r[12] || "", en: r[13] || r[0], lang: r[14] || "Arabic", email: /@/.test(r[15] || "") ? String(r[15]).trim() : "" }));
    teachers.forEach(t => { const key = k + "|" + t.name; if (!st.emails[key] && t.email) st.emails[key] = t.email; });
    const emailList = [...new Set(teachers.map(t => t.email).concat((R.otherEmails || []).map(r => String(r[0] || "").trim())).filter(x => /@/.test(x)))];
    const weeks = wk.map(r => parseWeek(r[0])).filter(Boolean);
    const weekMap = {}; weeks.forEach(w => weekMap[w.code] = w);
    const rows = ev.map((r, i) => ({ row: i + 3, week: r[0], teacher: r[1], grade: r[2], overall: num(r[4]), rating: r[5], checklist: num(r[6]), obs: num(r[7]), lp: num(r[8]), visits: num(r[11]) || 0, walks: num(r[12]) || 0, strength: r[13] || "", area: r[14] || "", action: r[15] || "" })).filter(r => r.week && r.teacher);
    const today = new Date(); today.setHours(12);
    const cur = weeks.filter(w => w.start <= today).pop() || weeks[0];
    const classera = cl.filter(r => r[0] && r[1]).map(r => ({ week: r[0], teacher: r[1], periods: num(r[3]), preps: num(r[4]) }));
    const vlog = log.filter(r => r[0]).map(r => ({ date: r[0], week: r[1], teacher: r[2], subject: r[3], type: r[4], tool: r[5], score: r[6], score5: r[7], strength: r[8], area: r[9], action: r[10], follow: r[11], sent: r[12], obs: r[13] || "", note: r[14] || "" }));
    const tt = (R.timetable || []).filter(r => r[0] && r[2]).map(r => ({ teacher: r[0], day: r[2], period: String(r[3]), time: r[4] || "", subject: r[5] || "", cls: r[6] || "" }));
    st.data[k] = { loading: false, teachers, weeks, weekMap, rows, current: cur && cur.code, classera, vlog, tt, emailList, pd: R.pd || null, tom: R.tom || [], ranks: (R.extra || {}).ranks || null, auto: (R.extra || {}).auto || null, badges: (R.extra || {}).badges || {}, coords: (R.extra || {}).coords || {}, recips: (R.extra || {}).recips || "", me: (R.extra || {}).me || "",
      opts: { s: opt.map(r => r[0]).filter(Boolean), a: opt.map(r => r[1]).filter(Boolean), p: opt.map(r => r[2]).filter(Boolean) }, at: at || new Date() };
    if (!st.period[k] && cur) st.period[k] = { month: cur.month, week: "all" };
    if ((R.extra || {}).results) { st.results = st.results || {}; st.results[k] = R.extra.results; }
  }
}
async function loadVisits() { try { const r = await api("visits"); st.visits = r.visits || []; if (st.view === "home" || st.view === "history") render(); } catch (e) { } }

/* ---------- analysis ---------- */
function inPeriod(d, wcode) {
  const P = st.period[st.school] || {}; const w = d.weekMap[wcode]; if (!w) return false;
  return P.week && P.week !== "all" ? wcode === P.week : w.month === P.month;
}
function stats(d) {
  const by = {};
  d.teachers.forEach(t => by[t.name] = { t, sum: 0, n: 0, visits: 0, walks: 0 });
  d.rows.forEach(r => {
    const s = by[r.teacher]; if (!s || !inPeriod(d, r.week)) return;
    if (r.overall != null) { s.sum += r.overall; s.n++; }
    s.visits += r.visits; s.walks += r.walks;
  });
  return Object.values(by).map(s => Object.assign(s, { avg: s.n ? s.sum / s.n : null }));
}
function monthVisits(d, name, month) {
  return d.rows.filter(r => r.teacher === name && d.weekMap[r.week] && d.weekMap[r.week].month === month).reduce((a, r) => a + r.visits, 0);
}

/* ---------- views ---------- */
function header() {
  document.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.school === st.school));
  const tab = ({ profile: "teachers", rank: "teachers", auto: "more", mplan: "more", pd: "more", reports: "more", coords: "more", history: "more", settings: "more" })[st.view] || st.view;
  document.querySelectorAll(".tabs button").forEach(b => b.dataset.v === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  document.documentElement.style.setProperty("--acc", SCHOOLS[st.school].acc);
  const gr = document.getElementById("greet"); if (gr) { const h = new Date().getHours(); gr.textContent = h < 12 ? "Good morning · صباح الخير" : h < 17 ? "Good afternoon · مساء الخير" : "Good evening · مساء الخير"; }
}
function render() { renderCore(); try { afterRender(); } catch (e) { console.error(e); } }
function renderCore() {
  header();
  if (st.view === "settings" || !ready()) return renderSettings();
  const d = st.data[st.school];
  const okd = o => o && st.data[o.school] && st.data[o.school].weeks;
  if (st.view === "visit" && st.V) { if (okd(st.V)) return renderVisit(); view.innerHTML = `<div class="loading">Opening the visit\u2026</div>`; return; }
  if (st.view === "walk" && st.W) { if (okd(st.W)) return renderWalk(); view.innerHTML = `<div class="loading">Opening the walkthrough\u2026</div>`; return; }
  if (st.view === "history") return renderHistory();
  if (st.view === "meeting" && st.M) { if (st.data[st.M.school] && st.data[st.M.school].weeks) return renderMeeting(); }
  if (st.view === "notice" && st.N) { if (st.data[st.N.school] && st.data[st.N.school].weeks) return renderNotice(); }
  if (!d || d.loading && !d.teachers) { view.innerHTML = `<div class="loading">Reading the ${esc(SCHOOLS[st.school].short)} tracker…</div>`; return; }
  if (d.error) { view.innerHTML = `<div class="card"><h2>Couldn't read the tracker</h2><p class="status err">${esc(d.error)}</p><button class="btn" data-act="reload">Try again</button></div>`; return; }
  if (st.view === "now") return renderNow();
  if (st.view === "more") return renderMore();
  if (st.view === "reports") return renderReports(d);
  if (st.view === "coords") return renderCoords(d);
  if (st.view === "auto") return renderAuto(d);
  if (st.view === "mplan") return renderMPlan(d);
  if (st.view === "rank" && st.teacher) return renderRank(d);
  if (st.view === "teachers") return renderTeachers(d);
  if (st.view === "sweep") return renderSweep(d);
  if (st.view === "pd") return renderPD(d);
  if (st.view === "profile" && st.teacher) return renderProfile(d);
  if (st.view === "visit") return renderPick(d, "visit");
  if (st.view === "walk") return renderPick(d, "walk");
  renderHome(d);
}
function periodSelect(d) {
  const P = st.period[st.school]; const months = [...new Set(d.weeks.map(w => w.month))];
  const wks = d.weeks.filter(w => w.month === P.month);
  return `<div class="sel"><div><label class="f" for="pm">Month</label><select id="pm" data-act="pmonth">${months.map(m => `<option${m === P.month ? " selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
  <div><label class="f" for="pw">Week</label><select id="pw" data-act="pweek"><option value="all">All weeks</option>${wks.map(w => `<option value="${esc(w.code)}"${w.code === P.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select></div></div>`;
}
function renderHome(d) {
  const S = SCHOOLS[st.school], P = st.period[st.school];
  const ss = stats(d).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  const ev = ss.filter(s => s.avg != null); const avg = ev.length ? ev.reduce((a, s) => a + s.avg, 0) / ev.length : null;
  const cnt = g => ev.filter(s => grade(s.avg) === g).length;
  const visits = ss.reduce((a, s) => a + s.visits, 0), walks = ss.reduce((a, s) => a + s.walks, 0);
  const notVisited = d.teachers.filter(t => !monthVisits(d, t.name, P.month));
  const today = iso(new Date());
  const meetIds = new Set(st.visits.filter(v => v.kind === "meeting").map(v => v.visitId));
  const due = st.visits.filter(v => v.kind !== "meeting" && v.toolId !== "walk" && v.school === st.school && !meetIds.has(v.id) && v.date >= iso(new Date(Date.now() - 21 * 864e5))).sort((a, b) => a.date < b.date ? 1 : -1);
  const fus = st.visits.filter(v => v.kind !== "meeting" && v.school === st.school && v.followUp && !v.followDone && v.followUp <= iso(new Date(Date.now() + 7 * 864e5))).sort((a, b) => a.followUp < b.followUp ? -1 : 1);
  const label = P.week === "all" ? P.month : P.week;
  view.innerHTML = `
  <h1>${esc(S.short)} · ${esc(label)}</h1>
  <p class="mut small">From the ${esc(S.short)} teacher tracker · read ${d.at ? d.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""} <button class="chip" data-act="reload">Refresh</button> <button class="chip" data-act="gohist">Visit history</button></p>
  ${periodSelect(d)}
  <div class="kpis">
    <div class="kpi"><b>${ev.length}/${d.teachers.length}</b><span>Teachers evaluated</span></div>
    <div class="kpi"><b>${pct(avg)}</b><span>Average overall</span></div>
    <div class="kpi"><b>${cnt("A")}</b><span>Grade A</span></div>
    <div class="kpi"><b>${cnt("C") + cnt("D")}</b><span>Grade C / D</span></div>
    <div class="kpi"><b>${visits}</b><span>Class visits</span></div>
    <div class="kpi"><b>${walks}</b><span>Walkthroughs</span></div>
  </div>
  <div class="card"><h2 style="margin-top:0">${P.week === "all" ? "Monthly ranking" : "Weekly ranking"}</h2>
  <ol class="rank">${ss.map((s, i) => `<li data-act="open" data-t="${esc(s.t.name)}"><span class="n">${i + 1}</span>
    <div><div class="nm"${dir(s.t.name)}>${esc(s.t.name)}</div><div class="small mut">${esc(s.t.subject)} · ${esc(s.t.stage)}${s.visits ? ` · ${s.visits} visit${s.visits > 1 ? "s" : ""}` : ""}</div>
    <div class="bar"><i style="width:${s.avg == null ? 0 : Math.round(s.avg * 100)}%"></i></div></div>
    <span class="pct">${pct(s.avg)}<span class="g g${grade(s.avg)}">${s.avg == null ? "–" : grade(s.avg)}</span></span></li>`).join("")}</ol></div>
  <div class="card"><h2 style="margin-top:0">Not visited in ${esc(P.month)} (${notVisited.length})</h2>
  ${notVisited.length ? `<div class="chips">${notVisited.map(t => `<button class="chip" data-act="startvisit" data-t="${esc(t.name)}"${dir(t.name)}>${esc(t.name)}</button>`).join("")}</div><p class="small mut">Tap a name to start a class visit.</p>` : `<p class="mut">Every teacher has had a class visit this month.</p>`}</div>
  ${(d.tom && d.tom[1] && d.tom[1][0]) ? `<div class="card"><h2 style="margin-top:0">🏆 Teacher of the Month</h2><p style="font-size:18px;margin:4px 0"${dir(d.tom[1][0])}><b>${esc(d.tom[1][0])}</b></p><p class="small mut">${esc(d.tom[2] ? d.tom[2][0] : "")}</p>
    <p class="small">Stage winners: ${[1, 2, 3].map(i => d.tom[i] && d.tom[i][11] ? `${esc(d.tom[i][10])}: <b>${esc(d.tom[i][11])}</b>` : "").filter(Boolean).join(" · ")}</p>
    <button class="btn green" data-act="notice" data-type="tom" data-t="${esc(d.tom[1][0])}">Send congratulations</button></div>` : ""}
  ${due.length ? `<div class="card"><h2 style="margin-top:0">🤝 One-to-one meetings due (${due.length})</h2>${due.map(v => `<div class="item"><div><b${dir(v.teacher)}>${esc(v.teacher)}</b><div class="small mut">Class visit · ${esc(nice(v.date))}</div></div><button class="chip" data-act="meet" data-id="${esc(v.id)}">Start</button></div>`).join("")}</div>` : ""}
  <div class="card"><h2 style="margin-top:0">Follow-ups due</h2>
  ${fus.length ? fus.map(v => `<div class="item"><div><b${dir(v.teacher)}>${esc(v.teacher)}</b><div class="small mut">${esc(v.planGoal || v.toolLabel || "")}</div></div><div class="row"><span class="tag" style="${v.followUp < today ? "color:var(--bad)" : ""}">${esc(nice(v.followUp))}</span><button class="chip" data-act="fudone" data-id="${esc(v.id)}">Done</button></div></div>`).join("") : `<p class="mut">No follow-ups due in the next 7 days.</p>`}</div>`;
}
function renderTeachers(d) {
  const q = (st.q || "").toLowerCase();
  const list = d.teachers.filter(t => !q || (t.name + t.en + t.subject).toLowerCase().includes(q));
  const last = name => { const r = d.rows.filter(x => x.teacher === name && x.overall != null).pop(); return r ? r.overall : null; };
  view.innerHTML = `<h1>${esc(SCHOOLS[st.school].short)} teachers</h1>
  <input id="tq" placeholder="Search name or subject" value="${esc(st.q || "")}" data-act="search" aria-label="Search">
  <div class="card">${["Primary", "Intermediate", "Secondary"].map(stg => {
    const g = list.filter(t => t.stage === stg); if (!g.length) return "";
    return `<h2 style="margin-top:6px">${stg}</h2>` + g.map(t => `<div class="item" data-act="open" data-t="${esc(t.name)}"><div><b${dir(t.name)}>${esc(t.name)}</b><div class="small mut">${esc(t.subject)}</div></div><span class="pct">${pct(last(t.name))}<span class="g g${grade(last(t.name))}">${last(t.name) == null ? "–" : grade(last(t.name))}</span></span></div>`).join("");
  }).join("") || `<p class="empty">No teacher matches.</p>`}</div>`;
}
function spark(points) {
  if (points.length < 2) return `<p class="mut small">Not enough weeks yet for a trend.</p>`;
  const W = 600, H = 120, P = 18; const xs = i => P + i * (W - 2 * P) / (points.length - 1); const ys = v => H - P - v * (H - 2 * P);
  const d = points.map((p, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Weekly overall trend">
  <line x1="${P}" x2="${W - P}" y1="${ys(.9)}" y2="${ys(.9)}" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="4 4"/>
  <path d="${d}" fill="none" stroke="var(--acc)" stroke-width="3" vector-effect="non-scaling-stroke"/>
  ${points.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.v)}" r="4" fill="var(--acc)"/>`).join("")}</svg>
  <div class="row small mut" style="justify-content:space-between"><span>${esc(points[0].w)}</span><span>dashed line = 90% (grade A)</span><span>${esc(points[points.length - 1].w)}</span></div>`;
}
function renderProfile(d) {
  const t = d.teachers.find(x => x.name === st.teacher); if (!t) { st.view = "teachers"; return render(); }
  const rows = d.rows.filter(r => r.teacher === t.name);
  const pts = rows.filter(r => r.overall != null).map(r => ({ v: r.overall, w: r.week.slice(0, 3) }));
  const cl = d.classera.filter(c => c.teacher === t.name).sort((a, b) => a.week < b.week ? 1 : -1)[0];
  const visits = rows.reduce((a, r) => a + r.visits, 0), walks = rows.reduce((a, r) => a + r.walks, 0);
  const lastArea = rows.filter(r => r.area).pop();
  const logs = d.vlog.filter(v => v.teacher === t.name).slice().reverse();
  const key = st.school + "|" + t.name;
  const nApp = d.vlog.filter(v => v.teacher === t.name && v.type === "Appreciation").length, nWarn = d.vlog.filter(v => v.teacher === t.name && v.type === "Warning").length;
  const pr = pdRow(d, t.name); const res = ((st.results || {})[st.school] || {})[t.name];
  view.innerHTML = `<button class="chip" data-act="back">← Teachers</button>
  <h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut">${esc(t.subject)} · ${esc(t.stage)} · ${esc(t.classes)}</p>
  <div class="kpis"><div class="kpi"><b>${pct(pts.length ? pts[pts.length - 1].v : null)}</b><span>Latest week overall</span></div>
  <div class="kpi"><b>${cl && cl.periods ? pct(cl.preps / cl.periods) : "–"}</b><span>Classera lesson prep ${cl ? esc(cl.week) : ""}</span></div>
  <div class="kpi"><b>${visits}</b><span>Class visits</span></div><div class="kpi"><b>${walks}</b><span>Walkthroughs</span></div>
  <div class="kpi"><b>🌟 ${nApp}</b><span>Appreciations</span></div><div class="kpi"><b>⚠️ ${nWarn}</b><span>Warnings</span></div>
  <div class="kpi" data-act="pdteach2" data-t="${esc(t.name)}"><b>${pr ? esc(pr.hours || "0") + " h" : "–"}</b><span>PD ${pr ? esc(pr.badge || "") : ""}</span></div><div class="kpi"><b>${res ? pct(res.avg) : "–"}</b><span>Student results${res ? "" : " (after a sweep)"}</span></div></div>
  <div class="card"><h2 style="margin-top:0">Weekly overall</h2>${spark(pts)}${lastArea ? `<p class="small">Last area to improve: <b>${esc(lastArea.area)}</b> (${esc(lastArea.week.slice(0, 3))})</p>` : ""}</div>
  <div class="btns"><button class="btn" data-act="startvisit" data-t="${esc(t.name)}">Start class visit</button><button class="btn green" data-act="startwalk" data-t="${esc(t.name)}">Record walkthrough</button></div>
  <div class="btns"><button class="btn alt" data-act="notice" data-type="thanks" data-t="${esc(t.name)}">🌟 Appreciation</button><button class="btn alt" data-act="notice" data-type="warning" data-t="${esc(t.name)}">⚠️ Warning</button></div>
  <div class="card"><h2 style="margin-top:0">Contact</h2><p class="small mut">Mobile ${esc(t.mobile || "not in tracker")} · messages in ${esc(t.lang)}</p>
  <label class="f" for="em">Teacher email</label><div class="row"><input id="em" type="email" class="grow" list="em-list" value="${esc(st.emails[key] || "")}" placeholder="Choose from the school's list" autocomplete="off"><button class="btn alt" data-act="saveemail" data-k="${esc(key)}">Save</button></div><datalist id="em-list">${(d.emailList || []).map(x => `<option value="${esc(x)}">`).join("")}</datalist>${st.msg.email ? `<div class="status ok">${esc(st.msg.email)}</div>` : ""}</div>
  <div class="card"><h2 style="margin-top:0">Visit history</h2>${logs.length ? logs.map(v => `<div class="item"><div><b>${esc(v.type)}</b> <span class="small mut">${esc(v.tool)}</span><div class="small mut">${esc(v.area || v.action || "")}</div></div><div style="text-align:right"><span class="tag">${esc(v.date)}</span><div class="small">${esc(v.score5 ? v.score5 + "/5" : v.score || "")}</div></div></div>`).join("") : `<p class="mut">No visits or walkthroughs recorded yet.</p>`}</div>`;
}
function renderPick(d, kind) {
  view.innerHTML = `<h1>${kind === "visit" ? "New class visit" : "New walkthrough"}</h1><p class="mut">${esc(SCHOOLS[st.school].short)} · choose the teacher</p>
  <div class="card">${d.teachers.map(t => `<div class="item" data-act="${kind === "visit" ? "startvisit" : "startwalk"}" data-t="${esc(t.name)}"><div><b${dir(t.name)}>${esc(t.name)}</b><div class="small mut">${esc(t.subject)} · ${esc(t.stage)}</div></div><span class="tag">${monthVisits(d, t.name, (st.period[st.school] || {}).month) ? "visited" : "not yet"}</span></div>`).join("")}</div>`;
}

/* ---------- class visit ---------- */
function teacherOf(V) { return (st.data[V.school].teachers || []).find(t => t.name === V.teacher) || { name: V.teacher }; }
/* ---------- timetable ---------- */
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WDL = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };
const dayOf = iso => WD[new Date(iso + "T12:00:00").getDay()];
function sessions(V) { const d = st.data[V.school]; if (!d || !d.tt || !V.date) return []; const wd = dayOf(V.date); return d.tt.filter(x => x.teacher === V.teacher && x.day === wd).sort((a, b) => +a.period - +b.period); }
function weekFor(d, iso) { const dt = new Date(iso + "T12:00:00"); const w = d.weeks.find(w => dt >= w.start && dt < new Date(w.start.getTime() + 7 * 864e5)); return w && w.code; }
function useSession(V, x) { V.session = x.day + x.period; V.period = `Period ${x.period} \u00b7 ${x.time}`; V.grade = x.cls; V.subject = x.subject;
  if (/^\s*(grade\s*)?[456](?!\d)/i.test(String(x.cls || ""))) { if (V.toolId === "walk") { if (!V.theme) V.theme = "online"; } else if (!V.modeManual) V.mode = "online"; } else if (V.toolId !== "walk" && V.mode === "online" && !V.modeManual) V.mode = "inperson"; }
function autoSession(V) {
  const d = st.data[V.school]; const w = d && weekFor(d, V.date); if (w) V.week = w;
  const list = sessions(V); V.session = "";
  if (!list.length) return;
  let pick = list.length === 1 ? list[0] : null;
  if (V.date === iso(new Date())) {
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const hm = (h, mi) => (h < 6 ? h + 12 : h) * 60 + mi; /* 1:00 = 1 pm */
    const m = x => { const t = (x.time.match(/(\d+):(\d+)\s*-\s*(\d+):(\d+)/) || []); return t.length ? [hm(+t[1], +t[2]), hm(+t[3], +t[4])] : null; };
    pick = list.find(x => { const r = m(x); return r && mins >= r[0] - 5 && mins <= r[1]; }) || pick;
  }
  if (pick) useSession(V, pick);
}
function sessionPicker(V) {
  const wd = V.date ? dayOf(V.date) : ""; const list = sessions(V);
  if (wd === "Fri" || wd === "Sat") return `<div class="status">${WDL[wd]} is not a school day.</div>`;
  if (!st.data[V.school].tt || !st.data[V.school].tt.length) return `<p class="small mut">No timetable loaded yet. Update the Apps Script to the latest version to see each teacher's lessons.</p>`;
  if (!list.length) return `<div class="status">No lessons for this teacher on ${esc(WDL[wd] || "")} in the timetable.</div>`;
  return `<label class="f">Lessons on ${esc(WDL[wd])} \u2014 tap the one you're visiting</label><div class="chips">${list.map((x, i) => `<button class="chip" data-act="sess" data-i="${i}" aria-pressed="${V.session === x.day + x.period}">P${esc(x.period)} \u00b7 ${esc(x.time.replace(/\s/g, ""))} \u00b7 ${esc(x.cls)} \u00b7 ${esc(x.subject)}</button>`).join("")}</div>`;
}
/* Identity subjects (Arabic, Islamic Studies, Qur'an, Social Studies in Arabic / H&G) use the Arabic form; all other subjects the English form. */
const IDENTITY = /arab|islam|qur|quran|tahfe?e?z|noor|social studies \(arabic\)|h\s*&\s*g|history\s*(&|and)\s*geo|عرب|إسلام|اسلام|قرآن|القرآن|تحفيظ|توحيد|فقه|حديث|تفسير|اجتماع|تاريخ|جغراف|نور البيان/i;
const GENERIC = /qudrat|gat|activity|tamkeen|egat|نشاط/i;
function isIdentity(V) {
  const t = teacherOf(V); const s = V.subject || "";
  if (s && !GENERIC.test(s)) return IDENTITY.test(s) && !/english/i.test(s);
  if (s && GENERIC.test(s)) return /arab/i.test(t.lang || "");
  return IDENTITY.test(t.subject || "") && !/^(english|french|science|math)/i.test(t.subject || "") ;
}
function autoTool(V) {
  if (V.toolManual || V.toolId === "walk") return;
  const id = isIdentity(V);
  V.toolId = V.mode === "online" ? (id ? "online_ar" : "online") : (id ? "ip_ar" : "ip_en");
}
function newVisit(name) {
  const d = st.data[st.school]; const t = d.teachers.find(x => x.name === name);
  st.V = { id: "v" + Date.now(), school: st.school, teacher: name, mode: "inperson", toolId: "ip_en", week: d.current, date: iso(new Date()), period: "", grade: (t.classes || "").split(",")[0].trim(), topic: "", extra: {},
    data: { ratings: {}, ev: {}, notes: {}, focus: [], pre: {}, voice: [], voiceText: "", debrief: {} }, followUp: fuIso(st.school, iso(new Date(Date.now() + 14 * 864e5))), plan: null, tracker: { s: "", a: "", p: "" }, step: 0, done: {} };
  autoSession(st.V); autoTool(st.V); st.pdf = null; st.pdfErr = 0; st.msg = {}; st.view = "visit"; save(); render();
}
function tool(V) { return TOOLS[V.toolId]; }
function summary(V) {
  const T = V.toolId === "walk" ? walkTool(V) : tool(V); const r = V.data.ratings;
  if (T.kind === "rubric") {
    const vals = T.items.map(i => r[i.n]).filter(x => x > 0); const pts = vals.reduce((a, b) => a + b, 0); const mean = vals.length ? pts / vals.length : null;
    const s5 = mean == null ? null : Math.max(1, Math.min(5, Math.round(1 + (mean - 1) * 4 / 3))); const N = T.items.length;
    const lvl = mean == null || !T.levels ? "" : T.levels[Math.max(0, Math.min(3, Math.round(mean) - 1))];
    return { s5, mean, text: mean == null ? "" : `${pts}/${vals.length * 4} (mean ${mean.toFixed(2)}/4)`,
      cells: T.rtl ? [["مؤشرات مقدّرة", `${vals.length}/${N}`], ["المتوسط", mean == null ? "–" : mean.toFixed(2) + "/4"], T.levels ? ["المستوى العام", lvl || "–"] : ["مجموع الدرجات", `${pts}/${vals.length * 4}`], ["درجة المتتبع", s5 == null ? "–" : s5 + "/5"]] : [["Rated indicators", `${vals.length}/${N}`], ["Mean", mean == null ? "–" : mean.toFixed(2) + "/4"], T.levels ? ["Overall level", lvl || "–"] : ["Points", `${pts}/${vals.length * 4}`], ["Tracker score", s5 == null ? "–" : s5 + "/5"]] };
  }
  const keys = T.groups.flatMap(g => g.items.map(i => i.k)); const vs = keys.map(k => r[k]).filter(x => x > 0);
  if (V.toolId === "walk") { const yes = vs.filter(x => x === 3).length + vs.filter(x => x === 2).length * .5; return { s5: null, text: vs.length ? `${Math.round(yes / vs.length * 100)}% of look-fors seen` : "", cells: [["Look-fors checked", `${vs.length}/${keys.length}`], ["Seen", vs.length ? Math.round(yes / vs.length * 100) + "%" : "–"], ["Duration", (V.extra.minutes || "–") + " min"]] }; }
  const map = { 1: 2, 2: 4, 3: 5 }; const s5 = vs.length ? Math.round(vs.reduce((a, x) => a + map[x], 0) / vs.length) : null;
  const c = n => vs.filter(x => x === n).length; const mean = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  return { s5, mean, text: vs.length ? `S ${c(3)} · C ${c(2)} · E ${c(1)} (${vs.length} observed)` : "",
    cells: [[T.rtl ? "Strong (ق)" : "Strong", c(3)], [T.rtl ? "Consistent (م)" : "Consistent", c(2)], [T.rtl ? "Emerging (ن)" : "Emerging", c(1)], ["Tracker score", s5 == null ? "–" : s5 + "/5"]] };
}
const mins = t => t ? Math.max(1, Math.round((Date.now() - t) / 60000)) : 0;
setInterval(() => { const el = document.getElementById("timer"); const o = st.view === "walk" ? st.W : st.V; if (el && o && o.startedAt) el.textContent = `\u23f1 ${st.view === "walk" ? "In the room" : "Observing"} for ${mins(o.startedAt)} min \u00b7 started ${new Date(o.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`; }, 20000);
function save() { try { localStorage.setItem("nabd.V", JSON.stringify(st.V)); localStorage.setItem("nabd.W", JSON.stringify(st.W)); localStorage.setItem("nabd.M", JSON.stringify(st.M || null)); } catch (e) { } }
function setPath(o, path, v) { const p = path.split("."); let x = o; for (let i = 0; i < p.length - 1; i++) { x[p[i]] = x[p[i]] || {}; x = x[p[i]]; } x[p[p.length - 1]] = v; }
function getPath(o, path) { return path.split(".").reduce((x, k) => x == null ? x : x[k], o); }
const fld = (obj, path, label, type = "text", ph = "") => `<div><label class="f" for="f-${path}">${esc(label)}</label>${type === "area" ? `<textarea id="f-${path}" data-bind="${path}"${dir(label)} placeholder="${esc(ph)}">${esc(getPath(obj, path) || "")}</textarea>` : `<input id="f-${path}" type="${type}" data-bind="${path}" value="${esc(getPath(obj, path) || "")}" placeholder="${esc(ph)}">`}</div>`;
const scaleBtns = (T, key, cur) => `<div class="scale">${T.scale.map(o => `<button data-act="rate" data-k="${esc(key)}" data-v="${o.v}" aria-pressed="${cur === o.v}">${esc(o.t)}</button>`).join("")}</div>`;

function renderVisit() {
  const V = st.V; const d = st.data[V.school]; const t = teacherOf(V); const T = tool(V);
  const steps = `<div class="steps">${[0, 1, 2, 3].map(i => `<span class="${i <= V.step ? "on" : ""}"></span>`).join("")}</div>`;
  const head = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="vcancel">✕ Close</button><span class="small mut">${["Set up", "Observe", "Debrief & plan", "Finish & send"][V.step]}</span></div>
  <h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut small">${esc(t.subject || "")} · ${esc(SCHOOLS[V.school].short)}</p>${steps}`;
  let body = "";
  if (V.step === 0) {
    body = `<div class="card"><h2 style="margin-top:0">Learning mode</h2>
    <div class="toggle"><button data-act="mode" data-v="online" aria-pressed="${V.mode === "online"}"><b>Online learning</b><span class="small mut">MSC Remote Observation · 12 indicators, 1–4</span></button>
    <button data-act="mode" data-v="inperson" aria-pressed="${V.mode === "inperson"}"><b>In-person learning</b><span class="small mut">MSC Classroom Observation · 13 indicators, 4–1</span></button></div>
    ${V.mode === "online" ? `<label class="f">Visit form</label><div class="chips"><button class="chip" data-act="tool" data-v="online" aria-pressed="${V.toolId === "online"}">English</button><button class="chip" data-act="tool" data-v="online_ar" aria-pressed="${V.toolId === "online_ar"}">العربية</button></div>` : ""}
    ${V.mode === "inperson" ? `<label class="f">Visit form</label><div class="chips"><button class="chip" data-act="tool" data-v="ip_en" aria-pressed="${V.toolId === "ip_en"}">English · other subjects</button><button class="chip" data-act="tool" data-v="ip_ar" aria-pressed="${V.toolId === "ip_ar"}">العربية · مواد الهوية</button></div><p class="small mut">Chosen automatically from the lesson: Arabic, Islamic Studies, Qur'an and Social Studies (H&amp;G) use the Arabic form.</p>` : ""}</div>
    <div class="card" id="lessonbox"><h2 style="margin-top:0">Lesson</h2>
    ${sessionPicker(V)}
    <details${V.session ? "" : " open"}><summary class="small">Date, week, class and topic${V.session ? ` · ${esc(V.grade || "")} ${esc(V.subject || "")} · ${esc(V.week.slice(0, 3))}` : ""}</summary>
    ${fld(V, "date", "Date", "date")}
    <label class="f" for="f-week">Tracker week</label><select id="f-week" data-bind="week">${d.weeks.map(w => `<option${w.code === V.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select>
    <div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, "period", "Period / time", "text", "Period 3")}${fld(V, "grade", "Grade / class", "text", (t.classes || "").split(",")[0])}</div>
    ${fld(V, "subject", "Subject", "text", t.subject || "")}
    ${fld(V, "topic", "Lesson topic (optional)", "text")}
    ${T.extraFields ? `<div class="sel" style="grid-template-columns:1fr 1fr">${T.extraFields.filter(([k]) => k !== "duration").map(([k, l]) => fld(V, "extra." + k, l)).join("")}</div>` : ""}</details>
    <p class="small mut">The observation time is measured automatically from Next until the summary.</p></div>`;
  } else if (V.step === 1) {
    body = `<div class="status" id="timer">\u23f1 Observing for ${mins(V.startedAt)} min \u00b7 started ${new Date(V.startedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>`;
    if (T.kind === "rubric") {
      const nRated = T.items.filter(it => V.data.ratings[it.n] != null).length;
      body += `<div class="card${T.rtl ? " rtl" : ""}"><p class="small mut" style="margin-top:0">${T.levels ? (T.rtl ? "اختر تقديرًا واحدًا لكل مؤشر: ٤ فاعلية عالية · ٣ فعال · ٢ في طور التطور · ١ أولوية للتحسين · ش.غ شواهد غير كافية (لا تُحتسب). الشواهد بلمسة؛ الملاحظة المكتوبة اختيارية." : "One rating per indicator: 4 Highly Effective · 3 Effective · 2 Developing · 1 Priority for Improvement · N/O insufficient evidence (not scored). Evidence is one tap; a written note is optional.") : (T.rtl ? "ضع تقديرًا واحدًا لكل مؤشر؛ غ.م = لم تتح فرصة ملاحظة ولا يدخل في الحساب." : "Rate observed practice only. N/O = no fair opportunity (not scored).")}</p>
      <p class="small"><b>${nRated}/${T.items.length}</b> ${T.rtl ? "مؤشرًا مقدّرًا" : "rated"}</p>
      ${T.items.map((it, i) => { const r = V.data.ratings[it.n]; const ev = V.data.ev[it.n] || []; const note = V.data.notes[it.n] || "";
        const dom = i === 0 || T.items[i - 1].domain !== it.domain ? `<h2 style="margin:14px 0 4px">${esc(it.domain)}</h2>` : "";
        return `${dom}<div class="ind"><h3>${esc(it.n)} ${esc(it.title)}</h3><div class="small mut">${esc(it.look)}</div>
        ${scaleBtns(T, it.n, r)}${r > 0 ? `<div class="lv">${r}${T.levels ? " – " + esc(T.levels[r - 1]) : ""}: ${esc(it.r[r - 1])}</div>` : ""}
        <div class="chips" style="margin-top:6px">${it.ev.map(e => `<button class="chip" data-act="ev" data-k="${esc(it.n)}" data-v="${esc(e)}" aria-pressed="${ev.includes(e)}">${esc(e)}</button>`).join("")}<button class="chip" data-act="note" data-k="${esc(it.n)}" aria-pressed="${!!(note || (st.noteOpen || {})[it.n])}">${T.rtl ? "＋ ملاحظة" : "＋ Note"}</button></div>
        ${note || (st.noteOpen || {})[it.n] ? `<textarea data-bind="data.notes.${esc(it.n)}" placeholder="${T.rtl ? "الدقيقة، إجراء المعلم، استجابة الطالب" : "Minute, teacher action, student response"}" style="margin-top:6px;min-height:48px">${esc(note)}</textarea>` : ""}</div>`; }).join("")}</div>`;
    } else {
      const rt = T.rtl ? ' class="rtl"' : "";
      body += `<div${rt}><div class="card"><h2 style="margin-top:0">${T.rtl ? "محور الزيارة" : "Visit focus"}</h2><div class="chips">${T.focus.map(f => `<button class="chip" data-act="focus" data-v="${esc(f)}" aria-pressed="${V.data.focus.includes(f)}">${esc(f)}</button>`).join("")}</div></div>
      <div class="card"><h2 style="margin-top:0">${T.rtl ? "لقطة ما قبل الزيارة" : "Pre-visit snapshot"}</h2>${T.pre.map(([k, l, q]) => fld(V, "data.pre." + k, l + " — " + q, "area")).join("")}</div>
      ${T.groups.map(g => `<div class="card"><h2 style="margin-top:0">${esc(g.name)}</h2><p class="small mut">${esc(T.scaleNote)}</p>${g.items.map(it => `<div class="ind"><h3>${esc(it.title)}</h3><div class="small mut">${esc(it.look)}</div>${scaleBtns(T, it.k, V.data.ratings[it.k])}<textarea data-bind="data.notes.${it.k}" placeholder="${T.rtl ? "الشواهد والملاحظات" : "Evidence and notes"}" style="min-height:56px">${esc(V.data.notes[it.k] || "")}</textarea></div>`).join("")}</div>`).join("")}
      <div class="card"><h2 style="margin-top:0">${T.rtl ? "صوت الطلاب" : "Student voice"}</h2><div class="chips">${T.voice.map(f => `<button class="chip" data-act="voice" data-v="${esc(f)}" aria-pressed="${V.data.voice.includes(f)}">${esc(f)}</button>`).join("")}</div>${fld(V, "data.voiceText", T.voiceLabel, "area")}</div></div>`;
    }
  } else if (V.step === 2) {
    const sm = summary(V); const p = V.plan;
    const opts = (list, cur) => `<option value="">— keep tracker value —</option>` + list.map(o => `<option${o === cur ? " selected" : ""}>${esc(o)}</option>`).join("");
    const db = V.data.debrief || {};
    body = `<div class="card"><h2 style="margin-top:0">Summary</h2><div class="kpis">${sm.cells.map(([l, v]) => `<div class="kpi"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div><p class="small mut">Tracker score goes to Classroom Observation (1–5) in the Weekly Evaluation for ${esc(V.week.slice(0, 3))}.</p></div>
    <div class="card${T.rtl ? " rtl" : ""}"><h2 style="margin-top:0">${T.rtl ? "ملخص جاهز" : "Ready-made feedback"}</h2>
    <p class="small mut">${T.rtl ? "كتبه نبض من تقديراتك والشواهد التي اخترتها. لا حاجة للكتابة؛ عدّل فقط إن أردت." : "Written by Nabd from your ratings and evidence taps. Nothing to type; edit only if you want."}</p>
    ${T.debrief.map(([k, l]) => `<p style="margin:6px 0"><b>${esc(l)}:</b> ${esc(db[k] || "—")}</p>`).join("")}
    <p class="small">${T.rtl ? "المتابعة" : "Follow-up"}: <b>${esc(fuLbl(V.followUp, T.rtl))}</b> · ${esc(V.extra.duration || "")}</p>
    <details><summary class="small">${T.rtl ? "تعديل النصوص" : "Edit the texts"}</summary>${T.debrief.map(([k, l]) => fld(V, "data.debrief." + k, l, "area")).join("")}<div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, "extra.duration", "Observation duration (measured)")}${fld(V, "followUp", "Follow-up date", "date")}</div></details></div>
    <div class="card"><h2 style="margin-top:0">Development plan & tracker</h2>
    ${st.msg.plan ? `<div class="status ${st.msg.planErr ? "err" : ""}">${esc(st.msg.plan)}</div>` : ""}
    ${p ? `<p style="margin:6px 0"><b>Goal:</b> ${esc(p.goal)}</p><ol class="small" style="margin:4px 0 8px;padding-inline-start:20px">${(p.actions || []).map(a => `<li>${esc(a.action)} <span class="mut">(${esc(a.timeline)})</span></li>`).join("")}</ol>
      <p class="small mut">Tracker: ${esc([V.tracker.s, V.tracker.a, V.tracker.p].filter(Boolean).join(" · ") || "no change")}</p>
      <details><summary class="small">Edit plan, email and tracker entries</summary>${fld(V, "plan.goal", "Development goal", "area")}
      ${(p.actions || []).map((a, i) => `<details><summary>Action ${i + 1}</summary>${fld(V, `plan.actions.${i}.action`, "Action", "area")}<div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, `plan.actions.${i}.timeline`, "Timeline")}${fld(V, `plan.actions.${i}.support`, "Support / owner")}</div>${fld(V, `plan.actions.${i}.evidence`, "Evidence of progress")}</details>`).join("")}
      ${fld(V, "plan.emailSubject", "Email subject")}${fld(V, "plan.emailBody", "Email message (" + (t.lang || "Arabic") + ")", "area")}${fld(V, "plan.whatsapp", "WhatsApp message", "area")}
      <label class="f" for="ts">Strength</label><select id="ts" data-bind="tracker.s">${opts(d.opts.s, V.tracker.s)}</select>
      <label class="f" for="ta">Area to improve</label><select id="ta" data-bind="tracker.a">${opts(d.opts.a, V.tracker.a)}</select>
      <label class="f" for="tp">Action plan</label><select id="tp" data-bind="tracker.p">${opts(d.opts.p, V.tracker.p)}</select>
      <button class="btn alt" data-act="plan">Redraft from the ratings</button></details>` : `<button class="btn green" data-act="plan">Draft the development plan</button>`}</div>`;
  } else {
    body = finishPanel(V, t, "visit");
  }
  const nav = `<div class="btns">${V.step > 0 ? `<button class="btn alt" data-act="vstep" data-v="-1">Back</button>` : ""}${V.step < 3 ? `<button class="btn" data-act="vstep" data-v="1">${V.step === 2 ? "Review & send" : "Next"}</button>` : ""}</div>`;
  view.innerHTML = head + body + nav;
}
function emailField(V, t, id) {
  const key = V.school + "|" + V.teacher; const em = st.emails[key] || t.email || ""; const list = (st.data[V.school] || {}).emailList || [];
  return `<label class="f" for="${id}">Teacher email</label><input id="${id}" type="email" list="${id}-list" data-act="semail" data-k="${esc(key)}" value="${esc(em)}" placeholder="Tap to choose from the school's list" autocomplete="off">
  <datalist id="${id}-list">${list.map(x => `<option value="${esc(x)}">`).join("")}</datalist>${em ? "" : `<p class="small mut">Not matched yet: pick this teacher's address once and Nabd remembers it.</p>`}`;
}
function finishPanel(V, t, kind) {
  const m = st.msg; const T = V.toolId === "walk" ? walkTool(V) : tool(V);
  const line = (k) => m[k] ? `<div class="status ${m[k + "Err"] ? "err" : "ok"}">${esc(m[k])}</div>` : "";
  const db = V.data.debrief || {}; const ar = /arab/i.test(t.lang || "");
  return `<div class="card"><h2 style="margin-top:0">Report</h2>
    ${!st.pdf && !st.building && !st.pdfErr ? (setTimeout(() => buildPdf(V), 0), "") : ""}${st.pdf ? `<div class="pages">${st.pdf.previews.map((u, i) => `<img src="${u}" alt="Report page ${i + 1}" data-act="savepdf">`).join("")}</div><p class="small mut">Tap a page to open the full PDF. ${st.pdf.pages} page${st.pdf.pages > 1 ? "s" : ""} · ${(st.pdf.blob.size / 1024).toFixed(0)} KB PDF with both logos, your name, position and signature.</p>` : `<p class="mut">Building the PDF…</p>`}</div>
  ${kind === "walk" ? `<div class="card"><h2 style="margin-top:0">Feedback</h2><p style="margin:4px 0"${dir(db.praise)}><b>${ar ? "نقاط القوة" : "Strengths"}:</b> ${esc(db.praise || "")}</p><p style="margin:4px 0"${dir(db.next)}><b>${ar ? "الخطوة التالية" : "Next step"}:</b> ${esc(db.next || "")}</p>
    <details><summary class="small">Edit feedback or email</summary>${fld(V, "data.debrief.praise", ar ? "نقاط القوة" : "Strengths", "area")}${fld(V, "data.debrief.next", ar ? "الخطوة التالية" : "Next step", "area")}<button class="btn alt" data-act="wtexts">Rewrite the email from this feedback</button>${fld(V, "plan.emailSubject", "Email subject")}${fld(V, "plan.emailBody", "Email message", "area")}</details></div>` : ""}
  <div class="card"><h2 style="margin-top:0">Save & send</h2>
    ${emailField(V, t, "sem")}
    <div class="btns"><button class="btn green" data-act="allsend"${st.pdf && !(V.done.tracker && V.done.email) ? "" : " disabled"}>${V.done.tracker && V.done.email ? "Saved & emailed ✓" : "Update tracker + email PDF"}</button></div>
    <p class="small mut">One tap: ${kind === "visit" ? "Classroom Observation score, Class Visits +1, strength / area / action and checklist items" : "Walkthroughs +1 and the checked look-fors"} for ${esc(V.week.slice(0, 3))}, a Visit Log row, then the official email with the PDF.</p>
    ${line("tracker")}${line("email")}
    <div class="btns"><button class="btn alt" data-act="tracker"${V.done.tracker ? " disabled" : ""}>${V.done.tracker ? "Tracker ✓" : "Tracker only"}</button>
    <button class="btn alt" data-act="email"${st.pdf ? "" : " disabled"}>${V.done.email ? "Email sent ✓" : "Email only"}</button>
    <button class="btn wa" data-act="wa"${st.pdf ? "" : " disabled"}>WhatsApp</button>
    <button class="btn alt" data-act="savepdf"${st.pdf ? "" : " disabled"}>Save PDF</button></div>${line("wa")}
    ${m.waLink ? `<p class="small">PDF saved to your device. <a href="${esc(m.waLink)}" target="_blank" rel="noopener">Open WhatsApp chat with ${esc(t.name)}</a> and attach the PDF.</p>` : ""}</div>
  <div class="card" style="border:2px solid var(--green,#6f9a25)"><h2 style="margin-top:0">🤝 One-to-one meeting</h2><p class="small mut">Sit with the teacher now: tips, agreed actions and support are already prepared from this ${kind === "walk" ? "walkthrough" : "visit"}. The teacher signs on the screen and receives the record by email.</p><button class="btn green" data-act="meet">Start one-to-one meeting</button></div>
  <div class="row" style="gap:8px;margin:6px 0 12px"><button class="chip" data-act="notice" data-type="thanks" data-t="${esc(V.teacher)}">🌟 Send appreciation</button><button class="chip" data-act="notice" data-type="warning" data-t="${esc(V.teacher)}">⚠️ Send warning</button></div>
  <div class="btns"><button class="btn green" data-act="vdone">Done</button></div>`;
}

/* ---------- walkthrough ---------- */
function newWalk(name) {
  const d = st.data[st.school];
  st.W = { id: "w" + Date.now(), school: st.school, teacher: name, toolId: "walk", week: d.current, date: iso(new Date()), period: "", grade: "", topic: "", startedAt: Date.now(), extra: { minutes: "" },
    data: { ratings: {}, notes: {}, focus: [], pre: {}, voice: [], debrief: {} }, followUp: "", step: 0, done: {} };
  autoSession(st.W); st.pdf = null; st.pdfErr = 0; st.msg = {}; st.view = "walk"; save(); render();
}
const WALK_TXT = {
  G: { en: ["the learning objective was clearly shared with students", "share the learning objective and success criteria at the start of the lesson and check them at the end"],
       ar: ["عرض هدف التعلم بوضوح للطلاب", "عرض هدف التعلم ومعايير النجاح في بداية الحصة والعودة إليها في ختامها"] },
  H: { en: ["resources were well prepared and ready to use", "prepare all resources and materials before the lesson starts"],
       ar: ["تجهيز مصادر التعلم مسبقًا وجاهزيتها للاستخدام", "تجهيز جميع المصادر والوسائل قبل بدء الحصة"] },
  I: { en: ["students were actively engaged in learning", "plan an active-learning task in which every student takes part"],
       ar: ["انخراط الطلاب بفاعلية في التعلم النشط", "تخطيط مهمة تعلم نشط يشارك فيها جميع الطلاب"] },
  J: { en: ["support and challenge were matched to students' needs", "provide a scaffold for students who need support and an extension task for advanced students"],
       ar: ["مراعاة الفروق الفردية في الدعم والتحدي", "تقديم دعم متدرج للطلاب المحتاجين ومهمة إثرائية للمتقدمين"] },
  L: { en: ["understanding was checked across the class", "check the understanding of the whole class during the lesson, not only volunteers"],
       ar: ["التحقق من فهم الطلاب على مستوى الصف", "التحقق من فهم جميع الطلاب أثناء الحصة وعدم الاكتفاء بالمتطوعين"] },
  M: { en: ["the lesson started and ended on time", "start and end the lesson on time to protect learning time"],
       ar: ["بدء الحصة وإنهاؤها في الوقت المحدد", "الالتزام ببدء الحصة وإنهائها في الوقت المحدد حفاظًا على وقت التعلم"] },
  N: { en: ["the classroom climate was positive and respectful", "build a more positive climate in which every student feels safe to take part"],
       ar: ["إيجابية المناخ الصفي والاحترام المتبادل", "تعزيز مناخ صفي إيجابي يشعر فيه كل طالب بالأمان للمشاركة"] },
  O: { en: ["student behaviour was well managed", "apply clear classroom routines and consistent behaviour expectations"],
       ar: ["إدارة سلوك الطلاب بفاعلية", "تطبيق إجراءات صفية واضحة وتوقعات سلوكية ثابتة"] },
  U: { en: ["the teacher was punctual and present for the lesson", "be present in class on time for every period"],
       ar: ["الانضباط والحضور في الموعد", "الحضور إلى الحصة في موعدها في جميع الحصص"] }
};
/* Themed walkthroughs: [key, checklist column or null, title EN, title AR, [strength EN, next step EN], [strength AR, next step AR]] */
const WALK_THEMES = {
  general: { en: "General look-fors", ar: "مؤشرات عامة" },
  notebooks: { en: "Notebooks & marking", ar: "الدفاتر والتصحيح", items: [
    ["nb1", null, "Notebooks complete and organised", "دفاتر الطلاب مكتملة ومنظمة", ["students' notebooks were complete and well organised", "check that every student's notebook is complete and organised"], ["اكتمال دفاتر الطلاب وتنظيمها", "متابعة اكتمال دفاتر جميع الطلاب وتنظيمها"]],
    ["nb2", "S", "Written work corrected regularly", "تصحيح أعمال الطلاب الكتابية بانتظام", ["students' written work was corrected regularly", "correct students' written work regularly and date the corrections"], ["انتظام تصحيح الأعمال الكتابية", "تصحيح الأعمال الكتابية للطلاب بانتظام مع تأريخ التصحيح"]],
    ["nb3", "Q", "Feedback tells students how to improve", "التغذية الراجعة توضح للطالب كيف يتحسن", ["written feedback told students how to improve", "write short, specific feedback that tells each student the next step"], ["وضوح التغذية الراجعة المكتوبة وتوجيهها للتحسن", "كتابة تغذية راجعة قصيرة ومحددة توضح للطالب خطوته التالية"]],
    ["nb4", null, "Students respond to feedback", "الطلاب يستجيبون للتغذية الراجعة", ["students acted on the feedback they received", "give students time in class to respond to and correct their work"], ["استجابة الطلاب للتغذية الراجعة", "منح الطلاب وقتًا داخل الحصة لتصحيح أعمالهم بناءً على التغذية الراجعة"]],
    ["nb5", "X", "Marking follows school policy", "التصحيح وفق سياسة المدرسة", ["marking followed the school policy", "apply the school's marking policy and symbols consistently"], ["الالتزام بسياسة التصحيح", "تطبيق سياسة التصحيح ورموزها المعتمدة بثبات"]]] },
  environment: { en: "Classroom environment", ar: "البيئة الصفية", items: [
    ["N", "N", "Positive, respectful climate", "مناخ إيجابي يسوده الاحترام", ["the classroom climate was positive and respectful", "build a more positive climate in which every student feels safe to take part"], ["إيجابية المناخ الصفي", "تعزيز مناخ صفي إيجابي يشعر فيه كل طالب بالأمان للمشاركة"]],
    ["O", "O", "Behaviour managed", "إدارة السلوك", ["student behaviour was well managed", "apply clear routines and consistent behaviour expectations"], ["إدارة سلوك الطلاب بفاعلية", "تطبيق إجراءات صفية واضحة وتوقعات سلوكية ثابتة"]],
    ["G", "G", "Objective & success criteria displayed", "عرض الهدف ومعايير النجاح", ["the learning objective was displayed and shared", "display the objective and success criteria for every lesson"], ["عرض هدف التعلم ومعايير النجاح", "عرض هدف التعلم ومعايير النجاح في كل حصة"]],
    ["en4", null, "Displays show current learning and student work", "الوسائل المعروضة تعكس التعلم الحالي وأعمال الطلاب", ["displays showed current learning and student work", "refresh the wall displays with current learning and student work"], ["حداثة الوسائل المعروضة وأعمال الطلاب", "تحديث اللوحات الصفية بما يعكس التعلم الحالي وأعمال الطلاب"]],
    ["en5", null, "Clean, safe and organised room", "فصل نظيف وآمن ومنظم", ["the room was clean, safe and well organised", "keep the room clean, safe and organised for learning"], ["نظافة الفصل وتنظيمه وسلامته", "المحافظة على نظافة الفصل وتنظيمه وسلامته"]]] },
  classera: { en: "Classera use", ar: "استخدام كلاسيرا", items: [
    ["ca1", "F", "Lesson prepared on Classera", "تحضير الدرس على كلاسيرا", ["the lesson was prepared on Classera", "prepare every lesson on Classera before teaching it"], ["تحضير الدرس على كلاسيرا", "تحضير جميع الدروس على كلاسيرا قبل تنفيذها"]],
    ["ca2", null, "Resources and assignments uploaded", "رفع المصادر والواجبات", ["resources and assignments were uploaded", "upload the lesson resources and assignments to Classera"], ["رفع المصادر والواجبات على المنصة", "رفع مصادر الدرس والواجبات على كلاسيرا"]],
    ["ca3", "R", "Grades entered on Classera", "رصد الدرجات على كلاسيرا", ["grades were entered on Classera on time", "enter grades on Classera on time after each assessment"], ["رصد الدرجات في وقتها", "رصد الدرجات على كلاسيرا في وقتها بعد كل تقييم"]],
    ["ca4", "K", "Technology used in the lesson", "توظيف التقنية في الحصة", ["technology was used well in the lesson", "use Classera or another digital tool for one task in each lesson"], ["توظيف التقنية في الحصة", "توظيف كلاسيرا أو أداة رقمية في مهمة واحدة على الأقل في كل حصة"]],
    ["ca5", null, "Attendance recorded on time", "رصد الحضور في الوقت", ["attendance was recorded on time", "record attendance on Classera in the first minutes of the lesson"], ["رصد الحضور في وقته", "رصد الحضور على كلاسيرا في الدقائق الأولى من الحصة"]]] },
  online: { en: "Online students (hybrid lesson)", ar: "الطلاب عن بُعد (حصة مدمجة)", items: [
    ["on1", "K", "Camera and sound: home students see the board and hear clearly", "الكاميرا والصوت: يرى الطلاب في المنزل السبورة ويسمعون بوضوح", ["home students could see the board and hear the teacher clearly", "set up the camera and microphone so home students see the board and hear clearly"], ["وضوح الصورة والصوت للطلاب في المنزل", "ضبط الكاميرا والميكروفون ليرى الطلاب في المنزل السبورة ويسمعوا بوضوح"]],
    ["on2", "M", "Session started on time; attendance of home students taken", "بدء الحصة في موعدها ورصد حضور الطلاب عن بُعد", ["the session started on time and online attendance was taken", "open the session on time and record the attendance of home students"], ["الانضباط في بدء الحصة ورصد الحضور عن بُعد", "فتح الحصة في موعدها ورصد حضور الطلاب في المنزل"]],
    ["on3", "I", "Home students included: named questions, chat, turns to speak", "إشراك الطلاب عن بُعد: أسئلة بالاسم ودردشة وفرص للحديث", ["home students were included with named questions and turns to speak", "ask home students by name and give them regular turns to answer"], ["إشراك الطلاب في المنزل بفاعلية", "توجيه أسئلة للطلاب في المنزل بأسمائهم ومنحهم فرصًا منتظمة للإجابة"]],
    ["on4", "L", "Understanding of home students checked (poll, chat, quick quiz)", "التحقق من فهم الطلاب عن بُعد (تصويت، دردشة، اختبار سريع)", ["the understanding of home students was checked", "use a poll, chat answer or quick quiz to check home students' understanding"], ["التحقق من فهم الطلاب عن بُعد", "استخدام تصويت أو إجابة في الدردشة أو اختبار سريع للتحقق من فهم الطلاب في المنزل"]],
    ["on5", "F", "Materials and tasks shared on Classera for home students", "مشاركة المواد والمهام على كلاسيرا للطلاب عن بُعد", ["materials and tasks were shared on Classera", "share the lesson materials and tasks on Classera before the lesson"], ["مشاركة المواد والمهام على المنصة", "مشاركة مواد الدرس ومهامه على كلاسيرا قبل الحصة"]],
    ["on6", "N", "Fair attention between the class and the home students", "توازن الاهتمام بين طلاب الفصل والطلاب عن بُعد", ["attention was balanced between the class and home students", "plan regular moments to turn to the home students during the lesson"], ["التوازن بين طلاب الفصل والطلاب عن بُعد", "تخطيط لحظات منتظمة للتوجه إلى الطلاب في المنزل خلال الحصة"]],
    ["on7", null, "Technical problems handled quickly without losing learning time", "معالجة المشكلات التقنية بسرعة دون هدر وقت التعلم", ["technical problems were handled quickly", "prepare a quick plan B for sound, screen or connection problems"], ["سرعة معالجة المشكلات التقنية", "إعداد خطة بديلة سريعة لمشكلات الصوت أو الشاشة أو الاتصال"]]] },
  fourm: { en: "4M philosophy", ar: "فلسفة 4M", items: [
    ["m1", "L", "Teacher – how does he teach?", "المعلم – كيف يعلّم؟", ["clear teaching, modelling and questioning", "model the skill step by step and use questions that check understanding"], ["وضوح الشرح والنمذجة والأسئلة", "نمذجة المهارة خطوة بخطوة وطرح أسئلة تتحقق من الفهم"]],
    ["m2", "I", "Learner – how does he learn?", "المتعلم – كيف يتعلم؟", ["students were actively learning and showed progress", "plan a task in which every student practises and shows progress"], ["تعلم الطلاب النشط وتقدمهم", "تخطيط مهمة يمارس فيها كل طالب التعلم ويُظهر تقدمه"]],
    ["m3", "G", "Curriculum – how is it activated?", "المقرر – كيف يُفعَّل؟", ["the lesson objectives and content were delivered as planned", "link each activity to the lesson objective and the curriculum outcome"], ["تفعيل أهداف المقرر ومحتواه", "ربط كل نشاط بهدف الدرس وناتج التعلم في المقرر"]],
    ["m4", "J", "Missing learning – how is the gap closed?", "المفقود التعليمي – كيف يُسد؟", ["learning gaps were identified and supported", "identify the gap from a quick check and give targeted support to those students"], ["تحديد الفاقد التعليمي ومعالجته", "تحديد الفاقد من خلال تحقق سريع وتقديم دعم موجّه للطلاب المحتاجين"]]] }
};
function walkItems(W) {
  const th = WALK_THEMES[(W && W.theme) || "general"];
  if (!th || !th.items) return TOOLS.walk.map(([c, t]) => ({ k: c, col: c, title: t, txt: WALK_TXT[c] || { en: [t, t], ar: [t, t] } }));
  return th.items.map(x => ({ k: x[0], col: x[1], title: x[2], titleAr: x[3], txt: { en: x[4], ar: x[5] } }));
}
function walkTool(W) {
  const th = WALK_THEMES[(W && W.theme) || "general"] || WALK_THEMES.general;
  return Object.assign({}, WALK_TOOL, { title: th.items ? "Learning Walkthrough – " + th.en : WALK_TOOL.title, label: th.items ? "Walkthrough · " + th.en : WALK_TOOL.label, groups: [{ name: th.en, items: walkItems(W).map(i => ({ k: i.k, title: i.title, look: i.titleAr || "" })) }] });
}
const joinList = (a, ar) => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(ar ? "، " : ", ") + (ar ? " و" : " and ") + a[a.length - 1];
function walkTexts(W, force) {
  const t = teacherOf(W); const ar = /arab/i.test(t.lang || ""); const r = W.data.ratings; const db = W.data.debrief = W.data.debrief || {};
  const WI = walkItems(W);
  const yes = WI.filter(i => r[i.k] === 3 && i.k !== "U" && i.k !== "H").map(i => i.txt[ar ? "ar" : "en"][0]).slice(0, 3);
  const part = WI.filter(i => r[i.k] === 2 || r[i.k] === 1).sort((a, b) => r[a.k] - r[b.k]).map(i => i.txt[ar ? "ar" : "en"][1]);
  if (force || !db.praise) db.praise = yes.length ? (ar ? "لوحظ " : "") + joinList(yes, ar) + "." : (ar ? "التزام المعلم بالحضور وأداء الحصة." : "commitment to teaching the lesson as planned.");
  if (force || !db.next) db.next = part.length ? part[0] + "." : (ar ? "الاستمرار في هذا المستوى ومشاركة الممارسات المتميزة مع الزملاء." : "keep up this standard and share your practice with colleagues.");
  const cls = [W.grade, W.subject].filter(Boolean).join(" · ");
  if (ar) {
    W.plan = { emailSubject: `تقرير الجولة الصفية – ${t.name} – ${W.date}`,
      emailBody: `الأستاذ الفاضل/ ${t.name}،\nالسلام عليكم ورحمة الله وبركاته،\nشكرًا لكم على حسن الاستقبال خلال الجولة الصفية التي قمت بها في حصتكم${cls ? " (" + cls + ")" : ""} بتاريخ ${W.date}، ونرفق لكم تقرير الجولة الرسمي.\nنقاط القوة الملحوظة: ${db.praise.replace(/^لوحظ /, "")}\nالخطوة التطويرية المقترحة: ${db.next}\nسنتابع هذه النقطة في الزيارة القادمة، ويسعدنا تقديم أي دعم تحتاجونه.\nمع خالص التحية والتقدير،\n${OBS.ar}`,
      whatsapp: `الأستاذ الفاضل/ ${t.name}، مرفق تقرير الجولة الصفية بتاريخ ${W.date}. نقاط القوة: ${db.praise.replace(/^لوحظ /, "")} الخطوة التطويرية: ${db.next} مع التحية، ${OBS.ar}` };
  } else {
    const p = db.praise.charAt(0).toUpperCase() + db.praise.slice(1), n = db.next.charAt(0).toUpperCase() + db.next.slice(1);
    W.plan = { emailSubject: `Learning walkthrough report – ${t.en || t.name} – ${nice(W.date)}`,
      emailBody: `Dear Mr. ${t.en || t.name},\nI hope this message finds you well.\nThank you for welcoming me to your class${cls ? " (" + cls + ")" : ""} during the learning walkthrough on ${nice(W.date)}. Please find attached the official walkthrough report.\nStrengths observed: ${p}\nNext step for your development: ${n}\nI will follow up on this point during my next visit. Please do not hesitate to contact me if you need any support.\nBest regards,\n${OBS.name}\n${OBS.role}`,
      whatsapp: `Dear Mr. ${t.en || t.name}, please find attached the learning walkthrough report from ${nice(W.date)}. Strengths: ${p} Next step: ${n} Best regards, ${OBS.name}, ${OBS.role}` };
  }
}
function renderWalk() {
  const W = st.W; const d = st.data[W.school]; const t = teacherOf(W);
  const head = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="wcancel">✕ Close</button><span class="small mut">Walkthrough</span></div><h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut small">${esc(t.subject || "")} · ${esc(SCHOOLS[W.school].short)}</p>`;
  if (W.step === 1) { view.innerHTML = head + finishPanel(W, t, "walk"); return; }
  const WI = walkItems(W), WT = walkTool(W); const n = WI.filter(i => W.data.ratings[i.k] != null).length;
  const themeCard = `<div class="card"><label class="f" style="margin-top:0">Walkthrough focus</label><div class="chips">${Object.entries(WALK_THEMES).map(([k, x]) => `<button class="chip" data-act="wtheme" data-v="${k}" aria-pressed="${(W.theme || "general") === k}">${esc(x.en)} · ${esc(x.ar)}</button>`).join("")}</div></div>`;
  view.innerHTML = head + `<div class="status" id="timer">\u23f1 In the room for ${mins(W.startedAt)} min \u00b7 started ${new Date(W.startedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
  <div class="card">${sessionPicker(W)}<details><summary class="small">Week, date and class${W.grade ? " · " + esc(W.grade) : ""} · ${esc(W.week.slice(0, 3))}</summary><div class="sel" style="grid-template-columns:1fr 1fr"><div><label class="f" for="wwk">Tracker week</label><select id="wwk" data-bind="week">${d.weeks.map(w => `<option${w.code === W.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select></div>${fld(W, "date", "Date", "date")}${fld(W, "grade", "Class", "text", (t.classes || "").split(",")[0])}${fld(W, "extra.minutes", "Minutes in room (auto if empty)", "number")}</div></details></div>${themeCard}
  <div class="card"><h2 style="margin-top:0">${esc((WALK_THEMES[W.theme || "general"] || WALK_THEMES.general).en)} <span class="small mut">${n}/${WI.length}</span></h2><p class="small mut">Tap Yes, Partly or No. Skip anything you didn't see. Nabd writes the feedback and the email for you.</p>
  <div class="row" style="margin-bottom:6px"><button class="chip" data-act="wallyes">Mark the rest Yes</button></div>
  ${WT.groups[0].items.map(it => `<div class="ind"><h3>${esc(it.title)}</h3>${scaleBtns(WT, it.k, W.data.ratings[it.k])}</div>`).join("")}</div>
  <div class="btns"><button class="btn" data-act="wnext">Review & send</button></div>`;
}

/* ---------- appreciation & warning ---------- */
const NOTICE = {
  thanks: { en: ["Outstanding class visit", "Excellent lesson planning", "Weekly plans always on time", "Active use of Classera", "Strong student results", "Initiative and extra effort", "Excellent cooperation with colleagues", "Commitment and punctuality"],
            ar: ["زيارة صفية متميزة", "تميز في التخطيط للدروس", "تسليم الخطط الأسبوعية في موعدها", "التفاعل المتميز على منصة كلاسيرا", "نتائج متميزة للطلاب", "المبادرة وبذل جهد إضافي", "التعاون المثمر مع الزملاء", "الالتزام والانضباط في المواعيد"] },
  warning: { en: ["Weekly plan not submitted on time", "Lesson preparation not uploaded on Classera", "Late arrival or absence from class", "Grades not entered on Classera on time", "Agreed improvement plan not followed", "Assigned duties not completed", "Classroom management concerns", "School policies not followed", "Lesson on the board not aligned with the weekly plan"],
             ar: ["عدم تسليم الخطة الأسبوعية في موعدها", "عدم رفع تحضير الدروس على كلاسيرا", "التأخر عن الحصة أو الغياب عنها", "عدم رصد الدرجات على كلاسيرا في موعدها", "عدم الالتزام بخطة التحسين المتفق عليها", "عدم إنجاز المهام المكلف بها", "ملاحظات على إدارة الصف", "عدم الالتزام بسياسات المدرسة", "عدم التوافق بين الدرس المعروض على السبورة والخطة الأسبوعية"] }
};
const THANKS_EN_PHRASE = ["your outstanding class visit", "your excellent lesson planning", "submitting your weekly plans on time", "your active use of Classera", "your students' strong results", "your initiative and extra effort", "your excellent cooperation with colleagues", "your commitment and punctuality"];
function newNotice(name, type) {
  const d = st.data[st.school]; const back = st.view;
  st.N = { school: st.school, teacher: name, type, reasons: [], note: "", week: d.current, date: iso(new Date()), back, done: {}, edited: false };
  noticeText(st.N); st.msg = {}; st.view = "notice"; render(); window.scrollTo(0, 0);
}
function noticeText(N) {
  const d = st.data[N.school];
  if (N.type === "tom") { const msg = (d.tom && d.tom[6] && d.tom[6][0]) || ""; const t0 = (d.teachers || []).find(x => x.name === N.teacher) || { name: N.teacher }; const ar0 = /arab/i.test(t0.lang || "");
    N.subject = ar0 ? `تهنئة: معلم الشهر – ${t0.name}` : `Congratulations: Teacher of the Month – ${t0.en || t0.name}`; N.body = msg || (ar0 ? `الأستاذ الفاضل/ ${t0.name}، تهانينا باختياركم معلم الشهر. ${OBS.ar}` : `Dear Mr. ${t0.en || t0.name}, congratulations on being chosen Teacher of the Month. ${OBS.name}, ${OBS.role}`); N.wa = N.body; return; } const t = (d.teachers || []).find(x => x.name === N.teacher) || { name: N.teacher }; const ar = /arab/i.test(t.lang || ""); const S = SCHOOLS[N.school];
  const rs = N.reasons; const note = (N.note || "").trim(); const wk = (d.weekMap[N.week] || {}).short || N.week;
  if (N.type === "thanks") {
    N.subject = ar ? `خطاب شكر وتقدير – ${t.name}` : `Letter of appreciation – ${t.en || t.name}`;
    N.body = ar ? `الأستاذ الفاضل/ ${t.name}،\nالسلام عليكم ورحمة الله وبركاته،\nيسرّني باسم إدارة ${S.ar} أن أتقدم إليكم بخالص الشكر والتقدير على ${rs.length ? joinList(rs, true) : "جهودكم المتميزة"}${note ? "، " + note : ""}.\nإن ما تبذلونه من جهد مخلص يسهم في الارتقاء بتعلم أبنائنا الطلاب، ونتطلع إلى مزيد من التميز والعطاء.\nمع خالص التحية والتقدير،\n${OBS.ar}`
      : `Dear Mr. ${t.en || t.name},\nOn behalf of the administration of ${S.name}, I would like to express my sincere thanks and appreciation for ${rs.length ? joinList(rs.map(x => THANKS_EN_PHRASE[NOTICE.thanks.en.indexOf(x)] || x.toLowerCase()), false) : "your outstanding efforts"}${note ? ". " + note : ""}.\nYour dedication makes a real difference to our students' learning, and we look forward to your continued excellence.\nWith sincere thanks and appreciation,\n${OBS.name}\n${OBS.role}`;
  } else {
    N.subject = ar ? `تنبيه رسمي – ${t.name}` : `Official notice – ${t.en || t.name}`;
    N.body = ar ? `الأستاذ الفاضل/ ${t.name}،\nالسلام عليكم ورحمة الله وبركاته،\nنود لفت انتباهكم إلى الملاحظات الآتية التي رُصدت خلال الأسبوع (${wk}):\n${(rs.length ? rs : ["ملاحظات على الأداء الوظيفي"]).map(x => "• " + x).join("\n")}${note ? "\n" + note : ""}\nنأمل منكم معالجة ما سبق والالتزام بالمطلوب اعتبارًا من تاريخه، علمًا بأن هذا التنبيه يُسجَّل في ملف متابعة الأداء. ويسعدنا تقديم الدعم اللازم إن احتجتم إليه.\nمع التحية،\n${OBS.ar}`
      : `Dear Mr. ${t.en || t.name},\nI would like to draw your attention to the following points recorded during week ${wk}:\n${(rs.length ? rs : ["Concerns about professional performance"]).map(x => "• " + x).join("\n")}${note ? "\n" + note : ""}\nPlease address these points and meet the expected standard from today. This notice is recorded in your performance file. Support is available if you need it.\nRegards,\n${OBS.name}\n${OBS.role}`;
  }
  N.wa = N.body;
}
function renderNotice() {
  const N = st.N; const d = st.data[N.school]; const t = (d.teachers || []).find(x => x.name === N.teacher) || { name: N.teacher, lang: "Arabic" }; const ar = /arab/i.test(t.lang || "");
  const thanks = N.type !== "warning"; const isTom = N.type === "tom"; const list = isTom ? [] : NOTICE[N.type][ar ? "ar" : "en"]; const m = st.msg;
  const line = k => m[k] ? `<div class="status ${m[k + "Err"] ? "err" : "ok"}">${esc(m[k])}</div>` : "";
  view.innerHTML = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="nclose">✕ Close</button><span class="small mut">${isTom ? "Teacher of the Month" : thanks ? "Appreciation" : "Warning"}</span></div>
  <h1${dir(t.name)}>${isTom ? "🏆" : thanks ? "🌟" : "⚠️"} ${esc(t.name)}</h1><p class="mut small">${esc(t.subject || "")} · ${esc(SCHOOLS[N.school].short)} · message in ${esc(t.lang || "Arabic")}</p>
  <div class="card${ar ? " rtl" : ""}"${isTom ? ' hidden' : ""}><h2 style="margin-top:0">${thanks ? (ar ? "سبب الشكر" : "Reason for appreciation") : (ar ? "سبب التنبيه" : "Reason for the warning")}</h2><p class="small mut">${ar ? "اختر سببًا أو أكثر؛ تُكتب الرسالة الرسمية تلقائيًا." : "Tap one or more; the official letter is written for you."}</p>
  <div class="chips">${list.map(x => `<button class="chip" data-act="nreason" data-v="${esc(x)}" aria-pressed="${N.reasons.includes(x)}">${esc(x)}</button>`).join("")}</div>
  <div class="sel" style="grid-template-columns:1fr 1fr"><div><label class="f" for="nwk">Tracker week</label><select id="nwk" data-nbind="week" dir="ltr">${d.weeks.map(w => `<option${w.code === N.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select></div></div></div>
  <div class="card"><h2 style="margin-top:0">Letter</h2><p class="small"><b>${esc(N.subject)}</b></p><div${ar ? ' dir="rtl"' : ""} style="white-space:pre-line;line-height:1.6">${esc(N.body)}</div>
  <details><summary class="small">Edit the letter</summary><label class="f" for="nsub">Subject</label><input id="nsub" data-nbind="subject" value="${esc(N.subject)}"><label class="f" for="nbody">Message</label><textarea id="nbody" data-nbind="body"${ar ? ' dir="rtl"' : ""} style="min-height:220px">${esc(N.body)}</textarea>
  <label class="f" for="nnote">Add a sentence (optional)</label><input id="nnote" data-nbind="note" value="${esc(N.note)}"${ar ? ' dir="rtl"' : ""}></details></div>
  <div class="card"><h2 style="margin-top:0">Send</h2>${emailField({ school: N.school, teacher: N.teacher }, t, "nem")}
  <div class="btns"><button class="btn ${thanks ? "green" : ""}" data-act="nsend"${N.done.email ? " disabled" : ""}>${N.done.email ? "Email sent ✓" : "Email" + (thanks ? "" : " + record warning")}</button><button class="btn wa" data-act="nwa">WhatsApp</button></div>
  <p class="small mut">${isTom ? "Also written to the Visit Log." : thanks ? "Also written as “Thanks” in this week's Weekly Evaluation and the Visit Log (+1 for Teacher of the Month)." : "Also written as “Warning” in this week's Weekly Evaluation (−1 for Teacher of the Month) and the Visit Log."}</p>
  ${line("nemail")}${line("ntrack")}${m.nwaLink ? `<p class="small"><a href="${esc(m.nwaLink)}" target="_blank" rel="noopener">Open WhatsApp chat with ${esc(t.name)}</a></p>` : ""}</div>`;
}
async function recordNotice(N, via) {
  if (N.done.track) return;
  const t = ((st.data[N.school] || {}).teachers || []).find(x => x.name === N.teacher) || {};
  if (N.type === "tom") { try { await api("logRow", { school: N.school, log: [N.date, N.week, N.teacher, t.subject || "", "Teacher of the Month", N.subject, "", "", "", "", "", "", via, OBS.name, ""] }); N.done.track = true; st.msg.ntrack = "Written to the Visit Log."; st.msg.ntrackErr = 0; } catch (e) { st.msg.ntrack = "Sent (not logged: " + errText(e) + ")"; st.msg.ntrackErr = 1; } return; }
  const log = [N.date, N.week, N.teacher, t.subject || "", N.type === "thanks" ? "Appreciation" : "Warning", N.subject, "", "", "", "", N.reasons.join("; "), "", via, OBS.name, N.note || ""];
  try { await api("notice", { school: N.school, week: N.week, teacher: N.teacher, type: N.type === "thanks" ? "Thanks" : "Warning", log }); N.done.track = true; st.msg.ntrack = "Recorded in the tracker (" + (N.type === "thanks" ? "Thanks" : "Warning") + ", " + N.week.slice(0, 3) + ")."; st.msg.ntrackErr = 0; }
  catch (e) { st.msg.ntrack = /Unknown action/i.test(errText(e)) ? "Sent, but not recorded in the tracker yet: update the Apps Script to the new version (see Settings)." : "Not recorded in the tracker: " + errText(e); st.msg.ntrackErr = 1; }
}

/* ---------- Thursday sweep: Weekly Checklist + Weekly Evaluation for the whole school ---------- */
const SWEEP_ITEMS = [["H", "Resources", "Yes"], ["R", "Grades on Classera", "Yes"], ["S", "Written work", "Yes"], ["U", "Punctual", "Yes"], ["V", "Parents", "Yes"],
  ["W", "Duties", "Yes"], ["X", "Policies", "Yes"], ["Y", "Initiatives", ""], ["Z", "Flexibility", "Yes"]];
const SYM = { "Yes": "✓", "To some extent": "½", "No": "✗", "": "—" };
const CYCLE = ["Yes", "To some extent", "No", ""];
const CK_TXT = { F: ["lesson plans", "plan"], G: ["objective"], H: ["resource", "plan"], I: ["strateg", "active"], J: ["differentiat"], K: ["technology"], L: ["assessment", "feedback"], M: ["time"], N: ["engagement", "positive"],
  O: ["behaviour", "management"], P: ["assessment"], Q: ["feedback", "assessment"], R: ["assessment"], S: ["feedback", "correction"], U: ["time", "punctual"] };
const CK_ACT = { F: ["upload lesson plans", "coaching"], G: ["coaching", "model lesson"], H: ["coaching"], I: ["new strategy", "model lesson"], J: ["workshop", "coaching"], K: ["workshop", "new strategy"], L: ["new strategy", "coaching"], M: ["follow-up", "coaching"],
  N: ["peer visit", "model lesson"], O: ["coaching", "model lesson"], P: ["new strategy"], Q: ["coaching"], R: ["follow-up"], S: ["follow-up"], U: ["follow-up"] };
const STRONG_ORDER = ["I", "N", "O", "G", "L", "P", "Q", "K", "F", "M"];
const ci = c => c.charCodeAt(0) - 65; /* column letter -> index in a row array */
const band = (x, cuts) => x == null ? null : x >= cuts[0] ? 5 : x >= cuts[1] ? 4 : x >= cuts[2] ? 3 : x >= cuts[3] ? 2 : 1;
async function loadSweep(k, week) {
  st.SW = { school: k, week, loading: true }; render();
  try {
    const r = await api("sweepLoad", { school: k, week });
    const vals = {}; (r.ck || []).forEach(x => { vals[x.teacher] = {}; SWEEP_ITEMS.forEach(([c, , def]) => { vals[x.teacher][c] = x.v[ci(c)] || def; }); });
    st.results = st.results || {}; st.results[k] = r.results || {};
    st.SW = { school: k, week, ck: r.ck || [], ev: r.ev || [], results: r.results || {}, vals, loading: false };
  } catch (e) { st.SW = { school: k, week, error: errText(e) }; }
  render();
}
function pdRow(d, name) { return d.pd && d.pd.rows.find(r => r.name === name); }
function pdThisWeek(d, name, week) {
  const w = d.weekMap[week]; const r = pdRow(d, name); if (!w || !r) return "";
  const end = new Date(w.start.getTime() + 7 * 864e5);
  const ses = d.pd.sessions.filter(x => x.date && new Date(x.date + "T12:00:00") >= w.start && new Date(x.date + "T12:00:00") < end);
  if (!ses.length) return "";
  return ses.some(x => /^(Attended|Catch-up)/.test(r.cells[ci(x.col) - 1] || "")) ? "Yes" : ses.some(x => /Absent/.test(r.cells[ci(x.col) - 1] || "")) ? "No" : "";
}
function autoEval(d, S, t) {
  const c = S.ck.find(x => x.teacher === t.name); const e = S.ev.find(x => x.teacher === t.name); if (!c || !e) return null;
  const row = c.v.slice(); Object.entries(S.vals[t.name] || {}).forEach(([col, v]) => row[ci(col)] = v);
  const pdv = pdThisWeek(d, t.name, S.week); if (pdv) row[ci("T")] = pdv;
  const ev = {}; const has = col => (e.v[ci(col)] || "") !== "";
  const res = S.results[t.name]; if (res && res.n >= 3) ev.J = band(res.avg, [.9, .8, .7, .6]);
  const p = pdRow(d, t.name); const att = p && p.att ? num(p.att) : null;
  if (att != null) { const extra = (p.cells || []).some(x => /applied|product/.test(x)) || p.cells[ci("S") - 1] === "Yes"; ev.K = att >= .9 ? (extra ? 5 : 4) : att >= .75 ? 3 : att >= .5 ? 2 : 1; }
  if (!has("H")) { const w = d.vlog.filter(v => v.teacher === t.name && v.week === S.week && v.type === "Walkthrough").map(v => num((v.score || "").match(/\d+%/) ? v.score.match(/\d+%/)[0] : null)).filter(x => x != null);
    if (w.length) ev.H = band(Math.max(...w), [.9, .75, .6, .4]); }
  const sc = v => v === "Yes" ? 1 : v === "To some extent" ? .5 : v === "No" ? 0 : null;
  const crit = Object.keys(CK_TXT).map(col => ({ col, s: sc(row[ci(col)]) })).filter(x => x.s != null);
  const weak = crit.slice().sort((a, b) => a.s - b.s)[0];
  const strong = STRONG_ORDER.map(col => crit.find(x => x.col === col)).find(x => x && x.s === 1);
  if (!has("O") && weak && weak.s < 1) ev.O = pickFrom(d.opts.a, CK_TXT[weak.col]);
  if (!has("P") && weak && weak.s < 1) ev.P = pickFrom(d.opts.p, CK_ACT[weak.col]);
  if (!has("N") && strong) ev.N = pickFrom(d.opts.s, CK_TXT[strong.col].concat(["engagement", "planned"]));
  const ck = {}; SWEEP_ITEMS.forEach(([col]) => { const v = (S.vals[t.name] || {})[col]; if (v !== undefined && v !== (c.v[ci(col)] || "")) ck[col] = v; });
  if (pdv && pdv !== c.v[ci("T")]) ck.T = pdv;
  return { ck, ev, pdv, row };
}
function renderSweep(d) {
  const k = st.school; const S = st.SW;
  if (!S || S.school !== k || (!S.loading && !S.ck && !S.error)) { loadSweep(k, (S && S.school === k && S.week) || d.current); view.innerHTML = `<div class="loading">Reading this week's checklist…</div>`; return; }
  if (S.loading) { view.innerHTML = `<div class="loading">Reading this week's checklist…</div>`; return; }
  const m = st.msg; const line = k2 => m[k2] ? `<div class="status ${m[k2 + "Err"] ? "err" : "ok"}">${esc(m[k2])}</div>` : "";
  const wsel = `<label class="f" for="swk">Week</label><select id="swk" data-act="swweek">${d.weeks.map(w => `<option${w.code === S.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select>`;
  if (S.error) { view.innerHTML = `<h1>Thursday sweep</h1>${wsel}<div class="card"><p class="status err">${esc(S.error)}</p><p class="small mut">${/Unknown action/.test(S.error) ? "Update the Apps Script to the new version (see the update steps)." : ""}</p><button class="btn" data-act="swreload">Try again</button></div>`; return; }
  const col = v => v === "Yes" ? "ok" : v === "No" ? "bad" : v === "To some extent" ? "mid" : "";
  const cards = d.teachers.map(t => {
    const a = autoEval(d, S, t); if (!a) return "";
    const ev = a.ev; const bits = [ev.H ? `Observation ${ev.H}/5 (walk)` : "", ev.J ? `Results ${ev.J}/5` : "", ev.K ? `Growth ${ev.K}/5` : "", a.pdv ? `PD ${a.pdv}` : ""].filter(Boolean).join(" · ");
    return `<div class="ind"><h3${dir(t.name)}>${esc(t.name)}</h3><div class="small mut">${esc(t.subject)}${bits ? " · " + esc(bits) : ""}</div>
      <div class="chips">${SWEEP_ITEMS.map(([c, l]) => { const v = (S.vals[t.name] || {})[c] || ""; return `<button class="chip sw sm ${col(v)}" data-act="swtap" data-t="${esc(t.name)}" data-c="${c}" aria-label="${esc(l)}: ${esc(v || "blank")}">${esc(l)} <b>${SYM[v] || "—"}</b></button>`; }).join("")}</div></div>`;
  }).join("");
  view.innerHTML = `<h1>Thursday sweep</h1><p class="mut small">${esc(SCHOOLS[k].short)} · everything is already set to Yes. Tap only the exceptions (✓ Yes → ½ Partly → ✗ No → — blank), then save.</p>${wsel}
  <div class="card"><h2 style="margin-top:0">Filled automatically when you save</h2><ul class="small" style="margin:4px 0;padding-inline-start:18px">
    <li><b>Attends PD</b> from the PD Tracker (sessions held this week)</li><li><b>Student Results (1–5)</b> from the Student Tracker: 90%+ = 5 · 80% = 4 · 70% = 3 · 60% = 2</li>
    <li><b>Professional Growth (1–5)</b> from PD attendance, “+ applied” and coaching</li><li><b>Classroom Observation</b> from a walkthrough when there was no class visit</li>
    <li><b>Strength / Area / Action</b> from the strongest and weakest checklist items, only where still empty</li></ul></div>
  <div class="card">${cards || `<p class="empty">No rows for this week in the Weekly Checklist.</p>`}</div>
  <div class="btns"><button class="btn green" data-act="swsave">Save sweep to the tracker (${esc(S.week.slice(0, 3))})</button></div>${line("sw")}
  <div class="card"><h2 style="margin-top:0">Weekly result messages</h2><p class="small mut">Sets Message Type to “Evaluation” and emails each evaluated teacher the ready message from the Weekly Evaluation.</p>
  <button class="btn alt" data-act="swmsg">${S.preview ? `Send to ${S.preview.sent.length} teachers now` : "Check who will get it"}</button>${S.preview && S.preview.skipped.length ? `<p class="small mut">Skipped: ${esc(S.preview.skipped.join(", "))}</p>` : ""}${line("swm")}</div>`;
}

/* ---------- PD screen ---------- */
const PD_LINK = [[/designing the 60/i, ["1.1", "1.2"]], [/agency|collaboration/i, ["3.1", "3.3"]], [/questioning/i, ["2.1", "2.3"]], [/formative|feedback/i, ["4.1", "4.2"]],
  [/authentic products/i, ["3.2", "2.3"]], [/inclusive|differentiation/i, ["2.2"]], [/digital|ai for/i, ["2.4"]]];
const dnice = s => s ? new Date(s + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }) : "";
const daysTo = s => Math.round((new Date(s + "T12:00:00") - new Date(iso(new Date()) + "T12:00:00")) / 864e5);
async function pdSave(k, updates) { const r = await api("pdSave", { school: k, updates }); if (r.pd) st.data[k].pd = r.pd; return r; }
function renderPD(d) {
  const k = st.school; const pd = d.pd; const m = st.msg; const line = k2 => m[k2] ? `<div class="status ${m[k2 + "Err"] ? "err" : "ok"}">${esc(m[k2])}</div>` : "";
  if (!pd) { view.innerHTML = `<h1>Professional development</h1><div class="card"><p class="mut">The PD Tracker isn't loaded. Update the Apps Script to the new version, then tap Refresh on Home.</p></div>`; return; }
  const today = iso(new Date()); const ses = pd.sessions.filter(x => x.date).slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const cell = (r, col) => (r.cells[ci(col) - 1] || "");
  if (st.PDA) { /* attendance for one session */
    const x = pd.sessions.find(s2 => s2.col === st.PDA.col); const A = st.PDA.vals;
    view.innerHTML = `<button class="chip" data-act="pdback">← PD</button><h1>${esc(x.title)}</h1><p class="mut small">${esc(dnice(x.date))} · ${x.hours} h · ${x.kind === "core" ? "core session" : "PLC clinic"}</p>
    <div class="card"><p class="small mut">Everyone is marked ${x.date <= today ? "Attended" : "—"}. Tap a name to change it${x.kind === "core" ? "; tap ＋applied when the teacher has applied it in class (Nabd also does this automatically from class visits)" : "; tap ＋product for a submitted PLC product"}.</p>
    ${pd.rows.map(r => { const v = A[r.name] || ""; return `<div class="item"><div${dir(r.name)}><b>${esc(r.name)}</b></div><div class="row" style="gap:6px"><button class="chip sw ${/Absent/.test(v) ? "bad" : /Catch/.test(v) ? "mid" : v ? "ok" : ""}" data-act="pdcyc" data-t="${esc(r.name)}">${esc((v || "—").replace(/ \+ (applied|product)/, ""))}</button>${/Attended|Catch/.test(v) ? `<button class="chip" data-act="pdplus" data-t="${esc(r.name)}" aria-pressed="${/\+/.test(v)}">＋${x.kind === "core" ? "applied" : "product"}</button>` : ""}</div></div>`; }).join("")}</div>
    <div class="btns"><button class="btn green" data-act="pdatt">Save attendance</button></div>${line("pd")}`;
    return;
  }
  if (st.PDT) { /* one teacher */
    const r = pdRow(d, st.PDT); if (!r) { st.PDT = null; return renderPD(d); }
    const missed = ses.filter(x => x.date < today && !/^(Attended|Catch-up)/.test(cell(r, x.col)));
    const nxt = ses.find(x => x.date > today);
    const yn = (col, l) => `<button class="chip sw ${cell(r, col) === "Yes" ? "ok" : ""}" data-act="pdyn" data-c="${col}">${esc(l)}: <b>${esc(cell(r, col) || "—")}</b></button>`;
    const cnt = (col, l) => `<div class="row" style="gap:6px;align-items:center"><span class="small">${esc(l)}</span><button class="chip" data-act="pdcnt" data-c="${col}" data-v="-1">−</button><b>${esc(cell(r, col) || "0")}</b><button class="chip" data-act="pdcnt" data-c="${col}" data-v="1">＋</button></div>`;
    view.innerHTML = `<button class="chip" data-act="pdback">← PD</button><h1${dir(r.name)}>${esc(r.name)}</h1>
    <div class="kpis"><div class="kpi"><b>${esc(r.hours || "0")}</b><span>Credit hours / 32</span></div><div class="kpi"><b>${esc(r.points || "0")}</b><span>Points</span></div><div class="kpi"><b>${esc(r.badge || "—")}</b><span>Badge</span></div><div class="kpi"><b>${esc(r.att || "–")}</b><span>Attendance</span></div></div>
    <div class="card"><h2 style="margin-top:0">What's next</h2>${nxt ? `<p>Next session: <b>${esc(nxt.title)}</b> · ${esc(dnice(nxt.date))} (in ${daysTo(nxt.date)} days)</p>` : ""}
    ${missed.length ? `<p class="small">Catch-up needed: ${missed.map(x => `<b>${esc(x.title)}</b>`).join(" · ")}</p>` : `<p class="small mut">No missed sessions.</p>`}
    ${cell(r, "Q") !== "Yes" ? `<p class="small">Peer observation (half-term 1) not done yet.</p>` : cell(r, "R") !== "Yes" ? `<p class="small">Peer observation (half-term 2) not done yet.</p>` : ""}
    ${cell(r, "S") !== "Yes" ? `<p class="small">Coaching cycle: completes automatically when a class visit's follow-up is marked Done.</p>` : ""}</div>
    <div class="card"><h2 style="margin-top:0">Record</h2><div class="chips">${yn("Q", "Peer observation HT1")}${yn("R", "Peer observation HT2")}${yn("S", "Coaching cycle")}${yn("T", "Impact portfolio")}${yn("W", "Presented at showcase")}${yn("X", "On-time bonus")}</div>
    ${cnt("U", "Lessons modelled / PLCs facilitated")}${cnt("V", "Resources shared & adopted")}</div>${line("pd")}`;
    return;
  }
  const nxt = ses.find(x => x.date >= today); const past = ses.filter(x => x.date <= today);
  const recorded = x => pd.rows.filter(r => cell(r, x.col)).length;
  const catchup = pd.rows.map(r => ({ r, miss: past.filter(x => !/^(Attended|Catch-up)/.test(cell(r, x.col)) && recorded(x)) })).filter(o => o.miss.length);
  view.innerHTML = `<h1>Professional development</h1><p class="mut small">${esc(SCHOOLS[k].short)} · Deep Learning pathway (32 credit hours) · from the PD Tracker</p>
  ${nxt ? `<div class="card"><h2 style="margin-top:0">Next session</h2><p style="font-size:18px;margin:4px 0"><b>${esc(nxt.title)}</b></p><p class="mut">${esc(dnice(nxt.date))} · ${nxt.hours} h · ${nxt.kind === "core" ? "core session" : "PLC clinic"} · ${daysTo(nxt.date) === 0 ? "today" : "in " + daysTo(nxt.date) + " days"}</p>
    <button class="btn" data-act="pdopen" data-c="${nxt.col}">Take attendance</button><p class="small mut">Teachers with an email get a reminder at 5 pm the day before (after you run setupDaily once in the Apps Script).</p></div>` : ""}
  <div class="card"><h2 style="margin-top:0">Sessions</h2>${ses.map(x => `<div class="item" data-act="pdopen" data-c="${x.col}"><div><b>${esc(x.title)}</b><div class="small mut">${esc(dnice(x.date))} · ${x.hours} h${x.kind === "plc" ? " · PLC" : ""}</div></div><span class="tag">${x.date > today ? "upcoming" : recorded(x) ? recorded(x) + "/" + pd.rows.length : "not recorded"}</span></div>`).join("")}</div>
  <div class="card"><h2 style="margin-top:0">Catch-up needed (${catchup.length})</h2>${catchup.length ? catchup.map(o => `<div class="item" data-act="pdteach" data-t="${esc(o.r.name)}"><div><b${dir(o.r.name)}>${esc(o.r.name)}</b><div class="small mut">${esc(o.miss.map(x => x.title).join(" · "))}</div></div></div>`).join("") : `<p class="mut">Nobody has missed a recorded session.</p>`}</div>
  <div class="card"><h2 style="margin-top:0">Teachers</h2>${pd.rows.map(r => `<div class="item" data-act="pdteach" data-t="${esc(r.name)}"><div><b${dir(r.name)}>${esc(r.name)}</b><div class="small mut">${esc(r.hours || 0)} h · ${esc(r.points || 0)} pts · attendance ${esc(r.att || "–")}</div></div><span class="tag">${esc(r.badge || "—")}</span></div>`).join("")}</div>`;
}
/* After a class visit: a PD session the teacher attended becomes "+ applied" when the linked indicator is rated 3 or 4. */
async function pdAutoApplied(V) {
  const d = st.data[V.school]; const r = pdRow(d, V.teacher); if (!d.pd || !r || !/^ip_/.test(V.toolId)) return [];
  const ups = [];
  d.pd.sessions.filter(x => x.kind === "core").forEach(x => {
    const link = PD_LINK.find(([re]) => re.test(x.title)); if (!link) return;
    const v = r.cells[ci(x.col) - 1] || ""; if (!/^(Attended|Catch-up)$/.test(v)) return;
    if (link[1].some(n => V.data.ratings[n] >= 3)) ups.push({ teacher: V.teacher, col: x.col, value: v + " + applied" });
  });
  if (ups.length) await pdSave(V.school, ups);
  return ups.map(u => (d.pd.sessions.find(x => x.col === u.col) || {}).title);
}

/* ---------- one-to-one meeting (المداولة الإشرافية) ---------- */
const TIPS = {
  objectives: { en: ["Share the learning objective and success criteria at the start and check them at the end", "Write success criteria in student-friendly words on the board", "Close the lesson by asking 3 students what they learned"],
                ar: ["عرض هدف التعلم ومعايير النجاح في بداية الحصة والعودة إليها في نهايتها", "كتابة معايير النجاح بلغة يفهمها الطلاب على السبورة", "ختم الحصة بسؤال ثلاثة طلاب عمّا تعلموه"] },
  strategies: { en: ["Plan one higher-order task (analyse, justify, compare) every lesson", "Use think–pair–share and give wait time before answers", "Ask follow-up 'why' questions instead of accepting one-word answers"],
                ar: ["تخطيط مهمة تفكير عليا (تحليل، تبرير، مقارنة) في كل حصة", "استخدام استراتيجية فكّر–زاوج–شارك ومنح وقت انتظار قبل الإجابة", "طرح أسئلة متابعة (لماذا؟) بدل قبول إجابات من كلمة واحدة"] },
  differentiation: { en: ["Prepare a scaffold for weaker students and an extension task for advanced students", "Group students using a quick check at the start of the lesson", "Give sentence frames or worked examples to students who need support"],
                     ar: ["إعداد دعم متدرج للطلاب الأقل مستوى ومهمة إثرائية للمتقدمين", "تجميع الطلاب وفق نتيجة تحقق سريع في بداية الحصة", "تقديم أمثلة محلولة أو قوالب جمل للطلاب المحتاجين للدعم"] },
  assessment: { en: ["Check the understanding of the whole class (mini-whiteboards, Classera quiz, exit ticket)", "Give specific feedback: what is right, what to improve and how", "Reteach the most common mistake before moving on"],
                ar: ["التحقق من فهم جميع الطلاب (سبورات صغيرة، اختبار كلاسيرا، بطاقة خروج)", "تقديم تغذية راجعة محددة: ما الصحيح وما يحتاج تحسينًا وكيف", "إعادة شرح الخطأ الأكثر شيوعًا قبل الانتقال"] },
  engagement: { en: ["Use named, no-hands-up questioning so every student takes part", "Give pair or group roles in at least one task per lesson", "Involve quiet students with short, targeted questions"],
                ar: ["استخدام الأسئلة الموجهة بالأسماء دون رفع الأيدي ليشارك جميع الطلاب", "توزيع أدوار ثنائية أو جماعية في مهمة واحدة على الأقل في كل حصة", "إشراك الطلاب الأقل مشاركة بأسئلة قصيرة موجهة"] },
  management: { en: ["Agree three clear classroom routines and practise them for two weeks", "Praise expected behaviour specifically and consistently", "Plan smooth transitions between activities"],
                ar: ["الاتفاق على ثلاثة إجراءات صفية واضحة وممارستها لمدة أسبوعين", "الثناء المحدد والمستمر على السلوك المتوقع", "تخطيط انتقالات سلسة بين الأنشطة"] },
  technology: { en: ["Use one interactive Classera activity linked to the lesson objective", "Let students use the devices to practise, not only to watch", "Review the Classera results with students"],
                ar: ["توظيف نشاط تفاعلي واحد على كلاسيرا مرتبط بهدف الدرس", "إتاحة الأجهزة للطلاب للتطبيق لا للمشاهدة فقط", "مراجعة نتائج كلاسيرا مع الطلاب"] },
  time: { en: ["Start on time with a ready warm-up task", "Time each stage of the lesson and keep 5 minutes for the closing check", "Use a visible timer for tasks"],
          ar: ["البدء في الموعد بنشاط تهيئة جاهز", "توقيت مراحل الحصة وترك خمس دقائق للتحقق الختامي", "استخدام مؤقت ظاهر للمهام"] },
  planning: { en: ["Upload complete lesson plans on Classera before the week starts", "Prepare all resources before the lesson", "Plan the lesson around the success criteria"],
              ar: ["رفع خطط الدروس كاملة على كلاسيرا قبل بداية الأسبوع", "تجهيز جميع المصادر قبل الحصة", "بناء الحصة حول معايير النجاح"] }
};
const REFLECT = { en: ["Agrees with the feedback", "Explained the reasons behind his choices", "Identified his own area for improvement", "Asked for support", "Committed to the agreed actions", "Partly disagrees (discussed)"],
                  ar: ["يتفق مع الملاحظات", "وضّح أسباب ممارساته", "حدّد بنفسه مجال التحسين", "طلب الدعم", "التزم بالإجراءات المتفق عليها", "يختلف جزئيًا (تمت المناقشة)"] };
const SUPPORT = { en: ["Model lesson", "Peer visit", "Workshop / training", "Coaching session", "Resources shared", "Classera support"],
                  ar: ["حصة نموذجية", "زيارة تبادلية", "ورشة تدريبية", "جلسة توجيه فردية", "مشاركة مصادر", "دعم على كلاسيرا"] };
const WALK_THEME = { G: "objectives", H: "planning", I: "engagement", J: "differentiation", L: "assessment", M: "time", N: "engagement", O: "management", U: "time", K: "technology" };
const addDays = (isoD, n) => iso(new Date(new Date((isoD || iso(new Date())) + "T12:00:00").getTime() + n * 864e5));
function meetingThemes(src) {
  const out = [];
  if (src.toolId === "walk") walkItems(src).filter(i => i.col && src.data.ratings[i.k] != null && src.data.ratings[i.k] < 3).sort((a, b) => src.data.ratings[a.k] - src.data.ratings[b.k]).forEach(i => { const th = WALK_THEME[i.col]; if (th && !out.includes(th)) out.push(th); });
  else { const T = tool(src); const map = THEME_OF[src.toolId] || {}; if (T && T.items) T.items.filter(i => src.data.ratings[i.n] > 0).sort((a, b) => src.data.ratings[a.n] - src.data.ratings[b.n]).forEach(i => { const th = map[i.n]; if (th && !out.includes(th) && src.data.ratings[i.n] < 4) out.push(th); }); }
  return out;
}
function newMeeting(src) {
  const t = teacherOf(src);
  /* Arabic only for identity subjects (Arabic, Islamic Studies, Qur'an, Social Studies in Arabic / H&G); English for everyone else */
  const ar = /_ar$/.test(src.toolId || "") || (!/^(ip_en|online)$/.test(src.toolId || "") && isIdentity(src)); const L = ar ? "ar" : "en"; const walk = src.toolId === "walk";
  const db = src.data.debrief || {}; const sm = walk ? null : summary(src);
  const themes = meetingThemes(src).slice(0, 3); if (!themes.length) themes.push("strategies"); const tips = []; themes.forEach(th => TIPS[th][L].forEach(x => tips.push(x)));
  const acts = walk ? (db.next ? [{ text: db.next.replace(/\.$/, ""), due: addDays(iso(new Date()), 14) }] : [])
    : ((src.plan && src.plan.actions) || []).slice(0, 3).map((a, i) => ({ text: a.action, due: addDays(iso(new Date()), [14, 21, 28][i]) }));
  const sup = ((src.plan && src.plan.actions) || []).map(a => a.support || "").join(" ").toLowerCase();
  const support = [];
  if (/peer|زميل/.test(sup)) support.push(SUPPORT[L][1]); if (/coordinator|منسق|director|المدير/.test(sup)) support.push(SUPPORT[L][3]); if (/pd|workshop|ورشة|training/.test(sup)) support.push(SUPPORT[L][2]);
  if (!support.length) support.push(SUPPORT[L][3]);
  const dd = st.data[src.school]; const curW = (dd && dd.current) || src.week;
  st.M = { id: "m" + Date.now(), kind: "meeting", school: src.school, teacher: src.teacher, week: curW, date: iso(new Date()), ar,
    visitId: src.id, visitType: walk ? (ar ? "جولة صفية" : "Walkthrough") : (ar ? "زيارة صفية" : "Class visit"), visitDate: src.date, subject: src.subject || t.subject || "",
    visitScore: walk ? (() => { const r = Object.values(src.data.ratings).filter(x => x > 0); return r.length ? Math.round(100 * r.filter(x => x === 3).length / r.length) + "% of look-fors seen" : ""; })() : (sm && sm.mean != null ? sm.mean.toFixed(2) + "/4" + (sm.cells && sm.cells[2] ? " · " + sm.cells[2][1] : "") : ""),
    strengths: walk ? (db.praise || "") : (db.strengths || ""), priorities: walk ? (db.next || "") : (db.priorities || ""),
    startedAt: Date.now(), reflection: [REFLECT[L][0], REFLECT[L][4]], tipsAll: tips, tips: tips.slice(0, 3), actions: acts, actSel: acts.map((_, i) => i), support,
    followUp: src.followUp || fuIso(src.school, addDays(iso(new Date()), 14)), sig: null, declined: false, done: {}, actionPlan: (src.tracker && src.tracker.p) || "" };
  st.mpdf = null; st.msg = {}; st.view = "meeting"; save(); render(); window.scrollTo(0, 0);
}
function meetingTexts(M) {
  const ar = M.ar; const acts = M.actSel.map(i => M.actions[i]).filter(Boolean);
  return { acts, ar,
    reflection: M.reflection.join(ar ? "؛ " : "; "), tips: M.tips.join(ar ? "؛ " : "; "),
    actions: acts.map(a => `${a.text} (${ar ? "قبل" : "by"} ${ar ? a.due : nice(a.due)})`).join(ar ? "؛ " : "; "), support: M.support.join(ar ? "، " : ", ") };
}
function renderMeeting() {
  const M = st.M; const t = teacherOf(M); const ar = M.ar; const L = ar ? "ar" : "en"; const m = st.msg;
  const line = k => m[k] ? `<div class="status ${m[k + "Err"] ? "err" : "ok"}">${esc(m[k])}</div>` : "";
  const chip = (act, v, on, extra = "") => `<button class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}"${extra}>${esc(v)}</button>`;
  const head = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="mclose">✕ Close</button><span class="small mut">${ar ? "المداولة الإشرافية" : "One-to-one meeting"}</span></div>
  <h1${dir(t.name)}>🤝 ${esc(t.name)}</h1><p class="mut small">${esc(M.visitType)} · ${esc(ar ? M.visitDate : nice(M.visitDate))}${M.visitScore ? " · " + esc(M.visitScore) : ""} · ${esc(SCHOOLS[M.school].short)}</p>`;
  if (M.step === 2) {
    const tx = meetingTexts(M);
    view.innerHTML = head + `<div class="card"><h2 style="margin-top:0">${ar ? "المحضر" : "Meeting record"}</h2>
    ${!st.mpdf && !st.building && !st.pdfErr ? (setTimeout(() => buildMeetingPdf(M), 0), "") : ""}${st.mpdf ? `<div class="pages">${st.mpdf.previews.map((u, i) => `<img src="${u}" alt="Page ${i + 1}" data-act="msavepdf">`).join("")}</div><p class="small mut">Tap a page to open the PDF · ${(st.mpdf.blob.size / 1024).toFixed(0)} KB</p>` : `<p class="mut">Building the PDF…</p>`}</div>
    <div class="card"><h2 style="margin-top:0">Save & send</h2>${emailField(M, t, "mem")}
    <div class="btns"><button class="btn green" data-act="msend"${st.mpdf && !(M.done.tracker && M.done.email) ? "" : " disabled"}>${M.done.tracker && M.done.email ? "Saved & emailed ✓" : "Save to tracker + email the record"}</button></div>
    <p class="small mut">Adds a row to the “One-to-One Meetings” tab, sets Message Type “Guidance” and the checklist item “Attends PD / training” for ${esc(M.week.slice(0, 3))}, then emails the signed record to the teacher.</p>${line("mtrack")}${line("memail")}
    <div class="btns"><button class="btn wa" data-act="mwa"${st.mpdf ? "" : " disabled"}>WhatsApp</button><button class="btn alt" data-act="msavepdf"${st.mpdf ? "" : " disabled"}>Save PDF</button><button class="btn alt" data-act="mback">← Edit</button></div>${line("mwa")}</div>
    <div class="btns"><button class="btn green" data-act="mdone">Done</button></div>`;
    return;
  }
  const more = Object.keys(TIPS).map(th => TIPS[th][L]).flat().filter(x => !M.tipsAll.includes(x));
  view.innerHTML = head + `<div class="card${ar ? " rtl" : ""}"><h2 style="margin-top:0">${ar ? "من الزيارة" : "From the visit"}</h2>
    ${M.strengths ? `<p style="margin:4px 0"><b>${ar ? "نقاط القوة" : "Strengths"}:</b> ${esc(M.strengths)}</p>` : ""}${M.priorities ? `<p style="margin:4px 0"><b>${ar ? "أولويات التحسين" : "Priorities"}:</b> ${esc(M.priorities)}</p>` : ""}
    <p class="small mut">${ar ? "كل شيء جاهز مسبقًا من الزيارة؛ المس فقط ما تريد تغييره." : "Everything is pre-filled from the visit; tap only what you want to change."}</p></div>
  <div class="card${ar ? " rtl" : ""}"><h2 style="margin-top:0">${ar ? "تأمل المعلم واستجابته" : "Teacher's reflection"}</h2><div class="chips">${REFLECT[L].map(x => chip("mref", x, M.reflection.includes(x))).join("")}</div></div>
  <div class="card${ar ? " rtl" : ""}"><h2 style="margin-top:0">${ar ? "التوصيات والإرشادات المقدمة" : "Tips & recommendations given"}</h2><div class="chips">${M.tipsAll.map(x => chip("mtip", x, M.tips.includes(x))).join("")}</div>
    <details><summary class="small">${ar ? "توصيات أخرى" : "More tips"}</summary><div class="chips">${more.map(x => chip("mtip", x, M.tips.includes(x))).join("")}</div></details></div>
  <div class="card${ar ? " rtl" : ""}"><h2 style="margin-top:0">${ar ? "الإجراءات المتفق عليها" : "Agreed actions"}</h2>${M.actions.length ? M.actions.map((a, i) => `<button class="chip" style="display:block;width:100%;text-align:start;margin:4px 0;white-space:normal;line-height:1.45" data-act="mact" data-i="${i}" aria-pressed="${M.actSel.includes(i)}">${esc(a.text)} <span class="small">· ${ar ? "قبل" : "by"} ${esc(ar ? a.due : nice(a.due))}</span></button>`).join("") : `<p class="small mut">${ar ? "تُضاف التوصيات المختارة كإجراءات." : "The selected tips are used as the actions."}</p>`}</div>
  <div class="card${ar ? " rtl" : ""}"><h2 style="margin-top:0">${ar ? "الدعم المقدم" : "Support offered"}</h2><div class="chips">${SUPPORT[L].map(x => chip("msup", x, M.support.includes(x))).join("")}</div>
    <label class="f">${ar ? "موعد المتابعة" : "Follow-up"}: <b>${esc(fuLbl(M.followUp, ar))}</b></label><div class="chips">${[7, 14, 21].map(n => `<button class="chip" data-act="mfu" data-v="${n}" aria-pressed="${M.followUp === addDays(M.date, n)}">${ar ? ["بعد أسبوع", "بعد أسبوعين", "بعد 3 أسابيع"][n / 7 - 1] : ["1 week", "2 weeks", "3 weeks"][n / 7 - 1]}</button>`).join("")}</div></div>
  <div class="card"><h2 style="margin-top:0">${ar ? "توقيع المعلم" : "Teacher's signature"}</h2><p class="small mut">${ar ? "يوقّع المعلم بإصبعه هنا. توقيعك يُضاف تلقائيًا." : "The teacher signs here with a finger. Your signature is added automatically."}</p>
    ${M.declined ? `<p class="status err">${ar ? "رفض المعلم التوقيع" : "Teacher declined to sign"} · ${new Date().toLocaleString()}</p>` : `<canvas id="sigpad" width="700" height="220" style="width:100%;height:160px;border:2px dashed var(--line);border-radius:12px;background:#fff;touch-action:none"></canvas>`}
    <div class="row" style="gap:8px;margin-top:6px"><button class="chip" data-act="msigclear">${ar ? "مسح" : "Clear"}</button><button class="chip" data-act="mdecl" aria-pressed="${M.declined}">${ar ? "رفض المعلم التوقيع" : "Teacher declined to sign"}</button></div></div>
  <div class="btns"><button class="btn green" data-act="mfinish">${ar ? "إنهاء المداولة وإعداد المحضر" : "Finish meeting → record"}</button></div>${line("mfin")}`;
  setTimeout(initSigPad, 0);
}
function initSigPad() {
  const c = document.getElementById("sigpad"); if (!c || !st.M) return; const g = c.getContext("2d");
  g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#13262e";
  if (st.M.sig) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, c.width, c.height); im.src = st.M.sig; }
  let drawing = false; const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = e => { drawing = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); };
  c.onpointermove = e => { if (!drawing) return; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); };
  c.onpointerup = c.onpointercancel = () => { if (!drawing) return; drawing = false; st.M.sig = c.toDataURL("image/png"); save(); };
}
async function buildMeetingPdf(M) {
  if (st.building) return; st.mpdf = null; st.pdfErr = 0; st.building = true; render();
  try {
    const t = teacherOf(M); const tx = meetingTexts(M);
    const r = await window.NabdReport.buildMeeting({ school: SCHOOLS[M.school], teacher: t, ar: M.ar, date: M.ar ? M.date : nice(M.date), week: M.week, subject: M.subject,
      visit: `${M.visitType} · ${M.ar ? M.visitDate : nice(M.visitDate)}${M.visitScore ? " · " + M.visitScore : ""}`, time: `${new Date(M.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${new Date(M.endedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (${M.duration || mins(M.startedAt)} min)`,
      strengths: M.strengths, priorities: M.priorities, reflection: M.reflection, tips: M.tips, actions: tx.acts.map(a => ({ text: a.text, due: M.ar ? a.due : nice(a.due) })), support: M.support,
      followUp: M.ar ? M.followUp : nice(M.followUp), sig: M.sig, declined: M.declined });
    st.mpdf = { blob: r.blob, previews: r.pages.map(c => c.toDataURL("image/jpeg", .6)) };
  } catch (e) { st.msg.mfin = "Couldn't build the PDF: " + e.message; st.msg.mfinErr = 1; st.pdfErr = 1; }
  st.building = false; render();
}
function meetingEmail(M) {
  const t = teacherOf(M); const tx = meetingTexts(M); const ar = M.ar;
  const subject = ar ? `محضر المداولة الإشرافية – ${t.name} – ${M.date}` : `One-to-one meeting record – ${t.en || t.name} – ${nice(M.date)}`;
  const li = a => a.map(x => `<li>${esc(x)}</li>`).join("");
  const html = ar ? `<div dir="rtl" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;color:#16262c"><p>الأستاذ الفاضل/ ${esc(t.name)}،</p><p>السلام عليكم ورحمة الله وبركاته،</p><p>شكرًا لكم على حضور المداولة الإشرافية التي عُقدت بتاريخ ${esc(M.date)} عقب ${esc(M.visitType)} بتاريخ ${esc(M.visitDate)}. نرفق لكم المحضر الموقّع، ويتضمن ما يلي:</p>
    <p><b>التوصيات والإرشادات:</b></p><ul>${li(M.tips)}</ul><p><b>الإجراءات المتفق عليها:</b></p><ul>${li(tx.acts.map(a => `${a.text} (قبل ${a.due})`))}</ul><p><b>الدعم المقدم:</b> ${esc(tx.support)}</p><p><b>موعد المتابعة:</b> ${esc(fuLbl(M.followUp, 1))}</p>
    <p>نثق في قدرتكم على تحقيق ما اتُّفق عليه، ويسعدنا تقديم أي دعم تحتاجونه.</p><p>مع خالص التحية والتقدير،<br>${esc(OBS.ar)}</p></div>`
    : `<div style="font-family:Arial,sans-serif;font-size:15px;color:#16262c"><p>Dear Mr. ${esc(t.en || t.name)},</p><p>Thank you for the one-to-one meeting on ${esc(nice(M.date))} following the ${esc(M.visitType.toLowerCase())} on ${esc(nice(M.visitDate))}. Please find attached the signed meeting record, which includes:</p>
    <p><b>Tips and recommendations:</b></p><ul>${li(M.tips)}</ul><p><b>Agreed actions:</b></p><ul>${li(tx.acts.map(a => `${a.text} (by ${nice(a.due)})`))}</ul><p><b>Support offered:</b> ${esc(tx.support)}</p><p><b>Follow-up:</b> ${esc(fuLbl(M.followUp))}</p>
    <p>I am confident you will achieve what we agreed, and support is available whenever you need it.</p><p>Best regards,<br>${esc(OBS.name)}<br>${esc(OBS.role)}<br>${esc(SCHOOLS[M.school].name)}</p></div>`;
  return { subject, html, wa: ar ? `الأستاذ الفاضل/ ${t.name}، مرفق محضر المداولة الإشرافية بتاريخ ${M.date}. الإجراءات المتفق عليها: ${tx.actions}. موعد المتابعة: ${fuLbl(M.followUp, 1)}. مع التحية، ${OBS.ar}` : `Dear Mr. ${t.en || t.name}, please find attached the one-to-one meeting record from ${nice(M.date)}. Agreed actions: ${tx.actions}. Follow-up: ${fuLbl(M.followUp)}. Regards, ${OBS.name}` };
}
async function saveMeeting(M, via) {
  const t = teacherOf(M); const tx = meetingTexts(M);
  const d = st.data[M.school]; let ap = M.actionPlan;
  if (!ap && d && d.opts) { const th = (meetingThemes(st.visits.find(v => v.id === M.visitId) || { toolId: "", data: { ratings: {} } })[0]) || ""; ap = th && THEMES[th] ? pickFrom(d.opts.p, THEMES[th].action) : ""; }
  const row = [M.date, M.week, M.teacher, M.subject, `${M.visitType} ${M.visitDate}${M.visitScore ? " · " + M.visitScore : ""}`, new Date(M.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), new Date(M.endedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), M.duration || mins(M.startedAt),
    tx.reflection, tx.tips, tx.actions, tx.support, M.followUp, M.declined ? "Declined to sign" : (M.sig ? "Signed" : "Not signed"), via || "", OBS.name];
  const meeting = JSON.parse(JSON.stringify(M)); if (meeting.sig && meeting.sig.length > 30000) meeting.sig = "";
  const r = await api("writeMeeting", { school: M.school, week: M.week, teacher: M.teacher, row, actionPlan: ap || "", meeting });
  return r.done || [];
}

/* ---------- report / pdf ---------- */
function reportModel(V) {
  const t = teacherOf(V); const S = SCHOOLS[V.school]; const T = V.toolId === "walk" ? walkTool(V) : tool(V);
  const extra = T.extraFields ? T.extraFields.map(([k, l]) => [l, V.extra[k]]).filter(x => x[1]) : (V.toolId === "walk" ? [["Minutes in room", V.extra.minutes]] : (V.extra.duration ? [["Observation duration", V.extra.duration]] : []));
  return { school: S, teacher: t, tool: T, title: V.toolId === "walk" ? "Walkthrough Report" : "Classroom Visit Report", subject: V.subject || t.subject, grade: V.grade, dateText: nice(V.date), period: V.period, week: V.week, topic: V.topic, extra,
    data: V.data, summary: summary(V), followUpText: V.followUp ? nice(V.followUp) : "", plan: V.plan };
}
async function buildPdf(V) {
  if (st.building) return; st.pdf = null; st.pdfErr = 0; st.building = true; render();
  try {
    const r = await window.NabdReport.build(reportModel(V));
    st.pdf = { blob: r.blob, pages: r.pages.length, previews: r.pages.map(c => c.toDataURL("image/jpeg", .6)) };
  } catch (e) { st.msg.tracker = "Couldn't build the PDF: " + e.message; st.msg.trackerErr = 1; st.pdfErr = 1; }
  st.building = false; render();
}
const fname = V => `${V.toolId === "walk" ? "Walkthrough" : "Visit"}_${(teacherOf(V).en || V.teacher).replace(/[^\w؀-ۿ]+/g, "_")}_${V.date}.pdf`;
function b64(blob) { return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(",")[1]); f.onerror = rej; f.readAsDataURL(blob); }); }

/* ---------- development plan (built-in rules) ---------- */
const THEMES = {
  objectives: { area: ["objective"], strength: ["planned", "well-planned"], action: ["coaching", "model lesson"],
    acts: [["Write the learning outcome and success criteria in student-friendly words and refer back to them at the start, middle and end of each lesson", "Weeks 1–2", "Subject coordinator", "Lesson plans and photos of the board/slide"],
           ["Close every lesson by asking 3 students to explain what they learned and why it matters", "Weeks 1–4", "Self", "Short exit notes from students"],
           ["Observe a colleague who shares objectives well and adopt one technique", "Week 2", "Peer teacher", "Short reflection after the visit"]] },
  strategies: { area: ["strateg"], strength: ["active-learning", "active learning"], action: ["new strategy", "model lesson"],
    acts: [["Plan one cognitively challenging task per lesson (analyse, justify, compare or create) instead of recall-only questions", "Weeks 1–3", "Subject coordinator", "Lesson plans with the task highlighted"],
           ["Use think–pair–share or a structured discussion protocol at least twice a week and give learners wait time", "Weeks 1–4", "Self", "Student work samples"],
           ["Apply one new active-learning strategy and document its effect on learners", "Weeks 2–4", "Academic Director", "One-page strategy log"]] },
  differentiation: { area: ["differentiat"], strength: ["differentiat"], action: ["workshop", "coaching"],
    acts: [["Use a quick check to group learners and prepare a scaffold and an extension task for each lesson", "Weeks 1–3", "Subject coordinator", "Lesson plans showing the three levels"],
           ["Give struggling learners worked examples or sentence frames and give advanced learners a challenge question", "Weeks 1–4", "Self", "Samples of tiered tasks"],
           ["Attend a specialised training session on differentiated instruction and apply one idea", "Within the month", "PD team", "Reflection note"]] },
  assessment: { area: ["assessment", "feedback"], strength: ["assessment", "feedback"], action: ["new strategy", "coaching"],
    acts: [["Use a short check of understanding (mini-whiteboards, Classera quiz or exit question) in every lesson and adapt teaching from the results", "Weeks 1–4", "Self", "Exit question results"],
           ["Give specific feedback: what is correct, what to improve and how, then let learners revise", "Weeks 1–4", "Subject coordinator", "Before/after student work"],
           ["Record the most common misconception each week and plan how to reteach it", "Weeks 2–4", "Self", "Weekly misconception log"]] },
  engagement: { area: ["engagement", "participation"], strength: ["engagement", "positive"], action: ["peer visit", "model lesson"],
    acts: [["Use no-hands-up questioning and named turns so every learner speaks at least once each lesson", "Weeks 1–3", "Self", "Participation tracker"],
           ["Build structured pair or group roles into one task per lesson", "Weeks 1–4", "Subject coordinator", "Lesson plans and photos of group work"],
           ["Visit a colleague with high student engagement and try one of their routines", "Week 2", "Peer teacher", "Reflection after the peer visit"]] },
  management: { area: ["behaviour", "management"], strength: ["classroom management", "discipline"], action: ["coaching", "model lesson"],
    acts: [["Agree three clear classroom routines with learners and practise them for two weeks", "Weeks 1–2", "Self", "Routines poster and observation notes"],
           ["Plan transitions and timings for each lesson segment", "Weeks 1–4", "Self", "Timed lesson plans"],
           ["Hold a one-to-one coaching session on classroom management", "Week 1", "Academic Director", "Agreed action notes"]] },
  technology: { area: ["technology"], strength: ["technology"], action: ["workshop", "new strategy"],
    acts: [["Use one Classera interactive task (quiz, poll or assignment) tied to the lesson outcome each week and review the results with learners", "Weeks 1–4", "IT / Classera support", "Classera activity report"],
           ["Prepare legible, uncluttered slides with one worked example per concept", "Weeks 1–2", "Self", "Lesson slides"],
           ["Attend a short Classera tools session and apply one feature", "Within the month", "IT team", "Screenshot of the feature in use"]] },
  time: { area: ["time"], strength: ["punctual", "discipline"], action: ["follow-up visit", "coaching"],
    acts: [["Start on time with a ready warm-up task and a stated outcome", "Weeks 1–2", "Self", "Lesson plans with timings"],
           ["Time each lesson segment and keep 5 minutes for the closing check", "Weeks 1–4", "Self", "Timed lesson plans"],
           ["Agree a follow-up visit focused on pacing", "Week 3", "Academic Director", "Follow-up visit notes"]] },
  planning: { area: ["lesson plans", "plan"], strength: ["planned"], action: ["upload lesson plans", "coaching"],
    acts: [["Upload complete weekly lesson plans to Classera before the week starts", "Every week", "Self", "Classera lesson preparation report"],
           ["Choose rich texts or tasks that require interpretation or production", "Weeks 1–4", "Subject coordinator", "Lesson plans"],
           ["Review one plan with the coordinator before teaching", "Week 1", "Subject coordinator", "Reviewed plan"]] }
};
const THEME_OF = {
  online: { 1: "time", 2: "engagement", 3: "technology", 4: "technology", 5: "technology", 6: "objectives", 7: "strategies", 8: "differentiation", 9: "engagement", 10: "management", 11: "assessment", 12: "assessment" },
  online_ar: { 1: "time", 2: "engagement", 3: "technology", 4: "technology", 5: "technology", 6: "objectives", 7: "strategies", 8: "differentiation", 9: "engagement", 10: "management", 11: "assessment", 12: "assessment" },
  dl_general: { purpose: "objectives", challenge: "strategies", inquiry: "strategies", agency: "engagement", dialogue: "engagement", collab: "strategies", authentic: "strategies", inclusion: "differentiation", feedback: "assessment", transfer: "strategies", reflection: "assessment" },
  ip_en: { "1.1": "objectives", "1.2": "time", "2.1": "strategies", "2.2": "differentiation", "2.4": "technology", "2.3": "strategies", "3.1": "engagement", "3.2": "assessment", "3.3": "engagement", "4.1": "assessment", "4.2": "assessment", "5.1": "management", "5.2": "management" },
  ip_ar: { "1.1": "objectives", "1.2": "time", "2.1": "strategies", "2.2": "differentiation", "2.4": "technology", "2.3": "strategies", "3.1": "engagement", "3.2": "assessment", "3.3": "engagement", "4.1": "assessment", "4.2": "assessment", "5.1": "management", "5.2": "management" },
  dl_arabic: { clarity: "objectives", text: "planning", inference: "strategies", dialogue: "engagement", critical: "strategies", reading: "strategies", writing: "assessment", context: "strategies", participation: "engagement", feedback: "assessment", transfer: "strategies" }
};
function pickFrom(list, keys) { for (const k of keys) { const f = list.find(x => x.toLowerCase().includes(k)); if (f) return f; } return ""; }
const THEME_AR = {
  objectives: "كتابة هدف التعلم ومعايير النجاح بلغة يفهمها الطلاب والعودة إليها في بداية الحصة ووسطها ونهايتها",
  strategies: "تخطيط مهمة واحدة على الأقل في كل حصة تتطلب التحليل أو التبرير أو المقارنة بدل الاسترجاع فقط",
  differentiation: "إعداد دعم متدرج ومهمة إثرائية في كل حصة وتجميع الطلاب وفق نتائج تحقق سريع",
  assessment: "استخدام تحقق قصير من الفهم في كل حصة (سبورات صغيرة أو سؤال ختامي) وتعديل التدريس وفق النتائج",
  engagement: "استخدام الأسئلة الموجهة بالأسماء دون رفع الأيدي ليشارك كل طالب مرة واحدة على الأقل في الحصة",
  management: "الاتفاق مع الطلاب على ثلاثة إجراءات صفية واضحة وممارستها لمدة أسبوعين",
  technology: "توظيف نشاط تفاعلي واحد على كلاسيرا مرتبط بهدف الدرس أسبوعيًا ومراجعة نتائجه مع الطلاب",
  time: "البدء في الموعد بنشاط تهيئة جاهز وتوقيت مراحل الحصة مع ترك خمس دقائق للتحقق الختامي",
  planning: "رفع خطط الدروس الأسبوعية كاملة على كلاسيرا قبل بداية الأسبوع"
};
/* Fills the debrief from the ratings and evidence taps, so nothing has to be typed. */
function autoDebrief(V, force) {
  const T = tool(V); if (!T || T.kind !== "rubric") return;
  const db = V.data.debrief = V.data.debrief || {}; const r = V.data.ratings; const ar = !!T.rtl;
  const L = v => T.levels ? `${v} – ${T.levels[v - 1]}` : `${v}/4`;
  const rated = T.items.filter(i => r[i.n] > 0);
  if (!rated.length) return;
  const evOf = i => (V.data.ev[i.n] || []).join(ar ? "، " : ", ");
  const line = i => `${i.title} (${L(r[i.n])})${evOf(i) ? (ar ? ": " : ": ") + evOf(i) : ""}`;
  const hi = rated.slice().sort((a, b) => r[b.n] - r[a.n]); const top = hi.filter(i => r[i.n] === r[hi[0].n]).slice(0, 2);
  const lo = rated.slice().sort((a, b) => r[a.n] - r[b.n]); const minV = r[lo[0].n];
  const low = minV >= 4 ? [] : lo.filter(i => r[i.n] === minV).slice(0, 2);
  const act = V.plan && V.plan.actions && V.plan.actions[0];
  const fu = V.followUp ? (ar ? V.followUp : nice(V.followUp)) : "";
  const set = (k, v) => { if (force || !db[k]) db[k] = v; };
  set("strengths", top.map(line).join(ar ? "؛ " : "; ") + ".");
  set("priorities", low.length ? low.map(line).join(ar ? "؛ " : "; ") + "." : (ar ? "الحفاظ على المستوى الحالي ونقل الممارسة المتميزة إلى الزملاء." : "Sustain the current level and share this practice with colleagues."));
  const thLow = low.length ? (THEME_OF[V.toolId] || {})[low[0].n] : null;
  const actTxt = low.length && act ? (ar && THEME_AR[thLow] ? THEME_AR[thLow] : act.action) : (ar ? "مشاركة الممارسة المتميزة مع الزملاء من خلال زيارة تبادلية." : "Share the strong practice with colleagues through a peer visit.");
  set("action", `${actTxt}${fu ? (ar ? ` — المتابعة: ${fu}.` : ` — follow-up: ${fu}.`) : ""}`);
  set("recommendation", actTxt);
  set("support", act ? act.support : "");
}
async function makePlan(quiet) {
  const V = st.V; const d = st.data[V.school]; const t = teacherOf(V); const T = tool(V);
  const map = THEME_OF[V.toolId]; const r = V.data.ratings;
  const items = T.kind === "rubric" ? T.items.map(i => ({ k: i.n, title: i.title, v: r[i.n] })) : T.groups.flatMap(g => g.items).map(i => ({ k: i.k, title: i.title, v: r[i.k] }));
  const rated = items.filter(i => i.v > 0);
  if (!rated.length) { if (quiet) return; st.msg.plan = "Rate at least one indicator first."; st.msg.planErr = 1; render(); return; }
  const low = rated.slice().sort((a, b) => a.v - b.v)[0], high = rated.slice().sort((a, b) => b.v - a.v)[0];
  const tl = THEMES[map[low.k]] || THEMES.strategies, th = THEMES[map[high.k]] || THEMES.strategies;
  const area = pickFrom(d.opts.a, tl.area), strength = pickFrom(d.opts.s, th.strength), action = pickFrom(d.opts.p, tl.action);
  const fdays = low.v <= 1 ? 7 : 14; V.followUp = fuIso(V.school, iso(new Date(Date.now() + fdays * 864e5)));
  const goal = !V.followUp ? `After the final exams, show consistent practice in "${low.title}" so that it is observed at ${T.kind === "rubric" ? "level 3 or above" : "C (consistent) or S (strong)"} in the next visit.` : `By ${nice(V.followUp)}, show consistent practice in "${low.title}" so that it is observed at ${T.kind === "rubric" ? "level 3 or above" : "C (consistent) or S (strong)"} in the follow-up visit.`;
  const ar = /arab/i.test(t.lang || "");
  const lowAr = low.title, hiAr = high.title;
  const body = ar
    ? `الأستاذ الفاضل/ ${t.name}، السلام عليكم ورحمة الله وبركاته،\nشكرًا لاستقبالكم الزيارة الصفية بتاريخ ${V.date}. مرفق تقرير الزيارة. من أبرز نقاط القوة التي لاحظتها: ${hiAr}${strength ? " (" + strength + ")" : ""}.\nأولوية التطوير المقترحة: ${lowAr}${area ? " (" + area + ")" : ""}. أرفقت لكم خطة تطوير مهني من ثلاث خطوات${V.followUp ? `، وستكون المتابعة بتاريخ ${V.followUp}` : "، ونظرًا لقرب الاختبارات النهائية فلن تكون هناك زيارة متابعة في هذا الفصل"}. يسعدني تقديم أي دعم تحتاجونه.\nمع خالص التحية والتقدير،\n${OBS.ar}`
    : `Dear Mr. ${t.en || t.name},\nThank you for welcoming me to your class on ${nice(V.date)}. The visit report is attached. A clear strength I observed was "${high.title}"${strength ? " (" + strength + ")" : ""}.\nThe priority for your development is "${low.title}"${area ? " (" + area + ")" : ""}. Below is a three-step development plan; ${V.followUp ? `I will follow up on ${nice(V.followUp)}.` : "as the final exams are close, there is no follow-up visit this semester."} Please let me know if you need any support.\nBest regards,\n${OBS.name}, ${OBS.role}`;
  const wa = ar
    ? `الأستاذ الفاضل/ ${t.name}، مرفق تقرير الزيارة الصفية (${V.date}) وخطة التطوير. نقطة القوة: ${hiAr}. أولوية التطوير: ${lowAr}. ${V.followUp ? `المتابعة: ${V.followUp}. ` : ""}${OBS.ar}`
    : `Dear Mr. ${t.en || t.name}, attached is your classroom visit report (${nice(V.date)}) and development plan. Strength: ${high.title}. Priority: ${low.title}. ${V.followUp ? `Follow-up: ${nice(V.followUp)}. ` : ""}${OBS.name}, ${OBS.role}`;
  const rtlT = !!T.rtl; const thK = map[low.k];
  const actsAr = [[THEME_AR[thK] || THEME_AR.strategies, "الأسبوعان 1–2", "المعلم", "خطط الدروس وعينات من أعمال الطلاب"],
    ["حضور حصة لزميل متميز في هذا المؤشر وتطبيق أسلوب واحد منه", "الأسبوع 2", "منسق المادة", "تأمل مكتوب قصير بعد الزيارة"],
    ["زيارة متابعة للتحقق من التحسن في المؤشر", nice(V.followUp), "المدير الأكاديمي", "تقرير زيارة المتابعة"]].filter(r => V.followUp || !/متابعة/.test(r[0]));
  const goalAr = !V.followUp ? `بعد الاختبارات النهائية، إظهار ممارسة متسقة في «${low.title}» بحيث تُلاحظ بمستوى 3 (فعال) فأعلى في الزيارة القادمة.` : `بحلول ${V.followUp}، إظهار ممارسة متسقة في «${low.title}» بحيث تُلاحظ بمستوى 3 (فعال) فأعلى في زيارة المتابعة.`;
  V.plan = { goal: rtlT ? goalAr : goal, actions: (rtlT ? actsAr : tl.acts.filter(r => V.followUp || !/follow-up/i.test(r[0]))).map(([action, timeline, support, evidence]) => ({ action, timeline, support, evidence })),
    emailSubject: ar ? `تقرير الزيارة الصفية وخطة التطوير – ${V.date}` : `Classroom visit report and development plan – ${nice(V.date)}`,
    emailBody: body, whatsapp: wa };
  V.tracker = { s: strength, a: area, p: action };
  autoDebrief(V, !quiet);
  if (quiet) { save(); return; }
  st.msg.plan = `Plan redrafted from the lowest-rated indicator (${low.title}).`; st.msg.planErr = 0; save(); render();
}

/* ---------- tracker writes ---------- */
const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ckVal = (T, v) => (T.kind === "rubric" || T.id === "walk") ? (v >= 3 ? "Yes" : v === 2 ? "To some extent" : v === 1 ? "No" : null) : (v >= 2 ? "Yes" : v === 1 ? "To some extent" : null);
async function updateTracker(V) {
  const T = V.toolId === "walk" ? walkTool(V) : tool(V); const sm = summary(V);
  const map = V.toolId === "walk" ? Object.fromEntries(walkItems(V).filter(i => i.col).map(i => [i.col, i.k])) : T.checklist;
  const checklist = {}; Object.entries(map).forEach(([col, k]) => { const v = ckVal(T, V.data.ratings[k]); if (v) checklist[col] = v; });
  const visit = JSON.parse(JSON.stringify(V)); visit.toolLabel = T.label || T.title; visit.planGoal = V.plan ? V.plan.goal : "";
  const log = [V.date, V.week, V.teacher, V.subject || teacherOf(V).subject || "", V.toolId === "walk" ? "Walkthrough" : "Class visit", T.label || T.title, sm.text, sm.s5 == null ? "" : sm.s5, V.tracker ? V.tracker.s : "", V.tracker ? V.tracker.a : "", V.toolId === "walk" ? (V.data.debrief.next || "") : ((V.plan && V.plan.goal) || (V.tracker && V.tracker.p) || ""), V.followUp || "", "", OBS.name, V.toolId === "walk" ? (V.data.debrief.praise || "") : (V.topic || "")];
  const r = await api("writeVisit", { school: V.school, week: V.week, teacher: V.teacher, kind: V.toolId === "walk" ? "walk" : "visit", obs: V.toolId === "walk" ? null : sm.s5, tracker: V.tracker || {}, checklist, log, visit });
  coordFromDone(V, r.done || []);
  return r.done || [];
}
async function saveVisitDb() { loadVisits(); }

/* ---------- sending ---------- */
function emailHtml(V) {
  const t = teacherOf(V); const p = V.plan || {}; const ar = /arab/i.test(t.lang || "");
  const body = (p.emailBody || (V.toolId === "walk" ? `${V.data.debrief.praise || ""}\n\n${V.data.debrief.next || ""}` : "Please find attached the report from my recent visit to your class.")).split(/\n+/).map(x => `<p>${esc(x)}</p>`).join("");
  const pa = isAr(p.goal || "");
  const plan = (p.actions || []).length ? `<div dir="${pa ? "rtl" : "ltr"}"><h3 style="color:#0d5b70">${pa ? "خطة التطوير المهني" : "Professional development plan"}</h3><p><b>${pa ? "الهدف" : "Goal"}:</b> ${esc(p.goal)}</p><table cellpadding="6" style="border-collapse:collapse;border:1px solid #ccd"><tr style="background:#e8f2f5"><th align="${pa ? "right" : "left"}">${pa ? "الإجراء" : "Action"}</th><th align="${pa ? "right" : "left"}">${pa ? "المدة" : "Timeline"}</th><th align="${pa ? "right" : "left"}">${pa ? "الدعم" : "Support"}</th><th align="${pa ? "right" : "left"}">${pa ? "الدليل" : "Evidence"}</th></tr>${p.actions.map(a => `<tr><td style="border-top:1px solid #ccd">${esc(a.action)}</td><td style="border-top:1px solid #ccd">${esc(a.timeline)}</td><td style="border-top:1px solid #ccd">${esc(a.support)}</td><td style="border-top:1px solid #ccd">${esc(a.evidence)}</td></tr>`).join("")}</table>${V.followUp ? `<p><b>${pa ? "المتابعة" : "Follow-up"}:</b> ${esc(pa ? V.followUp : nice(V.followUp))}</p>` : ""}</div>` : "";
  return `<div dir="${ar ? "rtl" : "ltr"}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;color:#16262c">${body}</div>${plan}<p style="margin-top:18px">${esc(OBS.name)}<br>${esc(OBS.role)}<br>${esc(SCHOOLS[V.school].name)} · Al-Motaqadimah Schools Company</p>`;
}
async function sendEmail(V) {
  const key = V.school + "|" + V.teacher; const to = (st.emails[key] || "").trim();
  if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Add the teacher's email first.");
  const t = teacherOf(V);
  const subject = (V.plan && V.plan.emailSubject) || `${V.toolId === "walk" ? "Walkthrough" : "Classroom visit"} report – ${t.en || t.name} – ${nice(V.date)}`;
  await api("sendEmail", { to, subject, html: emailHtml(V), pdf: await b64(st.pdf.blob), filename: fname(V) });
}
function waNumber(m) { let s = String(m || "").replace(/\D/g, ""); if (s.startsWith("00")) s = s.slice(2); if (s.startsWith("05")) s = "966" + s.slice(1); else if (s.length === 9 && s.startsWith("5")) s = "966" + s; return s; }
function waText(V) {
  const t = teacherOf(V); const ar = /arab/i.test(t.lang || "");
  if (V.plan && V.plan.whatsapp) return V.plan.whatsapp;
  return ar ? `الأستاذ الفاضل/ ${t.name}، مرفق تقرير ${V.toolId === "walk" ? "الجولة الصفية" : "الزيارة الصفية"} بتاريخ ${V.date}. شاكرين جهودكم. ${OBS.ar}`
    : `Dear Mr. ${t.en || t.name}, please find attached the ${V.toolId === "walk" ? "walkthrough" : "classroom visit"} report from ${nice(V.date)}. Thank you for your efforts. ${OBS.name}, ${OBS.role}`;
}
async function savePdf(V) {
  const u = URL.createObjectURL(st.pdf.blob); const l = document.createElement("a"); l.href = u; l.download = fname(V); document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
async function sharePdf(V) {
  const file = new File([st.pdf.blob], fname(V), { type: "application/pdf" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: waText(V) }); return true; }
  return false;
}

/* ===================== Update 9 ===================== */
const DEPTS = [["Islamic Studies", "الدراسات الإسلامية", /islam|qur|quran|tahf|إسلام|اسلام|قرآن|تحفيظ|توحيد|فقه|حديث|تفسير/i], ["Social Studies", "الدراسات الاجتماعية", /social|h\s*&\s*g|history|geog|اجتماع|تاريخ|جغراف/i], ["Arabic", "اللغة العربية", /arab|عرب|noor|نور/i], ["English", "اللغة الإنجليزية", /english|phonics|إنجليز/i], ["Mathematics", "الرياضيات", /math|رياضيات/i], ["Science", "العلوم", /scien|physic|chem|biol|علوم|فيزياء|كيمياء|أحياء/i], ["Computer & Digital", "الحاسب والمهارات الرقمية", /comput|ict|digital|tech|حاسب|رقمي/i], ["French", "اللغة الفرنسية", /french|فرنس/i]];
const deptOf = s => { for (const d of DEPTS) if (d[2].test(s || "")) return d[0]; return "Other subjects"; };
const deptAr = en => (DEPTS.find(d => d[0] === en) || [0, "مواد أخرى"])[1];
const todayIso = () => iso(new Date());
function dlB64(b64s, name) { const bin = atob(b64s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const u = URL.createObjectURL(new Blob([u8], { type: "application/pdf" })); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
const oldApi = e => /Unknown action/i.test(errText(e)) ? "Update the Apps Script to the new version first (update 9 steps)." : errText(e);
const msgBox = k => st.msg[k] ? `<div class="status ${st.msg[k + "Err"] ? "err" : "ok"}">${esc(st.msg[k])}</div>` : "";

/* ---------- Happening now ---------- */
const hm2 = (h, mi) => (h < 6 ? h + 12 : h) * 60 + mi;
const rangeOf = x => { const t = (x.time || "").match(/(\d+):(\d+)\s*-\s*(\d+):(\d+)/); return t ? [hm2(+t[1], +t[2]), hm2(+t[3], +t[4])] : null; };
const fmtM = m => { const h = Math.floor(m / 60), mi = m % 60; return (h > 12 ? h - 12 : h) + ":" + String(mi).padStart(2, "0") + (h >= 12 ? " pm" : " am"); };
function nowState() { const n = new Date(); return st.nowAt ? st.nowAt : { day: WD[n.getDay()], m: n.getHours() * 60 + n.getMinutes() }; }
function nowList(k) {
  const d = st.data[k]; const N = nowState(); if (!d || !d.tt) return { cur: [], next: [], free: [], N };
  const today = d.tt.filter(x => x.day === N.day && rangeOf(x));
  const cur = today.filter(x => { const r = rangeOf(x); return N.m >= r[0] && N.m < r[1]; }).map(x => Object.assign({ school: k }, x));
  const starts = today.map(x => rangeOf(x)[0]).filter(v => v > N.m); const ns = starts.length ? Math.min(...starts) : null;
  const next = ns == null ? [] : today.filter(x => rangeOf(x)[0] === ns).map(x => Object.assign({ school: k }, x));
  const busy = new Set(cur.map(x => x.teacher)); const inDay = today.length && N.m >= Math.min(...today.map(x => rangeOf(x)[0])) && N.m < Math.max(...today.map(x => rangeOf(x)[1]));
  const free = inDay ? [...new Set(today.map(x => x.teacher))].filter(t => !busy.has(t)).map(t => ({ school: k, teacher: t })) : [];
  return { cur, next, free, N, ns, any: today.length };
}
const stageOrder = { Primary: 1, Intermediate: 2, Secondary: 3 };
function visitedToday(k, name) { const t = todayIso(); return st.visits.some(v => v.school === k && v.teacher === name && v.date === t && v.kind !== "meeting") || ((st.data[k] || {}).vlog || []).some(v => v.teacher === name && v.date === t && /visit|walk/i.test(v.type)); }
function renderNow() {
  const ks = st.nowBoth ? ["amjad", "nahda"] : [st.school];
  const L = ks.map(nowList); const N = L[0].N;
  const cur = [].concat(...L.map(x => x.cur)), next = [].concat(...L.map(x => x.next)), free = [].concat(...L.map(x => x.free));
  const tOf = x => (st.data[x.school].teachers || []).find(t => t.name === x.teacher) || {};
  cur.sort((a, b) => (stageOrder[tOf(a).stage] || 9) - (stageOrder[tOf(b).stage] || 9) || String(a.cls).localeCompare(String(b.cls), undefined, { numeric: true }));
  const vis = cur.filter(x => visitedToday(x.school, x.teacher)).length;
  const weekend = N.day === "Fri" || N.day === "Sat";
  const card = x => { const r = rangeOf(x); const left = r[1] - N.m; const t = tOf(x); const v = visitedToday(x.school, x.teacher);
    return `<div class="item" style="cursor:default;align-items:center"><div style="display:flex;gap:10px;align-items:center"><span class="room">${esc(x.cls || "–")}</span><div><b${dir(x.teacher)}>${esc(x.teacher)}</b>${v ? ` <span class="tag" style="color:var(--ok)">✓ visited today</span>` : ""}<div class="small mut">${esc(x.subject)} · P${esc(x.period)} · ${esc(x.time.replace(/\s/g, ""))}${st.nowBoth ? " · " + esc(SCHOOLS[x.school].short) : ""} · <b>${left} min left</b>${t.stage ? " · " + esc(t.stage) : ""}</div></div></div>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="chip" data-act="nvisit" data-k="${x.school}" data-t="${esc(x.teacher)}" data-p="${esc(x.period)}">Visit</button><button class="chip" data-act="nwalk" data-k="${x.school}" data-t="${esc(x.teacher)}" data-p="${esc(x.period)}">Walk</button></div></div>`; };
  view.innerHTML = `<h1>🔴 Happening now</h1>
  <p class="mut small">${esc(WDL[N.day] || N.day)} · ${fmtM(N.m)}${st.nowAt ? " (preview)" : " · updates every minute"} · from the timetable</p>
  <div class="chips" style="margin:6px 0"><button class="chip" data-act="nboth" data-v="0" aria-pressed="${!st.nowBoth}">${esc(SCHOOLS[st.school].short)}</button><button class="chip" data-act="nboth" data-v="1" aria-pressed="${!!st.nowBoth}">Both schools</button>${st.nowAt ? `<button class="chip" data-act="nlive">Back to live</button>` : ""}</div>
  <div class="kpis"><div class="kpi"><b>${cur.length}</b><span>Lessons running</span></div><div class="kpi"><b>${free.length}</b><span>Teachers free now</span></div><div class="kpi"><b>${vis}/${cur.length}</b><span>Visited today</span></div></div>
  ${weekend ? `<div class="status">${esc(WDL[N.day])} is not a school day. Use “Preview another time” below.</div>` : ""}
  <div class="card"><h2 style="margin-top:0">In class now</h2>${cur.length ? cur.map(card).join("") : `<p class="mut">No lessons are running at this moment${L.some(x => x.ns != null) ? ` · next period starts at ${fmtM(Math.min(...L.filter(x => x.ns != null).map(x => x.ns)))}` : ""}.</p>`}</div>
  ${next.length ? `<div class="card"><h2 style="margin-top:0">Next period · ${fmtM(Math.min(...L.filter(x => x.ns != null).map(x => x.ns)))}</h2>${next.map(x => `<div class="item" style="cursor:default"><div><b${dir(x.teacher)}>${esc(x.teacher)}</b><div class="small mut">${esc(x.cls)} · ${esc(x.subject)} · P${esc(x.period)}</div></div><span class="tag">${esc(x.time.replace(/\s/g, ""))}</span></div>`).join("")}</div>` : ""}
  ${free.length ? `<div class="card"><h2 style="margin-top:0">Free now (good time for a one-to-one meeting)</h2><div class="chips">${free.map(x => `<button class="chip" data-act="open2" data-k="${x.school}" data-t="${esc(x.teacher)}"${dir(x.teacher)}>${esc(x.teacher)}</button>`).join("")}</div></div>` : ""}
  <details class="card"><summary>Preview another time</summary><div class="sel"><div><label class="f" for="nd">Day</label><select id="nd">${["Sun", "Mon", "Tue", "Wed", "Thu"].map(x => `<option value="${x}"${x === N.day ? " selected" : ""}>${WDL[x]}</option>`).join("")}</select></div><div><label class="f" for="nt">Time</label><input id="nt" type="time" value="${String(Math.floor(N.m / 60)).padStart(2, "0")}:${String(N.m % 60).padStart(2, "0")}"></div></div><div class="btns"><button class="btn alt" data-act="nprev">Show</button></div></details>`;
}
setInterval(() => { if (st.view === "now" && !st.nowAt && !document.querySelector("details[open]")) render(); }, 60000);

/* ---------- visit plan (home) ---------- */
async function loadPlan(k) { try { st.plan = st.plan || {}; st.plan[k] = await api("visitPlan", { school: k, date: nextDuty(k) }); if (st.view === "home" && st.school === k) render(); } catch (e) { st.plan = st.plan || {}; st.plan[k] = { error: oldApi(e) }; } }
function homeExtras() {
  const k = st.school; const p = (st.plan || {})[k]; const d = st.data[k] || {};
  const tools = `<div class="chips" style="margin:8px 0"><button class="chip" data-act="gonow">🔴 Happening now</button><button class="chip" data-act="gorep" data-v="dept">🏛️ Departments</button><button class="chip" data-act="gorep" data-v="mgmt">📋 Weekly report</button><button class="chip" data-act="gorep" data-v="month">🗓️ Monthly reports</button></div>`;
  const plan = !p ? `<div class="card"><h2 style="margin-top:0">📅 Today's visit plan</h2><p class="mut small">Working out who to visit today…</p></div>`
    : p.error ? "" : p.off ? `<div class="card"><h2 style="margin-top:0">📅 No class visits ${p.date === todayIso() ? "today" : "on " + esc(nice(p.date))}</h2><p class="mut">${esc(p.off.en)} · ${esc(nice(p.off.from))} – ${esc(nice(p.off.to))} (academic calendar).</p></div>` : `<div class="card"><h2 style="margin-top:0">📅 ${p.planned && p.planned.length ? "Other options if you have time" : (p.date && p.date !== todayIso() ? "Suggested visits for " + esc(nice(p.date)) : "Suggested visits today")}</h2><p class="small mut" style="margin-top:-6px">Each one in a different period, spread across the day.</p>${p.date && p.date !== todayIso() ? `<p class="small mut" style="margin-top:-6px">Today is not an ${esc(SCHOOLS[k].short)} day (${k === "amjad" ? "Mon · Tue" : "Sun · Wed · Thu"}), so this is the plan for your next day there.</p>` : ""}${p.items.length ? p.items.map((x, i) => `<div class="item" style="cursor:default"><div><b${dir(x.teacher)}>${i + 1}. ${esc(x.teacher)}</b><div class="small mut">P${esc(x.lesson.period)} · ${esc(String(x.lesson.time).replace(/\s/g, ""))} · ${esc(x.lesson.cls)} · ${esc(x.lesson.subject)}</div><div class="small" style="color:var(--teal2)">${esc(x.why.join(" · "))}</div></div><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="chip" data-act="startvisit" data-t="${esc(x.teacher)}">Visit</button><button class="chip" data-act="startwalk" data-t="${esc(x.teacher)}">Walk</button></div></div>`).join("") : `<p class="mut">No more lessons in the timetable today.</p>`}
      ${p.followups && p.followups.length ? `<p class="small"><b>Follow-ups due:</b> ${p.followups.map(f => esc(f.teacher)).join(" · ")}</p>` : ""}<p class="small mut">Ranked by days since the last visit, follow-ups due, last week's result and recent warnings. Each school-day morning at 6 am you get the plan for that day's school by email.</p></div>`;
  const anchor = view.querySelector(".kpis"); if (anchor) anchor.insertAdjacentHTML("beforebegin", tools + (p && p.planned && p.planned.length ? plannedCard() : plan));
}

/* ---------- More ---------- */
function renderMore() {
  view.innerHTML = `<h1>More</h1>
  <div class="card">
  <div class="item" data-act="gotab" data-v="mplan"><div><b>📆 Monthly visit plan</b><div class="small mut">Every teacher visited each month · max 2 a day</div></div><span>›</span></div>
  <div class="item" data-act="gotab" data-v="auto"><div><b>✉️ Automatic emails</b><div class="small mut">What is sent, when, to whom · On/Off</div></div><span>›</span></div>
  <div class="item" data-act="gotab" data-v="pd"><div><b>🎓 Professional development</b><div class="small mut">Sessions, attendance and PD hours</div></div><span>›</span></div>
  <div class="item" data-act="gorep" data-v="dept"><div><b>🏛️ Department performance</b><div class="small mut">Weekly and monthly, with points</div></div><span>›</span></div>
  <div class="item" data-act="gorep" data-v="mgmt"><div><b>📋 Weekly management report</b><div class="small mut">For you and the branch principal</div></div><span>›</span></div>
  <div class="item" data-act="gorep" data-v="month"><div><b>🗓️ Monthly teacher reports</b><div class="small mut">One PDF per teacher, sent by email</div></div><span>›</span></div>
  <div class="item" data-act="gotab" data-v="coords"><div><b>👥 Coordinators & report recipients</b><div class="small mut">Who gets visit summaries and reports</div></div><span>›</span></div>
  <div class="item" data-act="gohist"><div><b>🗂️ Visit history</b><div class="small mut">Reopen and resend any report</div></div><span>›</span></div>
  <div class="item" data-act="gotab" data-v="settings"><div><b>⚙️ Settings</b><div class="small mut">Apps Script link and PIN</div></div><span>›</span></div></div>
`;
}

/* ---------- Reports ---------- */
function repState(d) { st.rep = st.rep || { kind: "dept", scope: "week" }; const R = st.rep; if (!R.week) R.week = d.current; if (!R.month) R.month = (d.weekMap[d.current] || {}).month; return R; }
async function loadRep(opts) {
  const d = st.data[st.school]; const R = repState(d); const k = R.kind + "|" + R.scope + "|" + (R.scope === "month" || R.kind === "month" ? R.month : R.week) + "|" + st.school;
  if (R.key === k && (R.res || R.err || R.loading) && !opts) return; R.key = k; R.res = null; R.err = null; R.loading = true; render();
  try {
    if (R.kind === "month") R.res = await api("monthly", { school: st.school, key: R.month });
    else R.res = await api("report", { school: st.school, kind: R.kind, scope: R.kind === "mgmt" ? "week" : R.scope, key: R.kind === "mgmt" || R.scope === "week" ? R.week : R.month });
  } catch (e) { R.err = oldApi(e); }
  R.loading = false; if (R.key !== k) return; if (st.view === "reports") render();
}
function renderReports(d) {
  const R = repState(d); const months = [...new Set(d.weeks.map(w => w.month))]; const past = d.weeks.filter(w => w.start <= new Date());
  const kinds = [["dept", "🏛️ Departments"], ["mgmt", "📋 Weekly management"], ["month", "🗓️ Monthly teacher reports"]];
  let body = "";
  const sel = (R.kind === "dept" ? `<div class="chips" style="margin:6px 0"><button class="chip" data-act="rscope" data-v="week" aria-pressed="${R.scope === "week"}">Weekly</button><button class="chip" data-act="rscope" data-v="month" aria-pressed="${R.scope === "month"}">Monthly</button></div>` : "") +
    ((R.kind === "mgmt" || (R.kind === "dept" && R.scope === "week")) ? `<label class="f" for="rw">Week</label><select id="rw" data-act="rweek">${past.slice().reverse().map(w => `<option${w.code === R.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select>`
      : `<label class="f" for="rm">Month</label><select id="rm" data-act="rmonth">${months.map(m => `<option${m === R.month ? " selected" : ""}>${esc(m)}</option>`).join("")}</select>`);
  if (R.err) body = `<div class="status err">${esc(R.err)}</div>`;
  else if (!R.res) body = `<div class="loading">Building the report…</div>`;
  else if (R.kind === "month") {
    const L = (R.res.list || []).slice().sort((a, b) => (b.points ?? -1e9) - (a.points ?? -1e9));
    body = `<div class="card"><h2 style="margin-top:0">${esc(R.month)} · ${L.filter(x => x.weeks).length} teachers with data</h2>
    ${L.map(x => `<div class="item" style="cursor:default"><div><b${dir(x.name)}>${esc(x.name)}</b><div class="small mut">${esc(x.dept)} · ${x.weeks} week(s)${x.email ? "" : " · no email"}</div></div><div class="row" style="gap:6px;flex-wrap:nowrap"><span class="pct">${x.points == null ? "–" : x.points}</span><button class="chip" data-act="mprev" data-t="${esc(x.name)}">PDF</button></div></div>`).join("")}
    <div class="btns"><button class="btn green" data-act="msendall">${R.preview ? "Tap again to send to " + R.preview.sent.length + " teachers" : "📧 Send to all teachers"}</button></div>${msgBox("rep")}
    <p class="small mut">Each teacher gets his own report by email (English, or Arabic for identity subjects) with the PDF attached. This also happens by itself on the last Thursday of each month.</p></div>`;
  } else {
    const data = R.res.data; const D = R.kind === "dept" ? data : null;
    body = (D ? `<div class="card"><h2 style="margin-top:0">Department ranking</h2><ol class="rank">${D.map((x, i) => `<li style="cursor:default"><span class="n">${i + 1}</span><div><div class="nm">${esc(x.dept)} · <span dir="rtl">${esc(x.ar)}</span></div><div class="small mut">${x.n} teachers · ${x.visits} visits · 🌟 ${x.apprec} · ⚠️ ${x.warns}${x.best ? " · top: " + esc(x.best) : ""}</div><div class="bar"><i style="width:${Math.max(0, Math.min(100, x.points || 0))}%"></i></div></div><span class="pct">${x.points == null ? "–" : x.points}</span></li>`).join("")}</ol></div>` : "") +
      `<div class="card repv">${R.res.html}</div>
      <div class="btns"><button class="btn" data-act="remail">📧 Email PDF</button><button class="btn alt" data-act="rpdf">⬇️ Download PDF</button></div>${msgBox("rep")}`;
  }
  view.innerHTML = `<button class="chip" data-act="gotab" data-v="more">← More</button><h1>Reports · ${esc(SCHOOLS[st.school].short)}</h1>
  <div class="chips" style="margin:6px 0">${kinds.map(([k, l]) => `<button class="chip" data-act="rkind" data-v="${k}" aria-pressed="${R.kind === k}">${l}</button>`).join("")}</div>
  <div class="card" style="padding-top:4px">${sel}</div>${body}`;
  loadRep();
}

/* ---------- Coordinators & recipients ---------- */
function renderCoords(d) {
  const depts = [...new Set(d.teachers.map(t => deptOf(t.subject)))]; const co = d.coords || {};
  view.innerHTML = `<button class="chip" data-act="gotab" data-v="more">← More</button><h1>Coordinators · ${esc(SCHOOLS[st.school].short)}</h1>
  <div class="card"><p class="small mut" style="margin-top:0">After every class visit or walkthrough you send, the department coordinator gets a short summary and is asked to support the teacher with the agreed action.</p>
  ${depts.map(dp => `<label class="f">${esc(dp)} · <span dir="rtl">${esc(deptAr(dp))}</span></label><select data-act="setcoord" data-d="${esc(dp)}"><option value="">— no coordinator —</option>${d.teachers.slice().sort((a, b) => (deptOf(b.subject) === dp) - (deptOf(a.subject) === dp)).map(t => `<option value="${esc(t.name)}"${co[dp] === t.name ? " selected" : ""}>${esc(t.name)} · ${esc(t.subject)}</option>`).join("")}</select>`).join("")}
  ${msgBox("co")}</div>
  <div class="card"><h2 style="margin-top:0">Report recipients</h2><p class="small mut">The weekly and monthly reports always go to you${d.me ? " (" + esc(d.me) + ")" : ""}. Add the branch principal or others, separated by commas.</p>
  <input id="recips" value="${esc(d.recips || "")}" placeholder="principal@school.com" autocapitalize="off"><div class="btns"><button class="btn alt" data-act="saverecips">Save</button></div>${msgBox("rc")}</div>`;
}
async function coordNotify(V) {
  if (V.noCoord || (V.done && V.done.coord)) return; const d = st.data[V.school]; const t = teacherOf(V); const dept = deptOf(V.subject || t.subject); const c = (d.coords || {})[dept];
  if (!c || c === V.teacher) return; const walk = V.toolId === "walk"; const sm = summary(V);
  try {
    await api("coordNotify", { school: V.school, coordinator: c, teacher: V.teacher, dept, kind: walk ? "walk" : "visit", date: V.date, cls: [V.grade, V.subject].filter(Boolean).join(" · "), score: sm.text,
      strength: walk ? V.data.debrief.praise : (V.tracker && V.tracker.s) || "", area: walk ? "" : (V.tracker && V.tracker.a) || "", action: walk ? V.data.debrief.next : (V.plan && V.plan.goal) || (V.tracker && V.tracker.p) || "", followUp: V.followUp || "" });
    V.done.coord = true; save(); st.msg.coord = "Summary sent to the coordinator " + c + "."; st.msg.coordErr = 0;
  } catch (e) { st.msg.coord = "Coordinator summary: " + oldApi(e); st.msg.coordErr = 1; }
}
function coordCard(V) {
  const d = st.data[V.school]; const dept = deptOf(V.subject || teacherOf(V).subject); const c = (d.coords || {})[dept];
  if (!c || c === V.teacher) return "";
  return `<div class="card" id="cocard"><div class="row" style="justify-content:space-between"><span class="small">👥 Coordinator summary to <b>${esc(c)}</b> (${esc(dept)})</span><button class="chip" data-act="cotog" aria-pressed="${!V.noCoord}">${V.done && V.done.coord ? "Sent ✓" : V.noCoord ? "Off" : "On"}</button></div>${msgBox("coord")}</div>`;
}

/* ---------- Rank profile ---------- */
const RKL = [["ws", "Workshops delivered", "ورش تدريبية نفذها"], ["ml", "Model / applied lessons", "حصص تطبيقية"], ["br", "Bulletins / action research", "نشرات أو بحوث إجرائية"], ["mb", "Professional memberships", "عضويات مهنية"], ["ex", "Exhibitions / forums", "معارض أو ملتقيات"], ["ks", "Knowledge sharing", "مشاركة المعرفة"], ["in", "Initiatives", "مبادرات"], ["sp", "Students sponsored", "رعاية مجموعة طلاب"]];
const rkColor = p => p == null ? "var(--line)" : p >= .95 ? "#4a7d14" : p >= .9 ? "#1b84a6" : p >= .75 ? "#c48a1b" : "#b3261e";
function renderRank(d) {
  const t = d.teachers.find(x => x.name === st.teacher); const R = (d.ranks || {})[st.teacher];
  if (!t) { st.view = "teachers"; return render(); }
  if (!R) { view.innerHTML = `<button class="chip" data-act="open" data-t="${esc(t.name)}">← Back</button><h1>Rank profile</h1><div class="status">Update the Apps Script to version 9 to see the rank profile.</div>`; return; }
  const E = R.ev || {};
  view.innerHTML = `<button class="chip" data-act="open" data-t="${esc(t.name)}">← ${esc(t.name)}</button>
  <h1 dir="rtl" style="text-align:right">ملف رتبة المعلم</h1><p class="mut" dir="rtl" style="text-align:right">${esc(t.name)} · ${esc(t.subject)} · الرتبة الحالية: ${esc(R.current.ar)}</p>
  <div class="card" dir="rtl" style="text-align:right"><div style="display:flex;gap:14px;align-items:center"><div class="ring" style="--p:${R.total || 0};--c:${rkColor(R.total == null ? null : R.total / 100)}"><b>${R.total == null ? "–" : R.total + "%"}</b></div><div><b>${esc(R.status.ar)}</b><div class="small mut">${esc(R.status.en)}${R.est ? " · تقدير مبدئي: بعض المجالات بلا بيانات بعد" : ""}</div></div></div>
  ${R.checks.map(c => `<div class="item" style="cursor:default"><span>${c.ok ? "✅" : "⬜"} ${esc(c.ar)}</span><b>${esc(c.v)}</b></div>`).join("")}</div>
  ${R.domains.map(dm => `<div class="card" dir="rtl" style="text-align:right"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(dm.ar)} <span class="small mut">${dm.w}%</span></h2><b style="color:${rkColor(dm.pct)}">${pct(dm.pct)}</b></div><div class="bar"><i style="width:${Math.round((dm.pct || 0) * 100)}%;background:${rkColor(dm.pct)}"></i></div>
    ${dm.parts.map(p => `<div class="row small" style="justify-content:space-between;margin-top:6px"><span>${esc(p.ar)}</span><span class="mut">${pct(p.v)}</span></div>`).join("")}</div>`).join("")}
  ${R.missing.length ? `<div class="card" dir="rtl" style="text-align:right"><h2 style="margin-top:0">لرفع النقاط أولًا</h2>${R.missing.map(m => `<div class="item" style="cursor:default"><span>${esc(m.ar)} <span class="small mut">(${pct(m.v)})</span></span><b style="color:var(--green)">+${m.gain}</b></div>`).join("")}</div>` : ""}
  <div class="card" dir="rtl" style="text-align:right"><h2 style="margin-top:0">الشواهد (اضغط + عند كل شاهد)</h2>
  ${RKL.map(([k, en, ar]) => `<div class="item" style="cursor:default;align-items:center"><div><b>${esc(ar)}</b><div class="small mut" dir="ltr" style="text-align:right">${esc(en)}</div></div><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="chip" data-act="rkc" data-c="${k}" data-v="-1" aria-label="minus">−</button><b style="min-width:1.5em;text-align:center">${E[k] || 0}</b><button class="chip" data-act="rkc" data-c="${k}" data-v="1" aria-label="plus">+</button></div></div>`).join("")}${msgBox("rk")}</div>
  <div class="btns"><button class="btn" data-act="rkfile">⬇️ ملف الشواهد PDF للجنة</button></div>
  <p class="small mut" dir="rtl" style="text-align:right">الأوزان من وثيقة مشروع رتب المعلمين ١٤٤٧هـ (الممارسات ٢٥٪ · النواتج ٤٠٪ · المسؤوليات ٢٥٪ · الإبداع ١٠٪). الحساب آلي من المتتبعات والشواهد، والاعتماد النهائي للجنة الفرعية.</p>`;
}

/* ---------- Profile extras: rank, badges, student results ---------- */
function profileExtras() {
  const d = st.data[st.school]; const name = st.teacher; const R = (d.ranks || {})[name]; const B = (d.badges || {})[name] || []; const TR = (st.tres || {})[st.school + "|" + name];
  const rank = R ? `<div class="card" data-act="gorank" style="cursor:pointer"><div class="row" style="justify-content:space-between"><h2 style="margin:0">🎖️ Rank profile · ملف الرتبة</h2><b style="color:${rkColor(R.total == null ? null : R.total / 100)}">${R.total == null ? "–" : R.total + "%"}</b></div><div class="bar"><i style="width:${R.total || 0}%;background:${rkColor(R.total == null ? null : R.total / 100)}"></i></div><p class="small" dir="rtl" style="text-align:right;margin:6px 0 0">${esc(R.status.ar)} · اضغط لفتح الملف</p></div>` : "";
  const badges = B.length ? `<div class="card"><h2 style="margin-top:0">Badges · الشارات</h2><div class="chips">${B.map(b => `<span class="chip" style="cursor:default">${b.emoji} ${esc(b.en)}</span>`).join("")}</div></div>` : "";
  const res = `<div class="card"><h2 style="margin-top:0">📚 Students' results</h2>${!TR ? `<button class="btn alt" data-act="tres">Show results by class</button>` : TR.loading ? `<p class="mut">Reading the student tracker…</p>` : TR.error ? `<div class="status err">${esc(TR.error)}</div>` :
    `<div class="kpis"><div class="kpi"><b>${pct(TR.avg)}</b><span>Average (${TR.n} students)</span></div><div class="kpi"><b>${TR.risk.length}</b><span>Below 60%</span></div>${[["mid", "Mid-semester"], ["q2", "Quiz 2"], ["ca", "CA"]].map(([k, l]) => `<div class="kpi"><b>${pct(TR.parts[k])}</b><span>${l}</span></div>`).join("")}</div>
    ${TR.classes.map(c => `<div class="item" style="cursor:default"><div><b>${esc(c.cls)}</b><div class="small mut">${c.n} students${c.risk ? ` · <span style="color:var(--bad)">${c.risk} below 60%</span>` : ""}</div></div><span class="pct">${pct(c.avg)}</span></div>`).join("")}
    ${TR.risk.length ? `<details><summary>Students below 60% (${TR.risk.length})</summary>${TR.risk.map(r => `<div class="row small" style="justify-content:space-between"><span${dir(r.student)}>${esc(r.student)} · ${esc(r.cls)}</span><b style="color:var(--bad)">${pct(r.p)}</b></div>`).join("")}</details>
    <div class="btns"><button class="btn green" data-act="remed">${TR.confirm ? "Tap again to email the plan" : "📧 Send remedial plan to the teacher"}</button></div>` : ""}${msgBox("remed")}`}</div>`;
  const anchor = view.querySelector(".kpis"); if (anchor) anchor.insertAdjacentHTML("afterend", rank + badges);
  const hist = [...view.querySelectorAll(".card")].pop(); if (hist) hist.insertAdjacentHTML("beforebegin", res);
}

/* ---------- Student voice (class visit, step Observe) ---------- */
const SVQ = { en: ["I know what I am learning today", "The teacher helps me when I am stuck", "I know how to improve my work", "I enjoy learning in this class", "I feel safe to ask questions"],
  ar: ["أعرف ماذا أتعلم اليوم", "يساعدني المعلم عندما أواجه صعوبة", "أعرف كيف أحسّن عملي", "أستمتع بالتعلم في هذا الفصل", "أشعر بالأمان لطرح الأسئلة"] };
function svCard(V) {
  const T = tool(V) || {}; const Q = SVQ[T.rtl ? "ar" : "en"]; const sv = V.data.sv || {};
  return `<div class="card" id="svcard"${T.rtl ? ' dir="rtl" style="text-align:right"' : ""}><h2 style="margin-top:0">${T.rtl ? "🗣️ صوت الطلاب (اختياري)" : "🗣️ Student voice (optional)"}</h2><p class="small mut">${T.rtl ? "اسأل ٣–٥ طلاب واضغط 👍 أو 👎 لكل إجابة." : "Ask 3–5 students and tap 👍 or 👎 for each answer."}</p>
  ${Q.map((q, i) => { const c = sv[i] || [0, 0]; return `<div class="item" style="cursor:default;align-items:center"><span class="small">${esc(q)}</span><div class="row" style="gap:4px;flex-wrap:nowrap"><button class="chip sm" data-act="sv" data-i="${i}" data-v="0">👍 ${c[0]}</button><button class="chip sm" data-act="sv" data-i="${i}" data-v="1">👎 ${c[1]}</button>${c[0] + c[1] ? `<button class="chip sm" data-act="svr" data-i="${i}" aria-label="reset">↺</button>` : ""}</div></div>`; }).join("")}</div>`;
}

/* ---------- Voice notes ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function enhanceMics() {
  view.querySelectorAll("textarea").forEach(ta => {
    if (ta.dataset.mic) return; ta.dataset.mic = 1; if (!ta.id) ta.id = "ta" + Math.random().toString(36).slice(2, 8);
    ta.insertAdjacentHTML("afterend", `<div class="row" style="gap:6px;margin-top:4px"><button type="button" class="chip sm" data-act="mic" data-for="${ta.id}" data-lang="ar-SA">🎤 عربي</button><button type="button" class="chip sm" data-act="mic" data-for="${ta.id}" data-lang="en-US">🎤 English</button></div>`);
  });
}
let recog = null;
function startMic(b) {
  const ta = document.getElementById(b.dataset.for); if (!ta) return;
  if (!SR) { b.textContent = "Use the keyboard's 🎤"; return; }
  if (recog) { try { recog.stop(); } catch (e) { } recog = null; document.querySelectorAll('[data-act="mic"]').forEach(x => x.removeAttribute("aria-pressed")); return; }
  recog = new SR(); recog.lang = b.dataset.lang; recog.interimResults = false; recog.continuous = true; b.setAttribute("aria-pressed", "true"); const base = ta.value;
  let said = "";
  recog.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) said += (said ? " " : "") + e.results[i][0].transcript; ta.value = (base ? base.replace(/\s*$/, " ") : "") + said; ta.dispatchEvent(new Event("input", { bubbles: true })); };
  recog.onend = () => { b.removeAttribute("aria-pressed"); recog = null; };
  recog.onerror = () => { b.removeAttribute("aria-pressed"); recog = null; };
  try { recog.start(); } catch (e) { recog = null; }
}

/* ---------- next-task bar + phone alerts while Nabd is open ---------- */
function todayTasks() {
  const k = schoolOfDay(); if (!k) return []; const p = (st.plan || {})[k]; if (!p || !p.planned || p.date !== todayIso()) return [];
  return p.planned.filter(r => r.status !== "Done").map(r => ({ r, k, rg: rangeOf(r) })).filter(x => x.rg).sort((a, b) => a.rg[0] - b.rg[0]);
}
function nextTaskBar() {
  const n = new Date(); const m = n.getHours() * 60 + n.getMinutes();
  const T = todayTasks().filter(x => x.rg[1] > m); if (!T.length) return "";
  const x = T[0]; const now = x.rg[0] <= m; const mins = now ? x.rg[1] - m : x.rg[0] - m;
  const what = x.r.type === "Class visit" ? "Visit" : "Follow-up walkthrough";
  const perm = "Notification" in window && Notification.permission === "default" ? `<button class="chip sm" data-act="alerton">🔔 Alerts</button>` : "";
  return `<div id="nextbar" class="card" style="background:var(--ink);color:var(--bg);padding:10px 14px;margin-bottom:12px;display:flex;align-items:center;gap:10px;justify-content:space-between">
    <div data-act="${x.r.type === "Class visit" ? "startvisit2" : "startwalk2"}" data-k="${x.k}" data-t="${esc(x.r.teacher)}" style="cursor:pointer;min-width:0"><div class="small" style="opacity:.8">${now ? "⏳ Now · ends in " + mins + " min" : "⏰ Next · in " + (mins >= 60 ? Math.floor(mins / 60) + " h " + (mins % 60) + " min" : mins + " min")} · ${T.length} left today</div>
    <b${dir(x.r.teacher)}>${what}: ${esc(x.r.teacher)}</b><div class="small" style="opacity:.8">P${esc(x.r.period)} · ${esc(String(x.r.time).replace(/\s/g, ""))} · ${esc(x.r.cls)}${x.k !== st.school ? " · " + esc(SCHOOLS[x.k].short) : ""}</div></div>
    <div class="row" style="gap:6px;flex-wrap:nowrap">${perm}<span style="font-size:22px">›</span></div></div>`;
}
const alerted = {};
setInterval(() => {
  const n = new Date(); const m = n.getHours() * 60 + n.getMinutes();
  todayTasks().forEach(x => { const left = x.rg[0] - m; const key = x.r.date + x.r.teacher + x.r.type;
    if (left <= 10 && left >= 0 && !alerted[key] && "Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
      alerted[key] = 1; navigator.serviceWorker.ready.then(reg => reg.showNotification((x.r.type === "Class visit" ? "Visit" : "Follow-up walkthrough") + " in " + left + " min", { body: x.r.teacher + " · P" + x.r.period + " · " + x.r.cls, icon: "msc.png", tag: key })).catch(() => { }); } });
  if (["home", "now", "teachers", "more"].includes(st.view)) { const b = document.getElementById("nextbar"); if (b) b.outerHTML = nextTaskBar(); }
}, 60000);
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (a === "alerton") { e.stopPropagation(); try { await Notification.requestPermission(); } catch (x) { } render(); }
  else if (a === "startvisit2" || a === "startwalk2") { if (b.dataset.k !== st.school) { st.school = b.dataset.k; header(); } a === "startvisit2" ? newVisit(b.dataset.t) : newWalk(b.dataset.t); }
});
/* ---------- hooks ---------- */
function afterRender() {
  if (["home", "now", "teachers", "more"].includes(st.view)) { const nb = nextTaskBar(); if (nb && !document.getElementById("nextbar")) view.insertAdjacentHTML("afterbegin", nb); }
  if (st.view === "visit" && st.V && st.V.step === 1 && !document.getElementById("svcard")) { const bs = view.querySelectorAll(".btns"); const last = bs[bs.length - 1]; if (last) last.insertAdjacentHTML("beforebegin", svCard(st.V)); }
  const fin = st.view === "visit" && st.V && st.V.step === 3 ? st.V : st.view === "walk" && st.W && st.W.step === 1 ? st.W : null;
  if (fin && st.data[fin.school] && !document.getElementById("cocard")) view.insertAdjacentHTML("beforeend", coordCard(fin));
  if (st.view === "profile" && st.teacher && st.data[st.school] && st.data[st.school].teachers) profileExtras();
  if (st.view === "home" && st.data[st.school] && st.data[st.school].teachers && !st.data[st.school].error) homeExtras();
  enhanceMics();
}
view.addEventListener("change", async e => {
  const el = e.target; const R = st.rep;
  if (el.dataset.act === "rweek") { R.week = el.value; R.preview = null; st.msg = {}; loadRep(); }
  if (el.dataset.act === "rmonth") { R.month = el.value; R.preview = null; st.msg = {}; loadRep(); }
  if (el.dataset.act === "setcoord") { const d = st.data[st.school]; d.coords = d.coords || {}; if (el.value) d.coords[el.dataset.d] = el.value; else delete d.coords[el.dataset.d];
    try { await api("setCoord", { school: st.school, dept: el.dataset.d, teacher: el.value }); st.msg.co = "Saved."; st.msg.coErr = 0; } catch (x) { st.msg.co = oldApi(x); st.msg.coErr = 1; } render(); }
});
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT" || b.tagName === "TEXTAREA") return;
  const a = b.dataset.act; const d = st.data[st.school];
  try {
    if (a === "gonow") { st.view = "now"; render(); window.scrollTo(0, 0); }
    else if (a === "gotab") { st.view = b.dataset.v; st.msg = {}; st.PDA = null; st.PDT = null; render(); window.scrollTo(0, 0); }
    else if (a === "gorep") { st.rep = Object.assign(st.rep || { scope: "week" }, { kind: b.dataset.v, preview: null }); st.view = "reports"; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "nboth") { st.nowBoth = b.dataset.v === "1"; render(); }
    else if (a === "nlive") { st.nowAt = null; render(); }
    else if (a === "nprev") { const [h, m] = ($("#nt").value || "08:00").split(":").map(Number); st.nowAt = { day: $("#nd").value, m: h * 60 + m }; render(); }
    else if (a === "nvisit" || a === "nwalk") { st.school = b.dataset.k; header(); a === "nvisit" ? newVisit(b.dataset.t) : newWalk(b.dataset.t);
      const O = a === "nvisit" ? st.V : st.W; const x = O && sessions(O).find(y => y.period === b.dataset.p); if (x) { useSession(O, x); if (a === "nvisit") autoTool(O); save(); render(); } }
    else if (a === "open2") { st.school = b.dataset.k; st.teacher = b.dataset.t; st.view = "profile"; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "rkind") { st.rep.kind = b.dataset.v; st.rep.preview = null; st.msg = {}; render(); }
    else if (a === "rscope") { st.rep.scope = b.dataset.v; st.msg = {}; render(); }
    else if (a === "remail" || a === "rpdf") { const R = st.rep; b.disabled = true; st.msg.rep = a === "remail" ? "Sending…" : "Making the PDF…"; st.msg.repErr = 0; render();
      const r = await api("report", { school: st.school, kind: R.kind, scope: R.kind === "mgmt" ? "week" : R.scope, key: R.kind === "mgmt" || R.scope === "week" ? R.week : R.month, email: a === "remail", pdf: a === "rpdf" });
      if (a === "rpdf") { dlB64(r.pdf, r.filename); st.msg.rep = "PDF downloaded."; } else st.msg.rep = r.sentTo ? "Emailed to " + r.sentTo + "." : "No recipient email found."; render(); }
    else if (a === "mprev") { st.msg.rep = "Making the PDF…"; st.msg.repErr = 0; render(); const r = await api("monthly", { school: st.school, key: st.rep.month, teacher: b.dataset.t }); dlB64(r.pdf, r.filename); st.msg.rep = "PDF downloaded."; render(); }
    else if (a === "msendall") { const R = st.rep; b.disabled = true;
      if (!R.preview) { R.preview = await api("monthly", { school: st.school, key: R.month, dryRun: true }); st.msg.rep = R.preview.sent.length + " teachers will get their report." + (R.preview.skipped.length ? " Skipped: " + R.preview.skipped.join(", ") + "." : ""); st.msg.repErr = 0; render(); }
      else { st.msg.rep = "Sending…"; render(); const r = await api("monthly", { school: st.school, key: R.month, send: true }); st.msg.rep = "Sent to " + r.sent.length + " teachers." + (r.skipped.length ? " Skipped: " + r.skipped.join(", ") + "." : ""); R.preview = null; render(); } }
    else if (a === "saverecips") { const r = await api("setRecips", { school: st.school, emails: $("#recips").value }); d.recips = $("#recips").value; st.msg.rc = "Reports go to: " + r.to; st.msg.rcErr = 0; render(); }
    else if (a === "cotog") { const V = st.view === "walk" ? st.W : st.V; if (V && !(V.done && V.done.coord)) { V.noCoord = !V.noCoord; save(); render(); } }
    else if (a === "gorank") { st.view = "rank"; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "rkc") { const R = d.ranks[st.teacher]; const E = R.ev = R.ev || {}; const v = Math.max(0, (E[b.dataset.c] || 0) + +b.dataset.v); E[b.dataset.c] = v; st.msg.rk = "Saving…"; st.msg.rkErr = 0; render();
      const r = await api("rankSave", { school: st.school, teacher: st.teacher, key: b.dataset.c, value: v }); d.ranks[st.teacher] = r.rank; st.msg.rk = "Saved to the Rank Evidence tab."; render(); }
    else if (a === "rkfile") { st.msg.rk = "Making the PDF…"; st.msg.rkErr = 0; render(); const r = await api("rankFile", { school: st.school, teacher: st.teacher }); dlB64(r.pdf, r.filename); st.msg.rk = "PDF downloaded."; render(); }
    else if (a === "tres") { const k = st.school + "|" + st.teacher; st.tres = st.tres || {}; st.tres[k] = { loading: true }; render();
      try { st.tres[k] = await api("teacherResults", { school: st.school, teacher: st.teacher }); if (!st.tres[k].n) st.tres[k] = { error: "No students found for this teacher in the student tracker." }; } catch (x) { st.tres[k] = { error: oldApi(x) }; } render(); }
    else if (a === "remed") { const k = st.school + "|" + st.teacher; const TR = st.tres[k];
      if (!TR.confirm) { TR.confirm = true; st.msg.remed = `The plan with ${TR.risk.length} students below 60% will be emailed to the teacher.`; st.msg.remedErr = 0; render(); return; }
      b.disabled = true; st.msg.remed = "Sending the remedial plan…"; st.msg.remedErr = 0; render();
      try { const r = await api("remedial", { school: st.school, teacher: st.teacher }); TR.confirm = false; TR.noEmail = false; st.msg.remed = "✓ Remedial plan emailed to " + r.to + " – he is asked to send his plan within a week."; st.msg.remedErr = 0; }
      catch (x) { TR.confirm = false; TR.noEmail = /email/i.test(errText(x)); st.msg.remed = TR.noEmail ? "No email address for this teacher yet – add it below, then send again." : "Not sent: " + oldApi(x); st.msg.remedErr = 1; }
      render(); }
    else if (a === "sv" || a === "svr") { const V = st.V; const sv = V.data.sv = V.data.sv || {}; const i = +b.dataset.i; const c = sv[i] = sv[i] || [0, 0]; if (a === "svr") sv[i] = [0, 0]; else c[+b.dataset.v]++; V.data.svq = SVQ[(tool(V) || {}).rtl ? "ar" : "en"]; save(); render(); }
    else if (a === "mic") startMic(b);
  } catch (x) {
    const k = /^r(email|pdf)|^m(prev|sendall)/.test(a) ? "rep" : /^rk/.test(a) ? "rk" : a === "remed" ? "remed" : a === "saverecips" ? "rc" : "rep";
    st.msg[k] = oldApi(x); st.msg[k + "Err"] = 1; render();
  }
});

/* ===================== Update 13 ===================== */
const AUTO_LIST = [
  ["calendar", "Reminders in your Google Calendar", "Phone alert 15 and 5 minutes before each planned visit or follow-up", "you"],
  ["notify", "Visit notice + focus areas to the teacher", "1:30 pm the day before each official class visit", "the teacher"],
  ["morning", "Your visit plan", "6 am every school day (that day's school)", "you"],
  ["pd", "PD session reminder", "5 pm the day before a PD session", "teachers in the session"],
  ["coord", "Visit summary to the coordinator", "Right after you send a visit or walkthrough", "the department coordinator"],
  ["weeklyMgmt", "Weekly management report", "Thursday 2 pm", "you + report recipients"],
  ["weeklyDept", "Weekly department report", "Thursday 2 pm", "you + report recipients"],
  ["badges", "New badges", "Thursday 2 pm, when earned", "the teacher"],
  ["monthlyDept", "Monthly department report", "Last Thursday of the month", "you + report recipients"],
  ["monthlyTeachers", "Monthly performance report + development plan", "Last Thursday of the month, until 24 June 2027", "every teacher"]];
function renderAuto(d) {
  const A = st.auto || d.auto || {};
  view.innerHTML = `<button class="chip" data-act="gotab" data-v="more">← More</button><h1>Automatic emails</h1>
  <p class="mut small">These go out by themselves from your Gmail. Turn any of them off here; the change applies to both schools.</p>
  <div class="card">${AUTO_LIST.map(([k, t, w, to]) => `<div class="item" style="cursor:default;align-items:center"><div><b>${esc(t)}</b><div class="small mut">${esc(w)} · to ${esc(to)}</div></div><button class="chip" data-act="autotog" data-k="${k}" aria-pressed="${A[k] !== false}" style="min-width:4.2em">${A[k] !== false ? "On" : "Off"}</button></div>`).join("")}${msgBox("auto")}</div>
  <p class="small mut">Report recipients are set in More → Coordinators & report recipients.</p>`;
}
const PTYPE = t => t === "Class visit" ? "🏫 Visit" : "🎯 Follow-up";
function renderMPlan(d) {
  const P = (st.mplan || {})[st.school];
  const top = `<button class="chip" data-act="gotab" data-v="more">← More</button><h1>Monthly visit plan · ${esc(SCHOOLS[st.school].short)}</h1>
  <p class="mut small">Your days here: ${st.school === "amjad" ? "Monday and Tuesday" : "Sunday, Wednesday and Thursday"} · at most 2 visits and 2 follow-ups a day · every teacher at least one visit a month · teachers with low results get a visit and two follow-ups. Teachers get an email at 1:30 pm the day before a visit, with the details and the focus areas.</p>`;
  if (!P || P.loading) { view.innerHTML = top + `<div class="loading">Building the plan…</div>`; if (!P) loadMPlan(); return; }
  if (P.error) { view.innerHTML = top + `<div class="status err">${esc(P.error)}</div>`; return; }
  const S = P.stats; const need = S.teachers - S.covered; const by = {};
  P.rows.forEach(r => (by[r.date] = by[r.date] || []).push(r));
  const stCol = s => s === "Done" ? "var(--ok)" : s === "Missed" ? "var(--bad)" : s === "Notified" ? "var(--teal2)" : "var(--mut)";
  view.innerHTML = top + `<div class="kpis"><div class="kpi"><b>${S.covered}/${S.teachers}</b><span>Teachers visited or planned</span></div><div class="kpi"><b>${S.visited}</b><span>Visited this month</span></div><div class="kpi"><b>${S.weak.length}</b><span>Need extra follow-up</span></div><div class="kpi"><b>${P.days.length}</b><span>School days left</span></div></div>
  ${P.off && P.off.length ? `<div class="status">No visits planned during: ${esc(P.off.map(o => o.en + " (" + nice(o.from) + " – " + nice(o.to) + ")").join(" · "))}, from the academic calendar.</div>` : ""}
  ${need > 0 ? `<div class="status err">${need} teacher(s) can't fit this month: ${esc(P.unplaced.filter(u => u.type === "Class visit").map(u => u.teacher).join(", "))}. ${P.days.length * 2 < S.teachers ? "With 2 visits a day there are only " + P.days.length * 2 + " visit slots left." : "They have no lessons on your days here, or every slot on those days is taken."}</div>` : `<div class="status ok">Every teacher has a visit this month.</div>`}
  ${S.weak.length ? `<div class="card"><h2 style="margin-top:0">Extra follow-up</h2>${S.weak.map(w => `<div class="row small" style="justify-content:space-between"><b${dir(w.name)}>${esc(w.name)}</b><span class="mut">${esc(w.why.join(" · "))}</span></div>`).join("")}</div>` : ""}
  ${Object.keys(by).map(dt => `<div class="card"><h2 style="margin-top:0">${esc(nice(dt))}${dt === todayIso() ? " · today" : ""}</h2>${by[dt].map(r => `<div class="item" style="cursor:default;align-items:center"><div><b${dir(r.teacher)}>${esc(r.teacher)}</b> <span class="tag">${PTYPE(r.type)}</span><div class="small mut">P${esc(r.period)} · ${esc(String(r.time).replace(/\s/g, ""))} · ${esc(r.cls)} · ${esc(r.subject)}</div><div class="small" style="color:${stCol(r.status)}">${esc(r.status)}${r.reason ? " · " + esc(r.reason) : ""}</div></div>${dt === todayIso() && r.status !== "Done" ? `<button class="chip" data-act="${r.type === "Class visit" ? "startvisit" : "startwalk"}" data-t="${esc(r.teacher)}">Start</button>` : ""}</div>`).join("")}</div>`).join("") || `<p class="mut">No visits left to plan this month.</p>`}
  <div class="btns"><button class="btn alt" data-act="mprebuild">↻ Rebuild the plan</button></div>
  <p class="small mut">The plan is saved in the “Visit Plan” tab of the teacher tracker and refreshes itself every morning: finished visits turn Done, and missed ones are moved to the next free day.</p>`;
}
async function loadMPlan(rebuild) {
  const k = st.school; st.mplan = st.mplan || {}; st.mplan[k] = { loading: true }; render();
  try { st.mplan[k] = await api("monthPlan", { school: k, rebuild: !!rebuild }); } catch (e) { st.mplan[k] = { error: oldApi(e) }; }
  if (st.view === "mplan") render();
}
function plannedCard() {
  const p = (st.plan || {})[st.school]; if (!p || !p.planned || !p.planned.length) return "";
  return `<div class="card"><h2 style="margin-top:0">📅 Visit plan ${p.date && p.date !== todayIso() ? "for " + esc(nice(p.date)) : "for today"}</h2>${p.date && p.date !== todayIso() ? `<p class="small mut" style="margin-top:-6px">Your next ${esc(SCHOOLS[st.school].short)} day.</p>` : ""}${p.planned.map(r => `<div class="item" style="cursor:default;align-items:center"><div><b${dir(r.teacher)}>${esc(r.teacher)}</b> <span class="tag">${PTYPE(r.type)}</span><div class="small mut">P${esc(r.period)} · ${esc(String(r.time).replace(/\s/g, ""))} · ${esc(r.cls)}${r.status === "Notified" ? " · teacher notified" : ""}</div></div>${r.status === "Done" ? `<span class="tag" style="color:var(--ok)">✓ Done</span>` : `<button class="chip" data-act="${r.type === "Class visit" ? "startvisit" : "startwalk"}" data-t="${esc(r.teacher)}">Start</button>`}</div>`).join("")}${p.items && p.items.length ? `<details style="margin-top:8px"><summary class="small">Other teachers free in other periods (${p.items.length})</summary>${p.items.map(x => `<div class="item" style="cursor:default;align-items:center"><div><b${dir(x.teacher)}>${esc(x.teacher)}</b><div class="small mut">P${esc(x.lesson.period)} · ${esc(String(x.lesson.time).replace(/\s/g, ""))} · ${esc(x.lesson.cls)} · ${esc(x.lesson.subject)}</div><div class="small" style="color:var(--teal2)">${esc(x.why.join(" · "))}</div></div><button class="chip" data-act="startvisit" data-t="${esc(x.teacher)}">Visit</button></div>`).join("")}</details>` : ""}
  <div class="btns" style="margin-top:6px"><button class="btn alt" data-act="gotab" data-v="mplan">Open the monthly plan</button></div></div>`;
}
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (a === "autotog") { const k = b.dataset.k; const A = st.auto = Object.assign({}, st.auto || (st.data[st.school] || {}).auto || {}); A[k] = A[k] === false; render();
    try { st.auto = await api("setAuto", { key: k, on: A[k] }); st.msg.auto = "Saved."; st.msg.autoErr = 0; } catch (x) { st.msg.auto = oldApi(x); st.msg.autoErr = 1; } render(); }
  else if (a === "mprebuild") loadMPlan(true);
  else if (a === "gotab" && b.dataset.v === "mplan") loadMPlan();
});

/* ---------- events ---------- */
document.querySelector(".seg").addEventListener("click", e => {
  const b = e.target.closest("button[data-school]"); if (!b) return;
  st.school = b.dataset.school; if (st.view === "profile") st.view = "teachers";
  if (!st.data[st.school] || st.data[st.school].error) loadSchool(st.school); else render();
});
document.querySelector(".tabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-v]"); if (!b) return; st.view = b.dataset.v; st.msg = {}; st.PDA = null; st.PDT = null; render(); window.scrollTo(0, 0);
});
view.addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.bind) { const obj = st.view === "walk" ? st.W : st.V; if (obj) { setPath(obj, el.dataset.bind, el.value); save(); } }
  if (el.dataset.nbind && st.N) { st.N[el.dataset.nbind] = el.value; if (el.dataset.nbind === "note") { const keep = st.N.note; noticeText(st.N); st.N.note = keep; const bx = $("#nbody"); if (bx) bx.value = st.N.body; } }
  if (el.dataset.act === "search") { st.q = el.value; const pos = el.selectionStart; render(); const n = $("#tq"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (el.dataset.act === "semail") { st.emails[el.dataset.k] = el.value; }
});
view.addEventListener("change", async e => {
  const el = e.target; const P = st.period[st.school];
  if (el.dataset.act === "pmonth") { P.month = el.value; P.week = "all"; render(); }
  if (el.dataset.act === "pweek") { P.week = el.value; render(); }
  if (el.dataset.act === "swweek") { loadSweep(st.school, el.value); }
  if (el.dataset.act === "semail") saveEmail(el.dataset.k, el.value);
  if (el.dataset.nbind === "week" && st.N) { st.N.week = el.value; noticeText(st.N); render(); }
  if (el.dataset.nbind === "note" && st.N) render();
  if (el.dataset.bind === "date") { const o = st.view === "walk" ? st.W : st.V; if (o) { o.date = el.value; autoSession(o); save(); render(); } }
});
async function saveEmail(k, v) {
  st.emails[k] = v.trim();
  try { await api("setEmail", { key: k, email: st.emails[k] }); } catch (e) { }
}
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT" || b.tagName === "TEXTAREA") return;
  const a = b.dataset.act; const V = st.view === "walk" ? st.W : st.V;
  try {
    if (a === "reload") { loadSchool(st.school); loadVisits(); }
    else if (a === "open") { st.teacher = b.dataset.t; st.view = "profile"; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "back") { st.view = "teachers"; render(); }
    else if (a === "startvisit") newVisit(b.dataset.t);
    else if (a === "startwalk") newWalk(b.dataset.t);
    else if (a === "saveemail") { await saveEmail(b.dataset.k, $("#em").value); st.msg.email = "Saved."; render(); }
    else if (a === "mode") { V.mode = b.dataset.v; V.modeManual = true; V.toolManual = false; autoTool(V); V.data.ratings = {}; V.data.ev = {}; V.plan = null; save(); render(); }
    else if (a === "tool") { V.toolId = b.dataset.v; V.toolManual = true; V.data.ratings = {}; V.data.ev = {}; V.plan = null; save(); render(); }
    else if (a === "note") { st.noteOpen = st.noteOpen || {}; st.noteOpen[b.dataset.k] = !st.noteOpen[b.dataset.k]; render(); const ta = document.querySelector(`textarea[data-bind="data.notes.${b.dataset.k}"]`); if (ta) ta.focus(); }
    else if (a === "rate") { const k = b.dataset.k, v = +b.dataset.v; V.data.ratings[k] = V.data.ratings[k] === v ? undefined : v; save(); render(); }
    else if (a === "ev" || a === "focus" || a === "voice") {
      const list = a === "ev" ? (V.data.ev[b.dataset.k] = V.data.ev[b.dataset.k] || []) : V.data[a]; const v = b.dataset.v; const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); save(); render();
    }
    else if (a === "vstep") { const from = V.step; V.step = Math.max(0, Math.min(3, V.step + +b.dataset.v));
      if (from === 0 && V.step === 1 && !V.startedAt) V.startedAt = Date.now();
      if (from === 1 && V.step === 2 && V.startedAt && !V.durationSet) { V.extra.duration = mins(V.startedAt) + " min"; V.durationSet = true; }
      if (from === 1 && V.step === 2) { if (!V.plan) await makePlan(true); else autoDebrief(V); } if (V.step === 3) { st.pdf = null; st.pdfErr = 0; } save(); render(); window.scrollTo(0, 0); }
    else if (a === "wnext") { if (!V.extra.minutes && V.startedAt) V.extra.minutes = String(mins(V.startedAt)); walkTexts(V, true); V.step = 1; st.pdf = null; st.pdfErr = 0; save(); render(); window.scrollTo(0, 0); }
    else if (a === "wallyes") { walkItems(V).forEach(i => { if (V.data.ratings[i.k] == null) V.data.ratings[i.k] = 3; }); save(); render(); }
    else if (a === "wtheme") { V.theme = b.dataset.v; V.data.ratings = {}; save(); render(); }
    else if (a === "wtexts") { walkTexts(V, false); st.pdf = null; st.pdfErr = 0; save(); render(); }
    else if (a === "vcancel" || a === "wcancel" || a === "vdone") { if (a === "vdone" || !V || V.done.tracker || !Object.keys(V.data.ratings).length || b.dataset.sure) { if (st.view === "walk") st.W = null; else st.V = null; st.pdf = null; st.msg = {}; save(); st.view = st.teacher ? "profile" : "home"; render(); } else { b.dataset.sure = 1; b.textContent = "Discard? Tap again"; } }
    else if (a === "sess") { const x = sessions(V)[+b.dataset.i]; if (x) { useSession(V, x); if (st.view === "visit" && !Object.keys(V.data.ratings).length) autoTool(V); save(); render(); } }
    else if (a === "plan") await makePlan();
    else if (a === "tracker") {
      b.disabled = true; st.msg.tracker = "Writing to the tracker…"; st.msg.trackerErr = 0; render();
      const done = await updateTracker(V); V.done.tracker = true; await saveVisitDb(V); save(); let ap = []; try { ap = await pdAutoApplied(V); } catch (x) { }
      st.msg.tracker = "Updated: " + done.join(" · ") + (ap.length ? " · PD “+ applied”: " + ap.join(", ") : ""); render(); loadSchool(V.school).then(() => { if (st.view === "visit" || st.view === "walk") render(); });
    }
    else if (a === "swreload") loadSweep(st.school, (st.SW || {}).week || st.data[st.school].current);
    else if (a === "swtap") { const S = st.SW; const o = S.vals[b.dataset.t] = S.vals[b.dataset.t] || {}; const cur = o[b.dataset.c] || ""; o[b.dataset.c] = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length]; st.msg = {}; render(); }
    else if (a === "swsave") {
      const S = st.SW; const d = st.data[S.school]; const w = d.weekMap[S.week]; const thu = w ? new Date(w.start.getTime() + 4 * 864e5) : new Date();
      const date = "Thu " + String(thu.getDate()).padStart(2, "0") + "/" + String(thu.getMonth() + 1).padStart(2, "0") + "/" + thu.getFullYear();
      const rows = d.teachers.map(t => { const x = autoEval(d, S, t); if (!x) return null; const ev = {}; Object.entries(x.ev).forEach(([c, v]) => { if (v != null && v !== "") ev[c] = v; }); return { teacher: t.name, ck: x.ck, ev, date }; }).filter(Boolean);
      b.disabled = true; st.msg.sw = "Saving…"; st.msg.swErr = 0; render();
      const r = await api("sweepSave", { school: S.school, week: S.week, rows }); st.msg.sw = "Saved: " + r.done.join(" · ") + "."; S.preview = null;
      await loadSweep(S.school, S.week); st.msg.sw = "Saved: " + r.done.join(" · ") + "."; render(); loadSchool(S.school);
    }
    else if (a === "swmsg") {
      const S = st.SW; b.disabled = true;
      if (!S.preview) { S.preview = await api("weeklySend", { school: S.school, week: S.week, dryRun: true }); st.msg.swm = S.preview.sent.length ? `${S.preview.sent.length} teachers will get their weekly result. Tap again to send.` : "Nobody to send to yet: save the sweep first and make sure the teachers are evaluated."; st.msg.swmErr = 0; render(); }
      else { const r = await api("weeklySend", { school: S.school, week: S.week }); st.msg.swm = `Sent to ${r.sent.length} teachers.` + (r.skipped.length ? ` Skipped: ${r.skipped.join(", ")}.` : ""); S.preview = null; render(); }
    }
    else if (a === "pdopen") { const d = st.data[st.school]; const x = d.pd.sessions.find(s2 => s2.col === b.dataset.c); const vals = {};
      d.pd.rows.forEach(r => { const v = r.cells[ci(x.col) - 1] || ""; vals[r.name] = v || (x.date && x.date <= iso(new Date()) ? "Attended" : ""); });
      st.PDA = { col: x.col, vals, kind: x.kind }; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "pdback") { st.PDA = null; st.PDT = null; st.msg = {}; render(); }
    else if (a === "pdteach") { st.PDT = b.dataset.t; st.msg = {}; render(); window.scrollTo(0, 0); }
    else if (a === "pdcyc") { const A = st.PDA.vals; const v = (A[b.dataset.t] || "").replace(/ \+ (applied|product)/, ""); const order = st.PDA.kind === "core" ? ["Attended", "Absent", "Catch-up"] : ["Attended", "Absent"]; A[b.dataset.t] = order[(order.indexOf(v) + 1) % order.length]; render(); }
    else if (a === "pdplus") { const A = st.PDA.vals; const v = A[b.dataset.t] || ""; const tag = st.PDA.kind === "core" ? " + applied" : " + product"; A[b.dataset.t] = /\+/.test(v) ? v.replace(/ \+ (applied|product)/, "") : v + tag; render(); }
    else if (a === "pdatt") { const k = st.school; const d = st.data[k]; const col = st.PDA.col;
      const ups = d.pd.rows.filter(r => (st.PDA.vals[r.name] || "") !== (r.cells[ci(col) - 1] || "") && st.PDA.vals[r.name]).map(r => ({ teacher: r.name, col, value: st.PDA.vals[r.name] }));
      b.disabled = true; st.msg.pd = "Saving…"; render(); const r = await pdSave(k, ups); st.msg.pd = "Saved " + r.done.join(" ") + " to the PD Tracker."; st.msg.pdErr = 0; render(); }
    else if (a === "pdyn" || a === "pdcnt") { const k = st.school; const d = st.data[k]; const r = pdRow(d, st.PDT); const col = b.dataset.c; const cur = r.cells[ci(col) - 1] || "";
      const value = a === "pdyn" ? (cur === "Yes" ? "No" : "Yes") : Math.max(0, (parseInt(cur, 10) || 0) + +b.dataset.v);
      r.cells[ci(col) - 1] = String(value); render(); const res = await pdSave(k, [{ teacher: st.PDT, col, value }]); st.msg.pd = "Saved to the PD Tracker."; st.msg.pdErr = 0; render(); }
    else if (a === "notice") newNotice(b.dataset.t, b.dataset.type);
    else if (a === "meet") { const src = b.dataset.id ? st.visits.find(x => x.id === b.dataset.id) : (st.view === "walk" ? st.W : st.V); if (src) newMeeting(JSON.parse(JSON.stringify(src))); }
    else if (a === "mclose") { st.M = null; st.view = "home"; st.msg = {}; save(); render(); }
    else if (a === "mref" || a === "mtip" || a === "msup") { const M = st.M; const arr = a === "mref" ? M.reflection : a === "mtip" ? M.tips : M.support; const v = b.dataset.v; const i = arr.indexOf(v); i < 0 ? arr.push(v) : arr.splice(i, 1); save(); render(); }
    else if (a === "mact") { const M = st.M; const i = +b.dataset.i; const k = M.actSel.indexOf(i); k < 0 ? M.actSel.push(i) : M.actSel.splice(k, 1); M.actSel.sort(); save(); render(); }
    else if (a === "mfu") { st.M.followUp = fuIso(st.M.school, addDays(st.M.date, +b.dataset.v)); save(); render(); }
    else if (a === "msigclear") { st.M.sig = null; st.M.declined = false; save(); render(); }
    else if (a === "mdecl") { st.M.declined = !st.M.declined; if (st.M.declined) st.M.sig = null; save(); render(); }
    else if (a === "mfinish") { const M = st.M;
      if (!M.sig && !M.declined) { st.msg.mfin = M.ar ? "اطلب من المعلم التوقيع، أو اختر «رفض المعلم التوقيع»." : "Ask the teacher to sign, or tap “Teacher declined to sign”."; st.msg.mfinErr = 1; render(); return; }
      if (!M.actSel.length && !M.actions.length) { M.actions = M.tips.slice(0, 2).map((x, i) => ({ text: x, due: addDays(M.date, [14, 21][i]) })); M.actSel = M.actions.map((_, i) => i); }
      M.endedAt = Date.now(); M.duration = mins(M.startedAt); M.step = 2; st.mpdf = null; st.pdfErr = 0; st.msg = {}; save(); render(); window.scrollTo(0, 0); }
    else if (a === "mback") { st.M.step = 1; st.mpdf = null; render(); }
    else if (a === "msavepdf") { if (st.mpdf) { const u = URL.createObjectURL(st.mpdf.blob); const x = document.createElement("a"); x.href = u; x.download = `One-to-one_${(teacherOf(st.M).en || st.M.teacher).replace(/[^\w؀-ۿ]+/g, "_")}_${st.M.date}.pdf`; x.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } }
    else if (a === "msend") { const M = st.M; const inp = $("#mem"); if (inp) await saveEmail(inp.dataset.k, inp.value);
      const to = (st.emails[M.school + "|" + M.teacher] || "").trim(); if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Choose the teacher's email first.");
      b.disabled = true;
      if (!M.done.tracker) { st.msg.mtrack = "Writing to the tracker…"; st.msg.mtrackErr = 0; render();
        try { const done = await saveMeeting(M, "Email"); M.done.tracker = true; save(); st.msg.mtrack = "Tracker: " + done.join(" · "); loadVisits(); }
        catch (x) { st.msg.mtrack = /Unknown action/i.test(errText(x)) ? "Update the Apps Script to the new version first (see the update steps)." : errText(x); st.msg.mtrackErr = 1; render(); return; } }
      if (!M.done.email) { const e = meetingEmail(M); st.msg.memail = "Sending…"; render();
        await api("sendEmail", { to, subject: e.subject, html: e.html, pdf: await b64(st.mpdf.blob), filename: `One-to-one_${(teacherOf(M).en || M.teacher).replace(/[^\w؀-ۿ]+/g, "_")}_${M.date}.pdf` }); M.done.email = true; save(); st.msg.memail = "Emailed to " + to + " with the signed record."; }
      render(); }
    else if (a === "mwa") { const M = st.M; const t = teacherOf(M); const e = meetingEmail(M); const u = URL.createObjectURL(st.mpdf.blob); const x = document.createElement("a"); x.href = u; x.download = `One-to-one_${M.date}.pdf`; x.click();
      window.open("https://wa.me/" + (waNumber(t.mobile) || "") + "?text=" + encodeURIComponent(e.wa), "_blank"); st.msg.mwa = "PDF saved; attach it in the WhatsApp chat."; st.msg.mwaErr = 0;
      if (!M.done.tracker) { try { await saveMeeting(M, "WhatsApp"); M.done.tracker = true; save(); st.msg.mtrack = "Saved to the tracker."; loadVisits(); } catch (x2) { } } render(); }
    else if (a === "mdone") { st.M = null; st.mpdf = null; st.msg = {}; st.view = "home"; save(); render(); }
    else if (a === "pdteach2") { st.view = "pd"; st.PDT = b.dataset.t; st.PDA = null; render(); window.scrollTo(0, 0); }
    else if (a === "gohist") { st.view = "history"; render(); window.scrollTo(0, 0); }
    else if (a === "nclose") { const back = st.N && st.N.back; st.N = null; st.msg = {}; st.view = back === "visit" || back === "walk" ? back : (st.teacher ? "profile" : "home"); render(); }
    else if (a === "nreason") { const N = st.N; const i = N.reasons.indexOf(b.dataset.v); i < 0 ? N.reasons.push(b.dataset.v) : N.reasons.splice(i, 1); noticeText(N); render(); }
    else if (a === "nsend") {
      const N = st.N; const inp = $("#nem"); if (inp) await saveEmail(inp.dataset.k, inp.value);
      const to = (st.emails[N.school + "|" + N.teacher] || "").trim(); if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Choose the teacher's email first.");
      const ar = isAr(N.body); st.msg.nemail = "Sending…"; st.msg.nemailErr = 0; render();
      const html = `<div dir="${ar ? "rtl" : "ltr"}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;color:#16262c">${N.body.split(/\n+/).map(x => `<p>${esc(x)}</p>`).join("")}</div><p style="margin-top:18px;color:#555">${esc(SCHOOLS[N.school].name)} · Al-Motaqadimah Schools Company</p>`;
      await api("sendEmail", { to, subject: N.subject, html }); N.done.email = true; st.msg.nemail = "Email sent to " + to + ".";
      await recordNotice(N, "Email"); render();
    }
    else if (a === "nwa") {
      const N = st.N; const t = (st.data[N.school].teachers || []).find(x => x.name === N.teacher) || {}; const nb = waNumber(t.mobile);
      st.msg.nwaLink = "https://wa.me/" + (nb || "") + "?text=" + encodeURIComponent(N.subject + "\n\n" + N.body);
      window.open(st.msg.nwaLink, "_blank"); await recordNotice(N, "WhatsApp"); render();
    }
    else if (a === "allsend") {
      const inp = $("#sem"); if (inp) await saveEmail(inp.dataset.k, inp.value);
      const to = (st.emails[V.school + "|" + V.teacher] || "").trim();
      if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Choose the teacher's email first.");
      b.disabled = true;
      if (!V.done.tracker) { st.msg.tracker = "Writing to the tracker…"; st.msg.trackerErr = 0; render();
        try { const done = await updateTracker(V); V.done.tracker = true; save(); let ap = []; try { ap = await pdAutoApplied(V); } catch (x) { } st.msg.tracker = "Tracker: " + done.join(" · ") + (ap.length ? " · PD “+ applied”: " + ap.join(", ") : ""); loadVisits(); }
        catch (x) { st.msg.tracker = errText(x); st.msg.trackerErr = 1; render(); return; } }
      if (!V.done.email) { st.msg.email = "Sending the email…"; st.msg.emailErr = 0; render();
        try { await sendEmail(V); V.done.email = true; save(); st.msg.email = "Email sent to " + to + " with the PDF attached."; await coordNotify(V); }
        catch (x) { st.msg.email = errText(x); st.msg.emailErr = 1; } }
      render(); loadSchool(V.school).then(() => { if (st.view === "visit" || st.view === "walk") render(); });
    }
    else if (a === "email") {
      const inp = $("#sem"); if (inp) await saveEmail(inp.dataset.k, inp.value);
      st.msg.email = "Sending…"; st.msg.emailErr = 0; render();
      await sendEmail(V); V.done.email = true; save(); st.msg.email = "Email sent to " + st.emails[V.school + "|" + V.teacher] + " with the PDF attached."; await coordNotify(V); render();
    }
    else if (a === "wa") {
      const t = teacherOf(V); const nb = waNumber(t.mobile);
      let shared = false; try { shared = await sharePdf(V); } catch (x) { if (x && x.name === "AbortError") return; }
      if (shared) { st.msg.wa = "Shared. Pick the teacher's chat in WhatsApp."; st.msg.waLink = ""; render(); return; }
      try { await savePdf(V); } catch (x) { }
      st.msg.waLink = "https://wa.me/" + (nb || "") + "?text=" + encodeURIComponent(waText(V));
      st.msg.wa = nb ? "" : "No mobile number in the tracker for this teacher; choose the chat in WhatsApp."; render();
    }
    else if (a === "savepdf") { await savePdf(V); st.msg.wa = "PDF saved."; render(); }
    else if (a === "fudone") { const id = b.dataset.id; const v = st.visits.find(x => x.id === id); if (v) { v.followDone = true; render(); await api("followDone", { id });
      if (v.toolId !== "walk" && st.data[v.school] && pdRow(st.data[v.school], v.teacher)) { try { await pdSave(v.school, [{ teacher: v.teacher, col: "S", value: "Yes" }]); } catch (x) { } } } }
    else if (a === "savecfg") { st.cfg = { url: $("#cu").value.trim(), pin: $("#cp").value.trim() }; try { localStorage.setItem("nabd.cfg", JSON.stringify(st.cfg)); } catch (x) { } st.msg.cfg = "Testing\u2026"; st.msg.cfgErr = 0; render(); await api("ping"); st.msg = {}; st.view = "home"; boot(); }
    else if (a === "install") { if (st.bip) { st.bip.prompt(); st.bip = null; render(); } }
    else if (a === "hopen") { const v = st.visits.find(x => x.id === b.dataset.id); if (v) { const c = JSON.parse(JSON.stringify(v)); st.school = c.school; if (c.kind === "meeting") { c.step = 2; st.M = c; st.mpdf = null; st.pdfErr = 0; st.msg = {}; st.view = "meeting"; render(); return; } if (c.toolId === "walk") { c.step = 1; st.W = c; st.view = "walk"; } else { c.step = 3; st.V = c; st.view = "visit"; } st.pdf = null; st.pdfErr = 0; st.msg = {}; render(); } }
  } catch (x) {
    const k = a === "tracker" ? "tracker" : a === "email" || a === "allsend" ? "email" : a === "plan" ? "plan" : a === "savecfg" ? "cfg" : a === "nsend" ? "nemail" : a === "msend" ? "memail" : a === "swsave" ? "sw" : a === "swmsg" ? "swm" : /^pd/.test(a) ? "pd" : "wa";
    st.msg[k] = errText(x); st.msg[k + "Err"] = 1; render();
  }
});
function renderHistory() {
  const list = st.visits.slice().sort((a, b) => b.savedAt - a.savedAt);
  view.innerHTML = `<h1>Visit history</h1><p class="mut small">Both schools · saved when you update the tracker. Tap one to reopen its report and send it again.</p>
  <div class="card">${list.length ? list.map(v => `<div class="item" data-act="hopen" data-id="${esc(v.id)}"><div><b${dir(v.teacher)}>${esc(v.teacher)}</b><div class="small mut">${esc(SCHOOLS[v.school] ? SCHOOLS[v.school].short : "")} · ${esc(v.kind === "meeting" ? "One-to-one meeting" : v.toolId === "walk" ? "Walkthrough" : v.toolLabel || "Class visit")}</div></div><div style="text-align:right"><span class="tag">${esc(nice(v.date))}</span><div class="small mut">${v.done && v.done.email ? "emailed" : ""}</div></div></div>`).join("") : `<p class="empty">No visits saved yet. Finish a class visit or walkthrough and it appears here.</p>`}</div>`;
}

/* ---------- settings ---------- */
function renderSettings() {
  view.innerHTML = `<h1>Settings</h1><p class="mut">Nabd connects to your trackers and Gmail through your own Google Apps Script. Paste its Web app link and the PIN you set in it.</p>
  <div class="card"><label class="f" for="cu">Apps Script Web app URL</label><input id="cu" value="${esc(st.cfg.url || "")}" placeholder="https://script.google.com/macros/s/.../exec" autocapitalize="off" autocorrect="off">
  <label class="f" for="cp">PIN</label><input id="cp" type="password" value="${esc(st.cfg.pin || "")}" autocomplete="current-password">
  <div class="btns"><button class="btn" data-act="savecfg">Save & connect</button></div>${st.msg.cfg ? `<div class="status ${st.msg.cfgErr ? "err" : "ok"}">${esc(st.msg.cfg)}</div>` : ""}</div>
  ${st.bip ? `<div class="card"><h2 style="margin-top:0">Install Nabd</h2><p class="small mut">Adds Nabd to your home screen with its own icon.</p><button class="btn green" data-act="install">Install app</button></div>` : ""}
  <div class="card"><h2 style="margin-top:0">Install on your phone</h2><p class="small mut">Android (Chrome): menu ⋮, then Install app / Add to Home screen. iPhone (Safari): Share, then Add to Home Screen.</p></div>
  <p class="small mut">Observer on every report: ${esc(OBS.name)} · ${esc(OBS.role)}</p>`;
}
document.querySelector("#gear").addEventListener("click", () => { st.view = "settings"; st.msg = {}; render(); });
const meImg = document.querySelector("#me"); if (meImg) { meImg.style.cursor = "pointer"; meImg.addEventListener("click", () => { st.view = "home"; st.msg = {}; render(); window.scrollTo(0, 0); }); }
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); st.bip = e; if (st.view === "settings") render(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });

/* ---------- update 21: today's tasks, attendance, peer visits, follow-up form, weekly plan + curriculum map ---------- */
const NOVISIT = [["2026-11-21", "2026-11-29"], ["2026-12-26", "2027-01-07"], ["2027-01-08", "2027-01-16"], ["2027-02-26", "2027-03-13"], ["2027-04-04", "2027-04-15"], ["2027-05-07", "2027-05-22"], ["2027-06-13", "2027-06-24"]];
const isOffDay = s => NOVISIT.some(r => s >= r[0] && s <= r[1]);
const isSchoolDay = s => !["Fri", "Sat"].includes(dayOf(s)) && !isOffDay(s);
st.doneLoc = {}; st.lesson = {};
const EXC = [["Sick", "🤒 Sick", "مرض"], ["Travelling", "✈️ Travelling", "سفر"], ["Emergency", "🏠 Emergency", "ظرف طارئ"], ["No excuse", "❓ No excuse", "بدون عذر"]];
const EXC_PTS = { "Sick": 1, "Travelling": 1, "Emergency": 1, "No excuse": 2 };
const isAr9 = t => /arab/i.test((t && t.lang) || "");

/* attendance data comes with every load */
const _applyLoad21 = applyLoad;
applyLoad = function (k, R, at) {
  _applyLoad21(k, R, at);
  if (st.data[k] && R && R.att) st.data[k].att = parseAtt(R.att);
};
function parseAtt(A) {
  const rows = (A.rows || []).filter(r => r[0] && r[2]).map(r => ({ date: r[0], week: r[1], teacher: r[2], subject: r[3], status: r[4], excuse: r[5], pts: +r[6] || 0, reply: r[7], emailed: r[8], replyAt: r[9], remindAt: r[10], ref: r[11], note: r[12] }));
  return { rows, taken: A.taken || {} };
}
const absOf = (k, name) => (((st.data[k] || {}).att || {}).rows || []).filter(r => r.teacher === name);

/* ---------- 1. today's tasks with done marks ---------- */
const tKey = (k, r) => k + "|" + r.date + "|" + r.teacher + "|" + r.type;
const isFollowT = t => t !== "Class visit";
function doneByVisits(k, r) {
  return (st.visits || []).some(v => v.school === k && v.teacher === r.teacher && v.date === r.date && v.kind !== "meeting" && (isFollowT(r.type) ? (v.toolId === "walk" || v.kind === "follow") : (v.toolId !== "walk" && v.kind !== "follow")));
}
function isDone(k, r) { const o = st.doneLoc[tKey(k, r)]; if (o != null) return o; return r.status === "Done" || doneByVisits(k, r); }
const tick = (done, attrs) => `<button class="tick${done ? " on" : ""}" ${attrs} aria-label="${done ? "Done – tap to undo" : "Mark as done"}">${done ? "✓" : ""}</button>`;
const attTakenOn = (k, d) => !!((((st.data[k] || {}).att || {}).taken || {})[d]);
function todaysTasks() {
  const t = todayIso(); if (!isSchoolDay(t)) return [];
  const duty = schoolOfDay(); const ks = duty === "amjad" ? ["amjad", "nahda"] : ["nahda", "amjad"];
  const out = ks.filter(k => st.data[k] && st.data[k].teachers).map(k => ({ kind: "att", k, done: attTakenOn(k, t) }));
  const p = duty && (st.plan || {})[duty];
  if (duty && !p && !st._tplan) { st._tplan = 1; loadPlan(duty).then(() => { if (st.view === "home") render(); }); }
  if (p && p.date === t && p.planned) p.planned.forEach((r, i) => out.push({ kind: "plan", k: duty, r, i, done: isDone(duty, r) }));
  return out;
}
function tasksCard() {
  const T = todaysTasks(); if (!T.length) return "";
  const n = T.filter(x => x.done).length;
  const row = x => {
    if (x.kind === "att") return `<div class="item task${x.done ? " done" : ""}" style="cursor:default;align-items:center"><div class="row" style="flex-wrap:nowrap;align-items:center;gap:0;min-width:0">${tick(x.done, `data-act="attgo" data-k="${x.k}"`)}<div><b>🗓️ Teacher attendance · ${esc(SCHOOLS[x.k].short)}</b><div class="small mut">${x.done ? "Taken at " + esc(((st.data[x.k].att.taken || {})[todayIso()] || {}).at || "") + " · tap to edit" : "Who is absent today, and why"}</div></div></div>${x.done ? "" : `<button class="chip" data-act="attgo" data-k="${x.k}">Take</button>`}</div>`;
    const r = x.r; const fu = isFollowT(r.type);
    return `<div class="item task${x.done ? " done" : ""}" style="cursor:default;align-items:center"><div class="row" style="flex-wrap:nowrap;align-items:center;gap:0;min-width:0">${tick(x.done, `data-act="ptick" data-k="${x.k}" data-i="${x.i}"`)}<div style="min-width:0"><b${dir(r.teacher)}>${fu ? "🎯 Follow-up" : "🏫 Visit"}: ${esc(r.teacher)}</b><div class="small mut">P${esc(r.period)} · ${esc(String(r.time).replace(/\s/g, ""))} · ${esc(r.cls)}${r.status === "Notified" && !x.done ? " · teacher notified" : ""}</div></div></div>${x.done ? `<span class="tag" style="color:var(--ok)">Done</span>` : `<button class="chip" data-act="${fu ? "startfollow" : "startvisit2"}" data-k="${x.k}" data-t="${esc(r.teacher)}">Start</button>`}</div>`;
  };
  return `<div class="card" id="taskcard"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">✅ Today's tasks</h2><b>${n}/${T.length} done</b></div><div class="pbar"><i style="width:${Math.round(n / T.length * 100)}%"></i></div>${T.map(row).join("")}
  <p class="small mut" style="margin-bottom:0">A task turns green and is crossed out when you finish it in Nabd. Tap the circle to tick or untick it yourself.</p></div>`;
}
const _plannedCard21 = plannedCard;
plannedCard = function () {
  const p = (st.plan || {})[st.school];
  if (p && p.date === todayIso() && schoolOfDay() === st.school) return "";   // today's plan is in "Today's tasks"
  return _plannedCard21().replace(/data-act="startwalk"/g, 'data-act="startfollow"');
};
const _homeExtras21 = homeExtras;
homeExtras = function () {
  _homeExtras21();
  if (!document.getElementById("taskcard")) { const c = tasksCard(); const g = view.querySelector('[data-act="gonow"]'); const a = (g && g.parentElement) || view.querySelector(".kpis"); if (c && a) a.insertAdjacentHTML("beforebegin", c); }
};
const _nextTaskBar21 = nextTaskBar;
nextTaskBar = () => _nextTaskBar21().replace(/Follow-up walkthrough/g, "Follow-up");
const _todayTasks21 = todayTasks;
todayTasks = () => _todayTasks21().filter(x => !isDone(x.k, x.r));

/* ---------- 5. weekly plan + curriculum map for a lesson ---------- */
const lessonKey = o => [o.school, o.grade, o.subject || "", o.date].join("|");
function fetchLesson(o) {
  if (!o || !o.grade || !o.date || !ready()) return; const key = lessonKey(o); if (st.lesson[key]) { applyLesson(o, st.lesson[key]); return; }
  st.lesson[key] = { loading: true };
  api("lessonInfo", { school: o.school, cls: o.grade, subject: o.subject || teacherOf(o).subject || "", date: o.date })
    .then(r => { st.lesson[key] = r; const cur = st.view === "visit" ? st.V : st.view === "follow" ? st.F : null; if (cur && lessonKey(cur) === key) { applyLesson(cur, r); save(); render(); } })
    .catch(e => { st.lesson[key] = { error: oldApi(e) }; if (st.view === "visit" || st.view === "follow") render(); });
}
const CUR_ST = { on: ["✅ On pace with the curriculum map", "var(--ok)"], behind: ["⚠️ Behind the curriculum map", "var(--bad)"], ahead: ["⏩ Ahead of the curriculum map", "var(--teal2)"], nomatch: ["❔ This lesson was not found in the curriculum map", "var(--mut)"], matched: ["🗺️ Found in the curriculum map", "var(--teal2)"], planned: ["🗺️ Planned in the curriculum map this week", "var(--teal2)"] };
function curLine(c) {
  if (!c) return ""; const S = CUR_ST[c.status]; if (!S) return c.note || "";
  return S[0] + (c.status === "behind" ? ` by ${-c.diff} week${c.diff === -1 ? "" : "s"}` : c.status === "ahead" ? ` by ${c.diff} week${c.diff === 1 ? "" : "s"}` : "");
}
function applyLesson(o, r) {
  if (!r || r.loading || r.error) return; o.extra = o.extra || {};
  if (r.plan && r.plan.topic && (!o.topic || o.topicAuto)) { o.topic = r.plan.topic.slice(0, 240); o.topicAuto = true; }
  const c = r.cur || {}; o.extra.cur = c.planned || c.match ? curLine(c) + (c.planned ? ` · Planned for week ${c.planned.week}: ${c.planned.topic.slice(0, 160)}` : "") : "";
  o.extra.std = (c.match || c.planned || {}).std || "";
}
function lessonCard(o) {
  if (!o.grade) return ""; const r = st.lesson[lessonKey(o)];
  if (!r || r.loading) return `<div class="card" id="lescard"><h2 style="margin-top:0">📘 Weekly plan & curriculum map</h2><p class="mut small">Reading the ${esc(o.grade)} weekly plan from Drive…</p></div>`;
  if (r.error) return `<div class="card" id="lescard"><h2 style="margin-top:0">📘 Weekly plan & curriculum map</h2><div class="status err">${esc(r.error)}</div></div>`;
  const P = r.plan || {}, C = r.cur || {}; const S = CUR_ST[C.status];
  const blk = (h, x) => x ? `<div style="margin:6px 0"><b class="small">${h}</b><div class="small"${dir(x)}>${esc(x)}</div></div>` : "";
  return `<div class="card" id="lescard"><h2 style="margin-top:0">📘 Weekly plan · week ${esc(r.week)}</h2>
  ${P.found ? `${P.topic ? `<p style="margin:4px 0"${dir(P.topic)}><b>${esc(P.topic)}</b>${P.page ? ` <span class="small mut">(${esc(P.page)})</span>` : ""}</p>${P.inPlanToday ? "" : `<p class="small mut">Not listed for ${esc(WDL[P.day] || P.day)}: this is the lesson for the whole week.</p>`}` : `<p class="small mut">This subject has no lesson in the ${esc(o.grade)} plan for ${esc(WDL[P.day] || P.day || "this day")}.</p>${(P.weekList || []).length ? `<details><summary class="small">The whole week (${P.weekList.length})</summary>${P.weekList.map(x => `<div class="small"${dir(x.text)}>${esc(x.day === "*" ? "Week" : x.day)}: ${esc(x.text)}${x.page ? " (" + esc(x.page) + ")" : ""}</div>`).join("")}</details>` : ""}`}
    <p class="small"><a href="${esc(P.url)}" target="_blank" rel="noopener">Open ${esc(P.file)} ↗</a></p>` : `<p class="small mut">${esc(P.note || "No weekly plan found.")}</p>`}
  <h2 style="margin:10px 0 0">🗺️ Curriculum map</h2>
  ${S ? `<p style="margin:6px 0;color:${S[1]}"><b>${esc(curLine(C))}</b></p>` : `<p class="small mut">${esc(C.note || "")}</p>`}
  ${C.match && C.planned && C.match.week !== C.planned.week ? `<p class="small">This lesson is in week ${esc(C.match.week)} of the map${C.match.dates ? " (" + esc(C.match.dates) + ")" : ""}.</p>` : ""}
  ${C.planned ? `<details${C.status === "behind" || C.status === "ahead" ? " open" : ""}><summary class="small">Planned for this week (week ${esc(C.planned.week)}${C.planned.dates ? " · " + esc(C.planned.dates) : ""})</summary>${blk("Topics / lessons", C.planned.topic)}${blk("Standards", C.planned.std)}${blk("Learning goals", C.planned.goal)}</details>` : ""}
  ${C.match && (!C.planned || C.match.week !== C.planned.week) ? `<details><summary class="small">Standards for this lesson (week ${esc(C.match.week)})</summary>${blk("Standards", C.match.std)}${blk("Learning goals", C.match.goal)}</details>` : ""}
  ${C.url && /^https?:/.test(C.url) ? `<p class="small"><a href="${esc(C.url)}" target="_blank" rel="noopener">Open ${esc(C.file)} ↗</a></p>` : C.file ? `<p class="small mut">From: ${esc(C.file)}</p>` : ""}
  <p class="small mut" style="margin-bottom:0">Nabd fills in the lesson topic from the weekly plan. If the lesson on the board is different, change the topic and, if needed, use the warning “Lesson not aligned with the weekly plan”.</p></div>`;
}
const _useSession21 = useSession;
useSession = function (V, x) { _useSession21(V, x); if (V && (V.toolId !== "walk" || V.kind === "follow")) fetchLesson(V); };
const _reportModel21 = reportModel;
reportModel = function (V) {
  const m = _reportModel21(V); const e = V.extra || {};
  if (e.cur) m.extra = (m.extra || []).concat([["Curriculum map", e.cur]]);
  if (e.std) m.extra = (m.extra || []).concat([["Standards", e.std.slice(0, 300)]]);
  return m;
};

/* ---------- 2. teacher attendance ---------- */
function attState(k, date) {
  if (!st.AT || st.AT.k !== k || st.AT.date !== date) {
    const marks = {}; (((st.data[k] || {}).att || {}).rows || []).filter(r => r.date === date).forEach(r => marks[r.teacher] = { excuse: r.excuse || "Sick", note: r.note || "", saved: r });
    st.AT = { k, date, marks };
  }
  return st.AT;
}
function renderAttend(d) {
  const k = st.school; const A = attState(k, st.attDate || todayIso()); const ab = Object.keys(A.marks).length; const taken = ((d.att || {}).taken || {})[A.date];
  const wk = weekFor(d, A.date) || d.current;
  const row = t => { const m = A.marks[t.name]; const n = absOf(k, t.name).length;
    return `<div class="item" style="cursor:default;display:block"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:nowrap"><div style="min-width:0"><b${dir(t.name)}>${esc(t.name)}</b><div class="small mut">${esc(t.subject)}${n ? ` · <span style="color:var(--bad)">🚫 ${n} day${n > 1 ? "s" : ""} absent this year</span>` : ""}</div></div>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="chip" data-act="atog" data-t="${esc(t.name)}" data-v="0" aria-pressed="${!m}">Present</button><button class="chip" data-act="atog" data-t="${esc(t.name)}" data-v="1" aria-pressed="${!!m}" style="${m ? "background:var(--bad);color:#fff;border-color:var(--bad)" : ""}">Absent</button></div></div>
      ${m ? `<div class="chips" style="margin-top:8px">${EXC.map(([v, l]) => `<button class="chip" data-act="aexc" data-t="${esc(t.name)}" data-v="${v}" aria-pressed="${m.excuse === v}">${l}</button>`).join("")}</div><input data-att="${esc(t.name)}" value="${esc(m.note || "")}" placeholder="Note (optional)" style="margin-top:6px">
      ${m.saved ? `<p class="small mut" style="margin:4px 0 0">Saved${m.saved.emailed ? " · emailed " + esc(m.saved.emailed) : ""}${m.saved.replyAt ? " · <span style='color:var(--ok)'>replied</span>" : m.saved.emailed ? " · waiting for his reply" : ""}</p>${m.saved.reply ? `<p class="small"${dir(m.saved.reply)}><b>His plan:</b> ${esc(m.saved.reply)}</p>` : ""}${retBox(t, m.saved, A)}` : ""}` : ""}</div>`; };
  view.innerHTML = `<button class="chip" data-act="gotab" data-v="home">← Home</button><h1>🗓️ Teacher attendance</h1>
  <div class="chips" style="margin:6px 0">${["nahda", "amjad"].map(x => `<button class="chip" data-act="attschool" data-k="${x}" aria-pressed="${x === k}">${esc(SCHOOLS[x].short)}${attTakenOn(x, A.date) ? " ✓" : ""}</button>`).join("")}</div>
  <div class="sel" style="grid-template-columns:1fr 1fr"><div><label class="f" for="attd">Date</label><input id="attd" type="date" value="${esc(A.date)}"></div><div><label class="f">Week</label><p class="small" style="margin:10px 0 0">${esc((wk || "").slice(0, 26))}</p></div></div>
  ${isSchoolDay(A.date) ? "" : `<div class="status">${esc(WDL[dayOf(A.date)])}${isOffDay(A.date) ? " is in a holiday or exam period" : " is not a school day"}.</div>`}
  <div class="kpis"><div class="kpi"><b>${d.teachers.length - ab}</b><span>Present</span></div><div class="kpi"><b style="color:${ab ? "var(--bad)" : "inherit"}">${ab}</b><span>Absent</span></div><div class="kpi"><b>${taken ? "✓ " + esc(taken.at) : "–"}</b><span>${taken ? "Saved" : "Not saved yet"}</span></div></div>
  <div class="card">${["Primary", "Intermediate", "Secondary"].map(sg => { const g = d.teachers.filter(t => t.stage === sg); return g.length ? `<h2 style="margin-top:6px">${sg}</h2>` + g.map(row).join("") : ""; }).join("")}${d.teachers.filter(t => !["Primary", "Intermediate", "Secondary"].includes(t.stage)).map(row).join("")}</div>
  <div class="btns"><button class="btn green" data-act="attsave">${ab ? `Save + email ${ab} absent teacher${ab > 1 ? "s" : ""}` : "Save: everyone present"}</button></div>${msgBox("att")}
  <p class="small mut">Each absent teacher gets an email (in his language) listing the lessons he missed from the timetable and his weekly plan, and is asked to reply within one working day with how he will cover them. Nabd reads the reply every afternoon and sends one reminder if there is none. Points taken off per day: Sick, Travelling or Emergency −1 · No excuse −2. The day is written to the “Teacher Attendance” tab of the tracker.</p>
  <div class="btns"><button class="btn alt" data-act="gotab" data-v="absrec">📊 Absence record for the year</button></div>`;
}
function renderAbsRec(d) {
  const k = st.school; const rows = ((d.att || {}).rows || []);
  const by = {}; rows.forEach(r => (by[r.teacher] = by[r.teacher] || []).push(r));
  const names = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
  view.innerHTML = `<button class="chip" data-act="gotab" data-v="attend">← Attendance</button><h1>📊 Absence record · ${esc(SCHOOLS[k].short)}</h1><p class="mut small">The whole academic year, from the Teacher Attendance tab.</p>
  <div class="kpis"><div class="kpi"><b>${rows.length}</b><span>Days of absence</span></div><div class="kpi"><b>${names.length}</b><span>Teachers</span></div><div class="kpi"><b>${rows.filter(r => r.excuse === "No excuse").length}</b><span>Without excuse</span></div></div>
  <div class="card">${names.length ? names.map(n => `<details><summary><b${dir(n)}>${esc(n)}</b> · 🚫 ${by[n].length} day${by[n].length > 1 ? "s" : ""} · −${by[n].reduce((a, r) => a + r.pts, 0)} pts</summary>${absTable(by[n])}</details>`).join("") : `<p class="mut">No absences recorded yet.</p>`}</div>`;
}
function absTable(list) {
  return `<table class="small" style="width:100%;border-collapse:collapse;margin:6px 0">${list.slice().sort((a, b) => a.date.localeCompare(b.date)).map(r => `<tr style="border-top:1px solid var(--line)"><td style="padding:4px 0">${esc(nice(r.date))}</td><td>${esc((EXC.find(e => e[0] === r.excuse) || [0, r.excuse])[1])}</td><td>−${r.pts}</td><td>${r.replyAt ? "✓ replied" : r.emailed ? "no reply yet" : ""}</td></tr>${r.reply ? `<tr><td colspan="4" class="mut"${dir(r.reply)} style="padding-bottom:6px">${esc(r.reply.slice(0, 300))}</td></tr>` : ""}`).join("")}</table>`;
}

/* ---------- 3. peer visits ---------- */
function openPeer(k, visitor, areas, back) {
  st.P = { k, visitor, areas: (areas || []).filter(Boolean).slice(0, 5), host: null, slot: null, back: back || st.view, extra: "" };
  if (!st.P.areas.length) st.P.areas = prevAreas(k, visitor).map(x => x.t).slice(0, 3);
  st.prevView = st.view; st.view = "peer"; render(); window.scrollTo(0, 0);
}
function nextSchoolDays(n) { const out = []; let s = todayIso(); for (let i = 0; out.length < n && i < 40; i++) { if (isSchoolDay(s)) out.push(s); s = addDays(s, 1); } return out; }
function renderPeer(d) {
  const P = st.P; const vis = d.teachers.find(t => t.name === P.visitor) || { name: P.visitor, subject: "" }; const dep = deptOf(vis.subject);
  const last = name => { const r = d.rows.filter(x => x.teacher === name && x.overall != null).pop(); return r ? r.overall : null; };
  const same = d.teachers.filter(t => t.name !== vis.name && deptOf(t.subject) === dep).sort((a, b) => (last(b.name) || 0) - (last(a.name) || 0));
  const others = st.peerAll ? d.teachers.filter(t => t.name !== vis.name && deptOf(t.subject) !== dep) : [];
  const hostBtn = t => `<button class="chip" data-act="phost" data-t="${esc(t.name)}" aria-pressed="${P.host === t.name}"${dir(t.name)}>${esc(t.name)} · ${esc(t.subject)}${last(t.name) != null ? " · " + pct(last(t.name)) : ""}</button>`;
  let sched = "";
  if (P.host) {
    const busy = (day, x) => { const rx = rangeOf(x); return d.tt.some(y => y.teacher === vis.name && y.day === day && (y.period === x.period || (rangeOf(y) && rx && rangeOf(y)[0] < rx[1] && rx[0] < rangeOf(y)[1]))); };
    sched = nextSchoolDays(10).map(s => { const day = dayOf(s); const nowM = new Date().getHours() * 60 + new Date().getMinutes(); const L = d.tt.filter(x => x.teacher === P.host && x.day === day && !(s === todayIso() && rangeOf(x) && rangeOf(x)[0] <= nowM)).sort((a, b) => +a.period - +b.period); if (!L.length) return "";
      return `<div style="margin:8px 0"><b class="small">${esc(nice(s))}</b><div class="chips">${L.map(x => { const b = busy(day, x); const on = P.slot && P.slot.date === s && P.slot.period === x.period;
        return `<button class="chip" data-act="pslot" data-d="${s}" data-p="${esc(x.period)}" aria-pressed="${!!on}"${b ? ` disabled title="${esc(vis.name)} teaches then"` : ""}>P${esc(x.period)} · ${esc(x.time.replace(/\s/g, ""))} · ${esc(x.cls)} · ${esc(x.subject)}${b ? " · busy" : ""}</button>`; }).join("")}</div></div>`; }).join("") || `<p class="mut small">No lessons for ${esc(P.host)} in the timetable.</p>`;
  }
  view.innerHTML = `<button class="chip" data-act="pback">← Back</button><h1>🤝 Peer visit</h1><p class="mut small"${dir(vis.name)}>${esc(vis.name)} visits a colleague · ${esc(dep)} · ${esc(SCHOOLS[P.k].short)}</p>
  <div class="card"><h2 style="margin-top:0">What he needs to see</h2>${P.areas.map((a, i) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:6px;margin:4px 0"><span class="small"${dir(a)}>• ${esc(a)}</span><button class="chip sm" data-act="parea-x" data-i="${i}">✕</button></div>`).join("") || `<p class="small mut">Add at least one area.</p>`}
    <div class="row" style="gap:6px;flex-wrap:nowrap;margin-top:6px"><input id="parea" placeholder="Add an area, e.g. questioning that checks every student" value="${esc(P.extra || "")}"><button class="chip" data-act="parea">Add</button></div></div>
  <div class="card"><h2 style="margin-top:0">Choose the colleague · ${esc(dep)}</h2><div class="chips">${same.map(hostBtn).join("") || `<span class="small mut">No other teacher in this department.</span>`}</div>
    <button class="chip" data-act="pall" style="margin-top:8px">${st.peerAll ? "Hide other departments" : "Show other departments"}</button>${others.length ? `<div class="chips" style="margin-top:6px">${others.map(hostBtn).join("")}</div>` : ""}
    <p class="small mut">Sorted by last week's result, highest first.</p></div>
  ${P.host ? `<div class="card"><h2 style="margin-top:0"${dir(P.host)}>${esc(P.host)}'s timetable · next 10 school days</h2><p class="small mut">Pick the lesson. Lessons when ${esc(vis.name)} is teaching himself are greyed out.</p>${sched}</div>` : ""}
  ${P.host && P.slot ? `<div class="card" style="border:2px solid var(--ok)"><h2 style="margin-top:0">Ready to send</h2><p class="small"${dir(vis.name)}><b>${esc(vis.name)}</b> attends <b>${esc(P.host)}</b>'s lesson on <b>${esc(nice(P.slot.date))}</b>, P${esc(P.slot.period)} · ${esc(P.slot.time)} · ${esc(P.slot.cls)}.</p><p class="small mut">${esc(P.host)} gets an email asking him to welcome his colleague and to show the areas above. ${esc(vis.name)} gets the time, the place and what to look for, and is asked to reply with a short reflection. Both are in each teacher's language. Saved in the “Peer Visits” tab.</p>
    <div class="btns"><button class="btn green" data-act="psend"${P.areas.length ? "" : " disabled"}>📧 Send to both teachers</button></div></div>` : ""}${msgBox("peer")}`;
}

/* ---------- 4. follow-up form ---------- */
function prevAreas(k, name) {
  const items = []; const add = (t, src) => { t = String(t || "").replace(/\s+/g, " ").trim().replace(/\.$/, ""); if (t && t.length > 3 && !items.some(x => x.t === t)) items.push({ t, src }); };
  const vs = (st.visits || []).filter(v => v.school === k && v.teacher === name && v.kind !== "meeting" && v.kind !== "follow" && v.toolId !== "walk").sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.savedAt || 0) - (a.savedAt || 0));
  const v = vs[0]; let from = null;
  if (v) {
    from = { id: v.id, date: v.date, score: (() => { try { return summary(v).text; } catch (e) { return ""; } })() };
    const T = TOOLS[v.toolId]; const r = (v.data || {}).ratings || {};
    if (T && T.kind === "rubric") T.items.filter(i => r[i.n] > 0 && r[i.n] <= 2).sort((a, b) => r[a.n] - r[b.n]).forEach(i => add(i.title, "Rated " + r[i.n] + "/4"));
    else if (T && T.groups) T.groups.forEach(g => g.items.filter(i => r[i.k] === 1).forEach(i => add(i.title, "Emerging")));
    ((v.plan || {}).actions || []).slice(0, 3).forEach(a => add(a && a.action, "Agreed action"));
    if (!items.length) add(((v.data || {}).debrief || {}).priorities, "Priority");
    add((v.tracker || {}).a, "Area to improve");
    const m = (st.visits || []).filter(x => x.kind === "meeting" && x.visitId === v.id)[0];
    if (m) (m.actSel || []).map(i => (m.actions || [])[i]).filter(Boolean).forEach(a => add(a.text, "Agreed in the one-to-one"));
  }
  if (!items.length) { const L = ((st.data[k] || {}).vlog || []).filter(x => x.teacher === name && x.type === "Class visit").pop(); if (L) { from = from || { date: L.date, score: L.score }; add(L.area, "Area to improve"); add(L.action, "Action"); } }
  const ev = ((st.data[k] || {}).rows || []).filter(x => x.teacher === name && (x.area || x.action)).pop(); if (ev && items.length < 3) { add(ev.area, "Weekly evaluation"); add(ev.action, "Weekly evaluation"); }
  const out = items.slice(0, 8); out.from = from; return out;
}
function newFollow(k, name) {
  if (k !== st.school) { st.school = k; header(); }
  const d = st.data[k]; const A = prevAreas(k, name);
  st.F = { id: "f" + Date.now(), kind: "follow", toolId: "walk", toolLabel: "Follow-up visit", school: k, teacher: name, week: d.current, date: todayIso(), period: "", grade: "", subject: "", topic: "", extra: {}, startedAt: Date.now(),
    srcId: A.from && A.from.id, srcDate: A.from && A.from.date, srcScore: A.from && A.from.score, items: A.map(x => ({ t: x.t, src: x.src, st: null, note: "" })), next: "", nextAuto: true, followUp: "", step: 0, done: {},
    data: { ratings: {}, notes: {}, debrief: {} } };
  autoSession(st.F); fetchLesson(st.F); st.msg = {}; st.view = "follow"; save21(); render(); window.scrollTo(0, 0);
}
const save21 = () => { try { localStorage.setItem("nabd.F", JSON.stringify(st.F || null)); } catch (e) { } };
const FST = [["yes", "✅ Improved", "تحسّن"], ["part", "◐ Partly", "تحسّن جزئي"], ["no", "✗ Not yet", "لم يتحسّن بعد"]];
function followNext(F, ar) {
  const no = F.items.filter(i => i.st === "no" || i.st === "part"), yes = F.items.filter(i => i.st === "yes");
  if (!F.items.some(i => i.st)) return "";
  if (!no.length) return ar ? "أحسنتم، تحقق التحسن في جميع المجالات المتفق عليها. نأمل الاستمرار على هذا المستوى ومشاركة هذه الممارسات مع الزملاء." : "Well done: every agreed area has improved. Keep this standard and share the practice with your colleagues.";
  return (ar ? "الاستمرار في العمل على: " : "Keep working on: ") + no.map(i => i.t).join(ar ? "؛ " : "; ") + "." + (F.followUp ? (ar ? " موعد المتابعة القادمة: " + F.followUp + "." : " Next follow-up: " + nice(F.followUp) + ".") : "");
}
function renderFollow() {
  const F = st.F; const d = st.data[F.school]; const t = teacherOf(F); const ar = isAr9(t);
  if (F.nextAuto) F.next = followNext(F, ar);
  const n = F.items.length, ok = F.items.filter(i => i.st === "yes").length, part = F.items.filter(i => i.st === "part").length, rated = F.items.filter(i => i.st).length;
  const ses = sessions(F);
  view.innerHTML = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="fclose">✕ Close</button><span class="small mut">Follow-up visit</span></div>
  <h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut small">${esc(t.subject || "")} · ${esc(SCHOOLS[F.school].short)}${F.srcDate ? ` · following the visit on ${esc(nice(F.srcDate))}${F.srcScore ? " (" + esc(F.srcScore) + ")" : ""}` : ""}</p>
  <div class="status" id="timer">⏱ Started ${new Date(F.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
  <div class="card"><h2 style="margin-top:0">Lesson</h2>${ses.length ? `<div class="chips">${ses.map((x, i) => `<button class="chip" data-act="fsess" data-i="${i}" aria-pressed="${F.session === x.day + x.period}">P${esc(x.period)} · ${esc(x.time.replace(/\s/g, ""))} · ${esc(x.cls)} · ${esc(x.subject)}</button>`).join("")}</div>` : `<p class="small mut">No lessons in the timetable today.</p>`}
    <label class="f" for="ftopic">Lesson topic</label><input id="ftopic" data-fb="topic" value="${esc(F.topic || "")}"${dir(F.topic)}></div>
  ${F.grade ? lessonCard(F) : ""}
  <div class="card"><h2 style="margin-top:0">Areas to check again <span class="small mut">${rated}/${n}</span></h2><p class="small mut">From the last class visit${F.srcDate ? " (" + esc(nice(F.srcDate)) + ")" : ""}: the low-rated indicators and the actions you agreed. Tap one result for each.</p>
    ${F.items.map((it, i) => `<div class="ind"><h3${dir(it.t)}>${esc(it.t)}</h3><p class="small mut" style="margin:-4px 0 6px">${esc(it.src || "")}</p><div class="scale">${FST.map(([v, l]) => `<button data-act="fst" data-i="${i}" data-v="${v}" aria-pressed="${it.st === v}">${l}</button>`).join("")}</div>
      <textarea data-fb="items.${i}.note" placeholder="What you saw (optional)"${dir(it.note)}>${esc(it.note || "")}</textarea></div>`).join("") || `<p class="mut">No earlier visit found for this teacher. Add the areas you want to check.</p>`}
    <div class="row" style="gap:6px;flex-wrap:nowrap;margin-top:8px"><input id="fadd" placeholder="Add an area to check"><button class="chip" data-act="fadd">Add</button></div></div>
  <div class="card"><h2 style="margin-top:0">Result</h2><div class="kpis"><div class="kpi"><b style="color:var(--ok)">${ok}</b><span>Improved</span></div><div class="kpi"><b>${part}</b><span>Partly</span></div><div class="kpi"><b style="color:var(--bad)">${F.items.filter(i => i.st === "no").length}</b><span>Not yet</span></div></div>
    <label class="f">Another follow-up?</label><div class="chips">${[["", "No"], [7, "In 1 week"], [14, "In 2 weeks"]].map(([v, l]) => `<button class="chip" data-act="ffu" data-v="${v}" aria-pressed="${v === "" ? !F.followUp : F.followUp === fuIso(F.school, addDays(F.date, v)) && !!F.followUp}">${l}</button>`).join("")}</div>
    <label class="f" for="fnext">${ar ? "Next step (Arabic, sent to the teacher)" : "Next step (sent to the teacher)"}</label><textarea id="fnext" data-fb="next"${dir(F.next)}>${esc(F.next || "")}</textarea></div>
  <div class="card"><h2 style="margin-top:0">Save & send</h2>${emailField(F, t, "fem")}
    <div class="btns"><button class="btn green" data-act="fsave"${rated && !F.done.tracker ? "" : " disabled"}>${F.done.tracker ? "Saved & emailed ✓" : "Save to tracker + email the teacher"}</button></div>
    <p class="small mut">Walkthroughs +1 for ${esc((F.week || "").slice(0, 3))}, a “Follow-up” row in the Visit Log, the last visit's follow-up marked done, today's task ticked, and a short email in the teacher's language.</p>${msgBox("fol")}
    ${F.items.some(i => i.st === "no" || i.st === "part") ? `<div class="btns"><button class="btn alt" data-act="fpeer">🤝 Arrange a peer visit for the areas not yet improved</button></div>` : ""}</div>`;
}
function followEmail(F) {
  const t = teacherOf(F); const ar = isAr9(t); const lab = Object.fromEntries(FST.map(x => [x[0], ar ? x[2] : x[1].replace(/^\S+\s/, "")]));
  const rows = F.items.filter(i => i.st).map(i => `<tr><td style="border:1px solid #ccd;padding:6px">${esc(i.t)}</td><td style="border:1px solid #ccd;padding:6px">${esc(lab[i.st])}</td><td style="border:1px solid #ccd;padding:6px">${esc(i.note || "")}</td></tr>`).join("");
  const th = (ar ? ["المجال", "النتيجة", "الملاحظة"] : ["Area", "Result", "What I saw"]).map(h => `<th style="border:1px solid #ccd;background:#e8f2f5;padding:6px">${h}</th>`).join("");
  const html = `<div dir="${ar ? "rtl" : "ltr"}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;line-height:1.55">` + (ar
    ? `<p>الأستاذ الفاضل/ ${esc(t.name)}،<br>السلام عليكم ورحمة الله وبركاته،</p><p>شكرًا لكم على حصة اليوم (${esc(F.date)}${F.grade ? " · " + esc(F.grade) : ""}). هذه نتيجة زيارة المتابعة للمجالات التي اتفقنا عليها${F.srcDate ? " في الزيارة السابقة (" + esc(F.srcDate) + ")" : ""}:</p>`
    : `<p>Dear Mr. ${esc(t.en || t.name)},</p><p>Thank you for today's lesson (${esc(nice(F.date))}${F.grade ? " · " + esc(F.grade) : ""}). Here is the result of the follow-up visit on the areas we agreed${F.srcDate ? " at your last visit (" + esc(nice(F.srcDate)) + ")" : ""}:</p>`)
    + `<table cellpadding="0" style="border-collapse:collapse;margin:8px 0"><tr>${th}</tr>${rows}</table><p><b>${ar ? "الخطوة التالية" : "Next step"}:</b> ${esc(F.next || "")}</p><p>${ar ? "مع خالص التحية،<br>محمد صابر رمضان – المدير الأكاديمي" : "Kind regards,<br>Mohamed Saber Ramadan – Academic Director"}</p></div>`;
  return { subject: ar ? "نتيجة زيارة المتابعة – " + F.date : "Follow-up visit result – " + nice(F.date), html };
}

/* ---------- routing ---------- */
const _renderCore21 = renderCore;
renderCore = function () {
  if (ready() && st.view !== "settings") {
    if (st.view === "follow" && st.F) { header(); const d = st.data[st.F.school]; if (d && d.weeks) return renderFollow(); view.innerHTML = `<div class="loading">Opening the follow-up…</div>`; return; }
    if (["attend", "absrec", "peer"].includes(st.view)) { header(); const d = st.data[st.view === "peer" && st.P ? st.P.k : st.school]; if (d && d.teachers) return st.view === "attend" ? renderAttend(d) : st.view === "absrec" ? renderAbsRec(d) : renderPeer(d); view.innerHTML = `<div class="loading">Reading the tracker…</div>`; return; }
  }
  return _renderCore21();
};
const _afterRender21 = afterRender;
afterRender = function () {
  _afterRender21();
  if (st.view === "visit" && st.V && st.V.step === 0 && !document.getElementById("lescard")) { const lc = document.getElementById("lessonbox"); if (lc && st.V.grade) { lc.insertAdjacentHTML("afterend", lessonCard(st.V)); if (!st.lesson[lessonKey(st.V)]) fetchLesson(st.V); } }
  if (st.view === "mplan") view.querySelectorAll('[data-act="startwalk"]').forEach(b => b.dataset.act = "startfollow");
  if (st.view === "meeting" && st.M && (st.M.support || []).some(x => /peer|تبادل/i.test(x)) && !document.getElementById("peerbtn")) {
    const cards = [...view.querySelectorAll(".card")]; const c = cards.find(x => /Support offered|الدعم المقدم/.test(x.innerHTML));
    if (c) c.insertAdjacentHTML("beforeend", `<div class="btns" id="peerbtn"><button class="btn alt" data-act="peerfrom" data-src="meeting">🤝 Choose the colleague and the lesson for the peer visit</button></div>`);
  }
  const fin = st.view === "visit" && st.V && st.V.step === 3 ? st.V : null;
  if (fin && !document.getElementById("peercard")) view.insertAdjacentHTML("beforeend", `<div class="card" id="peercard"><h2 style="margin-top:0">🤝 Peer visit</h2><p class="small mut">Send ${esc(fin.teacher)} to watch a strong colleague in his department, for the areas he needs to improve.</p><button class="btn alt" data-act="peerfrom" data-src="visit">Arrange a peer visit</button></div>`);
  if (st.view === "profile" && st.teacher && st.data[st.school] && !document.getElementById("abscard")) {
    const A = absOf(st.school, st.teacher); const html = `<div class="card" id="abscard"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🚫 Absences this year</h2><b style="color:${A.length ? "var(--bad)" : "var(--ok)"}">${A.length} day${A.length === 1 ? "" : "s"}${A.length ? " · −" + A.reduce((a, r) => a + r.pts, 0) + " pts" : ""}</b></div>${A.length ? absTable(A) : `<p class="small mut">No absence recorded.</p>`}</div>
      <div class="row" style="gap:8px;margin:0 0 12px"><button class="chip" data-act="peerfrom" data-src="profile">🤝 Peer visit</button><button class="chip" data-act="startfollow" data-k="${st.school}" data-t="${esc(st.teacher)}">🔁 Follow-up visit</button></div>`;
    const rk = document.querySelector('[data-act="gorank"]'); if (rk) rk.insertAdjacentHTML("beforebegin", html); else { const k1 = view.querySelector(".kpis"); if (k1) k1.insertAdjacentHTML("afterend", html); }
  }
  if (st.view === "teachers") view.querySelectorAll('.item[data-act="open"]').forEach(el => { const n = absOf(st.school, el.dataset.t).length; if (n && !el.querySelector(".absb")) { const s = el.querySelector(".small"); if (s) s.insertAdjacentHTML("beforeend", ` <span class="absb" style="color:var(--bad)">· 🚫 ${n}</span>`); } });
  if (st.view === "more" && !document.getElementById("moreatt")) { const c = view.querySelector(".card"); if (c) c.insertAdjacentHTML("afterbegin", `<div class="item" id="moreatt" data-act="gotab" data-v="attend"><div><b>🗓️ Teacher attendance</b><div class="small mut">Daily in both schools · excuses, emails, points, yearly record</div></div><span>›</span></div>`); }
};

/* ---------- events ---------- */
view.addEventListener("click", e => {   /* capture: opens follow-up records from the history and follow-ups from the next-task bar */
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (a === "hopen") { const v = (st.visits || []).find(x => x.id === b.dataset.id); if (v && v.kind === "follow") { e.stopPropagation(); st.F = JSON.parse(JSON.stringify(v)); st.F.done = st.F.done || { tracker: true }; st.F.nextAuto = false; st.school = v.school; st.view = "follow"; render(); } }
  if (a === "startwalk2") { e.stopPropagation(); newFollow(b.dataset.k, b.dataset.t); }
}, true);
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; const a = b.dataset.act;
  try {
    if (a === "attgo") { e.stopPropagation(); st.school = b.dataset.k; header(); st.attDate = todayIso(); st.AT = null; st.view = "attend"; render(); window.scrollTo(0, 0); }
    else if (a === "attschool") { st.school = b.dataset.k; header(); st.AT = null; render(); }
    else if (a === "atog") { const A = st.AT; const n = b.dataset.t; if (b.dataset.v === "1") A.marks[n] = A.marks[n] || { excuse: "Sick", note: "" }; else delete A.marks[n]; render(); }
    else if (a === "aexc") { const m = st.AT.marks[b.dataset.t]; if (m) { m.excuse = b.dataset.v; render(); } }
    else if (a === "attsave") {
      const A = st.AT; const d = st.data[A.k]; b.disabled = true; st.msg.att = "Saving…"; st.msg.attErr = 0; render();
      const absent = Object.entries(A.marks).map(([teacher, m]) => ({ teacher, excuse: m.excuse, note: m.note || "" }));
      const r = await api("attSave", { school: A.k, date: A.date, week: weekFor(d, A.date) || d.current, absent });
      d.att = parseAtt(r); st.AT = null;
      st.msg.att = absent.length ? `Saved. ${r.sent.length ? "Emailed: " + r.sent.join(", ") + "." : ""}${r.noMail.length ? " No email address for: " + r.noMail.join(", ") + "." : ""}${r.removed.length ? " Marked present again: " + r.removed.join(", ") + "." : ""}` : "Saved: everyone present." + (r.removed.length ? " Marked present again: " + r.removed.join(", ") + "." : "");
      if ((st.plan || {})[A.k] && absent.length) loadPlan(A.k); render();
    }
    else if (a === "ptick") { const k = b.dataset.k; const r = st.plan[k].planned[+b.dataset.i]; const nd = !isDone(k, r); st.doneLoc[tKey(k, r)] = nd; render(); api("planMark", { school: k, date: r.date, teacher: r.teacher, type: r.type, done: nd }).then(() => { r.status = nd ? "Done" : "Planned"; }).catch(() => { }); }
    else if (a === "startvisit2" && b.dataset.k) { /* handled by the existing listener */ }
    else if (a === "startfollow") { newFollow(b.dataset.k || st.school, b.dataset.t); }
    else if (a === "fclose") { if (st.F && (st.F.done.tracker || !st.F.items.some(i => i.st) || b.dataset.sure)) { st.F = null; save21(); st.view = "home"; render(); } else { b.dataset.sure = 1; b.textContent = "Tap again to discard"; } }
    else if (a === "fsess") { const F = st.F; const x = sessions(F)[+b.dataset.i]; if (x) { useSession(F, x); save21(); render(); } }
    else if (a === "fst") { const it = st.F.items[+b.dataset.i]; it.st = it.st === b.dataset.v ? null : b.dataset.v; save21(); render(); }
    else if (a === "fadd") { const v = ($("#fadd").value || "").trim(); if (v) { st.F.items.push({ t: v, src: "Added today", st: null, note: "" }); save21(); render(); } }
    else if (a === "ffu") { const F = st.F; F.followUp = b.dataset.v ? fuIso(F.school, addDays(F.date, +b.dataset.v)) : ""; save21(); render(); }
    else if (a === "fpeer") { const F = st.F; openPeer(F.school, F.teacher, F.items.filter(i => i.st === "no" || i.st === "part").map(i => i.t), "follow"); }
    else if (a === "fsave") {
      const F = st.F; const t = teacherOf(F); const key = F.school + "|" + F.teacher; const to = st.emails[key] || t.email || "";
      b.disabled = true; st.msg.fol = "Saving…"; st.msg.folErr = 0; render();
      const imp = F.items.filter(i => i.st === "yes"), not = F.items.filter(i => i.st === "no" || i.st === "part");
      const log = [F.date, F.week, F.teacher, F.subject || t.subject || "", "Follow-up", "Follow-up visit", `${imp.length}/${F.items.filter(i => i.st).length} areas improved`, "", imp.map(i => i.t).join("; "), not.map(i => i.t).join("; "), F.next || "", F.followUp || "", to ? "Email" : "", OBS.name, F.srcDate ? "Follows the visit on " + F.srcDate : ""];
      const rec = JSON.parse(JSON.stringify(F)); rec.savedAt = Date.now();
      const r = await api("writeVisit", { school: F.school, week: F.week, teacher: F.teacher, kind: "follow", obs: null, tracker: {}, checklist: {}, log, visit: rec });
      F.done.tracker = true; if (F.srcId) { const v = st.visits.find(x => x.id === F.srcId); if (v) v.followDone = true; api("followDone", { id: F.srcId }).catch(() => { }); }
      let mail = "";
      if (to) { const E = followEmail(F); await api("sendEmail", { to, subject: E.subject, html: E.html }); F.done.email = true; mail = " · emailed " + to; } else mail = " · no email address for this teacher";
      st.msg.fol = "Saved: " + (r.done || []).join(" · ") + mail + "."; save21(); loadVisits(); render();
    }
    else if (a === "peerfrom") {
      const src = b.dataset.src;
      if (src === "meeting") { const M = st.M; openPeer(M.school, M.teacher, [].concat(M.priorities ? [M.priorities] : [], (M.actSel || []).map(i => (M.actions[i] || {}).text)).filter(Boolean).slice(0, 4), "meeting"); }
      else if (src === "visit") { const V = st.V; const A = prevAreas(V.school, V.teacher); const T = tool(V); const r = V.data.ratings; let low = [];
        if (T.kind === "rubric") low = T.items.filter(i => r[i.n] > 0 && r[i.n] <= 2).map(i => i.title); else if (T.groups) T.groups.forEach(g => g.items.filter(i => r[i.k] === 1).forEach(i => low.push(i.title)));
        openPeer(V.school, V.teacher, (low.length ? low : A.map(x => x.t)).slice(0, 3), "visit"); }
      else openPeer(st.school, st.teacher, null, "profile");
    }
    else if (a === "pback") { st.view = st.P && st.P.back ? st.P.back : "home"; render(); }
    else if (a === "pall") { st.peerAll = !st.peerAll; render(); }
    else if (a === "phost") { st.P.host = b.dataset.t; st.P.slot = null; render(); }
    else if (a === "pslot") { const d = st.data[st.P.k]; const x = d.tt.find(y => y.teacher === st.P.host && y.day === dayOf(b.dataset.d) && y.period === b.dataset.p); if (x) { st.P.slot = { date: b.dataset.d, period: x.period, time: x.time, cls: x.cls, subject: x.subject }; render(); } }
    else if (a === "parea") { const v = ($("#parea").value || "").trim(); if (v) { st.P.areas.push(v); st.P.extra = ""; render(); } }
    else if (a === "parea-x") { st.P.areas.splice(+b.dataset.i, 1); render(); }
    else if (a === "psend") {
      const P = st.P; b.disabled = true; st.msg.peer = "Sending…"; st.msg.peerErr = 0; render();
      const r = await api("peerVisit", { school: P.k, visitor: P.visitor, host: P.host, date: P.slot.date, period: P.slot.period, time: P.slot.time, cls: P.slot.cls, subject: P.slot.subject, areas: P.areas });
      st.msg.peer = r.sent.length ? "Emailed: " + r.sent.join(" and ") + ". Saved in the Peer Visits tab." : "Saved in the Peer Visits tab, but neither teacher has an email address.";
      if (P.back === "meeting" && st.M) { st.M.peer = { host: P.host, date: P.slot.date, period: P.slot.period }; }
      render();
    }
  } catch (x) {
    const k = a.startsWith("att") ? "att" : a.startsWith("f") ? "fol" : a.startsWith("p") ? "peer" : null;
    if (k) { st.msg[k] = oldApi(x); st.msg[k + "Err"] = 1; render(); } else console.error(x);
  }
});
view.addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.fb && st.F) { setPath(st.F, el.dataset.fb, el.value); if (el.dataset.fb === "next") st.F.nextAuto = false; if (el.dataset.fb === "topic") st.F.topicAuto = false; save21(); }
  if (el.dataset.att && st.AT && st.AT.marks[el.dataset.att]) st.AT.marks[el.dataset.att].note = el.value;
  if (el.id === "parea" && st.P) st.P.extra = el.value;
  if (el.dataset.bind === "topic" && st.V && st.view === "visit") st.V.topicAuto = false;
});
view.addEventListener("change", e => {
  const el = e.target;
  if (el.id === "attd") { st.attDate = el.value || todayIso(); st.AT = null; render(); }
});
try { st.F = JSON.parse(localStorage.getItem("nabd.F") || "null"); } catch (e) { }


/* ---------- update 22: follow-up icon, draft safety, tasks only on the school's own day, visit → warning ---------- */
const FU_ICON = "🎯";
st.taskNote = {};
const _isDone22 = isDone;
isDone = (k, r) => { const o = st.doneLoc[tKey(k, r)]; if (o != null) return o; return r.status === "Warning" || _isDone22(k, r); };
const isWarned = (k, r) => r.status === "Warning" || st.taskNote[tKey(k, r)] === "warning";
/* 3–4: today's tasks only for the school whose day it is */
todaysTasks = function () {
  const t = todayIso(); const duty = schoolOfDay(); if (!isSchoolDay(t) || !duty || duty !== st.school) return [];
  const out = st.data[duty] && st.data[duty].teachers ? [{ kind: "att", k: duty, done: attTakenOn(duty, t) }] : [];
  const p = (st.plan || {})[duty];
  if (!p && !st._tplan) { st._tplan = 1; loadPlan(duty).then(() => { if (st.view === "home") render(); }); }
  if (p && p.date === t && p.planned) p.planned.forEach((r, i) => out.push({ kind: "plan", k: duty, r, i, done: isDone(duty, r) }));
  return out;
};
const _tasksCard22 = tasksCard;
tasksCard = function () {
  const duty = schoolOfDay(); const t = todayIso();
  if (!duty || !isSchoolDay(t)) return "";
  if (duty !== st.school) return `<div class="card" id="taskcard"><h2 style="margin-top:0">✅ Today's tasks</h2><p class="mut" style="margin:0">No tasks today at ${esc(SCHOOLS[st.school].short)}. Today is your ${esc(SCHOOLS[duty].short)} day; your ${esc(SCHOOLS[st.school].short)} days are ${st.school === "amjad" ? "Monday and Tuesday" : "Sunday, Wednesday and Thursday"}.</p></div>`;
  return _tasksCard22().replace(/🔁 Follow-up/g, FU_ICON + " Follow-up").replace(/<span class="tag" style="color:var\(--ok\)">Done<\/span>(?=[\s\S]*?)/g, "$&");
};
const _nextTaskBar22 = nextTaskBar;
nextTaskBar = () => schoolOfDay() === st.school ? _nextTaskBar22().replace(/Follow-up(?! walkthrough)/, FU_ICON + " Follow-up") : "";
/* warning-done tasks show "Warning sent" instead of "Done" */
const _afterRender22 = afterRender;
afterRender = function () {
  _afterRender22();
  const duty = schoolOfDay(); const p = (st.plan || {})[duty];
  if (st.view === "home" && p && p.planned) view.querySelectorAll('#taskcard [data-act="ptick"]').forEach(b => { const r = p.planned[+b.dataset.i]; if (r && isWarned(duty, r)) { const tag = b.closest(".item").querySelector(".tag"); if (tag) { tag.textContent = "⚠️ Warning sent"; tag.style.color = "var(--bad)"; } } });
  if (st.view === "visit" && st.V && st.V.step <= 1 && !document.getElementById("offplan")) {
    const V = st.V; const r = st.lesson[lessonKey(V)]; const planned = r && r.plan && r.plan.topic ? r.plan.topic : "";
    const html = `<div class="card" id="offplan" style="border:2px solid var(--bad)"><h2 style="margin-top:0">⚠️ Lesson different from the weekly plan?</h2><p class="small mut">${planned ? `The weekly plan says: <b${dir(planned)}>${esc(planned.slice(0, 160))}</b>. ` : ""}If he is teaching something else, turn this visit into a warning. Today's task then counts as done by the warning, and you can visit him again another day.</p>
      <label class="f" for="offwhat">What he is teaching instead (optional)</label><input id="offwhat" placeholder="e.g. a revision sheet from another unit">
      <div class="btns"><button class="btn" data-act="v2warn" style="background:var(--bad)">${st._v2w ? "Tap again to switch to a warning" : "Switch to a warning"}</button></div></div>`;
    const anchor = V.step === 0 ? (document.getElementById("lescard") || document.getElementById("lessonbox")) : view.querySelector(".btns");
    if (anchor) anchor.insertAdjacentHTML(V.step === 0 ? "afterend" : "beforebegin", html);
  }
};
/* 5: visit → warning */
const REASON_OFF = { en: "Lesson on the board not aligned with the weekly plan", ar: "عدم التوافق بين الدرس المعروض على السبورة والخطة الأسبوعية" };
function visitToWarning(what) {
  const V = st.V; const t = teacherOf(V); const ar = /arab/i.test(t.lang || "");
  const r = st.lesson[lessonKey(V)]; const planned = r && r.plan && r.plan.topic ? r.plan.topic : "";
  if (st.school !== V.school) { st.school = V.school; header(); }
  newNotice(V.teacher, "warning");
  const N = st.N; N.reasons = [REASON_OFF[ar ? "ar" : "en"]];
  N.note = ar ? [planned ? `الدرس المقرر في الخطة الأسبوعية: ${planned}.` : "", what ? `الدرس المقدَّم في الحصة: ${what}.` : "", `(${V.grade || ""} ${V.period || ""} – ${V.date})`].filter(Boolean).join(" ")
    : [planned ? `Lesson in the weekly plan: ${planned}.` : "", what ? `Lesson taught: ${what}.` : "", `(${V.grade || ""} ${V.period || ""}, ${nice(V.date)})`].filter(Boolean).join(" ");
  N.fromVisit = { school: V.school, date: V.date, teacher: V.teacher }; N.back = "home"; noticeText(N); render();
}
const _recordNotice22 = recordNotice;
recordNotice = async function (N, via) {
  await _recordNotice22(N, via);
  if (N.done.track && N.fromVisit && !N.fromVisit.marked) {
    N.fromVisit.marked = true; const F = N.fromVisit; const p = (st.plan || {})[F.school];
    const r = p && p.planned && p.planned.find(x => x.teacher === F.teacher && x.date === F.date && x.type === "Class visit");
    if (r) { st.doneLoc[tKey(F.school, r)] = true; st.taskNote[tKey(F.school, r)] = "warning"; r.status = "Warning"; }
    api("planMark", { school: F.school, date: F.date, teacher: F.teacher, type: "Class visit", done: true, status: "Warning" }).catch(() => { });
    if (st.V && st.V.teacher === F.teacher && st.V.date === F.date) { st.V = null; save(); }
    st.msg.ntrack = (st.msg.ntrack || "") + " Today's visit task is marked done by this warning.";
  }
};
/* 2: never lose a visit, walkthrough or follow-up in progress */
const started = o => !!o && !(o.done && o.done.tracker) && (o.step > 0 || Object.keys((o.data || {}).ratings || {}).length > 0 || (o.items || []).some(i => i.st) || !!o.startedAt && o.kind === "follow");
function toast(msg) { let el = document.getElementById("toast9"); if (!el) { el = document.createElement("div"); el.id = "toast9"; el.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:99;background:var(--ink);color:var(--bg);padding:12px 14px;border-radius:14px;font-size:14px;box-shadow:0 6px 20px #0004"; document.body.appendChild(el); } el.textContent = msg; el.style.display = "block"; clearTimeout(el._t); el._t = setTimeout(() => el.style.display = "none", 4500); }
function resumeDraft(kind) { const o = kind === "visit" ? st.V : kind === "walk" ? st.W : st.F; if (!o) return false; if (o.school !== st.school) { st.school = o.school; header(); } st.view = kind; render(); window.scrollTo(0, 0); return true; }
const guard = (kind, fn) => function (...a) {
  const name = kind === "follow" ? a[1] : a[0]; const o = kind === "visit" ? st.V : kind === "walk" ? st.W : st.F;
  if (started(o)) { resumeDraft(kind); toast(o.teacher === name ? `Your ${kind === "follow" ? "follow-up" : kind === "walk" ? "walkthrough" : "visit"} with ${o.teacher} is still open — carry on where you stopped.` : `You have an unfinished ${kind === "follow" ? "follow-up" : kind === "walk" ? "walkthrough" : "visit"} with ${o.teacher}. Finish it or tap ✕ Close first.`); return; }
  return fn.apply(this, a);
};
newVisit = guard("visit", newVisit); newWalk = guard("walk", newWalk); newFollow = guard("follow", newFollow);
const saveAll = () => { try { save(); save21(); } catch (e) { } };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveAll(); });
window.addEventListener("pagehide", saveAll);
setInterval(() => { if (["visit", "walk", "follow"].includes(st.view)) saveAll(); }, 15000);
/* back button: stays in the app; inside a visit it keeps the visit open */
try { history.replaceState({ n: 0 }, ""); history.pushState({ n: 1 }, ""); } catch (e) { }
window.addEventListener("popstate", () => {
  if (st.view === "home") return;   // a second Back on Home closes Nabd as usual
  try { history.pushState({ n: 1 }, ""); } catch (e) { }
  const o = st.view === "visit" ? st.V : st.view === "walk" ? st.W : st.view === "follow" ? st.F : null;
  if (o && !(o.done && o.done.tracker)) { saveAll(); toast("Saved. Your " + (st.view === "follow" ? "follow-up" : st.view === "walk" ? "walkthrough" : "visit") + " stays open — tap ✕ Close when you really want to leave it."); return; }
  st.view = "home"; render(); window.scrollTo(0, 0);
});
const _boot22 = boot;
boot = function () {
  _boot22();
  if (!ready()) return;
  const kind = started(st.F) ? "follow" : started(st.V) ? "visit" : started(st.W) ? "walk" : null;
  if (kind && st.view !== "meeting") { resumeDraft(kind); setTimeout(() => toast("Welcome back — your " + (kind === "follow" ? "follow-up" : kind === "walk" ? "walkthrough" : "visit") + " was saved. Carry on where you stopped."), 800); }
};
view.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  if (b.dataset.act === "v2warn") { if (!st._v2w) { st._v2w = 1; b.textContent = "Tap again to switch to a warning"; setTimeout(() => { st._v2w = 0; }, 6000); return; } st._v2w = 0; visitToWarning(($("#offwhat") || {}).value || ""); }
});


/* ---------- update 23: tomorrow's tasks, coordinator badge and summaries, teacher's day, back-after-absence email ---------- */
const nextSD = from => { let s = addDays(from || todayIso(), 1); for (let i = 0; i < 40; i++) { if (isSchoolDay(s)) return s; s = addDays(s, 1); } return s; };
const isArL = t => /arab/i.test((t && t.lang) || "Arabic");
function coordMap(k) { const m = {}; Object.entries(((st.data[k] || {}).coords) || {}).forEach(([dp, n]) => { if (n) (m[n] = m[n] || []).push(dp); }); return m; }
const cobadge = depts => `<span class="cob" title="Coordinator · ${esc(depts.join(", "))}">⭐ Coordinator</span>`;

/* 1. tomorrow's tasks on the home screen from 6 pm */
st.tomP = {};
function tomCard() {
  if (new Date().getHours() < 18) return "";
  const date = nextSD(); const k = schoolOfDay(new Date(date + "T12:00:00")); if (!k) return "";
  const key = k + "|" + date; const p = st.tomP[key];
  if (p === undefined) { st.tomP[key] = null; api("visitPlan", { school: k, date }).then(r => { st.tomP[key] = r; if (st.view === "home") render(); }).catch(e => { st.tomP[key] = { error: oldApi(e) }; if (st.view === "home") render(); }); }
  const head = `<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🌙 Tomorrow's tasks</h2><span class="tag">${esc(WDL[dayOf(date)])} · ${esc(SCHOOLS[k].short)}</span></div><p class="small mut" style="margin:4px 0 8px">${esc(nice(date))}${date !== addDays(todayIso(), 1) ? " · next school day" : ""}</p>`;
  const item = (ic, b, sub) => `<div class="item" style="cursor:default"><div style="min-width:0"><b>${ic} ${b}</b>${sub ? `<div class="small mut">${sub}</div>` : ""}</div></div>`;
  let body = "";
  if (!p) body = `<p class="small mut">Reading tomorrow's plan…</p>`;
  else if (p.error) body = `<p class="status err">${esc(p.error)}</p>`;
  else if (p.off) body = `<p class="mut">No class visits: ${esc(p.off.en || "")}.</p>`;
  else {
    const rows = [item("🗓️", "Teacher attendance · " + esc(SCHOOLS[k].short), "First thing in the morning")];
    (p.planned || []).forEach(r => rows.push(item(isFollowT(r.type) ? FU_ICON : "🏫", `${isFollowT(r.type) ? "Follow-up" : "Visit"}: <span${dir(r.teacher)}>${esc(r.teacher)}</span>`, `P${esc(r.period)} · ${esc(String(r.time).replace(/\s/g, ""))} · ${esc(r.cls)}`)));
    const pn = (p.planned || []).map(r => r.teacher);
    (p.followups || []).filter(f => !pn.includes(f.teacher)).forEach(f => rows.push(item(FU_ICON, `Follow-up due: <span${dir(f.teacher)}>${esc(f.teacher)}</span>`, "Due since " + esc(nice(f.date)))));
    if (!(p.planned || []).length) (p.items || []).slice(0, 3).forEach(i => rows.push(item("💡", `Suggested visit: <span${dir(i.teacher)}>${esc(i.teacher)}</span>`, `P${esc(i.lesson.period)} · ${esc(String(i.lesson.time).replace(/\s/g, ""))} · ${esc(i.lesson.cls)} · ${esc((i.why || []).join(", "))}`)));
    body = rows.join("") + (k !== st.school ? `<div class="btns"><button class="btn alt" data-act="tomgo" data-k="${k}">Open ${esc(SCHOOLS[k].short)}</button></div>` : "");
  }
  return `<div class="card" id="tomcard" style="border:2px solid var(--t5i)">${head}${body}</div>`;
}

/* 3. the teacher's day in his profile */
st.tday = {}; st.tdWhich = "today";
function tdayCard(d, t) {
  const date = st.tdWhich === "next" ? nextSD() : todayIso(); const key = st.school + "|" + t.name + "|" + date; const R = st.tday[key];
  if (R === undefined) { st.tday[key] = null; api("teacherDay", { school: st.school, teacher: t.name, date }).then(r => { st.tday[key] = r; if (st.view === "profile" && st.teacher === t.name) render(); }).catch(e => { st.tday[key] = { error: oldApi(e) }; if (st.view === "profile") render(); }); }
  const chips = `<div class="chips" style="margin:6px 0"><button class="chip" data-act="tdw" data-v="today" aria-pressed="${st.tdWhich !== "next"}">Today</button><button class="chip" data-act="tdw" data-v="next" aria-pressed="${st.tdWhich === "next"}">Next school day</button></div>`;
  let body = "";
  if (!isSchoolDay(date)) body = `<p class="mut">No school on ${esc(nice(date))}.</p>`;
  else if (!R) body = `<p class="small mut">Reading his timetable and weekly plan…</p>`;
  else if (R.error) body = `<p class="status err">${esc(R.error)}</p>`;
  else {
    const today = date === todayIso(); const nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const mine = [];
    if (R.absent) mine.push(`<div class="status err">🚫 Recorded absent (${esc(R.absent.excuse)})${/^(Partial|Late)/.test(R.absent.status || "") ? " · " + esc(R.absent.status) : ""}</div>`);
    (R.plan || []).forEach(p => { const fu = isFollowT(p.type); mine.push(`<div class="item" style="cursor:default"><div><b>${fu ? FU_ICON + " Follow-up" : "🏫 Class visit"} (your plan)</b><div class="small mut">P${esc(p.period)} · ${esc(String(p.time).replace(/\s/g, ""))} · ${esc(p.cls)} · ${esc(p.status)}</div></div>${today && p.status !== "Done" ? `<button class="chip" data-act="${fu ? "startfollow" : "startvisit"}" data-k="${st.school}" data-t="${esc(t.name)}">Start</button>` : ""}</div>`); });
    if (!(R.plan || []).some(p => isFollowT(p.type))) (R.fus || []).forEach(f => mine.push(`<div class="item" style="cursor:default"><div><b>${FU_ICON} Follow-up due</b><div class="small mut">Since ${esc(nice(f.date))}${f.goal ? " · " + esc(f.goal) : ""}</div></div>${today ? `<button class="chip" data-act="startfollow" data-k="${st.school}" data-t="${esc(t.name)}">Start</button>` : ""}</div>`));
    (R.peers || []).forEach(p => mine.push(`<div class="item" style="cursor:default"><div><b>🤝 Peer visit · ${p.role === "host" ? "hosts " + esc(p.visitor) : "visits " + esc(p.host)}</b><div class="small mut">P${esc(p.period)} · ${esc(p.time)} · ${esc(p.cls)}${p.areas ? " · " + esc(p.areas) : ""}</div></div></div>`));
    (R.pending || []).forEach(p => mine.push(`<div class="item" style="cursor:default"><div><b>⏳ Owes a cover plan</b><div class="small mut">For his absence on ${esc(nice(p.date))} · no reply yet</div></div></div>`));
    const les = (R.lessons || []).map(l => { const r = rangeOf(l); const cur = today && r && r[0] <= nowM && nowM < r[1]; const past = today && r && r[1] <= nowM;
      return `<div class="item" style="cursor:default;${past ? "opacity:.55" : ""}${cur ? "border-inline-start:4px solid var(--ok);padding-inline-start:8px" : ""}"><div style="min-width:0"><b>P${esc(l.period)} · ${esc(String(l.time).replace(/\s/g, ""))} · ${esc(l.cls)}${cur ? " · now" : ""}</b><div class="small mut"${dir(l.topic || l.subject)}>${esc(l.subject)}${l.topic ? " — " + esc(l.topic) + (l.page ? " (" + esc(l.page) + ")" : "") : ""}</div></div></div>`; }).join("");
    body = (mine.length ? `<h3 style="margin:8px 0 4px">Tasks</h3>${mine.join("")}` : `<p class="small mut">No visits, follow-ups, peer visits or replies due.</p>`) +
      `<h3 style="margin:10px 0 4px">His lessons (${(R.lessons || []).length})</h3>${les || `<p class="small mut">No lessons in the timetable.</p>`}` +
      `<div class="btns"><button class="btn alt" data-act="tdwa" data-t="${esc(t.name)}" data-d="${date}">📤 Send him his day on WhatsApp</button></div>`;
  }
  return `<div class="card" id="tdcard"><h2 style="margin:0">📋 His day · ${esc(nice(date))}</h2>${chips}${body}</div>`;
}
function tdayText(t, R) {
  const ar = isArL(t); const nm = ar ? t.name : (t.en || t.name); const day = ar ? ({ Sun: "الأحد", Mon: "الاثنين", Tue: "الثلاثاء", Wed: "الأربعاء", Thu: "الخميس" }[dayOf(R.date)] || "") : WDL[dayOf(R.date)];
  const L = [ar ? `الأستاذ الفاضل/ ${nm}، السلام عليكم ورحمة الله وبركاته` : `Dear Mr. ${nm},`, ar ? `مهامكم يوم ${day} ${R.date}:` : `Your tasks for ${day} ${R.date}:`];
  if ((R.lessons || []).length) { L.push(ar ? "📚 حصصكم:" : "📚 Your lessons:"); R.lessons.forEach(l => L.push(`• ${ar ? "الحصة" : "P"}${l.period} (${String(l.time).replace(/\s/g, "")}) · ${l.cls} · ${l.subject}${l.topic ? " – " + l.topic : ""}`)); }
  (R.peers || []).forEach(p => L.push(p.role === "host" ? (ar ? `🤝 تستقبلون الزميل ${p.visitor} في الحصة ${p.period} (${p.cls})${p.areas ? " – للاطلاع على: " + p.areas : ""}` : `🤝 Your colleague ${p.visitor} visits your lesson, P${p.period} (${p.cls})${p.areas ? " – to see: " + p.areas : ""}`) : (ar ? `🤝 حضور حصة الزميل ${p.host} في الحصة ${p.period} (${p.cls})${p.areas ? " – ركّزوا على: " + p.areas : ""}` : `🤝 Visit ${p.host}'s lesson, P${p.period} (${p.cls})${p.areas ? " – focus on: " + p.areas : ""}`)));
  (R.pending || []).forEach(p => L.push(ar ? `⏳ نرجو إرسال خطة تعويض حصص غياب يوم ${p.date} (بالرد على البريد المرسل).` : `⏳ Please send your cover plan for your absence on ${p.date} (reply to my email).`));
  L.push(ar ? "مع التحية،\n" + OBS.ar : "Kind regards,\n" + OBS.name + " – " + OBS.role);
  return L.join("\n");
}

/* 5. back after a recorded absence */
st.AR = null;
function retBox(t, sv, A) {
  if (!sv || !sv.emailed) return "";
  const done = /^(Partial|Late)/.test(sv.status || "");
  if (done) return `<p class="small" style="margin:4px 0 0;color:var(--ok)">↩ ${esc(sv.status)}</p>`;
  const R = st.AR && st.AR.t === t.name && st.AR.date === A.date ? st.AR : null;
  if (!R) return `<button class="chip" data-act="arstart" data-t="${esc(t.name)}" style="margin-top:6px">↩ He came in later – send a follow-up email</button>`;
  const d = st.data[A.k]; const les = (d.tt || []).filter(x => x.teacher === t.name && x.day === dayOf(A.date)).sort((a, b) => +a.period - +b.period);
  return `<div class="card" style="margin-top:8px;border:2px solid var(--ok)"><b class="small">When did he arrive?</b><div class="chips" style="margin-top:6px">
    <button class="chip" data-act="arfrom" data-v="0" aria-pressed="${R.from === 0}">Before his first lesson · missed none</button>
    ${les.slice(1).map(l => `<button class="chip" data-act="arfrom" data-v="${esc(l.period)}" aria-pressed="${R.from === +l.period}">From P${esc(l.period)} · ${esc(String(l.time).replace(/\s/g, ""))} · missed ${les.filter(x => +x.period < +l.period).length}</button>`).join("")}</div>
    ${R.from == null ? "" : R.prev ? `<p class="small mut" style="margin:8px 0 4px">To ${esc(R.prev.to || "— no email address —")} · <b>${esc(R.prev.subject)}</b></p><div class="repv" style="background:var(--bg);border-radius:12px;max-height:320px;overflow:auto">${R.prev.html}</div>
      <div class="btns"><button class="btn green" data-act="arsend">Send the follow-up email</button><button class="btn alt" data-act="arx">Cancel</button></div>` : `<p class="small mut">Preparing the email…</p>`}${msgBox("ar")}</div>`;
}

/* 6 + badge styles */
document.head.insertAdjacentHTML("beforeend", `<style>.seg{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}.seg button{flex:1 1 auto!important;width:100%;justify-content:center}
.cob{display:inline-block;font-size:11px;font-weight:700;background:#fff1c2;color:#6b4e00;border-radius:999px;padding:2px 8px;margin-inline-start:6px;vertical-align:middle;white-space:nowrap}</style>`);

const _homeExtras23 = homeExtras;
homeExtras = function () {
  _homeExtras23();
  if (!document.getElementById("tomcard")) { const c = tomCard(); if (c) { const a = document.getElementById("taskcard") || view.querySelector(".kpis"); if (a) a.insertAdjacentHTML("beforebegin", c); else view.insertAdjacentHTML("afterbegin", c); } }
};
const _coordCard23 = coordCard;
coordCard = function (V) {
  const d = st.data[V.school]; const dept = deptOf(V.subject || teacherOf(V).subject); const c = (d.coords || {})[dept];
  if (!c) return `<div class="card" id="cocard"><span class="small">⚠️ No ${esc(dept)} coordinator is set at ${esc(SCHOOLS[V.school].short)}, so no summary can be sent. </span><button class="chip" data-act="gotab" data-v="coords">Set the coordinator</button></div>`;
  return _coordCard23(V).replace("Coordinator summary to", "Summary goes to the coordinator").replace(/\(([^)]*)\)<\/span>/, "($1) · sent automatically when you save</span>");
};
const _afterRender23 = afterRender;
afterRender = function () {
  _afterRender23();
  const cm = coordMap(st.school);
  if (Object.keys(cm).length) view.querySelectorAll("b, h1").forEach(el => { if (el.querySelector(".cob")) return; const n = el.textContent.trim(); if (cm[n]) el.insertAdjacentHTML("beforeend", cobadge(cm[n])); });
  if (st.view === "profile" && !document.getElementById("tdcard")) { const d = st.data[st.school]; const t = d && d.teachers.find(x => x.name === st.teacher); const k = view.querySelector(".kpis"); if (t && k) k.insertAdjacentHTML("afterend", tdayCard(d, t)); }
  if (st.view === "coords" && !document.getElementById("conone")) {
    const d = st.data[st.school]; if (d && d.teachers) { const depts = [...new Set(d.teachers.map(t => deptOf(t.subject)))]; const miss = depts.filter(dp => !(d.coords || {})[dp]);
      const c = view.querySelector(".card"); if (c) c.insertAdjacentHTML("afterbegin", `<div id="conone" class="status ${miss.length ? "err" : "ok"}" style="margin-bottom:8px">${miss.length ? `⚠️ No coordinator yet for: ${miss.map(esc).join(", ")}. Visits in these departments can't send a summary.` : "✓ Every department has a coordinator. Each class visit, walkthrough and follow-up sends him a summary automatically when you save it."}</div>`); }
  }
};
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; const a = b.dataset.act;
  try {
    if (a === "tomgo") { st.school = b.dataset.k; header(); st.view = "home"; render(); }
    else if (a === "tdw") { st.tdWhich = b.dataset.v; render(); }
    else if (a === "tdwa") { const d = st.data[st.school]; const t = d.teachers.find(x => x.name === b.dataset.t); const R = st.tday[st.school + "|" + t.name + "|" + b.dataset.d]; if (!R || R.error) return;
      window.open("https://wa.me/" + (waNumber(t.mobile) || "") + "?text=" + encodeURIComponent(tdayText(t, R)), "_blank"); }
    else if (a === "arstart") { st.AR = { t: b.dataset.t, date: st.AT.date, from: null, prev: null }; st.msg.ar = ""; render(); }
    else if (a === "arx") { st.AR = null; render(); }
    else if (a === "arfrom") { const R = st.AR; R.from = +b.dataset.v; R.prev = null; render();
      const P = await api("absReturn", { school: st.AT.k, date: R.date, teacher: R.t, from: R.from, dryRun: true }); if (st.AR === R) { R.prev = P; render(); } }
    else if (a === "arsend") { const R = st.AR; b.disabled = true; st.msg.ar = "Sending…"; st.msg.arErr = 0; render();
      const r = await api("absReturn", { school: st.AT.k, date: R.date, teacher: R.t, from: R.from }); const d = st.data[st.AT.k]; d.att = parseAtt(r); st.AT = null; st.AR = null;
      st.msg.att = `Follow-up email sent to ${r.sentTo}${r.missed ? ` – he is asked how he will cover the ${r.missed} lesson${r.missed > 1 ? "s" : ""} he missed.` : " – no cover plan needed."}`; st.msg.attErr = 0; render(); }
  } catch (x) { if (/^ar/.test(a)) { st.msg.ar = oldApi(x); st.msg.arErr = 1; } else { st.msg.att = oldApi(x); st.msg.attErr = 1; } render(); }
});


/* ---------- update 24: server version check, SSE department, sweep reminder, academic calendar, faster "His day", Academic Director profile ---------- */
const APP_VER = 25;
DEPTS.unshift(["Social Studies (English)", "الدراسات الاجتماعية (إنجليزي)", /\bsse\b|social\s*studies\s*(e\b|\(?\s*english|[–-]\s*english)/i]);
const SWEEP_DAY = { amjad: "Tue", nahda: "Thu" };
/* MSC academic calendar 2026–2027 (dates as printed in the calendar) */
const ACAD = [
  ["2026-12-19", "2026-12-23", "m", "أسبوع المراجعة وخطط التحسين + تسليم تقارير تحليل الاختبارات المعيارية الثانية", "Review & improvement-plans week + benchmark 2 analysis reports due"],
  ["2026-12-26", "2027-01-07", "x", "الاختبارات النهائية للفصل الأول – جميع المراحل", "First-semester final exams – all stages"],
  ["2027-01-06", "2027-01-06", "e", "فطور الموظفين وتكريم المتميزين", "Staff breakfast & recognition of outstanding staff"],
  ["2027-01-07", "2027-01-07", "m", "تسليم تقارير درجات الطلاب للفصل الأول والتقرير الختامي للأنشطة", "First-semester grade reports & final activities report due"],
  ["2027-01-10", "2027-01-14", "h", "إجازة منتصف العام", "Mid-year break"],
  ["2027-01-17", "2027-01-17", "m", "العودة للمدرسة – بداية الفصل الدراسي الثاني", "Back to school – second semester starts"],
  ["2027-01-19", "2027-01-19", "e", "ذكرى البيعة", "Pledge of Allegiance anniversary"],
  ["2027-01-20", "2027-01-20", "e", "تكريم متفوقي الفصل الأول", "Honouring first-semester top students"],
  ["2027-01-24", "2027-01-24", "e", "اليوم العالمي للتعليم", "International Day of Education"],
  ["2027-01-31", "2027-02-04", "x", "نافس 3 (ثالث وسادس ابتدائي، ثالث متوسط) + برنامج التهيئة الرمضاني", "NAFS 3 (Gr 3, 6, 9) + Ramadan readiness programme"],
  ["2027-02-08", "2027-02-08", "e", "بداية شهر رمضان المبارك", "Ramadan begins"],
  ["2027-02-11", "2027-02-11", "m", "تحليل نتائج الاختبار المعياري الثالث (نافس)", "NAFS benchmark 3 results analysis"],
  ["2027-02-14", "2027-02-18", "x", "بداية الفترة التقويمية الأولى – كويز 1 + التقويم المستمر", "First assessment period – Quiz 1 + continuous assessment"],
  ["2027-02-21", "2027-02-22", "h", "إجازة يوم التأسيس", "Founding Day holiday"],
  ["2027-02-25", "2027-02-25", "m", "إرسال تقارير كويز 1", "Quiz 1 reports due"],
  ["2027-02-28", "2027-03-11", "h", "إجازة عيد الفطر المبارك", "Eid Al-Fitr break"],
  ["2027-03-14", "2027-03-14", "e", "العودة والمعايدة – يوم العلم السعودي", "Back after Eid – Saudi Flag Day"],
  ["2027-03-16", "2027-03-16", "e", "اليوم العالمي للرياضيات", "International Day of Mathematics"],
  ["2027-03-21", "2027-03-21", "e", "اليوم العالمي للسعادة", "International Day of Happiness"],
  ["2027-03-23", "2027-03-23", "x", "محاكي نافس – ثالث متوسط", "NAFS mock – Grade 9"],
  ["2027-03-29", "2027-03-29", "x", "محاكي نافس – ثالث وسادس ابتدائي + يوم السعودية الخضراء", "NAFS mock – Grades 3 & 6 + Saudi Green Day"],
  ["2027-04-04", "2027-04-04", "x", "بداية اختبارات منتصف الفصل الدراسي الثاني", "Second-semester mid-term exams begin"],
  ["2027-04-08", "2027-04-08", "m", "تقرير تحليل نتائج المحاكي لنافس", "NAFS mock results analysis report"],
  ["2027-04-20", "2027-04-20", "x", "محاكي التحصيلي – ثاني عشر", "Tahsili mock – Grade 12"],
  ["2027-04-25", "2027-04-25", "x", "بدء كويز 2 – الفصل الثاني", "Quiz 2 begins – second semester"],
  ["2027-05-04", "2027-05-06", "e", "حفل ختام الأنشطة وحفلات التخرج", "End-of-year activities & graduation ceremonies"],
  ["2027-05-09", "2027-05-20", "h", "إجازة عيد الأضحى", "Eid Al-Adha break"],
  ["2027-06-06", "2027-06-10", "m", "أسبوع المراجعة وخطط التحسين", "Review & improvement-plans week"],
  ["2027-06-13", "2027-06-24", "x", "الاختبارات النهائية للفصل الثاني", "Second-semester final exams"],
  ["2027-06-24", "2027-06-24", "m", "اعتماد النتائج واستخراج نتائج الثانوية وبداية الإجازة الصيفية", "Results approved – summer break starts"]
];
const ACOL = { x: ["#e6f4ea", "#1e7b3a", "📝"], m: ["#e5f0f3", "#0f5c63", "📌"], e: ["#eef6fb", "#2a6f97", "🎉"], h: ["#eceff3", "#52606d", "🏖️"] };
function eventsAhead(days) { const t = todayIso(), end = addDays(t, days); return ACAD.filter(e => e[1] >= t && e[0] <= end); }
function inDays(isoD) { const n = Math.round((new Date(isoD + "T12:00:00") - new Date(todayIso() + "T12:00:00")) / 864e5); return n <= 0 ? "now" : n === 1 ? "tomorrow" : "in " + n + " days"; }
function eventsCard() {
  const ev = eventsAhead(14); if (!ev.length) return "";
  return `<div class="card" id="evcard"><h2 style="margin-top:0">📅 Academic calendar · coming up</h2>${ev.map(e => { const c = ACOL[e[2]]; const on = e[0] <= todayIso();
    return `<div class="item" style="cursor:default;background:${c[0]};border-radius:12px;padding:8px 10px;margin-bottom:6px"><div style="min-width:0"><b dir="rtl" style="color:${c[1]}">${c[2]} ${esc(e[3])}</b><div class="small mut">${esc(e[4])} · ${esc(nice(e[0]))}${e[1] !== e[0] ? " – " + esc(nice(e[1])) : ""}</div></div><span class="tag" style="color:${c[1]}">${on ? "now" : inDays(e[0])}</span></div>`; }).join("")}</div>`;
}

/* server version + sweep status for each school */
st.srvOld = false;
async function status24(k) {
  try { const X = await api("status24", { school: k }); st.srvVer = X.ver; st.srvOld = X.ver < APP_VER; const d = st.data[k]; if (d) { d.sweep = X.sweep || {}; d.curW = X.current; d.coords = Object.assign({}, d.coords || {}, X.coords || {}); } if (st.school === k) render(); }
  catch (e) { if (/Unknown action/i.test(errText(e))) { st.srvOld = true; render(); } }
}
const _loadSchool24 = loadSchool;
loadSchool = async function (k) { const r = await _loadSchool24(k); status24(k); return r; };
function coordFromDone(V, done) {
  const m = done.find(x => /^Coordinator summary/i.test(x)) || done.find(x => /^No coordinator set|No email address for the coordinator/i.test(x)); if (!m) return;
  V.done = V.done || {}; if (/→/.test(m)) { V.done.coord = true; st.msg.coord = "✓ Summary sent to the coordinator " + m.split("→")[1].trim() + "."; st.msg.coordErr = 0; }
  else if (/already sent/i.test(m)) { V.done.coord = true; st.msg.coord = "✓ " + m + "."; st.msg.coordErr = 0; }
  else { st.msg.coord = m + "."; st.msg.coordErr = 1; }
}
const _coordNotify24 = coordNotify;
coordNotify = async function (V) { if (V.done && V.done.coord) return; if (st.srvOld) { st.msg.coord = "Coordinator summary not sent: your Apps Script is on an older version (see the red note at the top)."; st.msg.coordErr = 1; return; } return _coordNotify24(V); };

/* weekly sweep task + 12:30 reminder */
const sweepDue = k => { const d = st.data[k]; if (!d || !d.sweep || !d.curW) return null; return !d.sweep[d.curW]; };
function sweepItem() {
  const k = st.school; const t = todayIso(); const wd = dayOf(t); if (!isSchoolDay(t)) return "";
  const order = ["Sun", "Mon", "Tue", "Wed", "Thu"]; if (order.indexOf(wd) < order.indexOf(SWEEP_DAY[k])) return "";
  const due = sweepDue(k); if (due == null) return ""; const late = new Date().getHours() * 60 + new Date().getMinutes() >= 750;
  return due ? `<div class="item" id="swtask" style="cursor:default;${late ? "border:2px solid var(--warn);border-radius:12px;padding:8px" : ""}"><div><b>🧹 Weekly sweep · ${esc(SCHOOLS[k].short)}</b><div class="small mut">${wd === SWEEP_DAY[k] ? "Today at 12:30" : "Was due " + WDL[SWEEP_DAY[k]] + " 12:30"} · before the 2 pm weekly report</div></div><button class="chip" data-act="gosweep">Open Sweep</button></div>`
    : `<div class="item" id="swtask" style="cursor:default;opacity:.7"><div><b style="text-decoration:line-through">🧹 Weekly sweep · ${esc(SCHOOLS[k].short)}</b><div class="small mut">Saved for ${esc(st.data[k].curW)}</div></div><span class="tag" style="color:var(--ok)">Done ✓</span></div>`;
}
setInterval(() => { try { const k = Object.keys(SWEEP_DAY).find(x => SWEEP_DAY[x] === dayOf(todayIso())); if (!k || !isSchoolDay(todayIso())) return; const n = new Date(); if (n.getHours() * 60 + n.getMinutes() < 750 || !sweepDue(k)) return;
  const key = "nabd.swn." + todayIso() + k; if (localStorage.getItem(key)) return; localStorage.setItem(key, "1");
  if (window.Notification && Notification.permission === "granted") new Notification("Nabd · weekly sweep", { body: "12:30 – time for this week's sweep at " + SCHOOLS[k].short + "." });
  if (st.view === "home") render(); } catch (e) { } }, 60000);

/* "His day": lessons show at once from the timetable; the weekly-plan topics fill in after; finished items are crossed out */
tdayCard = function (d, t) {
  const date = st.tdWhich === "next" ? nextSD() : todayIso(); const key = st.school + "|" + t.name + "|" + date; const R = st.tday[key];
  if (R === undefined && isSchoolDay(date)) { st.tday[key] = null; api("teacherDay", { school: st.school, teacher: t.name, date }).then(r => { st.tday[key] = r; if (st.view === "profile" && st.teacher === t.name) render(); }).catch(e => { st.tday[key] = { error: oldApi(e) }; if (st.view === "profile") render(); }); }
  const chips = `<div class="chips" style="margin:6px 0"><button class="chip" data-act="tdw" data-v="today" aria-pressed="${st.tdWhich !== "next"}">Today</button><button class="chip" data-act="tdw" data-v="next" aria-pressed="${st.tdWhich === "next"}">Next school day</button></div>`;
  if (!isSchoolDay(date)) return `<div class="card" id="tdcard"><h2 style="margin:0">📋 His day · ${esc(nice(date))}</h2>${chips}<p class="mut">No school on this day.</p></div>`;
  const today = date === todayIso(); const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const ttl = (d.tt || []).filter(x => x.teacher === t.name && x.day === dayOf(date)).sort((a, b) => +a.period - +b.period);
  const srv = R && !R.error ? R : null; const topic = l => { const m = srv && (srv.lessons || []).find(x => String(x.period) === String(l.period)); return m ? m : null; };
  const strike = (done, html) => done ? `<span style="text-decoration:line-through;opacity:.6">${html}</span> <span style="color:var(--ok)">✓</span>` : html;
  const items = [];
  if (srv && srv.absent) items.push(`<div class="status err">🚫 Recorded absent (${esc(srv.absent.excuse)})${/^(Partial|Late)/.test(srv.absent.status || "") ? " · " + esc(srv.absent.status) : ""}</div>`);
  (srv ? srv.plan || [] : []).forEach(p => { const fu = isFollowT(p.type); const done = /done|warning/i.test(p.status);
    items.push(`<div class="item" style="cursor:default"><div><b>${strike(done, (fu ? FU_ICON + " Follow-up" : "🏫 Class visit") + " (your plan)")}</b><div class="small mut">P${esc(p.period)} · ${esc(String(p.time).replace(/\s/g, ""))} · ${esc(p.cls)} · ${esc(p.status)}</div></div>${today && !done ? `<button class="chip" data-act="${fu ? "startfollow" : "startvisit"}" data-k="${st.school}" data-t="${esc(t.name)}">Start</button>` : ""}</div>`); });
  const fus = (st.visits || []).filter(v => v.kind !== "meeting" && v.school === st.school && v.teacher === t.name && v.followUp && v.followUp <= date && !v.followDone);
  if (!(srv && (srv.plan || []).some(p => isFollowT(p.type)))) fus.forEach(f => items.push(`<div class="item" style="cursor:default"><div><b>${FU_ICON} Follow-up due</b><div class="small mut">Since ${esc(nice(f.followUp))}</div></div>${today ? `<button class="chip" data-act="startfollow" data-k="${st.school}" data-t="${esc(t.name)}">Start</button>` : ""}</div>`));
  (srv ? srv.peers || [] : []).forEach(p => { const r = rangeOf(p); const done = /done/i.test(p.status || "") || (today && r && r[1] <= nowM) || date < todayIso();
    items.push(`<div class="item" style="cursor:default"><div><b>${strike(done, "🤝 Peer visit · " + (p.role === "host" ? "hosts " + esc(p.visitor) : "visits " + esc(p.host)))}</b><div class="small mut">P${esc(p.period)} · ${esc(p.time)} · ${esc(p.cls)}${p.areas ? " · " + esc(p.areas) : ""}</div></div></div>`); });
  (srv ? srv.pending || [] : []).forEach(p => items.push(`<div class="item" style="cursor:default"><div><b>⏳ Owes a cover plan</b><div class="small mut">For his absence on ${esc(nice(p.date))} · no reply yet</div></div></div>`));
  (srv ? srv.replied || [] : []).forEach(p => items.push(`<div class="item" style="cursor:default"><div><b>${strike(true, "Cover plan for " + esc(nice(p.date)))}</b><div class="small mut">Replied ${esc(p.at)}</div></div></div>`));
  const les = ttl.map(l => { const r = rangeOf(l); const cur = today && r && r[0] <= nowM && nowM < r[1]; const past = (today && r && r[1] <= nowM) || date < todayIso(); const tp = topic(l);
    return `<div class="item" style="cursor:default;${cur ? "border-inline-start:4px solid var(--ok);padding-inline-start:8px" : ""}"><div style="min-width:0"><b>${strike(past, `P${esc(l.period)} · ${esc(String(l.time).replace(/\s/g, ""))} · ${esc(l.cls)}`)}${cur ? " · now" : ""}</b><div class="small mut"${dir((tp && tp.topic) || l.subject)}>${esc(l.subject)}${tp && tp.topic ? " — " + esc(tp.topic) + (tp.page ? " (" + esc(tp.page) + ")" : "") : !R ? " · reading the weekly plan…" : ""}</div></div></div>`; }).join("");
  const body = (R && R.error ? `<div class="status err">${esc(R.error)}</div>` : "") +
    (items.length ? `<h3 style="margin:8px 0 4px">Tasks</h3>${items.join("")}` : R ? `<p class="small mut">No visits, follow-ups, peer visits or replies due.</p>` : "") +
    `<h3 style="margin:10px 0 4px">His lessons (${ttl.length})</h3>${les || `<p class="small mut">No lessons in the timetable.</p>`}` +
    `<div class="btns"><button class="btn alt" data-act="tdwa" data-t="${esc(t.name)}" data-d="${date}"${srv ? "" : " disabled"}>📤 Send him his day on WhatsApp</button></div>`;
  return `<div class="card" id="tdcard"><h2 style="margin:0">📋 His day · ${esc(nice(date))}</h2>${chips}${body}</div>`;
};
const _tdayText24 = tdayText;
tdayText = function (t, R) {
  const today = R.date === todayIso(); const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const R2 = Object.assign({}, R, { lessons: (R.lessons || []).map(l => { const r = rangeOf(l); return (today && r && r[1] <= nowM) ? Object.assign({}, l, { cls: "~" + l.cls, subject: l.subject + "~ ✅" }) : l; }) });
  let s = _tdayText24(t, R2); (R.replied || []).forEach(p => { s = s.replace(/\n(مع التحية|Kind regards)/, "\n✅ ~" + (isArL(t) ? "خطة التعويض لغياب " : "Cover plan for ") + p.date + "~\n$1"); }); return s;
};

/* Academic Director profile – tap your photo */
const STD = [
  ["coverage", "التغطية الإشرافية", "Supervision coverage", "Every teacher gets at least one class visit in the period", s => [s.visited, s.teachers], "teachers visited"],
  ["walks", "انتظام الجولات الصفية", "Walkthrough rhythm", "Two walkthroughs on each of your school days", s => [s.walksN, s.dutyDays * 2], "walkthroughs"],
  ["plan", "الالتزام بخطة الزيارات", "Visit-plan adherence", "Planned visits and follow-ups done on their day (90%+)", s => [s.planDone, s.plan], "plan tasks done"],
  ["follow", "إغلاق حلقة المتابعة", "Follow-up closure", "Follow-ups completed by their due date (85%+)", s => [s.fuDone, s.fuDue], "follow-ups closed"],
  ["comm", "التواصل مع المنسقين", "Communication with coordinators", "Each visit, walkthrough and follow-up summarised to the coordinator", s => [Math.min(s.coordSent, s.coordNeed), s.coordNeed], "summaries sent"],
  ["att", "المساءلة المهنية", "Staff attendance & accountability", "Attendance taken on every school day; absences followed up", s => [s.attDays + s.attReplied, s.dutyDays + s.attEmails], "days taken + replies"],
  ["data", "القرارات المبنية على البيانات", "Data-driven review", "A weekly sweep saved for every teaching week", s => [s.swDone, s.weeks], "weekly sweeps"],
  ["grow", "تطوير المعلمين وتحفيزهم", "Developing & recognising teachers", "Appreciations, peer visits, remedial plans and meetings (one per 2 teachers a month)", s => [s.apprN + s.peers + s.remN + s.meetings + s.tomN, Math.max(1, Math.round(s.teachers / 2 * (st._pdays || 30) / 30))], "development actions"]
];
const LVL = v => v == null ? ["–", "#8a94a0"] : v >= .9 ? ["Highly effective · متميز", "#1e7b3a"] : v >= .75 ? ["Effective · فعّال", "#2a6f97"] : v >= .5 ? ["Developing · نامٍ", "#b7791f"] : ["Emerging · يحتاج تطوير", "#b42318"];
const STD_TIP = { coverage: "Book visits for the teachers not seen yet – the monthly plan lists them.", walks: "Keep two short walkthroughs in every school day (use the Walk tab between lessons).", plan: "Start each day from Today's tasks; if a visit slips, change it to a warning or a new date the same day.",
  follow: "Open the follow-ups due on Home each morning and close them in their week.", comm: "Set a coordinator for every department (More → Coordinators) and keep the summary On.", att: "Take attendance first thing and chase cover-plan replies after one day.",
  data: "Run the sweep at 12:30 on Tuesday (Al-Amjad) and Thursday (Al-Nahda) before the 2 pm report.", grow: "Send appreciations for strong lessons and arrange a peer visit for each teacher with a clear area to develop." };
function myRange(p) { const t = todayIso(); if (p === "week") { const d = new Date(t + "T12:00:00"); return [addDays(t, -d.getDay()), t]; } if (p === "month") return [t.slice(0, 8) + "01", t]; return [t >= "2027-01-17" ? "2027-01-17" : "2026-08-23", t]; }
function renderMe() {
  header(); st.myP = st.myP || { p: "month", k: "both" }; const P = st.myP; const [from, to] = myRange(P.p); st._pdays = Math.max(1, Math.round((new Date(to + "T12:00:00") - new Date(from + "T12:00:00")) / 864e5) + 1); const key = from + "|" + to; st.myD = st.myD || {};
  const R = st.myD[key]; if (R === undefined) { st.myD[key] = null; api("myProfile", { from, to }).then(r => { st.myD[key] = r; if (st.view === "me") render(); }).catch(e => { st.myD[key] = { error: oldApi(e) }; if (st.view === "me") render(); }); }
  const chip = (g, v, l) => `<button class="chip" data-act="mep" data-g="${g}" data-v="${v}" aria-pressed="${P[g] === v}">${l}</button>`;
  let body = "";
  if (!R) body = `<p class="mut">Reading your visits, plans, attendance and sweeps in both schools…</p>`;
  else if (R.error) body = `<div class="status err">${esc(R.error)}</div>`;
  else {
    const ks = P.k === "both" ? ["amjad", "nahda"] : [P.k]; const S = {};
    ks.forEach(k => { const x = R.schools[k]; if (!x || x.error) return; Object.keys(x).forEach(f => { if (typeof x[f] === "number") S[f] = (S[f] || 0) + x[f]; }); });
    const rows = STD.map(s => { const [n, dn] = s[4](S); const v = dn ? Math.min(1, n / dn) : null; return { s, n, dn, v }; });
    const vals = rows.filter(r => r.v != null).map(r => r.v); const overall = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; const L = LVL(overall);
    const best = rows.filter(r => r.v != null).sort((a, b) => b.v - a.v); const strengths = best.slice(0, 2), prio = best.slice(-3).reverse().filter(r => r.v < .9);
    body = `<div class="card" style="text-align:center"><div style="font-size:44px;font-weight:800;color:${L[1]}">${overall == null ? "–" : Math.round(overall * 100) + "%"}</div><b style="color:${L[1]}">${L[0]}</b>
      <div class="small mut" style="margin-top:4px">${esc(nice(from))} – ${esc(nice(to))} · ${S.visitsN || 0} visits · ${S.walksN || 0} walkthroughs · ${S.followN || 0} follow-ups · ${S.dutyDays || 0} school days</div></div>
      <div class="card"><h2 style="margin-top:0">Standards · المعايير</h2>${rows.map(r => { const l = LVL(r.v); return `<div style="margin:10px 0"><div class="row" style="justify-content:space-between;align-items:baseline"><b>${esc(r.s[2])} <span class="small mut" dir="rtl">· ${esc(r.s[1])}</span></b><b style="color:${l[1]}">${r.v == null ? "–" : Math.round(r.v * 100) + "%"}</b></div>
        <div style="height:8px;background:var(--bg);border-radius:8px;overflow:hidden;margin:4px 0"><div style="height:100%;width:${r.v == null ? 0 : Math.round(r.v * 100)}%;background:${l[1]}"></div></div><div class="small mut">${esc(r.s[3])} · ${r.dn ? `${r.n} of ${r.dn} ${esc(r.s[5])}` : "no data in this period"}</div></div>`; }).join("")}</div>
      <div class="card"><h2 style="margin-top:0">💪 Strengths</h2>${strengths.map(r => `<p style="margin:4px 0">• <b>${esc(r.s[2])}</b> – ${Math.round(r.v * 100)}%</p>`).join("") || `<p class="mut">–</p>`}
      <h2>🎯 Priorities for the next weeks</h2>${prio.map(r => `<p style="margin:6px 0">• <b>${esc(r.s[2])}</b> (${Math.round(r.v * 100)}%) – ${esc(STD_TIP[r.s[0]])}</p>`).join("") || `<p class="mut">All standards at 90% or more – keep the rhythm.</p>`}</div>
      <div class="card"><h2 style="margin-top:0">Evidence</h2><div class="kpis">${[[S.visitsN, "Class visits"], [S.walksN, "Walkthroughs"], [S.followN, "Follow-ups"], [S.apprN, "Appreciations"], [S.warnN, "Warnings"], [S.peers, "Peer visits"], [S.remN, "Remedial plans"], [S.attDays + "/" + (S.dutyDays || 0), "Attendance days"]].map(([v, l]) => `<div class="kpi"><b>${v == null ? 0 : v}</b><span>${l}</span></div>`).join("")}</div>
      <p class="small mut">Levels: 90%+ Highly effective · 75%+ Effective · 50%+ Developing · below 50% Emerging. Each standard compares what you did with what the role expects for the same days.</p></div>`;
  }
  view.innerHTML = `<h1 style="margin-bottom:2px">My profile · ملفي</h1><p class="mut" style="margin-top:0">${esc(OBS.name)} – Academic Director · المدير الأكاديمي</p>
    <div class="chips">${chip("p", "week", "This week")}${chip("p", "month", "This month")}${chip("p", "term", "Semester to date")}</div><div class="chips" style="margin-top:6px">${chip("k", "both", "Both schools")}${chip("k", "amjad", "Al-Amjad")}${chip("k", "nahda", "Al-Nahda")}</div>${body}
    <div class="btns"><button class="btn alt" data-act="meback">Back</button></div>`;
}
const _renderCore24 = renderCore;
renderCore = function () { if (ready() && st.view === "me") return renderMe(); return _renderCore24(); };
document.addEventListener("click", e => { if (e.target.closest("#me")) { st.view = "me"; render(); window.scrollTo(0, 0); } });
try { document.getElementById("me").style.cursor = "pointer"; } catch (e) { }

const _homeExtras24 = homeExtras;
homeExtras = function () {
  _homeExtras24();
  const tc = document.getElementById("taskcard"); if (tc && !document.getElementById("swtask")) { const s = sweepItem(); if (s) { const h = tc.querySelector("h2"); (h && h.parentElement === tc ? h : tc.firstElementChild).insertAdjacentHTML("afterend", s); } }
  if (!document.getElementById("evcard")) { const c = eventsCard(); if (c) { const a = document.getElementById("taskcard") || document.getElementById("tomcard"); if (a) a.insertAdjacentHTML("afterend", c); else { const k = view.querySelector(".kpis"); if (k) k.insertAdjacentHTML("beforebegin", c); } } }
  const tom = document.getElementById("tomcard"); if (tom && !tom.querySelector(".evtom")) { const nd = nextSD(); const ev = ACAD.filter(e => e[0] <= nd && e[1] >= nd); if (ev.length) tom.querySelector("h2").parentElement.insertAdjacentHTML("afterend", ev.map(e => `<div class="small evtom" dir="rtl" style="color:${ACOL[e[2]][1]};margin:2px 0">${ACOL[e[2]][2]} ${esc(e[3])}</div>`).join("")); }
};
const _afterRender24 = afterRender;
afterRender = function () {
  _afterRender24();
  if (st.srvOld && !document.getElementById("oldsrv")) view.insertAdjacentHTML("afterbegin", `<div id="oldsrv" class="status err" style="margin-bottom:10px">⚠️ Your Apps Script web app is still running an older version, so coordinator summaries and other new features fail. In Apps Script: <b>Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy</b>. Saving the code alone is not enough.</div>`);
  if (st.view === "profile") { const k = [...view.querySelectorAll(".kpi span")].find(x => /Classera lesson prep/.test(x.textContent)); const d = st.data[st.school];
    if (k && d && d.current && !k.dataset.age) { const w = (k.textContent.match(/W(\d+)/) || [])[1]; const c = ((d.current || "").match(/W(\d+)/) || [])[1]; k.dataset.age = 1; if (w && c && +c - +w >= 2) k.insertAdjacentHTML("beforeend", `<br><span style="color:var(--bad);font-weight:600">last Classera import – ${+c - +w} weeks old</span>`); } }
  if (st.view === "profile") { const d = st.data[st.school]; const TR = (st.tres || {})[st.school + "|" + st.teacher]; const box = document.getElementById("remmail");
    if (TR && TR.noEmail && !box) { const b = view.querySelector('[data-act="remed"]'); if (b) b.closest(".btns").insertAdjacentHTML("beforebegin", `<div id="remmail" class="row" style="gap:8px;margin-top:8px"><input id="remem" type="email" placeholder="teacher@email.com" autocapitalize="off" style="flex:1"><button class="btn alt" data-act="remsave" style="width:auto">Save</button></div>`); } }
};
view.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; const a = b.dataset.act;
  if (a === "mep") { st.myP[b.dataset.g] = b.dataset.v; render(); }
  else if (a === "meback") { st.view = "home"; render(); }
  else if (a === "gosweep") { st.view = "sweep"; render(); }
  else if (a === "remsave") { const v = (document.getElementById("remem").value || "").trim(); if (!/@/.test(v)) return; await saveEmail(st.school + "|" + st.teacher, v); const TR = st.tres[st.school + "|" + st.teacher]; TR.noEmail = false; TR.confirm = true; st.msg.remed = "Email saved. Tap the button to send the plan."; st.msg.remedErr = 0; render(); }
});
/* ---------- update 25: tap any card for its details · no visits or follow-ups in the final-exam weeks ---------- */
/* Final exams: weeks 18–19 of semester 1 and the last two weeks of semester 2. A follow-up that would fall
   between the start of the exams and the start of the next semester is not set at all. */
const FU_STOP = [["2026-12-26", "2027-01-16"], ["2027-06-13", "2027-08-31"]];
const EXAMS = [["2026-12-26", "2027-01-07", "Sun 27 Dec – Thu 7 Jan", "Sun 17 Jan"], ["2027-06-13", "2027-06-24", "Sun 13 – Thu 24 Jun", "the next school year"]];
function fuStop(s) { s = String(s || "").slice(0, 10); return !!s && FU_STOP.some(r => s >= r[0] && s <= r[1]); }
function fuIso(school, isoD) { const r = dutyIso(school, isoD); return fuStop(r) ? "" : r; }
function fuLbl(v, ar) { return v ? (ar ? v : nice(v)) : (ar ? "لا توجد متابعة – الاختبارات النهائية" : "None – final exams"); }
const examNow = s => EXAMS.find(r => s >= r[0] && s <= r[1]);

/* follow-ups already set for the exam weeks are dropped */
const _loadVisits25 = loadVisits;
loadVisits = async function () {
  await _loadVisits25(); let ch = 0;
  (st.visits || []).forEach(v => { if (v.followUp && !v.followDone && fuStop(v.followUp)) { v.fuStopped = v.followUp; v.followUp = ""; ch = 1; } });
  if (ch && /home|history|profile|now/.test(st.view)) render();
};
/* no new visits, walkthroughs or follow-ups while the exams run */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b || !view.contains(b)) return;
  if (!/^(startvisit2?|startwalk2?|startfollow)$/.test(b.dataset.act)) return;
  const x = examNow(todayIso()); if (!x) return;
  e.stopPropagation(); e.preventDefault();
  toast(`📝 Final exams (${x[2]}): no class visits, walkthroughs or follow-ups. They start again on ${x[3]}.`);
}, true);

/* ---------- details sheet ---------- */
(function () { const c = document.createElement("style"); c.textContent = `
#sheet25{position:fixed;inset:0;z-index:120}
#sheet25 .sh25bg{position:absolute;inset:0;background:#0008}
#sheet25 .sh25{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:680px;max-height:86vh;overflow:auto;background:var(--bg);color:var(--ink);border-radius:22px 22px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px #0005}
#sheet25 .item{cursor:pointer}
#sheet25 .fd{padding:9px 0;border-bottom:1px solid var(--line)}#sheet25 .fd:last-child{border-bottom:0}
#sheet25 .fd div:last-child{white-space:pre-wrap;word-break:break-word}
.kpi[data-kd25]{position:relative;cursor:pointer}.kpi[data-kd25]::after{content:"›";position:absolute;right:12px;top:8px;font-weight:800;opacity:.55}
[data-vh25]{cursor:pointer}`; document.head.appendChild(c); })();
const SH = { list: [], back: null };
function sheet(title, html, back) {
  let el = document.getElementById("sheet25");
  if (!el) { el = document.createElement("div"); el.id = "sheet25"; document.body.appendChild(el); el.addEventListener("click", sheetClick); }
  SH.back = back || null;
  el.innerHTML = `<div class="sh25bg" data-x25="1"></div><div class="sh25" role="dialog" aria-modal="true"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap">${back ? `<button class="chip" data-back25="1">← Back</button>` : ""}<h2 style="margin:0;flex:1;min-width:0;font-size:19px">${title}</h2><button class="chip" data-x25="1" aria-label="Close">✕</button></div><div style="margin-top:10px">${html}</div></div>`;
  document.body.style.overflow = "hidden";
}
function closeSheet() { const el = document.getElementById("sheet25"); if (el) el.remove(); document.body.style.overflow = ""; }
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
function sheetClick(e) {
  if (e.target.closest("[data-x25]")) return closeSheet();
  if (e.target.closest("[data-back25]")) { if (SH.back) SH.back(); return; }
  const t = e.target.closest("[data-t25]");
  if (t) { closeSheet(); if (t.dataset.k25 && t.dataset.k25 !== st.school) { st.school = t.dataset.k25; header(); } st.teacher = t.dataset.t25; st.view = "profile"; st.msg = {}; render(); window.scrollTo(0, 0); return; }
  const i = e.target.closest("[data-i25]"); if (i) { const it = SH.list[+i.dataset.i25]; if (it && it.open) it.open(SH.reopen); }
}
function listSheet(title, items, empty, intro) {
  const reopen = () => listSheet(title, items, empty, intro);
  SH.list = items; SH.reopen = reopen;
  const body = (intro || "") + (items.filter(x => !x.head).length ? items.map((x, i) => x.head ? `<h3 style="margin:14px 0 4px">${x.head}</h3>` :
    `<div class="item" ${x.t ? `data-t25="${esc(x.t)}"${x.k ? ` data-k25="${x.k}"` : ""}` : `data-i25="${i}"`}><div style="min-width:0">${x.left}</div><div style="text-align:right;flex-shrink:0">${x.right || ""}</div></div>`).join("") : `<p class="mut">${empty || "Nothing recorded yet."}</p>`);
  sheet(title, body, null);
}
const ld = x => { const s = String(x || "").trim(); if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10); const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); const d = new Date(s); return isNaN(d) ? "" : iso(d); };
const pv25 = x => x == null ? "" : x > 1 ? String(+x.toFixed(2)) : pct(x);
const dShow = x => nice(ld(x)) || String(x || "");
const TYPE_IC = t => /Class visit/.test(t) ? "🏫" : /Walkthrough/.test(t) ? "🚶" : /Follow-up/.test(t) ? "🎯" : /Appreciation/.test(t) ? "🌟" : /Warning/.test(t) ? "⚠️" : /Teacher of the Month/.test(t) ? "🏆" : /Remedial/.test(t) ? "📚" : /Peer/.test(t) ? "🤝" : "📝";
function logItems(list, showT) {
  return list.map(o => { const v = o.v || o, k = o.k; const sub = [v.tool, v.area || v.action].filter(Boolean).map(x => String(x).slice(0, 90)).join(" · ");
    return { left: `<b>${TYPE_IC(v.type)} ${esc(v.type)}${showT ? ` · <span${dir(v.teacher)}>${esc(v.teacher)}</span>` : ""}</b>${k && showT ? ` <span class="small mut">${esc(SCHOOLS[k].short)}</span>` : ""}<div class="small mut"${dir(sub)}>${esc(sub)}</div>`,
      right: `<span class="tag">${esc(dShow(v.date))}</span>${v.score5 || v.score ? `<div class="small">${esc(v.score5 ? v.score5 + "/5" : String(v.score).slice(0, 26))}</div>` : ""}`, open: back => logDetail(v, back, k) }; });
}
function fields(F) { return F.filter(x => x[1] != null && String(x[1]).trim() !== "").map(([l, v]) => `<div class="fd"><div class="small mut">${esc(l)}</div><div${dir(String(v))}>${esc(String(v))}</div></div>`).join(""); }
function logDetail(v, back, k) {
  const notice = /Appreciation|Warning|Teacher of the Month/.test(v.type), fol = /Follow-up/.test(v.type);
  const body = fields([["Date", dShow(v.date)], ["Week", v.week], ["Teacher", v.teacher], ["Subject", v.subject], [notice ? "Message" : "Tool", v.tool], ["Result", v.score], ["Score (1–5)", v.score5],
    [fol ? "Improved" : "Strength", v.strength], [fol ? "Not improved yet" : "Area to improve", v.area], [notice ? "Reasons" : "Action / next step", v.action], ["Follow-up date", v.follow ? dShow(v.follow) : ""],
    ["Sent via", v.sent], ["Observer", v.obs], ["Notes", v.note]]) +
    (st.view !== "profile" || st.teacher !== v.teacher ? `<div class="btns"><button class="btn alt" data-t25="${esc(v.teacher)}" data-k25="${k || st.school}">Open his profile</button></div>` : "");
  sheet(`${TYPE_IC(v.type)} ${esc(v.type)} · ${esc(dShow(v.date))}`, body, back);
}
function tItems(arr, k) {
  return arr.map(s => ({ t: s.t.name, k, left: `<b${dir(s.t.name)}>${esc(s.t.name)}</b><div class="small mut">${esc(s.t.subject)} · ${esc(s.t.stage)}${s.visits ? ` · ${s.visits} visit${s.visits > 1 ? "s" : ""}` : ""}${s.walks ? ` · ${s.walks} walkthrough${s.walks > 1 ? "s" : ""}` : ""}</div>`,
    right: `<span class="pct">${pct(s.avg)}<span class="g g${grade(s.avg)}">${s.avg == null ? "–" : grade(s.avg)}</span></span>` }));
}
function rowDetail(r, back) {
  sheet(`📊 ${esc(r.week)} · ${pct(r.overall)}`, fields([["Week", r.week], ["Overall", pct(r.overall) + (r.overall != null ? " (grade " + grade(r.overall) + ")" : "")], ["Rating", r.rating], ["Weekly checklist", pv25(r.checklist)],
    ["Class observation", pv25(r.obs)], ["Lesson plans", pv25(r.lp)], ["Class visits", r.visits || ""], ["Walkthroughs", r.walks || ""], ["Strength", r.strength], ["Area to improve", r.area], ["Action", r.action]]), back);
}
const TYPES25 = { visits: /^Class visit$/, walks: /^(Walkthrough|Follow-up)$/, follow: /^Follow-up$/, appr: /Appreciation|Teacher of the Month/, warn: /^Warning$/, rem: /Remedial/, peer: /Peer/ };
const TNAME25 = { visits: "🏫 Class visits", walks: "🚶 Walkthroughs", follow: "🎯 Follow-ups", appr: "🌟 Appreciations", warn: "⚠️ Warnings", rem: "📚 Remedial plans", peer: "🤝 Peer visits" };
function kpiDetail(key) {
  const k = st.school, d = st.data[k];
  if (st.view === "me") {
    const P = st.myP || { p: "month", k: "both" }; const [from, to] = myRange(P.p); const ks = P.k === "both" ? ["amjad", "nahda"] : [P.k];
    const miss = ks.filter(x => !(st.data[x] || {}).vlog); const list = [];
    ks.forEach(x => ((st.data[x] || {}).vlog || []).forEach(v => { const dd = ld(v.date); if (TYPES25[key] && TYPES25[key].test(v.type) && dd >= from && dd <= to) list.push({ v, k: x, dd }); }));
    list.sort((a, b) => a.dd < b.dd ? 1 : -1);
    return listSheet(`${TNAME25[key]} · ${esc(nice(from))} – ${esc(nice(to))}`, logItems(list, true), "Nothing in the Visit Log for this period.", miss.length ? `<p class="small mut">Open ${miss.map(x => SCHOOLS[x].short).join(" and ")} once so its Visit Log is read.</p>` : "");
  }
  if (!d || !d.teachers) return;
  if (st.view === "home") {
    const P = st.period[k] || {}; const lab = P.week === "all" ? P.month : P.week;
    const ss = stats(d).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1)); const ev = ss.filter(s => s.avg != null);
    if (key === "eval") { const no = ss.filter(s => s.avg == null); return listSheet(`Teachers evaluated · ${esc(lab)}`, [{ head: `Evaluated (${ev.length})` }, ...tItems(ev, k)].concat(no.length ? [{ head: `Not evaluated yet (${no.length})` }, ...tItems(no, k)] : []), "No teacher evaluated yet."); }
    if (key === "avg") { const g = x => ev.filter(s => grade(s.avg) === x).length;
      return listSheet(`Average overall · ${esc(lab)}`, tItems(ss, k), "", `<div class="kpis">${["A", "B", "C", "D"].map(x => `<div class="kpi"><b>${g(x)}</b><span>Grade ${x}</span></div>`).join("")}</div><p class="small mut">A 90%+ · B 80%+ · C 70%+ · D below 70%. Tap a teacher for his profile.</p>`); }
    if (key === "gA") return listSheet(`Grade A teachers · ${esc(lab)}`, tItems(ev.filter(s => grade(s.avg) === "A"), k), "No teacher at grade A in this period.", `<p class="small mut">90% or more overall. Tap a teacher for his profile.</p>`);
    if (key === "gCD") return listSheet(`Grade C / D teachers · ${esc(lab)}`, tItems(ev.filter(s => /C|D/.test(grade(s.avg))).reverse(), k), "No teacher at grade C or D in this period.", `<p class="small mut">Below 80% overall, lowest first. Tap a teacher for his profile.</p>`);
    if (key === "visits" || key === "walks") {
      const ent = d.vlog.filter(v => TYPES25[key].test(v.type) && inPeriod(d, v.week)).slice().reverse().map(v => ({ v, k }));
      const by = ss.filter(s => key === "visits" ? s.visits : s.walks).sort((a, b) => key === "visits" ? b.visits - a.visits : b.walks - a.walks);
      return listSheet(`${TNAME25[key]} · ${esc(lab)}`, (ent.length ? [{ head: `In the Visit Log (${ent.length})` }, ...logItems(ent, true)] : []).concat(by.length ? [{ head: "By teacher" }, ...tItems(by, k)] : []), "None recorded in this period.");
    }
  }
  if (st.view === "profile") {
    const t = d.teachers.find(x => x.name === st.teacher); if (!t) return;
    const logs = d.vlog.filter(v => v.teacher === t.name).slice().reverse();
    if (key === "weeks") { const rows = d.rows.filter(r => r.teacher === t.name).slice().reverse();
      return listSheet(`📊 Weekly results · <span${dir(t.name)}>${esc(t.name)}</span>`, rows.map(r => ({ left: `<b>${esc(r.week)}</b><div class="small mut">${[r.rating, r.checklist != null ? "checklist " + pv25(r.checklist) : "", r.obs != null ? "observation " + pv25(r.obs) : "", r.lp != null ? "plans " + pv25(r.lp) : ""].filter(Boolean).map(esc).join(" · ")}</div>`,
        right: `<span class="pct">${pct(r.overall)}<span class="g g${grade(r.overall)}">${r.overall == null ? "–" : grade(r.overall)}</span></span>`, open: back => rowDetail(r, back) })), "No weekly results yet."); }
    if (key === "classera") { const cl = d.classera.filter(c => c.teacher === t.name).sort((a, b) => a.week < b.week ? 1 : -1);
      return listSheet(`📘 Classera lesson prep · <span${dir(t.name)}>${esc(t.name)}</span>`, cl.map(c => ({ left: `<b>${esc(c.week)}</b><div class="small mut">${c.preps == null ? "–" : c.preps} of ${c.periods == null ? "–" : c.periods} lessons prepared</div>`, right: `<span class="pct">${c.periods ? pct(c.preps / c.periods) : "–"}</span>` })), "No Classera data for him yet.", `<p class="small mut">From the tracker's Classera Data tab. It only changes when a new Classera import is done.</p>`); }
    if (key === "res") { const c = [...view.querySelectorAll(".card")].find(x => /Students' results/.test((x.querySelector("h2") || {}).textContent || "")); if (c) { c.scrollIntoView({ behavior: "smooth", block: "start" }); const b = c.querySelector('[data-act="tres"]'); if (b) b.click(); } return; }
    if (TYPES25[key]) { const list = logs.filter(v => TYPES25[key].test(v.type));
      if (list.length === 1) return logDetail(list[0], null, k);
      return listSheet(`${TNAME25[key]} · <span${dir(t.name)}>${esc(t.name)}</span>`, logItems(list, false), "None recorded for him yet."); }
  }
}
const KD25 = {
  home: [[/^Teachers evaluated/, "eval"], [/^Average overall/, "avg"], [/^Grade A$/, "gA"], [/^Grade C/, "gCD"], [/^Class visits$/, "visits"], [/^Walkthroughs$/, "walks"]],
  profile: [[/^Latest week overall/, "weeks"], [/^Classera lesson prep/, "classera"], [/^Class visits$/, "visits"], [/^Walkthroughs$/, "walks"], [/^Appreciations$/, "appr"], [/^Warnings$/, "warn"], [/^Student results/, "res"]],
  me: [[/^Class visits$/, "visits"], [/^Walkthroughs$/, "walks"], [/^Follow-ups$/, "follow"], [/^Appreciations$/, "appr"], [/^Warnings$/, "warn"], [/^Remedial plans$/, "rem"], [/^Peer visits$/, "peer"]]
};
function tag25() {
  const map = KD25[st.view];
  if (map) view.querySelectorAll(".kpi").forEach(el => { if (el.dataset.act || el.dataset.kd25) return; const l = ((el.querySelector("span") || {}).textContent || "").trim(); const m = map.find(x => x[0].test(l)); if (m) { el.dataset.kd25 = m[1]; el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); } });
  if (st.view === "profile") { const c = [...view.querySelectorAll(".card")].find(x => ((x.querySelector("h2") || {}).textContent || "").trim() === "Visit history"); if (c) c.querySelectorAll(".item").forEach((it, i) => { it.dataset.vh25 = i; }); }
}
function exam25() {
  const t = todayIso(), x = examNow(t);
  if (x && /^(home|now|teachers|profile)$/.test(st.view) && !document.getElementById("exam25")) view.insertAdjacentHTML("afterbegin", `<div class="status" id="exam25" style="margin-bottom:10px">📝 <b>Final exams</b> · ${x[2]}<br><span class="small">No class visits, walkthroughs or follow-ups until ${x[3]}.</span></div>`);
  if (st.view !== "home") return;
  const cards = [...view.querySelectorAll(".card")], h = c => ((c.querySelector("h2") || {}).textContent || "").trim();
  if (x) cards.forEach(c => { if (/^(Follow-ups due|Not visited in)/.test(h(c))) c.remove(); });
  else if (fuStop(addDays(t, 7))) { const c = cards.find(c => /^Follow-ups due/.test(h(c))); if (c && !c.querySelector(".pre25")) c.insertAdjacentHTML("beforeend", `<p class="small mut pre25">🛑 Visits from this week get no follow-up – the final exams start next week.</p>`); }
}
view.addEventListener("click", e => {
  const k = e.target.closest("[data-kd25]"); if (k) { kpiDetail(k.dataset.kd25); return; }
  const h = e.target.closest("[data-vh25]"); if (h && !e.target.closest("button")) { const d = st.data[st.school]; const logs = d.vlog.filter(v => v.teacher === st.teacher).slice().reverse(); SH.list = logItems(logs, false); const v = logs[+h.dataset.vh25]; if (v) logDetail(v, null, st.school); }
});
view.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.kd25) { e.preventDefault(); kpiDetail(e.target.dataset.kd25); } });
const _afterRender25 = afterRender;
afterRender = function () { _afterRender25(); try { tag25(); exam25(); } catch (e) { console.error(e); } };

/* ---------- boot ---------- */
function boot() {
  try { st.V = JSON.parse(localStorage.getItem("nabd.V") || "null"); st.W = JSON.parse(localStorage.getItem("nabd.W") || "null"); st.M = JSON.parse(localStorage.getItem("nabd.M") || "null"); } catch (e) { }
  if (!ready()) { render(); return; }
  st.school = schoolOfDay() || st.school;
  if (st.V) st.school = st.V.school;
  if (st.M && !(st.M.done && st.M.done.tracker && st.M.done.email)) { st.school = st.M.school; st.view = "meeting"; }
  loadSchool(st.school); loadVisits();
  api("signature").then(r => { window.NABD_SIGN = r.src; }).catch(() => { });
  const other = st.school === "amjad" ? "nahda" : "amjad"; setTimeout(() => loadSchool(other), 1200);
}
boot();
}
