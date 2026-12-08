/* מנוע "סרטון הלוח": לוח מחיק שעליו יד עם טוש כותבת ומשרטטת צעד אחרי צעד,
   מורה שעומדת ליד הלוח, קריינות מקבצי אודיו, וכתוביות בעברית.
   אותו מנוע משמש גם לשרטוטים הקטנים שליד השאלות (MS.board.figure). */
window.MS = window.MS || {};
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  /* צבעים קבועים לפי תפקיד: נתון (כחול), מבוקש (אדום), תוצאה (ירוק), הדגשה (כתום) */
  const COL = {
    chalk: '#1f2a3a', ink: '#1f2a3a', given: '#2563eb', blue: '#2563eb', find: '#d63a3a', red: '#d63a3a',
    res: '#15803d', green: '#15803d', yellow: '#c76a06', hl: '#c76a06', purple: '#7c3aed', dim: 'rgba(31,42,58,.4)', soft: 'rgba(31,42,58,.13)'
  };
  const col = c => (c ? COL[c] || c : COL.ink);
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const HEB = /[֐-׿]/;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmt = n => (n < 0 ? '−' + Math.abs(n) : String(n));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }

  /* טקסט עם נוסחאות: מה שבין $...$ נכתב ב-KaTeX, וכל השאר כטקסט רגיל */
  function rich(s) {
    return String(s).split(/\$([^$]+)\$/).map((part, i) => {
      if (i % 2 === 0) return esc(part);
      try { return window.katex ? katex.renderToString(part, { throwOnError: false }) : esc(part); } catch (e) { return esc(part); }
    }).join('');
  }
  /* כתוביות: קטעים באנגלית/מתמטיקה מבודדים משמאל לימין, כדי שלא יתהפכו בתוך טקסט עברי */
  function iso(text) {
    return esc(text).replace(/(?:[A-Za-z0-9(]|−(?=\d))[A-Za-z0-9()\-−,.=+·\/²√₁₂° ]*[A-Za-z0-9)²₁₂°]|[A-Za-z0-9]/g, m => `<bdi dir="ltr">${m}</bdi>`);
  }

  /* ---------- פריסה: איפה השרטוט ואיפה "המחברת" של הנוסחאות ---------- */
  function layout(view, mode, opts) {
    const [x0, x1, y0, y1] = view;
    opts = opts || {};
    let W, H, plane, notes = null;
    if (mode === 'fig') {
      W = 480; plane = { x: 16, y: 16, w: 448, h: Math.min(420, (y1 - y0) * 448 / (x1 - x0)) };
      H = plane.h + 32;
    } else if (mode === 'port') {
      W = 500; plane = { x: 14, y: 14, w: 472, h: Math.min(opts.wide ? 320 : 380, (y1 - y0) * 472 / (x1 - x0)) };
      notes = { x: 20, y: plane.y + plane.h + 34, w: 460, lh: 47, fs: 31, rows: 7 };
      H = notes.y + notes.lh * notes.rows + 14;
    } else {
      W = 900; H = 500;
      plane = opts.wide ? { x: 14, y: 16, w: 470, h: 468 } : { x: 14, y: 16, w: 520, h: 468 };
      const nx = plane.x + plane.w + 30;
      notes = { x: nx, y: 30, w: W - nx - 18, lh: 48, fs: 28, rows: 9 };
    }
    const s = Math.min(plane.w / (x1 - x0), plane.h / (y1 - y0));
    const ox = plane.x + (plane.w - (x1 - x0) * s) / 2;
    const oy = plane.y + (plane.h - (y1 - y0) * s) / 2;
    return { W, H, plane, notes, s, view, X: x => ox + (x - x0) * s, Y: y => oy + (y1 - y) * s, mode };
  }

  function marker(ctx, c) {
    const key = 'm' + c.replace(/[^a-z0-9]/gi, '');
    if (!ctx.markers[key]) {
      const m = el('marker', { id: ctx.id + key, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, ctx.defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
      ctx.markers[key] = 'url(#' + ctx.id + key + ')';
    }
    return ctx.markers[key];
  }

  /* ---------- ציור פעולה אחת. מחזיר רשימת "תנועות" לאנימציה ---------- */
  function draw(ctx, a) {
    const { L, g } = ctx;
    const out = [];
    const P = p => [L.X(p[0]), L.Y(p[1])];
    const color = col(a.col);
    const fsz = L.mode === 'fig' ? 21 : 25;

    if (a.t === 'axes') {
      const grp = el('g', { class: 'axes' }, g.under);
      const [x0, x1, y0, y1] = L.view, st = a.step || 1;
      const every = Math.max(1, Math.ceil(26 / (st * L.s)));
      if (!a.nogrid) {
        for (let x = Math.ceil(x0 / st) * st; x <= x1 + 1e-9; x += st) el('line', { x1: L.X(x), y1: L.Y(y0), x2: L.X(x), y2: L.Y(y1), stroke: COL.soft, 'stroke-width': 1 }, grp);
        for (let y = Math.ceil(y0 / st) * st; y <= y1 + 1e-9; y += st) el('line', { x1: L.X(x0), y1: L.Y(y), x2: L.X(x1), y2: L.Y(y), stroke: COL.soft, 'stroke-width': 1 }, grp);
      }
      const ax = { stroke: COL.dim, 'stroke-width': 2, 'marker-end': marker(ctx, COL.dim) };
      const hasX = y0 <= 0 && y1 >= 0 && !a.noy0, hasY = x0 <= 0 && x1 >= 0 && !a.nox0;
      if (hasX) el('line', Object.assign({ x1: L.X(x0), y1: L.Y(0), x2: L.X(x1), y2: L.Y(0) }, ax), grp);
      if (hasY) el('line', Object.assign({ x1: L.X(0), y1: L.Y(y0), x2: L.X(0), y2: L.Y(y1) }, ax), grp);
      const lab = { fill: COL.dim, 'font-size': 15, class: 'hand' };
      if (!a.nonum) {
        for (let x = Math.ceil(x0 / st) * st; x <= x1 - st / 2; x += st) {
          if (Math.abs(x) < 1e-9 || Math.round(x / st) % every || !hasX) continue;
          el('line', { x1: L.X(x), y1: L.Y(0) - 4, x2: L.X(x), y2: L.Y(0) + 4, stroke: COL.dim }, grp);
          el('text', Object.assign({ x: L.X(x), y: L.Y(0) + 18, 'text-anchor': 'middle' }, lab), grp).textContent = fmt(+x.toFixed(4));
        }
        for (let y = Math.ceil(y0 / st) * st; y <= y1 - st / 2; y += st) {
          if (Math.abs(y) < 1e-9 || Math.round(y / st) % every || !hasY) continue;
          el('line', { x1: L.X(0) - 4, y1: L.Y(y), x2: L.X(0) + 4, y2: L.Y(y), stroke: COL.dim }, grp);
          el('text', Object.assign({ x: L.X(0) - 8, y: L.Y(y) + 5, 'text-anchor': 'end' }, lab), grp).textContent = fmt(+y.toFixed(4));
        }
      }
      if (hasX) el('text', Object.assign({ x: L.X(x1) - 6, y: L.Y(0) - 10, 'text-anchor': 'end' }, lab, { 'font-size': 19 }), grp).textContent = a.xl || 'x';
      if (hasY) el('text', Object.assign({ x: L.X(0) + 10, y: L.Y(y1) + 16 }, lab, { 'font-size': 19 }), grp).textContent = 'y';
      out.push({ kind: 'fade', node: grp });
    }

    else if (a.t === 'seg' || a.t === 'line' || a.t === 'arrow') {
      let A = a.a, B = a.b;
      if (a.t === 'line') { // ישר אינסופי: חותכים אותו לגבולות הלוח
        const [x0, x1, y0, y1] = L.view;
        if (a.x !== undefined) { A = [a.x, y0]; B = [a.x, y1]; }
        else {
          let m = a.m, b = a.c;
          if (m === undefined) { m = (B[1] - A[1]) / (B[0] - A[0]); b = A[1] - m * A[0]; }
          const pts = [];
          const push = (x, y) => { if (x >= x0 - 1e-9 && x <= x1 + 1e-9 && y >= y0 - 1e-9 && y <= y1 + 1e-9) pts.push([x, y]); };
          push(x0, m * x0 + b); push(x1, m * x1 + b);
          if (m !== 0) { push((y0 - b) / m, y0); push((y1 - b) / m, y1); }
          pts.sort((p, q) => p[0] - q[0]);
          if (pts.length < 2) return out;
          A = pts[0]; B = pts[pts.length - 1];
        }
      }
      const [ax, ay] = P(A), [bx, by] = P(B);
      const n = el('path', { d: `M${ax},${ay} L${bx},${by}`, stroke: color, 'stroke-width': a.w || 3, fill: 'none', 'stroke-linecap': 'round' }, a.under ? g.under : g.lines);
      if (a.dash) n.setAttribute('stroke-dasharray', '9 8');
      if (a.t === 'arrow' || a.arr) n.setAttribute('marker-end', marker(ctx, color));
      if (a.op) n.setAttribute('stroke-opacity', a.op);
      out.push({ kind: a.dash ? 'trace' : 'stroke', node: n, col: color });
    }

    else if (a.t === 'poly') {
      const d = a.pts.map((p, i) => (i ? 'L' : 'M') + P(p).join(',')).join(' ') + ' Z';
      const n = el('path', { d, fill: a.fill ? col(a.fill) : 'none', 'fill-opacity': a.fill ? (a.fo || .16) : 0, stroke: a.nostroke ? 'none' : color, 'stroke-width': a.w || 3, 'stroke-linejoin': 'round' }, g.lines);
      if (a.dash) n.setAttribute('stroke-dasharray', '9 8');
      out.push({ kind: a.nostroke ? 'fade' : 'stroke', node: n, col: color });
    }

    else if (a.t === 'circle') {
      const [cx, cy] = P(a.c), r = a.r * L.s;
      const n = el('path', { d: `M${cx + r},${cy} A${r},${r} 0 1 0 ${cx - r},${cy} A${r},${r} 0 1 0 ${cx + r},${cy}`, stroke: color, 'stroke-width': a.w || 2.5, fill: 'none' }, g.lines);
      if (a.dash) n.setAttribute('stroke-dasharray', '8 7');
      out.push({ kind: 'stroke', node: n, col: color });
    }

    else if (a.t === 'fn' || a.t === 'area') { // גרף של פונקציה, או שטח מתחת לגרף
      const x0 = a.x0 !== undefined ? a.x0 : L.view[0], x1 = a.x1 !== undefined ? a.x1 : L.view[1];
      const N = 90, pts = [];
      for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N; pts.push(P([x, a.f(x)])); }
      if (a.t === 'fn') {
        const n = el('path', { d: 'M' + pts.map(p => p.join(',')).join(' L'), stroke: color, 'stroke-width': a.w || 3, fill: 'none', 'stroke-linejoin': 'round' }, g.lines);
        out.push({ kind: 'stroke', node: n, col: color });
      } else {
        const base = a.base || 0;
        const d = `M${L.X(x0)},${L.Y(base)} L` + pts.map(p => p.join(',')).join(' L') + ` L${L.X(x1)},${L.Y(base)} Z`;
        const n = el('path', { d, fill: color, 'fill-opacity': a.fo || .22, stroke: 'none' }, g.under);
        out.push({ kind: 'fade', node: n });
      }
    }

    else if (a.t === 'pt') {
      const [x, y] = P(a.p);
      const grp = el('g', {}, g.top);
      el('circle', { cx: x, cy: y, r: a.r || 5, fill: color }, grp);
      const label = (a.l || '') + (a.c ? a.c : (a.coords ? `(${fmt(a.p[0])},${fmt(a.p[1])})` : ''));
      const pos = a.pos || 'ne';
      const d = { n: [0, -13, 'middle'], s: [0, 26, 'middle'], e: [11, 7, 'start'], w: [-11, 7, 'end'], ne: [8, -9, 'start'], nw: [-8, -9, 'end'], se: [8, 24, 'start'], sw: [-8, 24, 'end'] }[pos];
      if (label) {
        const w = label.length * fsz * .47;
        let tx = x + d[0];
        const left = d[2] === 'start' ? tx : d[2] === 'end' ? tx - w : tx - w / 2;
        const maxX = L.notes && L.mode === 'land' ? L.notes.x - 20 : L.W - 6;
        if (left < 6) tx += 6 - left;
        if (left + w > maxX) tx -= left + w - maxX;
        const maxY = L.notes && L.mode === 'port' ? L.plane.y + L.plane.h + 18 : L.H - 6;
        const ty = Math.max(fsz, Math.min(maxY, y + d[1]));
        el('text', { x: tx, y: ty, 'text-anchor': d[2], fill: color, 'font-size': fsz, class: 'hand' }, grp).textContent = label;
      }
      out.push({ kind: 'pop', node: grp, at: [x, y] });
    }

    else if (a.t === 'right') {
      const [vx, vy] = P(a.v), [px, py] = P(a.a), [qx, qy] = P(a.b);
      const u = norm(px - vx, py - vy), w = norm(qx - vx, qy - vy), k = 14;
      const c = a.col ? color : COL.hl;
      const n = el('path', { d: `M${vx + u[0] * k},${vy + u[1] * k} L${vx + u[0] * k + w[0] * k},${vy + u[1] * k + w[1] * k} L${vx + w[0] * k},${vy + w[1] * k}`, stroke: c, 'stroke-width': 2.4, fill: 'none' }, g.top);
      out.push({ kind: 'stroke', node: n, col: c });
    }

    else if (a.t === 'angle') { // קשת של זווית בקודקוד v, בין הקרניים va ו-vb
      const [vx, vy] = P(a.v), [px, py] = P(a.a), [qx, qy] = P(a.b);
      const u = norm(px - vx, py - vy), w = norm(qx - vx, qy - vy);
      const c = a.col ? color : COL.hl;
      const cross = u[0] * w[1] - u[1] * w[0], sweep = cross > 0 ? 1 : 0;
      let d = '';
      for (let i = 0; i < (a.n || 1); i++) {
        const r = (a.r || 24) + i * 5;
        d += `M${vx + u[0] * r},${vy + u[1] * r} A${r},${r} 0 0 ${sweep} ${vx + w[0] * r},${vy + w[1] * r} `;
      }
      const n = el('path', { d, stroke: c, 'stroke-width': 2.4, fill: 'none' }, g.top);
      out.push({ kind: 'stroke', node: n, col: c });
      if (a.l) {
        const bis = norm(u[0] + w[0], u[1] + w[1]), r = (a.r || 24) + (a.lr || 20);
        const tn = el('text', { x: vx + bis[0] * r, y: vy + bis[1] * r + 7, fill: c, 'font-size': fsz - 4, 'text-anchor': 'middle', class: 'hand' }, g.top);
        tn.textContent = a.l;
        out.push({ kind: 'fade', node: tn });
      }
    }

    else if (a.t === 'tick') {
      const [ax, ay] = P(a.a), [bx, by] = P(a.b);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, u = norm(bx - ax, by - ay), nn = [-u[1], u[0]];
      let d = '';
      for (let i = 0; i < (a.n || 1); i++) {
        const o = (i - ((a.n || 1) - 1) / 2) * 6, cx = mx + u[0] * o, cy = my + u[1] * o;
        d += `M${cx - nn[0] * 7},${cy - nn[1] * 7} L${cx + nn[0] * 7},${cy + nn[1] * 7} `;
      }
      const c = a.col ? color : COL.hl;
      const n = el('path', { d, stroke: c, 'stroke-width': 2.6 }, g.top);
      out.push({ kind: 'stroke', node: n, col: c });
    }

    else if (a.t === 'label') {
      const [x, y] = P(a.p);
      const heb = HEB.test(a.s);
      const n = el('text', { x, y, fill: color, 'font-size': a.fs || fsz - 3, 'text-anchor': a.anchor || 'middle', class: heb ? 'heb' : 'hand' }, g.top);
      if (heb) n.setAttribute('direction', 'rtl');
      n.textContent = a.s;
      out.push({ kind: 'write', node: n, col: color });
    }

    else if (a.t === 'note') {
      if (!ctx.notes) return out;
      const N = L.notes;
      if (ctx.noteRow >= N.rows) clearNotes(ctx);
      const row = ctx.noteRow++;
      const rtl = HEB.test(a.s.replace(/\$[^$]*\$/g, ''));
      const line = document.createElement('div');
      line.className = 'bn-line' + (a.box ? ' boxed' : '');
      line.style.top = 'calc(var(--lh) * ' + row + ')';
      line.style.color = color;
      line.innerHTML = `<span class="bn-in" dir="${rtl ? 'rtl' : 'ltr'}">${rich(a.s)}</span>`;
      ctx.notes.appendChild(line);
      const inner = line.firstChild;
      const fit = () => { inner.style.fontSize = ''; const w = inner.offsetWidth, max = line.clientWidth; if (w > max && max > 0) inner.style.fontSize = (100 * max / w) + '%'; };
      fit();
      out.push({ kind: 'note', node: inner, rtl, col: color, fit });
    }

    else if (a.t === 'clear') clearNotes(ctx);
    else if (a.t === 'wipe') { for (const k of ['under', 'lines', 'top']) g[k].innerHTML = ''; clearNotes(ctx); }

    else if (a.t === 'title') {
      const port = L.mode === 'port';
      const n = el('text', { x: L.W / 2, y: L.H / 2 - (a.sub ? 26 : 6), 'text-anchor': 'middle', fill: COL.ink, 'font-size': port ? 34 : 40, class: 'heb title', direction: 'rtl' }, g.top);
      n.textContent = a.s;
      if (a.sub) {
        const s2 = el('text', { x: L.W / 2, y: L.H / 2 + 24, 'text-anchor': 'middle', fill: COL.dim, 'font-size': port ? 22 : 24, class: 'heb', direction: 'rtl' }, g.top);
        s2.textContent = a.sub;
      }
      out.push({ kind: 'write', node: n, col: COL.ink });
    }
    return out;
  }
  function clearNotes(ctx) { ctx.noteRow = 0; if (ctx.notes) ctx.notes.innerHTML = ''; }

  let uid = 0;
  function makeSvg(L, cls) {
    const id = 'b' + (++uid);
    const svg = el('svg', { viewBox: `0 0 ${L.W} ${L.H}`, class: cls || 'board-svg', role: 'img', style: 'direction:ltr' });
    const defs = el('defs', {}, svg);
    const g = { under: el('g', {}, svg), lines: el('g', {}, svg), top: el('g', {}, svg) };
    return { svg, g, id, defs };
  }

  /* ---------- שרטוט סטטי לשאלות ---------- */
  function figure(spec) {
    const L = layout(spec.view, 'fig');
    const s = makeSvg(L);
    const ctx = { L, g: s.g, id: s.id, defs: s.defs, markers: {}, noteRow: 0 };
    for (const a of spec.items) draw(ctx, a);
    s.svg.setAttribute('aria-label', spec.alt || 'שרטוט');
    return s.svg;
  }
  /* תמונה ממוזערת של סרטון: המצב הסופי של השרטוט על הלוח */
  function thumb(video) {
    const L = layout(video.view, 'fig');
    const s = makeSvg(L, 'thumb-svg');
    const ctx = { L, g: s.g, id: s.id, defs: s.defs, markers: {}, noteRow: 0 };
    const acts = [...(video.init || []), ...video.steps.flatMap(st => st.do || [])];
    let start = 0; acts.forEach((a, i) => { if (a.t === 'wipe' && i < acts.length - 1) start = i + 1; });
    if (video.thumbFrom !== undefined) start = video.thumbFrom;
    for (const a of acts.slice(start)) if (!['note', 'clear', 'title', 'wipe'].includes(a.t)) draw(ctx, a);
    s.svg.setAttribute('aria-hidden', 'true');
    return s.svg;
  }

  /* ---------- המורה: דמות בפרופורציות אנושיות, עם הבעות פנים ויד שמצביעה על הלוח ---------- */
  const TEACHER = `<svg class="t-fig" viewBox="0 0 220 560" aria-hidden="true">
    <defs>
      <radialGradient id="tSkin" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#f7d6bf"/><stop offset="1" stop-color="#e2a988"/></radialGradient>
      <linearGradient id="tHair" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#5a3826"/><stop offset="1" stop-color="#2b1a12"/></linearGradient>
      <linearGradient id="tJk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#557495"/><stop offset="1" stop-color="#405c7b"/></linearGradient>
      <linearGradient id="tPt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34405a"/><stop offset="1" stop-color="#262f43"/></linearGradient>
    </defs>
    <ellipse cx="122" cy="551" rx="64" ry="7" fill="rgba(15,23,42,.16)"/>
    <path d="M84 64 Q80 18 121 16 Q162 18 158 64 L163 150 Q154 164 138 158 L136 104 L106 104 L104 158 Q88 164 79 150 Z" fill="url(#tHair)"/>
    <path d="M93 300 L97 532 L118 532 L121 334 L124 532 L145 532 L149 300 Z" fill="url(#tPt)"/>
    <path d="M95 529 h24 v9 q0 7 -7 7 h-22 q-6 0 -3 -7 z M124 529 h24 q6 0 6 7 q0 9 -9 9 h-21 z" fill="#1d2129"/>
    <path d="M157 146 Q172 210 167 288" stroke="url(#tJk)" stroke-width="21" stroke-linecap="round" fill="none"/>
    <path d="M161 288 q6 18 2 26 q-8 4 -11 -6 q-2 -12 9 -20z" fill="url(#tSkin)"/>
    <path d="M82 144 Q121 126 160 144 L154 252 Q156 282 154 306 L88 306 Q86 282 88 252 Z" fill="url(#tJk)"/>
    <path d="M107 132 L121 196 L135 132 Q121 140 107 132Z" fill="#f6f1e8"/>
    <path d="M105 133 L121 200 L112 158 L98 150 Z M137 133 L121 200 L130 158 L144 150 Z" fill="#3c5675"/>
    <path d="M88 252 Q121 262 154 252" stroke="#3a536f" stroke-width="2" fill="none" opacity=".6"/>
    <circle cx="121" cy="224" r="2.3" fill="#2f4560"/><circle cx="121" cy="244" r="2.3" fill="#2f4560"/>
    <path d="M111 96 L111 132 Q121 141 131 132 L131 96 Z" fill="url(#tSkin)"/>
    <path d="M111 120 Q121 128 131 120" stroke="#c98b6b" stroke-width="1.4" fill="none" opacity=".55"/>
    <path d="M108 134 Q121 156 134 134" stroke="#e8c76a" stroke-width="1.6" fill="none"/><circle cx="121" cy="152" r="2.6" fill="#e8c76a"/>
    <g class="t-head">
      <path d="M93 62 Q93 26 121 26 Q149 26 149 62 Q149 86 136 99 Q129 106 121 106 Q113 106 106 99 Q93 86 93 62Z" fill="url(#tSkin)"/>
      <circle cx="95" cy="70" r="5" fill="#e3a989"/><circle cx="147" cy="70" r="5" fill="#e3a989"/>
      <circle cx="95" cy="79" r="2" fill="#e8c76a"/><circle cx="147" cy="79" r="2" fill="#e8c76a"/>
      <ellipse cx="105" cy="81" rx="7" ry="4.5" fill="#f08f86" opacity=".22"/><ellipse cx="137" cy="81" rx="7" ry="4.5" fill="#f08f86" opacity=".22"/>
      <path d="M89 72 Q84 20 122 19 Q160 20 154 72 Q151 48 138 40 Q126 50 102 47 Q94 56 89 72Z" fill="url(#tHair)"/>
      <path d="M100 46 Q118 34 140 42" stroke="#6d4631" stroke-width="2" fill="none" opacity=".55"/>
      <g class="t-brows">
        <path class="t-brow-l" d="M101 53 Q108 49 115 51.5" stroke="#3b2417" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path class="t-brow-r" d="M127 51.5 Q134 49 141 53" stroke="#3b2417" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      </g>
      <g class="t-eyes">
        <path d="M102 63 Q108 58 115 63 Q108 67 102 63Z" fill="#fff"/><path d="M127 63 Q134 58 140 63 Q134 67 127 63Z" fill="#fff"/>
        <g class="t-iris"><circle cx="108.5" cy="62.8" r="3.1" fill="#6b4430"/><circle cx="133.5" cy="62.8" r="3.1" fill="#6b4430"/>
          <circle cx="108.5" cy="62.8" r="1.4" fill="#1b120d"/><circle cx="133.5" cy="62.8" r="1.4" fill="#1b120d"/>
          <circle cx="109.6" cy="61.7" r=".8" fill="#fff"/><circle cx="134.6" cy="61.7" r=".8" fill="#fff"/></g>
        <path d="M101 63 Q108 57 116 62.5 M126 62.5 Q134 57 141 63" stroke="#2a1a12" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <path d="M101 63 l-2.5 -1.6 M141 63 l2.5 -1.6" stroke="#2a1a12" stroke-width="1.3" stroke-linecap="round"/>
      </g>
      <path d="M121 64 Q119.5 73 117 77 Q120.5 80 124.5 78" stroke="#c8866a" stroke-width="1.7" fill="none" stroke-linecap="round"/>
      <g class="t-mouth">
        <ellipse class="t-mouth-in" cx="121" cy="89" rx="6.4" ry="4" fill="#7c2d2d"/>
        <rect class="t-teeth" x="116" y="85.6" width="10" height="2.4" rx="1" fill="#fbf7f2"/>
        <path class="t-lip-up" d="M112.5 87.5 Q117 84.5 121 86 Q125 84.5 129.5 87.5 Q121 88.6 112.5 87.5Z" fill="#c4605c"/>
        <path class="t-lip-low" d="M113 88.4 Q121 89.8 129 88.4 Q126 93.4 121 93.4 Q116 93.4 113 88.4Z" fill="#cf6b66"/>
        <path class="t-smile" d="M111.5 86.6 Q121 95 130.5 86.6" stroke="#a9504c" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      </g>
    </g>
    <g class="t-arm">
      <path d="M86 148 L82 222" stroke="url(#tJk)" stroke-width="21" stroke-linecap="round"/>
      <g class="t-fore">
        <path d="M82 222 L81 282" stroke="url(#tJk)" stroke-width="18" stroke-linecap="round"/>
        <path d="M72 284 h18 l-1 5 h-16z" fill="#f6f1e8"/>
        <path d="M73 289 q-2 14 4 20 q8 4 11 -4 q2 -10 0 -16z" fill="url(#tSkin)"/>
        <rect x="70" y="300" width="7" height="26" rx="2.5" fill="#1e3a8a" transform="rotate(14 73 313)"/>
        <rect x="70" y="321" width="7" height="6" rx="1.5" fill="#1f2937" transform="rotate(14 73 313)"/>
      </g>
    </g>
  </svg>`;

  /* יד שמחזיקה טוש. החוד בנקודה (0,0) */
  const HAND = `<g class="bp-pen"><g transform="rotate(-38)">
      <path d="M0 0 L9 -3.6 L9 3.6 Z" class="pen-tip"/>
      <rect x="9" y="-5.5" width="16" height="11" rx="1.5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/>
      <rect x="25" y="-6.5" width="56" height="13" rx="3" class="pen-body"/>
      <rect x="40" y="-6.5" width="22" height="13" fill="#fff" opacity=".18"/>
      <ellipse cx="44" cy="8" rx="23" ry="15" fill="url(#hSkin)"/>
      <ellipse cx="27" cy="7" rx="12" ry="6" fill="url(#hSkin)"/>
      <ellipse cx="32" cy="15" rx="12" ry="5.5" fill="#e6b08f"/>
      <ellipse cx="38" cy="-6" rx="13" ry="5.5" fill="#f2c7aa"/>
      <path d="M58 -10 L96 -14 L100 26 L60 24 Z" fill="#4a6888"/>
      <path d="M56 -9 L62 -10 L64 24 L58 24Z" fill="#f6f1e8"/>
    </g></g>`;

  /* ---------- קריינות: קבצי אודיו מוכנים מראש ---------- */
  let manifestP = null;
  function manifest() {
    if (!manifestP) {
      manifestP = fetch('assets/audio/manifest.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : {})).catch(() => ({}))
        .then(m => { MS.audioManifest = m || {}; return MS.audioManifest; });
    }
    return manifestP;
  }
  const audioFmt = (() => {
    const a = document.createElement('audio');
    const ogg = a.canPlayType && a.canPlayType('audio/ogg; codecs="opus"');
    return ogg === 'probably' || (ogg === 'maybe' && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) ? '.ogg' : '.mp3';
  })();
  const SPEEDS = [0.75, 1, 1.25];
  /* הערכת משך של צעד בלי אודיו (כתוביות בלבד): בערך 13 תווים בשנייה */
  const estStep = st => Math.max(3, (st.speak || st.say).length / 13 + 0.8);
  function videoInfo(topicId, video) {
    let m = (MS.audioManifest || {})[topicId + '-' + video.id];
    if (m && !m.audio) m = null;
    const dur = m && m.duration ? m.duration + video.steps.slice(m.steps.length).reduce((s, st) => s + estStep(st), 0)
      : video.steps.reduce((s, st) => s + estStep(st), 0);
    return { dur, audio: !!m };
  }
  const fmtDur = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('mathExam.' + k); localStorage.setItem('mathExam.' + k, v); } catch (e) { return null; } };

  const IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    redo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>',
    cc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.4 2.4 0 1 0 0 3.6M17 10.2a2.4 2.4 0 1 0 0 3.6"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  };

  /* ---------- הנגן ---------- */
  class Player {
    /* opts: { topic, onEnd(video), onNext(), next } */
    constructor(root, video, opts) {
      this.root = root; this.v = video; this.opts = opts || {};
      this.key = (this.opts.topic || '') + '-' + video.id;
      this.cur = -1; this.gen = 0; this.playing = false; this.finished = false;
      this.speed = +(pref('speed') || 1); if (!SPEEDS.includes(this.speed)) this.speed = 1;
      this.cc = pref('cc') !== 'off';
      this.mo = 0; this.talking = false; this.seg = null;
      const n = video.steps.length;
      root.classList.add('bp');
      root.setAttribute('tabindex', '0');
      root.setAttribute('aria-label', 'נגן סרטון: ' + video.title + '. רווח: הפעלה או השהיה. חיצים: מעבר בין צעדים.');
      root.innerHTML = `
        <div class="bp-room">
          <div class="bp-teacher">${TEACHER}<span class="bp-name">המורה</span></div>
          <div class="bp-stage"><div class="bp-board">
            <div class="bp-notes"></div>
            <svg class="bp-hand" aria-hidden="true"><defs><linearGradient id="hSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7d3ba"/><stop offset="1" stop-color="#e3a988"/></linearGradient></defs>${HAND}</svg>
            <div class="bp-quiz" hidden></div>
            <button class="bp-big" type="button">${IC.play}<span>הפעלת הסרטון</span></button>
          </div></div>
        </div>
        <div class="bp-sub"${this.cc ? '' : ' hidden'}><p class="bp-text" aria-live="polite"></p></div>
        <div class="bp-bar">${video.steps.map((s, i) => `<button type="button" data-k="${i}" aria-label="צעד ${i + 1} מתוך ${n}"></button>`).join('')}</div>
        <div class="bp-ctrl">
          <div class="bp-main">
            <button type="button" class="bp-btn" data-a="prev" aria-label="הצעד הקודם">${IC.prev}</button>
            <button type="button" class="bp-btn bp-play" data-a="play" aria-label="הפעלה">${IC.play}</button>
            <button type="button" class="bp-btn" data-a="next" aria-label="הצעד הבא">${IC.next}</button>
          </div>
          <span class="bp-pos" aria-live="off"></span>
          <div class="bp-side">
            <button type="button" class="bp-btn bp-speed" data-a="speed" aria-label="מהירות הסרטון"></button>
            <button type="button" class="bp-btn bp-cc" data-a="cc" aria-label="כתוביות" aria-pressed="${this.cc}">${IC.cc}</button>
            <button type="button" class="bp-btn bp-fs" data-a="full" aria-label="מסך מלא">${IC.full}</button>
          </div>
        </div>
        <p class="bp-note" hidden></p>
        <details class="bp-script"><summary>כל הכתוביות של הסרטון</summary><ol>${video.steps.map(s => `<li>${iso(s.say)}</li>`).join('')}</ol></details>`;
      const $ = s => root.querySelector(s);
      this.board = $('.bp-board'); this.notesEl = $('.bp-notes'); this.handSvg = $('.bp-hand'); this.pen = $('.bp-pen');
      this.text = $('.bp-text'); this.teacher = $('.bp-teacher'); this.fig = $('.t-fig'); this.quizEl = $('.bp-quiz');
      this.text.innerHTML = iso(video.intro || 'לחצו על "הפעלת הסרטון". המורה תסביר ותכתוב על הלוח, צעד אחרי צעד.');
      this.speedUi(); this.pos();
      this.face('smile');

      this.onClick = e => {
        const k = e.target.closest('.bp-bar button');
        if (k) return this.jump(+k.dataset.k);
        const b = e.target.closest('[data-a], .bp-big, .bp-quiz button'); if (!b) return;
        if (b.classList.contains('q-show')) { b.closest('.bp-quiz').classList.add('open'); b.remove(); return; }
        if (b.classList.contains('q-again')) { this.restart(); return; }
        if (b.classList.contains('q-next')) { this.opts.onNext && this.opts.onNext(); return; }
        const act = b.classList.contains('bp-big') ? 'play' : b.dataset.a;
        if (act === 'play') this.toggle();
        if (act === 'next') this.step(1);
        if (act === 'prev') this.step(-1);
        if (act === 'speed') { this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]; pref('speed', this.speed); this.speedUi(); if (this.audio) this.audio.playbackRate = this.speed; }
        if (act === 'cc') { this.cc = !this.cc; pref('cc', this.cc ? 'on' : 'off'); $('.bp-sub').hidden = !this.cc; b.setAttribute('aria-pressed', String(this.cc)); }
        if (act === 'full') this.fullscreen();
      };
      root.addEventListener('click', this.onClick);
      this.onKey = e => {
        if (e.target.closest('input,textarea,select') || e.altKey || e.ctrlKey || e.metaKey) return;
        const k = e.key;
        if (k === ' ' || k === 'k' || k === 'K') { if (e.target.closest('button') && k === ' ') return; e.preventDefault(); this.toggle(); }
        else if (k === 'ArrowLeft') { e.preventDefault(); this.step(1); }   // בעברית: שמאלה = קדימה
        else if (k === 'ArrowRight') { e.preventDefault(); this.step(-1); }
        else if (k === 'f' || k === 'F') this.fullscreen();
        else if (k === 'c' || k === 'C') root.querySelector('.bp-cc').click();
        else if (k === 'Escape' && root.classList.contains('bp-full')) this.fullscreen();
      };
      root.addEventListener('keydown', this.onKey);
      this.onFs = () => { if (!document.fullscreenElement && this.nativeFs) { this.nativeFs = false; root.classList.remove('bp-full'); this.fsUi(); } };
      document.addEventListener('fullscreenchange', this.onFs);

      this.mode = null;
      this.build();
      this.ro = new ResizeObserver(() => {
        const m = this.pickMode();
        if (m !== this.mode) { const was = this.playing; this.halt(); this.build(); if (this.cur >= 0) { this.renderUpTo(this.cur + (this.finished ? 1 : 0)); this.caption(this.cur); } if (was) this.play(this.cur); }
        else this.refit();
      });
      this.refit = this.refit.bind(this);
      if (document.fonts) { document.fonts.ready.then(this.refit); document.fonts.addEventListener('loadingdone', this.refit); }
      this.ro.observe(root.querySelector('.bp-stage'));
      this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
      this.ready = manifest().then(m => this.setupAudio(m[this.key])).catch(() => { });
    }

    /* מקטינים שורה שלא נכנסת ברוחב הלוח (אחרי שהגופנים נטענו) */
    refit() {
      for (const ln of this.notesEl.querySelectorAll('.bn-in')) { ln.style.fontSize = ''; const w = ln.offsetWidth, mx = ln.parentNode.clientWidth; if (w > mx && mx) ln.style.fontSize = (100 * mx / w) + '%'; }
    }
    /* ---------- אודיו ---------- */
    setupAudio(m) {
      if (this.dead) return;
      this.am = m && m.audio ? m : null;
      const note = this.root.querySelector('.bp-note');
      if (!this.am) { note.hidden = false; note.textContent = 'הקריינות של הסרטון הזה בהקלטה. בינתיים הסרטון מוצג עם כתוביות, באותו קצב.'; return; }
      const a = this.audio = new Audio();
      a.preload = 'auto'; a.src = m.src + audioFmt; a.playbackRate = this.speed;
      try { a.preservesPitch = true; } catch (e) { }
      a.addEventListener('error', () => {
        if (this.dead || !a.getAttribute('src')) return;
        this.audioBad = true; note.hidden = false;
        note.textContent = 'לא הצלחנו לטעון את קובץ הקריינות. הסרטון ממשיך עם כתוביות בלבד.';
      });
    }
    segment(k) {
      if (!this.audio || this.audioBad || !this.am) return null;
      const s = this.am.steps[k];
      return s ? { start: s.start, end: s.end } : null;
    }
    waitMeta(a) {
      if (a.readyState >= 1) return Promise.resolve(true);
      return new Promise(res => {
        const t = setTimeout(() => res(false), 6000);
        a.addEventListener('loadedmetadata', () => { clearTimeout(t); res(true); }, { once: true });
        a.addEventListener('error', () => { clearTimeout(t); res(false); }, { once: true });
      });
    }
    /* מנגן את קטע האודיו של הצעד. מסתיים כשהקטע נגמר */
    async playSeg(seg, gen) {
      const a = this.audio;
      if (!(await this.waitMeta(a)) || gen !== this.gen) return false;
      if (Math.abs(a.currentTime - seg.start) > 0.25) { try { a.currentTime = seg.start; } catch (e) { } }
      a.playbackRate = this.speed;
      a.muted = false;
      try { await a.play(); } catch (e) { if (e && e.name === 'NotAllowedError') this.blocked = true; return false; }
      if (gen !== this.gen) { a.pause(); return false; }
      this.seg = seg; this.talking = true;
      await new Promise(res => {
        const tick = () => {
          if (gen !== this.gen || a.ended || a.paused || a.currentTime >= seg.end - 0.03) return res();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      this.talking = false; this.seg = null;
      return gen === this.gen;
    }

    /* פה שזז לפי הקול: לפי "מעטפת העוצמה" של ההקלטה, או בקצב דיבור משוער כשאין הקלטה */
    loop(now) {
      if (this.dead) return;
      let target = 0;
      if (this.talking) {
        if (this.seg && this.am && this.am.env && this.audio) target = (+this.am.env[Math.floor(this.audio.currentTime * (this.am.rate || 20))] || 0) / 9;
        else { const t = now / 1000; target = Math.max(0, .42 + .42 * Math.sin(t * 17) * Math.sin(t * 6.3 + 1)); }
      }
      this.mo += (target - this.mo) * .45;
      this.fig.style.setProperty('--mo', this.mo.toFixed(3));
      this.teacher.classList.toggle('talking', this.talking);
      this.raf = requestAnimationFrame(this.loop);
    }

    /* ---------- תצוגה ---------- */
    pickMode() { const w = this.root.querySelector('.bp-stage').clientWidth; return w && w < 540 ? 'port' : 'land'; }
    build() {
      this.mode = this.pickMode();
      const L = this.L = layout(this.v.view, this.mode, { wide: this.v.wide });
      const old = this.board.querySelector('svg.board-svg'); if (old) old.remove();
      this.s = makeSvg(L);
      this.s.svg.setAttribute('aria-label', 'לוח: ' + this.v.title);
      this.board.prepend(this.s.svg);
      this.board.style.aspectRatio = L.W + ' / ' + L.H;
      this.root.style.setProperty('--rar', (L.W / L.H / .8).toFixed(3));
      this.handSvg.setAttribute('viewBox', `0 0 ${L.W} ${L.H}`);
      const N = L.notes;
      Object.assign(this.notesEl.style, { left: (N.x / L.W * 100) + '%', width: (N.w / L.W * 100) + '%', top: ((N.y - N.lh * .78) / L.H * 100) + '%', fontSize: (N.fs / L.W * 100 * .8) + 'cqw' });
      this.notesEl.style.setProperty('--lh', (N.lh / L.W * 100) + 'cqw');
      this.ctx = { L, g: this.s.g, id: this.s.id, defs: this.s.defs, markers: {}, noteRow: 0, notes: this.notesEl };
      this.board.classList.toggle('port', this.mode === 'port');
      if (this.cur < 0) this.titleCard();
    }
    titleCard() { this.clear(); draw(this.ctx, { t: 'title', s: this.v.board || this.v.title, sub: this.v.sub }); }
    clear() {
      for (const k of ['under', 'lines', 'top']) this.s.g[k].innerHTML = '';
      clearNotes(this.ctx);
      const L = this.L, gu = this.s.g.under;
      if (L.mode === 'land') el('line', { x1: L.notes.x - 16, y1: 26, x2: L.notes.x - 16, y2: L.H - 26, stroke: COL.soft, 'stroke-width': 2 }, gu);
      else el('line', { x1: 24, y1: L.notes.y - L.notes.lh + 4, x2: L.W - 24, y2: L.notes.y - L.notes.lh + 4, stroke: COL.soft, 'stroke-width': 2 }, gu);
    }
    renderUpTo(k) { // מצייר מיד (בלי אנימציה) את כל הצעדים שלפני k
      if (k <= 0 && this.cur < 0) return this.titleCard();
      this.clear();
      for (const a of this.v.init || []) draw(this.ctx, a);
      for (let i = 0; i < k && i < this.v.steps.length; i++) for (const a of this.v.steps[i].do || []) draw(this.ctx, a);
    }
    caption(k) { this.text.innerHTML = iso(this.v.steps[k].say); }
    speedUi() { const b = this.root.querySelector('.bp-speed'); b.textContent = this.speed + 'x'; b.setAttribute('aria-label', 'מהירות ' + this.speed + '. לחיצה משנה את המהירות'); }
    pos() { const n = this.v.steps.length; this.root.querySelector('.bp-pos').textContent = this.cur < 0 ? `${n} צעדים` : `צעד ${this.cur + 1} מתוך ${n}`; }
    ui() {
      this.root.classList.toggle('playing', this.playing);
      this.root.classList.toggle('started', this.cur >= 0);
      this.root.querySelector('.bp-play').setAttribute('aria-label', this.playing ? 'השהיה' : 'הפעלה');
      this.root.querySelectorAll('.bp-bar button').forEach((d, i) => { d.classList.toggle('on', i < this.cur || (i === this.cur && this.finished)); d.classList.toggle('now', i === this.cur); });
      this.pos();
    }
    face(f) { this.fig.setAttribute('class', 't-fig f-' + f); }
    nod() { this.teacher.classList.remove('nod'); void this.teacher.offsetWidth; this.teacher.classList.add('nod'); }
    defaultFace(st, k) {
      if (st.face) return st.face;
      if (st.quiz) return 'think';
      if (/^(לסיכום|סיכום)/.test(st.say)) return 'smile';
      if (k === 0) return 'smile';
      if (/\?/.test(st.say)) return 'think';
      return k % 3 === 2 ? 'emph' : 'explain';
    }
    fullscreen() {
      const r = this.root;
      if (r.classList.contains('bp-full')) {
        r.classList.remove('bp-full');
        if (this.nativeFs && document.fullscreenElement) document.exitFullscreen().catch(() => { });
        this.nativeFs = false;
      } else {
        r.classList.add('bp-full');
        if (r.requestFullscreen) r.requestFullscreen().then(() => { this.nativeFs = true; }).catch(() => { });
      }
      this.fsUi(); r.focus({ preventScroll: true });
    }
    fsUi() {
      const on = this.root.classList.contains('bp-full'), b = this.root.querySelector('.bp-fs');
      b.innerHTML = on ? IC.exit : IC.full; b.setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא');
      document.documentElement.classList.toggle('no-scroll', on);
    }

    /* ---------- שליטה ---------- */
    /* באייפון אפשר להפעיל קול רק בתגובה ללחיצה: "פותחים" את נגן האודיו כבר בלחיצה הראשונה */
    unlock() {
      const a = this.audio;
      if (!a || this.unlocked) return;
      this.unlocked = true; a.muted = true;
      const p = a.play();
      if (p) p.then(() => { if (!this.playing) a.pause(); a.muted = false; }).catch(() => { a.muted = false; this.unlocked = false; });
      else a.muted = false;
    }
    autoplay() { this.play(0); }
    toggle() {
      this.root.classList.remove('need-tap');
      this.unlock();
      if (this.playing) return this.pause();
      if (this.cur < 0 || (this.finished && this.cur >= this.v.steps.length - 1)) return this.restart();
      this.play(this.finished ? this.cur + 1 : this.cur);
    }
    restart() { this.halt(); this.hideQuiz(); this.cur = -1; this.play(0); }
    halt() {
      this.gen++; this.playing = false; this.talking = false; this.seg = null;
      if (this.audio) try { this.audio.pause(); } catch (e) { }
      this.teacher.classList.remove('pointing');
      this.pen.style.opacity = 0;
      this.ui();
    }
    pause() { this.halt(); this.renderUpTo(this.cur + 1); this.finished = false; this.ui(); this.face('smile'); }
    jump(k) { this.unlock(); this.root.classList.remove('need-tap'); const was = this.playing; this.halt(); this.hideQuiz(); this.cur = k; this.finished = false; this.ui(); if (was) this.play(k); else this.stepOnce(k); }
    destroy() {
      this.dead = true; this.halt(); cancelAnimationFrame(this.raf);
      this.ro && this.ro.disconnect();
      document.removeEventListener('fullscreenchange', this.onFs);
      if (document.fonts) document.fonts.removeEventListener('loadingdone', this.refit);
      if (this.root.classList.contains('bp-full')) this.fullscreen();
      if (this.audio) { this.audio.removeAttribute('src'); try { this.audio.load(); } catch (e) { } }
    }
    async play(from) {
      const gen = ++this.gen; this.playing = true;
      if (!this.audio && this.ready) { this.ui(); await this.ready; if (gen !== this.gen) return; } // מחכים שהאודיו יהיה מוכן לפני הצעד הראשון
      if (!this.root.contains(document.activeElement)) this.root.focus({ preventScroll: true });
      for (let k = from; k < this.v.steps.length; k++) {
        this.cur = k; this.finished = false; this.ui();
        const ok = await this.runStep(k, gen); if (gen !== this.gen || !ok) return;
        this.finished = true; this.ui();
        if (k < this.v.steps.length - 1 && !this.segment(k + 1)) { await this.wait(350 / this.speed, gen); if (gen !== this.gen) return; }
      }
      this.playing = false; this.talking = false; this.ui(); this.face('smile'); this.nod();
      if (this.audio) this.audio.pause();
      this.opts.onEnd && this.opts.onEnd(this.v);
    }
    step(dir) {
      this.unlock(); this.root.classList.remove('need-tap');
      const was = this.playing;
      this.halt(); this.hideQuiz();
      const n = this.v.steps.length;
      const k = Math.max(0, Math.min(n - 1, this.cur < 0 ? 0 : this.cur + dir));
      this.cur = k; this.finished = false; this.ui();
      if (was) this.play(k); else this.stepOnce(k);
    }
    async stepOnce(k) {
      const gen = ++this.gen;
      const ok = await this.runStep(k, gen);
      if (gen !== this.gen || !ok) return;
      this.finished = true; this.talking = false; if (this.audio) this.audio.pause(); this.ui();
      if (k === this.v.steps.length - 1) this.opts.onEnd && this.opts.onEnd(this.v);
    }
    wait(ms, gen) {
      return new Promise(res => { const t0 = performance.now(); const tick = () => { if (gen !== this.gen || performance.now() - t0 >= ms) res(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    }

    /* מריץ צעד אחד: הקריינות והכתיבה על הלוח רצות יחד, באותו קצב */
    async runStep(k, gen) {
      const st = this.v.steps[k];
      this.renderUpTo(k);
      this.caption(k);
      this.hideQuiz();
      const f = this.defaultFace(st, k); this.face(f); if (f === 'emph' || /^(לסיכום|סיכום)/.test(st.say)) this.nod();
      const seg = this.segment(k);
      const total = seg ? (seg.end - seg.start) / this.speed : estStep(st) / this.speed;
      let speech;
      if (seg) speech = this.playSeg(seg, gen);
      else { this.talking = true; speech = this.wait(total * 1000, gen).then(() => { this.talking = false; return gen === this.gen; }); }

      const items = [];
      for (const a of st.do || []) items.push(...draw(this.ctx, a));
      if (st.quiz) this.showQuiz(st.quiz, k === this.v.steps.length - 1);
      if (!reduce() && items.length) {
        for (const it of items) prep(it);
        const nat = items.map(natural), sum = nat.reduce((s, x) => s + x, 0);
        const budget = Math.max(600, total * 1000 * .8);
        const fct = Math.max(.35, Math.min(2.6, budget / sum));
        this.teacher.classList.add('pointing');
        for (let i = 0; i < items.length; i++) {
          await this.anim(items[i], Math.min(4500, nat[i] * fct), gen);
          if (gen !== this.gen) return false;
        }
        this.pen.style.opacity = 0;
        this.teacher.classList.remove('pointing');
      } else for (const it of items) if (it.fit) it.fit();
      const ok = await speech;
      if (gen !== this.gen) return false;
      if (seg && !ok && this.blocked) { // הדפדפן ביקש לחיצה לפני הפעלת קול: עוצרים ומציגים את כפתור ההפעלה
        this.blocked = false; this.halt(); this.cur = k; this.renderUpTo(k); this.finished = false; this.ui();
        this.root.classList.add('need-tap');
        return false;
      }
      if (seg && !ok) { // לא הצלחנו לנגן (למשל הדפדפן חסם): ממשיכים עם כתוביות בלבד
        this.talking = true;
        await this.wait(estStep(st) / this.speed * 1000, gen);
        this.talking = false;
        if (gen !== this.gen) return false;
      }
      return true;
    }
    showQuiz(q, last) {
      this.quizEl.hidden = false;
      this.quizEl.className = 'bp-quiz';
      this.quizEl.innerHTML = `<p class="qz-k">בדיקה עצמית</p><p class="qz-q">${rich(q.q)}</p>
        <button type="button" class="q-show">להציג תשובה</button><p class="qz-a">${rich(q.a)}</p>
        ${last ? `<div class="qz-end"><button type="button" class="q-again">${IC.redo}לצפות שוב</button>${this.opts.next ? `<button type="button" class="q-next">לסרטון הבא${IC.next}</button>` : ''}</div>` : ''}`;
    }
    hideQuiz() { this.quizEl.hidden = true; this.quizEl.innerHTML = ''; }

    anim(it, dur, gen) {
      const pen = this.pen;
      let at = null;
      if (it.kind === 'stroke' || it.kind === 'trace') at = t => { const p = it.node.getPointAtLength(it.len * t); return [p.x, p.y]; };
      else if (it.kind === 'write') at = t => [it.box.x + it.box.width * t, it.box.y + it.box.height * .8 + Math.sin(t * 38) * 2.2];
      else if (it.kind === 'note') at = t => {
        const b = this.board.getBoundingClientRect(), r = it.node.getBoundingClientRect(), sx = this.L.W / b.width;
        const x = it.rtl ? r.right - r.width * t : r.left + r.width * t;
        return [(x - b.left) * sx, (r.top + r.height * .72 - b.top) * sx + Math.sin(t * 40) * 2.2];
      };
      else if (it.kind === 'pop') at = () => it.at;
      if (at) {
        pen.style.opacity = 1;
        pen.querySelector('.pen-tip').setAttribute('fill', it.col || COL.ink);
        pen.querySelector('.pen-body').setAttribute('fill', it.col || COL.ink);
      } else pen.style.opacity = 0;
      return new Promise(res => {
        const t0 = performance.now();
        const frame = now => {
          if (gen !== this.gen) { finish(it); return res(); }
          const t = Math.max(0, Math.min(1, (now - t0) / dur)), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const u = it.kind === 'write' || it.kind === 'note' ? t : e;
          apply(it, u);
          if (at) { const p = at(u); pen.setAttribute('transform', `translate(${p[0]},${p[1]})`); }
          if (t < 1) requestAnimationFrame(frame); else { finish(it); res(); }
        };
        requestAnimationFrame(frame);
      });
    }
  }

  function natural(it) {
    if (it.kind === 'fade') return 450;
    if (it.kind === 'pop') return 320;
    if (it.kind === 'write') return Math.min(2400, 180 + it.node.textContent.length * 60);
    if (it.kind === 'note') return Math.min(3200, 260 + it.node.textContent.length * 55);
    return Math.max(360, Math.min(1500, it.len * 2.6));
  }
  function prep(it) {
    const n = it.node;
    if (it.kind === 'stroke' || it.kind === 'trace') {
      it.len = n.getTotalLength() || 1;
      if (it.kind === 'stroke') { n.style.strokeDasharray = it.len; n.style.strokeDashoffset = it.len; }
      else n.style.opacity = 0;
    } else if (it.kind === 'write') {
      it.box = n.getBBox();
      const svg = n.ownerSVGElement, id = 'c' + (++uid);
      const cp = el('clipPath', { id }, svg.querySelector('defs'));
      it.rect = el('rect', { x: it.box.x - 4, y: it.box.y - 8, width: 0, height: it.box.height + 16 }, cp);
      it.cp = cp;
      n.setAttribute('clip-path', `url(#${id})`);
    } else if (it.kind === 'note') {
      it.fit();
      n.style.clipPath = it.rtl ? 'inset(-20% 0 -20% 100%)' : 'inset(-20% 100% -20% 0)';
    } else n.style.opacity = 0;
  }
  function apply(it, t) {
    const n = it.node;
    if (it.kind === 'stroke') n.style.strokeDashoffset = it.len * (1 - t);
    else if (it.kind === 'trace') n.style.opacity = t;
    else if (it.kind === 'write') it.rect.setAttribute('width', (it.box.width + 8) * t);
    else if (it.kind === 'note') { const p = ((1 - t) * 100).toFixed(2) + '%'; n.style.clipPath = it.rtl ? `inset(-20% 0 -20% ${p})` : `inset(-20% ${p} -20% 0)`; }
    else n.style.opacity = t;
  }
  function finish(it) {
    const n = it.node;
    n.style.strokeDasharray = ''; n.style.strokeDashoffset = ''; n.style.opacity = ''; n.style.clipPath = '';
    if (it.cp) { n.removeAttribute('clip-path'); it.cp.remove(); }
  }

  MS.board = { Player, figure, thumb, manifest, videoInfo, fmtDur, rich, iso };
})();
