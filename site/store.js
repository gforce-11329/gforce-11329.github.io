/**
 * store.js — what the phone keeps (PLAN.md 6), in IndexedDB.
 *
 * - The last answer of every screen, so it opens without a connection.
 * - The queue of status changes made without a connection.
 * - For the captain: the emergency cards, view only.
 *
 * Everything is kept per user and wiped on sign-out.
 */
const Store = (() => {
  const DB = 'gf', OS = 'kv';
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, bad) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(OS);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, bad) => {
      const t = db.transaction(OS, mode), s = t.objectStore(OS), r = fn(s);
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => bad(t.error);
    });
  };
  const safe = p => p.catch(e => { console.warn('store', e); return undefined; });   // private mode etc.: work without it
  return {
    get: k => safe(tx('readonly', s => s.get(k))),
    set: (k, v) => safe(tx('readwrite', s => s.put(v, k))),
    del: k => safe(tx('readwrite', s => s.delete(k))),
    clear: () => safe(tx('readwrite', s => s.clear()))
  };
})();
