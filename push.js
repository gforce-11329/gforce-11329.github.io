/**
 * push.js — phone notifications and installing the app (PLAN.md 7).
 *
 * Android: works in the browser and after installing.
 * iPhone: only after "Share → Add to Home Screen", and opening the app from there.
 * Nothing here runs until GF_CONFIG.FIREBASE is filled in (config.js).
 */
const Push = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const KEY = 'gf.push';                                   // { token, at } of this phone
  const cfg = () => self.GF_CONFIG && self.GF_CONFIG.FIREBASE;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };

  let installEvt = null;
  const listeners = [];
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; listeners.forEach(f => f()); });
  addEventListener('appinstalled', () => { installEvt = null; listeners.forEach(f => f()); });

  async function token() {
    const fb = cfg(), reg = await navigator.serviceWorker.ready;
    const [{ initializeApp, getApps }, { getMessaging, getToken }] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-messaging.js')]);
    const app = getApps()[0] || initializeApp(fb);
    return getToken(getMessaging(app), { vapidKey: fb.vapidKey, serviceWorkerRegistration: reg });
  }

  return {
    onChange: f => listeners.push(f),
    ios, installed,
    /** The browser offers its own install button (Android, Chrome on a computer). */
    get canInstall() { return !!installEvt; },
    async install() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; listeners.forEach(f => f()); },

    /** Notifications are set up, and this phone can get them (on iPhone only from the home screen). */
    get supported() { return !!cfg() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
    get needsHomeScreen() { return !!cfg() && ios && !installed(); },
    get permission() { return 'Notification' in window ? Notification.permission : 'unsupported'; },
    get on() { return this.supported && this.permission === 'granted' && !!saved(); },

    /** Asks for permission and sends this phone's token to the server. */
    async enable() {
      const p = await Notification.requestPermission();
      if (p !== 'granted') throw new Error(p === 'denied' ? 'ההתראות חסומות בדפדפן. אפשר לפתוח אותן בהגדרות של האתר.' : 'ההתראות לא הופעלו.');
      const t = await token();
      if (!t) throw new Error('לא הצלחנו לחבר את הטלפון להתראות. נסו שוב.');
      await Api.registerPush(t);
      localStorage.setItem(KEY, JSON.stringify({ token: t, at: Date.now() }));
    },
    /** Once a week, quietly: the token can change, and the server drops tokens that stop working. */
    async refresh() {
      const s = saved();
      if (!this.supported || this.permission !== 'granted' || (s && Date.now() - s.at < 7 * 864e5)) return;
      const t = await token();
      if (t) { await Api.registerPush(t); localStorage.setItem(KEY, JSON.stringify({ token: t, at: Date.now() })); }
    },
    /** This phone's token, so sign-out can stop its notifications. */
    get token() { return (saved() || {}).token || ''; },
    forget() { localStorage.removeItem(KEY); }
  };
})();
