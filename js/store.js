/* שמירת ההתקדמות בדפדפן (localStorage) + חזרה מרווחת */
window.MS = window.MS || {};
(function () {
  const KEY = 'mathExam.v1';
  // אחרי תשובה נכונה השאלה עולה "קופסה", וחוזרת אחרי יותר ימים
  const INTERVALS = [1, 2, 4, 7, 14];
  const DAILY_SIZE = 8;

  function pad(n) { return String(n).padStart(2, '0'); }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function today() { return dateStr(new Date()); }
  function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return dateStr(d); }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }

  let data = { topics: {}, q: {}, daily: null, days: [] };
  let canSave = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) data = Object.assign(data, JSON.parse(raw));
  } catch (e) { canSave = false; }

  function save() {
    if (!canSave) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { canSave = false; }
  }

  function markActive() {
    const t = today();
    data.days = data.days || [];
    if (!data.days.includes(t)) { data.days.push(t); if (data.days.length > 60) data.days.shift(); }
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  MS.store = {
    today, addDays, daysBetween,
    get available() { return canSave; },
    q(id) { return data.q[id] || null; },
    isSolved(id) { const r = data.q[id]; return !!(r && r.right > 0); },
    lastResult(id) { const r = data.q[id]; return r ? r.last : null; },

    /* correct=true: ידעתי. correct=false: טעיתי או השתמשתי בפתרון */
    record(id, correct) {
      const t = today();
      const r = data.q[id] || { box: 0, right: 0, wrong: 0, due: t, seen: 0 };
      r.seen++;
      r.lastDate = t;
      if (correct) {
        r.right++;
        r.box = Math.min(r.box + (r.last === false ? 0 : 1), INTERVALS.length - 1);
        r.due = addDays(t, INTERVALS[r.box]);
      } else {
        r.wrong++;
        r.box = 0;
        r.due = addDays(t, 1); // חוזרת כבר מחר
      }
      r.last = correct;
      data.q[id] = r;
      markActive();
      if (data.daily && data.daily.date === t && data.daily.ids.includes(id) && !data.daily.done.includes(id)) {
        data.daily.done.push(id);
      }
      save();
    },

    /* איפה עצרתי בשיעור של נושא, ואילו שלבים כבר ראיתי */
    lesson(tid) { const t = data.topics[tid] || {}; return { step: t.step || 0, seen: t.seen || [] }; },
    setLesson(tid, step) {
      const t = data.topics[tid] = data.topics[tid] || {};
      t.step = step; t.seen = Array.from(new Set([...(t.seen || []), step]));
      markActive(); save();
    },
    /* כמה ימים ברצף למדתי (היום או אתמול נחשבים כרצף פעיל) */
    streak() {
      const days = new Set(data.days || []);
      let d = today(), n = 0;
      if (!days.has(d)) d = addDays(d, -1);
      while (days.has(d)) { n++; d = addDays(d, -1); }
      return n;
    },

    /* סרטונים: איזה סרטון כבר ראיתי עד הסוף, ובאיזה סרטון עצרתי */
    videoDone(tid, vid) { const t = data.topics[tid]; return !!(t && t.vids && t.vids[vid]); },
    setVideoDone(tid, vid) {
      const t = data.topics[tid] = data.topics[tid] || {};
      t.vids = Object.assign(t.vids || {}, { [vid]: today() }); t.lastVid = vid;
      data.lastTopic = tid; markActive(); save();
    },
    lastVideo(tid) { const t = data.topics[tid]; return t ? t.lastVid || null : null; },
    setLastVideo(tid, vid) { const t = data.topics[tid] = data.topics[tid] || {}; t.lastVid = vid; data.lastTopic = tid; save(); },
    get lastTopic() { return data.lastTopic || null; },

    topicDone(tid) { return !!(data.topics[tid] && data.topics[tid].done); },
    setTopicDone(tid, v) { data.topics[tid] = Object.assign(data.topics[tid] || {}, { done: v, at: today() }); save(); },

    /* שאלות שמחכות לחזרה (טעיתי בהן, והגיע היום שלהן) */
    dueIds(all) {
      const t = today();
      return all.filter(q => { const r = data.q[q.id]; return r && r.due <= t; }).map(q => q.id);
    },

    /* סט התרגול של היום: קודם חזרות, אחר כך שאלות חדשות, מעורבב מכל הנושאים */
    dailySet(all) {
      const t = today();
      const ids = new Set(all.map(q => q.id));
      if (data.daily && data.daily.date === t && data.daily.ids.every(id => ids.has(id))) return data.daily;
      const due = all.filter(q => { const r = data.q[q.id]; return r && r.due <= t; })
        .sort((a, b) => data.q[a.id].due.localeCompare(data.q[b.id].due));
      const fresh = shuffle(all.filter(q => !data.q[q.id]));
      const rest = shuffle(all.filter(q => data.q[q.id] && data.q[q.id].due > t))
        .sort((a, b) => data.q[a.id].box - data.q[b.id].box);
      const pick = [];
      const add = list => { for (const q of list) { if (pick.length >= DAILY_SIZE) break; if (!pick.includes(q)) pick.push(q); } };
      add(due.slice(0, 6));
      // לפחות 2 שאלות פתוחות (שאלות בגרות ארוכות) בכל יום, אם יש
      add(fresh.filter(q => q.kind === 'open').slice(0, 2));
      add(fresh);
      add(due);
      add(rest);
      data.daily = { date: t, ids: shuffle(pick).map(q => q.id), done: [] };
      save();
      return data.daily;
    },

    stats(all) {
      const t = today();
      let solved = 0, wrongNow = 0, todayCount = 0;
      for (const q of all) {
        const r = data.q[q.id];
        if (!r) continue;
        if (r.right > 0) solved++;
        if (r.last === false) wrongNow++;
        if (r.lastDate === t) todayCount++;
      }
      return { solved, wrongNow, todayCount, total: all.length };
    },

    reset() { data = { topics: {}, q: {}, daily: null, days: [] }; save(); }
  };
})();
