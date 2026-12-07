/* רכיבי תצוגה: שאלה אמריקאית, שאלה פתוחה עם "נתקעתי", דוגמה פתורה, שרטוט */
window.MS = window.MS || {};
(function () {
  const ICON = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    redo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>'
  };

  function math(el) {
    if (!el || !window.renderMathInElement) return;
    try {
      renderMathInElement(el, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
    } catch (e) { }
  }
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  function figure(spec) {
    const f = document.createElement('figure');
    f.className = 'fig-board';
    f.appendChild(MS.board.figure(spec));
    if (spec.caption) { const c = document.createElement('figcaption'); c.textContent = spec.caption; f.appendChild(c); }
    return f;
  }

  function statusChip(id) {
    const r = MS.store.q(id);
    if (!r) return '<span class="chip">חדשה</span>';
    if (r.last === false) return '<span class="chip warn">לחזרה</span>';
    return `<span class="chip ok">${ICON.check}פתרת</span>`;
  }
  function topicName(id) { const t = MS.topics.find(x => x.id === id); return t ? t.title : ''; }

  /* ---------- שאלה אמריקאית ---------- */
  function mcQuestion(q, opts) {
    const el = h(`<article class="q mc" data-id="${q.id}">
      <header class="q-head">${opts.showTopic ? `<span class="q-topic">${topicName(q.topic)}</span>` : '<span class="q-topic">שאלה קצרה</span>'}<span class="q-st">${statusChip(q.id)}</span></header>
      <div class="q-prompt">${q.prompt}</div>
      <div class="choices" role="group" aria-label="תשובות">${q.choices.map((c, i) => `<button type="button" class="choice" data-i="${i}"><span class="ltr">${'אבגד'[i]}</span><span>${c}</span></button>`).join('')}</div>
      <div class="q-tools"><button type="button" class="btn ghost stuck">${ICON.bulb}נתקעתי</button><button type="button" class="btn ghost again" hidden>${ICON.redo}לנסות שוב</button></div>
      <div class="hint" hidden><b>רמז:</b> ${q.hint}</div>
      <div class="sol" hidden><b>הסבר:</b> ${q.solution}</div>
      <p class="fb" aria-live="polite"></p>
    </article>`);
    let answered = false, stuck = 0;
    const $ = s => el.querySelector(s);
    const lock = () => { answered = true; el.querySelectorAll('.choice').forEach(b => b.disabled = true); $('.again').hidden = false; $('.stuck').hidden = true; };
    const refresh = () => { $('.q-st').innerHTML = statusChip(q.id); opts.onRecord && opts.onRecord(q); };
    el.addEventListener('click', e => {
      const c = e.target.closest('.choice');
      if (c && !answered) {
        const i = +c.dataset.i, ok = i === q.correct;
        c.classList.add(ok ? 'right' : 'wrong');
        el.querySelector(`.choice[data-i="${q.correct}"]`).classList.add('right');
        $('.sol').hidden = false;
        $('.fb').textContent = ok ? (stuck ? 'נכון! השתמשת ברמז, וזה בסדר גמור.' : 'נכון, כל הכבוד!') : 'לא נכון. קרא את ההסבר. השאלה תחזור אליך בתרגול היומי.';
        $('.fb').className = 'fb ' + (ok ? 'good' : 'bad');
        MS.store.record(q.id, ok);
        lock(); refresh();
      }
      if (e.target.closest('.stuck') && !answered) {
        stuck++;
        if (stuck === 1) { $('.hint').hidden = false; $('.stuck').innerHTML = ICON.bulb + 'עדיין תקוע? פתרון מלא'; }
        else {
          $('.sol').hidden = false;
          el.querySelector(`.choice[data-i="${q.correct}"]`).classList.add('right');
          $('.fb').textContent = 'זה בסדר להיתקע. השאלה תחזור אליך מחר, כדי לוודא שהבנת.';
          $('.fb').className = 'fb';
          MS.store.record(q.id, false);
          lock(); refresh();
        }
      }
      if (e.target.closest('.again')) {
        answered = false; stuck = 0;
        el.querySelectorAll('.choice').forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); });
        $('.hint').hidden = true; $('.sol').hidden = true; $('.again').hidden = true; $('.stuck').hidden = false;
        $('.stuck').innerHTML = ICON.bulb + 'נתקעתי'; $('.fb').textContent = '';
      }
    });
    math(el);
    return el;
  }

  /* ---------- שאלה פתוחה (שאלה מדף עבודה) ---------- */
  function openQuestion(q, opts) {
    const el = h(`<article class="q open" data-id="${q.id}">
      <header class="q-head"><span class="q-topic">${opts.showTopic ? topicName(q.topic) + ' · ' : ''}${q.source || 'שאלה פתוחה'}</span><span class="q-st">${statusChip(q.id)}</span></header>
      <div class="q-body"><div class="q-prompt">${q.prompt}</div></div>
      <ol class="parts">${q.parts.map((p, i) => `<li class="part" data-p="${i}">
        <div class="p-q"><span class="p-l">${p.label}.</span><div>${p.q}</div></div>
        <div class="p-btns"><button type="button" class="btn small ans">בדיקת תשובה</button><button type="button" class="btn small ghost stuck">${ICON.bulb}נתקעתי</button></div>
        <div class="p-ans" hidden><b>תשובה סופית:</b> ${p.answer}</div>
        <div class="hint" hidden><b>רמז:</b> ${p.hint}</div>
        <div class="sol" hidden><b>פתרון מלא, שלב אחרי שלב:</b><ol class="steps">${p.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>
      </li>`).join('')}</ol>
      <div class="grade"><p>פתרתם במחברת ובדקתם את כל הסעיפים? <b>איך הלך?</b></p>
        <div class="grade-btns"><button type="button" class="btn good" data-g="1">${ICON.check}פתרתי נכון</button><button type="button" class="btn bad" data-g="0">טעיתי או נעזרתי בפתרון</button></div></div>
      <p class="fb" aria-live="polite"></p>
    </article>`);
    if (q.figure) el.querySelector('.q-body').appendChild(figure(q.figure));
    let sawSolution = false;
    el.addEventListener('click', e => {
      const part = e.target.closest('.part');
      if (part && e.target.closest('.ans')) {
        const a = part.querySelector('.p-ans'); a.hidden = !a.hidden;
        e.target.closest('.ans').textContent = a.hidden ? 'בדיקת תשובה' : 'הסתר תשובה';
      }
      if (part && e.target.closest('.stuck')) {
        const b = e.target.closest('.stuck'), hint = part.querySelector('.hint'), sol = part.querySelector('.sol');
        if (hint.hidden) { hint.hidden = false; b.innerHTML = ICON.bulb + 'עדיין תקוע? פתרון מלא'; }
        else { sol.hidden = false; part.querySelector('.p-ans').hidden = false; b.disabled = true; b.textContent = 'הפתרון מוצג'; sawSolution = true; }
      }
      const g = e.target.closest('[data-g]');
      if (g) {
        let ok = g.dataset.g === '1';
        const fb = el.querySelector('.fb');
        if (ok && sawSolution) {
          ok = false;
          fb.textContent = 'ראית פתרון מלא באחד הסעיפים, אז השאלה תחזור מחר. ככה בודקים שהדרך נשארה בראש. בפעם הבאה נסה לפתור לבד.';
          fb.className = 'fb';
        } else {
          fb.textContent = ok ? 'מצוין! השאלה תחזור רק בעוד כמה ימים, לחזרה קצרה.' : 'זה בדיוק בשביל זה. השאלה תחזור מחר בתרגול היומי. כדאי לעבור שוב על הפתרון המלא.';
          fb.className = 'fb ' + (ok ? 'good' : 'bad');
        }
        MS.store.record(q.id, ok);
        el.querySelector('.q-st').innerHTML = statusChip(q.id);
        el.querySelector('.grade').classList.add('graded');
        opts.onRecord && opts.onRecord(q);
      }
    });
    math(el);
    return el;
  }

  function question(q, opts) { return (q.kind === 'mc' ? mcQuestion : openQuestion)(q, opts || {}); }

  /* ---------- דוגמה פתורה ---------- */
  function example(ex) {
    const el = h(`<div class="example">
      <div class="q-body"><div><p class="src">${ex.source}</p><div class="q-prompt">${ex.prompt}</div></div></div>
      <div class="ex-parts">${ex.parts.map(p => `<details class="ex-part" open><summary><span class="p-l">${p.label}.</span> ${p.q}</summary><ol class="steps">${p.steps.map(s => `<li>${s}</li>`).join('')}</ol></details>`).join('')}</div>
    </div>`);
    if (ex.figure) el.querySelector('.q-body').appendChild(figure(ex.figure));
    math(el);
    return el;
  }

  /* ---------- תרגול: שאלה אחת בכל פעם, עם מספרי שאלות למעלה ---------- */
  function qState(id) {
    const r = MS.store.q(id);
    if (!r) return 'new';
    return r.last === false ? 'bad' : 'ok';
  }
  function runner(root, qs, opts) {
    opts = opts || {};
    let i = Math.min(opts.start || 0, qs.length - 1);
    root.className = 'runner';
    root.innerHTML = `
      <div class="rn-top"><p class="rn-count"></p>
        <div class="rn-dots" role="group" aria-label="מעבר בין השאלות">${qs.map((q, k) => `<button type="button" data-k="${k}" aria-label="שאלה ${k + 1}">${k + 1}</button>`).join('')}</div>
        <p class="rn-legend"><i class="ok"></i>פתרת <i class="bad"></i>לחזרה <i class="new"></i>עוד לא ניסית</p></div>
      <div class="rn-q"></div>
      <div class="rn-nav"><button type="button" class="btn ghost rn-prev">${ICON.prev}השאלה הקודמת</button><button type="button" class="btn rn-next"></button></div>`;
    const slot = root.querySelector('.rn-q');
    const paint = () => {
      root.querySelector('.rn-count').innerHTML = `שאלה <b>${i + 1}</b> מתוך ${qs.length}`;
      root.querySelectorAll('.rn-dots button').forEach((b, k) => { b.className = qState(qs[k].id) + (k === i ? ' cur' : ''); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
      root.querySelector('.rn-prev').disabled = i === 0;
      root.querySelector('.rn-next').innerHTML = i < qs.length - 1 ? 'לשאלה הבאה' + ICON.next : (opts.endLabel || 'סיום') + ICON.next;
    };
    const show = (k, scroll) => {
      i = k; slot.innerHTML = '';
      slot.appendChild(question(qs[i], { showTopic: opts.showTopic, onRecord: q => { paint(); opts.onRecord && opts.onRecord(q); } }));
      paint();
      if (scroll) { const top = root.getBoundingClientRect().top + scrollY - 80; if (scrollY > top) scrollTo({ top, behavior: 'auto' }); }
    };
    root.addEventListener('click', e => {
      const d = e.target.closest('.rn-dots button'); if (d) show(+d.dataset.k, true);
      if (e.target.closest('.rn-prev') && i > 0) show(i - 1, true);
      if (e.target.closest('.rn-next')) { if (i < qs.length - 1) show(i + 1, true); else opts.onEnd && opts.onEnd(); }
    });
    show(i, false);
  }

  MS.ui = { math, runner, qState, mathAll: () => math(document.getElementById('main')), question, example, figure, h, ICON };
})();
