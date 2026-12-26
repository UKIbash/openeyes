import { Eyes, shell } from './app/client.js';
import { Speaker } from './app/speech.js';
const en = {
  other: ['עברית', 'he'], can: [['eye', 'People, doors and things (experimental)', '“Door on your right, some distance away.”'], ['text', 'Signs, letters and menus', '“Your appointment is on Tuesday at 10:30.”'], ['money', 'One banknote at a time', '“I see a 50 shekel note.”'], ['find', 'Finding something (experimental)', '“Cup found, slightly to your left.”'], ['product', 'Product name and amount (experimental)', '“This looks like: Oat Crackers. Amount: 250 grams.”'], ['color', 'Clothes and colors (experimental)', '“Mostly navy blue, with white.”'], ['light', 'How bright it is (experimental)', '“Dark.”'], ['users', 'Faces only, never who (experimental)', '“One person in front of you.”']],
  andL: ['Download the file on your phone and open it.', 'If Android asks, allow installing from your browser.', 'Choose a language, allow the camera, and listen.'], iosL: ['Open the page and choose a language.', 'Allow the camera and listen. The first visit downloads about 90 MB, after that it works offline.', 'To keep it: Share, then “Add to Home Screen”.'],
  picks: { room: 'A room', sign: 'A street sign', letter: 'A letter', label: 'A package', money: 'A banknote' }, loading: 'Getting the models ready: {p} percent. This happens once.', looking: 'Looking…', done: 'Computed in this browser. The picture was not sent anywhere.', failed: 'Could not load the model. Check your connection and press the button again.', title: document.title,
};
const he = {
  other: ['English', 'en'], skip: 'דילוג לתוכן', h1: 'מכוונים את הטלפון. שומעים מה יש שם.', lead: 'OpenEyes מקריא מכתבים, תפריטים ושלטים לאנשים עיוורים ולקויי ראייה, ומזהה שטר כסף אחד בכל פעם. הוא יכול גם לתאר אנשים, דלתות, מדרגות וחפצים שמסביב, וזה עדיין ניסיוני. הכול קורה בטלפון עצמו, בעברית ובאנגלית, ובחינם.', care: 'OpenEyes טועה לפעמים. הוא לא מחליף מקל נחייה, כלב נחייה או אימון בהתמצאות ובניידות.', apkOld: 'הקובץ לאנדרואיד הוא עדיין גרסה 0.9.0. יש בה יותר טעויות ממה שמתואר כאן: היא מסכמת שטרות, אומרת תאריכי תפוגה ונותנת מרחק במטרים. אסור לסמוך על אף אחד מאלה.', open: 'פתיחה בדפדפן', apk: 'הורדה לאנדרואיד', roomAlt: 'חדר עם דלת משמאל, פתח מימין וכיסא אדום.', bubble: 'כיסא מעט ימינה, במרחק מה.',
  demoH: 'לנסות כאן, עכשיו', demoP: 'בוחרים תמונה. אותם מודלים שפועלים באפליקציה יסתכלו עליה בדפדפן הזה ויגידו מה הם רואים.', heard0: 'התשובה תופיע כאן ותושמע בקול.', live: 'להשתמש במצלמה שלך', canH: 'מה שומעים',
  privH: 'התמונות שלך לא יוצאות מהטלפון.', privP: 'אין חשבון, אין ענן ואין מעקב. אפליקציית האנדרואיד אפילו לא מבקשת הרשאת אינטרנט, ולכן אין לה דרך לשלוח תמונה. גרסת הדפדפן עובדת בלי אינטרנט אחרי שההורדה הסתיימה. יוצא דופן אחד נוגע למילים ולא לתמונות: באנדרואיד הקול של הטלפון אומר אותן, ואם הקול הזה עובד דרך האינטרנט, המילים עלולות להגיע ליצרן שלו.', safeH: 'מה הוא לא יכול', safeP: 'הוא מפספס דברים, ושקט לא אומר שהדרך פנויה. הוא משתדל לומר ״נראה לי״ כשהוא לא בטוח, אבל הוא יכול גם לטעות בלי לדעת. הוא לא מודד מרחק, לא מסכם כסף ולא בודק תאריכי תפוגה. הוא לא מחליף מקל נחייה, כלב נחייה או אימון בהתמצאות ובניידות. אסור לסמוך עליו ליד כבישים או מדרגות.',
  getH: 'איך מתחילים', andH: 'אנדרואיד', iosH: 'אייפון, מחשב וכל מכשיר אחר', joinH: 'נבנה על ידי מי שבא לעזור', joinP: 'OpenEyes הוא פרויקט קהילתי ברישיון MIT. אפשר לעזור גם בלי לכתוב קוד.', j1: 'לדווח על תיאור שגוי', j2: 'להוסיף שפה', j3: 'לנסות עם חבר עיוור או לקוי ראייה', j4: 'לראות את קוד המקור', foot: 'חינם וקוד פתוח.', credits: 'קרדיטים לתמונות ולמודלים',
  can: [['eye', 'אנשים, דלתות וחפצים (ניסיוני)', '״דלת מימינך, במרחק מה.״'], ['text', 'שלטים, מכתבים ותפריטים', '״הפגישה נקבעה ליום שלישי בשעה 10:30.״'], ['money', 'שטר אחד בכל פעם', '״אני רואה שטר של 50 שקל.״'], ['find', 'למצוא משהו (ניסיוני)', '״מצאתי כוס, מעט שמאלה.״'], ['product', 'שם מוצר וכמות (ניסיוני)', '״נראה שזה: חלב טרי. כמות: ליטר אחד.״'], ['color', 'בגדים וצבעים (ניסיוני)', '״בעיקר כחול כהה, עם לבן.״'], ['light', 'כמה מואר (ניסיוני)', '״חשוך.״'], ['users', 'פנים בלבד, אף פעם לא מי (ניסיוני)', '״אדם אחד לפניך.״']],
  andL: ['מורידים את הקובץ בטלפון ופותחים אותו.', 'אם אנדרואיד שואל, מאשרים התקנה מהדפדפן.', 'בוחרים שפה, מאשרים מצלמה ומקשיבים.'], iosL: ['פותחים את הדף ובוחרים שפה.', 'מאשרים מצלמה ומקשיבים. בביקור הראשון יורדים כ-90 מגה, ואחר כך הכול עובד בלי אינטרנט.', 'כדי לשמור: שיתוף, ואז ״הוספה למסך הבית״.'],
  picks: { room: 'חדר', sign: 'שלט רחוב', letter: 'מכתב', label: 'אריזה', money: 'שטר כסף' }, loading: 'מכין את המודלים: {p} אחוז. זה קורה פעם אחת.', looking: 'מסתכל…', done: 'חושב בדפדפן הזה. התמונה לא נשלחה לשום מקום.', failed: 'לא ניתן לטעון את המודל. בדקו את החיבור לאינטרנט ולחצו שוב על הכפתור.', title: 'OpenEyes: מכוונים את הטלפון, שומעים מה יש שם',
};
const $ = (id) => document.getElementById(id), root = new URL('./', location.href);
document.querySelectorAll('[data-l]').forEach((e) => { en[e.dataset.l] ??= e.textContent; }); document.querySelectorAll('[data-la]').forEach((e) => { en[e.dataset.la] ??= e.alt; });
let D = en, code = 'en', eyes, up, strings = {}, pick = null, speaker, fresh = true, interacted = false, modelsReady = false; const files = () => ({ room: 'room.jpg', sign: 'sign.jpg', letter: code === 'he' ? 'letter-he.jpg' : 'letter-en.jpg', label: code === 'he' ? 'label-he.jpg' : 'label-en.jpg', money: code === 'he' ? 'money-he.jpg' : 'money-en.jpg' }), modes = { room: 'scene', sign: 'text', letter: 'text', label: 'product', money: 'money' };
function set(c) {
  code = c; D = c === 'he' ? he : en; document.documentElement.lang = c; document.documentElement.dir = c === 'he' ? 'rtl' : 'ltr'; document.title = D.title;
  document.querySelectorAll('[data-l]').forEach((e) => { e.textContent = D[e.dataset.l] ?? en[e.dataset.l]; }); document.querySelectorAll('[data-la]').forEach((e) => { e.alt = D[e.dataset.la] ?? en[e.dataset.la]; });
  document.querySelectorAll('[data-ll]').forEach((e) => { e.innerHTML = D[e.dataset.ll].map((x) => `<li>${x}</li>`).join(''); });
  $('can').innerHTML = D.can.map(([i, t, q]) => `<div><svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${i}"/></svg><dt>${t}</dt><dd>${q}</dd></div>`).join('');
  $('picks').innerHTML = Object.entries(files()).map(([k, f]) => `<button data-pick="${k}" aria-pressed="false"><img src="assets/demo/${f}" alt="" loading="lazy"><span>${D.picks[k]}</span></button>`).join('');
  $('lang').lang = D.other[1]; $('lang').querySelector('span').textContent = D.other[0]; $('heard').textContent = D.heard0; $('status').textContent = ''; speaker?.stop(); eyes?.post({ type: 'pause' }); try { localStorage.setItem('oe-lang', c); } catch { /* */ }
}
const want = new URLSearchParams(location.search).get('lang') || (() => { try { return localStorage.getItem('oe-lang'); } catch { return null; } })() || (/^(he|iw)/i.test(navigator.language) ? 'he' : 'en');
set(want === 'he' ? 'he' : 'en');
$('lang').onclick = () => { interacted = true; set(D.other[1]); };
let attempt = 0;
function start() {
  if (up) return up;
  if (!eyes) {
    // The answer is already in a live region.
    speaker = new Speaker({ live: document.createElement('div'), onStart: (all) => { $('heard').textContent = all; } });
    eyes = new Eyes({ preload: ['objects', 'seg'], then: ['depth', 'text_det', 'text_rec', 'money'] }); eyes.max = 1280; eyes.speaking = () => !fresh && speaker.speaking;
    eyes.on('progress', ({ p }) => {
      if (pick) $('status').textContent = p < 100 ? D.loading.replace('{p}', p) : D.looking;
    }).on('event', (e) => {
      if (e.kind !== 'say' || !pick || e.mode !== modes[pick]) return;
      // A slow download can outlast the rest timer. Start it only after the first answer.
      if (fresh) start.t = setTimeout(() => eyes.post({ type: 'pause' }), 25000);
      fresh = false;
      $('status').textContent = D.done;
      speaker.say(e.text, e);
    });
  } else eyes.restart();
  up = new Promise((resolve) => {
    const listeners = new AbortController();
    eyes.addEventListener('ready', () => { modelsReady = true; resolve(true); }, { once: true, signal: listeners.signal });
    eyes.addEventListener('loadError', () => {
      listeners.abort();
      clearTimeout(start.t);
      up = null; modelsReady = false;
      resolve(false);
      if (!pick) return;
      $('status').textContent = D.failed;
      speaker.stop(); speaker.say(D.failed);
    }, { once: true });
  });
  return up;
}
$('picks').onclick = async (e) => {
  const b = e.target.closest('[data-pick]'); if (!b) return; interacted = true; const k = b.dataset.pick; pick = k; const c = code;
  document.querySelectorAll('[data-pick]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('status').textContent = up ? D.looking : D.loading.replace('{p}', 0); $('heard').textContent = '';
  const id = ++attempt, u = start(); speaker.setLang(c === 'he' ? 'he-IL' : 'en-US'); speaker.unlock(); speaker.stop(); const im = $('shot'); im.src = 'assets/demo/' + files()[k]; im.alt = D.picks[k]; await im.decode().catch(() => {}); eyes.source = im;
  for (const x of ['en', c]) strings[x] ||= await (await fetch(new URL(`core/i18n/${x}.json`, root))).json();
  if (id !== attempt || eyes.failed || pick !== k || code !== c) return;
  speaker.setLang(strings[c].speech_tag); if (!modelsReady) speaker.say(strings[c].ui.loading);
  if (!(await u) || id !== attempt || pick !== k || code !== c) return; fresh = true; speaker.say(strings[c].modeStart[modes[k]], { label: true }); // the demo carries the same warnings as the app
  clearTimeout(start.t);
  eyes.post({ type: 'start', lang: c, strings: strings[c], fallback: strings.en, mode: modes[k] });
};
shell(root, () => !interacted);
