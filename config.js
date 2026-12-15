/**
 * config.js — what to change after deploying. Read by the pages and by sw.js.
 *
 * API_URL: Apps Script → Deploy → New deployment → Web app → the URL that ends in /exec.
 * FIREBASE: for phone notifications. Leave as null until the Firebase project
 *   exists; the site then simply does not offer notifications.
 *   Firebase console → Project settings → General → "Your apps" → Web app → the config,
 *   and Cloud Messaging → Web Push certificates → the key pair, as vapidKey.
 */
self.GF_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxWHntcnR8rXW57Onro5pItPTfU4wVvkylvpxiVneloAqQEEaLFP1IhfZ4E4V5utb46Tg/exec',
  FIREBASE: null
  // FIREBASE: {
  //   apiKey: '…', authDomain: '….firebaseapp.com', projectId: '…',
  //   messagingSenderId: '…', appId: '…',
  //   vapidKey: '…'
  // }
};
