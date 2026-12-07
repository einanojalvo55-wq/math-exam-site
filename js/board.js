/* "סרטון לוח": לוח גיר שעליו עיפרון מצייר צעד אחרי צעד, עם כתוביות בעברית ומורה מצויר.
   אותו מנוע משמש גם לשרטוטים הקטנים שליד השאלות (MS.board.figure). */
window.MS = window.MS || {};
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const COL = { chalk: '#f4f1e8', yellow: '#f2c94c', blue: '#8fd0ff', red: '#ff9a85', green: '#a6e39a', dim: 'rgba(244,241,232,.42)' };
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmt = n => (n < 0 ? '−' + Math.abs(n) : String(n));

  /* ---------- פריסה: איפה מערכת הצירים ואיפה "המחברת" של הנוסחאות ---------- */
  function layout(view, mode) {
    const [x0, x1, y0, y1] = view;
    let W, H, plane, notes = null;
    if (mode === 'fig') {
      W = 480; plane = { x: 16, y: 16, w: 448, h: 0 };
      let s = plane.w / (x1 - x0), h = (y1 - y0) * s;
      if (h > 420) { h = 420; }
      plane.h = h; H = h + 32;
    } else if (mode === 'port') {
      W = 500; plane = { x: 14, y: 14, w: 472, h: Math.min(450, (y1 - y0) * 472 / (x1 - x0)) };
      notes = { x: 24, y: plane.y + plane.h + 52, w: 452, h: 286, lh: 40, fs: 29 };
      H = notes.y + 262;
    } else {
      W = 900; H = 500; plane = { x: 14, y: 16, w: 520, h: 468 }; notes = { x: 566, y: 52, w: 318, h: 430, lh: 44, fs: 30 };
    }
    const s = Math.min(plane.w / (x1 - x0), plane.h / (y1 - y0));
    const ox = plane.x + (plane.w - (x1 - x0) * s) / 2;
    const oy = plane.y + (plane.h - (y1 - y0) * s) / 2;
    return { W, H, plane, notes, s, view, X: x => ox + (x - x0) * s, Y: y => oy + (y1 - y) * s, mode };
  }

  /* ---------- ציור פעולה אחת. מחזיר רשימת "תנועות" לאנימציה ---------- */
  function draw(ctx, a) {
    const { L, g } = ctx;
    const out = [];
    const P = p => [L.X(p[0]), L.Y(p[1])];
    const color = a.col ? COL[a.col] || a.col : COL.chalk;

    if (a.t === 'axes') {
      const grp = el('g', { class: 'axes' }, g.under);
      const [x0, x1, y0, y1] = L.view, st = a.step || 1;
      const every = Math.max(1, Math.ceil(26 / (st * L.s)));
      for (let x = Math.ceil(x0 / st) * st; x <= x1 + 1e-9; x += st) {
        el('line', { x1: L.X(x), y1: L.Y(y0), x2: L.X(x), y2: L.Y(y1), stroke: COL.chalk, 'stroke-opacity': .09 }, grp);
      }
      for (let y = Math.ceil(y0 / st) * st; y <= y1 + 1e-9; y += st) {
        el('line', { x1: L.X(x0), y1: L.Y(y), x2: L.X(x1), y2: L.Y(y), stroke: COL.chalk, 'stroke-opacity': .09 }, grp);
      }
      const ax = { stroke: COL.dim, 'stroke-width': 2, 'marker-end': 'url(#' + ctx.id + 'arr)' };
      if (y0 <= 0 && y1 >= 0) el('line', Object.assign({ x1: L.X(x0), y1: L.Y(0), x2: L.X(x1), y2: L.Y(0) }, ax), grp);
      if (x0 <= 0 && x1 >= 0) el('line', Object.assign({ x1: L.X(0), y1: L.Y(y0), x2: L.X(0), y2: L.Y(y1) }, ax), grp);
      const lab = { fill: COL.dim, 'font-size': 15, class: 'hand' };
      let i = 0;
      for (let x = Math.ceil(x0 / st) * st; x <= x1 - st / 2; x += st, i++) {
        if (Math.abs(x) < 1e-9 || Math.round(x / st) % every) continue;
        if (y0 <= 0 && y1 >= 0) {
          el('line', { x1: L.X(x), y1: L.Y(0) - 4, x2: L.X(x), y2: L.Y(0) + 4, stroke: COL.dim }, grp);
          el('text', Object.assign({ x: L.X(x), y: L.Y(0) + 18, 'text-anchor': 'middle' }, lab), grp).textContent = fmt(x);
        }
      }
      for (let y = Math.ceil(y0 / st) * st; y <= y1 - st / 2; y += st) {
        if (Math.abs(y) < 1e-9 || Math.round(y / st) % every) continue;
        if (x0 <= 0 && x1 >= 0) {
          el('line', { x1: L.X(0) - 4, y1: L.Y(y), x2: L.X(0) + 4, y2: L.Y(y), stroke: COL.dim }, grp);
          el('text', Object.assign({ x: L.X(0) - 8, y: L.Y(y) + 5, 'text-anchor': 'end' }, lab), grp).textContent = fmt(y);
        }
      }
      if (y0 <= 0 && y1 >= 0) el('text', Object.assign({ x: L.X(x1) - 6, y: L.Y(0) - 10, 'text-anchor': 'end' }, lab, { 'font-size': 19 }), grp).textContent = 'x';
      if (x0 <= 0 && x1 >= 0) el('text', Object.assign({ x: L.X(0) + 10, y: L.Y(y1) + 16 }, lab, { 'font-size': 19 }), grp).textContent = 'y';
      out.push({ kind: 'fade', node: grp });
    }

    else if (a.t === 'seg' || a.t === 'line') {
      let A = a.a, B = a.b;
      if (a.t === 'line') { // ישר אינסופי: חותכים אותו לגבולות הלוח
        const [x0, x1, y0, y1] = L.view;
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
      const [ax, ay] = P(A), [bx, by] = P(B);
      const n = el('path', { d: `M${ax},${ay} L${bx},${by}`, stroke: color, 'stroke-width': a.w || 3, fill: 'none', 'stroke-linecap': 'round' }, g.lines);
      if (a.dash) n.setAttribute('stroke-dasharray', '9 8');
      out.push({ kind: a.dash ? 'trace' : 'stroke', node: n });
    }

    else if (a.t === 'pt') {
      const [x, y] = P(a.p);
      const grp = el('g', {}, g.top);
      el('circle', { cx: x, cy: y, r: 5, fill: color }, grp);
      const label = a.l + (a.c ? a.c : (a.coords ? `(${fmt(a.p[0])},${fmt(a.p[1])})` : ''));
      const pos = a.pos || 'ne';
      const d = { n: [0, -13, 'middle'], s: [0, 26, 'middle'], e: [11, 7, 'start'], w: [-11, 7, 'end'], ne: [8, -9, 'start'], nw: [-8, -9, 'end'], se: [8, 24, 'start'], sw: [-8, 24, 'end'] }[pos];
      if (label) {
        // מוודאים שהתווית לא נחתכת בקצה הלוח (הערכת רוחב לפי מספר התווים)
        const fs = L.mode === 'fig' ? 21 : 24, w = label.length * fs * .47;
        let tx = x + d[0];
        const left = d[2] === 'start' ? tx : d[2] === 'end' ? tx - w : tx - w / 2;
        if (left < 6) tx += 6 - left;
        if (left + w > L.W - 6) tx -= left + w - (L.W - 6);
        let ty = Math.max(fs, Math.min((L.notes && L.mode === 'port' ? L.plane.y + L.plane.h + 20 : L.H) - 6, y + d[1]));
        el('text', { x: tx, y: ty, 'text-anchor': d[2], fill: color, 'font-size': fs, class: 'hand' }, grp).textContent = label;
      }
      out.push({ kind: 'pop', node: grp, at: [x, y] });
    }

    else if (a.t === 'right') {
      const [vx, vy] = P(a.v), [px, py] = P(a.a), [qx, qy] = P(a.b);
      const u = norm(px - vx, py - vy), w = norm(qx - vx, qy - vy), k = 13;
      const n = el('path', { d: `M${vx + u[0] * k},${vy + u[1] * k} L${vx + u[0] * k + w[0] * k},${vy + u[1] * k + w[1] * k} L${vx + w[0] * k},${vy + w[1] * k}`, stroke: color === COL.chalk ? COL.yellow : color, 'stroke-width': 2.4, fill: 'none' }, g.top);
      out.push({ kind: 'stroke', node: n });
    }

    else if (a.t === 'tick') {
      const [ax, ay] = P(a.a), [bx, by] = P(a.b);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, u = norm(bx - ax, by - ay), nn = [-u[1], u[0]];
      const cnt = a.n || 1;
      let d = '';
      for (let i = 0; i < cnt; i++) {
        const o = (i - (cnt - 1) / 2) * 6;
        const cx = mx + u[0] * o, cy = my + u[1] * o;
        d += `M${cx - nn[0] * 7},${cy - nn[1] * 7} L${cx + nn[0] * 7},${cy + nn[1] * 7} `;
      }
      const n = el('path', { d, stroke: color === COL.chalk ? COL.yellow : color, 'stroke-width': 2.4 }, g.top);
      out.push({ kind: 'stroke', node: n });
    }

    else if (a.t === 'label') {
      const [x, y] = P(a.p);
      const n = el('text', { x, y, fill: color, 'font-size': a.fs || 22, 'text-anchor': a.anchor || 'middle', class: 'hand' }, g.top);
      n.textContent = a.s;
      out.push({ kind: 'write', node: n });
    }

    else if (a.t === 'note') {
      if (!L.notes) return out;
      const N = L.notes;
      const y = N.y + ctx.noteRow * N.lh;
      ctx.noteRow++;
      const n = el('text', { x: N.x, y, fill: color, 'font-size': N.fs, class: 'hand' }, g.notes);
      n.textContent = a.s;
      try { const w = n.getBBox().width; if (w > N.w) n.setAttribute('font-size', Math.max(15, N.fs * N.w / w)); } catch (e) { }
      out.push({ kind: 'write', node: n });
    }

    else if (a.t === 'clear') {
      ctx.noteRow = 0;
      const old = g.notes; const fresh = el('g', {}); old.parentNode.replaceChild(fresh, old); g.notes = fresh;
    }

    else if (a.t === 'title') {
      const n = el('text', { x: L.W / 2, y: L.H / 2 - 30, 'text-anchor': 'middle', fill: COL.chalk, 'font-size': 34, class: 'hand title', direction: 'rtl' }, g.top);
      n.textContent = a.s;
      out.push({ kind: 'write', node: n });
    }
    return out;
  }

  /* כתוביות: קטעים באנגלית/מתמטיקה (כמו K(−8,−8)) מבודדים משמאל לימין, כדי שלא יתהפכו בתוך טקסט עברי */
  function iso(text) {
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return esc.replace(/(?:[A-Za-z0-9(]|−(?=\d))[A-Za-z0-9()\-−,.=+·\/²√₁ ]*[A-Za-z0-9)²₁]|[A-Za-z0-9]/g, m => `<bdi dir="ltr">${m}</bdi>`);
  }

  function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }

  let uid = 0;
  function makeSvg(L) {
    const id = 'b' + (++uid);
    const svg = el('svg', { viewBox: `0 0 ${L.W} ${L.H}`, class: 'board-svg', role: 'img', style: 'direction:ltr' });
    const defs = el('defs', {}, svg);
    const m = el('marker', { id: id + 'arr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: COL.dim }, m);
    const g = { under: el('g', {}, svg), lines: el('g', {}, svg), top: el('g', {}, svg), notes: el('g', {}, svg) };
    if (L.notes) {
      // קו מפריד בין הציור לבין "המחברת"
      if (L.mode === 'land') el('line', { x1: L.notes.x - 18, y1: 24, x2: L.notes.x - 18, y2: L.H - 24, stroke: COL.chalk, 'stroke-opacity': .12, 'stroke-width': 2 }, g.under);
      else el('line', { x1: 24, y1: L.notes.y - 34, x2: L.W - 24, y2: L.notes.y - 34, stroke: COL.chalk, 'stroke-opacity': .12, 'stroke-width': 2 }, g.under);
    }
    const pencil = el('g', { class: 'pencil', opacity: 0 }, svg);
    const pr = el('g', { transform: 'rotate(-38)' }, pencil);
    el('path', { d: 'M0,0 L15,-5.5 L15,5.5 Z', fill: '#e8c9a0' }, pr);
    el('path', { d: 'M0,0 L5,-1.9 L5,1.9 Z', fill: '#333' }, pr);
    el('rect', { x: 15, y: -5.5, width: 46, height: 11, fill: '#f2c94c' }, pr);
    el('rect', { x: 15, y: -1.2, width: 46, height: 2.4, fill: '#d9a929' }, pr);
    el('rect', { x: 61, y: -5.5, width: 7, height: 11, fill: '#b9bec4' }, pr);
    el('rect', { x: 68, y: -5.5, width: 9, height: 11, rx: 2.5, fill: '#f08f8f' }, pr);
    return { svg, g, pencil, id };
  }

  /* ---------- שרטוט סטטי לשאלות ---------- */
  function figure(spec) {
    const L = layout(spec.view, 'fig');
    const s = makeSvg(L);
    const ctx = { L, g: s.g, id: s.id, noteRow: 0 };
    for (const a of spec.items) draw(ctx, a);
    s.svg.setAttribute('aria-label', spec.alt || 'שרטוט');
    s.pencil.remove();
    return s.svg;
  }

  /* ---------- המורה המצויר: עומד ליד הלוח ומצביע עליו ---------- */
  const TEACHER = `<svg class="t-fig" viewBox="0 0 170 400" aria-hidden="true">
    <ellipse cx="90" cy="390" rx="58" ry="8" fill="rgba(0,0,0,.28)"/>
    <path d="M64 252 L60 380 L83 380 L88 286 L93 380 L116 380 L112 252 Z" fill="#2b3a4a"/>
    <path d="M54 377 h30 v9 h-35 q0-9 5-9z M91 377 h30 q7 0 7 9 h-37z" fill="#191919"/>
    <path d="M124 152 q15 44 9 100" stroke="#dbe8f5" stroke-width="21" stroke-linecap="round" fill="none"/>
    <circle cx="133" cy="256" r="9.5" fill="#efbf98"/>
    <path d="M52 152 q36 -24 72 0 l5 108 h-82 z" fill="#dbe8f5"/>
    <path d="M54 170 q11 -13 24 -15 l10 42 l10 -42 q13 2 24 15 l3 92 h-74z" fill="#3d6b5e"/>
    <circle cx="88" cy="214" r="2.2" fill="#2c4d44"/><circle cx="88" cy="232" r="2.2" fill="#2c4d44"/>
    <path d="M84 150 h8 l3 10 l-4 46 l-3 8 l-3 -8 l-4 -46z" fill="#d6452c"/>
    <path d="M73 142 l15 14 l15 -14" stroke="#fff" stroke-width="5" fill="none" stroke-linejoin="round"/>
    <rect x="48" y="255" width="82" height="7" rx="2" fill="#1f2a36"/>
    <rect x="78" y="120" width="21" height="26" rx="7" fill="#e2ad86"/>
    <g class="t-head">
      <circle cx="54" cy="94" r="8.5" fill="#eab792"/><circle cx="122" cy="94" r="8.5" fill="#eab792"/>
      <ellipse cx="88" cy="90" rx="33" ry="38" fill="#f1c39c"/>
      <path d="M55 84 Q53 48 88 48 Q123 48 121 84 Q116 63 88 62 Q62 62 55 84Z" fill="#3b2a20"/>
      <path d="M58 96 Q61 124 88 127 Q115 124 118 96 Q111 114 88 115 Q65 114 58 96Z" fill="#3b2a20" opacity=".28"/>
      <path d="M66 76 Q74 71 82 75 M94 75 Q102 71 110 76" stroke="#3b2a20" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g class="t-eyes"><circle cx="75" cy="88" r="2.8" fill="#222"/><circle cx="101" cy="88" r="2.8" fill="#222"/></g>
      <circle cx="75" cy="87.5" r="11" fill="rgba(255,255,255,.12)" stroke="#2a2a2a" stroke-width="2.6"/>
      <circle cx="101" cy="87.5" r="11" fill="rgba(255,255,255,.12)" stroke="#2a2a2a" stroke-width="2.6"/>
      <path d="M86 86 h4" stroke="#2a2a2a" stroke-width="2.6"/>
      <path d="M88 92 q-4 9 1 11" stroke="#c98f6a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path class="t-smile" d="M78 110 q10 7 20 0" stroke="#8a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/>
      <ellipse class="t-mouth" cx="88" cy="111" rx="7" ry="4.5" fill="#7a2f25"/>
    </g>
    <g class="t-arm">
      <path d="M56 160 q-28 4 -46 -22" stroke="#dbe8f5" stroke-width="21" stroke-linecap="round" fill="none"/>
      <circle cx="7" cy="133" r="9.5" fill="#efbf98"/>
      <rect x="-14" y="122" width="20" height="6" rx="2" fill="#fbfaf4" transform="rotate(-30 -4 125)"/>
    </g>
  </svg>`;

  /* ---------- הקול: קריינות בעברית מהדפדפן עצמו ---------- */
  const Voice = {
    ok: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    voice: null,
    get on() { try { return localStorage.getItem('mathExam.sound') !== 'off'; } catch (e) { return true; } },
    set on(v) { try { localStorage.setItem('mathExam.sound', v ? 'on' : 'off'); } catch (e) { } },
    pick() {
      if (!this.ok) return null;
      const he = speechSynthesis.getVoices().filter(v => /^(he|iw)\b/i.test(v.lang) || /hebrew|עברית/i.test(v.name));
      const score = v => (/avri/i.test(v.name) ? 50 : 0) + (/natural|online|neural|enhanced|premium/i.test(v.name) ? 20 : 0) + (/asaf|male/i.test(v.name) ? 10 : 0) + (v.localService ? 0 : 2);
      this.voice = he.sort((a, b) => score(b) - score(a))[0] || null;
      return this.voice;
    },
    speak(text, rate) {
      return new Promise(res => {
        if (!this.ok || !this.on || !(this.voice || this.pick())) return res(false);
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.voice; u.lang = this.voice.lang || 'he-IL'; u.rate = rate; u.pitch = /carmit|hila|female/i.test(this.voice.name) ? 0.9 : 1;
        let done = false; const end = () => { if (!done) { done = true; clearTimeout(t); res(true); } };
        const t = setTimeout(end, 4000 + text.length * 150 / rate);
        u.onend = end; u.onerror = end;
        try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { end(); }
      });
    },
    stop() { if (this.ok) try { speechSynthesis.cancel(); } catch (e) { } }
  };
  if (Voice.ok) { Voice.pick(); try { speechSynthesis.addEventListener('voiceschanged', () => { Voice.pick(); document.dispatchEvent(new Event('ms-voices')); }); } catch (e) { } }

  const IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    redo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>',
    snd: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="w" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="x" d="M17 9.5l5 5M22 9.5l-5 5"/></svg>'
  };

  /* ---------- הנגן ---------- */
  class Player {
    constructor(root, scene) {
      this.root = root; this.scene = scene; this.cur = -1; this.gen = 0; this.playing = false; this.speed = 1;
      root.classList.add('bp');
      root.innerHTML = `
        <div class="bp-room">
          <div class="bp-stage"><button class="bp-big" type="button" aria-label="הפעלת הסרטון">${IC.play}<span>הפעלת הסרטון</span></button></div>
          <div class="bp-teacher">${TEACHER}<span class="bp-name">המורה</span></div>
        </div>
        <div class="bp-sub"><p class="bp-text" aria-live="polite"></p></div>
        <div class="bp-bar" aria-hidden="true">${scene.steps.map(() => '<i></i>').join('')}</div>
        <div class="bp-ctrl">
          <button type="button" class="bp-btn" data-a="restart" aria-label="מההתחלה">${IC.redo}</button>
          <button type="button" class="bp-btn" data-a="prev" aria-label="הצעד הקודם">${IC.prev}</button>
          <button type="button" class="bp-btn bp-play" data-a="play" aria-label="הפעלה">${IC.play}</button>
          <button type="button" class="bp-btn" data-a="next" aria-label="הצעד הבא">${IC.next}</button>
          <button type="button" class="bp-btn bp-speed" data-a="speed" aria-label="מהירות">×1</button>
          <button type="button" class="bp-btn bp-snd" data-a="sound" aria-label="קול"></button>
        </div>
        <p class="bp-note" hidden></p>
        <details class="bp-script"><summary>כל הכתוביות של הסרטון</summary><ol>${scene.steps.map(s => `<li>${iso(s.say)}</li>`).join('')}</ol></details>`;
      this.stage = root.querySelector('.bp-stage');
      this.text = root.querySelector('.bp-text');
      this.teacher = root.querySelector('.bp-teacher');
      this.text.textContent = scene.intro || 'לחצו על "הפעלת הסרטון", והמורה יפתור את השאלה על הלוח וידבר.';
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-a], .bp-big'); if (!b) return;
        const act = b.classList.contains('bp-big') ? 'play' : b.dataset.a;
        if (act === 'play') this.playing ? this.pause() : this.play(this.cur < 0 || this.cur >= this.scene.steps.length - 1 && this.finished ? 0 : this.cur + (this.finished ? 1 : 0));
        if (act === 'next') this.step(1);
        if (act === 'prev') this.step(-1);
        if (act === 'restart') { this.stop(); this.play(0); }
        if (act === 'speed') { this.speed = this.speed === 1 ? 1.25 : this.speed === 1.25 ? 1.5 : 1; b.textContent = '×' + this.speed; }
        if (act === 'sound') { Voice.on = !Voice.on; if (!Voice.on) Voice.stop(); this.soundUi(); }
      });
      this.onVoices = () => this.soundUi();
      document.addEventListener('ms-voices', this.onVoices);
      this.soundUi();
      this.mode = null;
      this.build();
      this.ro = new ResizeObserver(() => { const m = this.pickMode(); if (m !== this.mode) { this.stop(); this.build(); this.renderUpTo(this.cur + 1); } });
      this.ro.observe(this.stage);
    }
    soundUi() {
      const b = this.root.querySelector('.bp-snd'), note = this.root.querySelector('.bp-note');
      const has = Voice.ok && !!(Voice.voice || Voice.pick());
      b.innerHTML = IC.snd; b.classList.toggle('off', !Voice.on || !has);
      b.setAttribute('aria-label', Voice.on ? 'השתקת הקול' : 'הפעלת הקול');
      b.setAttribute('aria-pressed', String(Voice.on && has));
      if (!has) { note.hidden = false; note.textContent = 'במכשיר הזה לא נמצא קול בעברית, ולכן יש רק כתוביות. בדרך כלל אפשר להוסיף קול עברי בהגדרות המכשיר, בחלק של "דיבור" או "הקראה".'; }
      else if (!Voice.on) { note.hidden = false; note.textContent = 'הקול כבוי. לחצו על הרמקול כדי לשמוע את המורה.'; }
      else note.hidden = true;
    }
    destroy() { this.stop(); this.ro && this.ro.disconnect(); document.removeEventListener('ms-voices', this.onVoices); }
    pickMode() { return this.stage.clientWidth && this.stage.clientWidth < 560 ? 'port' : 'land'; }
    build() {
      this.mode = this.pickMode();
      this.L = layout(this.scene.view, this.mode);
      const old = this.stage.querySelector('svg.board-svg'); if (old) old.remove();
      this.s = makeSvg(this.L);
      this.s.svg.setAttribute('aria-label', 'לוח: ' + this.scene.title);
      this.stage.prepend(this.s.svg);
      this.stage.style.aspectRatio = this.L.W + ' / ' + this.L.H;
      this.ctx = { L: this.L, g: this.s.g, id: this.s.id, noteRow: 0 };
      if (this.cur < 0) draw(this.ctx, { t: 'title', s: this.scene.board || this.scene.title });
    }
    clear() {
      const s = this.s;
      for (const k of ['under', 'lines', 'top', 'notes']) s.g[k].innerHTML = '';
      this.ctx.noteRow = 0;
      const L = this.L;
      if (L.mode === 'land') el('line', { x1: L.notes.x - 18, y1: 24, x2: L.notes.x - 18, y2: L.H - 24, stroke: COL.chalk, 'stroke-opacity': .12, 'stroke-width': 2 }, s.g.under);
      else if (L.mode === 'port') el('line', { x1: 24, y1: L.notes.y - 34, x2: L.W - 24, y2: L.notes.y - 34, stroke: COL.chalk, 'stroke-opacity': .12, 'stroke-width': 2 }, s.g.under);
    }
    renderUpTo(k) { // מצייר מיד (בלי אנימציה) את כל הצעדים שלפני k
      this.clear();
      if (k <= 0 && this.cur < 0) { draw(this.ctx, { t: 'title', s: this.scene.board || this.scene.title }); return; }
      for (let i = 0; i < k && i < this.scene.steps.length; i++) for (const a of this.scene.steps[i].do || []) draw(this.ctx, a);
    }
    ui() {
      this.root.classList.toggle('playing', this.playing);
      this.root.classList.toggle('started', this.cur >= 0);
      this.root.querySelector('.bp-play').setAttribute('aria-label', this.playing ? 'השהיה' : 'הפעלה');
      this.root.querySelectorAll('.bp-bar i').forEach((d, i) => { d.classList.toggle('on', i < this.cur || (i === this.cur && this.finished)); d.classList.toggle('now', i === this.cur); });
    }
    caption(k) { this.text.innerHTML = iso(this.scene.steps[k].say); }
    talk(on) { this.teacher.classList.toggle('talking', on); }
    point(on) { this.teacher.classList.toggle('pointing', on); }
    stop() { this.gen++; this.playing = false; Voice.stop(); this.talk(false); this.point(false); this.s && (this.s.pencil.style.opacity = 0); this.ui(); }
    pause() { this.stop(); this.renderUpTo(this.cur + 1); this.finished = true; this.ui(); }
    async play(from) {
      const gen = ++this.gen; this.playing = true;
      for (let k = from; k < this.scene.steps.length; k++) {
        this.cur = k; this.finished = false; this.ui();
        const spoke = await this.runStep(k, gen); if (gen !== this.gen) return;
        this.finished = true; this.ui();
        await this.wait(spoke ? 700 / this.speed : this.readTime(k), gen); if (gen !== this.gen) return;
      }
      this.playing = false; this.talk(false); this.ui();
    }
    async step(dir) {
      const was = this.playing;
      this.stop();
      const k = Math.max(0, Math.min(this.scene.steps.length - 1, (this.cur < 0 ? -1 : this.cur) + dir));
      if (dir < 0) { this.cur = k; this.renderUpTo(k + 1); this.caption(k); this.finished = true; this.ui(); return; }
      if (was) { this.play(k); return; }
      const gen = ++this.gen; this.cur = k; this.finished = false; this.ui();
      await this.runStep(k, gen);
      if (gen === this.gen) { this.finished = true; this.talk(false); this.ui(); }
    }
    readTime(k) { return Math.max(2300, this.scene.steps[k].say.length * 62) / this.speed; }
    wait(ms, gen) {
      return new Promise(res => { const t0 = performance.now(); const tick = () => { if (gen !== this.gen || performance.now() - t0 >= ms) res(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    }
    /* מריץ צעד: המורה מדבר והעיפרון מצייר באותו זמן. מחזיר true אם היה קול */
    async runStep(k, gen) {
      this.renderUpTo(k);
      this.caption(k); this.talk(true);
      const st = this.scene.steps[k];
      const rate = this.speed === 1 ? 0.95 : this.speed === 1.25 ? 1.15 : 1.35;
      const speech = Voice.speak(st.speak || st.say, rate).then(r => { if (gen === this.gen) this.talk(false); return r; });
      const items = [];
      for (const a of st.do || []) items.push(...draw(this.ctx, a));
      if (!reduce()) {
        for (const it of items) prep(it);
        this.point(items.length > 0);
        for (const it of items) { await this.anim(it, gen); if (gen !== this.gen) return false; }
        this.s.pencil.style.opacity = 0;
      }
      this.point(false);
      const spoke = await speech;
      if (gen !== this.gen) return false;
      if (!spoke) setTimeout(() => { if (gen === this.gen && !this.playing) this.talk(false); }, 600);
      return spoke;
    }
    anim(it, gen) {
      const pen = this.s.pencil, sp = this.speed;
      let dur, at;
      if (it.kind === 'fade') dur = 500;
      else if (it.kind === 'pop') dur = 280;
      else if (it.kind === 'write') dur = Math.min(2600, 160 + it.node.textContent.length * 62);
      else dur = Math.max(340, Math.min(1400, it.len * 2.8));
      dur /= sp;
      if (it.kind === 'stroke' || it.kind === 'trace') at = t => it.node.getPointAtLength(it.len * t);
      else if (it.kind === 'write') at = t => ({ x: it.box.x + it.box.width * t, y: it.box.y + it.box.height * .78 + Math.sin(t * 40) * 2.5 });
      else if (it.kind === 'pop') at = () => ({ x: it.at[0], y: it.at[1] });
      pen.style.opacity = at ? 1 : 0;
      return new Promise(res => {
        const t0 = performance.now();
        const frame = now => {
          if (gen !== this.gen) { finish(it); return res(); }
          const t = Math.max(0, Math.min(1, (now - t0) / dur)), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          apply(it, it.kind === 'write' ? t : e);
          if (at) { const p = at(it.kind === 'write' ? t : e); pen.setAttribute('transform', `translate(${p.x},${p.y})`); }
          if (t < 1) requestAnimationFrame(frame); else { finish(it); res(); }
        };
        requestAnimationFrame(frame);
      });
    }
  }

  function prep(it) {
    const n = it.node;
    if (it.kind === 'stroke' || it.kind === 'trace') {
      it.len = n.getTotalLength();
      if (it.kind === 'stroke') { n.style.strokeDasharray = it.len; n.style.strokeDashoffset = it.len; }
      else n.style.opacity = 0;
    } else if (it.kind === 'write') {
      it.box = n.getBBox();
      const svg = n.ownerSVGElement, id = 'c' + (++uid);
      const cp = el('clipPath', { id }, svg.querySelector('defs'));
      it.rect = el('rect', { x: it.box.x - 4, y: it.box.y - 8, width: 0, height: it.box.height + 16 }, cp);
      it.cp = cp;
      n.setAttribute('clip-path', `url(#${id})`);
    } else { n.style.opacity = 0; }
  }
  function apply(it, t) {
    const n = it.node;
    if (it.kind === 'stroke') n.style.strokeDashoffset = it.len * (1 - t);
    else if (it.kind === 'trace') n.style.opacity = t;
    else if (it.kind === 'write') it.rect.setAttribute('width', (it.box.width + 8) * t);
    else n.style.opacity = t;
  }
  function finish(it) {
    const n = it.node;
    n.style.strokeDasharray = ''; n.style.strokeDashoffset = ''; n.style.opacity = '';
    if (it.cp) { n.removeAttribute('clip-path'); it.cp.remove(); }
  }

  MS.board = { Player, figure, Voice };
})();
