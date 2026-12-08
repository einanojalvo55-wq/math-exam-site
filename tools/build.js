/* בונה את מפת הקריינות של האתר. מריצים מתיקיית הפרויקט:  node tools/build.js
   1. כותב לכל סרטון קובץ טקסט לקריינות: assets/audio/narration/narration-<topic>-<video>.txt
   2. בונה את assets/audio/manifest.json: לכל סרטון הקובץ, הצעדים, התזמונים והטקסט המדובר.
   3. כותב את assets/audio/needed.txt: רשימת ההקלטות שעוד חסרות.
   לפני כן כדאי להריץ  python3 tools/audio.py  כדי להכין הקלטות חדשות (mp3 לאייפון ומעטפת עוצמה). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), AUD = path.join(ROOT, 'assets/audio');
const sandbox = { window: {}, console }; sandbox.MS = sandbox.window.MS = {};
vm.createContext(sandbox);
const order = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/js\/topics\/[a-z]+\.js/g).filter(f => !f.endsWith('index.js'));
for (const f of order) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
const data = sandbox.MS.topicsData;
fs.mkdirSync(path.join(AUD, 'narration'), { recursive: true });
const manifest = {}, needed = [];
let warn = 0;
for (const tid of Object.keys(data)) {
  for (const v of data[tid].videos || []) {
    const key = `${tid}-${v.id}`, base = 'narration-' + key;
    const texts = v.steps.map(s => s.speak || s.say);
    const txt = [`# ${data[tid].title} · ${v.title}`, `# קובץ הקלטה: ${base}.ogg (או .mp3), וקובץ תזמונים: ${base}.json`, `# ${v.steps.length} צעדים. כל צעד מתחיל בשורה חדשה עם המספר שלו.`, '',
      ...texts.map((t, i) => `[${base}_s${String(i + 1).padStart(2, '0')}]\n${t}\n`)].join('\n');
    fs.writeFileSync(path.join(AUD, 'narration', base + '.txt'), txt);
    const jf = path.join(AUD, base + '.json');
    const has = fs.existsSync(jf) && ['.ogg', '.mp3'].every(e => fs.existsSync(path.join(AUD, base + e)));
    const entry = { title: v.title, file: 'assets/audio/' + base, texts };
    if (has) {
      const j = JSON.parse(fs.readFileSync(jf, 'utf8'));
      Object.assign(entry, { audio: true, src: 'assets/audio/' + base, steps: j.steps, duration: j.duration, rate: j.rate, env: j.env });
      const extra = v.steps.length - j.steps.length;
      if (extra < 0 || v.steps.slice(j.steps.length).some(s => !s.quiz)) { console.warn('⚠', key, 'מספר הצעדים בהקלטה', j.steps.length, 'לא מתאים לסרטון', v.steps.length); warn++; }
      if (!j.env) { console.warn('⚠', key, 'חסרה מעטפת עוצמה: הריצו python3 tools/audio.py'); warn++; }
    } else {
      entry.audio = false;
      needed.push(`${base}.ogg  +  ${base}.json   (${v.steps.length} צעדים · ${data[tid].title} · ${v.title} · טקסט: narration/${base}.txt)`);
    }
    manifest[key] = entry;
  }
}
fs.writeFileSync(path.join(AUD, 'manifest.json'), JSON.stringify(manifest));
fs.writeFileSync(path.join(AUD, 'needed.txt'), [
  'הקלטות שחסרות באתר',
  '======================',
  'לכל סרטון: קובץ אודיו אחד (ogg או mp3) וקובץ תזמונים json באותו שם, בתיקייה assets/audio/.',
  'הטקסט להקראה של כל סרטון נמצא בתיקייה assets/audio/narration/ (שורה לכל צעד).',
  'קובץ התזמונים: {"steps": [{"start": 0.0, "end": 7.9}, {"start": 7.9, "end": 15.2}, ...]}: התחלה וסוף של כל צעד, בשניות.',
  'אחרי שמוסיפים הקלטות: python3 tools/audio.py ואז node tools/build.js',
  '',
  ...needed, ''].join('\n'));
console.log('manifest:', Object.keys(manifest).length, 'videos ·', Object.values(manifest).filter(m => m.audio).length, 'with audio ·', needed.length, 'needed', warn ? '· ' + warn + ' warnings' : '');
