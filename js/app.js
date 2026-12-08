/* המסכים של האתר והמעבר ביניהם: בית, נושאים, עמוד נושא (סרטונים, הסבר, תרגול), תרגול */
window.MS = window.MS || {};
(function () {
  const main = document.getElementById('main');
  const { ICON } = MS.ui;
  const S = MS.store;
  let players = [], timers = [];

  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const short = s => { const d = parse(s); return `${d.getDate()}.${d.getMonth() + 1}`; };
  const dayName = s => DAYS[parse(s).getDay()];
  const examAt = () => { const d = parse(MS.EXAM_DATE); d.setHours(MS.EXAM_TIME[0], MS.EXAM_TIME[1], 0, 0); return d; };
  const I = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" transform="matrix(-1 0 0 1 24 0)"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4 0 7-2.7 7-6.8 0-4.2-3.2-6.6-4.3-10.2-.3 2.4-1.6 3.8-2.9 4.6C11.4 6.7 10 4.2 8.2 2.5 8.4 6.6 5 9.4 5 15.2 5 19.3 8 22 12 22z"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    film: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'
  };

  const vids = t => t.videos || [];
  const watched = t => vids(t).filter(v => S.videoDone(t.id, v.id)).length;
  const solved = t => t.questions.filter(q => S.isSolved(q.id)).length;
  function pct(t) { const tot = vids(t).length + t.questions.length; return tot ? Math.round(100 * (watched(t) + solved(t)) / tot) : 0; }
  function bar(p, label) { return `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${label}"><i style="width:${p}%"></i></div>`; }
  function setTimer(fn, ms) { fn(); timers.push(setInterval(fn, ms)); }
  const dur = (t, v) => MS.board.fmtDur(MS.board.videoInfo(t.id, v).dur);
  function nextVideoIn(t) { const i = vids(t).findIndex(v => !S.videoDone(t.id, v.id)); return i < 0 ? 0 : i; }
  /* "להמשיך מאיפה שעצרתי": הסרטון הבא שעוד לא נצפה, קודם בנושא האחרון שלמדתי */
  function resume() {
    const ready = MS.topics.filter(t => t.ready && vids(t).length);
    const last = ready.find(t => t.id === S.lastTopic);
    const t = (last && watched(last) < vids(last).length) ? last : ready.find(x => watched(x) < vids(x).length);
    if (!t) return null;
    const i = nextVideoIn(t);
    return { t, i, v: vids(t)[i], started: !!S.lastTopic || ready.some(x => watched(x) > 0) };
  }

  /* ---------- ספירה לאחור חיה ---------- */
  function countdown(el) {
    setTimer(() => {
      let ms = examAt() - new Date();
      if (ms <= 0) { el.innerHTML = '<p class="cd-done">המבחן התחיל. בהצלחה!</p>'; return; }
      const d = Math.floor(ms / 864e5); ms -= d * 864e5;
      const hh = Math.floor(ms / 36e5); ms -= hh * 36e5;
      const mm = Math.floor(ms / 6e4); ms -= mm * 6e4;
      const ss = Math.floor(ms / 1e3);
      const cell = (n, l) => `<div class="cd-c"><b>${String(n).padStart(2, '0')}</b><span>${l}</span></div>`;
      el.innerHTML = cell(d, 'ימים') + cell(hh, 'שעות') + cell(mm, 'דקות') + cell(ss, 'שניות');
    }, 1000);
  }

  /* ---------- כרטיס נושא ---------- */
  function topicCard(t, i) {
    const n = vids(t).length, w = watched(t), done = S.topicDone(t.id), late = !done && t.by < S.today();
    if (!t.ready) return `<li class="tcard soon"><span class="tc-n">${i + 1}</span><div class="tc-main"><h3>${t.title}</h3><p class="tc-note">${t.note}</p></div></li>`;
    const k = nextVideoIn(t), allSeen = n && w === n;
    return `<li class="tcard${done ? ' done' : ''}">
      <a class="tc-link" href="#t-${t.id}" aria-label="${t.title}: עמוד הנושא"></a>
      <span class="tc-n">${done ? ICON.check : i + 1}</span>
      <div class="tc-main">
        <h3>${t.title}</h3>
        <p class="tc-note">${t.note}</p>
        <p class="tc-meta"><span>${I.film}${n} סרטונים</span><span>${t.questions.length} שאלות</span><span class="${late ? 'late' : ''}">${I.cal}יעד: ${dayName(t.by)} ${short(t.by)}</span></p>
        <div class="tc-prog">${bar(pct(t), 'התקדמות ב' + t.title)}<span>צפית ב-${w}/${n} · פתרת ${solved(t)}/${t.questions.length}</span></div>
      </div>
      <div class="tc-act">
        <a class="btn" href="#v-${t.id}-${k + 1}">${I.play}${allSeen ? 'לצפות שוב' : w ? 'הסרטון הבא' : 'צפה בסרטון'}</a>
        <a class="btn ghost" href="#practice-${t.id}">תרגול</a>
      </div>
    </li>`;
  }
  const topicGrid = () => `<ol class="tgrid">${MS.topics.map(topicCard).join('')}</ol>`;

  /* ---------- בית ---------- */
  function home() {
    const all = MS.allQuestions();
    const daily = S.dailySet(all);
    const left = daily.ids.filter(id => !daily.done.includes(id)).length;
    const due = S.dueIds(all).length;
    const st = S.stats(all);
    const r = resume();
    const cta = r ? `<a class="cta" href="#v-${r.t.id}-${r.i + 1}">
        <span class="cta-ic">${I.play}</span>
        <span class="cta-txt"><b>${r.started ? 'להמשיך מאיפה שעצרתי' : 'להתחיל: הסרטון הראשון'}</b><span>${r.t.title} · ${r.v.title} · ${dur(r.t, r.v)} דק'</span></span>
      </a>` : `<a class="cta" href="#practice-today"><span class="cta-ic">${I.target}</span><span class="cta-txt"><b>צפית בכל הסרטונים</b><span>עכשיו כדאי לתרגל</span></span></a>`;
    main.innerHTML = `
      <section class="hero">
        <div class="hero-in">
          <p class="kicker">מבחן אמצע · כיתה י' · 4 יח"ל</p>
          <h1>המבחן במתמטיקה</h1>
          <p class="hero-date">יום ${dayName(MS.EXAM_DATE)}, 27.12.2026 · בשעה ${MS.EXAM_TIME[0]}:${String(MS.EXAM_TIME[1]).padStart(2, '0')}</p>
          <div class="cd" aria-label="הזמן שנשאר עד המבחן"></div>
          <div class="hero-act">${cta}
            <a class="cta2" href="#practice-today">${I.target}<span><b>תרגול היום</b><small>${left ? `${left} שאלות${due ? ` · ${due} לחזרה` : ''}` : 'הושלם היום'}</small></span></a>
          </div>
        </div>
      </section>

      <section class="band" id="topics-list">
        <div class="band-head"><h2>הנושאים למבחן</h2><p class="sub">לכל נושא יש סרטונים עם המורה, הסבר כתוב, דוגמאות פתורות ותרגול.</p></div>
        ${topicGrid()}
      </section>

      <section class="band">
        <dl class="stats">
          <div><dt>סרטונים שצפית</dt><dd>${MS.topics.reduce((s, t) => s + watched(t), 0)}<small> מתוך ${MS.topics.reduce((s, t) => s + vids(t).length, 0)}</small></dd></div>
          <div><dt>שאלות שפתרת</dt><dd>${st.solved}<small> מתוך ${st.total}</small></dd></div>
          <div><dt>ימי למידה ברצף</dt><dd>${S.streak()}</dd></div>
        </dl>
        <p class="plan-note">${I.cal} נושא אחד כל יום-יומיים לפי תאריכי היעד. מ-${short(MS.REVIEW_FROM)} ועד המבחן: חזרה כללית ותרגול מעורב.</p>
      </section>
      ${S.available ? '' : '<p class="band warnline">שימו לב: הדפדפן הזה לא שומר התקדמות (אולי זה מצב גלישה בסתר). האתר עובד, אבל ההתקדמות לא תישמר.</p>'}`;
    countdown(main.querySelector('.cd'));
  }

  /* ---------- כל הנושאים ---------- */
  function topics() {
    main.innerHTML = `
      <section class="phead"><div class="phead-in">
        <h1>הנושאים למבחן</h1>
        <p class="sub">לפי ההודעה של המורה, בסדר הלמידה. בכל נושא: קודם סרטונים, אחר כך הסבר כתוב, דוגמה פתורה ותרגול.</p>
      </div></section>
      <div class="wrap">${topicGrid()}</div>`;
  }

  /* ---------- עמוד נושא: סרטונים למעלה, ואחריהם כל השאר ---------- */
  function lesson(id, vNum, autoplay) {
    const t = MS.topics.find(x => x.id === id);
    if (!t || !t.ready) return notFound();
    const list = vids(t), idx = MS.topics.indexOf(t), nextT = MS.topics[idx + 1];
    let cur = vNum ? Math.max(0, Math.min(list.length - 1, vNum - 1)) : (() => { const lv = S.lastVideo(id); const j = list.findIndex(v => v.id === lv); return j >= 0 && !S.videoDone(id, lv) ? j : nextVideoIn(t); })();
    const tabs = [...t.sections.map(s => [s.id, s.tab || s.title]), ['practice', 'תרגול']];
    main.innerHTML = `
      <section class="phead tp-head"><div class="phead-in">
        <a class="back" href="#topics">${I.back}כל הנושאים</a>
        <p class="kicker">נושא ${idx + 1} מתוך ${MS.topics.length} · יעד: יום ${dayName(t.by)}, ${short(t.by)}</p>
        <h1>${t.title}</h1>
        <p class="sub">${t.subtitle || t.note}</p>
      </div></section>
      <div class="wrap tp">
        <section class="tp-video" aria-label="סרטון">
          <h2 class="tp-vtitle"><span class="tp-vnum"></span><span class="tp-vname"></span></h2>
          <div class="tp-player"></div>
        </section>
        <section class="vlist-box" aria-label="הסרטונים בנושא">
          <h2 class="h-sec">הסרטונים בנושא <small>${list.length} סרטונים</small></h2>
          <ol class="vlist">${list.map((v, i) => `<li><button type="button" class="vcard" data-v="${i}">
            <span class="vthumb"><span class="vdur">${dur(t, v)}</span><span class="vplay">${I.play}</span></span>
            <span class="vtxt"><span class="vk">סרטון ${i + 1}</span><b>${v.title}</b><span class="vs">${v.sub || ''}</span></span>
            <span class="vseen" aria-label="נצפה">${ICON.check}</span>
          </button></li>`).join('')}</ol>
        </section>
        <nav class="tp-tabs" aria-label="תוכן הנושא"><div class="tp-tabs-in">${tabs.map(([sid, l]) => `<button type="button" data-go="${sid}">${l}</button>`).join('')}</div></nav>
        ${t.sections.map(s => `<article class="sec" id="sec-${s.id}"><h2>${s.title}</h2>${s.html || ''}<div class="slot"></div></article>`).join('')}
        <article class="sec" id="sec-practice"><h2>תרגול: ${t.title}</h2>
          <p class="lead">קודם שאלות קצרות, ואחר כך שאלות פתוחות בסגנון המבחן. בכל שאלה יש כפתור <b>"רמז"</b>, ובלחיצה נוספת <b>פתרון מלא</b>. שאלות שטעיתם בהן יחזרו בתרגול היומי.</p>
          <div class="rn-box"></div></article>
        <div class="tp-end">
          <button type="button" class="btn big done-btn"></button>
          ${nextT ? `<a class="btn ghost" href="#t-${nextT.id}">לנושא הבא: ${nextT.title}${ICON.next}</a>` : `<a class="btn ghost" href="#practice-today">לתרגול היום${ICON.next}</a>`}
        </div>
      </div>`;
    const vlist = main.querySelectorAll('.vcard');
    const paintList = () => vlist.forEach((b, i) => { b.classList.toggle('cur', i === cur); b.classList.toggle('seen', S.videoDone(id, list[i].id)); b.setAttribute('aria-current', i === cur ? 'true' : 'false'); });
    vlist.forEach((b, i) => { const th = b.querySelector('.vthumb'); th.prepend(MS.board.thumb(list[i])); });
    const box = main.querySelector('.tp-player');
    const select = (i, play) => {
      players.forEach(p => p.destroy()); players = [];
      cur = i;
      const v = list[i];
      main.querySelector('.tp-vnum').textContent = `סרטון ${i + 1} מתוך ${list.length}`;
      main.querySelector('.tp-vname').textContent = v.title;
      box.innerHTML = ''; box.className = 'tp-player';
      const holder = document.createElement('div'); box.appendChild(holder);
      const p = new MS.board.Player(holder, v, {
        topic: id, next: list[i + 1],
        onEnd: () => { S.setVideoDone(id, v.id); paintList(); },
        onNext: () => { select(i + 1, true); main.querySelector('.tp-video').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
      players.push(p); MS._player = p;
      S.setLastVideo(id, v.id);
      history.replaceState(null, '', `#t-${id}-v${i + 1}`);
      paintList();
      if (play) p.autoplay();
    };
    main.querySelector('.vlist').addEventListener('click', e => {
      const b = e.target.closest('.vcard'); if (!b) return;
      select(+b.dataset.v, true);
      const top = main.querySelector('.tp-video').getBoundingClientRect().top + scrollY - 70;
      if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
    });
    main.querySelector('.tp-tabs').addEventListener('click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const sec = document.getElementById('sec-' + b.dataset.go);
      scrollTo({ top: sec.getBoundingClientRect().top + scrollY - 120, behavior: 'smooth' });
    });
    for (const s of t.sections) if (s.example) main.querySelector(`#sec-${s.id} .slot`).appendChild(MS.ui.example(s.example));
    MS.ui.runner(main.querySelector('.rn-box'), t.questions, { endLabel: 'סיום התרגול', onEnd: () => main.querySelector('.tp-end').scrollIntoView({ behavior: 'smooth', block: 'center' }) });
    const db = main.querySelector('.done-btn');
    const paint = () => { const d = S.topicDone(id); db.innerHTML = d ? ICON.check + 'סימנת שסיימת את הנושא' : 'סיימתי את הנושא' + ICON.check; db.classList.toggle('is-done', d); };
    db.addEventListener('click', () => { S.setTopicDone(id, !S.topicDone(id)); paint(); });
    paint();
    MS.ui.math(main);
    select(cur, autoplay);
  }

  /* ---------- תרגול ---------- */
  function practice() {
    const all = MS.allQuestions();
    const daily = S.dailySet(all);
    const wrong = all.filter(q => MS.ui.qState(q.id) === 'bad');
    main.innerHTML = `
      <section class="phead"><div class="phead-in">
        <h1>תרגול</h1>
        <p class="sub">פותרים במחברת ובודקים כאן. שאלה שטעיתם בה חוזרת למחרת, ואחרי תשובה נכונה היא חוזרת במרווחים הולכים וגדלים: 2, 4, 7 ו-14 ימים.</p>
      </div></section>
      <div class="wrap">
        <a class="pcard main" href="#practice-today">
          <span class="act-ic">${I.target}</span>
          <div><b>תרגול היום</b><p>${daily.ids.length} שאלות מעורבות · ענית על ${daily.done.length}</p>${bar(Math.round(100 * daily.done.length / Math.max(1, daily.ids.length)), 'תרגול היום')}</div>
          <span class="pc-go">${ICON.next}</span></a>
        <h2 class="h-sec">תרגול לפי נושא</h2>
        <div class="pgrid">${MS.topics.map(t => t.ready
          ? `<a class="pcard" href="#practice-${t.id}"><div><b>${t.title}</b><p>${t.questions.length} שאלות · פתרת ${solved(t)}</p>${bar(t.questions.length ? Math.round(100 * solved(t) / t.questions.length) : 0, t.title)}</div><span class="pc-go">${ICON.next}</span></a>`
          : `<div class="pcard off"><div><b>${t.title}</b><p>בהכנה</p></div></div>`).join('')}</div>
        <h2 class="h-sec">שאלות לחזרה</h2>
        ${wrong.length ? `<a class="pcard" href="#practice-mistakes"><div><b>${wrong.length} שאלות לחזרה</b><p>שאלות שהתשובה האחרונה בהן הייתה שגויה, או שראית בהן את הפתרון המלא.</p></div><span class="pc-go">${ICON.next}</span></a>`
          : '<p class="empty">אין כרגע שאלות לחזרה. שאלה שתטעו בה תופיע כאן.</p>'}
      </div>`;
  }

  function practiceRun(kind) {
    const all = MS.allQuestions();
    let qs, title, sub;
    if (kind === 'today') {
      const set = S.dailySet(all);
      qs = set.ids.map(MS.findQuestion).filter(Boolean);
      title = 'תרגול היום'; sub = 'שאלות מעורבות מכל הנושאים, כולל חזרה על שאלות שטעיתם בהן.';
    } else if (kind === 'mistakes') {
      qs = all.filter(q => MS.ui.qState(q.id) === 'bad');
      title = 'שאלות לחזרה'; sub = 'נסו לפתור שוב, הפעם בלי הפתרון.';
    } else {
      const t = MS.topics.find(x => x.id === kind && x.ready);
      if (!t) return notFound();
      qs = t.questions; title = 'תרגול: ' + t.title; sub = `${qs.length} שאלות. קודם שאלות קצרות, ואחר כך שאלות פתוחות בסגנון המבחן.`;
    }
    main.innerHTML = `
      <section class="phead"><div class="phead-in">
        <a class="back" href="#practice">${I.back}כל התרגולים</a>
        <h1>${title}</h1><p class="sub">${sub}</p>
      </div></section>
      <div class="wrap"><div class="rn-box"></div></div>`;
    const box = main.querySelector('.rn-box');
    if (!qs.length) { box.innerHTML = '<p class="empty">אין כאן שאלות כרגע. <a href="#practice">חזרה לתרגול</a></p>'; return; }
    MS.ui.runner(box, qs, {
      showTopic: kind === 'today' || kind === 'mistakes',
      endLabel: 'סיום',
      onEnd: () => {
        const ok = qs.filter(q => MS.ui.qState(q.id) === 'ok').length, bad = qs.filter(q => MS.ui.qState(q.id) === 'bad').length, nw = qs.length - ok - bad;
        box.innerHTML = `<div class="summary"><h2>סיכום</h2>
          <div class="sum-row"><div class="ok"><b>${ok}</b><span>נכון</span></div><div class="bad"><b>${bad}</b><span>לחזרה</span></div><div><b>${nw}</b><span>דילגת</span></div></div>
          <p>${bad ? 'השאלות שסומנו לחזרה יחזרו מחר בתרגול היומי. כדאי לעבור שוב על הפתרון המלא שלהן.' : 'עבודה מצוינת!'}</p>
          <div class="sum-btns"><a class="btn" href="#home">לדף הבית</a><a class="btn ghost" href="#practice">לתרגולים נוספים</a></div></div>`;
        box.scrollIntoView();
      }
    });
  }

  function notFound() {
    main.innerHTML = '<section class="phead"><div class="phead-in"><h1>העמוד לא נמצא</h1><p class="sub"><a href="#home">חזרה לדף הבית</a></p></div></section>';
  }

  /* ---------- נתב ---------- */
  const back = document.getElementById('hback');
  function route() {
    players.forEach(p => p.destroy()); players = [];
    timers.forEach(clearInterval); timers = [];
    const hsh = (location.hash || '#home').slice(1);
    let nav = 'home', up = null, m;
    if (hsh === 'home' || hsh === '') home();
    else if (hsh === 'topics') { topics(); nav = 'topics'; up = '#home'; }
    else if ((m = hsh.match(/^t-([a-z]+)(?:-v(\d+))?$/))) { lesson(m[1], m[2] ? +m[2] : 0, false); nav = 'topics'; up = '#topics'; }
    else if ((m = hsh.match(/^v-([a-z]+)-(\d+)$/))) { lesson(m[1], +m[2], true); nav = 'topics'; up = '#topics'; }
    else if ((m = hsh.match(/^t-([a-z]+)-\d+$/))) { location.replace('#t-' + m[1]); return; }
    else if (hsh === 'practice') { practice(); nav = 'practice'; up = '#home'; }
    else if (hsh === 'daily') { location.replace('#practice-today'); return; }
    else if ((m = hsh.match(/^practice-([a-z]+)$/))) { practiceRun(m[1]); nav = 'practice'; up = '#practice'; }
    else notFound();
    document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (back) { back.hidden = !up; if (up) back.href = up; }
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  /* מחכים רגע לרשימת ההקלטות, כדי שמשכי הסרטונים יוצגו נכון */
  Promise.race([MS.board.manifest(), new Promise(r => setTimeout(r, 1500))]).then(route);
})();
