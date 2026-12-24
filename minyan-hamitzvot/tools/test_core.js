// בדיקות ל-js/core.js: מספרים עבריים, רשימות, השוואה, ואיתור כל מצוה
// בתוכן העניינים של ספרי אוצריא (tools/fixtures/tocs.json — הכותרות מספרי otzaria-library).
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const C = require('../js/core.js');

global.window = {};
require('../js/data.js');
const D = global.window.MITZVOT_DATA;

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); }
}

test('מספרים עבריים', () => {
  assert.strictEqual(C.hebNum(15), 'טו');
  assert.strictEqual(C.hebNum(16), 'טז');
  assert.strictEqual(C.hebNum(270), 'ער');
  assert.strictEqual(C.hebNum(275), 'ערה');
  assert.strictEqual(C.hebNum(298), 'רחצ');
  assert.strictEqual(C.hebNum(304), 'דש');
  assert.strictEqual(C.hebNum(344), 'שדמ');
  assert.strictEqual(C.hebNum(613), 'תריג');
  assert.strictEqual(C.hebNumG(613), 'תרי״ג');
  assert.strictEqual(C.hebNumG(5), 'ה׳');
  for (let n = 1; n <= 700; n++) assert.strictEqual(C.hebValue(C.hebNum(n)), n, `n=${n}`);
});

const I = C.buildIndex(D);

test('מניין כל מונה', () => {
  const count = (k, kind) => I.lists[k].filter((e) => e.kind === kind).length;
  for (const k of ['rambam', 'semag', 'chinuch']) {
    assert.strictEqual(count(k, 'A'), 248, k);
    assert.strictEqual(count(k, 'L'), 365, k);
  }
  assert.strictEqual(I.lists.bahag.length, 613);
  assert.strictEqual(I.lists.ramban.length, 620);
  assert.strictEqual(I.lists.semag[0].kind, 'L', 'הסמ"ג פותח בלאוין');
});

test('קבוצות', () => {
  assert.deepStrictEqual(C.groupsOf(I, 'chinuch').map((g) => g.items.length), [3, 111, 247, 52, 200]);
  assert.strictEqual(C.groupsOf(I, 'bahag').length, 9);
  assert.deepStrictEqual(C.groupsOf(I, 'rambam').map((g) => g.title), ['מצוות עשה', 'מצוות לא תעשה']);
});

test('השוואה', () => {
  const r = C.compare(I, 'rambam', 'chinuch');
  // החינוך הולך בשיטת הרמב"ם, חוץ ממצוה אחת שבמאגר נמנתה אחרת
  assert.ok(r.onlyA.length <= 1 && r.onlyB.length <= 1, `${r.onlyA.length}/${r.onlyB.length}`);
  const b = C.compare(I, 'rambam', 'bahag');
  assert.ok(b.onlyA.length > 50 && b.onlyB.length > 50);
  assert.strictEqual(b.onlyA.length + b.both.length, 613);
  const all = C.allMitzvot(I, 'all');
  const mach = C.allMitzvot(I, 'machloket');
  const agreed = C.allMitzvot(I, 'agreed');
  assert.strictEqual(mach.length + agreed.length, all.length);
});

test('השיטות הנוספות', () => {
  const size = (k) => I.lists[k].length;
  assert.deepStrictEqual(['rasag', 'rakia', 'smak', 'yereim'].map(size), [613, 613, 320, 464]);
  assert.deepStrictEqual(C.groupsOf(I, 'rasag').map((g) => g.items.length), [200, 277, 71, 65]);
  assert.deepStrictEqual(C.groupsOf(I, 'rakia').map((g) => g.items.length), [248, 365]);
  assert.strictEqual(C.groupsOf(I, 'smak').length, 7);
  assert.strictEqual(C.groupsOf(I, 'yereim').length, 7);
  for (const k of Object.keys(I.lists)) {
    I.lists[k].forEach((e, i) => {
      assert.strictEqual(e.idx, i);
      for (const id of e.mids) assert.ok(I.mitzvot.get(id).by[k].includes(e), `${k} ${e.num}: ${id}`);
      if (e.src) assert.ok(C.verseText(I.books, e.src), `${k} ${e.num}`);
    });
  }
  // בלי מצוה שאין לה אף מונה מבין החדשות
  for (const m of I.mitzvot.values()) if (m.id > 2000) assert.ok(Object.keys(m.by).length, m.name);
  // ספר שאינו מניין שלם אינו מכריע אם המצוה במחלוקת
  const agreed = C.allMitzvot(I, 'agreed');
  assert.ok(agreed.length > 200, agreed.length);
  assert.ok(agreed.some((m) => !m.by.smak));
  assert.ok(agreed.every((m) => C.FULL_MONIM.every((mo) => m.by[mo.key])));
  const r = C.compare(I, 'yereim', 'rambam');
  assert.strictEqual(r.onlyA.length + r.both.length, 464);
});

