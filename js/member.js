import {offers} from './buy.js?v=66';
import {switchInbox,orderEvents,favoriteEvents} from './inbox.js?v=66';
import {prestige,track} from './prestige.js?v=41';
import {writeReview,reviewLabel,watchMine} from './reviews.js?v=66';
import {isPortrait,collection,achievements,library,styleFor,unlocked} from './player.js?v=42';
import {burst} from './motion.js?v=34';
import * as calendar from './calendar.js?v=66';
import { isAdmin } from './db-service.js?v=66';

const el = id => document.getElementById(id);
const box = el('memberBox'), body = el('memberBody'), bar = el('memberButtons');
const message = text => {
  const status = el('memberStatus');
  status.textContent = text;
  if (text && box.open) status.scrollIntoView({block:'nearest'});
};
let sdk, auth, db, games, redraw, order;
let user, page, favorites = {}, history = [], subscriptions = [], busy = false;
let pendingOrderId = null;

export function promptMemberLogin(gameId = null, mode = 'login') {
  if (user) return false;
  pendingOrderId = gameId || null;
  show(mode);
  if (gameId) {
    message('Talep formuna erişmek için önce giriş yapın veya üye olun.');
  }
  return true;
}
const ref = path => sdk.ref(db, path);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const verified = () => user?.emailVerified && !isAdmin(user);
const photo = url => {
  if(isPortrait(url))return url;
  try {
    const src = new URL(url);
    return src.protocol === 'https:' && !src.username && !src.password ? src.href : '';
  } catch { return ''; }
};
function avatar() {
  const url = unlocked(user.photoURL,collection(history)) && photo(styleFor(user.photoURL).url);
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
export async function toggleFavorite(id, inline=false) {
  const account=user, game=games().find(g=>g.id===id);
  if (!verified() || !game) return false;
  const adding=!favorites[id];
  try { await sdk.set(ref('favorites/' + user.uid + '/' + id), adding ? true : null); }
  catch { if (!inline && account===user) { show('favorites'); message('Favoriler güncellenemedi. Tekrar dene.'); } return false; }
  if(account!==user)return false;
  if(adding)document.dispatchEvent(new CustomEvent('club-log',{detail:{game,type:'favorite'}}));
  if(adding)burst(document.querySelector('#gameDetails[open] .gdHeart') || document.querySelector('[data-fav="'+CSS.escape(id)+'"]'),true);
  return true;
}

function updateCount(id, count) {
  const badge = body.querySelector('nav [data-view="' + id + '"] span');
  if (badge) badge.textContent = count;
}

function listen(account) {
  subscriptions.forEach(stop => stop());
  subscriptions = [];
  calendar.setWatch({});

  user = account;
  favorites = {};
  history = [];
  switchInbox(user?.uid);
  document.dispatchEvent(new Event('club-account'));
  track(null);
  watchMine(null);
  header();
  if (games().length) redraw();
  if (account && pendingOrderId) {
    const targetId = pendingOrderId;
    pendingOrderId = null;
    if (box.open) box.close();
    order?.(targetId);
  } else if (box.open) {
    if (user && !isAdmin(user)) show('profile');
    else box.close();
  }
  if (!verified()) return;
  const failed = () => message('Hesap verileri yüklenemedi. Lütfen tekrar giriş yap.');
  subscriptions.push(sdk.onValue(ref('favorites/' + user.uid), snapshot => {
    if (account !== user) return;
    favorites = snapshot.val() || {};
    document.dispatchEvent(new Event("fav4"));
    favoriteEvents(favorites,games);
    if (games().length) redraw();
    if (box.open && page === 'favorites') show(page);
    else updateCount('favorites', games().filter(g => favorites[g.id]).length);
  }, failed));
  subscriptions.push(sdk.onValue(ref('watchlist/' + user.uid), snapshot => {
    if (account !== user) return;
    calendar.setWatch(snapshot.val() || {});
  }, failed));
  let watchingReviews = false;
  const mine = sdk.query(ref('requests'), sdk.orderByChild('ownerUid'), sdk.equalTo(user.uid));
  subscriptions.push(sdk.onValue(mine, snapshot => {
    if (account !== user) return;
    history = Object.entries(snapshot.val() || {}).map(([id,r])=>({...r,id})).filter(r => r.ownerUid === user.uid)
      .sort((a,b) => b.createdAt - a.createdAt);
    if (!watchingReviews && history.some(order => order.status === 'completed')) {
      watchingReviews = true;
      subscriptions.push(watchMine(user,sdk,db,()=>{if(account===user && box.open && page==="orders")show(page);}));
    }
    document.dispatchEvent(new Event("librarychange"));
    const owned=collection(history);
    updateCount('library',owned.length);
    orderEvents(history,achievements(owned),prestige(owned));
    track(user.uid,prestige(owned));
    header();
    if(box.open && page==='profile' && body.querySelector('.playerBanner')){
      body.querySelector('.playerBanner').dataset.tier=prestige(owned).index;
      body.querySelector('.playerRing').innerHTML=avatar();
    }
    if (box.open && ['orders','library'].includes(page)) show(page);
    else updateCount('orders', history.length);
  }, failed));
}

function accessForm(mode) {
  const signup = mode === 'signup', reset = mode === 'reset';
  return `<p>${reset ? 'Şifre yenileme bağlantısı için e-posta adresini yaz.' :
    'Favorilerini kaydet ve siparişlerini tek yerden takip et.'}</p>
    <form method="post" autocomplete="on">
    <label>E-posta<input name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="ornek@posta.com"></label>
    ${reset ? '' : `<label>Şifre<input name="pass" type="password" required autocomplete="${signup ? 'new' : 'current'}" minlength="${signup ? 12 : 1}" placeholder="${signup ? 'En az 12 karakter' : 'Şifreni gir'}"></label>`}
    ${signup ? '<small>Şifren en az 12 karakter olmalı. Kayıttan sonra e-posta adresini doğrula.</small>' : ''}
    ${mode === 'login' ? '<button type="button" class="link" data-view="reset">Şifremi unuttum</button>' : ''}
    <button type="submit" class="primary">${reset ? 'Bağlantı gönder' : signup ? 'Üye ol' : 'Giriş yap'}</button>
    </form>
    ${reset ? '' : '<button data-action="google"><b>G</b> Google ile devam et</button>'}
    ${reset ? '' : '<small>Google penceresi açılmıyorsa sayfayı Chrome veya Safari’de aç ve açılır pencerelere izin ver.</small>'}
    <button class="link" data-view="${mode === 'login' ? 'signup' : 'login'}">${mode === 'login' ? 'Hesabın yok mu? Üye ol' : 'Giriş ekranına dön'}</button>`;
}

const icons = {
  library:'M4 4v16M9 4v16M14 5l5 15M2 20h20',
  waiting:'M3 5h18v16H3ZM3 10h18M8 3v4M16 3v4',
  profile:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 6 0 0 1 16 0',
  favorites:'M12 21 3.6 12.4C-2 6.3 6.5 0 12 6c5.5-6 14 0.3 8.4 6.4Z',
  orders:'M4 7h16l1 14H3ZM8 10V6a4 4 0 0 1 8 0v4',
  arrow:'M4 12h16m-6-6 6 6-6 6'
};
const icon = id => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`;
const cover = game => `<img data-game-cover loading="lazy" alt="" src="${escape(photo(game?.imageUrl) || './assets/hero-bg.jpg')}">`;
function emptyList(mode, text) {
  return `<div class="accountEmpty">${icon(mode)}<p>${text}</p><button data-store>Oyunları keşfet ${icon('arrow')}</button></div>`;
}

function accountView(mode) {
  const identity = `<div class="memberRow">${avatar()}<div>${escape(user.displayName || 'VolatileShop üyesi')}<small>${escape(user.email)}</small></div></div>`;
  const logout = '<button data-action="logout">Çıkış yap</button>';
  const remove = '<button class="link danger" data-view="delete">Hesabımı sil</button>';
  if (mode === 'delete') return identity + `<p>Hesabın ve favorilerin kalıcı olarak silinir. Mağazadaki sipariş kayıtları korunur. Bu işlem geri alınamaz.</p>
    <button data-view="profile">Vazgeç</button><button class="danger" data-action="delete">Hesabımı kalıcı olarak sil</button>`;
  if (!verified()) return identity + `<p>Giriş yaptın. Favoriler ve sipariş geçmişi için e-postandaki bağlantıyı açıp mağazaya dön. İletiyi göremezsen spam klasörüne bak. Doğrulamadan verdiğin siparişler misafir siparişi olarak kalır.</p>
    <button class="primary" data-action="refresh">E-postamı doğruladım</button>
    <button data-action="verify">Doğrulama bağlantısı gönder</button>` + logout + remove;
  const catalog = games();
  const saved = catalog.filter(g => favorites[g.id]);
  const owned=collection(history);
  const tabs = `<nav aria-label="Hesap bölümleri">${[['profile','Profil'],['library','Kütüphane',owned.length],['favorites','Favoriler',saved.length],['orders','Siparişler',history.length],['waiting','Beklediklerim',calendar.followCount()]].map(([id,title,total]) =>
    `<button aria-pressed="${id === mode}" data-view="${id}">${icon(id)}${title}${total == null ? '' : `<span>${total}</span>`}</button>`).join('')}</nav>`;
  if(mode==='library')return tabs+(owned.length?library(owned,catalog,cover,escape):emptyList('library','Doğrulanmış hesabınla verdiğin siparişler tamamlandığında oyunların burada görünecek.'));
  if (mode === 'waiting') return tabs + calendar.personal();
  if (mode === 'favorites') return tabs + (saved.map(g =>
    `<article class="libraryItem">
      ${cover(g)}
      <div><small>${escape(g.variants?.map(v=>v.category).join(' · ') || g.category)}</small>
      <h3>${escape(g.name)}</h3></div>
      <button class="primary" data-order="${escape(g.id)}">Talep Et ${icon('arrow')}</button>
      <button title="Favorilerden çıkar" aria-label="${escape(g.name)} favorilerden çıkar" data-remove="${escape(g.id)}">${icon('favorites')}</button>
    </article>`).join('') || emptyList(mode,'Oyun kartındaki kalbe dokunarak favorilerini buraya ekleyebilirsin.'));
  if (mode === 'orders') return tabs + (history.map(r => {
    const game = catalog.find(g => g.id === r.gameId || g.variants?.some(v => v.id === r.gameId));
    const done = r.status === 'completed';
    const isPsnKey = !done && r.category === 'PSN' && r.source !== 'itemsatis';
    const sentAt = Number(r.psnCodeSentAt || 0);
    const expired = isPsnKey && r.status === 'pending' && (!sentAt || Date.now() >= sentAt + 180000);
    const canSendCode = isPsnKey && (r.status === 'awaiting_code' || expired);
    const stateLabel = done
      ? 'Tamamlandı'
      : r.status === 'awaiting_code' && isPsnKey
        ? (r.retryRequestedAt ? 'Yeni Kod İsteniyor' : 'PSN Kodu Bekleniyor')
        : expired
          ? 'Kod Süresi Doldu · Satış onayı bekliyor'
          : 'Satış onayı bekliyor';
    const stateClass = done ? 'done' : (canSendCode ? 'retry' : '');
    const btnLabel = (r.retryRequestedAt || expired || sentAt) ? 'Tekrar Kod Gönder' : 'PSN Kodu Gönder';
    return `<article class="libraryItem purchase">
      ${cover(game)}
      <div><small>${escape(r.category)} · ${new Date(r.createdAt).toLocaleDateString('tr-TR',{dateStyle:'medium'})}</small>
      <h3>${escape(r.gameName)}</h3>${done ? reviewLabel(r.id,escape) : ""}</div>
      <div class="orderActions">
        <span class="orderState ${stateClass}">${stateLabel}</span>
        ${canSendCode ? `<button class="primary" data-retry-code="${escape(r.id)}">${btnLabel} ${icon('arrow')}</button>` : ''}
      </div>
    </article>`;
  }).join('') || emptyList(mode,'Doğrulanmış hesabınla verdiğin yeni siparişler burada görünecek.'));
  if(mode==='account')return identity + '<button data-view="profile">Profile dön</button>' + logout + remove;
  const style=styleFor(user.photoURL);
  return tabs + `<section class="playerBanner" data-tier="${prestige(owned).index}" data-sky="${style.sky}" data-frame="${style.frame}">
    <div class="playerRing">${avatar()}</div><div><strong>${escape(user.displayName||'VolatileShop üyesi')}</strong><small>${escape(user.email)}</small></div>
    <button type="button" class="accountGear" title="Hesap işlemleri" aria-label="Hesap işlemleri" data-view="account">⚙</button>
  </section>`;
}

function show(mode) {
  if (isAdmin(user)) return;
  if (!box.open || page !== mode) box.scrollTop = 0;
  box.classList.toggle('dashboard', Boolean(verified() && mode !== 'delete'));
  page = mode;
  message('');
  el('memberTitle').textContent = ({login:'Tekrar hoş geldin', signup:'Aramıza katıl', reset:'Şifreni yenile',
    account:'Hesap işlemleri', library:'Kütüphanem', waiting:'Beklediklerim', profile:'Oyuncu profilim', favorites:'Favorilerim', orders:'Siparişlerim', delete:'Hesabı sil'})[mode];
  body.innerHTML = user ? accountView(mode) : accessForm(mode);
  if (!box.open) box.showModal();
}

function loadingState() {
  body.querySelectorAll('button').forEach(button => button.disabled = true);
  message('İşlem sürüyor…');
}

async function run(task) {
  if (busy) return;
  busy = true;
  box.setAttribute('aria-busy', 'true');
  loadingState();
  const timer = setTimeout(() => {
    if (user || !busy) return;
    el('retryMember').hidden = false;
    message(task === actions.google
      ? 'Google penceresini kontrol et. Açılmadıysa beklemeyi bırakıp e-posta ile giriş yapabilirsin.'
      : 'Yanıt bekleniyor. Kayıt gerçekleşmiş olabilir. Tekrar kayıt olmadan önce e-postanı kontrol et.');
  }, 10000);
  try { message(await task() || ''); }
  catch (err) {
    const errors = {
      'auth/invalid-email':'Geçerli bir e-posta adresi yaz.',
      'auth/invalid-credential':'E-posta veya şifre hatalı. Bilgilerini kontrol et ya da şifreni yenile.',
      'auth/email-already-in-use':'Bu adresle kayıt tamamlanamadı. Giriş yapmayı veya şifreni yenilemeyi dene.',
      'auth/weak-password':'En az 12 karakterli bir şifre seç.',
      'auth/unauthorized-domain':'Giriş için volatileshop.github.io adresini kullan.',
      'auth/admin-restricted-operation':'Yeni üyelikler şu anda kapalı. Mevcut hesabınla giriş yapabilir veya mağazayla iletişime geçebilirsin.',
      'auth/operation-not-allowed':'Bu giriş yöntemi şu anda kullanılamıyor.',
      'auth/web-storage-unsupported':'Tarayıcında site verilerine izin verip tekrar dene.',
      'auth/operation-not-supported-in-this-environment':'Bu tarayıcı giriş yöntemini desteklemiyor. Chrome veya Safari ile aç.',
      'auth/too-many-requests':'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
      'auth/requires-recent-login':'Güvenlik için çıkış yapıp tekrar giriş yap.',
      'auth/popup-blocked':'Google girişi için açılır pencereye izin ver.',
      'auth/popup-closed-by-user':'Google girişi iptal edildi.',
      'auth/network-request-failed':'Bağlantını kontrol edip tekrar dene.',
      'auth/password-does-not-meet-requirements':'En az 12 karakterli bir şifre seç.'
    };
    message(errors[err.code] || 'İşlem tamamlanamadı. Bilgilerini kontrol et veya şifreni yenile.');
  } finally {
    clearTimeout(timer);
    el('retryMember').hidden = true;
    busy = false;
    box.removeAttribute('aria-busy');
    body.querySelectorAll('button:not([data-locked])').forEach(button => button.disabled = false);
  }
}

async function submit(form) {
  const values = new FormData(form);
  const email = values.get('email')?.trim();
  if (page === 'reset') {
    try { await sdk.sendPasswordResetEmail(auth,email); }
    catch (err) { if (err.code !== 'auth/user-not-found') throw err; }
    return 'Bu adres kayıtlıysa şifre yenileme bağlantısı gönderilecek.';
  }
  const password = values.get('pass');
  if (page === 'signup' && password.length < 12) return 'En az 12 karakterli bir şifre seç.';
  form.elements.pass.value = '';
  if (page === 'signup') {
    const result = await sdk.createUserWithEmailAndPassword(auth,email,password);
    try { await sdk.sendEmailVerification(result.user); }
    catch { return 'Hesap açıldı. Doğrulama bağlantısını tekrar iste.'; }
    return 'Doğrulama bağlantısını e-postana gönderdik.';
  }
  await sdk.signInWithEmailAndPassword(auth,email,password);
  return 'Giriş başarılı.';
}

async function refreshVerified() {
  const account = user;
  if (!account || isAdmin(account)) return false;
  await sdk.reload(account);
  if (auth.currentUser !== account || !account.emailVerified) return false;
  await sdk.getIdToken(account, true);
  if (auth.currentUser !== account) return false;
  listen(account);
  return true;
}

const actions = {
  async google() {
    await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider());
    return 'Google ile giriş başarılı.';
  },
  async logout() { await sdk.signOut(auth); },
  async verify() { await sdk.sendEmailVerification(user); return 'E-postanı kontrol et.'; },
  async refresh() {
    return await refreshVerified() ? 'E-posta doğrulandı.' : 'Doğrulama henüz tamamlanmadı.';
  },
  async delete() {
    if (!user || isAdmin(user) || page !== 'delete') return;
    const account = user;
    const token = await sdk.getIdTokenResult(account,true);
    if (Date.now() - Date.parse(token.authTime) > 240000) return 'Silmek için çıkış yapıp tekrar giriş yap.';
    if (account.emailVerified) await sdk.update(ref('/'), {['favorites/' + account.uid]:null, ['watchlist/' + account.uid]:null});
    await sdk.deleteUser(account);
  }
};

export function initMembers(service, getGames, render, open, openAdmin) {
  ({sdk, auth, db} = service);
  games = getGames;
  redraw = render;
  order = open;
  el('retryMember').onclick = () => {
    // Unload the pending popup listener before starting another sign-in.
    const url = new URL(location.href);
    url.searchParams.set('uyelik', 'giris');
    location.replace(url.href);
  };
  el('closeMember').onclick = () => box.close();
  box.onclose = () => {
    if (!box.open) {
      pendingOrderId = null;
      body.replaceChildren();
      message('');
    }
  };
  let checking = false;
  async function checkOnReturn() {
    if (document.hidden || busy || checking || !user || isAdmin(user) || user.emailVerified || page === 'delete') return;
    checking = true;
    try {
      if (await refreshVerified() && box.open) message('E-posta doğrulandı.');
    } catch {
      if (box.open) message('Doğrulama kontrol edilemedi. Tekrar dene.');
    } finally { checking = false; }
  }
  window.addEventListener('focus', checkOnReturn);
  document.addEventListener('visibilitychange', checkOnReturn);
  body.addEventListener('invalid', e => {
    if (e.target.name === 'pass') message(page === 'signup' ? 'En az 12 karakterli bir şifre seç.' : 'Şifreni gir.');
    if (e.target.name === 'email') message('Geçerli bir e-posta adresi gir.');
  }, true);
  bar.onclick = e => {
    if (isAdmin(user) && e.target.closest('[data-admin]')) return openAdmin();
    const button = e.target.closest('[data-view]');
    if (!button) return;
    show(button.dataset.view);
    if (busy) loadingState();
    else checkOnReturn();
  };
  body.onsubmit = e => { e.preventDefault(); run(() => submit(e.target)); };
  body.onclick = e => {
    const button = e.target.closest('button');
    if (!button || busy) return;
    const data = button.dataset;
    if(data.review)return writeReview(history.find(r=>r.id===data.review),user,sdk,db);
    if (button.hasAttribute('data-store')) {
      document.querySelector('[data-category="Tümü"]')?.click();
      box.close();
      el('gamesGrid').scrollIntoView({block:'center'});
    }
    if (data.view) {
      show(data.view);
      body.querySelector('nav [aria-pressed=true]')?.focus({preventScroll:true});
    }
    if (data.action) run(actions[data.action]);
    if (data.remove) toggleFavorite(data.remove);
    if (data.order) { box.close(); order(data.order); }
    if (data.retryCode) {
      const req = history.find(r => r.id === data.retryCode);
      if (req) {
        box.close();
        document.dispatchEvent(new CustomEvent('volatileshop-open-psn-retry', { detail: req }));
      }
    }
  };
  document.addEventListener('calendar-update', () => {
    if (verified() && box.open && page === 'waiting') show(page);
    else updateCount('waiting', calendar.followCount());
  });
  sdk.onAuthStateChanged(auth, account => {
    listen(account);
    const url = new URL(location.href);
    if (url.searchParams.get('uyelik') === 'giris') {
      url.searchParams.delete('uyelik');
      window.history.replaceState(null, '', url.href);
      if (!account) show('login');
    }
    if (!box.open) checkOnReturn();
  });
}

export const memberScope=()=>user?.uid||"guest";
export function preferences(){
  return {
    scope:memberScope(), synced:!!verified(),
    saved:new Set(Object.keys(favorites).filter(id=>favorites[id])),
    owned:new Set(collection(history).map(g=>g.gameName.trim().toLowerCase()))
  };
}

export function earned(){return verified()?achievements(collection(history)).filter(x=>x[2]).map(x=>x[0]):[];}
