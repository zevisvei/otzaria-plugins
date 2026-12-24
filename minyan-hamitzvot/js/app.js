// ממשק "מניין המצוות": רשימת כל מונה, במה נחלקו שני מונים, וכלל המצוות.
(function () {
  'use strict';

  const C = window.Core;
  const O = window.Otz;
  const I = C.buildIndex(window.MITZVOT_DATA);
  const $ = (sel) => document.querySelector(sel);
  const main = $('#main');
  const VERSION = '1.3.0';

  const state = {
    view: 'moneh', moneh: 'rambam', query: '', filters: {},
    cmpA: 'rambam', cmpB: 'bahag', allFilter: 'machloket', showBoth: false,
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const persist = () => O.save('ui', {
    view: state.view, moneh: state.moneh, cmpA: state.cmpA, cmpB: state.cmpB, allFilter: state.allFilter,
  }, 'minyan');

  // ══════════════════════════════════════════════════════════════════════
  // שורות
  // ══════════════════════════════════════════════════════════════════════
  /** תגי המונים: מלא — מנאה, ריק — לא מנאה. לחיצה עוברת למקומה במניין אותו מונה. */
  function whoBadges(mids, current) {
    const ms = [].concat(mids).map((id) => I.mitzvot.get(id)).filter(Boolean);
    return `<span class="who">${C.MONIM.map((mo) => {
      const m = ms.find((x) => x.by[mo.key]);
      const e = m && m.by[mo.key][0];
      const mid = m && m.id;
      if (!e) {
        // ספר שאינו מניין שלם: היעדר המצוה ממנו אינו מחלוקת, ואינו נמחק בקו
        return `<span class="who-b ${mo.partial ? 'absent' : 'no'}" title="${mo.partial ? 'לא הובאה אצל' : 'לא מנאה'} ${esc(mo.name)}">${esc(mo.name)}</span>`;
      }
      const cur = mo.key === current ? ' cur' : '';
      return `<button class="who-b yes${cur}" data-act="goto" data-moneh="${mo.key}" data-mid="${mid}" title="${esc(mo.name)}: ${esc(C.entryLabel(e))}">${esc(mo.name)}</button>`;
    }).join('')}</span>`;
  }

  function row(e, opts = {}) {
    const verse = C.verseText(I.books, e.src);
    const tags = C.entryTags(e).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    const target = C.openTarget(I, e);
    const mtMid = e.mids.find((id) => C.mishnehTorahTarget(I, id));
    const mt = mtMid != null ? C.mishnehTorahTarget(I, mtMid) : null;
    const includes = e.mids.length > 1 && e.moneh !== 'rasag' ? e.mids.map((id) => I.mitzvot.get(id).name).join('; ') : '';
    return `<div class="row" id="r-${e.moneh}-${e.idx}">
      <span class="num">${esc(C.entryLabel(e))}</span>
      <div class="body">
        <div class="name">${esc(e.title)}</div>
        <div class="meta">
          ${verse ? `<button class="link" data-act="verse" data-moneh="${e.moneh}" data-idx="${e.idx}" title="פתיחת הפסוק">${esc(verse)}</button>` : ''}
          ${mt ? `<button class="link" data-act="mt" data-mid="${mtMid}" title="פתיחה במשנה תורה">${esc(mt.label)}</button>` : ''}
          ${tags}
          ${opts.who === false ? '' : whoBadges(e.mids, e.moneh)}
        </div>
        ${e.quote ? `<div class="note">לשונו: „${esc(e.quote)}”</div>` : ''}
        ${includes && includes !== e.title ? `<div class="note">כולל: ${esc(includes)}</div>` : ''}
        ${e.note ? `<div class="note">${esc(e.note)}</div>` : ''}
      </div>
      ${target ? `<button class="btn" data-act="open" data-moneh="${e.moneh}" data-idx="${e.idx}" title="${esc(target.label)}">עיין במקומו</button>` : ''}
    </div>`;
  }

  const entryOf = (moneh, mid) => {
    const m = I.mitzvot.get(Number(mid));
    return m && m.by[moneh] && m.by[moneh][0];
  };
  const entryAt = (moneh, idx) => I.lists[moneh] && I.lists[moneh][Number(idx)];
  const namesOf = (e) => e.mids.map((id) => I.mitzvot.get(id).name);

  const searchBox = (placeholder) =>
    `<input type="search" class="field grow" id="q" placeholder="${esc(placeholder)}" value="${esc(state.query)}" aria-label="חיפוש" />`;

  // ══════════════════════════════════════════════════════════════════════
  // לפי המונה
  // ══════════════════════════════════════════════════════════════════════
  function renderMoneh() {
    const mo = C.MONEH[state.moneh];
    const filters = C.filtersOf(state.moneh);
    const active = filters.filter((f) => state.filters[f.id]);
    const pass = (e) => active.every((f) => f.test(e, state.filters[f.id]))
      && C.matches(state.query, e.title, e.quote || '', ...namesOf(e), C.entryLabel(e), C.verseText(I.books, e.src));
    const groups = C.groupsOf(I, state.moneh)
      .map((g) => Object.assign({}, g, { items: g.items.filter(pass) }))
      .filter((g) => g.items.length);
    const total = groups.reduce((s, g) => s + g.items.length, 0);

    main.innerHTML = `<div class="page">
      <div class="chips monim">${C.MONIM.map((m) =>
        `<button class="chip" data-act="moneh" data-key="${m.key}" aria-pressed="${m.key === state.moneh}">${esc(m.name)}</button>`).join('')}</div>
      <p class="intro">${esc(mo.about)}</p>
      <div class="toolbar">
        ${searchBox(`חיפוש במניין ${mo.name}…`)}
        ${filters.map((f) => `<label>${esc(f.label)}
          <select class="field" data-filter="${f.id}">
            <option value="">הכל</option>
            ${f.options.map((o) => `<option value="${esc(o.value)}"${state.filters[f.id] === o.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
          </select></label>`).join('')}
        <span class="muted small">${total === I.lists[state.moneh].length ? `${C.hebNumG(total)} מצוות` : `נמצאו ${total}`}</span>
      </div>
      ${groups.length ? groups.map((g) => `<section class="group">
        <h2 class="group-title">${esc(g.title)} <span class="muted small">(${g.items.length})</span></h2>
        ${g.items.map((e) => row(e)).join('')}
      </section>`).join('') : '<div class="empty">לא נמצאו מצוות</div>'}
    </div>`;
  }

  // ══════════════════════════════════════════════════════════════════════
  // במה נחלקו
  // ══════════════════════════════════════════════════════════════════════
  function renderCompare() {
    const a = C.MONEH[state.cmpA], b = C.MONEH[state.cmpB];
    const sel = (id, val) => `<select class="field" id="${id}">${C.MONIM.map((m) =>
      `<option value="${m.key}"${m.key === val ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`;
    let body;
    if (state.cmpA === state.cmpB) {
      body = '<div class="empty">יש לבחור שני מונים שונים</div>';
    } else {
      const r = C.compare(I, state.cmpA, state.cmpB);
      const f = (list) => list.filter((e) => C.matches(state.query, e.title, e.quote || '', ...namesOf(e)));
      const col = (title, list, cls) => `<section class="group ${cls}">
        <h2 class="group-title">${esc(title)} <span class="muted small">(${list.length})</span></h2>
        ${list.length ? list.map((e) => row(e)).join('') : '<div class="empty small">אין</div>'}
      </section>`;
      const onlyA = f(r.onlyA), onlyB = f(r.onlyB), both = f(r.both);
      body = `
        <p class="intro">${esc(a.name)} ו${esc(b.name)} מודים ב-${r.both.length} מצוות. ${esc(a.name)} מנה ${r.onlyA.length} שלא מנה ${esc(b.name)}, ו${esc(b.name)} מנה ${r.onlyB.length} שלא מנה ${esc(a.name)}.${r.bothB.length !== r.both.length
          ? ` המשותפות נמנו לפי ${esc(a.name)}; אצל ${esc(b.name)} הן ${r.bothB.length}, כי החלוקה למצוות שונה.` : ''}</p>
        ${[a, b].filter((m) => m.partial).map((m) => `<p class="intro small">${esc(m.full)}: ${m.allusive ? 'הפייטן רומז למצוות במליצה, והשיוך חלקי; מה שלא זוהה בהן אינו בהכרח מחלוקת.' : 'אינו מניין שלם של תרי״ג; מה שלא הובא בו אינו בהכרח מחלוקת.'}</p>`).join('')}
        ${col(`מנאן ${a.name} ולא ${b.name}`, onlyA, 'only')}
        ${col(`מנאן ${b.name} ולא ${a.name}`, onlyB, 'only')}
        <section class="group">
          <button class="btn" data-act="toggleBoth">${state.showBoth ? 'הסתרת' : 'הצגת'} המצוות ששניהם מודים בהן (${both.length})</button>
          ${state.showBoth ? both.map((e) => row(e)).join('') : ''}
        </section>`;
    }
    main.innerHTML = `<div class="page">
      <div class="toolbar">
        <label>בין ${sel('cmpA', state.cmpA)}</label>
        <label>ובין ${sel('cmpB', state.cmpB)}</label>
        <button class="btn" data-act="swap" title="החלפה">⇄</button>
        ${searchBox('חיפוש מצוה…')}
      </div>
      ${body}
    </div>`;
  }

  // ══════════════════════════════════════════════════════════════════════
  // כלל המצוות
  // ══════════════════════════════════════════════════════════════════════
  function renderAll() {
    const FILTERS = [['machloket', 'שנויות במחלוקת'], ['agreed', 'שהכל מודים בהן'], ['all', 'כולן']];
    const list = C.allMitzvot(I, state.allFilter)
      .filter((m) => C.matches(state.query, m.name, ...Object.values(m.by).flat().map((e) => e.title)));
    const shown = list.slice(0, 400);
    main.innerHTML = `<div class="page">
      <p class="intro">כל המצוות שנמנו באחד המניינים לפחות. כנגד כל מצוה מסומנים המונים שמנאוה; לחיצה על שם המונה מביאה למקומה במניינו. המחלוקת וההסכמה נבחנות בין המניינים השלמים; סמ״ק, יראים, חרדים ואזהרות ר״י אלברג׳לוני ור׳ אליהו הזקן מסומנים בלבד.</p>
      <div class="toolbar">
        <div class="chips">${FILTERS.map(([k, l]) =>
          `<button class="chip" data-act="allFilter" data-key="${k}" aria-pressed="${k === state.allFilter}">${esc(l)}</button>`).join('')}</div>
        ${searchBox('חיפוש מצוה…')}
        <span class="muted small">${list.length} מצוות</span>
      </div>
      ${shown.length ? shown.map((m) => {
        const e = Object.values(m.by).map((l) => l[0]).find((x) => x.src) || Object.values(m.by)[0][0];
        const verse = C.verseText(I.books, e.src);
        return `<div class="row">
          <span class="num">${esc(C.kindName(m.kind))}</span>
          <div class="body">
            <div class="name">${esc(m.name)}</div>
            <div class="meta">
              ${verse ? `<button class="link" data-act="verse" data-moneh="${e.moneh}" data-idx="${e.idx}">${esc(verse)}</button>` : ''}
              ${whoBadges(m.id, null)}
            </div>
          </div>
        </div>`;
      }).join('') : '<div class="empty">לא נמצאו מצוות</div>'}
      ${list.length > shown.length ? `<div class="empty small">מוצגות ${shown.length} הראשונות — יש לצמצם בחיפוש</div>` : ''}
    </div>`;
  }

  // ══════════════════════════════════════════════════════════════════════
  // ניווט ופעולות
  // ══════════════════════════════════════════════════════════════════════
  function render(keepFocus) {
    for (const t of document.querySelectorAll('.tab')) t.setAttribute('aria-selected', String(t.dataset.view === state.view));
    const caret = keepFocus && document.activeElement && document.activeElement.id === 'q' ? document.activeElement.selectionStart : null;
    if (state.view === 'compare') renderCompare();
    else if (state.view === 'all') renderAll();
    else renderMoneh();
    if (caret != null) { const q = $('#q'); q.focus(); q.setSelectionRange(caret, caret); }
  }

  function setView(view) {
    state.view = view;
    state.query = '';
    main.scrollTop = 0;
    render();
    persist();
  }

  function gotoEntry(moneh, mid) {
    state.view = 'moneh';
    state.moneh = moneh;
    state.query = '';
    state.filters = {};
    render();
    persist();
    const e = entryOf(moneh, mid);
    const el = e && document.getElementById(`r-${moneh}-${e.idx}`);
    if (el) {
      el.scrollIntoView({ block: 'center' });
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 1600);
    }
  }

  async function openEntry(moneh, idx) {
    const e = entryAt(moneh, idx);
    const t = e && C.openTarget(I, e);
    if (!t) return;
    await O.openAt(t, { flatten: C.flattenToc, locate: (flat) => C.findInToc(flat, t) });
  }

  async function openVerse(moneh, idx) {
    const e = entryAt(moneh, idx);
    const t = e && C.verseTarget(I.books, e.src);
    if (!t) return;
    await O.openAt(t, {
      flatten: C.flattenToc,
      locate: (flat) => C.findChapter(flat, t.chapter),
    });
  }

  async function openMishnehTorah(mid) {
    const t = C.mishnehTorahTarget(I, mid);
    if (t) await O.openAt(t, { flatten: C.flattenToc, locate: (flat) => C.findChapter(flat, t.chapter) });
  }

  let qTimer = null;
  function wire() {
    for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => setView(t.dataset.view));
    main.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'moneh') { state.moneh = b.dataset.key; state.filters = {}; state.query = ''; render(); persist(); }
      else if (act === 'goto') gotoEntry(b.dataset.moneh, b.dataset.mid);
      else if (act === 'open') openEntry(b.dataset.moneh, b.dataset.idx);
      else if (act === 'verse') openVerse(b.dataset.moneh, b.dataset.idx);
      else if (act === 'mt') openMishnehTorah(b.dataset.mid);
      else if (act === 'allFilter') { state.allFilter = b.dataset.key; render(); persist(); }
      else if (act === 'toggleBoth') { state.showBoth = !state.showBoth; render(); }
      else if (act === 'swap') { [state.cmpA, state.cmpB] = [state.cmpB, state.cmpA]; render(); persist(); }
    });
    main.addEventListener('input', (ev) => {
      if (ev.target.id !== 'q') return;
      state.query = ev.target.value;
      clearTimeout(qTimer);
      qTimer = setTimeout(() => render(true), 200);
    });
    main.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.dataset.filter) { state.filters[t.dataset.filter] = t.value; render(); }
      else if (t.id === 'cmpA' || t.id === 'cmpB') { state[t.id] = t.value; render(); persist(); }
    });
    $('#aboutBtn').addEventListener('click', () => {
      $('#aboutVersion').textContent = `גרסה ${VERSION}`;
      $('#aboutDlg').showModal();
    });
  }

  async function start() {
    const saved = await O.load('ui', 'minyan');
    if (saved && typeof saved === 'object') {
      for (const k of ['view', 'moneh', 'cmpA', 'cmpB', 'allFilter']) {
        if (typeof saved[k] === 'string') state[k] = saved[k];
      }
      if (!C.MONEH[state.moneh]) state.moneh = 'rambam';
      if (!C.MONEH[state.cmpA]) state.cmpA = 'rambam';
      if (!C.MONEH[state.cmpB]) state.cmpB = 'bahag';
    }
    render();
  }

  wire();
  O.boot(start);
})();