test('חרדים והאזהרות', () => {
  const sizes = (k) => C.groupsOf(I, k).map((g) => g.items.length);
  assert.deepStrictEqual(sizes('albargeloni'), [137, 70, 64, 203]);
  assert.deepStrictEqual(sizes('eliyahu'), [155, 55, 68, 253]);
  assert.strictEqual(I.lists.charedim.length, 354);
  // הספרים הנוספים אינם משנים את המוסכם על שבעת המניינים השלמים
  assert.strictEqual(C.FULL_MONIM.length, 7);
  assert.strictEqual(C.allMitzvot(I, 'agreed').length, 308);
  for (const k of ['albargeloni', 'eliyahu', 'charedim']) {
    assert.ok(C.MONEH[k].partial, k);
    const seen = new Set();
    for (const e of I.lists[k]) {
      assert.ok(e.quote && e.title && e.num > 0, `${k} ${e.num}`);
      if (k === 'charedim') continue;
      for (const id of e.mids) {
        assert.ok(!seen.has(`${e.group}:${id}`), `${k} ${e.num}: ${id} כפול`);
        seen.add(`${e.group}:${id}`);
      }
    }
  }
  assert.strictEqual(C.openTarget(I, I.lists.eliyahu[0]), null);
  const land = I.lists.charedim[I.lists.charedim.length - 1];
  assert.strictEqual(C.openTarget(I, land).label, 'ספר חרדים, מצוות התלויות בארץ ישראל פרק ב׳');
});

test('מקורות הסמ"ג והחינוך כלשונם', () => {
  const v = (e) => C.verseText(I.books, e.src);
  const semag = (kind, num) => I.lists.semag.find((e) => e.kind === kind && e.num === num);
  const chin = (num) => I.lists.chinuch.find((e) => e.num === num);
  assert.strictEqual(v(semag('L', 85)), 'ויקרא י״ט, כ״ט');
  assert.strictEqual(v(semag('A', 28)), 'ויקרא י״ב, ג׳');
  assert.strictEqual(v(semag('A', 198)), 'במדבר כ״ח, י״ט');
  assert.strictEqual(v(chin(22)), 'שמות י״ג, י״ג');
  assert.strictEqual(v(chin(365)), 'במדבר ה׳, י״ב');
  assert.strictEqual(v(chin(395)), 'במדבר י״ח, כ״ד');
});

test('חיפוש', () => {
  assert.ok(C.matches('שמע', 'מצות קריאת שמע'));
  assert.ok(C.matches('קריאת  שמע', 'מצות קְרִיאַת שמע'));
  assert.ok(!C.matches('תפילין', 'מצות קריאת שמע'));
});

// sefaria_tocs.json: חמשת הספרים שכותרותיהם לא נמצאו ב-otzaria-library; משוער לפי מבנה הספר בספריא
const fixture = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8'));
const tocs = Object.assign(fixture('tocs.json'), fixture('sefaria_tocs.json'));
const flat = Object.fromEntries(Object.entries(tocs).map(([k, v]) => [C.norm(k), C.flattenToc(v)]));

test('כל מצוה נמצאת במקומה בספר המונה', () => {
  const missing = [];
  for (const k of Object.keys(I.lists)) {
    for (const e of I.lists[k]) {
      const t = C.openTarget(I, e);
      if (!t) { if (!['ramban', 'albargeloni', 'eliyahu'].includes(k)) missing.push(`${k} ${e.num}: אין יעד`); continue; }
      const f = flat[C.norm(t.title)];
      assert.ok(f, `אין תוכן עניינים ל-${t.title}`);
      if (C.findInToc(f, t) == null) missing.push(`${k} ${C.entryLabel(e)} ← ${t.label}`);
    }
  }
  assert.deepStrictEqual(missing, []);
});

