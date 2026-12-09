/* Nabd report renderer: draws A4 pages on canvas (Arabic-safe), then wraps them in a PDF. */
(function () {
  const W = 1240, H = 1754, M = 72, FOOT = 70;
  const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif';
  const TEAL = "#0d5b70", GREEN = "#6f9a25", INK = "#1d2a30", MUTED = "#5f6f76", LINE = "#d5dee2", SOFT = "#eef5f7";
  const isAr = s => /[؀-ۿ]/.test(s || "");
  const imgCache = {};
  function loadImg(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    return imgCache[src];
  }

  function Doc() {
    this.pages = []; this.newPage();
  }
  Doc.prototype.newPage = function () {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    this.c = c; this.g = g; this.y = M; this.pages.push(c);
    if (this.pages.length > 1 && this.onPage) this.onPage(this);
  };
  Doc.prototype.ensure = function (h) { if (this.y + h > H - M - FOOT) this.newPage(); };
  Doc.prototype.font = function (size, weight) { this.g.font = `${weight || 400} ${size}px ${FONT}`; };
  /* wrap text into lines that fit width */
  Doc.prototype.lines = function (txt, w, size, weight) {
    this.font(size, weight); const out = [];
    String(txt || "").split(/\n/).forEach(par => {
      const words = par.split(/\s+/); let line = "";
      words.forEach(wd => {
        const t = line ? line + " " + wd : wd;
        if (this.g.measureText(t).width > w && line) { out.push(line); line = wd; } else line = t;
      });
      out.push(line);
    });
    return out;
  };
  /* draw wrapped text box; returns height used */
  Doc.prototype.text = function (txt, x, y, w, o = {}) {
    const size = o.size || 22, lh = Math.round(size * (o.lh || 1.45));
    const ls = this.lines(txt, w, size, o.weight); const g = this.g;
    const rtl = o.rtl != null ? o.rtl : isAr(txt);
    g.fillStyle = o.color || INK; g.textBaseline = "top"; g.direction = rtl ? "rtl" : "ltr";
    g.textAlign = o.align || (rtl ? "right" : "left");
    const ax = g.textAlign === "right" ? x + w : g.textAlign === "center" ? x + w / 2 : x;
    ls.forEach((l, i) => g.fillText(l, ax, y + i * lh));
    g.direction = "ltr"; g.textAlign = "left";
    return ls.length * lh;
  };
  Doc.prototype.measure = function (txt, w, o = {}) {
    const size = o.size || 22; return this.lines(txt, w, size, o.weight).length * Math.round(size * (o.lh || 1.45));
  };
  Doc.prototype.rect = function (x, y, w, h, fill, stroke) {
    const g = this.g; if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); }
  };
  Doc.prototype.section = function (title) {
    this.ensure(90); this.y += 18;
    this.rect(M, this.y, 8, 34, GREEN);
    this.text(title, M + 22, this.y + 1, W - 2 * M - 22, { size: 27, weight: 700, color: TEAL, rtl: false, align: "left" });
    if (isAr(title)) { /* arabic titles: right aligned */ }
    this.y += 52;
  };
  Doc.prototype.field = function (label, value, opt = {}) {
    if (!value) return;
    const w = W - 2 * M; const h = this.measure(value, w - 24, { size: 21 }) + 46;
    this.ensure(h);
    this.text(label, M, this.y, w, { size: 18, weight: 600, color: MUTED, rtl: isAr(label) });
    this.rect(M, this.y + 30, w, h - 34, SOFT);
    this.text(value, M + 12, this.y + 38, w - 24, { size: 21 });
    this.y += h + 10;
  };

  async function render(v) {
    await (document.fonts && document.fonts.load ? Promise.all([document.fonts.load(`400 20px "IBM Plex Sans Arabic"`), document.fonts.load(`700 20px "IBM Plex Sans Arabic"`)]).catch(() => {}) : 0);
    const [logoS, logoC, sign] = await Promise.all([loadImg(v.school.logo), loadImg("msc.png"), (window.NABD_SIGN ? loadImg(window.NABD_SIGN) : Promise.resolve(null))]);
    const d = new Doc(); const T = v.tool;
    const small = doc => { /* running header on later pages */
      if (logoS) doc.g.drawImage(logoS, M, 30, 60 * logoS.width / logoS.height, 60);
      doc.text(v.title + " · " + v.teacher.name, M + 100, 44, W - 2 * M - 100, { size: 19, color: MUTED, align: "right", rtl: false });
      doc.rect(M, 104, W - 2 * M, 2, LINE); doc.y = 130;
    };
    d.onPage = small;

    /* header */
    const lh = 150;
    if (logoS) d.g.drawImage(logoS, M, M - 20, lh * logoS.width / logoS.height, lh);
    if (logoC) d.g.drawImage(logoC, W - M - 130, M - 10, 130, 130 * logoC.height / logoC.width);
    d.text(v.title, M + 200, M + 6, W - 2 * M - 400, { size: 36, weight: 700, color: TEAL, align: "center", rtl: false });
    d.text(T.title, M + 200, M + 56, W - 2 * M - 400, { size: 22, color: INK, align: "center" });
    d.text(v.school.name + " · Al-Motaqadimah Schools Company", M + 200, M + 92, W - 2 * M - 400, { size: 18, color: MUTED, align: "center", rtl: false });
    d.y = M + lh + 6; d.rect(M, d.y, W - 2 * M, 6, TEAL); d.rect(M, d.y + 6, W - 2 * M, 3, GREEN); d.y += 30;

    /* info grid */
    const info = [["Teacher", v.teacher.name], ["Subject", v.subject], ["Grade / class", v.grade], ["Date", v.dateText],
      ["Period / time", v.period], ["Week", v.week], ["Lesson topic", v.topic], ["Observer", "Mohamed Saber Ramadan – Academic Director"]]
      .concat((v.extra || []));
    const cw = (W - 2 * M - 20) / 2; let col = 0, rowY = d.y, rowH = 0;
    info.forEach(([k, val]) => {
      const h = d.measure(val || "—", cw - 190, { size: 21 }) + 18;
      const x = M + col * (cw + 20);
      d.rect(x, rowY, cw, h, null, LINE);
      d.text(k, x + 12, rowY + 9, 170, { size: 18, weight: 600, color: MUTED, rtl: false });
      d.text(val || "—", x + 180, rowY + 9, cw - 190, { size: 21 });
      rowH = Math.max(rowH, h); col++;
      if (col === 2) { col = 0; rowY += rowH; rowH = 0; }
    });
    d.y = rowY + rowH + 24;

    /* score band */
    const s = v.summary;
    d.ensure(130); d.rect(M, d.y, W - 2 * M, 110, TEAL);
    const cells = s.cells; const cwid = (W - 2 * M) / cells.length;
    cells.forEach(([lab, val], i) => {
      d.text(val, M + i * cwid, d.y + 14, cwid, { size: 38, weight: 700, color: "#fff", align: "center", rtl: false });
      d.text(lab, M + i * cwid, d.y + 66, cwid, { size: 18, color: "#cfe7ee", align: "center", rtl: false });
    });
    d.y += 134;

    /* DL extras before observation */
    if (T.kind === "dl") {
      const f = v.data.focus || [];
      if (f.length) d.field(T.rtl ? "محور الزيارة" : "Visit focus", f.join(" · "));
      T.pre.forEach(([k, lab]) => d.field(lab, (v.data.pre || {})[k]));
    }

    /* observation table */
    d.section(T.kind === "dl" ? (T.rtl ? "الملاحظة" : "Observation") : (T.rtl ? "المؤشرات" : "Indicators"));
    const rtl = !!T.rtl;
    const cols = T.kind === "dl" ? [300, 120, W - 2 * M - 420] : [430, 110, W - 2 * M - 540];
    const drawRow = (cellsTxt, opts) => {
      const hs = cellsTxt.map((t, i) => d.measure(t, cols[i] - 24, { size: opts.size || 20, weight: opts.weight }));
      const h = Math.max(...hs) + 22; d.ensure(h);
      let x = M; const order = rtl ? [2, 1, 0] : [0, 1, 2];
      order.forEach(i => {
        d.rect(x, d.y, cols[i], h, opts.fill || null, LINE);
        d.text(cellsTxt[i], x + 12, d.y + 11, cols[i] - 24, { size: opts.size || 20, weight: i === 0 ? 600 : opts.weight, color: opts.color, align: i === 1 ? "center" : undefined });
        x += cols[i];
      });
      d.y += h;
    };
    const lab = n => (T.scale.find(o => o.v === n) || {}).t || "—";
    if (T.kind === "rubric") {
      drawRow(T.rtl ? ["المؤشر", "التقدير", "الشواهد والملاحظات"] : ["Indicator", "Rating", "Evidence and notes"], { fill: SOFT, weight: 700, size: 19, color: TEAL });
      T.items.forEach(it => {
        const r = (v.data.ratings || {})[it.n]; const ev = ((v.data.ev || {})[it.n] || []).join(", ");
        const note = (v.data.notes || {})[it.n] || "";
        const desc = r > 0 ? it.r[r - 1] : "";
        drawRow([(String(it.n).includes(".") ? it.n + " " : it.n + ". ") + it.title + "\n" + it.domain, r == null ? "—" : lab(r) + (T.levels && r > 0 ? "\n" + T.levels[r - 1] : ""), [ev && "✓ " + ev, note, desc && (T.rtl ? "المستوى: " : "Level: ") + desc].filter(Boolean).join("\n") || "—"], {});
      });
    } else {
      T.groups.forEach(gp => {
        drawRow([gp.name, "", ""], { fill: SOFT, weight: 700, size: 19, color: TEAL });
        gp.items.forEach(it => {
          const r = (v.data.ratings || {})[it.k];
          drawRow([it.title, r == null ? "—" : lab(r), [(v.data.notes || {})[it.k], it.look].filter(Boolean).join("\n")], {});
        });
      });
      d.y += 16;
      const vq = (v.data.voice || []);
      if (vq.length || v.data.voiceText) {
        d.section(T.rtl ? "صوت الطلاب" : "Student voice");
        if (vq.length) d.field(T.rtl ? "الأسئلة المطروحة" : "Questions asked", vq.join(" · "));
        d.field(T.voiceLabel, v.data.voiceText);
      }
    }
    d.y += 10;

    /* student voice (tap counts) */
    const sv = v.data.sv || {}; const svq = v.data.svq || [];
    const svRows = Object.keys(sv).filter(i => (sv[i][0] + sv[i][1]) > 0 && svq[i]);
    if (svRows.length) {
      d.section(T.rtl ? "صوت الطلاب" : "Student voice");
      svRows.forEach(i => d.field(svq[i], (T.rtl ? `${sv[i][0]} من ${sv[i][0] + sv[i][1]} أجابوا بنعم` : `${sv[i][0]} of ${sv[i][0] + sv[i][1]} said yes`) + ` (${Math.round(sv[i][0] / (sv[i][0] + sv[i][1]) * 100)}%)`));
    }
    /* debrief */
    d.section(T.kind === "dl" ? (T.rtl ? "الحوار المهني بعد الزيارة" : "Post-visit professional conversation") : (T.rtl ? "ملحق المداولة الإشرافية وخطة التحسين" : "Observation debrief & improvement plan"));
    T.debrief.forEach(([k, l]) => d.field(l, (v.data.debrief || {})[k]));
    d.field("Follow-up date", v.followUpText);

    /* development plan */
    const p = v.plan;
    if (p && (p.goal || (p.actions || []).length)) {
      d.section("Professional development plan");
      d.field("Development goal", p.goal);
      (p.actions || []).forEach((a, i) => {
        d.field(`Action ${i + 1}${a.timeline ? " · " + a.timeline : ""}`, [a.action, a.support && "Support: " + a.support, a.evidence && "Evidence: " + a.evidence].filter(Boolean).join("\n"));
      });
    }

    /* signatures */
    d.ensure(300); d.y += 20;
    const bw = (W - 2 * M - 40) / 2;
    d.text("Observer", M, d.y, bw, { size: 18, weight: 600, color: MUTED, rtl: false });
    d.text("Teacher acknowledgement", M + bw + 40, d.y, bw, { size: 18, weight: 600, color: MUTED, rtl: false });
    if (sign) d.g.drawImage(sign, M, d.y + 26, 200, 200 * sign.height / sign.width);
    const sy = d.y + 200;
    d.rect(M, sy, bw, 2, INK); d.rect(M + bw + 40, sy, bw, 2, INK);
    d.text("Mohamed Saber Ramadan", M, sy + 12, bw, { size: 23, weight: 700, rtl: false });
    d.text("Academic Director", M, sy + 46, bw, { size: 20, color: MUTED, rtl: false });
    d.text(v.teacher.name, M + bw + 40, sy + 12, bw, { size: 23, weight: 700 });
    d.text("Signature / date", M + bw + 40, sy + 46, bw, { size: 20, color: MUTED, rtl: false });
    d.y = sy + 90;

    /* footers */
    d.pages.forEach((c, i) => {
      const g = c.getContext("2d"); d.g = g;
      d.rect(M, H - M - 30, W - 2 * M, 2, LINE);
      d.text("Al-Motaqadimah Schools Company · " + v.school.name + " · " + T.source, M, H - M - 18, W - 2 * M - 160, { size: 16, color: MUTED, rtl: false });
      d.text(`Page ${i + 1} of ${d.pages.length}`, W - M - 160, H - M - 18, 160, { size: 16, color: MUTED, align: "right", rtl: false });
    });
    return d.pages;
  }

  /* ---- one-to-one meeting record (المداولة الإشرافية) ---- */
  async function renderMeeting(v) {
    await (document.fonts && document.fonts.load ? Promise.all([document.fonts.load(`400 20px "IBM Plex Sans Arabic"`), document.fonts.load(`700 20px "IBM Plex Sans Arabic"`)]).catch(() => {}) : 0);
    const [logoS, logoC, sign, tsig] = await Promise.all([loadImg(v.school.logo), loadImg("msc.png"), (window.NABD_SIGN ? loadImg(window.NABD_SIGN) : Promise.resolve(null)), (v.sig ? loadImg(v.sig) : Promise.resolve(null))]);
    const ar = !!v.ar; const L = (a, e) => ar ? a : e; const d = new Doc(); const w = W - 2 * M;
    const title = L("محضر المداولة الإشرافية", "One-to-One Meeting Record");
    d.onPage = doc => { if (logoS) doc.g.drawImage(logoS, M, 30, 60 * logoS.width / logoS.height, 60); doc.text(title + " · " + v.teacher.name, M + 100, 44, w - 100, { size: 19, color: MUTED, align: "right", rtl: false }); doc.rect(M, 104, w, 2, LINE); doc.y = 130; };
    const lh = 150;
    if (logoS) d.g.drawImage(logoS, M, M - 20, lh * logoS.width / logoS.height, lh);
    if (logoC) d.g.drawImage(logoC, W - M - 130, M - 10, 130, 130 * logoC.height / logoC.width);
    d.text(title, M + 200, M + 10, w - 400, { size: 36, weight: 700, color: TEAL, align: "center" });
    d.text(L("لقاء فردي بعد الزيارة لتقديم التوصيات والاتفاق على إجراءات التحسين", "Post-visit conversation: recommendations and agreed improvement actions"), M + 200, M + 62, w - 400, { size: 19, color: INK, align: "center" });
    d.text(v.school.name + " · Al-Motaqadimah Schools Company", M + 200, M + 104, w - 400, { size: 17, color: MUTED, align: "center", rtl: false });
    d.y = M + lh + 6; d.rect(M, d.y, w, 6, TEAL); d.rect(M, d.y + 6, w, 3, GREEN); d.y += 30;
    const info = [[L("المعلم", "Teacher"), v.teacher.name], [L("المادة", "Subject"), v.subject], [L("تاريخ المداولة", "Meeting date"), v.date], [L("الوقت", "Time"), v.time], [L("الزيارة المرتبطة", "Linked visit"), v.visit], [L("الأسبوع", "Week"), v.week],
      [L("المشرف", "Observer"), L("محمد صابر رمضان – المدير الأكاديمي", "Mohamed Saber Ramadan – Academic Director")], [L("موعد المتابعة", "Follow-up"), v.followUp]];
    const cw = (w - 20) / 2; let col = 0, rowY = d.y, rowH = 0;
    info.forEach(([k, val]) => { const h = d.measure(val || "—", cw - 190, { size: 20 }) + 18; const x = ar ? M + (1 - col) * (cw + 20) : M + col * (cw + 20);
      d.rect(x, rowY, cw, h, null, LINE);
      if (ar) { d.text(k, x + cw - 172, rowY + 9, 160, { size: 17, weight: 600, color: MUTED, rtl: true }); d.text(val || "—", x + 12, rowY + 9, cw - 190, { size: 20 }); }
      else { d.text(k, x + 12, rowY + 9, 170, { size: 17, weight: 600, color: MUTED, rtl: false }); d.text(val || "—", x + 180, rowY + 9, cw - 190, { size: 20 }); }
      rowH = Math.max(rowH, h); col++; if (col === 2) { col = 0; rowY += rowH; rowH = 0; } });
    d.y = rowY + rowH + 20;
    const sec = t => { d.ensure(90); d.y += 14; d.rect(ar ? W - M - 8 : M, d.y, 8, 34, GREEN); d.text(t, ar ? M : M + 22, d.y + 1, w - 22, { size: 26, weight: 700, color: TEAL }); d.y += 50; };
    const list = items => { (items || []).forEach(x => { const h = d.measure("• " + x, w - 24, { size: 21 }) + 14; d.ensure(h); d.rect(M, d.y, w, h - 4, SOFT); d.text("• " + x, M + 12, d.y + 6, w - 24, { size: 21 }); d.y += h; }); };
    sec(L("ملخص الزيارة", "Visit summary"));
    if (v.strengths) d.field(L("نقاط القوة", "Strengths"), v.strengths);
    if (v.priorities) d.field(L("أولويات التحسين", "Improvement priorities"), v.priorities);
    sec(L("تأمل المعلم واستجابته", "Teacher's reflection")); list(v.reflection);
    sec(L("التوصيات والإرشادات المقدمة", "Tips and recommendations given")); list(v.tips);
    sec(L("الإجراءات المتفق عليها", "Agreed actions")); list((v.actions || []).map(a => `${a.text} — ${L("قبل", "by")} ${a.due}`));
    sec(L("الدعم المقدم", "Support offered")); list(v.support);
    /* signatures */
    d.ensure(320); d.y += 24; const bw = (w - 40) / 2; const xO = ar ? M + bw + 40 : M, xT = ar ? M : M + bw + 40;
    d.text(L("المشرف", "Observer"), xO, d.y, bw, { size: 18, weight: 600, color: MUTED });
    d.text(L("المعلم: أقرّ بحضور المداولة واستلام التوصيات", "Teacher: I attended the meeting and received the recommendations"), xT, d.y, bw, { size: 18, weight: 600, color: MUTED });
    if (sign) d.g.drawImage(sign, xO, d.y + 30, 200, 200 * sign.height / sign.width);
    if (tsig) d.g.drawImage(tsig, xT, d.y + 34, 330, 330 * tsig.height / tsig.width);
    else if (v.declined) d.text(L("رفض المعلم التوقيع", "Teacher declined to sign"), xT, d.y + 100, bw, { size: 22, weight: 700, color: "#a61b1b" });
    const sy = d.y + 210; d.rect(xO, sy, bw, 2, INK); d.rect(xT, sy, bw, 2, INK);
    d.text(L("محمد صابر رمضان", "Mohamed Saber Ramadan"), xO, sy + 12, bw, { size: 23, weight: 700 }); d.text(L("المدير الأكاديمي", "Academic Director"), xO, sy + 46, bw, { size: 20, color: MUTED });
    d.text(v.teacher.name, xT, sy + 12, bw, { size: 23, weight: 700 }); d.text(v.date, xT, sy + 46, bw, { size: 20, color: MUTED, rtl: false, align: ar ? "right" : "left" });
    d.pages.forEach((c, i) => { d.g = c.getContext("2d"); d.rect(M, H - M - 30, w, 2, LINE);
      d.text("Al-Motaqadimah Schools Company · " + v.school.name + " · Nabd", M, H - M - 18, w - 160, { size: 16, color: MUTED, rtl: false });
      d.text(`Page ${i + 1} of ${d.pages.length}`, W - M - 160, H - M - 18, 160, { size: 16, color: MUTED, align: "right", rtl: false }); });
    return d.pages;
  }

  /* ---- minimal PDF writer: one JPEG per A4 page ---- */
  function dataUrlBytes(u) { const b = atob(u.split(",")[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function pdfFromCanvases(canvases, quality) {
    const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
    const push = x => { const u = typeof x === "string" ? enc.encode(x) : x; parts.push(u); len += u.length; };
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const n = canvases.length; const pageIds = canvases.map((_, i) => 3 + i * 3);
    const obj = (id, body) => { offs[id] = len; push(`${id} 0 obj\n`); body(); push("\nendobj\n"); };
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => push(`<< /Type /Pages /Kids [${pageIds.map(i => i + " 0 R").join(" ")}] /Count ${n} >>`));
    const pw = 595.28, ph = 841.89;
    canvases.forEach((c, i) => {
      const pid = 3 + i * 3, cid = pid + 1, iid = pid + 2;
      const jpg = dataUrlBytes(c.toDataURL("image/jpeg", quality));
      obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
      const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q`;
      obj(cid, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
      obj(iid, () => { push(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push("\nendstream"); });
    });
    const total = 3 + n * 3; const xref = len;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
    push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }

  window.NabdReport = {
    async buildMeeting(v) {
      const pages = await renderMeeting(v);
      let q = 0.8, blob = pdfFromCanvases(pages, q);
      while (blob.size > 600000 && q > 0.45) { q -= 0.12; blob = pdfFromCanvases(pages, q); }
      return { pages, blob };
    },
    async build(v) {
      const pages = await render(v);
      let q = 0.78, blob = pdfFromCanvases(pages, q);
      while (blob.size > 600000 && q > 0.45) { q -= 0.12; blob = pdfFromCanvases(pages, q); }
      return { pages, blob };
    }
  };
})();
