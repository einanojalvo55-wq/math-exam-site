/* רשימת הנושאים למבחן, לפי ההודעה של המורה, עם תאריך יעד לכל נושא.
   נושא בלי תוכן מסומן "בקרוב". */
window.MS = window.MS || {};
(function () {
  const list = [
    { id: 'analytic', title: 'גאומטריה אנליטית', note: 'נוסחאות בסיס, קווים מיוחדים במשולש ומשולש שווה שוקיים', by: '2026-12-08' },
    { id: 'right', title: 'משולש ישר זווית', note: 'התיכון ליתר, וזווית של 30° מול חצי היתר', by: '2026-12-09' },
    { id: 'quads', title: 'מרובעים', note: 'מקבילית, מלבן, מעוין, ריבוע, דלתון וטרפז', by: '2026-12-11' },
    { id: 'similar', title: 'דמיון משולשים', note: 'בספר: עמודים 134–135 ו-145–146', by: '2026-12-13' },
    { id: 'midseg', title: 'קטע אמצעים', note: 'בספר: עמודים 72–76', by: '2026-12-14' },
    { id: 'transform', title: 'טרנספורמציות', note: 'פרק 6 בספר. שאלות סיכום בעמודים 246–250', by: '2026-12-17' },
    { id: 'normal', title: 'התפלגות נורמלית', note: 'חזרה על התרגילים מהמבחן הקודם', by: '2026-12-20' }
  ];
  MS.topics = list.map(t => {
    const d = MS.topicsData && MS.topicsData[t.id];
    const questions = d ? d.questions.map(q => Object.assign({ topic: t.id }, q)) : [];
    return Object.assign({}, t, d || {}, { title: t.title, ready: !!d, questions });
  });
  MS.allQuestions = () => MS.topics.flatMap(t => t.questions);
  MS.findQuestion = id => MS.allQuestions().find(q => q.id === id);
  MS.EXAM_DATE = '2026-12-27';
  MS.EXAM_TIME = [8, 0]; // שעת תחילת המבחן (לא ידועה בוודאות, אפשר לשנות כאן)
  MS.REVIEW_FROM = '2026-12-21'; // מכאן ועד המבחן: חזרה כללית
})();