test('יעד הרמב"ם הוא הכותרת הנכונה', () => {
  const e = I.lists.rambam.find((x) => x.kind === 'L' && x.num === 298);
  const t = C.openTarget(I, e);
  const f = flat[C.norm('ספר המצוות')];
  const idx = C.findInToc(f, t);
  const entry = f.find((x) => x.index === idx);
  assert.strictEqual(entry.text, 'מצוה רחצ');
  assert.ok(f.find((x) => x.text === 'מצוות לא תעשה').index < idx);
});

test('פסוק', () => {
  const e = I.lists.rambam[0];
  const v = C.verseTarget(I.books, e.src);
  assert.strictEqual(v.title, 'שמות');
  assert.strictEqual(v.ref, 'כ:ב');
  assert.strictEqual(C.verseText(I.books, e.src), 'שמות כ׳, ב׳');
});

test('כל מצוה ברמב"ם נמצאת במקומה במשנה תורה', () => {
  // fixtures/mishneh_torah.json: שמות הספרים כבאוצריא, ומספר הפרקים שבכל אחד
  const books = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'mishneh_torah.json'), 'utf8'));
  for (const e of I.lists.rambam) {
    const t = C.mishnehTorahTarget(I, e.mid);
    assert.ok(books[t.title], t.title);
    const f = Array.from({ length: books[t.title] }, (_, i) => ({ text: `פרק ${C.hebNum(i + 1)}`, index: i, depth: 2 }));
    assert.strictEqual(C.findChapter(f, t.chapter), t.chapter - 1, `${C.entryLabel(e)}: ${t.label}`);
  }
  const onlyRamban = I.lists.ramban.find((e) => e.shichcha);
  assert.strictEqual(C.mishnehTorahTarget(I, onlyRamban.mid), null);
});

const rambam = (kind, num) => I.lists.rambam.find((e) => e.kind === kind && e.num === num);
const nameOf = (e) => I.mitzvot.get(e.mid).name;
const chinuch = (num) => I.lists.chinuch.find((e) => e.num === num);

test('תיקוני הנתונים', () => {
  assert.ok(nameOf(rambam('A', 17)).includes('מלך'), nameOf(rambam('A', 17)));
  assert.ok(nameOf(rambam('A', 18)).includes('כל אחד מישראל'), nameOf(rambam('A', 18)));
  // לאו שאין בו מעשה אין לוקין עליו; הלאוין שברשימת סנהדרין יט — לוקין
  for (const n of [257, 273, 301]) assert.strictEqual(rambam('L', n).punish, 'N', `ל"ת ${n}`);
  for (const n of [78, 358]) assert.strictEqual(rambam('L', n).punish, 'M', `ל"ת ${n}`);
  assert.ok(rambam('L', 358).note);
  // חלה: הרמב"ם מ„ראשית עריסותיכם”, והרמב"ן מ„מראשית עריסותיכם תתנו”
  assert.strictEqual(C.verseText(I.books, rambam('A', 133).src), 'במדבר ט״ו, כ׳');
  assert.strictEqual(C.verseText(I.books, I.lists.ramban.find((e) => e.mid === 641).src), 'במדבר ט״ו, כ״א');
  // חלה — בזמן שישראל על אדמתם; ספירת היובל — בזמן שהיובל נוהג
  assert.strictEqual(chinuch(385).when, 4);
  assert.strictEqual(chinuch(330).when, 3);
  assert.ok(C.entryTags(chinuch(385)).includes('נוהגת בזמן שישראל על אדמתם'));
  assert.ok(I.lists.rambam.every((e) => e.src));
});

test('ספר המצות הקצר', () => {
  const count = (kind) => new Set(I.lists.rambam.filter((e) => e.ketzar && e.kind === kind).map((e) => e.ketzar)).size;
  // 77 עשין ו-194 לאוין; לאו קי"ט כולל שתי מצוות ברמב"ם (בת הבן ובת הבת)
  assert.strictEqual(count('A'), 77);
  assert.strictEqual(count('L'), 194);
  assert.strictEqual(I.lists.rambam.filter((e) => e.ketzar).length, 272);
  assert.strictEqual(rambam('A', 1).ketzar, 1);
  assert.strictEqual(rambam('A', 188).ketzar, 77);
});

test('תיאור קצר עד 150 תווים, כדרישת החנות', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  assert.ok(m.description.length <= 150, m.description.length);
});

if (failed) { console.log(`\n${failed} בדיקות נכשלו`); process.exit(1); }
console.log('\nכל הבדיקות עברו');
