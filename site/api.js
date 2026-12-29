/**
 * api.js — every call to the server goes through this file (rule 1).
 * Moving to Supabase later means rewriting this file only.
 *
 * GF_CONFIG.API_URL is the Apps Script web app URL (config.js),
 * or 'dev' to run the server code inside the browser (dev.html).
 */
const Api = (() => {
  const TOKEN = 'gf.token', USER = 'gf.user';
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

  let token = read(TOKEN);

  class ApiError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  }

  const OFFLINE = 'אין חיבור לשרת. בודקים את האינטרנט ומנסים שוב.';
  async function post(body) {
    if (GF_CONFIG.API_URL === 'dev') {
      if (window.GF_DEV.offline) throw new ApiError('offline', OFFLINE);
      return window.GF_DEV.post(body);
    }
    if (navigator.onLine === false) throw new ApiError('offline', OFFLINE);
    let res;
    try {
      res = await fetch(GF_CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // no CORS preflight
        body,
        redirect: 'follow'
      });
    } catch (e) {
      throw new ApiError('offline', OFFLINE);
    }
    if (!res.ok) throw new ApiError('server', 'השרת לא ענה (' + res.status + '). נסו שוב בעוד רגע.');
    return res.json();
  }

  async function call(action, data) {
    const out = await post(JSON.stringify({ action, token, data: data || {} }));
    if (!out.ok) {
      if (out.error.code === 'auth') forget();
      throw new ApiError(out.error.code, out.error.message);
    }
    const d = out.data, sc = d && d.screen && SCREEN_OF(action);
    if (sc) keep(sc, d.screen);          // a change brings the fresh screen: keep it for offline too
    return d;
  }

  function forget() { token = null; write(TOKEN, null); write(USER, null); Store.clear(); }

  /* ---------- working without a connection (SPEC 3ה, PLAN.md 6) ---------- */

  const me = () => { try { return JSON.parse(read(USER) || 'null'); } catch (e) { return null; } };
  const K = k => (me() || {}).id + ':' + k;                   // per user: one phone, several people
  const SCREEN_OF = a => /^task\.|^file\./.test(a) ? 'tasks' : /^season\./.test(a) ? 'season'
    : /^(user|roster|emergency)\./.test(a) ? 'members' : /^safety\./.test(a) ? 'home' : '';
  const keep = (name, data) => Store.set(K('screen.' + name), { at: Date.now(), data });

  let queue = [], loaded = null, flushing = null;
  const listeners = [];
  const loadQueue = () => loaded || (loaded = Store.get(K('queue')).then(q => { queue = q || []; }));
  const saveQueue = () => Store.set(K('queue'), queue);
  const emit = ev => listeners.forEach(f => { try { f(ev); } catch (e) { console.error(e); } });

  /** Marks queued status changes on any copy of a screen: the change shows at once, with a "waiting" mark. */
  function patch(data) {
    if (!queue.length || !data) return data;
    const by = {};
    queue.forEach(q => { by[q.id] = q.status; });
    const walk = o => {
      if (Array.isArray(o)) return o.map(walk);
      if (!o || typeof o !== 'object') return o;
      const c = {};
      for (const k in o) c[k] = walk(o[k]);
      if (c.id in by && 'status' in c && 'due' in c) { c.status = by[c.id]; c._pending = true; }
      return c;
    };
    return walk(data);
  }

  /** Opens a screen: from the server, or the copy on the phone when there is no connection. */
  async function screen(name) {
    await loadQueue();
    if (queue.length) await flush().catch(() => {});
    try {
      const d = await call('screen.' + name);
      keep(name, d);
      flushViews().catch(() => {});
      return patch(d);
    } catch (e) {
      if (e.code !== 'offline') throw e;
      const c = await Store.get(K('screen.' + name));
      if (!c) throw new ApiError('offline', 'אין חיבור, ועוד לא נשמר עותק של המסך הזה בטלפון. הוא יישמר בפעם הבאה שייפתח עם חיבור.');
      return Object.assign(patch(c.data), { _offline: true, _savedAt: c.at });
    }
  }

  /** Sends the queued changes. The server keeps the newest change and logs both (SPEC 3ה). */
  function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      await loadQueue();
      await flushViews();
      if (!queue.length) return null;
      const sent = queue.slice();
      const r = await call('task.status', { items: sent });       // throws 'offline' and keeps the queue
      queue = queue.slice(sent.length); await saveQueue();
      const stale = r.results.filter(x => x.stale).length, failed = r.results.filter(x => !x.ok && !x.stale);
      emit({ type: 'synced', sent: sent.length, stale, failed: failed.map(x => x.error), screen: r.screen });
      return r;
    })().finally(() => { flushing = null; });
    return flushing;
  }
  /* The captain's emergency cards: a copy on the phone, view only. Views made offline are sent later. */
  const CARDS_MAX_AGE = 12 * 3600e3;
  async function flushViews() {
    const v = await Store.get(K('eviews'));
    if (!v || !v.length) return;
    await call('emergency.viewed', { items: v });
    await Store.del(K('eviews'));
  }
  async function refreshCards(force) {
    if ((me() || {}).role !== 'captain') return;
    const c = await Store.get(K('cards'));
    if (!force && c && Date.now() - c.saved < CARDS_MAX_AGE) return;
    const d = await call('emergency.all');
    await Store.set(K('cards'), { saved: Date.now(), at: d.at, cards: d.cards });
  }

  const tryFlush = () => flush().catch(e => { if (e.code === 'auth') emit({ type: 'auth', message: e.message }); });
  addEventListener('online', () => { emit({ type: 'online' }); tryFlush(); });
  addEventListener('offline', () => emit({ type: 'offline' }));

  return {
    ApiError,
    get signedIn() { return !!token; },
    get offline() { return GF_CONFIG.API_URL === 'dev' ? !!window.GF_DEV.offline : navigator.onLine === false; },
    get lastUser() { try { return JSON.parse(read(USER) || 'null'); } catch (e) { return null; } },

    async login(username, password) {
      const d = await call('login', { username, password, device: navigator.userAgent.slice(0, 80) });
      token = d.token; write(TOKEN, d.token); write(USER, JSON.stringify(d.user));
      queue = []; loaded = null;
      return d.user;
    },
    async logout() {
      await loadQueue();
      try { if (queue.length) await flush(); } catch (e) { /* the queue is lost with the sign-out; the screen warned */ }
      const push_token = window.Push ? Push.token : '';
      try { await call('logout', { push_token }); } catch (e) { /* signing out locally is enough */ }
      if (window.Push) Push.forget();
      forget(); queue = []; loaded = null;
    },

    /** fn({type:'online'|'offline'|'synced'|'auth', ...}) */
    on: fn => listeners.push(fn),
    flush: tryFlush,
    async pending() { await loadQueue(); return queue.length; },

    registerPush: token => call('push.register', { token, device: navigator.userAgent.slice(0, 80) }),

    /* One call per screen (rule 4); each is kept on the phone */
    home: () => screen('home'),
    tasks: () => screen('tasks'),

    /* Each change returns the fresh tasks screen as .screen */
    createTask: task => call('task.create', task),
    updateTask: task => call('task.update', task),
    /** Without a connection the change waits on the phone and goes out when the connection returns. */
    async setStatus(id, status) {
      await loadQueue();
      if (!queue.length) {
        try { return patch(await call('task.status', { id, status })); }
        catch (e) { if (e.code !== 'offline') throw e; }
      }
      queue = queue.filter(q => q.id !== id).concat({ id, status, at: new Date().toISOString(), offline: true });
      await saveQueue();
      try { const r = await flush(); if (r) return { results: r.results, screen: patch(r.screen) }; }
      catch (e) { if (e.code !== 'offline') throw e; }
      const c = await Store.get(K('screen.tasks'));
      return { queued: true, screen: c && Object.assign(patch(c.data), { _offline: true, _savedAt: c.at }) };
    },
    attachLink: (task_id, name, url) => call('task.attach', { task_id, kind: 'link', name, url }),
    async attachFile(task_id, file) {
      if (file.size > 10 * 1024 * 1024) throw new ApiError('too_big', `"${file.name}" גדול מ-10MB. אפשר להעלות אותו ל-Drive ולצרף קישור.`);
      const base64 = await new Promise((ok, bad) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result).split(',')[1] || '');
        r.onerror = () => bad(new ApiError('invalid', `לא הצלחנו לקרוא את "${file.name}".`));
        r.readAsDataURL(file);
      });
      return call('task.attach', { task_id, kind: 'file', name: file.name, mime: file.type || 'application/octet-stream', base64 });
    },
    detach: id => call('task.detach', { id }),

    season: () => screen('season'),
    saveEvent: e => call('season.save', e),
    deleteEvent: id => call('season.delete', { id }),

    async members() {
      const d = await screen('members');
      if (!d._offline) refreshCards().catch(e => console.warn('cards', e));
      return d;
    },
    /** When the cards on the phone were last refreshed (captain), or null. */
    async cardsSavedAt() { const c = await Store.get(K('cards')); return c ? c.saved : null; },
    /** My own nickname, username and password. */
    async saveMe(d) { const r = await call('me.save', d); write(USER, JSON.stringify(r.me)); return r; },
    saveUser: u => call('user.save', u),
    deleteUser: id => call('user.delete', { id }),
    roster: (rows, dryRun) => call('roster.import', { rows, dryRun }),
    async emergency(user_id) {
      try { return await call('emergency.get', { user_id }); }
      catch (e) {
        if (e.code !== 'offline') throw e;
        const c = await Store.get(K('cards')), card = c && c.cards.find(x => x.user.id === user_id);
        if (!card) throw new ApiError('offline', 'אין חיבור, והכרטיס הזה לא שמור בטלפון.');
        const v = (await Store.get(K('eviews'))) || [];
        v.push({ user_id, at: new Date().toISOString() });
        await Store.set(K('eviews'), v);                       // the view is logged when the connection returns
        return Object.assign({}, card, { _offline: true, _savedAt: c.saved });
      }
    },
    saveEmergency: card => call('emergency.save', card),
    markSafety: (user_id, ok) => call('safety.mark', { user_id, ok }),
    /** Downloads through the server, which checks permission first. */
    async download(id) {
      const f = await call('file.get', { id });
      if (f.kind === 'link') { window.open(f.url, '_blank', 'noopener'); return; }
      const bin = atob(f.base64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mime }));
      const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };
})();
