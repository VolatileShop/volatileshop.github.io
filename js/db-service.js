/**
 * VolatileShop Veritabanı & Kimlik Doğrulama Katmanı
 * - Firebase Config girilmişse: Firebase Realtime Database + Firebase Auth (Modüler SDK v11)
 * - Firebase Config placeholder ise: Tarayıcı içi Demo Modu (localStorage)
 */

import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

const FIREBASE_VERSION = '11.0.2';
const DEMO_STORAGE_KEY = 'volatileshop_demo_state_v1';
const DEMO_AUTH_KEY = 'volatileshop_demo_auth_v1';

/**
 * Offline/Demo modunda daima sorunsuz açılan SVG kapak oluşturucu.
 */
function createPosterSvg(title, subtitle, c1, c2) {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="400" fill="#070a17"/>
    <rect width="640" height="400" fill="url(#g)" opacity="0.35"/>
    <circle cx="520" cy="80" r="140" fill="${c2}" opacity="0.18"/>
    <circle cx="110" cy="330" r="160" fill="${c1}" opacity="0.22"/>
    <text x="40" y="290" fill="#94a3b8" font-family="sans-serif" font-size="20" font-weight="700" letter-spacing="3">${safeSub}</text>
    <text x="40" y="340" fill="#ffffff" font-family="sans-serif" font-size="38" font-weight="800">${safeTitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const DEFAULT_DEMO_STATE = {
  games: {
    game_1: {
      id: 'game_1',
      name: 'God of War Ragnarök',
      category: 'PSN',
      imageUrl: createPosterSvg('God of War Ragnarök', 'PLAYSTATION NETWORK', '#1d4ed8', '#38bdf8'),
      createdAt: 1765000001000
    },
    game_2: {
      id: 'game_2',
      name: 'Spider-Man 2',
      category: 'PSN',
      imageUrl: createPosterSvg('Marvel Spider-Man 2', 'PLAYSTATION NETWORK', '#dc2626', '#2563eb'),
      createdAt: 1765000002000
    },
    game_3: {
      id: 'game_3',
      name: 'EA SPORTS FC 26',
      category: 'PSN',
      imageUrl: createPosterSvg('EA SPORTS FC 26', 'PLAYSTATION NETWORK', '#0f766e', '#38bdf8'),
      createdAt: 1765000003000
    },
    game_4: {
      id: 'game_4',
      name: 'Cyberpunk 2077: Phantom Liberty',
      category: 'Steam',
      imageUrl: createPosterSvg('Cyberpunk 2077', 'STEAM HESAP / KEY', '#eab308', '#a855f7'),
      createdAt: 1765000004000
    },
    game_5: {
      id: 'game_5',
      name: 'Elden Ring: Shadow of the Erdtree',
      category: 'Steam',
      imageUrl: createPosterSvg('Elden Ring', 'STEAM HESAP / KEY', '#b45309', '#4f46e5'),
      createdAt: 1765000005000
    },
    game_6: {
      id: 'game_6',
      name: 'Xbox Game Pass Ultimate',
      category: 'Diğer',
      imageUrl: createPosterSvg('Game Pass Ultimate', 'DİĞER PLATFORMLAR', '#16a34a', '#7c3aed'),
      createdAt: 1765000006000
    }
  },
  keys: {
    'VS-DEMO-2026': {
      code: 'VS-DEMO-2026',
      used: false,
      createdAt: 1765000010000,
      usedAt: null
    },
    'VS-TEST-9999': {
      code: 'VS-TEST-9999',
      used: false,
      createdAt: 1765000020000,
      usedAt: null
    }
  },
  requests: {}
};

export function sanitizeKeyInput(rawKey) {
  return String(rawKey || '').trim().toUpperCase();
}

export function isValidFirebasePathSegment(value) {
  return Boolean(value) && !/[.#$\[\]\/]/.test(value);
}

export function generateRandomKeyCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const block = (offset) => {
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += chars.charAt(bytes[offset + i] % 32);
    }
    return out;
  };
  return `VS-${block(0)}-${block(4)}`;
}

export const DEFAULT_CATEGORIES = [
  { id: 'cat_psn', name: 'PSN', createdAt: 1765000000001 },
  { id: 'cat_steam', name: 'Steam', createdAt: 1765000000002 }
];

export function normalizeCategories(rawCategories) {
  if (!rawCategories) return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  const list = Array.isArray(rawCategories) ? rawCategories : Object.values(rawCategories);
  const cleaned = list
    .filter((c) => c && typeof c.name === 'string' && c.name.trim())
    .map((c, idx) => ({
      id: c.id || `cat_${idx}_${c.name.trim().toLowerCase()}`,
      name: c.name.trim(),
      createdAt: Number(c.createdAt || idx)
    }));
  return cleaned;
}

export const isAdmin = user => user?.uid === 'xzjWzHyoWWRqs2CG8MEw0oQBMvW2';

class DbService {
  constructor() {
    this.isLive = isFirebaseConfigured();
    this.app = null;
    this.auth = null;
    this.db = null;
    this.sdk = null;
    this.demoListeners = {
      games: new Set(),
      keys: new Set(),
      requests: new Set(),
      settings: new Set(),
      auth: new Set()
    };
  }

  async init() {
    if (!this.isLive && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
      throw new Error('Firebase yapılandırması gerekli.');
    }
    if (!this.isLive) {
      this._ensureDemoData();
      window.addEventListener('storage', (e) => {
        if (e.key === DEMO_STORAGE_KEY) {
          this._notifyDemoListeners('games');
          this._notifyDemoListeners('keys');
          this._notifyDemoListeners('requests');
          this._notifyDemoListeners('settings');
        }
        if (e.key === DEMO_AUTH_KEY) {
          this._notifyDemoListeners('auth');
        }
      });
      return;
    }

    const [appMod, authMod, dbMod] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-database.js`)
    ]);

    this.sdk = { ...appMod, ...authMod, ...dbMod };
    this.app = appMod.initializeApp(firebaseConfig);
    this.auth = authMod.getAuth(this.app);
    this.auth.languageCode = 'tr';
    try {
      await authMod.setPersistence(this.auth, authMod.browserSessionPersistence);
    } catch {
      await authMod.setPersistence(this.auth, authMod.inMemoryPersistence);
    }
    this.db = dbMod.getDatabase(this.app);
    dbMod.onValue(dbMod.ref(this.db, '.info/serverTimeOffset'), snap => { this.offset = snap.val() || 0; });
  }

  // ---------------- DEMO STORAGE HELPERS ----------------
  _ensureDemoData() {
    if (!localStorage.getItem(DEMO_STORAGE_KEY)) {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_STATE));
    }
  }

  _readDemo() {
    this._ensureDemoData();
    try {
      return JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY));
    } catch {
      return structuredClone(DEFAULT_DEMO_STATE);
    }
  }

  _writeDemo(state) {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  }

  _notifyDemoListeners(channel) {
    const state = this._readDemo();
    if (channel === 'games') {
      const list = this._mapGamesObject(state.games);
      this.demoListeners.games.forEach((cb) => cb(list));
    } else if (channel === 'keys') {
      const list = this._mapKeysObject(state.keys);
      this.demoListeners.keys.forEach((cb) => cb(list));
    } else if (channel === 'requests') {
      const list = this._mapRequestsObject(state.requests);
      this.demoListeners.requests.forEach((cb) => cb(list));
    } else if (channel === 'settings') {
      const settings = state.settings || {};
      this.demoListeners.settings.forEach((cb) => cb(settings));
    } else if (channel === 'auth') {
      const user = this._getDemoUser();
      this.demoListeners.auth.forEach((cb) => cb(user));
    }
  }

  _getDemoUser() {
    const raw = localStorage.getItem(DEMO_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  // ---------------- NORMALIZERS ----------------
  _mapGamesObject(obj) {
    if (!obj) return [];
    return Object.entries(obj)
      .map(([id, g]) => ({ id, ...g }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  _mapKeysObject(obj) {
    if (!obj) return [];
    return Object.entries(obj)
      .map(([code, k]) => ({ code, ...k }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  _mapRequestsObject(obj) {
    if (!obj) return [];
    return Object.entries(obj)
      .map(([id, r]) => ({ id, ...r }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  // ---------------- AUTH ----------------
  onAuthChange(callback) {
    if (!this.isLive) {
      this.demoListeners.auth.add(callback);
      callback(this._getDemoUser());
      return () => this.demoListeners.auth.delete(callback);
    }
    return this.sdk.onAuthStateChanged(this.auth, callback);
  }

  async signInAdmin(identifier, password) {
    const clean = identifier.trim().toLowerCase();
    const authEmail = clean.includes('@') ? clean : `${clean}@volatileshop.app`;

    if (!this.isLive) {
      if (
        (authEmail === 'admin@volatileshop.app' || authEmail === 'patron@volatileshop.app') &&
        password === 'demo1234'
      ) {
        const user = { uid: 'demo-admin', email: authEmail };
        localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(user));
        this._notifyDemoListeners('auth');
        return user;
      }
      const err = new Error('Demo giriş bilgileri hatalı.');
      err.code = 'auth/invalid-credential';
      throw err;
    }
    const cred = await this.sdk.signInWithEmailAndPassword(this.auth, authEmail, password);
    if (!isAdmin(cred.user)) {
      await this.sdk.signOut(this.auth);
      throw new Error('Yetkisiz hesap');
    }
    return cred.user;
  }

  async signOutAdmin() {
    if (!this.isLive) {
      localStorage.removeItem(DEMO_AUTH_KEY);
      this._notifyDemoListeners('auth');
      return;
    }
    await this.sdk.signOut(this.auth);
  }

  // ---------------- PUBLIC STOREFRONT ----------------
  subscribeGames(callback, onError) {
    if (!this.isLive) {
      this.demoListeners.games.add(callback);
      callback(this._mapGamesObject(this._readDemo().games));
      return () => this.demoListeners.games.delete(callback);
    }

    const gamesRef = this.sdk.ref(this.db, 'games');
    return this.sdk.onValue(
      gamesRef,
      (snapshot) => callback(this._mapGamesObject(snapshot.val())),
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  hasAuthenticatedUser() {
    return this.isLive ? Boolean(this.auth?.currentUser) : Boolean(this._getDemoUser());
  }

  async verifyAccessKey(rawKey) {
    if (!this.hasAuthenticatedUser()) {
      return { valid: false, reason: 'Devam etmek için önce siteye giriş yapın veya üye olun.' };
    }
    const code = sanitizeKeyInput(rawKey);
    if (!isValidFirebasePathSegment(code)) {
      return { valid: false, reason: 'Geçersiz anahtar formatı.' };
    }

    if (!this.isLive) {
      const state = this._readDemo();
      const entry = state.keys?.[code];
      if (!entry) {
        return { valid: false, reason: 'Bu erişim anahtarı sistemde kayıtlı değil.' };
      }
      if (entry.used) {
        return { valid: false, reason: 'Bu erişim anahtarı daha önce kullanılmış.' };
      }
      return { valid: true, keyData: { code, ...entry } };
    }

    const keyRef = this.sdk.ref(this.db, `keys/${code}`);
    const snapshot = await this.sdk.get(keyRef);
    if (!snapshot.exists()) {
      return { valid: false, reason: 'Bu erişim anahtarı sistemde kayıtlı değil.' };
    }
    const entry = snapshot.val();
    if (entry.used === true) {
      return { valid: false, reason: 'Bu erişim anahtarı zaten kullanılmış.' };
    }
    return { valid: true, keyData: { code, ...entry } };
  }

  async submitKeyRequest({ keyCode, itemsatisUsername, game }) {
    if (!this.hasAuthenticatedUser()) {
      throw new Error('Talep oluşturmak için önce siteye giriş yapın veya üye olun.');
    }
    const code = sanitizeKeyInput(keyCode);
    if (!isValidFirebasePathSegment(code)) {
      throw new Error('Geçersiz erişim anahtarı.');
    }
    const cleanUser = String(itemsatisUsername || '').trim();
    if (!/^[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_.-]{2,40}$/.test(cleanUser)) {
      throw new Error('2–40 karakterlik geçerli bir İtemSatış kullanıcı adı girin.');
    }
    const needsCode = game.category === 'PSN' || game.category === 'STEAM';
    const nextStatus = needsCode ? 'awaiting_code' : 'pending';

    if (!this.isLive) {
      const state = this._readDemo();
      state.keys = state.keys || {};
      const keyEntry = state.keys[code];
      if (!keyEntry || keyEntry.used) {
        throw new Error('Erişim anahtarı geçersiz veya başka bir işlemde kullanıldı.');
      }
      const now = Date.now();
      const reqId = `req_${now}_${Math.random().toString(36).slice(2, 8)}`;
      state.keys[code] = {
        ...keyEntry,
        used: true,
        usedAt: now,
        requestId: reqId
      };
      const reqPayload = {
        itemsatisUsername: cleanUser,
        gameId: game.id,
        gameName: String(game.name || '').slice(0, 150),
        category: game.category,
        key: code,
        source: 'key',
        createdAt: now,
        status: nextStatus
      };
      state.requests[reqId] = reqPayload;
      this._writeDemo(state);
      this._notifyDemoListeners('keys');
      this._notifyDemoListeners('requests');
      return { id: reqId, ...reqPayload };
    }

    const verification = await this.verifyAccessKey(code);
    if (!verification.valid) {
      throw new Error(verification.reason);
    }

    const newReqRef = this.sdk.push(this.sdk.ref(this.db, 'requests'));
    const reqId = newReqRef.key;
    const payload = {
      itemsatisUsername: cleanUser,
      gameId: game.id,
      gameName: String(game.name || '').slice(0, 150),
      category: game.category,
      key: code,
      source: 'key',
      createdAt: this.sdk.serverTimestamp(),
      status: nextStatus
    };
    const member = this.auth.currentUser;
    if (member && !isAdmin(member)) {
      payload.ownerUid = member.uid;
    }

    await this.sdk.update(this.sdk.ref(this.db, `keys/${code}`), {
      used: true,
      usedAt: this.sdk.serverTimestamp(),
      requestId: reqId
    });

    try {
      await this.sdk.set(newReqRef, payload);
    } catch {
      await this.sdk.set(newReqRef, payload);
    }
    return { id: reqId, ...payload, createdAt: Date.now() + (this.offset || 0) };
  }

  async submitPsnCode(reqId, psnCode) {
    if (!this.hasAuthenticatedUser()) {
      throw new Error('Kod göndermek için önce siteye giriş yapın.');
    }
    const cleanCode = String(psnCode || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error('6 haneli sayısal PSN kodu girin.');
    }

    if (!this.isLive) {
      const state = this._readDemo();
      const entry = state.requests?.[reqId];
      if (!entry) {
        throw new Error('Talep kaydı bulunamadı.');
      }
      const sentAt = Date.now();
      state.requests[reqId] = {
        ...entry,
        psnCode: cleanCode,
        psnCodeSentAt: sentAt,
        status: 'pending'
      };
      this._writeDemo(state);
      this._notifyDemoListeners('requests');
      return state.requests[reqId];
    }

    const sentAtApprox = Date.now() + (this.offset || 0);
    await this.sdk.update(this.sdk.ref(this.db, `requests/${reqId}`), {
      psnCode: cleanCode,
      psnCodeSentAt: this.sdk.serverTimestamp(),
      status: 'pending'
    });
    return { psnCode: cleanCode, psnCodeSentAt: sentAtApprox, status: 'pending' };
  }

  async submitSteamMethod(reqId, method) {
    if (!this.hasAuthenticatedUser()) {
      throw new Error('Gönderim yöntemini iletmek için önce siteye giriş yapın.');
    }
    const cleanMethod = String(method || '').trim().slice(0, 120);
    if (cleanMethod.length < 2) {
      throw new Error('Lütfen oyunu hangi yöntemle gönderdiğinizi yazın (Örn. Epic, Steam, Authenticator).');
    }

    if (!this.isLive) {
      const state = this._readDemo();
      const entry = state.requests?.[reqId];
      if (!entry) {
        throw new Error('Talep kaydı bulunamadı.');
      }
      const sentAt = Date.now();
      state.requests[reqId] = {
        ...entry,
        sendMethod: cleanMethod,
        codeSentAt: sentAt,
        status: 'pending'
      };
      this._writeDemo(state);
      this._notifyDemoListeners('requests');
      return state.requests[reqId];
    }

    const sentAtApprox = Date.now() + (this.offset || 0);
    await this.sdk.update(this.sdk.ref(this.db, `requests/${reqId}`), {
      sendMethod: cleanMethod,
      codeSentAt: this.sdk.serverTimestamp(),
      status: 'pending'
    });
    return { sendMethod: cleanMethod, codeSentAt: sentAtApprox, status: 'pending' };
  }

  async submitAdminReply(reqId, reply) {
    const cleanReply = String(reply || '').trim().slice(0, 200);
    if (!cleanReply) {
      throw new Error('Gönderilecek kod veya mesaj boş olamaz.');
    }
    if (!this.isLive) {
      const state = this._readDemo();
      const entry = state.requests?.[reqId];
      if (!entry) {
        throw new Error('Talep kaydı bulunamadı.');
      }
      state.requests[reqId] = { ...entry, adminReply: cleanReply, adminReplyAt: Date.now() };
      this._writeDemo(state);
      this._notifyDemoListeners('requests');
      return state.requests[reqId];
    }
    await this.sdk.update(this.sdk.ref(this.db, `requests/${reqId}`), {
      adminReply: cleanReply,
      adminReplyAt: this.sdk.serverTimestamp()
    });
    return { id: reqId, adminReply: cleanReply };
  }

  subscribeRequestById(reqId, callback, onError) {
    if (!reqId) return () => {};
    if (!this.isLive) {
      const wrapped = (list) => {
        const found = list.find((r) => r.id === reqId) || null;
        callback(found);
      };
      this.demoListeners.requests.add(wrapped);
      wrapped(this._mapRequestsObject(this._readDemo().requests));
      return () => this.demoListeners.requests.delete(wrapped);
    }

    const reqRef = this.sdk.ref(this.db, `requests/${reqId}`);
    return this.sdk.onValue(
      reqRef,
      (snapshot) => {
        const val = snapshot.val();
        callback(val ? { id: reqId, ...val } : null);
      },
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  async requestNewPsnCode(reqId) {
    const requestedAt = Date.now();
    if (!this.isLive) {
      const state = this._readDemo();
      const entry = state.requests?.[reqId];
      if (!entry) {
        throw new Error('Talep kaydı bulunamadı.');
      }
      delete entry.psnCode;
      delete entry.psnCodeSentAt;
      delete entry.sendMethod;
      delete entry.codeSentAt;
      entry.status = 'awaiting_code';
      entry.retryRequestedAt = requestedAt;
      this._writeDemo(state);
      this._notifyDemoListeners('requests');
      return { id: reqId, ...entry };
    }

    await this.sdk.update(this.sdk.ref(this.db, `requests/${reqId}`), {
      status: 'awaiting_code',
      psnCode: null,
      psnCodeSentAt: null,
      sendMethod: null,
      codeSentAt: null,
      retryRequestedAt: this.sdk.serverTimestamp()
    });
    return { id: reqId, status: 'awaiting_code', retryRequestedAt: requestedAt + (this.offset || 0) };
  }

  subscribeAdminKeys(callback, onError) {
    if (!this.isLive) {
      this.demoListeners.keys.add(callback);
      callback(this._mapKeysObject(this._readDemo().keys));
      return () => this.demoListeners.keys.delete(callback);
    }

    const keysRef = this.sdk.ref(this.db, 'keys');
    return this.sdk.onValue(
      keysRef,
      (snapshot) => callback(this._mapKeysObject(snapshot.val())),
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  async createKeys(count = 1) {
    const generated = [];
    const now = Date.now();

    if (!this.isLive) {
      const state = this._readDemo();
      state.keys = state.keys || {};
      for (let i = 0; i < count; i++) {
        let code = generateRandomKeyCode();
        while (state.keys[code]) {
          code = generateRandomKeyCode();
        }
        state.keys[code] = {
          code,
          used: false,
          createdAt: now + i,
          usedAt: null
        };
        generated.push(code);
      }
      this._writeDemo(state);
      this._notifyDemoListeners('keys');
      return generated;
    }

    const updates = {};
    for (let i = 0; i < count; i++) {
      const code = generateRandomKeyCode();
      updates[`keys/${code}`] = {
        code,
        used: false,
        createdAt: now + i,
        usedAt: null
      };
      generated.push(code);
    }

    await this.sdk.update(this.sdk.ref(this.db), updates);
    return generated;
  }

  async deleteKey(code) {
    if (!this.isLive) {
      const state = this._readDemo();
      if (state.keys) {
        delete state.keys[code];
        this._writeDemo(state);
        this._notifyDemoListeners('keys');
      }
      return;
    }

    await this.sdk.remove(this.sdk.ref(this.db, `keys/${code}`));
  }

  subscribeAdminRequests(callback, onError) {
    if (!this.isLive) {
      this.demoListeners.requests.add(callback);
      callback(this._mapRequestsObject(this._readDemo().requests));
      return () => this.demoListeners.requests.delete(callback);
    }

    const reqRef = this.sdk.ref(this.db, 'requests');
    return this.sdk.onValue(
      reqRef,
      (snapshot) => callback(this._mapRequestsObject(snapshot.val())),
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  async toggleRequestStatus(reqId, nextStatus) {
    if (!this.isLive) {
      const state = this._readDemo();
      if (state.requests[reqId]) {
        state.requests[reqId].status = nextStatus;
        this._writeDemo(state);
        this._notifyDemoListeners('requests');
      }
      return;
    }

    await this.sdk.update(this.sdk.ref(this.db, `requests/${reqId}`), {
      status: nextStatus
    });
  }

  async deleteRequest(reqId) {
    if (!this.isLive) {
      const state = this._readDemo();
      delete state.requests[reqId];
      this._writeDemo(state);
      this._notifyDemoListeners('requests');
      return;
    }

    await this.sdk.remove(this.sdk.ref(this.db, `requests/${reqId}`));
  }

  // Each platform keeps a valid order ID. A shared groupId links the cards.
  async saveGame({ name, imageUrl, intro = '', categories }, previous = []) {
    const chosen = [...new Set(categories)];
    if (!chosen.length || !chosen.every(c => c && c.length <= 40)) throw new Error('Kategori seçin.');
    const newId = () => this.isLive
      ? this.sdk.push(this.sdk.ref(this.db, 'games')).key
      : 'game_' + crypto.randomUUID();
    const groupId = previous[0]?.groupId || previous[0]?.id || newId();
    const createdAt = previous[0]?.createdAt || Date.now();
    const unused = previous.filter(g => !chosen.includes(g.category));
    const replacements = chosen.map((category, i) => {
      const existing = previous.find(g => g.category === category) || unused.shift();
      const id = existing?.id || (!previous.length && !i ? groupId : newId());
      return { id, name, imageUrl, intro, category, createdAt, groupId };
    });
    await this.writeGameGroup(previous, replacements);
  }

  async writeGameGroup(previous, replacements) {
    const updates = {};
    for (const game of previous) updates[game.id] = null;
    for (const {id, ...record} of replacements) updates[id] = record;
    if (this.isLive) {
      await this.sdk.update(this.sdk.ref(this.db, 'games'), updates);
      return;
    }
    const state = this._readDemo();
    for (const [id, record] of Object.entries(updates)) {
      if (record) state.games[id] = record;
      else delete state.games[id];
    }
    this._writeDemo(state);
    this._notifyDemoListeners('games');
  }

  // ---------------- SITE SETTINGS / THEME ----------------
  subscribeSiteSettings(callback, onError) {
    if (!this.isLive) {
      this.demoListeners.settings.add(callback);
      callback(this._readDemo().settings || {});
      return () => this.demoListeners.settings.delete(callback);
    }

    const settingsRef = this.sdk.ref(this.db, 'settings');
    return this.sdk.onValue(
      settingsRef,
      (snapshot) => callback(snapshot.val() || {}),
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  async saveSiteBackground(bgConfig) {
    const payload = {
      imageUrl: String(bgConfig.imageUrl || '').trim(),
      focusX: Number(bgConfig.focusX ?? 50),
      focusY: Number(bgConfig.focusY ?? 50),
      overlayOpacity: Number(bgConfig.overlayOpacity ?? 58),
      blurPx: Number(bgConfig.blurPx ?? 0),
      brightness: Number(bgConfig.brightness ?? 92),
      contrast: Number(bgConfig.contrast ?? 105),
      saturate: Number(bgConfig.saturate ?? 105),
      aiOptimized: Boolean(bgConfig.aiOptimized),
      intro: bgConfig.intro || null,
      updatedAt: Date.now()
    };

    if (!this.isLive) {
      const state = this._readDemo();
      state.settings = { ...(state.settings || {}), background: payload };
      this._writeDemo(state);
      this._notifyDemoListeners('settings');
      return payload;
    }

    await this.sdk.set(this.sdk.ref(this.db, 'settings/background'), payload);
    return payload;
  }

  async resetSiteBackground() {
    if (!this.isLive) {
      const state = this._readDemo();
      if (state.settings) {
        delete state.settings.background;
      }
      this._writeDemo(state);
      this._notifyDemoListeners('settings');
      return;
    }

    await this.sdk.remove(this.sdk.ref(this.db, 'settings/background'));
  }

  async saveCategories(categoriesList) {
    const cleanList = (categoriesList || []).map((c, idx) => ({
      id: c.id || `cat_${Date.now()}_${idx}`,
      name: String(c.name || '').trim().slice(0, 40),
      createdAt: Number(c.createdAt || Date.now() + idx)
    }));

    if (!this.isLive) {
      const state = this._readDemo();
      state.settings = { ...(state.settings || {}), categories: cleanList };
      this._writeDemo(state);
      this._notifyDemoListeners('settings');
      return cleanList;
    }

    await this.sdk.set(this.sdk.ref(this.db, 'settings/categories'), cleanList);
    return cleanList;
  }
}

export const dbService = new DbService();
