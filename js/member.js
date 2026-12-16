import { isAdmin } from './db-service.js?v=17';

const el = id => document.getElementById(id);
const box = el('memberBox'), body = el('memberBody'), bar = el('memberButtons');
const message = text => { el('memberStatus').textContent = text; };
let sdk, auth, db, games, redraw, order;
let user, page, favorites = {}, history = [], subscriptions = [], busy = false;
const ref = path => sdk.ref(db, path);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const verified = () => user?.emailVerified && !isAdmin(user);
const photo = url => {
  try {
    const src = new URL(url);
    return src.protocol === 'https:' && !src.username && !src.password ? src.href : '';
  } catch { return ''; }
};
function avatar() {
  const url = photo(user.photoURL);
  return url ? `<img class="memberPic" alt="" referrerpolicy="no-referrer" src="${escape(url)}">` :
    `<span class="memberPic">${escape((user.displayName || user.email || 'V')[0].toLocaleUpperCase('tr'))}</span>`;
}
function header() {
  bar.hidden = false;
  if (isAdmin(user)) {
    bar.innerHTML = '<button class="primary" data-admin type="button">Yönetici</button>';
    return;
  }
  bar.innerHTML = user ? `<button data-view="profile">${avatar()} Hesabım</button>` :
    '<button data-view="login">Giriş Yap</button><button class="primary" data-view="signup">Üye Ol</button>';
}
export function favoriteButton(game) {
  if (!verified()) return '';
  const id = game.id;
  return `<button type="button" class="memberHeart" data-fav="${escape(id)}" aria-label="${escape(game.name)} favori" aria-pressed="${!!favorites[id]}">♥</button>`;
}
export async function toggleFavorite(id) {
  if (!verified() || !games().some(g => g.id === id)) return;
  try { await sdk.set(ref('favorites/' + user.uid + '/' + id), favorites[id] ? null : true); }
  catch { show('favorites'); message('Favoriler güncellenemedi. Tekrar dene.'); }
}

function listen(account) {
  subscriptions.forEach(stop => stop());
  subscriptions = [];
  user = account;
  favorites = {};
  history = [];
  header();
  if (games().length) redraw();
  if (box.open) {
    if (user && !isAdmin(user)) show('profile');
    else box.close();
  }
  if (!verified()) return;
  const failed = () => message('Hesap verileri yüklenemedi. Lütfen tekrar giriş yap.');
  subscriptions.push(sdk.onValue(ref('favorites/' + user.uid), snapshot => {
    if (account !== user) return;
    favorites = snapshot.val() || {};
    if (games().length) redraw();
    if (box.open && page === 'favorites') show(page);
  }, failed));
  const mine = sdk.query(ref('requests'), sdk.orderByChild('ownerUid'), sdk.equalTo(user.uid));
  subscriptions.push(sdk.onValue(mine, snapshot => {
    if (account !== user) return;
    history = Object.values(snapshot.val() || {}).filter(r => r.ownerUid === user.uid)
      .sort((a,b) => b.createdAt - a.createdAt);
    if (box.open && page === 'orders') show(page);
  }, failed));
}

function accessForm(mode) {
  const signup = mode === 'signup', reset = mode === 'reset';
  return `<p>${reset ? 'Şifre yenileme bağlantısı için e-posta adresini yaz.' :
    'Favorilerini kaydet ve siparişlerini tek yerden takip et.'}</p>
    <form>
    <label>E-posta<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="ornek@posta.com"></label>
    ${reset ? '' : `<label>Şifre<input name="pass" type="password" required autocomplete="${signup ? 'new' : 'current'}" minlength="${signup ? 12 : 1}" placeholder="${signup ? 'En az 12 karakter' : 'Şifreni gir'}"></label>`}
    ${mode === 'login' ? '<button type="button" class="link" data-view="reset">Şifremi unuttum</button>' : ''}
    <button class="primary">${reset ? 'Bağlantı gönder' : signup ? 'Üye ol' : 'Giriş yap'}</button>
    </form>
    ${reset ? '' : '<button data-action="google"><b>G</b> Google ile devam et</button>'}
    <button class="link" data-view="${mode === 'login' ? 'signup' : 'login'}">${mode === 'login' ? 'Hesabın yok mu? Üye ol' : 'Giriş ekranına dön'}</button>`;
}

function accountView(mode) {
  const identity = `<div class="memberRow">${avatar()}<div>${escape(user.displayName || 'VolatileShop üyesi')}<small>${escape(user.email)}</small></div></div>`;
  const tabs = `<nav>${[['profile','Profil'],['favorites','Favoriler'],['orders','Siparişler']].map(([id,title]) =>
    `<button aria-pressed="${id === mode}" data-view="${id}">${title}</button>`).join('')}</nav>`;
  const logout = '<button data-action="logout">Çıkış yap</button>';
  const remove = '<button class="link danger" data-view="delete">Hesabımı sil</button>';
  if (mode === 'delete') return identity + `<p>Hesabın ve favorilerin kalıcı olarak silinir. Mağazadaki sipariş kayıtları korunur. Bu işlem geri alınamaz.</p>
    <button data-view="profile">Vazgeç</button><button class="danger" data-action="delete">Hesabımı kalıcı olarak sil</button>`;
  if (!verified()) return identity + `<p>Favoriler ve sipariş geçmişi için e-postanı doğrula. Doğrulamadan verdiğin siparişler misafir siparişi olarak kalır.</p>
    <button class="primary" data-action="refresh">E-postamı doğruladım</button>
    <button data-action="verify">Doğrulama bağlantısı gönder</button>` + logout + remove;
  if (mode === 'favorites') return tabs + (games().filter(g => favorites[g.id]).map(g =>
    `<div class="memberRow"><button data-order="${escape(g.id)}">${escape(g.name)}</button><button aria-label="Favoriden çıkar" data-remove="${escape(g.id)}">×</button></div>`).join('') ||
    '<p>Oyun kartındaki kalbe dokunarak favorilerini buraya ekleyebilirsin.</p>');
  if (mode === 'orders') return tabs + (history.map(r =>
    `<div class="memberRow"><div>${escape(r.gameName)}<small>${escape(r.category)} · ${new Date(r.createdAt).toLocaleDateString('tr-TR')}</small></div>
    <small>${r.status === 'completed' ? 'Tamamlandı' : 'Bekliyor'}</small></div>`).join('') ||
    '<p>Doğrulanmış hesabınla verdiğin yeni siparişler burada görünecek.</p>');
  return tabs + identity + `<form>
    <label>Görünen ad<input name="nickname" required maxlength="40" autocomplete="nickname" value="${escape(user.displayName)}"></label>
    <label>Profil görseli bağlantısı<input type="url" name="photo" maxlength="1000" placeholder="https://…" value="${escape(photo(user.photoURL))}"></label>
    <button class="primary">Değişiklikleri kaydet</button></form>` + logout + remove;
}

