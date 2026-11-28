{
const SCHOOLS = {
  amjad: { key: "amjad", short: "Al-Amjad", name: "Al-Amjad International School", logo: "amjad.png", acc: "#1597cf" },
  nahda: { key: "nahda", short: "Al-Nahda", name: "Al-Nahda International School", logo: "nahda.png", acc: "#1b84a6" }
};
const GS = "Google Sheets", GM = "Gmail";
const TOOLS = window.NABD_TOOLS;
const WALK_TOOL = { id: "walk", kind: "dl", label: "Walkthrough", title: "Learning Walkthrough", source: "Nabd walkthrough record", rtl: false,
  scale: [{ v: 0, t: "—" }, { v: 1, t: "No" }, { v: 2, t: "Partly" }, { v: 3, t: "Yes" }], focus: [], pre: [],
  groups: [{ name: "Look-fors", items: TOOLS.walk.map(([c, t]) => ({ k: c, title: t, look: "" })) }], voice: [], voiceLabel: "",
  debrief: [["praise", "What went well"], ["next", "One next step"]] };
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

async function loadSchool(k) {
  st.data[k] = Object.assign(st.data[k] || {}, { loading: true, error: null });
  render();
  try {
    const R = await api("load", { school: k });
    const tch = R.teachers, ev = R.ev, wk = R.weeks, opt = R.opts, cl = R.classera, log = R.log;
    Object.assign(st.emails, R.emails || {});
    const evNames = new Set(ev.map(r => r[1]).filter(Boolean));
    const teachers = tch.filter(r => r[0] && r[0] !== "Total" && (!evNames.size || evNames.has(r[0]))).map(r => ({ name: r[0], subject: r[1] || "", stage: r[2] || "", periods: r[3], nat: r[4], mobile: r[5] || "", classes: r[12] || "", en: r[13] || r[0], lang: r[14] || "Arabic" }));
    const weeks = wk.map(r => parseWeek(r[0])).filter(Boolean);
    const weekMap = {}; weeks.forEach(w => weekMap[w.code] = w);
    const rows = ev.map((r, i) => ({ row: i + 3, week: r[0], teacher: r[1], grade: r[2], overall: num(r[4]), rating: r[5], checklist: num(r[6]), obs: num(r[7]), lp: num(r[8]), visits: num(r[11]) || 0, walks: num(r[12]) || 0, strength: r[13] || "", area: r[14] || "", action: r[15] || "" })).filter(r => r.week && r.teacher);
    const today = new Date(); today.setHours(12);
    const cur = weeks.filter(w => w.start <= today).pop() || weeks[0];
    const classera = cl.filter(r => r[0] && r[1]).map(r => ({ week: r[0], teacher: r[1], periods: num(r[3]), preps: num(r[4]) }));
    const vlog = log.filter(r => r[0]).map(r => ({ date: r[0], week: r[1], teacher: r[2], subject: r[3], type: r[4], tool: r[5], score: r[6], score5: r[7], strength: r[8], area: r[9], action: r[10], follow: r[11], sent: r[12] }));
    const tt = (R.timetable || []).filter(r => r[0] && r[2]).map(r => ({ teacher: r[0], day: r[2], period: String(r[3]), time: r[4] || "", subject: r[5] || "", cls: r[6] || "" }));
    st.data[k] = { loading: false, teachers, weeks, weekMap, rows, current: cur && cur.code, classera, vlog, tt,
      opts: { s: opt.map(r => r[0]).filter(Boolean), a: opt.map(r => r[1]).filter(Boolean), p: opt.map(r => r[2]).filter(Boolean) }, at: new Date() };
    if (!st.period[k] && cur) st.period[k] = { month: cur.month, week: "all" };
  } catch (e) { st.data[k] = { loading: false, error: errText(e) }; }
  render();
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
  const tab = st.view === "profile" ? "teachers" : st.view;
  document.querySelectorAll(".tabs button").forEach(b => b.dataset.v === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  document.documentElement.style.setProperty("--acc", SCHOOLS[st.school].acc);
}
function render() {
  header();
  if (st.view === "settings" || !ready()) return renderSettings();
  const d = st.data[st.school];
  const okd = o => o && st.data[o.school] && st.data[o.school].weeks;
  if (st.view === "visit" && st.V) { if (okd(st.V)) return renderVisit(); view.innerHTML = `<div class="loading">Opening the visit\u2026</div>`; return; }
  if (st.view === "walk" && st.W) { if (okd(st.W)) return renderWalk(); view.innerHTML = `<div class="loading">Opening the walkthrough\u2026</div>`; return; }
  if (st.view === "history") return renderHistory();
  if (!d || d.loading && !d.teachers) { view.innerHTML = `<div class="loading">Reading the ${esc(SCHOOLS[st.school].short)} tracker…</div>`; return; }
  if (d.error) { view.innerHTML = `<div class="card"><h2>Couldn't read the tracker</h2><p class="status err">${esc(d.error)}</p><button class="btn" data-act="reload">Try again</button></div>`; return; }
  if (st.view === "teachers") return renderTeachers(d);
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
  const fus = st.visits.filter(v => v.school === st.school && v.followUp && !v.followDone && v.followUp <= iso(new Date(Date.now() + 7 * 864e5))).sort((a, b) => a.followUp < b.followUp ? -1 : 1);
  const label = P.week === "all" ? P.month : P.week;
  view.innerHTML = `
  <h1>${esc(S.short)} · ${esc(label)}</h1>
  <p class="mut small">From the ${esc(S.short)} teacher tracker · read ${d.at ? d.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""} <button class="chip" data-act="reload">Refresh</button></p>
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
  view.innerHTML = `<button class="chip" data-act="back">← Teachers</button>
  <h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut">${esc(t.subject)} · ${esc(t.stage)} · ${esc(t.classes)}</p>
  <div class="kpis"><div class="kpi"><b>${pct(pts.length ? pts[pts.length - 1].v : null)}</b><span>Latest week overall</span></div>
  <div class="kpi"><b>${cl && cl.periods ? pct(cl.preps / cl.periods) : "–"}</b><span>Classera lesson prep ${cl ? esc(cl.week) : ""}</span></div>
  <div class="kpi"><b>${visits}</b><span>Class visits</span></div><div class="kpi"><b>${walks}</b><span>Walkthroughs</span></div></div>
  <div class="card"><h2 style="margin-top:0">Weekly overall</h2>${spark(pts)}${lastArea ? `<p class="small">Last area to improve: <b>${esc(lastArea.area)}</b> (${esc(lastArea.week.slice(0, 3))})</p>` : ""}</div>
  <div class="btns"><button class="btn" data-act="startvisit" data-t="${esc(t.name)}">Start class visit</button><button class="btn green" data-act="startwalk" data-t="${esc(t.name)}">Record walkthrough</button></div>
  <div class="card"><h2 style="margin-top:0">Contact</h2><p class="small mut">Mobile ${esc(t.mobile || "not in tracker")} · messages in ${esc(t.lang)}</p>
  <label class="f" for="em">Teacher email (saved in Nabd)</label><div class="row"><input id="em" type="email" class="grow" value="${esc(st.emails[key] || "")}" placeholder="name@school.edu.sa"><button class="btn alt" data-act="saveemail" data-k="${esc(key)}">Save</button></div>${st.msg.email ? `<div class="status ok">${esc(st.msg.email)}</div>` : ""}</div>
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
function useSession(V, x) { V.session = x.day + x.period; V.period = `Period ${x.period} \u00b7 ${x.time}`; V.grade = x.cls; V.subject = x.subject; }
function autoSession(V) {
  const d = st.data[V.school]; const w = d && weekFor(d, V.date); if (w) V.week = w;
  const list = sessions(V); V.session = "";
  if (!list.length) return;
  let pick = list.length === 1 ? list[0] : null;
  if (V.date === iso(new Date())) {
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const m = x => { const t = (x.time.match(/(\d+):(\d+)\s*-\s*(\d+):(\d+)/) || []); return t.length ? [+t[1] * 60 + +t[2], +t[3] * 60 + +t[4]] : null; };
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
function newVisit(name) {
  const d = st.data[st.school]; const t = d.teachers.find(x => x.name === name);
  st.V = { id: "v" + Date.now(), school: st.school, teacher: name, mode: "online", toolId: /arab|عرب/i.test((t && t.subject) || "") ? "online_ar" : "online", week: d.current, date: iso(new Date()), period: "", grade: (t.classes || "").split(",")[0].trim(), topic: "", extra: {},
    data: { ratings: {}, ev: {}, notes: {}, focus: [], pre: {}, voice: [], voiceText: "", debrief: {} }, followUp: iso(new Date(Date.now() + 14 * 864e5)), plan: null, tracker: { s: "", a: "", p: "" }, step: 0, done: {} };
  autoSession(st.V); st.pdf = null; st.pdfErr = 0; st.msg = {}; st.view = "visit"; save(); render();
}
function tool(V) { return TOOLS[V.toolId]; }
function summary(V) {
  const T = V.toolId === "walk" ? WALK_TOOL : tool(V); const r = V.data.ratings;
  if (T.kind === "rubric") {
    const vals = T.items.map(i => r[i.n]).filter(x => x > 0); const pts = vals.reduce((a, b) => a + b, 0); const mean = vals.length ? pts / vals.length : null;
    const s5 = mean == null ? null : Math.max(1, Math.min(5, Math.round(1 + (mean - 1) * 4 / 3)));
    return { s5, mean, text: mean == null ? "" : `${pts}/${vals.length * 4} (mean ${mean.toFixed(2)}/4)`,
      cells: T.rtl ? [["مؤشرات مقدّرة", `${vals.length}/12`], ["مجموع الدرجات", `${pts}/${vals.length * 4}`], ["المتوسط", mean == null ? "–" : mean.toFixed(2) + "/4"], ["درجة المتتبع", s5 == null ? "–" : s5 + "/5"]] : [["Rated indicators", `${vals.length}/12`], ["Points", `${pts}/${vals.length * 4}`], ["Mean", mean == null ? "–" : mean.toFixed(2) + "/4"], ["Tracker score", s5 == null ? "–" : s5 + "/5"]] };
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
function save() { try { localStorage.setItem("nabd.V", JSON.stringify(st.V)); localStorage.setItem("nabd.W", JSON.stringify(st.W)); } catch (e) { } }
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
    <button data-act="mode" data-v="inperson" aria-pressed="${V.mode === "inperson"}"><b>In-person learning</b><span class="small mut">Deep Learning Classroom Visit · N/O E C S</span></button></div>
    ${V.mode === "online" ? `<label class="f">Visit form</label><div class="chips"><button class="chip" data-act="tool" data-v="online" aria-pressed="${V.toolId === "online"}">English</button><button class="chip" data-act="tool" data-v="online_ar" aria-pressed="${V.toolId === "online_ar"}">العربية</button></div>` : ""}
    ${V.mode === "inperson" ? `<label class="f">Visit form</label><div class="chips"><button class="chip" data-act="tool" data-v="dl_general" aria-pressed="${V.toolId === "dl_general"}">All subjects (English)</button><button class="chip" data-act="tool" data-v="dl_arabic" aria-pressed="${V.toolId === "dl_arabic"}">اللغة العربية</button></div>` : ""}</div>
    <div class="card"><h2 style="margin-top:0">Lesson details</h2>
    ${fld(V, "date", "Date", "date")}
    ${sessionPicker(V)}
    <label class="f" for="f-week">Tracker week</label><select id="f-week" data-bind="week">${d.weeks.map(w => `<option${w.code === V.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select>
    <div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, "period", "Period / time", "text", "Period 3")}${fld(V, "grade", "Grade / class", "text", (t.classes || "").split(",")[0])}</div>
    ${fld(V, "subject", "Subject", "text", t.subject || "")}
    ${fld(V, "topic", "Lesson topic", "text")}
    ${T.extraFields ? `<div class="sel" style="grid-template-columns:1fr 1fr">${T.extraFields.filter(([k]) => k !== "duration").map(([k, l]) => fld(V, "extra." + k, l)).join("")}</div>` : ""}
    <p class="small mut">The observation time is measured automatically: it starts when you tap Next and stops when you move to the debrief.</p></div>`;
  } else if (V.step === 1) {
    body = `<div class="status" id="timer">\u23f1 Observing for ${mins(V.startedAt)} min \u00b7 started ${new Date(V.startedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>`;
    if (T.kind === "rubric") {
      body += `<div class="card${T.rtl ? " rtl" : ""}"><p class="small mut" style="margin-top:0">${T.rtl ? "ضع تقديرًا واحدًا لكل مؤشر؛ غ.م = لم تتح فرصة ملاحظة ولا يدخل في الحساب. قيّم السلوك المشاهد فقط." : "Rate observed practice only. N/O = no fair opportunity (not scored). Tap a level to see its descriptor."}</p>
      ${T.items.map(it => { const r = V.data.ratings[it.n]; const ev = V.data.ev[it.n] || [];
        return `<div class="ind"><h3>${it.n}. ${esc(it.title)}</h3><div class="small mut">${esc(it.domain)} · ${esc(it.look)}</div>
        ${scaleBtns(T, it.n, r)}${r > 0 ? `<div class="lv">${T.rtl ? "المستوى" : "Level"} ${r}: ${esc(it.r[r - 1])}</div>` : ""}
        <div class="chips" style="margin-top:6px">${it.ev.map(e => `<button class="chip" data-act="ev" data-k="${it.n}" data-v="${esc(e)}" aria-pressed="${ev.includes(e)}">${esc(e)}</button>`).join("")}</div>
        <textarea data-bind="data.notes.${it.n}" placeholder="${T.rtl ? "توثيق: الدقيقة __؛ فعل المعلم __؛ استجابة الطالب __" : "Evidence note: minute, teacher action, learner response"}" style="margin-top:6px;min-height:56px">${esc(V.data.notes[it.n] || "")}</textarea></div>`; }).join("")}</div>`;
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
    body = `<div class="card"><h2 style="margin-top:0">Summary</h2><div class="kpis">${sm.cells.map(([l, v]) => `<div class="kpi"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div><p class="small mut">Tracker score goes to Classroom Observation (1–5) in the Weekly Evaluation for ${esc(V.week.slice(0, 3))}.</p></div>
    <div class="card${T.rtl ? " rtl" : ""}"><h2 style="margin-top:0">${T.kind === "dl" ? (T.rtl ? "الحوار المهني بعد الزيارة" : "Post-visit conversation") : (T.rtl ? "ملحق المداولة الإشرافية وخطة التحسين" : "Debrief")}</h2>${T.debrief.map(([k, l]) => fld(V, "data.debrief." + k, l, "area")).join("")}<div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, "extra.duration", "Observation duration (measured)")}${fld(V, "followUp", "Follow-up date", "date")}</div></div>
    <div class="card"><h2 style="margin-top:0">Development plan</h2>
    <p class="small mut">Nabd drafts a plan from the lowest-rated indicator and your tracker's own lists, and writes the email in the teacher's language. Edit anything before sending.</p>
    <button class="btn green" data-act="plan">${p ? "Redraft the plan" : "Recommend a development plan"}</button>${st.msg.plan ? `<div class="status ${st.msg.planErr ? "err" : ""}">${esc(st.msg.plan)}</div>` : ""}
    ${p ? `${fld(V, "plan.goal", "Development goal", "area")}
      ${(p.actions || []).map((a, i) => `<details open><summary>Action ${i + 1}</summary>${fld(V, `plan.actions.${i}.action`, "Action", "area")}<div class="sel" style="grid-template-columns:1fr 1fr">${fld(V, `plan.actions.${i}.timeline`, "Timeline")}${fld(V, `plan.actions.${i}.support`, "Support / owner")}</div>${fld(V, `plan.actions.${i}.evidence`, "Evidence of progress")}</details>`).join("")}
      ${fld(V, "plan.emailSubject", "Email subject")}${fld(V, "plan.emailBody", "Email message (" + (t.lang || "Arabic") + ")", "area")}${fld(V, "plan.whatsapp", "WhatsApp message", "area")}` : ""}
    <h2>Tracker entries</h2><p class="small mut">Written to Strengths, Areas to Improve and Action Plan in the Weekly Evaluation.</p>
    <label class="f" for="ts">Strength</label><select id="ts" data-bind="tracker.s">${opts(d.opts.s, V.tracker.s)}</select>
    <label class="f" for="ta">Area to improve</label><select id="ta" data-bind="tracker.a">${opts(d.opts.a, V.tracker.a)}</select>
    <label class="f" for="tp">Action plan</label><select id="tp" data-bind="tracker.p">${opts(d.opts.p, V.tracker.p)}</select></div>`;
  } else {
    body = finishPanel(V, t, "visit");
  }
  const nav = `<div class="btns">${V.step > 0 ? `<button class="btn alt" data-act="vstep" data-v="-1">Back</button>` : ""}${V.step < 3 ? `<button class="btn" data-act="vstep" data-v="1">${V.step === 2 ? "Review & send" : "Next"}</button>` : ""}</div>`;
  view.innerHTML = head + body + nav;
}
function finishPanel(V, t, kind) {
  const key = V.school + "|" + V.teacher; const em = st.emails[key] || "";
  const m = st.msg;
  const line = (k) => m[k] ? `<div class="status ${m[k + "Err"] ? "err" : "ok"}">${esc(m[k])}</div>` : "";
  return `<div class="card"><h2 style="margin-top:0">Report</h2>
    ${!st.pdf && !st.building && !st.pdfErr ? (setTimeout(() => buildPdf(V), 0), "") : ""}${st.pdf ? `<div class="pages">${st.pdf.previews.map((u, i) => `<img src="${u}" alt="Report page ${i + 1}" data-act="savepdf">`).join("")}</div><p class="small mut">Tap a page to open the full PDF. ${st.pdf.pages} page${st.pdf.pages > 1 ? "s" : ""} · ${(st.pdf.blob.size / 1024).toFixed(0)} KB PDF with both logos, your name, position and signature.</p>` : `<p class="mut">Building the PDF…</p>`}</div>
  <div class="card"><h2 style="margin-top:0">1 · Update the teacher tracker</h2>
    <p class="small mut">${kind === "visit" ? "Classroom Observation score, Class Visits +1, Strength / Area / Action, matching checklist items, and a row in the Visit Log." : "Walkthroughs +1, the checked look-fors in the Weekly Checklist, and a row in the Visit Log."} Week ${esc(V.week)}.</p>
    <button class="btn" data-act="tracker"${V.done.tracker ? " disabled" : ""}>${V.done.tracker ? "Tracker updated ✓" : "Update tracker & save"}</button>${line("tracker")}</div>
  <div class="card"><h2 style="margin-top:0">2 · Send to the teacher</h2>
    <label class="f" for="sem">Teacher email</label><input id="sem" type="email" data-act="semail" data-k="${esc(key)}" value="${esc(em)}" placeholder="name@school.edu.sa">
    <div class="btns"><button class="btn" data-act="email"${st.pdf ? "" : " disabled"}>${V.done.email ? "Email sent ✓" : "Email PDF" + (kind === "visit" ? " + plan" : "")}</button>
    <button class="btn wa" data-act="wa"${st.pdf ? "" : " disabled"}>WhatsApp</button>
    <button class="btn alt" data-act="savepdf"${st.pdf ? "" : " disabled"}>Save PDF</button></div>${line("email")}${line("wa")}
    ${m.waLink ? `<p class="small">PDF saved to your device. <a href="${esc(m.waLink)}" target="_blank" rel="noopener">Open WhatsApp chat with ${esc(t.name)}</a> and attach the PDF.</p>` : ""}
    <p class="small mut">On Android, WhatsApp opens with the PDF attached. If your phone can't share files, Nabd saves the PDF and opens the chat with the message ready.</p></div>
  <div class="btns"><button class="btn green" data-act="vdone">Done</button></div>`;
}

/* ---------- walkthrough ---------- */
function newWalk(name) {
  const d = st.data[st.school];
  st.W = { id: "w" + Date.now(), school: st.school, teacher: name, toolId: "walk", week: d.current, date: iso(new Date()), period: "", grade: "", topic: "", startedAt: Date.now(), extra: { minutes: "" },
    data: { ratings: {}, notes: {}, focus: [], pre: {}, voice: [], debrief: {} }, followUp: "", step: 0, done: {} };
  autoSession(st.W); st.pdf = null; st.pdfErr = 0; st.msg = {}; st.view = "walk"; save(); render();
}
function renderWalk() {
  const W = st.W; const d = st.data[W.school]; const t = teacherOf(W);
  const head = `<div class="row" style="justify-content:space-between"><button class="chip" data-act="wcancel">✕ Close</button><span class="small mut">Walkthrough</span></div><h1${dir(t.name)}>${esc(t.name)}</h1><p class="mut small">${esc(t.subject || "")} · ${esc(SCHOOLS[W.school].short)}</p>`;
  if (W.step === 1) { view.innerHTML = head + finishPanel(W, t, "walk"); return; }
  view.innerHTML = head + `<div class="status" id="timer">\u23f1 In the room for ${mins(W.startedAt)} min \u00b7 started ${new Date(W.startedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div><div class="card"><div class="sel" style="grid-template-columns:1fr 1fr"><div><label class="f" for="wwk">Tracker week</label><select id="wwk" data-bind="week">${d.weeks.map(w => `<option${w.code === W.week ? " selected" : ""}>${esc(w.code)}</option>`).join("")}</select></div>${fld(W, "date", "Date", "date")}${fld(W, "grade", "Class", "text", (t.classes || "").split(",")[0])}${fld(W, "extra.minutes", "Minutes in room (auto if empty)", "number")}</div>${sessionPicker(W)}</div>
  <div class="card"><h2 style="margin-top:0">Look-fors</h2><p class="small mut">Each answer is written to the matching item in this week's Weekly Checklist. Leave — for anything you didn't see.</p>
  ${WALK_TOOL.groups[0].items.map(it => `<div class="ind"><h3>${esc(it.title)}</h3>${scaleBtns(WALK_TOOL, it.k, W.data.ratings[it.k])}</div>`).join("")}</div>
  <div class="card">${fld(W, "data.debrief.praise", "What went well", "area")}${fld(W, "data.debrief.next", "One next step", "area")}</div>
  <div class="btns"><button class="btn" data-act="wnext">Review & send</button></div>`;
}

/* ---------- report / pdf ---------- */
function reportModel(V) {
  const t = teacherOf(V); const S = SCHOOLS[V.school]; const T = V.toolId === "walk" ? WALK_TOOL : tool(V);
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
  dl_arabic: { clarity: "objectives", text: "planning", inference: "strategies", dialogue: "engagement", critical: "strategies", reading: "strategies", writing: "assessment", context: "strategies", participation: "engagement", feedback: "assessment", transfer: "strategies" }
};
function pickFrom(list, keys) { for (const k of keys) { const f = list.find(x => x.toLowerCase().includes(k)); if (f) return f; } return ""; }
async function makePlan() {
  const V = st.V; const d = st.data[V.school]; const t = teacherOf(V); const T = tool(V);
  const map = THEME_OF[V.toolId]; const r = V.data.ratings;
  const items = T.kind === "rubric" ? T.items.map(i => ({ k: i.n, title: i.title, v: r[i.n] })) : T.groups.flatMap(g => g.items).map(i => ({ k: i.k, title: i.title, v: r[i.k] }));
  const rated = items.filter(i => i.v > 0);
  if (!rated.length) { st.msg.plan = "Rate at least one indicator first."; st.msg.planErr = 1; render(); return; }
  const low = rated.slice().sort((a, b) => a.v - b.v)[0], high = rated.slice().sort((a, b) => b.v - a.v)[0];
  const tl = THEMES[map[low.k]] || THEMES.strategies, th = THEMES[map[high.k]] || THEMES.strategies;
  const area = pickFrom(d.opts.a, tl.area), strength = pickFrom(d.opts.s, th.strength), action = pickFrom(d.opts.p, tl.action);
  const fdays = low.v <= 1 ? 7 : 14; V.followUp = iso(new Date(Date.now() + fdays * 864e5));
  const goal = `By ${nice(V.followUp)}, show consistent practice in "${low.title}" so that it is observed at ${T.kind === "rubric" ? "level 3 or above" : "C (consistent) or S (strong)"} in the follow-up visit.`;
  const ar = /arab/i.test(t.lang || "");
  const lowAr = low.title, hiAr = high.title;
  const body = ar
    ? `الأستاذ الفاضل/ ${t.name}، السلام عليكم ورحمة الله وبركاته،\nشكرًا لاستقبالكم الزيارة الصفية بتاريخ ${V.date}. مرفق تقرير الزيارة. من أبرز نقاط القوة التي لاحظتها: ${hiAr}${strength ? " (" + strength + ")" : ""}.\nأولوية التطوير المقترحة: ${lowAr}${area ? " (" + area + ")" : ""}. أرفقت لكم خطة تطوير مهني من ثلاث خطوات، وستكون المتابعة بتاريخ ${V.followUp}. يسعدني تقديم أي دعم تحتاجونه.\nمع خالص التحية والتقدير،\n${OBS.ar}`
    : `Dear Mr. ${t.en || t.name},\nThank you for welcoming me to your class on ${nice(V.date)}. The visit report is attached. A clear strength I observed was "${high.title}"${strength ? " (" + strength + ")" : ""}.\nThe priority for your development is "${low.title}"${area ? " (" + area + ")" : ""}. Below is a three-step development plan; I will follow up on ${nice(V.followUp)}. Please let me know if you need any support.\nBest regards,\n${OBS.name}, ${OBS.role}`;
  const wa = ar
    ? `الأستاذ الفاضل/ ${t.name}، مرفق تقرير الزيارة الصفية (${V.date}) وخطة التطوير. نقطة القوة: ${hiAr}. أولوية التطوير: ${lowAr}. المتابعة: ${V.followUp}. ${OBS.ar}`
    : `Dear Mr. ${t.en || t.name}, attached is your classroom visit report (${nice(V.date)}) and development plan. Strength: ${high.title}. Priority: ${low.title}. Follow-up: ${nice(V.followUp)}. ${OBS.name}, ${OBS.role}`;
  V.plan = { goal, actions: tl.acts.map(([action, timeline, support, evidence]) => ({ action, timeline, support, evidence })),
    emailSubject: ar ? `تقرير الزيارة الصفية وخطة التطوير – ${V.date}` : `Classroom visit report and development plan – ${nice(V.date)}`,
    emailBody: body, whatsapp: wa };
  V.tracker = { s: strength, a: area, p: action };
  st.msg.plan = `Plan drafted from the lowest-rated indicator (${low.title}). Review and edit before sending.`; st.msg.planErr = 0; save(); render();
}

/* ---------- tracker writes ---------- */
const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ckVal = (T, v) => (T.kind === "rubric" || T.id === "walk") ? (v >= 3 ? "Yes" : v === 2 ? "To some extent" : v === 1 ? "No" : null) : (v >= 2 ? "Yes" : v === 1 ? "To some extent" : null);
async function updateTracker(V) {
  const T = V.toolId === "walk" ? WALK_TOOL : tool(V); const sm = summary(V);
  const map = V.toolId === "walk" ? Object.fromEntries(TOOLS.walk.map(([c]) => [c, c])) : T.checklist;
  const checklist = {}; Object.entries(map).forEach(([col, k]) => { const v = ckVal(T, V.data.ratings[k]); if (v) checklist[col] = v; });
  const visit = JSON.parse(JSON.stringify(V)); visit.toolLabel = T.label || T.title; visit.planGoal = V.plan ? V.plan.goal : "";
  const log = [V.date, V.week, V.teacher, V.subject || teacherOf(V).subject || "", V.toolId === "walk" ? "Walkthrough" : "Class visit", T.label || T.title, sm.text, sm.s5 == null ? "" : sm.s5, V.tracker ? V.tracker.s : "", V.tracker ? V.tracker.a : "", V.toolId === "walk" ? (V.data.debrief.next || "") : ((V.plan && V.plan.goal) || (V.tracker && V.tracker.p) || ""), V.followUp || "", "", OBS.name, V.toolId === "walk" ? (V.data.debrief.praise || "") : (V.topic || "")];
  const r = await api("writeVisit", { school: V.school, week: V.week, teacher: V.teacher, kind: V.toolId === "walk" ? "walk" : "visit", obs: V.toolId === "walk" ? null : sm.s5, tracker: V.tracker || {}, checklist, log, visit });
  return r.done || [];
}
async function saveVisitDb() { loadVisits(); }

/* ---------- sending ---------- */
function emailHtml(V) {
  const t = teacherOf(V); const p = V.plan || {}; const ar = /arab/i.test(t.lang || "");
  const body = (p.emailBody || (V.toolId === "walk" ? `${V.data.debrief.praise || ""}\n\n${V.data.debrief.next || ""}` : "Please find attached the report from my recent visit to your class.")).split(/\n+/).map(x => `<p>${esc(x)}</p>`).join("");
  const plan = (p.actions || []).length ? `<h3 style="color:#0d5b70">Professional development plan</h3><p><b>Goal:</b> ${esc(p.goal)}</p><table cellpadding="6" style="border-collapse:collapse;border:1px solid #ccd" dir="ltr"><tr style="background:#e8f2f5"><th align="left">Action</th><th align="left">Timeline</th><th align="left">Support</th><th align="left">Evidence</th></tr>${p.actions.map(a => `<tr><td style="border-top:1px solid #ccd">${esc(a.action)}</td><td style="border-top:1px solid #ccd">${esc(a.timeline)}</td><td style="border-top:1px solid #ccd">${esc(a.support)}</td><td style="border-top:1px solid #ccd">${esc(a.evidence)}</td></tr>`).join("")}</table>${V.followUp ? `<p><b>Follow-up:</b> ${esc(nice(V.followUp))}</p>` : ""}` : "";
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

/* ---------- events ---------- */
document.querySelector(".seg").addEventListener("click", e => {
  const b = e.target.closest("button[data-school]"); if (!b) return;
  st.school = b.dataset.school; if (st.view === "profile") st.view = "teachers";
  if (!st.data[st.school] || st.data[st.school].error) loadSchool(st.school); else render();
});
document.querySelector(".tabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-v]"); if (!b) return; st.view = b.dataset.v; st.msg = {}; render(); window.scrollTo(0, 0);
});
view.addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.bind) { const obj = st.view === "walk" ? st.W : st.V; if (obj) { setPath(obj, el.dataset.bind, el.value); save(); } }
  if (el.dataset.act === "search") { st.q = el.value; const pos = el.selectionStart; render(); const n = $("#tq"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (el.dataset.act === "semail") { st.emails[el.dataset.k] = el.value; }
});
view.addEventListener("change", async e => {
  const el = e.target; const P = st.period[st.school];
  if (el.dataset.act === "pmonth") { P.month = el.value; P.week = "all"; render(); }
  if (el.dataset.act === "pweek") { P.week = el.value; render(); }
  if (el.dataset.act === "semail") saveEmail(el.dataset.k, el.value);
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
    else if (a === "mode") { V.mode = b.dataset.v; const arT = /arab|عرب/i.test(teacherOf(V).subject || ""); V.toolId = V.mode === "online" ? (arT ? "online_ar" : "online") : (arT ? "dl_arabic" : "dl_general"); V.data.ratings = {}; save(); render(); }
    else if (a === "tool") { V.toolId = b.dataset.v; V.data.ratings = {}; save(); render(); }
    else if (a === "rate") { const k = b.dataset.k, v = +b.dataset.v; V.data.ratings[k] = V.data.ratings[k] === v ? undefined : v; save(); render(); }
    else if (a === "ev" || a === "focus" || a === "voice") {
      const list = a === "ev" ? (V.data.ev[b.dataset.k] = V.data.ev[b.dataset.k] || []) : V.data[a]; const v = b.dataset.v; const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); save(); render();
    }
    else if (a === "vstep") { const from = V.step; V.step = Math.max(0, Math.min(3, V.step + +b.dataset.v));
      if (from === 0 && V.step === 1 && !V.startedAt) V.startedAt = Date.now();
      if (from === 1 && V.step === 2 && V.startedAt && !V.durationSet) { V.extra.duration = mins(V.startedAt) + " min"; V.durationSet = true; } if (V.step === 3) { st.pdf = null; st.pdfErr = 0; } save(); render(); window.scrollTo(0, 0); }
    else if (a === "wnext") { if (!V.extra.minutes && V.startedAt) V.extra.minutes = String(mins(V.startedAt)); V.step = 1; st.pdf = null; st.pdfErr = 0; save(); render(); window.scrollTo(0, 0); }
    else if (a === "vcancel" || a === "wcancel" || a === "vdone") { if (a === "vdone" || !V || V.done.tracker || !Object.keys(V.data.ratings).length || b.dataset.sure) { if (st.view === "walk") st.W = null; else st.V = null; st.pdf = null; st.msg = {}; save(); st.view = st.teacher ? "profile" : "home"; render(); } else { b.dataset.sure = 1; b.textContent = "Discard? Tap again"; } }
    else if (a === "sess") { const x = sessions(V)[+b.dataset.i]; if (x) { useSession(V, x); save(); render(); } }
    else if (a === "plan") await makePlan();
    else if (a === "tracker") {
      b.disabled = true; st.msg.tracker = "Writing to the tracker…"; st.msg.trackerErr = 0; render();
      const done = await updateTracker(V); V.done.tracker = true; await saveVisitDb(V); save();
      st.msg.tracker = "Updated: " + done.join(" · "); render(); loadSchool(V.school).then(() => { if (st.view === "visit" || st.view === "walk") render(); });
    }
    else if (a === "email") {
      const inp = $("#sem"); if (inp) await saveEmail(inp.dataset.k, inp.value);
      st.msg.email = "Sending…"; st.msg.emailErr = 0; render();
      await sendEmail(V); V.done.email = true; save(); st.msg.email = "Email sent to " + st.emails[V.school + "|" + V.teacher] + " with the PDF attached."; render();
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
    else if (a === "fudone") { const id = b.dataset.id; const v = st.visits.find(x => x.id === id); if (v) { v.followDone = true; render(); await api("followDone", { id }); } }
    else if (a === "savecfg") { st.cfg = { url: $("#cu").value.trim(), pin: $("#cp").value.trim() }; try { localStorage.setItem("nabd.cfg", JSON.stringify(st.cfg)); } catch (x) { } st.msg.cfg = "Testing\u2026"; st.msg.cfgErr = 0; render(); await api("ping"); st.msg = {}; st.view = "home"; boot(); }
    else if (a === "install") { if (st.bip) { st.bip.prompt(); st.bip = null; render(); } }
    else if (a === "hopen") { const v = st.visits.find(x => x.id === b.dataset.id); if (v) { const c = JSON.parse(JSON.stringify(v)); st.school = c.school; if (c.toolId === "walk") { c.step = 1; st.W = c; st.view = "walk"; } else { c.step = 3; st.V = c; st.view = "visit"; } st.pdf = null; st.pdfErr = 0; st.msg = {}; render(); } }
  } catch (x) {
    const k = a === "tracker" ? "tracker" : a === "email" ? "email" : a === "plan" ? "plan" : a === "savecfg" ? "cfg" : "wa";
    st.msg[k] = errText(x); st.msg[k + "Err"] = 1; render();
  }
});
function renderHistory() {
  const list = st.visits.slice().sort((a, b) => b.savedAt - a.savedAt);
  view.innerHTML = `<h1>Visit history</h1><p class="mut small">Both schools · saved when you update the tracker. Tap one to reopen its report and send it again.</p>
  <div class="card">${list.length ? list.map(v => `<div class="item" data-act="hopen" data-id="${esc(v.id)}"><div><b${dir(v.teacher)}>${esc(v.teacher)}</b><div class="small mut">${esc(SCHOOLS[v.school] ? SCHOOLS[v.school].short : "")} · ${esc(v.toolId === "walk" ? "Walkthrough" : v.toolLabel || "Class visit")}</div></div><div style="text-align:right"><span class="tag">${esc(nice(v.date))}</span><div class="small mut">${v.done && v.done.email ? "emailed" : ""}</div></div></div>`).join("") : `<p class="empty">No visits saved yet. Finish a class visit or walkthrough and it appears here.</p>`}</div>`;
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
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); st.bip = e; if (st.view === "settings") render(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });

/* ---------- boot ---------- */
function boot() {
  try { st.V = JSON.parse(localStorage.getItem("nabd.V") || "null"); st.W = JSON.parse(localStorage.getItem("nabd.W") || "null"); } catch (e) { }
  if (!ready()) { render(); return; }
  if (st.V) st.school = st.V.school;
  loadSchool(st.school); loadVisits();
  api("signature").then(r => { window.NABD_SIGN = r.src; }).catch(() => { });
  const other = st.school === "amjad" ? "nahda" : "amjad"; setTimeout(() => loadSchool(other), 1200);
}
boot();
}
