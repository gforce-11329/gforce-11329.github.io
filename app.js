/**
 * app.js — the screens. Built from design/wireframe.html.
 * Talks to the server only through Api (api.js).
 *
 * Every element that does something carries data-act="…" (and data-id / data-v),
 * and the handlers at the bottom of the file pick it up. Form fields carry
 * data-set="field" and write straight into the draft, without a full redraw.
 */
const ICONS = {
  logo: 'M12 2l8 4.5v9L12 20l-8-4.5v-9z M12 11l8-4.5 M12 11v9 M12 11L4 6.5',
  flag: 'M4 22V4 M4 4h13l-2 4 2 4H4',
  out:  'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10',
  plus: 'M12 5v14 M5 12h14',
  x:    'M6 6l12 12 M18 6L6 18',
  clip: 'M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1 M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  down: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  home: 'M3 11l9-7 9 7 M5 10v10h14V10',
  tasks:'M9 11l3 3 8-8 M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  cal:  'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-1a6 6 0 0 1 12 0v1 M16 3.5a4 4 0 0 1 0 7.5 M18 14a6 6 0 0 1 4 6v1',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 20h16',
  key:  'M14 10a4 4 0 1 1-1.2-2.8 M12.8 12.8L20 20 M17 17l2-2',
  trash:'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16z M14 6l4 4',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 3 8 3 8H3s3-2 3-8 M10 21a2.2 2.2 0 0 0 4 0',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-1a8 8 0 0 1 16 0v1',
  phone:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 18h2'
};
const ic = k => `<svg class="svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const first = n => String(n || '').split(' ')[0];
const callName = u => u.nickname || first(u.name);
const longDate = d => new Date(d + 'T12:00:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = d => new Date(d + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long' });
const cnt = (n, one, many) => n === 1 ? one : `${n} ${many}`;
const kb = n => `<bdi dir="ltr">${n >= 1024 ? (n / 1024).toFixed(1) + ' MB' : n + ' KB'}</bdi>`;
const MAX_BYTES = 10 * 1024 * 1024;
const LINK_RE = /^https?:\/\/\S+$/i;

const ST = { open: 'פתוח', doing: 'בעבודה', done: 'הושלם' };
const ST_COLOR = { open: '#a1a1aa', doing: '#4f46e5', done: '#22c55e' };
const TITLE_MAX = 80;

const root = document.getElementById('root');
const state = {
  screen: 'loading', home: null, tasks: null, season: null, members: null, error: '', busy: false, msg: '',
  tab: { dept: 'all', view: 'mine', mdept: 'all' },
  view: null,       // id of the task open in the details window
  draft: null,      // the new or edited task in the form window
  link: null,       // { name, url } while adding a link
  working: '',      // what the open window is waiting for
  viewErr: '',
  modal: null,      // the open window on the season and members screens: { type, ... }
  fresh: null
};

const SCREENS = {
  home:    { title: 'בית', icon: 'home', load: () => Api.home(), html: () => homeHtml() },
  tasks:   { title: 'משימות', icon: 'tasks', load: () => Api.tasks(), html: () => tasksHtml(), roles: ['mentor', 'captain', 'lead', 'student'] },
  season:  { title: 'לוח העונה', icon: 'cal', load: () => Api.season(), html: () => seasonHtml() },
  members: { title: 'חברי קבוצה', icon: 'people', load: () => Api.members(), html: () => membersHtml(), roles: ['mentor', 'captain', 'lead'] }
};
const myRole = () => ((state.home || state.tasks || state.season || state.members || {}).me || Api.lastUser || {}).role;
const allowed = k => !SCREENS[k].roles || SCREENS[k].roles.includes(myRole());

function render() {
  const s = SCREENS[state.screen];
  const body = state.screen === 'login' ? loginHtml() : s ? frame(s.html()) : `<div class="loading">טוען…</div>`;
  let win = '';
  if (state.modal && state.modal.type === 'me') win = meHtml();
  else if (state.screen === 'tasks' && T()) win = state.draft ? draftHtml() : state.view ? viewHtml() : '';
  else if (state.modal) win = modalHtml();
  root.innerHTML = body + win;
}

/* ---------- sign in ---------- */

function loginHtml() {
  const notSet = !GF_CONFIG.API_URL || GF_CONFIG.API_URL.startsWith('PASTE');
  return `<div class="login"><div class="box">
    <img class="illu" src="img/login.jpg" alt="" width="150" height="150" style="margin:-8px auto 0">
    <h1>מערכת ניהול – ג'י פורס</h1>
    <p class="muted small">קבוצה 11329. נכנסים עם שם המשתמש והסיסמה שקיבלת מהמנטור.</p>
    <form id="loginForm" novalidate>
      ${notSet ? '<div class="warn">המערכת עוד לא מחוברת לשרת. צריך להדביק את כתובת השרת בקובץ config.js.</div>' : ''}
      ${state.error ? `<div class="err" role="alert">${esc(state.error)}</div>` : ''}
      <label class="fld"><span>שם משתמש</span>
        <input class="inp ltr" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="למשל omer.david" required></label>
      <label class="fld"><span>סיסמה</span>
        <div class="pw"><input class="inp ltr" name="password" type="password" autocomplete="current-password" required>
        <button type="button" data-act="showPw">הצגה</button></div></label>
      <button class="btn primary" type="submit" ${state.busy ? 'disabled' : ''}>${state.busy ? 'מתחברים…' : 'כניסה'}</button>
      <p class="small muted" style="text-align:center;margin-top:10px">שכחת סיסמה? המנטור יכול לקבוע לך חדשה.</p>
    </form>
  </div></div>`;
}

async function onLogin(e) {
  e.preventDefault();
  const f = e.target, u = f.username.value.trim(), p = f.password.value;
  if (!u || !p) { state.error = 'צריך למלא שם משתמש וסיסמה.'; render(); focusLogin(u ? 'password' : 'username'); return; }
  state.busy = true; state.error = ''; render(); fillLogin(u);
  try {
    await Api.login(u, p);
    state.busy = false;
    go('home');
  } catch (x) {
    state.busy = false; state.error = x.message; render(); fillLogin(u); focusLogin('password');
  }
}
function fillLogin(u) { const f = document.getElementById('loginForm'); if (f) f.username.value = u; }
function focusLogin(name) { const f = document.getElementById('loginForm'); if (f) f[name].focus(); }

/* ---------- frame: top bar and navigation ---------- */

function frame(inner) {
  const me = (state.home || state.tasks || state.season || state.members || {}).me || Api.lastUser || {};
  const nav = Object.keys(SCREENS).filter(allowed);
  return `<header class="top">
      <div class="logo">${ic('logo')}</div>
      <div class="brand"><div class="t">ג'י פורס</div><div class="s">קבוצה 11329 · עונה 27</div></div>
      <nav class="nav">${nav.map(k => `<button class="${state.screen === k ? 'on' : ''}" data-act="go" data-v="${k}" ${state.screen === k ? 'aria-current="page"' : ''} aria-label="${SCREENS[k].title}">${ic(SCREENS[k].icon)}<span>${SCREENS[k].title}</span></button>`).join('')}</nav>
      <span class="spacer"></span>
      <button class="btn ghost sm mebtn" data-act="me" aria-label="הפרטים שלי">${ic('user')}<span class="who"><b>${esc(me.nickname || me.name)}</b><div>${esc(me.deptName || '')}</div></span></button>
      <button class="btn ghost sm" data-act="logout" aria-label="יציאה">${ic('out')}<span class="lbl">יציאה</span></button>
    </header>
    <main>${offlineBar()}${inner}</main>`;
}

/** SPEC 3ה: the banner while there is no connection, and how old the copy on screen is. */
function offlineBar() {
  const d = state[state.screen], copy = d && d._offline;
  if (!copy && !Api.offline) return '';
  const at = copy ? new Date(d._savedAt) : null;
  const when = at ? (at.toDateString() === new Date().toDateString() ? 'היום' : at.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })) + ' ב-' + at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
  return `<div class="offline" role="status"><b>אין חיבור.</b> השינויים יישלחו כשהחיבור יחזור.${copy ? `<span class="muted"> המסך מעודכן ל${when}.</span>` : ''}</div>`;
}
const pendingChip = t => t._pending ? '<span class="chip pend" title="השינוי נשמר בטלפון ויישלח כשהחיבור יחזור">ממתין לשליחה</span>' : '';

/** Opens a screen. `then` runs once its data is in, for example to open a task's window. */
async function go(screen, then) {
  if (!SCREENS[screen] || !allowed(screen)) screen = 'home';
  Object.assign(state, { screen, error: '', msg: '', view: null, draft: null, link: null, modal: null });
  if (location.hash !== '#' + screen) history.replaceState(null, '', '#' + screen);
  if (!state[screen]) state.screen = 'loading';
  render();
  try {
    state[screen] = await SCREENS[screen].load();
  } catch (x) {
    if (x.code === 'auth') { signedOut(x.message); return; }
    state.error = x.message;
  }
  state.screen = screen;
  if (then && state[screen]) then();
  render();
}

function signedOut(message) {
  Object.assign(state, { screen: 'login', home: null, tasks: null, season: null, members: null, view: null, draft: null, link: null, modal: null, error: message || '' });
  history.replaceState(null, '', location.pathname + location.search);
  render();
}

/* ---------- shared pieces ---------- */

const today = () => (state[state.screen] || state.home || {}).today || new Date().toISOString().slice(0, 10);
const days = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 864e5);
const allDepts = () => (state.tasks || state.members || state.home || {}).depts || [];
const deptOf = id => allDepts().find(d => d.id === id) || { name: id || '—', color: '#a1a1aa' };
const deptChip = id => { const d = deptOf(id); return `<span class="dept"><i style="background:${esc(d.color)}"></i>${esc(d.name)}</span>`; };
const bh = (t, extra = '') => `<div class="bh"><h2>${t}</h2>${extra}</div>`;
const countChip = n => `<span class="count">${n}</span>`;
const errBox = () => state.error ? `<div class="err" role="alert">${esc(state.error)}</div>` : '';
const okBox = () => state.msg ? `<div class="okmsg" role="status">${esc(state.msg)}</div>` : '';
const retry = k => `${errBox()}<button class="btn ghost" data-act="go" data-v="${k}">לנסות שוב</button>`;
const head = (eyebrow, title, img, actions = '', sub = '') => `<div class="ph">${img ? `<img class="illu phi" src="img/${img}.jpg" alt="">` : ''}<div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}<h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><span class="spacer"></span>${actions}</div>`;
const heroBox = ev => ev ? `<div class="box hero">
    <div class="ic">${ic('flag')}</div>
    <div><div class="small muted">האירוע הבא</div><div class="ev">${esc(ev.title)}</div><div class="small muted">${longDate(ev.date)}</div></div>
    <div class="t"><span class="num">${ev.days}</span><span class="muted">${ev.days === 1 ? 'יום' : 'ימים'}</span></div>
    <div class="prog"><i style="width:${ev.pct}%"></i></div>
  </div>` : '';
const taskLi = (t, extra = '') => {
  const st = t.status === 'done' ? 'done' : days(t.due) < 0 ? 'late' : days(t.due) <= 3 ? 'soon' : '';
  return `<li class="${st} tap" tabindex="0" role="button" data-act="openTask" data-id="${esc(t.id)}"><span class="dot"></span><span class="ttl">${esc(t.title)}</span><span class="spacer"></span>${pendingChip(t)}${extra}${dueChip(t)}</li>`;
};

/* ---------- home, by role (SPEC 3ב) ---------- */

function homeHtml() {
  const h = state.home;
  if (!h) return retry('home');
  const me = h.me, r = me.role;
  const top = errBox() + okBox() + phoneBox();
  if (r === 'student') {
    const open = h.mine.filter(t => t.status !== 'done');
    return head(me.deptName, `היי ${callName(me)}`, 'icon-tasks', '', open.length ? `יש לך ${cnt(open.length, 'משימה פתוחה אחת', 'משימות פתוחות')}` : 'אין לך משימות פתוחות') + top
      + `<div class="g g2"><div class="box">${bh('המשימות שלי', countChip(open.length))}
          ${h.mine.length ? `<ul class="q">${h.mine.map(t => taskLi(t)).join('')}</ul>` : emptyHtml('אין לך משימות כרגע', 'כשראש הצוות ישבץ אותך למשימה, היא תופיע כאן.')}
          <button class="btn ghost sm" style="margin-top:10px" data-act="go" data-v="tasks">לכל המשימות</button></div>
        <div class="g" style="align-content:start">${heroBox(h.next)}
          <div class="box">${bh('בטיחות')}${h.safetyOk ? '<span class="chip green">עברת את הדרכת הבטיחות של המחלקה</span>'
            : '<div class="small" style="color:var(--amber)">עוד לא עברת את הדרכת הבטיחות של המחלקה. עד אז לא עובדים לבד. ראש הצוות מסמן מי עבר.</div>'}</div></div></div>`;
  }
  if (r === 'lead') {
    const s = h.safety, ok = s.filter(x => x.ok).length;
    return head('ראש צוות', me.deptName, 'icon-tasks', `<button class="btn primary" data-act="homeNewTask">${ic('plus')}משימה חדשה</button>`) + top
      + heroBox(h.next)
      + `<div class="g g2"><div class="box">${bh('משימות המחלקה', countChip(h.deptTasks.length))}
          ${h.deptTasks.length ? `<ul class="q">${h.deptTasks.map(t => taskLi(t, `<span class="small muted">${esc(first(t.owner))}</span>`)).join('')}</ul>` : emptyHtml('אין משימות פתוחות', 'כל הכבוד, הכל הושלם.')}
          <button class="btn ghost sm" style="margin-top:10px" data-act="go" data-v="tasks">ללוח המשימות</button></div>
        <div class="box">${bh('בטיחות במחלקה', countChip(`${ok}/${s.length}`))}
          <div class="small muted" style="margin:-4px 0 8px">את ההנחיות קובע ראש הצוות. מי שלא עבר את הדרכת הבטיחות לא עובד לבד. מסמנים כאן מי עבר.</div>
          ${s.length ? `<ul class="q">${s.map(x => `<li><span>${esc(x.name)}</span><span class="spacer"></span>
            ${x.ok ? '<span class="chip green">הדרכה הושלמה</span>' : '<span class="chip amber">עוד בלי הדרכה</span>'}
            <button class="btn ghost sm" data-act="safety" data-id="${esc(x.id)}" data-v="${x.ok ? '' : '1'}" ${state.working ? 'disabled' : ''}>${x.ok ? 'ביטול' : 'סימון שעבר'}</button></li>`).join('')}</ul>`
            : '<div class="small muted">אין עדיין תלמידים במחלקה.</div>'}</div></div>`;
  }
  if (r === 'mentor' || r === 'captain') {
    const a = h.activity, N = h.inactiveDays;
    return head(`${h.roleName} · עונה ${h.team.season}`, `שלום, ${callName(me)}`, '') + top
      + heroBox(h.next)
      + `<div class="g g4" style="margin-bottom:16px">
          <div class="box stat"><div class="lbl">נכנסו ב-${N} הימים האחרונים</div><div class="num">${a.active}<span class="muted of"> / ${a.team}</span></div></div>
          <div class="box stat"><div class="lbl">לא נכנסו מעל ${N} ימים</div><div class="num ${a.idle.length ? 'red' : ''}">${a.idle.length}</div></div>
          <div class="box stat"><div class="lbl">משימות פתוחות</div><div class="num">${h.open}</div></div>
          <div class="box stat"><div class="lbl">משימות באיחור</div><div class="num ${h.lateCount ? 'red' : ''}">${h.lateCount}</div></div>
        </div>
        <div class="depts">${h.depts.map(d => `<div class="box dc"><img class="illu" src="img/dept-${esc(d.id)}.jpg" alt="" onerror="this.remove()"><b>${esc(d.name)}</b>
          <span class="meta">${d.lead ? 'ראש צוות: ' + esc(d.lead) : '<span class="red">אין ראש צוות</span>'}</span>
          <span class="meta">${cnt(d.open, 'משימה פתוחה אחת', 'משימות פתוחות')}${d.late ? ` · <span class="red">${d.late} באיחור</span>` : ''}</span></div>`).join('')}</div>
        <div class="g g2">
          <div class="box">${bh('לא נכנסו לאחרונה', countChip(a.idle.length))}
            ${a.idle.length ? `<ul class="q">${a.idle.map(p => `<li><div><div style="font-weight:500">${esc(p.name)}</div>${deptChip(p.dept)}</div><span class="spacer"></span>
              <span class="chip red">${p.days === null ? 'אין עדיין כניסה' : `לפני ${p.days} ימים`}</span></li>`).join('')}</ul>` : '<div class="small muted">כולם נכנסו לאחרונה.</div>'}</div>
          <div class="box">${bh('משימות באיחור', countChip(h.lateCount))}
            ${h.late.length ? `<ul class="q">${h.late.map(t => taskLi(t, `<span class="small muted">${esc(t.owner)}</span>`)).join('')}</ul>` : '<div class="small muted">אין משימות באיחור.</div>'}</div>
        </div>`;
  }
  // parent
  return head(h.child ? `${h.child.name} · ${h.child.dept}` : '', `שלום, ${callName(me)}`, '') + top
    + heroBox(h.next)
    + `<div class="box">${bh('מה קורה בעונה')}
        ${h.season.length ? `<ul class="q">${h.season.map(e => `<li><span class="ttl">${esc(e.title)}</span><span class="spacer"></span><span class="chip">${shortDate(e.date)}</span></li>`).join('')}</ul>` : '<div class="small muted">אין אירועים קרובים.</div>'}
        <button class="btn ghost sm" style="margin-top:10px" data-act="go" data-v="season">ללוח העונה</button></div>
      <div class="box soon" style="margin-top:16px">טפסים ואישורים יגיעו בגרסה הבאה.</div>`;
}

/** Installing on the phone and turning on notifications (PLAN.md 7). Shown on home until done or hidden. */
function phoneBox() {
  let hidden = false; try { hidden = !!localStorage.getItem('gf.hidePhoneBox'); } catch (e) {}
  if (hidden || Api.offline) return '';
  const lines = [], btns = [];
  if (Push.canInstall) { lines.push('אפשר להתקין את המערכת בטלפון, ולפתוח אותה כמו אפליקציה.'); btns.push(`<button class="btn ghost sm" data-act="install">${ic('phone')}התקנה בטלפון</button>`); }
  else if (Push.ios && !Push.installed()) lines.push('<b>באייפון:</b> בספארי לוחצים על כפתור השיתוף ואז "הוספה למסך הבית". פותחים את המערכת מהאייקון שנוסף' + (GF_CONFIG.FIREBASE ? ', ורק אז אפשר להפעיל התראות.' : '.'));
  if (Push.supported && !Push.needsHomeScreen && !Push.on && Push.permission !== 'denied') {
    lines.push('התראה לטלפון כשיש משימה חדשה בשבילך או כשמשימה שלך משתנה.');
    btns.push(`<button class="btn primary sm" data-act="pushOn" ${state.working ? 'disabled' : ''}>${ic('bell')}${state.working === 'push' ? 'מפעילים…' : 'הפעלת התראות'}</button>`);
  }
  if (Push.supported && Push.permission === 'denied') lines.push('ההתראות חסומות בדפדפן. אפשר לפתוח אותן בהגדרות של האתר.');
  if (!lines.length) return '';
  return `<div class="box phonebox">${ic('phone')}<div class="main">${lines.map(l => `<div>${l}</div>`).join('')}${btns.length ? `<div class="row" style="gap:8px;margin-top:8px">${btns.join('')}</div>` : ''}</div>
    <button class="btn ghost sm" data-act="hidePhoneBox" aria-label="הסתרה">${ic('x')}</button></div>`;
}

const emptyHtml = (t, s) => `<div class="emptyst"><img class="illu" src="img/empty-tasks.jpg" alt="" width="96" height="96"><b>${esc(t)}</b><span>${esc(s)}</span></div>`;

/* ---------- tasks: the board ---------- */

const T = () => state.tasks;
const task = id => T().tasks.find(t => t.id === id);
const nameOf = id => T().names[id] || '—';
function dueChip(t) {
  if (t.status === 'done') return '<span class="chip green">הושלם</span>';
  const n = days(t.due);
  if (n < 0) return `<span class="chip red">באיחור ${n === -1 ? 'יום' : -n + ' ימים'}</span>`;
  if (n === 0) return '<span class="chip amber">היום</span>';
  if (n <= 3) return `<span class="chip amber">${n === 1 ? 'מחר' : 'עוד ' + n + ' ימים'}</span>`;
  return `<span class="chip">${shortDate(t.due)}</span>`;
}
const firstLine = s => { const l = String(s || '').split('\n')[0].trim(); return l.length > 90 ? l.slice(0, 90) + '…' : l; };

function tasksHtml() {
  const d = T();
  if (!d) return `<div class="err">${esc(state.error)}</div><button class="btn ghost" data-act="go" data-v="tasks">לנסות שוב</button>`;
  const me = d.me, all = me.role === 'mentor' || me.role === 'captain';
  let ts = d.tasks, bar = '';
  if (me.role === 'student') {
    const v = state.tab.view;
    bar = `<div class="tabs">${[['mine', 'שלי'], ['dept', 'כל המחלקה']].map(([k, t]) => `<button class="${v === k ? 'on' : ''}" data-act="tab" data-k="view" data-v="${k}">${t}</button>`).join('')}</div>`;
    if (v === 'mine') ts = ts.filter(t => t.owner_id === me.id);
  } else if (all) {
    const cur = state.tab.dept;
    bar = `<div class="tabs">${[{ id: 'all', name: 'הכל' }].concat(d.depts).map(x => `<button class="${cur === x.id ? 'on' : ''}" data-act="tab" data-k="dept" data-v="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`;
    if (cur !== 'all') ts = ts.filter(t => t.dept === cur);
  }
  const showDept = all && state.tab.dept === 'all';
  const lanes = ['open', 'doing', 'done'].map(st => {
    const L = ts.filter(t => t.status === st);
    return `<div class="lane"><h3><i style="background:${ST_COLOR[st]}"></i>${ST[st]}<span class="count">${L.length}</span></h3>
      ${L.map(t => card(t, showDept)).join('') || '<div class="empty">אין משימות</div>'}</div>`;
  }).join('');
  const mineEmpty = me.role === 'student' && state.tab.view === 'mine';
  return `<div class="ph"><img class="illu phi" src="img/icon-tasks.jpg" alt=""><div><div class="eyebrow">${esc(all ? 'כל המחלקות' : me.deptName)}</div><h1>משימות</h1></div>
      <span class="spacer"></span>${d.canCreate ? `<button class="btn primary" data-act="newTask">${ic('plus')}משימה חדשה</button>` : ''}</div>
    ${state.error ? `<div class="err" role="alert">${esc(state.error)}</div>` : ''}
    ${bar}
    ${state.msg ? `<div class="okmsg" role="status">${esc(state.msg)}</div>` : ''}
    ${ts.length ? `<div class="lanes">${lanes}</div>`
      : `<div class="box emptybox"><img class="illu" src="img/empty-tasks.jpg" alt="" width="120" height="120"><b>${mineEmpty ? 'אין לך משימות כרגע' : 'אין משימות כאן'}</b>
         <div class="small muted">${d.canCreate ? 'אפשר לפתוח משימה חדשה בכפתור למעלה.' : 'כשראש הצוות ישבץ אותך למשימה, היא תופיע כאן.'}</div></div>`}`;
}