function show(mode) {
  if (isAdmin(user)) return;
  page = mode;
  message('');
  el('memberTitle').textContent = ({login:'Tekrar hoş geldin', signup:'Aramıza katıl', reset:'Şifreni yenile',
    profile:'Hesabım', favorites:'Favorilerim', orders:'Siparişlerim', delete:'Hesabı sil'})[mode];
  body.innerHTML = user ? accountView(mode) : accessForm(mode);
  if (!box.open) box.showModal();
}

async function run(task) {
  if (busy) return;
  busy = true;
  body.inert = true;
  message('İşlem sürüyor…');
  try { message(await task() || ''); }
  catch (err) {
    const errors = {
      'auth/too-many-requests':'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
      'auth/requires-recent-login':'Güvenlik için çıkış yapıp tekrar giriş yap.',
      'auth/popup-blocked':'Google girişi için açılır pencereye izin ver.',
      'auth/popup-closed-by-user':'Google girişi iptal edildi.',
      'auth/network-request-failed':'Bağlantını kontrol edip tekrar dene.',
      'auth/password-does-not-meet-requirements':'En az 12 karakterli bir şifre seç.'
    };
    message(errors[err.code] || 'İşlem tamamlanamadı. Bilgilerini kontrol et veya şifreni yenile.');
  } finally { body.inert = false; busy = false; }
}

async function submit(form) {
  const values = new FormData(form);
  const email = values.get('email')?.trim();
  if (page === 'profile' && verified()) {
    const name = values.get('nickname').trim(), url = values.get('photo').trim();
    if (!name || (url && !photo(url))) return 'Bir ad ve geçerli bir HTTPS görsel adresi kullan.';
    await sdk.updateProfile(user, {displayName:name, photoURL:photo(url) || null});
    header();
    show('profile');
    return 'Profilin güncellendi.';
  }
  if (page === 'reset') {
    try { await sdk.sendPasswordResetEmail(auth,email); }
    catch (err) { if (err.code !== 'auth/user-not-found') throw err; }
    return 'Bu adres kayıtlıysa şifre yenileme bağlantısı gönderilecek.';
  }
  const password = values.get('pass');
  form.elements.pass.value = '';
  if (page === 'signup') {
    const result = await sdk.createUserWithEmailAndPassword(auth,email,password);
    try { await sdk.sendEmailVerification(result.user); }
    catch { return 'Hesap açıldı. Doğrulama bağlantısını tekrar iste.'; }
    return 'Doğrulama bağlantısını e-postana gönderdik.';
  }
  await sdk.signInWithEmailAndPassword(auth,email,password);
}

const actions = {
  async google() { await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider()); },
  async logout() { await sdk.signOut(auth); },
  async verify() { await sdk.sendEmailVerification(user); return 'E-postanı kontrol et.'; },
  async refresh() {
    await sdk.reload(user);
    await sdk.getIdToken(user,true);
    listen(auth.currentUser);
    if (!verified()) return 'Doğrulama henüz tamamlanmadı.';
  },
  async delete() {
    if (!user || isAdmin(user) || page !== 'delete') return;
    const account = user;
    const token = await sdk.getIdTokenResult(account,true);
    if (Date.now() - Date.parse(token.authTime) > 240000) return 'Silmek için çıkış yapıp tekrar giriş yap.';
    if (account.emailVerified) await sdk.remove(ref('favorites/' + account.uid));
    await sdk.deleteUser(account);
  }
};

export function initMembers(service, getGames, render, open, openAdmin) {
  ({sdk, auth, db} = service);
  games = getGames;
  redraw = render;
  order = open;
  el('closeMember').onclick = () => box.close();
  box.onclose = () => { body.replaceChildren(); message(''); };
  bar.onclick = e => {
    if (isAdmin(user) && e.target.closest('[data-admin]')) return openAdmin();
    const button = e.target.closest('[data-view]');
    if (button && !busy) show(button.dataset.view);
  };
  body.onsubmit = e => { e.preventDefault(); run(() => submit(e.target)); };
  body.onclick = e => {
    const button = e.target.closest('button');
    if (!button || busy) return;
    const data = button.dataset;
    if (data.view) show(data.view);
    if (data.action) run(actions[data.action]);
    if (data.remove) toggleFavorite(data.remove);
    if (data.order) { box.close(); order(data.order); }
  };
  sdk.onAuthStateChanged(auth, listen);
}
