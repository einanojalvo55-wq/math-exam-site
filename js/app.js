/* המסכים של האתר והמעבר ביניהם: בית, נושאים, שיעור בנושא, תרגול */
window.MS = window.MS || {};
(function () {
  const main = document.getElementById('main');
  const { h, ICON } = MS.ui;
  const S = MS.store;
  let players = [], timers = [];

  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const short = s => { const d = parse(s); return `${d.getDate()}.${d.getMonth() + 1}`; };
  const dayName = s => DAYS[parse(s).getDay()];
  const examAt = () => { const d = parse(MS.EXAM_DATE); d.setHours(MS.EXAM_TIME[0], MS.EXAM_TIME[1], 0, 0); return d; };
  const I = {
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4 0 7-2.7 7-6.8 0-4.2-3.2-6.6-4.3-10.2-.3 2.4-1.6 3.8-2.9 4.6C11.4 6.7 10 4.2 8.2 2.5 8.4 6.6 5 9.4 5 15.2 5 19.3 8 22 12 22z"/></svg>',
    redo: ICON.redo,
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
  };

  function solvedCount(t) { return t.questions.filter(q => S.isSolved(q.id)).length; }
  function pct(t) { return t.ready && t.questions.length ? Math.round(100 * solvedCount(t) / t.questions.length) : 0; }
  function bar(p, label) { return `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${label}"><i style="width:${p}%"></i></div>`; }
  function nextTopic() { return MS.topics.find(t => t.ready && !S.topicDone(t.id)) || null; }
  function setTimer(fn, ms) { fn(); timers.push(setInterval(fn, ms)); }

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

  /* ---------- תוכנית הלמידה ---------- */
  function planList() {
    const t0 = S.today();
    const rows = MS.topics.map((t, i) => {
      const done = S.topicDone(t.id), les = S.lesson(t.id), started = les.seen.length > 0;
      const p = pct(t);
      let state = 'soon', chip = `<span class="chip soon">יעלה עד ${short(t.by)}</span>`, action = `<span class="pl-wait">${I.lock}עוד לא עלה</span>`;
      if (t.ready) {
        state = done ? 'done' : 'ready';
        chip = done ? `<span class="chip ok">${ICON.check}סיימתי</span>` : started ? '<span class="chip go">בתהליך</span>' : '<span class="chip go">מוכן ללמידה</span>';
        action = `<a class="btn ${done ? 'ghost' : ''}" href="#t-${t.id}">${done ? 'לחזור על הנושא' : started ? 'להמשיך ללמוד' : 'להתחיל ללמוד'}${ICON.next}</a>`;
      }
      const late = !done && t.by < t0 ? ' late' : '';
      return `<li class="pl ${state}">
        <span class="pl-n">${done ? ICON.check : i + 1}</span>
        <div class="pl-main">
          <div class="pl-top"><h3>${t.title}</h3>${chip}</div>
          <p class="pl-note">${t.note}</p>
          ${t.ready ? `<div class="pl-prog">${bar(p, 'התקדמות ב' + t.title)}<span>${solvedCount(t)}/${t.questions.length} שאלות</span></div>` : ''}
          <p class="pl-date${late}">יעד: עד יום ${dayName(t.by)}, ${short(t.by)}</p>
        </div>
        <div class="pl-act">${action}</div>
      </li>`;
    }).join('');
    return `<ol class="plan-list">${rows}
      <li class="pl review"><span class="pl-n">${I.target}</span><div class="pl-main"><div class="pl-top"><h3>חזרה כללית ומבחני תרגול</h3></div>
        <p class="pl-note">תרגול מעורב מכל הנושאים, שאלות שטעית בהן ומבחן לדוגמה.</p><p class="pl-date">${short(MS.REVIEW_FROM)}–${short(S.addDays(MS.EXAM_DATE, -1))}</p></div></li>
      <li class="pl exam"><span class="pl-n">★</span><div class="pl-main"><div class="pl-top"><h3>המבחן</h3></div><p class="pl-date">יום ${dayName(MS.EXAM_DATE)}, ${short(MS.EXAM_DATE)}.2026</p></div></li>
    </ol>`;
  }

  /* ---------- בית ---------- */
  function home() {
    const all = MS.allQuestions();
    const daily = S.dailySet(all);
    const left = daily.ids.filter(id => !daily.done.includes(id)).length;
    const due = S.dueIds(all).length;
    const st = S.stats(all);
    const nt = nextTopic();
    const learnCard = nt ? (() => {
      const les = S.lesson(nt.id), n = nt.sections.length, cur = Math.min(les.step, n - 1);
      const started = les.seen.length > 0;
      return `<a class="act learn" href="#t-${nt.id}">
        <span class="act-ic">${I.book}</span>
        <span class="act-k">${started ? 'ממשיכים ללמוד' : 'הנושא הבא ללמידה'}</span>
        <b class="act-t">${nt.title}</b>
        <span class="act-s">${started ? `שלב ${cur + 1} מתוך ${n}: ${nt.sections[cur].nav}` : `${n} שלבים: הסבר, סרטון לוח, דוגמה פתורה ותרגול`}</span>
        ${bar(Math.round(100 * les.seen.length / n), 'התקדמות בשיעור')}
        <span class="act-go">${started ? 'להמשיך מאיפה שעצרתי' : 'להתחיל ללמוד'}${ICON.next}</span></a>`;
    })() : `<div class="act learn"><span class="act-ic">${I.book}</span><span class="act-k">ממשיכים ללמוד</span><b class="act-t">כל הנושאים שעלו נלמדו</b><span class="act-s">הנושא הבא יעלה בקרוב. בינתיים כדאי לתרגל.</span></div>`;
    main.innerHTML = `
      <section class="hero">
        <div class="hero-in">
          <p class="kicker">מבחן אמצע · כיתה י' · 4 יח"ל</p>
          <h1>המבחן במתמטיקה</h1>
          <p class="hero-date">יום ${dayName(MS.EXAM_DATE)}, 27.12.2026 · בשעה ${MS.EXAM_TIME[0]}:${String(MS.EXAM_TIME[1]).padStart(2, '0')}</p>
          <div class="cd" aria-live="off" aria-label="זמן שנשאר עד המבחן"></div>
          <p class="hero-topics">גאומטריה אנליטית · משולשים ומרובעים · דמיון · קטע אמצעים · טרנספורמציות · התפלגות נורמלית</p>
        </div>
        <div class="hero-art"></div>
      </section>

      <section class="band">
        <h2>מה עושים היום</h2>
        <div class="today">
          ${learnCard}
          <a class="act practice" href="#practice-today">
            <span class="act-ic">${I.target}</span>
            <span class="act-k">תרגול היום</span>
            <b class="act-t">${left ? `${left} שאלות מחכות לך` : 'סיימת את התרגול של היום'}</b>
            <span class="act-s">${due ? `${due} מהן חזרה על שאלות שטעית בהן` : 'שאלות מעורבות מכל הנושאים שנלמדו'}</span>
            ${bar(Math.round(100 * daily.done.length / Math.max(1, daily.ids.length)), 'התקדמות בתרגול היום')}
            <span class="act-go">${left ? (daily.done.length ? 'להמשיך לתרגל' : 'להתחיל לתרגל') : 'לראות את התשובות'}${ICON.next}</span>
          </a>
        </div>
        <dl class="stats">
          <div><dt>שאלות שפתרת</dt><dd>${st.solved}<small> מתוך ${st.total}</small></dd></div>
          <div><dt>מחכות לחזרה</dt><dd>${due}</dd></div>
          <div><dt>ימי למידה ברצף</dt><dd>${S.streak()}</dd></div>
        </dl>
      </section>

      <section class="band">
        <h2>תוכנית הלמידה עד המבחן</h2>
        <p class="sub">נושא אחד כל יום-יומיים, ובשבוע האחרון חזרה כללית. לכל נושא יש הסבר מהבסיס, סרטון לוח עם המורה, דוגמה פתורה ותרגול.</p>
        ${planList()}
      </section>
      ${S.available ? '' : '<p class="band warnline">שים לב: הדפדפן הזה לא שומר התקדמות (אולי זה מצב גלישה בסתר). האתר עובד, אבל ההתקדמות לא תישמר.</p>'}`;
    countdown(main.querySelector('.cd'));
    main.querySelector('.hero-art').appendChild(MS.board.figure({
      view: [-1, 9, -1, 7], alt: 'משולש על מערכת צירים, עם תיכון וגובה',
      items: [{ t: 'axes', step: 1 }, { t: 'seg', a: [1, 1], b: [7, 1] }, { t: 'seg', a: [7, 1], b: [2, 6] }, { t: 'seg', a: [2, 6], b: [1, 1] },
        { t: 'seg', a: [2, 6], b: [4, 1], col: 'yellow' }, { t: 'tick', a: [1, 1], b: [4, 1] }, { t: 'tick', a: [4, 1], b: [7, 1] },
        { t: 'seg', a: [2, 6], b: [2, 1], col: 'blue', dash: true }, { t: 'right', v: [2, 1], a: [2, 6], b: [7, 1], col: 'blue' },
        { t: 'pt', p: [2, 6], l: 'A', pos: 'n' }, { t: 'pt', p: [1, 1], l: 'B', pos: 'sw' }, { t: 'pt', p: [7, 1], l: 'C', pos: 'se' }, { t: 'pt', p: [4, 1], l: 'M', pos: 's', col: 'yellow' }]
    }));
  }

  /* ---------- כל הנושאים ---------- */
  function topics() {
    main.innerHTML = `
      <section class="phead"><div class="phead-in">
        <h1>הנושאים למבחן</h1>
        <p class="sub">לפי ההודעה של המורה. כל נושא בנוי משלבים: קודם מבינים, אחר כך רואים פתרון על הלוח, ובסוף מתרגלים לבד.</p>
      </div></section>
      <div class="wrap">${planList()}</div>`;
  }

  /* ---------- שיעור בנושא, שלב אחרי שלב ---------- */
  function lesson(id, stepParam) {
    const t = MS.topics.find(x => x.id === id);
    if (!t || !t.ready) return notFound();
    const n = t.sections.length;
    let k = stepParam ? Math.max(0, Math.min(n - 1, stepParam - 1)) : Math.min(S.lesson(id).step, n - 1);
    S.setLesson(id, k);
    const seen = S.lesson(id).seen;
    const sec = t.sections[k];
    const idx = MS.topics.indexOf(t);
    main.innerHTML = `
      <section class="phead lhead"><div class="phead-in">
        <a class="back" href="#topics">${I.back}כל הנושאים</a>
        <p class="kicker">נושא ${idx + 1} מתוך ${MS.topics.length}</p>
        <h1>${t.title}</h1>
        <div class="stepper">
          <div class="st-top"><span class="st-count">שלב <b>${k + 1}</b> מתוך ${n}: ${sec.nav}</span>
            <button type="button" class="st-toggle" aria-expanded="false" aria-controls="st-list">כל השלבים<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
          <div class="st-bar">${t.sections.map((s, j) => `<a href="#t-${id}-${j + 1}" class="${j === k ? 'cur' : seen.includes(j) ? 'seen' : ''}" aria-label="שלב ${j + 1}: ${s.nav}"></a>`).join('')}</div>
          <ol class="st-list" id="st-list" hidden>${t.sections.map((s, j) => `<li><a href="#t-${id}-${j + 1}" class="${j === k ? 'cur' : ''}"><span class="st-n">${seen.includes(j) && j !== k ? ICON.check : j + 1}</span>${s.title}</a></li>`).join('')}</ol>
        </div>
      </div></section>
      <div class="wrap lesson">
        <article class="sec step" id="step">
          <p class="step-k">שלב ${k + 1}</p>
          <h2>${sec.title}</h2>
          ${sec.html || ''}
          <div class="slot"></div>
        </article>
        <nav class="lnav" aria-label="מעבר בין שלבים">
          ${k > 0 ? `<a class="btn ghost" href="#t-${id}-${k}">${ICON.prev}הקודם</a>` : '<span></span>'}
          ${k < n - 1 ? `<a class="btn big" href="#t-${id}-${k + 2}"><span>הבא: ${t.sections[k + 1].nav}</span>${ICON.next}</a>` : '<button type="button" class="btn big done-btn"></button>'}
        </nav>
        ${k === n - 1 ? `<p class="after">אחרי שסיימת: <a href="#practice-today">לתרגול היום</a> · <a href="#home">לתוכנית הלמידה</a></p>` : ''}
      </div>`;
    const slot = main.querySelector('.slot');
    if (sec.board) { const box = document.createElement('div'); slot.appendChild(box); players.push(new MS.board.Player(box, t.scenes[sec.board])); }
    if (sec.example) slot.appendChild(MS.ui.example(sec.example));
    if (sec.practice) {
      const box = document.createElement('div'); slot.appendChild(box);
      MS.ui.runner(box, t.questions, { endLabel: 'סיום התרגול', onEnd: () => { location.hash = '#t-' + id + '-' + n; main.querySelector('.lnav').scrollIntoView({ behavior: 'smooth' }); } });
    }
    const db = main.querySelector('.done-btn');
    if (db) {
      const paint = () => { const d = S.topicDone(id); db.innerHTML = d ? ICON.check + 'סימנת שסיימת את הנושא' : 'סיימתי את הנושא' + ICON.check; db.classList.toggle('is-done', d); };
      db.addEventListener('click', () => { S.setTopicDone(id, !S.topicDone(id)); paint(); });
      paint();
    }
    const tg = main.querySelector('.st-toggle'), lst = main.querySelector('.st-list');
    tg.addEventListener('click', () => { lst.hidden = !lst.hidden; tg.setAttribute('aria-expanded', String(!lst.hidden)); });
    MS.ui.math(main);
  }

  /* ---------- תרגול ---------- */
  function practice() {
    const all = MS.allQuestions();
    const daily = S.dailySet(all);
    const wrong = all.filter(q => MS.ui.qState(q.id) === 'bad');
    main.innerHTML = `
      <section class="phead"><div class="phead-in">
        <h1>תרגול</h1>
        <p class="sub">פותרים במחברת, ובודקים כאן. שאלה שטעית בה חוזרת למחרת, ואחרי תשובה נכונה היא חוזרת במרווחים הולכים וגדלים: 2, 4, 7 ו-14 ימים. ככה החומר נשאר בזיכרון.</p>
      </div></section>
      <div class="wrap">
        <a class="pcard main" href="#practice-today">
          <span class="act-ic">${I.target}</span>
          <div><b>תרגול היום</b><p>${daily.ids.length} שאלות מעורבות · ענית על ${daily.done.length}</p>${bar(Math.round(100 * daily.done.length / Math.max(1, daily.ids.length)), 'תרגול היום')}</div>
          <span class="pc-go">${ICON.next}</span></a>
        <h2 class="h-sec">תרגול לפי נושא</h2>
        <div class="pgrid">${MS.topics.map(t => t.ready
          ? `<a class="pcard" href="#practice-${t.id}"><div><b>${t.title}</b><p>${t.questions.length} שאלות · פתרת ${solvedCount(t)}</p>${bar(pct(t), t.title)}</div><span class="pc-go">${ICON.next}</span></a>`
          : `<div class="pcard off"><div><b>${t.title}</b><p>יעלה עד ${short(t.by)}</p></div></div>`).join('')}</div>
        <h2 class="h-sec">שאלות שטעיתי בהן</h2>
        ${wrong.length ? `<a class="pcard" href="#practice-mistakes"><div><b>${wrong.length} שאלות לחזרה</b><p>כל השאלות שהתשובה האחרונה שלך בהן הייתה שגויה, או שנעזרת בפתרון.</p></div><span class="pc-go">${ICON.next}</span></a>`
          : '<p class="empty">אין כרגע שאלות לחזרה. כשתטעה בשאלה, היא תופיע כאן.</p>'}
      </div>`;
  }

  function practiceRun(kind) {
    const all = MS.allQuestions();
    let qs, title, sub;
    if (kind === 'today') {
      const set = S.dailySet(all);
      qs = set.ids.map(MS.findQuestion).filter(Boolean);
      title = 'תרגול היום'; sub = 'שאלות מעורבות מכל הנושאים שנלמדו, כולל חזרה על שאלות שטעית בהן.';
    } else if (kind === 'mistakes') {
      qs = all.filter(q => MS.ui.qState(q.id) === 'bad');
      title = 'שאלות שטעיתי בהן'; sub = 'נסה לפתור שוב, הפעם לבד.';
    } else {
      const t = MS.topics.find(x => x.id === kind && x.ready);
      if (!t) return notFound();
      qs = t.questions; title = 'תרגול: ' + t.title; sub = `${qs.length} שאלות. קודם שאלות קצרות, ואחר כך שאלות מדף העבודה של המורה.`;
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
          <div class="sum-row"><div class="ok"><b>${ok}</b><span>פתרת נכון</span></div><div class="bad"><b>${bad}</b><span>לחזרה</span></div><div><b>${nw}</b><span>דילגת</span></div></div>
          <p>${bad ? 'השאלות שטעית בהן יחזרו אליך מחר בתרגול היומי. כדאי לעבור שוב על הפתרון המלא שלהן.' : 'עבודה מצוינת!'}</p>
          <div class="sum-btns"><a class="btn" href="#home">לתוכנית הלמידה</a><a class="btn ghost" href="#practice">לתרגולים נוספים</a></div></div>`;
        box.scrollIntoView();
      }
    });
  }

  function notFound() {
    main.innerHTML = '<section class="phead"><div class="phead-in"><h1>העמוד לא נמצא</h1><p class="sub"><a href="#home">חזרה לדף הבית</a></p></div></section>';
  }

  /* ---------- נתב ---------- */
  function route() {
    players.forEach(p => p.destroy()); players = [];
    timers.forEach(clearInterval); timers = [];
    const hsh = (location.hash || '#home').slice(1);
    let nav = 'home', m;
    if (hsh === 'home' || hsh === '') home();
    else if (hsh === 'topics') { topics(); nav = 'topics'; }
    else if ((m = hsh.match(/^t-([a-z]+)(?:-(\d+))?$/))) { lesson(m[1], m[2] ? +m[2] : 0); nav = 'topics'; }
    else if (hsh === 'practice') { practice(); nav = 'practice'; }
    else if (hsh === 'daily') { location.replace('#practice-today'); return; }
    else if ((m = hsh.match(/^practice-([a-z]+)$/))) { practiceRun(m[1]); nav = 'practice'; }
    else notFound();
    document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  route();
})();