function card(t, showDept) {
  return `<div class="card tap ${t.id === state.fresh ? 'fresh' : ''}" tabindex="0" role="button" data-act="view" data-id="${esc(t.id)}">
    <div class="ttl">${esc(t.title)}</div>
    ${t.description ? `<div class="desc">${esc(firstLine(t.description))}</div>` : ''}
    <div class="row">${showDept ? deptChip(t.dept) : ''}<span class="small muted">${esc(nameOf(t.owner_id))}</span>
      ${t.files.length ? `<span class="att" title="קבצים מצורפים">${ic('clip')}${t.files.length}</span>` : ''}
      <span class="spacer"></span>${pendingChip(t)}${dueChip(t)}</div>
  </div>`;
}

/* ---------- tasks: the details window ---------- */

function viewHtml() {
  const t = task(state.view);
  if (!t) return '';
  const busy = state.working;
  return `<div class="picker" data-act="closeBg"><div class="inner" role="dialog" aria-modal="true" aria-label="${esc(t.title)}">
    <div class="row" style="align-items:flex-start;flex-wrap:nowrap"><h2 style="min-width:0">${esc(t.title)}</h2><span class="spacer"></span>
      <button class="btn ghost sm" data-act="close" aria-label="סגירה">${ic('x')}</button></div>
    <div class="row" style="gap:6px;margin-top:6px">${deptChip(t.dept)}${dueChip(t)}${pendingChip(t)}</div>
    ${state.viewErr ? `<div class="err" role="alert" style="margin-top:10px">${esc(state.viewErr)}</div>` : ''}
    <div class="tmeta">
      <div><div class="k">אחראי</div><div class="v">${esc(nameOf(t.owner_id))}</div></div>
      <div><div class="k">דדליין</div><div class="v">${longDate(t.due)}</div></div>
      <div><div class="k">סטטוס</div><div class="v">${t.canWork
        ? `<select data-act="status" aria-label="סטטוס" ${busy ? 'disabled' : ''}>${Object.keys(ST).map(k => `<option value="${k}"${t.status === k ? ' selected' : ''}>${ST[k]}</option>`).join('')}</select>${busy === 'status' ? '<span class="small muted">שומרים…</span>' : ''}`
        : ST[t.status]}</div></div>
      <div><div class="k">נפתחה על ידי</div><div class="v">${esc(nameOf(t.created_by))}</div></div>
    </div>
    <div class="grp">הסבר</div>
    ${t.description ? `<div class="texp">${esc(t.description)}</div>` : '<div class="small muted">אין הסבר עדיין.</div>'}
    ${t.notes ? `<div class="grp">הערות</div><div class="texp">${esc(t.notes)}</div>` : ''}
    <div class="grp">קבצים מצורפים${t.files.length ? ` (${t.files.length})` : ''}</div>
    ${t.files.length ? `<ul class="rlist">${t.files.map(f => fileRow(f, busy)).join('')}</ul>` : '<div class="small muted">אין קבצים מצורפים.</div>'}
    ${t.canWork ? attachHtml(t, busy) : ''}
    <div class="row" style="margin-top:16px"><span class="spacer"></span>
      ${t.canEdit ? `<button class="btn ghost" data-act="editTask" ${busy ? 'disabled' : ''}>עריכה</button>` : ''}
      <button class="btn primary" data-act="close">סגירה</button></div>
  </div></div>`;
}

function fileRow(f, busy) {
  const link = f.kind === 'link';
  return `<li>${ic(link ? 'link' : 'file')}<div class="main"><b><bdi>${esc(f.name)}</bdi></b><div class="meta">${link ? 'קישור' : kb(f.size_kb)} · ${esc(nameOf(f.uploaded_by))}</div></div>
    <button class="btn ghost sm act" data-act="open" data-id="${esc(f.id)}" ${busy ? 'disabled' : ''}>${ic(link ? 'link' : 'down')}${busy === 'get:' + f.id ? 'מורידים…' : link ? 'פתיחה' : 'הורדה'}</button>
    ${f.canRemove ? `<button class="btn ghost sm act" data-act="detach" data-id="${esc(f.id)}" aria-label="הסרת ${esc(f.name)}" ${busy ? 'disabled' : ''}>${ic('x')}</button>` : ''}</li>`;
}

function linkForm(form, busy) {
  return `<form class="linkf" data-form="${form}" novalidate>
    <input class="inp" data-lset="name" placeholder="שם, למשל: השרטוט ב-Onshape" value="${esc(state.link.name)}" maxlength="120" aria-label="שם הקישור">
    <input class="inp ltr" data-lset="url" placeholder="https://" value="${esc(state.link.url)}" inputmode="url" aria-label="כתובת">
    <div class="row" style="gap:6px"><button class="btn primary sm" type="submit" ${busy ? 'disabled' : ''}>${busy === 'link' ? 'מוסיפים…' : 'הוספה'}</button>
      <button class="btn ghost sm" type="button" data-act="linkCancel">ביטול</button></div>
  </form>`;
}

function attachHtml(t, busy) {
  return `<div class="row" style="margin-top:10px;gap:8px">
      <label class="btn ghost sm ${busy ? 'off' : ''}">${ic('clip')}${busy === 'upload' ? 'מעלים…' : 'צירוף קובץ'}<input type="file" multiple hidden data-act="files" ${busy ? 'disabled' : ''}></label>
      ${state.link ? '' : `<button class="btn ghost sm" data-act="linkOpen" ${busy ? 'disabled' : ''}>${ic('link')}קישור</button>`}
    </div>
    ${state.link ? linkForm('link', busy) : ''}
    <div class="small muted" style="margin-top:6px">${t.canEdit ? '' : 'למשל תמונה של מה שעשית או קובץ עבודה. '}עד 10MB לקובץ. הקבצים נשמרים בתיקיית העבודה של המחלקה.</div>`;
}

/** Runs one change from the details window and keeps the window open on the fresh data. */
async function work(what, fn) {
  state.working = what; state.viewErr = ''; render();
  try { const r = await fn(); if (r && r.screen) state.tasks = r.screen; }
  catch (x) { if (x.code === 'auth') { state.working = ''; signedOut(x.message); return false; } state.viewErr = x.message; }
  state.working = ''; render();
  return !state.viewErr;
}

/* ---------- tasks: the new / edit form ---------- */

const iso = d => d.toISOString().slice(0, 10);
const plusDays = n => { const d = new Date(T().today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

function newTask() {
  const d = T(), depts = Object.keys(d.people);
  const dept = depts.length === 1 ? depts[0] : (d.people[state.tab.dept] ? state.tab.dept : '');
  state.draft = { title: '', description: '', dept, owner_id: '', due: '', status: 'open', notes: '', files: [], links: [], tried: false, err: '', saving: false, more: false, notify: true };
  state.view = null; state.msg = ''; state.link = null; render(); focusTitle();
}
function editTask(t) {
  state.draft = { ref: t.id, title: t.title, description: t.description, dept: t.dept, owner_id: t.owner_id, due: t.due, status: t.status,
    notes: t.notes, files: [], links: [], tried: false, err: '', saving: false, more: !!(t.description || t.notes), oldDue: t.due, notify: true };
  state.view = null; state.link = null; render(); focusTitle();
}
function focusTitle() { const i = root.querySelector('[data-set="title"]'); if (i) i.focus(); }

function draftErrs() {
  const d = state.draft, e = {};
  if (!d.title.trim()) e.title = 'כותבים מה צריך לעשות';
  if (!d.dept) e.dept = 'בוחרים מחלקה';
  if (!d.owner_id) e.owner_id = 'בוחרים אחראי';
  if (!d.due) e.due = 'בוחרים דדליין';
  else if (days(d.due) < 0 && d.due !== d.oldDue) e.due = 'הדדליין כבר עבר';
  return e;
}

function draftHtml() {
  const d = state.draft, data = T(), e = d.tried ? draftErrs() : {}, err = k => e[k] ? `<div class="ferr">${e[k]}</div>` : '';
  const editable = Object.keys(data.people);
  const quick = [['עוד 3 ימים', plusDays(3)], ['עוד שבוע', plusDays(7)], ['עוד שבועיים', plusDays(14)]];
  if (data.next) { const b = new Date(data.next.date + 'T12:00:00Z'); b.setUTCDate(b.getUTCDate() - 7); if (days(iso(b)) > 0) quick.push([`שבוע לפני ${data.next.title}`, iso(b)]); }
  const ppl = d.dept ? (data.people[d.dept] || []) : [];
  const chip = (act, v, on, label) => `<button type="button" class="chip2 ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${label}</button>`;
  const fixedDept = editable.length === 1;
  const pend = d.files.length || d.links.length;
  return `<div class="picker" data-act="closeBg"><div class="inner" role="dialog" aria-modal="true" aria-label="${d.ref ? 'עריכת משימה' : 'משימה חדשה'}">
    <div class="row"><h2>${d.ref ? 'עריכת משימה' : 'משימה חדשה'}</h2><span class="spacer"></span><button class="btn ghost sm" data-act="close">ביטול</button></div>
    <div class="sub">${fixedDept ? `במחלקה שלך: ${esc(deptOf(editable[0]).name)}.` : 'אפשר לפתוח משימה בכל מחלקה.'} שדות עם <span class="req">*</span> הם חובה.</div>
    ${d.err ? `<div class="err" role="alert">${esc(d.err)}</div>` : ''}

    <label class="fld"><span>מה צריך לעשות <span class="req">*</span></span>
      <input class="inp ${e.title ? 'bad' : ''}" data-set="title" maxlength="${TITLE_MAX}" value="${esc(d.title)}" placeholder="למשל: חיתוך פלטות לשלדה">
      <div class="row" style="margin-top:3px"><span class="spacer"></span><span class="small muted tcount">${d.title.length}/${TITLE_MAX}</span></div>${err('title')}</label>

    ${fixedDept ? '' : `<div class="fld"><span>מחלקה <span class="req">*</span></span>
      <div class="chips">${data.depts.filter(x => data.people[x.id]).map(x => chip('dDept', x.id, d.dept === x.id, esc(x.name))).join('')}</div>${err('dept')}</div>`}

    <div class="fld"><span>אחראי <span class="req">*</span></span>
      ${d.dept ? (ppl.length ? `<div class="chips">${ppl.map(p => chip('dOwner', p.id, d.owner_id === p.id, esc(p.name) + (p.role === 'lead' ? ' · ראש צוות' : ''))).join('')}</div>`
                              : '<div class="small muted">אין עדיין אנשים במחלקה הזו.</div>')
               : '<div class="small muted">קודם בוחרים מחלקה.</div>'}${err('owner_id')}</div>

    <div class="fld"><span>דדליין <span class="req">*</span></span>
      <div class="dl">${quick.map(([t, v]) => chip('dDue', v, d.due === v, esc(t))).join('')}
      <input class="inp ${e.due ? 'bad' : ''}" type="date" data-set="due" min="${d.oldDue && d.oldDue < data.today ? d.oldDue : data.today}" value="${esc(d.due)}" aria-label="תאריך"></div>${err('due')}</div>

    <details class="moref" ${d.more ? 'open' : ''} data-act="more"><summary>פרטים נוספים <span class="small msum">${moreSum()}</span></summary>
      <label class="fld"><span>תיאור</span>
        <textarea class="inp" rows="3" data-set="description" maxlength="2000" placeholder="מה בדיוק, ואיך יודעים שזה גמור. השורה הראשונה מופיעה בכרטיס">${esc(d.description)}</textarea></label>
      ${d.ref ? '' : `<div class="fld"><span>סטטוס בהתחלה</span>
        <div class="chips">${['open', 'doing'].map(k => chip('dStatus', k, d.status === k, ST[k])).join('')}</div></div>`}
      <label class="fld"><span>הערות</span>
        <textarea class="inp" rows="2" data-set="notes" maxlength="1000" placeholder="למשל: לתאם עם מחלקת חשמל לפני החיתוך">${esc(d.notes)}</textarea></label>
      ${d.ref ? '<div class="small muted" style="margin-bottom:12px">את הקבצים המצורפים מוסיפים ומסירים בחלון של המשימה.</div>' : `<div class="fld"><span>קבצים מצורפים</span>
        ${pend ? `<ul class="rlist" style="margin-bottom:8px">
          ${d.files.map((f, i) => `<li>${ic('file')}<div class="main"><b><bdi>${esc(f.name)}</bdi></b><div class="meta">${kb(Math.max(1, Math.round(f.size / 1024)))}</div></div><button type="button" class="btn ghost sm act" data-act="dRmFile" data-v="${i}" aria-label="הסרה">${ic('x')}</button></li>`).join('')}
          ${d.links.map((l, i) => `<li>${ic('link')}<div class="main"><b><bdi>${esc(l.name)}</bdi></b><div class="meta"><bdi dir="ltr">${esc(l.url)}</bdi></div></div><button type="button" class="btn ghost sm act" data-act="dRmLink" data-v="${i}" aria-label="הסרה">${ic('x')}</button></li>`).join('')}
        </ul>` : ''}
        <div class="row" style="gap:8px"><label class="btn ghost sm">${ic('clip')}צירוף קובץ<input type="file" multiple hidden data-act="dFiles"></label>
          ${state.link ? '' : `<button type="button" class="btn ghost sm" data-act="linkOpen">${ic('link')}קישור</button>`}</div>
        ${state.link ? linkForm('dlink', '') : ''}
        <div class="small muted" style="margin-top:6px">שרטוט, מדריך, תמונה, עד 10MB לקובץ. אפשר גם קישור ל-Onshape או ל-GitHub.</div></div>`}
    </details>

    <div class="grp">ככה זה ייראה בלוח</div><div class="tpv">${previewHtml()}</div>
    ${d.owner_id && d.owner_id !== data.me.id ? `<label class="check"><input type="checkbox" data-act="dNotify" ${d.notify ? 'checked' : ''}><span>לשלוח התראה לטלפון של ${esc(first((ppl.find(p => p.id === d.owner_id) || {}).name || 'האחראי'))}</span></label>` : ''}
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn ghost" data-act="close" ${d.saving ? 'disabled' : ''}>ביטול</button>
      <button class="btn primary" data-act="save" ${d.saving ? 'disabled' : ''}>${d.saving ? (d.saving === true ? 'שומרים…' : esc(d.saving)) : d.ref ? 'שמירה' : 'הוספת המשימה'}</button></div>
  </div></div>`;
}

function moreSum() {
  const d = state.draft, a = [];
  if (d.description.trim()) a.push('תיאור');
  if (d.notes.trim()) a.push('הערות');
  const n = d.files.length + d.links.length; if (n) a.push(cnt(n, 'קובץ אחד', 'קבצים'));
  if (!d.ref && d.status !== 'open') a.push(ST[d.status]);
  return a.length ? '· ' + a.join(', ') : d.ref ? '· תיאור, הערות' : '· תיאור, סטטוס, הערות, קבצים';
}

function previewHtml() {
  const d = state.draft;
  const t = { title: d.title.trim() || 'שם המשימה', description: d.description, dept: d.dept, due: d.due || plusDays(7), status: d.status };
  const nFiles = d.ref ? ((task(d.ref) || { files: [] }).files.length) : d.files.length + d.links.length;
  const me = T().me, showDept = me.role === 'mentor' || me.role === 'captain';
  const owner = d.owner_id ? (Object.values(T().people).flat().find(p => p.id === d.owner_id) || {}).name : '';
  return `<div class="lane" style="min-height:0"><h3><i style="background:${ST_COLOR[t.status]}"></i>${ST[t.status]}</h3>
    <div class="card" style="margin:0"><div class="ttl">${esc(t.title)}</div>${t.description.trim() ? `<div class="desc">${esc(firstLine(t.description))}</div>` : ''}
    <div class="row">${showDept && t.dept ? deptChip(t.dept) : ''}<span class="small muted">${esc(owner || 'אחראי')}</span>
      ${nFiles ? `<span class="att">${ic('clip')}${nFiles}</span>` : ''}<span class="spacer"></span>${d.due ? dueChip(t) : '<span class="chip">דדליין</span>'}</div></div></div>`;
}

/** Refreshes the parts of the form that follow typing, without redrawing (keeps the cursor where it is). */
function refreshDraft() {
  const d = state.draft;
  const pv = root.querySelector('.tpv'); if (pv) pv.innerHTML = previewHtml();
  const c = root.querySelector('.tcount'); if (c) c.textContent = `${d.title.length}/${TITLE_MAX}`;
  const s = root.querySelector('.msum'); if (s) s.textContent = moreSum();
}

async function saveDraft() {
  const d = state.draft; d.tried = true; d.err = '';
  if (Object.keys(draftErrs()).length) { render(); const f = root.querySelector('.ferr'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  d.saving = true; render();
  const body = { title: d.title.trim(), description: d.description.trim(), dept: d.dept, owner_id: d.owner_id, due: d.due, notes: d.notes.trim(), notify: d.notify };
  let r;
  try {
    r = d.ref ? await Api.updateTask(Object.assign({ id: d.ref }, body)) : await Api.createTask(Object.assign({ status: d.status }, body));
  } catch (x) {
    if (x.code === 'auth') { signedOut(x.message); return; }
    d.saving = false; d.err = x.message; render(); return;
  }
  state.tasks = r.screen;
  // Attachments go up one by one once the task exists. A failure keeps the task and says which file.
  const failed = [], total = d.files.length + d.links.length;
  let n = 0;
  for (const l of d.links) {
    d.saving = `מצרפים ${++n} מתוך ${total}…`; render();
    try { state.tasks = (await Api.attachLink(r.id, l.name, l.url)).screen; } catch (x) { failed.push(`"${l.name}": ${x.message}`); }
  }
  for (const f of d.files) {
    d.saving = `מעלים ${++n} מתוך ${total}…`; render();
    try { state.tasks = (await Api.attachFile(r.id, f)).screen; } catch (x) { failed.push(`"${f.name}": ${x.message}`); }
  }
  const t = task(r.id);
  state.msg = d.ref ? (r.changed ? `השינויים במשימה "${t.title}" נשמרו.` : 'לא היה מה לשמור, שום דבר לא השתנה.')
    : `המשימה "${t.title}" נוספה לעמודת "${ST[t.status]}" ושובצה ל${nameOf(t.owner_id)}.`;
  state.error = failed.length ? 'המשימה נשמרה, אבל לא כל הקבצים צורפו. ' + failed.join(' ') : '';
  const me = T().me;
  if ((me.role === 'mentor' || me.role === 'captain') && state.tab.dept !== 'all') state.tab.dept = t.dept;
  if (me.role === 'student') state.tab.view = 'dept';
  state.draft = null; state.link = null; state.fresh = t.id;
  render();
  const c = root.querySelector('.card.fresh'); if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' });
  setTimeout(() => { state.fresh = null; }, 2500);
}

function closeWindow() {
  if ((state.draft && state.draft.saving) || state.working) return;
  if (state.modal) { state.modal = null; state.viewErr = ''; render(); return; }
  if (state.draft && state.draft.ref) { const id = state.draft.ref; state.draft = null; state.view = id; }
  else { state.draft = null; state.view = null; }
  state.link = null; state.viewErr = ''; render();
}

/* ---------- the season board ---------- */

const KIND_CHIP = { event: '', deadline: 'amber', competition: 'blue' };

function seasonHtml() {
  const d = state.season;
  if (!d) return retry('season');
  const next = d.next ? d.events.find(e => e.date === d.next.date && e.title === d.next.title) : null;
  return head(`עונה 27`, 'לוח העונה', '', d.canEdit ? `<button class="btn primary" data-act="eventNew">${ic('plus')}אירוע</button>` : '',
      d.next ? `עוד ${d.next.days === 1 ? 'יום אחד' : d.next.days + ' ימים'}: ${esc(d.next.title)}` : '')
    + errBox() + okBox()
    + `<div class="box">${d.events.length ? `<ul class="q timeline">${d.events.map(e => {
        const past = e.date < d.today, isNext = e === next, n = days(e.date);
        return `<li class="${past ? 'done' : isNext ? 'soon' : ''}"><span class="dot"></span>
          <div class="ev"><span class="ttl">${esc(e.title)}</span> <span class="chip ${KIND_CHIP[e.kind] || ''}">${esc(d.kinds[e.kind])}</span>
            <div class="small muted">${longDate(e.date)}${past ? '' : n === 0 ? ' · היום' : ` · עוד ${n === 1 ? 'יום' : n + ' ימים'}`}</div></div>
          <span class="spacer"></span>${d.canEdit ? `<button class="btn ghost sm" data-act="eventEdit" data-id="${esc(e.id)}">${ic('edit')}עריכה</button>` : ''}</li>`;
      }).join('')}</ul>` : '<div class="small muted">אין עדיין אירועים בלוח.</div>'}</div>`;
}

function eventHtml() {
  const m = state.modal, d = state.season;
  return win(m.id ? 'עריכת אירוע' : 'אירוע חדש', `
    <label class="fld"><span>שם <span class="req">*</span></span><input class="inp" data-mset="title" maxlength="60" value="${esc(m.title)}" placeholder="למשל: יום בנייה פתוח"></label>
    <label class="fld"><span>תאריך <span class="req">*</span></span><input class="inp" type="date" data-mset="date" value="${esc(m.date)}" style="width:auto;min-width:170px"></label>
    <div class="fld"><span>סוג</span><div class="chips">${Object.keys(d.kinds).map(k => `<button type="button" class="chip2 ${m.kind === k ? 'on' : ''}" data-act="mPick" data-k="kind" data-v="${k}" aria-pressed="${m.kind === k}">${d.kinds[k]}</button>`).join('')}</div></div>`,
    `${m.id ? `<button class="btn ghost danger" data-act="eventDel" ${state.working ? 'disabled' : ''}>${ic('trash')}מחיקה</button>` : ''}<span class="spacer"></span>
     <button class="btn ghost" data-act="close">ביטול</button><button class="btn primary" data-act="eventSave" ${state.working ? 'disabled' : ''}>${state.working ? 'שומרים…' : 'שמירה'}</button>`, 420);
}

/* ---------- team members (SPEC 3א) ---------- */

function membersHtml() {
  const d = state.members;
  if (!d) return retry('members');
  const me = d.me, R = d.roleNames, ms = d.members;
  const groups = [];
  if (d.canManage) groups.push(['מנטורים', ms.filter(u => u.role === 'mentor')]);
  groups.push(['קפטן', ms.filter(u => u.role === 'captain')]);
  d.depts.forEach(x => groups.push([deptChip(x.id), ms.filter(u => u.dept === x.id && (u.role === 'lead' || u.role === 'student')).sort((a, b) => (a.role === 'lead' ? 0 : 1) - (b.role === 'lead' ? 0 : 1) || a.name.localeCompare(b.name, 'he'))]));
  if (d.canManage) groups.push(['הורים', ms.filter(u => u.role === 'parent')]);
  const nameOfM = id => (ms.find(u => u.id === id) || {}).name || '—';
  const row = u => `<li>
    <div class="main"><b>${esc(u.name)}</b>${u.nickname ? ` <span class="muted">(${esc(u.nickname)})</span>` : ''}${u.role === 'lead' ? ' <span class="chip blue">ראש צוות</span>' : ''}
      <div class="meta">${u.role !== 'lead' && u.role !== 'student' ? esc(R[u.role]) + ' · ' : ''}${u.role === 'parent' ? 'הורה של ' + esc(nameOfM(u.child_id)) + ' · ' : ''}
        ${u.phone ? `<a class="num" dir="ltr" href="tel:${esc(u.phone.replace(/[^0-9+]/g, ''))}">${esc(u.phone)}</a>` : 'אין טלפון'}${u.email ? ` · <bdi>${esc(u.email)}</bdi>` : ''}</div>
      ${d.canManage ? `<div class="meta">שם משתמש: <span class="uname">${esc(u.username || '—')}</span>${u.pw_at ? ` · סיסמה נקבעה ${shortDate(u.pw_at)}` : ''}</div>` : ''}</div>
    <div class="acts">
      ${d.canEmergency && u.role !== 'mentor' && u.role !== 'parent' && u.id !== me.id ? `<button class="btn ghost sm" data-act="emerg" data-id="${esc(u.id)}">${u.alert ? '<span class="redot" title="יש מצב מסכן חיים"></span>' : ic('lock')}כרטיס חירום</button>` : ''}
      ${d.canManage ? `<button class="btn ghost sm" data-act="userEdit" data-id="${esc(u.id)}">${ic('key')}עריכה</button>` : ''}
    </div></li>`;
  const sub = me.role === 'lead' ? 'פרטי הקשר של המחלקה שלך.' : me.role === 'captain' ? 'פרטי קשר של כל הקבוצה. בכרטיס החירום רק מה שצריך ברגע חירום, וכל צפייה נרשמת. כרטיסי החירום שמורים גם בטלפון, לצפייה בלי חיבור.' : '';
  return head(me.role === 'lead' ? me.deptName : '', 'חברי קבוצה', '', d.canManage
      ? `<button class="btn ghost" data-act="roster">${ic('upload')}העלאת רשימה</button><button class="btn primary" data-act="userNew">${ic('plus')}משתמש חדש</button>` : '',
      `${cnt(ms.length, 'חבר אחד', 'חברים')}${sub ? ' · ' + sub : ''}`)
    + errBox() + okBox()
    + groups.filter(([, L]) => L.length).map(([t, L]) => `<div class="mgroup"><h3>${t}<span class="count">${L.length}</span></h3><ul class="rlist mlist">${L.map(row).join('')}</ul></div>`).join('');
}

/* ---------- windows on the season and members screens ---------- */

function win(title, body, foot, width = 520) {
  return `<div class="picker" data-act="closeBg"><div class="inner" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="width:min(${width}px,100%)">
    <div class="row" style="flex-wrap:nowrap"><h2>${esc(title)}</h2><span class="spacer"></span><button class="btn ghost sm" data-act="close" aria-label="סגירה">${ic('x')}</button></div>
    ${state.viewErr ? `<div class="err" role="alert" style="margin-top:10px">${esc(state.viewErr)}</div>` : ''}
    <div style="margin-top:12px">${body}</div>
    ${foot ? `<div class="row" style="margin-top:16px">${foot}</div>` : ''}
  </div></div>`;
}

function modalHtml() {
  const t = state.modal.type;
  return t === 'event' ? eventHtml() : t === 'user' ? userHtml() : t === 'del' ? delHtml() : t === 'roster' ? rosterHtml() : t === 'emerg' ? emergHtml() : t === 'rosterDone' ? rosterDoneHtml() : '';
}

/** My details: everyone, from the button with their name in the top bar. */
function meHtml() {
  const m = state.modal;
  const pushLine = Push.on ? 'ההתראות פועלות בטלפון הזה.'
    : !GF_CONFIG.FIREBASE ? 'ההתראות עוד לא הופעלו במערכת.'
    : Push.needsHomeScreen ? 'באייפון מוסיפים קודם את המערכת למסך הבית: בספארי, כפתור השיתוף ואז "הוספה למסך הבית".'
    : Push.permission === 'denied' ? 'ההתראות חסומות בדפדפן. אפשר לפתוח אותן בהגדרות של האתר.'
    : !Push.supported ? 'הדפדפן הזה לא תומך בהתראות.' : '';
  return win('הפרטים שלי', `
    <label class="fld"><span>כינוי</span><input class="inp" data-mset="nickname" maxlength="20" value="${esc(m.nickname)}" placeholder="איך לקרוא לך במערכת"></label>
    <div class="small muted" style="margin:-6px 0 12px">חברי הקבוצה שרואים את הפרטים שלך יראו גם את הכינוי. במשימות מופיע השם המלא.</div>
    <div class="grp">פרטי כניסה</div>
    <label class="fld"><span>שם משתמש</span><input class="inp ltr" data-mset="username" maxlength="24" autocapitalize="none" autocomplete="username" spellcheck="false" value="${esc(m.username)}"></label>
    <label class="fld"><span>סיסמה חדשה</span><div class="pw"><input class="inp ltr" data-mset="password" type="password" autocomplete="new-password" value="${esc(m.password)}" placeholder="ריק = בלי שינוי"><button type="button" data-act="showPw">הצגה</button></div></label>
    <label class="fld"><span>הסיסמה הנוכחית</span><div class="pw"><input class="inp ltr" data-mset="current" type="password" autocomplete="current-password" value="${esc(m.current)}"><button type="button" data-act="showPw">הצגה</button></div></label>
    <div class="small muted">צריך אותה רק כדי לשנות שם משתמש או סיסמה. סיסמה חדשה: לפחות 6 תווים. היא נשמרת מוצפנת, ומנתקת מכשירים אחרים.</div>
    <div class="grp">התראות לטלפון</div>
    ${pushLine ? `<div class="small muted">${pushLine}</div>` : `<button class="btn ghost sm" data-act="pushOn" ${state.working ? 'disabled' : ''}>${ic('bell')}${state.working === 'push' ? 'מפעילים…' : 'הפעלת התראות'}</button>`}`,
    `<span class="spacer"></span><button class="btn ghost" data-act="close">ביטול</button><button class="btn primary" data-act="meSave" ${state.working ? 'disabled' : ''}>${state.working ? 'שומרים…' : 'שמירה'}</button>`, 440);
}

function userHtml() {
  const m = state.modal, d = state.members, R = d.roleNames;
  const children = d.members.filter(u => u.role === 'student' || u.role === 'lead' || u.role === 'captain');
  const chip = (k, v, label) => `<button type="button" class="chip2 ${m[k] === v ? 'on' : ''}" data-act="mPick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${m[k] === v}">${label}</button>`;
  const self = m.id === d.me.id;
  return win(m.id ? 'עריכת משתמש' : 'משתמש חדש', `
    <label class="fld"><span>שם מלא <span class="req">*</span></span><input class="inp" data-mset="name" maxlength="60" value="${esc(m.name)}"></label>
    <label class="fld"><span>כינוי</span><input class="inp" data-mset="nickname" maxlength="20" value="${esc(m.nickname)}"></label>
    <div class="fld"><span>תפקיד <span class="req">*</span></span>${self ? `<div>${R.mentor} <span class="small muted">(את התפקיד של עצמך אי אפשר לשנות)</span></div>`
      : `<div class="chips">${['student', 'lead', 'captain', 'mentor', 'parent'].map(k => chip('role', k, R[k])).join('')}</div>`}</div>
    ${m.role === 'student' || m.role === 'lead' ? `<div class="fld"><span>מחלקה <span class="req">*</span></span><div class="chips">${d.depts.map(x => chip('dept', x.id, esc(x.name))).join('')}</div></div>` : ''}
    ${m.role === 'parent' ? `<label class="fld"><span>הילד בקבוצה <span class="req">*</span></span><select class="inp" data-mset="child_id"><option value="">בוחרים…</option>
      ${children.map(c => `<option value="${esc(c.id)}" ${m.child_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    <div class="g g2" style="gap:0 12px"><label class="fld"><span>טלפון</span><input class="inp ltr" data-mset="phone" inputmode="tel" value="${esc(m.phone)}" placeholder="050-0000000"></label>
      <label class="fld"><span>מייל</span><input class="inp ltr" data-mset="email" inputmode="email" value="${esc(m.email)}"></label></div>
    <div class="grp">פרטי כניסה</div>
    <label class="fld"><span>שם משתמש <span class="req">*</span></span><input class="inp ltr" data-mset="username" autocapitalize="none" spellcheck="false" value="${esc(m.username)}" placeholder="למשל dana.levi"></label>
    <label class="fld"><span>${m.id ? 'סיסמה חדשה' : 'סיסמה'}${m.id ? '' : ' <span class="req">*</span>'}</span>
      <div class="pwrow"><input class="inp ltr" data-mset="password" type="${m.show ? 'text' : 'password'}" autocomplete="new-password" value="${esc(m.password)}" placeholder="${m.id ? 'להשאיר ריק כדי לא לשנות' : 'לפחות 6 תווים'}">
      <button type="button" class="btn ghost sm" data-act="mShow">${m.show ? 'הסתרה' : 'הצגה'}</button><button type="button" class="btn ghost sm" data-act="genPw">${ic('key')}יצירה</button></div></label>
    <div class="small muted">${m.id ? 'את הסיסמה הנוכחית אי אפשר לראות, כי היא שמורה מוצפנת. אפשר רק לקבוע חדשה. ' : ''}הסיסמה קבועה. לא מבקשים להחליף אותה בכניסה הראשונה.</div>`,
    `${m.id && !self && m.role0 !== 'mentor' ? `<button class="btn ghost danger" data-act="askDel">${ic('trash')}מחיקת משתמש</button>` : ''}<span class="spacer"></span>
     <button class="btn ghost" data-act="close">ביטול</button><button class="btn primary" data-act="userSave" ${state.working ? 'disabled' : ''}>${state.working ? 'שומרים…' : 'שמירה'}</button>`);
}

function delHtml() {
  const u = state.members.members.find(x => x.id === state.modal.id);
  return win('מחיקת משתמש', `
    <div style="margin-bottom:12px"><b>${esc(u.name)}</b><div class="small muted">${esc(state.members.roleNames[u.role])}${u.dept ? ' · ' + esc(deptOf(u.dept).name) : ''}</div></div>
    <div class="grp" style="margin-top:0">מה יקרה</div>
    <ul class="rlist">
      <li>${ic('x')}<div class="main"><b>נמחקים</b><div class="meta">שם המשתמש והסיסמה, פרטי הקשר וכרטיס החירום.</div></div></li>
      ${u.heir ? `<li>${ic('tasks')}<div class="main"><b>עוברים אוטומטית ל${esc(u.heir)}</b><div class="meta">${u.open ? cnt(u.open, 'משימה פתוחה אחת', 'משימות פתוחות') : 'אין משימות פתוחות'}.</div></div></li>` : ''}
      <li>${ic('file')}<div class="main"><b>נשארים</b><div class="meta">${u.done ? cnt(u.done, 'משימה אחת שהושלמה', 'משימות שהושלמו') : 'משימות שהושלמו'} וקבצים שהועלו, עם השם ${esc(u.name)}.</div></div></li>
    </ul>
    <div class="small" style="color:#b91c1c;margin-top:12px">אי אפשר לבטל את המחיקה.</div>`,
    `<span class="spacer"></span><button class="btn ghost" data-act="close">ביטול</button><button class="btn danger-fill" data-act="doDel" ${state.working ? 'disabled' : ''}>${ic('trash')}${state.working ? 'מוחקים…' : 'מחיקה'}</button>`, 460);
}

function emergHtml() {
  const m = state.modal, c = m.card, mentor = state.members.canManage;
  if (!c) return win('כרטיס חירום', `<div class="loading" style="padding:24px 0">${state.viewErr ? '' : 'טוען…'}</div>`, '', 420);
  const u = c.user;
  const view = `<div style="margin-bottom:12px"><b>${esc(u.name)}</b><div class="small muted">${esc(state.members.roleNames[u.role])}${u.dept ? ' · ' + esc(deptOf(u.dept).name) : ''}</div></div>
    <div class="emc ${c.condition ? 'alert' : ''}"><div class="k">מצב מסכן חיים</div><div class="v">${c.condition ? esc(c.condition) : 'לא דווח'}</div></div>
    <div class="emc"><div class="k">טלפון לחירום</div><div class="v row" style="gap:10px"><span>${esc(c.emergency_contact || '—')}</span>
      ${c.emergency_phone ? `<a class="num" dir="ltr" href="tel:${esc(c.emergency_phone.replace(/[^0-9+]/g, ''))}">${esc(c.emergency_phone)}</a>` : ''}</div></div>
    <div class="small muted" style="margin-top:12px;line-height:1.6">${ic('lock')} רק מה שצריך ברגע חירום. <b>כל צפייה נרשמת</b>, והמנטור רואה מי צפה ומתי.</div>
    ${c._offline ? `<div class="offline" style="margin:12px 0 0">אין חיבור. זה העותק שנשמר בטלפון ב-${new Date(c._savedAt).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })} בשעה ${new Date(c._savedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}. הצפייה תירשם כשהחיבור יחזור.</div>` : ''}`;
  if (!mentor) return win('כרטיס חירום', view, `<span class="spacer"></span><button class="btn primary" data-act="close">סגירה</button>`, 420);
  return win('כרטיס חירום', `
    <div style="margin-bottom:12px"><b>${esc(u.name)}</b></div>
    <label class="fld"><span>מצב מסכן חיים</span><textarea class="inp" rows="2" data-mset="condition" maxlength="300" placeholder="למשל: אלרגיה חמורה לבוטנים, אפיפן בתיק. ריק אם אין">${esc(m.condition)}</textarea></label>
    <div class="g g2" style="gap:0 12px"><label class="fld"><span>איש קשר לחירום</span><input class="inp" data-mset="emergency_contact" value="${esc(m.emergency_contact)}" placeholder="למשל: אמא – רינה"></label>
      <label class="fld"><span>טלפון לחירום</span><input class="inp ltr" data-mset="emergency_phone" inputmode="tel" value="${esc(m.emergency_phone)}"></label></div>
    <div class="small muted">רק מה שעובר מהטופס הרפואי לכרטיס. התיק הרפואי המלא נשאר בטפסים של בית הספר. הקפטן רואה את הכרטיס.</div>
    <div class="grp">מי צפה בכרטיס</div>
    ${c.views && c.views.length ? `<ul class="q">${c.views.map(v => `<li><span>${esc(v.by)}</span><span class="spacer"></span><span class="small muted">${new Date(v.at).toLocaleString('he-IL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span></li>`).join('')}</ul>` : '<div class="small muted">אף אחד עוד לא צפה.</div>'}`,
    `<span class="spacer"></span><button class="btn ghost" data-act="close">ביטול</button><button class="btn primary" data-act="emergSave" ${state.working ? 'disabled' : ''}>${state.working ? 'שומרים…' : 'שמירה'}</button>`, 480);
}

/* ---------- importing a list (CSV) ---------- */

const RCOLS = [['name', 'שם'], ['dept', 'מחלקה'], ['username', 'שם משתמש'], ['password', 'סיסמה'], ['role', 'תפקיד']];
const RHEAD = { 'שם': 'name', 'שם מלא': 'name', 'מחלקה': 'dept', 'צוות': 'dept', 'שם משתמש': 'username', 'משתמש': 'username', 'סיסמה': 'password', 'סיסמא': 'password', 'תפקיד': 'role' };

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const head1 = text.split(/\r?\n/)[0] || '', d = [',', ';', '\t'].sort((a, b) => head1.split(b).length - head1.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); rows.push(row);
  return rows.filter(r => r.some(x => x.trim()));
}

/** CSV text → rows for the server, or a reason it cannot be read. */
function rosterRows(rows) {
  if (rows.length < 2) return { fail: 'אין בקובץ שורות מתחת לכותרות.' };
  const map = rows[0].map(h => RHEAD[h.trim()]), miss = RCOLS.filter(([k]) => !map.includes(k)).map(([, t]) => t);
  if (miss.length) return { fail: `חסרות עמודות: ${miss.join(', ')}. השורה הראשונה בקובץ צריכה להיות: ${RCOLS.map(c => c[1]).join(', ')}.` };
  return { rows: rows.slice(1).map(r => { const o = {}; map.forEach((k, j) => { if (k) o[k] = (r[j] || '').trim(); }); return o; }) };
}

function rosterHtml() {
  const m = state.modal, busy = state.working;
  if (!m.result) return win('העלאת רשימת תלמידים', `
    <div class="sub" style="margin-top:-6px">קובץ Excel או CSV, שורה לכל משתמש. משתמש שכבר קיים (לפי שם המשתמש) מתעדכן, ומשתמש חדש נוסף. <b>מי שלא מופיע בקובץ לא נמחק.</b></div>
    <label class="drop ${busy ? 'off' : ''}"><input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden data-act="rosterFile"><span>${ic('upload')}</span><b>${busy ? 'בודקים…' : 'בחירת קובץ'}</b><span class="small muted">Excel או CSV</span></label>
    ${m.fail ? `<div class="err" style="margin-top:10px"><bdi>${esc(m.file)}</bdi>: ${esc(m.fail)}</div>` : ''}
    <div class="grp">העמודות בשורה הראשונה</div>
    <div class="cols">${RCOLS.map(c => `<code>${c[1]}</code>`).join('')}</div>
    <ul class="small muted" style="margin:10px 0 0;padding-inline-start:18px;line-height:1.7">
      <li><b>מחלקה:</b> ${state.members.depts.map(d => esc(d.name)).join(', ')}. לקפטן משאירים ריק.</li>
      <li><b>תפקיד:</b> תלמיד, ראש צוות או קפטן. מנטורים והורים מוסיפים בכפתור "משתמש חדש".</li>
      <li><b>שם משתמש:</b> באנגלית, בלי רווחים, ולא חוזר על עצמו.</li>
      <li><b>סיסמה:</b> לפחות 6 תווים. למשתמש קיים אפשר להשאיר ריק, והסיסמה שלו לא תשתנה.</li>
      <li>מהקובץ נקרא רק הגיליון הראשון.</li></ul>
    <div class="row" style="margin-top:14px"><button class="btn ghost sm" data-act="rosterTemplate">${ic('down')}הורדת תבנית</button></div>`, '', 560);
  const r = m.result, ok = r.counts.new + r.counts.upd;
  const li = o => `<li class="${o.status === 'err' ? 'bad' : ''}"><span class="n">${o.n}</span><div class="main"><b>${esc(o.name || '—')}</b>
      <div class="meta"><span class="uname">${esc(o.username || '—')}</span> · ${o.pw ? 'סיסמה חדשה' : 'סיסמה בלי שינוי'}</div>
      ${o.why.map(w => `<div class="why">${esc(w)}</div>`).join('')}</div>
      <span class="chip ${o.status === 'new' ? 'green' : o.status === 'upd' ? 'blue' : 'red'}">${o.status === 'new' ? 'חדש' : o.status === 'upd' ? 'עדכון' : 'שגיאה'}</span></li>`;
  return win('העלאת רשימת תלמידים', `
    <div class="sub" style="margin-top:-6px"><bdi>${esc(m.file)}</bdi> · ${m.rows.length} שורות. בודקים לפני שקולטים: שום דבר עוד לא נשמר.</div>
    <div class="row" style="gap:6px;margin-bottom:12px"><span class="chip green">${r.counts.new} חדשים</span><span class="chip blue">${r.counts.upd} עדכונים</span>${r.counts.err ? `<span class="chip red">${r.counts.err} שגיאות</span>` : ''}</div>
    <ul class="rlist">${[...r.rows].sort((a, b) => (a.status === 'err' ? 0 : 1) - (b.status === 'err' ? 0 : 1) || a.n - b.n).map(li).join('')}</ul>
    ${r.counts.err ? '<div class="small muted" style="margin-top:10px">שורות עם שגיאה לא ייקלטו. מתקנים אותן בקובץ ומעלים שוב.</div>' : ''}`,
    `<button class="btn ghost" data-act="roster">קובץ אחר</button><span class="spacer"></span>
     <button class="btn primary" data-act="rosterGo" ${ok && !busy ? '' : 'disabled'}>${busy ? 'קולטים…' : `קליטת ${ok} שורות`}</button>`, 560);
}

/** After the import: the only moment the passwords are still known, so the login cards are printed now. */
function rosterDoneHtml() {
  const m = state.modal, c = m.counts;
  return win('הרשימה נקלטה', `
    <div class="row" style="gap:6px;margin-bottom:12px"><span class="chip green">${c.new} חדשים</span><span class="chip blue">${c.upd} עודכנו</span>${c.err ? `<span class="chip red">${c.err} שורות עם שגיאה לא נקלטו</span>` : ''}</div>
    ${m.cards.length ? `<p style="margin:0 0 8px">אפשר להדפיס עכשיו <b>${cnt(m.cards.length, 'כרטיס כניסה אחד', 'כרטיסי כניסה')}</b>: שם, שם משתמש, סיסמה וכתובת המערכת. גוזרים ומחלקים.</p>
      <div class="small muted">הסיסמאות נשמרו מוצפנות. אחרי שהחלון ייסגר אי אפשר לראות אותן שוב, רק לקבוע חדשות.</div>` : '<div class="small muted">לא נקבעו סיסמאות חדשות, אז אין כרטיסי כניסה להדפיס.</div>'}
    <div class="small muted" style="margin-top:8px">כדאי למחוק את הקובץ מהמחשב.</div>`,
    `${m.cards.length ? `<button class="btn ghost" data-act="printCards">${ic('file')}הדפסת כרטיסי כניסה</button>` : ''}<span class="spacer"></span><button class="btn primary" data-act="close">סיום</button>`, 480);
}

function printCards(cards) {
  const url = location.href.replace(/#.*$/, '').replace(/(index|dev)\.html$/, '');
  const card = c => `<div class="c"><b>${esc(c.name)}</b>${c.dept ? `<span>${esc(c.dept)}</span>` : ''}
    <dl><dt>שם משתמש</dt><dd>${esc(c.username)}</dd><dt>סיסמה</dt><dd>${esc(c.password)}</dd></dl><small>${esc(url)}</small></div>`;
  const w = window.open('', '_blank');
  if (!w) { alert('הדפדפן חסם חלון חדש. מאפשרים חלונות קופצים לאתר ומנסים שוב.'); return; }
  w.document.write(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>כרטיסי כניסה — ג'י פורס</title><style>
    body{font-family:Heebo,Arial,sans-serif;margin:12mm;color:#18181b}
    .g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
    .c{border:1px dashed #a1a1aa;border-radius:3mm;padding:5mm;break-inside:avoid}
    .c b{font-size:15pt;display:block}.c span{color:#52525b;font-size:10pt}
    dl{display:grid;grid-template-columns:auto 1fr;gap:1mm 4mm;margin:3mm 0}dt{color:#52525b;white-space:nowrap}dd{margin:0;font:13pt Consolas,monospace;direction:ltr;text-align:right}
    small{color:#71717a;direction:ltr;display:block;text-align:right}
    h1{font-size:13pt;margin:0 0 6mm}
  </style></head><body><h1>מערכת הניהול של ג'י פורס 11329. נכנסים עם שם המשתמש והסיסמה.</h1><div class="g">${cards.map(card).join('')}</div>
  <script>onload=()=>print()<\/script></body></html>`);
  w.document.close();
}

/** Runs one change from a window on the season / members / home screens. */
async function act(fn, done) {
  state.working = 'busy'; state.viewErr = ''; render();
  try { const r = await fn(); state.working = ''; if (done) done(r); }
  catch (x) { state.working = ''; if (x.code === 'auth') { signedOut(x.message); return; } if (state.modal) state.viewErr = x.message; else state.error = x.message; }
  render();
}

function genPw() {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint32Array(10);
  crypto.getRandomValues(a);
  return Array.from(a, x => c[x % c.length]).join('');
}

function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ---------- events ---------- */

root.addEventListener('submit', async e => {
  if (e.target.id === 'loginForm') return onLogin(e);
  const form = e.target.dataset.form;
  if (!form) return;
  e.preventDefault();
  const name = state.link.name.trim(), url = state.link.url.trim();
  if (!LINK_RE.test(url)) {
    const m = 'הקישור צריך להתחיל ב-https://';
    if (form === 'link') state.viewErr = m; else state.draft.err = m;
    render(); return;
  }
  const label = name || url.replace(/^https?:\/\//i, '').split('/')[0];
  if (form === 'dlink') { state.draft.links.push({ name: label, url }); state.draft.err = ''; state.link = null; render(); return; }
  if (await work('link', () => Api.attachLink(state.view, label, url))) { state.link = null; render(); }
});

root.addEventListener('input', e => {
  const k = e.target.dataset.set, lk = e.target.dataset.lset;
  if (k && state.draft) { state.draft[k] = e.target.value; if (k === 'due') render(); else refreshDraft(); }
  if (lk && state.link) state.link[lk] = e.target.value;
  const mk = e.target.dataset.mset;
  if (mk && state.modal) state.modal[mk] = e.target.value;
});

root.addEventListener('change', async e => {
  const a = e.target.dataset.act;
  if (a === 'status') {
    const v = e.target.value, id = state.view;
    let queued = false;
    const ok = await work('status', async () => {
      const r = await Api.setStatus(id, v);
      if (r.queued) { queued = true; if (!r.screen) Object.assign(task(id), { status: v, _pending: true }); }
      return r;
    });
    if (ok) { state.msg = queued ? `הסטטוס של "${task(id).title}" נשמר בטלפון ויישלח כשהחיבור יחזור.` : `הסטטוס של "${task(id).title}" עודכן ל"${ST[v]}".`; render(); }
  }
  if (a === 'dNotify') state.draft.notify = e.target.checked;
  if (a === 'files') {
    const files = [...e.target.files], id = state.view;
    for (const f of files) { if (!(await work('upload', () => Api.attachFile(id, f)))) break; }
  }
  if (a === 'dFiles') {
    const all = [...e.target.files], big = all.filter(f => f.size > MAX_BYTES);
    state.draft.files.push(...all.filter(f => f.size <= MAX_BYTES));
    state.draft.err = big.length ? `${big.map(f => '"' + f.name + '"').join(', ')} גדול מ-10MB. אפשר להעלות ל-Drive ולצרף קישור.` : '';
    render();
  }
  if (a === 'rosterFile') {
    const f = e.target.files[0]; if (!f) return;
    const m = state.modal; m.file = f.name; m.fail = '';
    if (/\.xls$/i.test(f.name)) { m.fail = 'זה פורמט Excel ישן. ב-Excel: קובץ ← שמירה בשם ← "חוברת עבודה של Excel" (xlsx), ומעלים שוב.'; render(); return; }
    if (!/\.(csv|xlsx)$/i.test(f.name)) { m.fail = 'צריך קובץ Excel (xlsx) או CSV.'; render(); return; }
    let table;
    try { table = /\.xlsx$/i.test(f.name) ? await Xlsx.read(await f.arrayBuffer()) : parseCsv(await f.text()); }
    catch (x) { m.fail = x.message; render(); return; }
    const parsed = rosterRows(table);
    if (parsed.fail) { m.fail = parsed.fail; render(); return; }
    m.rows = parsed.rows;
    act(() => Api.roster(m.rows, true), r => { m.result = r; });
  }
});

root.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.act === 'more' && state.draft) state.draft.more = e.target.open; }, true);

root.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
  if (a === 'closeBg') { if (e.target === el) closeWindow(); return; }
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'DETAILS') return;
  switch (a) {
    case 'showPw': { const i = el.previousElementSibling, show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.textContent = show ? 'הסתרה' : 'הצגה'; break; }
    case 'logout': {
      const n = await Api.pending();
      if (n && !confirm(`${n === 1 ? 'שינוי אחד עוד לא נשלח' : n + ' שינויים עוד לא נשלחו'} כי אין חיבור. ביציאה ${n === 1 ? 'הוא יימחק' : 'הם יימחקו'}. לצאת בכל זאת?`)) break;
      el.disabled = true; await Api.logout(); signedOut(''); break;
    }
    case 'go': go(v); break;
    case 'tab': state.tab[el.dataset.k] = v; state.msg = ''; render(); break;
    case 'view': state.view = id; state.viewErr = ''; state.link = null; render(); break;
    case 'close': closeWindow(); break;
    case 'newTask': newTask(); break;
    case 'editTask': editTask(task(state.view)); break;
    case 'open': work('get:' + id, () => Api.download(id)); break;
    case 'detach': {
      const f = task(state.view).files.find(x => x.id === id);
      if (f && confirm(`להסיר את "${f.name}" מהמשימה?`)) work('detach', () => Api.detach(id));
      break;
    }
    case 'linkOpen': state.link = { name: '', url: '' }; render(); { const i = root.querySelector('[data-lset="url"]'); if (i) i.focus(); } break;
    case 'linkCancel': state.link = null; render(); break;
    case 'dDept': if (state.draft.dept !== v) { state.draft.dept = v; state.draft.owner_id = ''; } render(); break;
    case 'dOwner': state.draft.owner_id = v; render(); break;
    case 'dDue': state.draft.due = v; render(); break;
    case 'dStatus': state.draft.status = v; render(); break;
    case 'dRmFile': state.draft.files.splice(+v, 1); render(); break;
    case 'dRmLink': state.draft.links.splice(+v, 1); render(); break;
    case 'save': saveDraft(); break;

    /* home */
    case 'install': Push.install(); break;
    case 'hidePhoneBox': try { localStorage.setItem('gf.hidePhoneBox', '1'); } catch (x) {} render(); break;
    case 'pushOn':
      state.working = 'push'; state.error = ''; render();
      try { await Push.enable(); state.msg = 'ההתראות הופעלו בטלפון הזה.'; }
      catch (x) { if (x.code === 'auth') { state.working = ''; signedOut(x.message); return; } state.error = x.message; }
      state.working = ''; render(); break;
    case 'openTask': go('tasks', () => { state.view = id; }); break;
    case 'homeNewTask': go('tasks', () => newTask()); break;
    case 'safety': {
      const name = state.home.safety.find(x => x.id === id).name;
      act(() => Api.markSafety(id, !!v), r => { state.home = r.screen; state.msg = v ? `הדרכת הבטיחות של ${name} סומנה כהושלמה.` : `הסימון של ${name} בוטל.`; });
      break;
    }

    /* my details */
    case 'me': {
      const u = (state[state.screen] || {}).me || Api.lastUser || {};
      state.modal = { type: 'me', nickname: u.nickname || '', username: u.username || '', username0: u.username || '', password: '', current: '' };
      state.viewErr = ''; state.msg = ''; render(); break;
    }
    case 'meSave': {
      const m = state.modal, newName = m.username.trim().toLowerCase() !== m.username0;
      if ((newName || m.password) && !m.current) { state.viewErr = 'כדי לשנות שם משתמש או סיסמה צריך להקליד את הסיסמה הנוכחית.'; render(); break; }
      act(() => Api.saveMe({ nickname: m.nickname, username: m.username, password: m.password, current: m.current }), r => {
        ['home', 'tasks', 'season', 'members'].forEach(k => { if (state[k]) state[k].me = r.me; });
        const row = state.members && state.members.members.find(u => u.id === r.me.id);
        if (row) { row.nickname = r.me.nickname; if ('username' in row) row.username = r.me.username; }
        state.modal = null;
        state.msg = 'הפרטים נשמרו.' + (newName ? ` בכניסה הבאה: ${r.me.username}.` : '') + (m.password ? ' הסיסמה הקודמת כבר לא עובדת.' : '');
      });
      break;
    }

    /* season */
    case 'eventNew': state.modal = { type: 'event', title: '', date: '', kind: 'event' }; state.msg = ''; render(); break;
    case 'eventEdit': { const e2 = state.season.events.find(x => x.id === id); state.modal = Object.assign({ type: 'event' }, e2); state.msg = ''; render(); break; }
    case 'mPick': state.modal[el.dataset.k] = v; render(); break;
    case 'eventSave': {
      const m = state.modal;
      if (!m.title.trim() || !m.date) { state.viewErr = !m.title.trim() ? 'חסר שם לאירוע.' : 'בוחרים תאריך.'; render(); break; }
      act(() => Api.saveEvent({ id: m.id, title: m.title, date: m.date, kind: m.kind }), r => { state.season = r.screen; state.modal = null; state.msg = `האירוע "${m.title.trim()}" נשמר בלוח העונה.`; });
      break;
    }
    case 'eventDel': {
      const m = state.modal;
      if (confirm(`למחוק את "${m.title}" מלוח העונה?`)) act(() => Api.deleteEvent(m.id), r => { state.season = r.screen; state.modal = null; state.msg = `האירוע "${m.title}" נמחק מלוח העונה.`; });
      break;
    }

    /* members */
    case 'userNew': state.modal = { type: 'user', name: '', nickname: '', role: 'student', dept: '', phone: '', email: '', child_id: '', username: '', password: '', show: false }; state.msg = ''; render(); break;
    case 'userEdit': {
      const u = state.members.members.find(x => x.id === id);
      state.modal = { type: 'user', id: u.id, role0: u.role, name: u.name, nickname: u.nickname || '', role: u.role, dept: u.dept, phone: u.phone, email: u.email, child_id: u.child_id || '', username: u.username, password: '', show: false };
      state.msg = ''; render(); break;
    }
    case 'mShow': state.modal.show = !state.modal.show; render(); break;
    case 'genPw': state.modal.password = genPw(); state.modal.show = true; render(); break;
    case 'userSave': {
      const m = state.modal, body = { id: m.id, name: m.name, nickname: m.nickname, role: m.role, dept: m.dept, phone: m.phone, email: m.email, child_id: m.child_id, username: m.username, password: m.password };
      act(() => Api.saveUser(body), r => {
        state.members = r.screen; state.modal = null;
        state.msg = m.id ? `הפרטים של ${m.name.trim()} נשמרו.${m.password ? ' הסיסמה הקודמת כבר לא עובדת.' : ''}` : `נוסף משתמש חדש: ${m.name.trim()}. שם המשתמש: ${m.username.trim().toLowerCase()}.`;
      });
      break;
    }
    case 'askDel': state.modal = { type: 'del', id: state.modal.id }; state.viewErr = ''; render(); break;
    case 'doDel': {
      const id2 = state.modal.id;
      act(() => Api.deleteUser(id2), r => {
        state.members = r.screen; state.modal = null; state.tasks = null; state.home = null;
        state.msg = `המשתמש של ${r.name} נמחק מהמערכת.${r.moved ? ` ${r.moved === 1 ? 'משימה פתוחה אחת עברה' : r.moved + ' משימות פתוחות עברו'} ל${r.heir}.` : ''}`;
      });
      break;
    }
    case 'emerg': {
      state.modal = { type: 'emerg', id, card: null }; state.viewErr = ''; render();
      act(() => Api.emergency(id), c => { if (state.modal && state.modal.id === id) Object.assign(state.modal, { card: c, condition: c.condition, emergency_contact: c.emergency_contact, emergency_phone: c.emergency_phone }); });
      break;
    }
    case 'emergSave': {
      const m = state.modal;
      act(() => Api.saveEmergency({ user_id: m.id, condition: m.condition, emergency_contact: m.emergency_contact, emergency_phone: m.emergency_phone }),
        r => { state.members = r.screen; state.modal = null; state.msg = `כרטיס החירום של ${m.card.user.name} נשמר.`; });
      break;
    }
    case 'printCards': printCards(state.modal.cards); break;
    case 'roster': state.modal = { type: 'roster' }; state.viewErr = ''; state.msg = ''; render(); break;
    case 'rosterTemplate': downloadText('רשימת-תלמידים-תבנית.csv', RCOLS.map(c => c[1]).join(',') + '\nישראל ישראלי,תוכנה,israel.i,Robot2027,תלמיד\n'); break;
    case 'rosterGo': {
      const m = state.modal;
      act(() => Api.roster(m.rows, false), r => {
        state.members = r.screen; state.tasks = null;
        const depts = Object.fromEntries(r.screen.depts.map(d => [d.id, d.name]));
        const cards = r.rows.filter(o => o.status !== 'err' && o.pw)
          .map(o => ({ name: o.name, username: o.username, password: m.rows[o.n - 2].password, dept: depts[o.dept] || '' }));
        state.modal = { type: 'rosterDone', counts: r.counts, cards };
      });
      break;
    }
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (state.view || state.draft || state.modal)) closeWindow();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
});

/* ---------- the connection comes and goes ---------- */

/** Reloads the open screen quietly, unless a window is open on it. */
function refresh() {
  const k = state.screen;
  if (!SCREENS[k] || state.view || state.draft || state.modal) { render(); return; }
  SCREENS[k].load().then(d => { if (state.screen === k) { state[k] = d; render(); } }).catch(() => render());
}
Api.on(ev => {
  if (ev.type === 'auth') { signedOut(ev.message); return; }
  if (ev.type === 'synced') {
    state.tasks = ev.screen;
    const done = ev.sent - ev.stale - ev.failed.length;
    state.msg = [done ? `החיבור חזר. ${done === 1 ? 'שינוי אחד נשלח' : done + ' שינויים נשלחו'}.` : 'החיבור חזר.',
      ev.stale ? `${ev.stale === 1 ? 'שינוי אחד לא הוחל' : ev.stale + ' שינויים לא הוחלו'} כי מישהו עדכן את המשימה אחר כך. שני העדכונים רשומים בהיסטוריה.` : '',
      ev.failed.length ? 'לא נשלח: ' + ev.failed.join(' ') : ''].filter(Boolean).join(' ');
  }
  if (ev.type === 'offline') { render(); return; }
  refresh();
});

Push.onChange(() => { if (state.screen === 'home') render(); });

/* ---------- start ---------- */
if (Api.signedIn) { go(location.hash.slice(1) || 'home'); Push.refresh().catch(e => console.warn('push', e)); }
else { state.screen = 'login'; render(); }
