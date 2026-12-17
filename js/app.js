import {initInbox,announcements} from './inbox.js?v=42';
import {initCompare} from './compare.js?v=42';
import * as reviews from './reviews.js?v=39';
import {startTrends,displayTrends,receiveTrends} from './trends.js?v=42';
import {initQuiz} from './quiz.js?v=40';
import {discover,remember} from './discover.js?v=42';
import {burst,transitionGrid,observeCards} from './motion.js?v=34';
import {setAtmosphere} from './atmosphere.js?v=33';
import { showDetails, refreshHeart } from './details.js?v=36';
import * as calendar from './calendar.js?v=42';
import { initMembers, favoriteButton, toggleFavorite } from './member.js?v=42';
import { showLatest, introFor } from './spotlight.js?v=36';
import { isAdmin, normalizeCategories, dbService, sanitizeKeyInput } from './db-service.js?v=25';
import { isSoundEnabled, setSoundEnabled, unlockAudio, playNotificationSound } from './sound.js';
import { analyzeAndOptimizeBackground } from './image-optimizer.js';

const CATEGORY_STORAGE_KEY = 'volatileshop_active_category';
const BG_CACHE_STORAGE_KEY = 'volatileshop_cached_bg_v1';

function loadInitialCategory() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('kategori');
    if (fromUrl && fromUrl.length <= 40) {
      return fromUrl;
    }
    const fromStorage = localStorage.getItem(CATEGORY_STORAGE_KEY);
    if (fromStorage && fromStorage.length <= 40) {
      return fromStorage;
    }
  } catch {
    // Sessizce varsayılana dön
  }
  return 'Tümü';
}

function persistActiveCategory(category) {
  try {
    localStorage.setItem(CATEGORY_STORAGE_KEY, category);
    const url = new URL(window.location.href);
    if (category === 'Tümü') {
      url.searchParams.delete('kategori');
    } else {
      url.searchParams.set('kategori', category);
    }
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch {
    // Sessizce geç
  }
}

// ============================================================================
// STATE
// ============================================================================
const state = {
  games: [],
  keys: [],
  requests: [],
  activeCategory: loadInitialCategory(),
  searchQuery: '',

  // Customer request modal state
  isRequestModalOpen: false,
  preselectedGameId: null,
  isKeyVerified: false,
  verifiedKeyCode: null,

  // Admin modal state
  isAdminModalOpen: false,
  adminUser: null,
  activeAdminTab: 'requests', // 'requests' | 'keys' | 'games'
  requestFilter: 'all',       // 'all' | 'pending' | 'completed'
  keyFilter: 'all',           // 'all' | 'active' | 'used'
  keySearch: '',

  // Real-time audio notification tracking
  requestsInitialized: false,
  knownRequestIds: new Set(),
  unsubRequests: null,
  unsubKeys: null,

  // Site background theme state
  siteBackground: null,
  draftBg: {
    imageUrl: '',
    focusX: 50,
    focusY: 50,
    overlayOpacity: 58,
    blurPx: 0,
    brightness: 90,
    contrast: 106,
    saturate: 108,
    aiOptimized: false
  }
};

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const els = {
  defaultCyberBg: document.getElementById('defaultCyberBg'),
  siteBackgroundLayer: document.getElementById('siteBackgroundLayer'),
  siteBackgroundImg: document.getElementById('siteBackgroundImg'),
  siteBackgroundScrim: document.getElementById('siteBackgroundScrim'),
  demoBanner: document.getElementById('demoBanner'),
  footerYear: document.getElementById('footerYear'),
  categoryTabs: document.querySelectorAll('.category-tab'),
  searchGamesInput: document.getElementById('searchGamesInput'),
  visibleGamesCount: document.getElementById('visibleGamesCount'),
  gamesLoading: document.getElementById('gamesLoading'),
  gamesGrid: document.getElementById('gamesGrid'),
  gamesEmptyState: document.getElementById('gamesEmptyState'),

  // Request Modal
  requestModal: document.getElementById('requestModal'),
  closeRequestModalBtn: document.getElementById('closeRequestModalBtn'),
  customerRequestForm: document.getElementById('customerRequestForm'),
  accessKeyInput: document.getElementById('accessKeyInput'),
  verifyKeyBtn: document.getElementById('verifyKeyBtn'),
  resetKeyBtn: document.getElementById('resetKeyBtn'),
  keyVerifyBadge: document.getElementById('keyVerifyBadge'),
  keyFeedbackText: document.getElementById('keyFeedbackText'),
  formLockBanner: document.getElementById('formLockBanner'),
  lockedFieldsContainer: document.getElementById('lockedFieldsContainer'),
  customerNote: document.getElementById('customerNote'),
  noteCount: document.getElementById('noteCount'),
  itemsatisUsernameInput: document.getElementById('itemsatisUsernameInput'),
  selectedGameSelect: document.getElementById('selectedGameSelect'),
  requestFormError: document.getElementById('requestFormError'),
  submitRequestBtn: document.getElementById('submitRequestBtn'),
  requestSuccessView: document.getElementById('requestSuccessView'),
  requestSuccessSummary: document.getElementById('requestSuccessSummary'),
  closeSuccessBtn: document.getElementById('closeSuccessBtn'),

  // Admin Modal (Hidden access - no visible button in header)
  secretAdminTrigger: document.getElementById('secretAdminTrigger'),
  adminModal: document.getElementById('adminModal'),
  closeAdminModalBtn: document.getElementById('closeAdminModalBtn'),
  adminUserEmailDisplay: document.getElementById('adminUserEmailDisplay'),
  adminAudioControls: document.getElementById('adminAudioControls'),
  toggleSoundBtn: document.getElementById('toggleSoundBtn'),
  soundStatusLabel: document.getElementById('soundStatusLabel'),
  testSoundBtn: document.getElementById('testSoundBtn'),
  adminLogoutBtn: document.getElementById('adminLogoutBtn'),

  adminLoginView: document.getElementById('adminLoginView'),
  adminLoginForm: document.getElementById('adminLoginForm'),
  adminEmailInput: document.getElementById('adminEmailInput'),
  adminPasswordInput: document.getElementById('adminPasswordInput'),
  adminLoginError: document.getElementById('adminLoginError'),
  adminLoginSubmitBtn: document.getElementById('adminLoginSubmitBtn'),

  adminDashboardView: document.getElementById('adminDashboardView'),
  adminTabBtns: document.querySelectorAll('.admin-tab-btn'),
  pendingRequestsBadge: document.getElementById('pendingRequestsBadge'),
  activeKeysBadge: document.getElementById('activeKeysBadge'),
  totalGamesBadge: document.getElementById('totalGamesBadge'),

  adminTabRequests: document.getElementById('adminTabRequests'),
  adminTabKeys: document.getElementById('adminTabKeys'),
  adminTabGames: document.getElementById('adminTabGames'),
  adminTabTheme: document.getElementById('adminTabTheme'),
  bgActiveBadge: document.getElementById('bgActiveBadge'),

  reqFilterBtns: document.querySelectorAll('.req-filter-btn'),
  requestsList: document.getElementById('requestsList'),
  requestsEmpty: document.getElementById('requestsEmpty'),

  keyBatchCountSelect: document.getElementById('keyBatchCountSelect'),
  generateKeyBtn: document.getElementById('generateKeyBtn'),
  latestGeneratedBanner: document.getElementById('latestGeneratedBanner'),
  latestGeneratedCode: document.getElementById('latestGeneratedCode'),
  copyLatestKeyBtn: document.getElementById('copyLatestKeyBtn'),
  keyFilterBtns: document.querySelectorAll('.key-filter-btn'),
  searchKeysInput: document.getElementById('searchKeysInput'),
  keysList: document.getElementById('keysList'),
  keysEmpty: document.getElementById('keysEmpty'),

  addGameForm: document.getElementById('addGameForm'),
  newGameName: document.getElementById('newGameName'),
  newGameImage: document.getElementById('newGameImage'),
  newGameCategory: document.getElementById('newGameCategory'),
  newGamePreviewImg: document.getElementById('newGamePreviewImg'),
  newGamePreviewHint: document.getElementById('newGamePreviewHint'),
  adminGamesList: document.getElementById('adminGamesList'),
  adminGamesEmpty: document.getElementById('adminGamesEmpty'),

  // Theme / Background Tab
  bgImageUrlInput: document.getElementById('bgImageUrlInput'),
  analyzeBgBtn: document.getElementById('analyzeBgBtn'),
  bgAiReportBox: document.getElementById('bgAiReportBox'),
  bgAiDimensionsBadge: document.getElementById('bgAiDimensionsBadge'),
  bgAiQualityBadge: document.getElementById('bgAiQualityBadge'),
  bgAiOrientationBadge: document.getElementById('bgAiOrientationBadge'),
  bgAiNotesList: document.getElementById('bgAiNotesList'),
  bgOverlayRange: document.getElementById('bgOverlayRange'),
  bgOverlayVal: document.getElementById('bgOverlayVal'),
  bgBlurRange: document.getElementById('bgBlurRange'),
  bgBlurVal: document.getElementById('bgBlurVal'),
  bgBrightnessRange: document.getElementById('bgBrightnessRange'),
  bgBrightnessVal: document.getElementById('bgBrightnessVal'),
  bgFocusXRange: document.getElementById('bgFocusXRange'),
  bgFocusXVal: document.getElementById('bgFocusXVal'),
  bgFocusYRange: document.getElementById('bgFocusYRange'),
  bgFocusYVal: document.getElementById('bgFocusYVal'),
  previewDesktopBgImg: document.getElementById('previewDesktopBgImg'),
  previewDesktopScrim: document.getElementById('previewDesktopScrim'),
  previewMobileBgImg: document.getElementById('previewMobileBgImg'),
  previewMobileScrim: document.getElementById('previewMobileScrim'),
  resetBgBtn: document.getElementById('resetBgBtn'),
  saveBgBtn: document.getElementById('saveBgBtn'),

  toastContainer: document.getElementById('toastContainer')
};

// ============================================================================
// UTILITIES
// ============================================================================
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url, allowInternalSvg = true) {
  const trimmed = String(url || '').trim();
  if (!trimmed || trimmed.length > 2000) return '';
  if (allowInternalSvg && trimmed.startsWith('data:image/svg+xml')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

const FALLBACK_GAME_IMG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
    <rect width="640" height="400" fill="#0d1124"/>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="24" font-weight="700">VolatileShop</text>
  </svg>`
)}`;

function getPlatformBadgeClasses(category) {
  switch (category) {
    case 'PSN':
      return 'bg-sky-500/20 text-sky-300 border-sky-400/40';
    case 'Steam':
      return 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40';
    default:
      return 'bg-purple-500/20 text-purple-300 border-purple-400/40';
  }
}

function formatDateTime(ts) {
  if (!ts) return '-';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('tr-TR');
  }
}

async function copyToClipboard(text, successMsg = 'Panoya kopyalandı!') {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    showToast(successMsg, 'success');
  } catch {
    showToast('Kopyalama başarısız oldu.', 'error');
  }
}

function showToast(message, type = 'info') {
  const palette = {
    success: 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200',
    error: 'bg-rose-950/95 border-rose-500/50 text-rose-200',
    warning: 'bg-amber-950/95 border-amber-500/50 text-amber-200',
    info: 'bg-slate-900/95 border-purple-500/50 text-slate-100'
  };

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto toast-enter px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${palette[type] || palette.info}`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

// ============================================================================
// STOREFRONT RENDERING
// ============================================================================
let categories = normalizeCategories();
let gamesReady = false;
let settingsReady = false;
const nav = document.getElementById('categoryFilterNav');
const tabTemplate = nav.firstElementChild.cloneNode(true);
const categoryList = document.getElementById('adminCategoriesList');
const categoryInput = document.getElementById('newCategoryName');

let editing = [];
const saveGame = document.getElementById('saveGame');
const cancelEdit = document.getElementById('cancelGameEdit');
const groupKey = game => game.groupId || game.id;
function gameGroups() {
  const groups = new Map();
  for (const game of state.games) {
    const id = groupKey(game);
    if (!groups.has(id)) groups.set(id, { ...game, variants: [] });
    groups.get(id).variants.push(game);
  }
  return [...groups.values()];
}

function badges(game) {
  return game.variants.map(v => `<span class="rounded-md px-2 py-0.5 text-[10px] font-bold border backdrop-blur-md break-all ${getPlatformBadgeClasses(v.category)}">${escapeHtml(v.category)}</span>`).join('');
}

function selectedCategories() {
  return [...els.newGameCategory.querySelectorAll('input:checked')].map(c => c.value);
}

function allNames() {
  return [...new Set([...categories.map(c => c.name), ...state.games.map(g => g.category)])];
}

function renderCategories() {
  const names = allNames();
  const previous = selectedCategories();
  if (gamesReady && settingsReady && !['Tümü', 'Yakında', ...names].includes(state.activeCategory)) {
    state.activeCategory = 'Tümü';
    persistActiveCategory('Tümü');
  }
  nav.replaceChildren();
  categoryList.replaceChildren();
  els.newGameCategory.replaceChildren();
  for (const name of ['Tümü', 'Yakında', ...names]) {
    const tab = tabTemplate.cloneNode(true);
    tab.dataset.category = name;
    tab.firstElementChild.textContent = name;
    if (name === 'Yakında') {
      tab.firstElementChild.insertAdjacentHTML('afterbegin', `
        <svg class="launchIcon" aria-hidden="true" width="24" height="24" viewBox="0 0 26 26">
          <path class="launchFlame" fill="#ffba68" d="M8 16Q3 16 1 25Q10 23 10 18Z"/>
          <path fill="#fffae6" d="M7 18L4 22L9 19Z"/>
          <path fill="#c6a2ff" d="M12 9Q5 7 1 14L9 15ZM17 14Q19 21 12 25L11 17Z"/>
          <path fill="#f5f8ff" fill-rule="evenodd" d="M7 13Q12 2 24 2Q24 14 13 19ZM19.5 9A2.5 2.5 0 1 0 14.5 9A2.5 2.5 0 1 0 19.5 9Z"/>
          <circle cx="17" cy="9" r="2.1" fill="#43eaff"/>
        </svg>`);
    }
    tab.lastElementChild.dataset.catCount = name;
    tab.addEventListener('click', () => {
      const changed=state.activeCategory!==name;
      state.activeCategory = name;
      persistActiveCategory(name);
      updateCategoryTabsUI();
      renderGamesGrid();
      if(changed)transitionGrid(name==='Yakında'?document.getElementById('calendar'):els.gamesGrid);
    });
    nav.append(tab);
    if (name === 'Tümü' || name === 'Yakında') continue;
    const label = document.createElement('label');
    label.className = 'flex items-center gap-2 cursor-pointer px-3 py-2 text-xs rounded-lg border border-slate-700 bg-void text-slate-200 break-all';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'accent-purple-500';
    box.value = name;
    box.checked = previous.includes(name);
    label.append(box, name);
    els.newGameCategory.append(label);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rounded-xl px-3 py-2 bg-slate-800 text-xs text-white';
    const count = state.games.filter(g => g.category === name).length;
    button.textContent = count ? `${name} · ${count} oyun` : `${name} · Sil ×`;
    button.disabled = !!count || names.length === 1 || !gamesReady || !settingsReady;
    if (button.disabled) button.textContent = count ? button.textContent : name;
    button.onclick = () => {
      if (confirm(name + ' kategorisi silinsin mi?')) saveNames(names.filter(n => n !== name));
    };
    categoryList.append(button);
  }

  els.categoryTabs = nav.querySelectorAll('button');
  updateCategoryTabsUI();
  renderGamesGrid();
}

async function saveNames(names) {
  try {
    await dbService.saveCategories(names.map(name => categories.find(c => c.name === name) || {name}));
    categoryInput.value = '';
    showToast('Kategoriler kaydedildi.', 'success');
  } catch {
    showToast('Kategori kaydedilemedi. Bağlantıyı ve yetkileri kontrol edin.', 'error');
  }
}

document.getElementById('addCategoryForm').onsubmit = e => {
  e.preventDefault();
  if (!settingsReady || !gamesReady) return showToast('Veriler henüz yüklenmedi.', 'warning');
  const name = categoryInput.value.normalize('NFC').trim().replace(/\s+/g, ' ');
  const names = allNames();
  if (!name || name.length > 40 || ['Tümü', 'Yakında', ...names].some(n => n.localeCompare(name, 'tr', {sensitivity:'accent'}) === 0)) {
    return showToast('Farklı ve geçerli bir kategori adı girin.', 'warning');
  }
  saveNames([...names, name]);
};

function updateCategoryCounts() {
  document.querySelectorAll('[data-cat-count]').forEach((el) => {
    const cat = el.dataset.catCount;
    el.textContent = String(cat === 'Yakında' ? calendar.total() : cat === 'Tümü' ? gameGroups().length : state.games.filter(g => g.category === cat).length);
  });
}

function updateCategoryTabsUI() {
  els.categoryTabs.forEach((btn) => {
    const base = 'category-tab shrink-0 lg:w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all';
    const isActive = btn.dataset.category === state.activeCategory;
    btn.setAttribute("aria-pressed", String(isActive));
    btn.className = isActive
      ? `${base} bg-gradient-to-r from-purple-600 to-sky-600 text-white shadow-md shadow-purple-500/25`
      : `${base} text-slate-400 hover:text-white hover:bg-slate-800/70`;

    const badge = btn.querySelector('.cat-count-badge');
    if (badge) {
      badge.className = isActive
        ? 'cat-count-badge px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white'
        : 'cat-count-badge px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800/90 text-slate-300';
    }
  });
}

function getFilteredGames() {
  const q = state.searchQuery.trim().toLowerCase();
  return gameGroups().filter((g) => {
    const catMatch = state.activeCategory === 'Tümü' || g.variants.some(v => v.category === state.activeCategory);
    const searchMatch = !q || g.name.toLowerCase().includes(q) || g.variants.some(v => v.category.toLowerCase().includes(q));
    return catMatch && searchMatch;
  });
}

function renderGamesGrid() {
  renderDiscovery();
  refreshHeart();
  els.gamesLoading.classList.add('hidden');
  updateCategoryCounts();
  const soon = state.activeCategory === 'Yakında';
  calendar.display(soon, state.searchQuery);
  if (soon) {
    els.gamesGrid.classList.add('hidden');
    els.gamesEmptyState.classList.add('hidden');
    return;
  }
  const filtered = getFilteredGames();
  els.visibleGamesCount.textContent = String(filtered.length);

  if (filtered.length === 0) {
    els.gamesGrid.classList.add('hidden');
    els.gamesEmptyState.classList.remove('hidden');
    return;
  }

  els.gamesEmptyState.classList.add('hidden');
  els.gamesGrid.classList.remove('hidden');

  els.gamesGrid.innerHTML = filtered
    .map((game) => {
      const safeName = escapeHtml(game.name);
      const safeImg = escapeHtml(sanitizeImageUrl(game.imageUrl) || FALLBACK_GAME_IMG);


      return `
        <article
          data-game-id="${escapeHtml(game.id)}"
          class="game-card neon-card rounded-2xl overflow-hidden flex flex-col cursor-pointer group"
        >
          <div class="relative aspect-[16/10] bg-slate-900 overflow-hidden">
            <img
              src="${safeImg}"
              alt="${safeName}"
              loading="lazy"
              data-game-cover
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-abyss via-transparent to-transparent opacity-80"></div>
            <div class="absolute top-3 left-3 right-3 flex flex-wrap gap-1 max-h-full overflow-auto">${badges(game)}</div>
            <button type="button" class="gdOpen" aria-haspopup="dialog" aria-label="${safeName} detaylarını aç"><span>Detaylar ↗</span></button>
            ${favoriteButton(game)}
          </div>

          <div class="p-4 flex-1 flex flex-col justify-between gap-4">
            <h3 class="font-display text-base sm:text-lg font-bold text-white leading-snug line-clamp-2 group-hover:text-purple-200 transition-colors">
              ${safeName}
            </h3>
            ${reviews.rating(game)}

            <button
              type="button"
              data-open-game="${escapeHtml(game.id)}"
              class="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-white neon-btn-primary flex items-center justify-center gap-2"
            >
              <span>Talep Oluştur</span>
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

// ============================================================================
// CUSTOMER REQUEST MODAL LOGIC
// ============================================================================
function populateGameSelect(preferredGameId = null) {
  if (state.games.length === 0) {
    els.selectedGameSelect.innerHTML = '<option value="">Kayıtlı oyun bulunamadı</option>';
    return;
  }

  els.selectedGameSelect.innerHTML = gameGroups().flatMap(g => g.variants)
    .map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.name)} (${escapeHtml(g.category)})</option>`)
    .join('');

  if (preferredGameId && state.games.some((g) => g.id === preferredGameId)) {
    const group = gameGroups().find(g => g.variants.some(v => v.id === preferredGameId));
    const match = group.variants.find(v => v.category === state.activeCategory);
    if (!match && group.variants.length > 1) {
      const prompt = new Option(group.name + ' — Platform seçin', '');
      prompt.disabled = true;
      els.selectedGameSelect.prepend(prompt);
      for (const v of [...group.variants].reverse()) {
        els.selectedGameSelect.insertBefore([...els.selectedGameSelect.options].find(o => o.value === v.id), prompt.nextSibling);
      }
      els.selectedGameSelect.value = '';
    } else els.selectedGameSelect.value = match?.id || preferredGameId;
  } else {
    els.selectedGameSelect.selectedIndex = 0;
  }

}

function getSelectedGameObject() {
  const id = els.selectedGameSelect.value;
  return state.games.find((g) => g.id === id) || null;
}


function setRequestFormLocked(locked) {
  state.isKeyVerified = !locked;
  els.customerNote.disabled = locked;

  if (locked) {
    els.formLockBanner.classList.remove('hidden');
    els.lockedFieldsContainer.classList.add('form-locked');
    els.lockedFieldsContainer.classList.remove('form-unlocked');
    els.itemsatisUsernameInput.disabled = true;
    els.selectedGameSelect.disabled = true;
    els.submitRequestBtn.disabled = true;

    els.accessKeyInput.readOnly = false;
    els.accessKeyInput.classList.remove('border-emerald-500/60', 'text-emerald-300');
    els.verifyKeyBtn.classList.remove('hidden');
    els.resetKeyBtn.classList.add('hidden');
  } else {
    els.formLockBanner.classList.add('hidden');
    els.lockedFieldsContainer.classList.remove('form-locked');
    els.lockedFieldsContainer.classList.add('form-unlocked');
    els.itemsatisUsernameInput.disabled = false;
    els.selectedGameSelect.disabled = false;
    els.submitRequestBtn.disabled = false;

    els.accessKeyInput.readOnly = true;
    els.accessKeyInput.classList.add('border-emerald-500/60', 'text-emerald-300');
    els.verifyKeyBtn.classList.add('hidden');
    els.resetKeyBtn.classList.remove('hidden');
  }
}

function resetRequestModalState(preferredGameId = null) {
  state.verifiedKeyCode = null;
  state.preselectedGameId = preferredGameId;

  els.customerRequestForm.classList.remove('hidden');
  els.requestSuccessView.classList.add('hidden');
  els.requestFormError.classList.add('hidden');
  els.requestFormError.textContent = '';

  els.accessKeyInput.value = '';
  els.itemsatisUsernameInput.value = '';
  els.customerNote.value = '';
  els.noteCount.textContent = '0/200';
  els.keyVerifyBadge.classList.add('hidden');
  els.keyFeedbackText.textContent = 'Geçerli ve kullanılmamış bir Key doğrulanmadan aşağıdaki alanlar kilitli kalır.';
  els.keyFeedbackText.className = 'text-xs text-slate-400';

  populateGameSelect(preferredGameId);
  setRequestFormLocked(true);
}

function openRequestModal(gameId = null) {
  if (state.games.length === 0) {
    showToast('Vitrinde seçilecek oyun bulunmuyor.', 'warning');
    return;
  }
  resetRequestModalState(gameId);
  state.isRequestModalOpen = true;
  els.requestModal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  setTimeout(() => els.accessKeyInput.focus(), 60);
}

function closeRequestModal() {
  els.requestSuccessSummary.replaceChildren();
  state.isRequestModalOpen = false;
  els.requestModal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

async function handleVerifyKey() {
  const raw = els.accessKeyInput.value;
  const code = sanitizeKeyInput(raw);
  els.accessKeyInput.value = code;

  if (!code) {
    els.keyFeedbackText.textContent = 'Lütfen bir erişim anahtarı girin.';
    els.keyFeedbackText.className = 'text-xs text-rose-400 font-medium';
    return;
  }

  els.verifyKeyBtn.disabled = true;
  els.verifyKeyBtn.innerHTML = '<span>Kontrol...</span>';

  try {
    const result = await dbService.verifyAccessKey(code);
    if (!result.valid) {
      els.keyVerifyBadge.textContent = 'Geçersiz';
      els.keyVerifyBadge.className = 'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40';
      els.keyVerifyBadge.classList.remove('hidden');
      els.keyFeedbackText.textContent = result.reason || 'Anahtar doğrulanamadı.';
      els.keyFeedbackText.className = 'text-xs text-rose-400 font-medium';
      setRequestFormLocked(true);
      return;
    }

    state.verifiedKeyCode = code;
    els.keyVerifyBadge.textContent = 'Doğrulandı ✓';
    els.keyVerifyBadge.className = 'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40';
    els.keyVerifyBadge.classList.remove('hidden');
    els.keyFeedbackText.textContent = 'Anahtar doğrulandı! Bilgilerinizi doldurup talebi gönderebilirsiniz.';
    els.keyFeedbackText.className = 'text-xs text-emerald-400 font-medium';
    setRequestFormLocked(false);
    setTimeout(() => els.itemsatisUsernameInput.focus(), 50);
  } catch (err) {
    console.error('Key doğrulama hatası:', err);
    els.keyFeedbackText.textContent = 'Anahtar kontrol edilirken bir bağlantı hatası oluştu.';
    els.keyFeedbackText.className = 'text-xs text-rose-400 font-medium';
  } finally {
    els.verifyKeyBtn.disabled = false;
    els.verifyKeyBtn.innerHTML = '<span>Doğrula</span>';
  }
}

async function handleCustomerRequestSubmit(e) {
  e.preventDefault();
  els.requestFormError.classList.add('hidden');

  if (!state.isKeyVerified || !state.verifiedKeyCode) {
    els.requestFormError.textContent = 'Lütfen önce geçerli bir Erişim Anahtarı doğrulayın.';
    els.requestFormError.classList.remove('hidden');
    return;
  }

  const itemsatisUsername = els.itemsatisUsernameInput.value.trim();
  const game = getSelectedGameObject();

  if (!itemsatisUsername) {
    els.requestFormError.textContent = 'İtemSatış kullanıcı adı alanı zorunludur.';
    els.requestFormError.classList.remove('hidden');
    els.itemsatisUsernameInput.focus();
    return;
  }

  if (!game) {
    els.requestFormError.textContent = 'Lütfen geçerli bir oyun seçin.';
    els.requestFormError.classList.remove('hidden');
    return;
  }


  els.submitRequestBtn.disabled = true;
  els.submitRequestBtn.innerHTML = '<span>Gönderiliyor...</span>';

  try {
    const saved = await dbService.submitCustomerRequest({
      keyCode: state.verifiedKeyCode,
      itemsatisUsername,
      customerNote: els.customerNote.value,
      game,
    });

    els.customerRequestForm.classList.add('hidden');
    els.requestSuccessView.classList.remove('hidden');
    requestAnimationFrame(()=>burst(els.requestSuccessView.firstElementChild));
    const isShopEntry = saved.category === 'PSN';
    els.requestSuccessSummary.innerHTML = `
      <div class="rounded-xl bg-sky-500/10 p-4 text-center space-y-2">
        <strong class="text-sky-300">VolatileShop sipariş kodu</strong>
        ${isShopEntry ? `
          <p id="shopHint">Yalnızca VolatileShop’un İtemSatış sohbetinden gönderdiği kodu girin. PlayStation giriş kodunuzu paylaşmayın.</p>
          <form id="shopEntry" autocomplete="off" class="flex flex-wrap justify-center gap-2">
            <input aria-label="6 haneli VolatileShop sipariş kodu" aria-describedby="shopHint" type="text"
              inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required placeholder="••••••"
              class="w-40 rounded-xl bg-void border border-sky-400/40 py-2 text-center text-xl tracking-widest text-white">
            <button type="submit" class="rounded-xl px-4 py-2 neon-btn-primary text-white font-semibold">Doğrula</button>
          </form>
          <p id="shopResult" role="status" class="font-semibold text-sky-300"></p>
        ` : `<div class="font-mono-code text-2xl text-white tracking-widest" id="receiptCode">${saved.receipt}</div>
          <p>Bu kodu yalnızca İtemSatış sipariş sohbetinden mağazaya iletin. Hesap giriş kodu paylaşmayın.</p>`}
        <p id="receiptClock"></p>
      </div>
      <div class="flex justify-between gap-2"><span class="text-slate-400">İtemSatış Adı:</span><span class="font-semibold text-white">${escapeHtml(saved.itemsatisUsername)}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-400">Oyun:</span><span class="font-semibold text-white">${escapeHtml(saved.gameName)} (${escapeHtml(saved.category)})</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-400">Kullanılan Key:</span><span class="font-mono-code font-semibold text-emerald-300">${escapeHtml(saved.key)}</span></div>
    `;
    const clock = document.getElementById('receiptClock');
    const form = document.getElementById('shopEntry');
    const result = document.getElementById('shopResult');
    let matched = false;
    const remaining = () => saved.createdAt + 180000 - Date.now() - (dbService.offset || 0);
    if (form) {
      const field = form.querySelector('input');
      const submit = form.querySelector('button');
      field.focus();
      form.onsubmit = async event => {
        event.preventDefault();
        if (matched || submit.disabled || remaining() <= 0) return;
        // Only the locally generated store receipt is accepted. No input leaves this form.
        const ok = field.value === saved.receipt;
        field.value = '';
        if (!ok) {
          result.textContent = 'Kod eşleşmedi. Mağazanın gönderdiği kodu kontrol edin.';
          field.focus();
          return;
        }
        submit.disabled = true;
        result.textContent = 'Kaydediliyor…';
        try {
          await dbService.markShopMatch(saved.id);
          matched = true;
          form.remove();
          clock.textContent = '';
          result.textContent = '✓ Mağaza sipariş kodu eşleşti.';
        } catch {
          submit.disabled = false;
          result.textContent = 'Sonuç kaydedilemedi. Mağazayla iletişime geçin.';
        }
      };
    }
    function tick() {
      if (!clock.isConnected || matched) return;
      const seconds = Math.ceil(remaining() / 1000);
      if (seconds <= 0) {
        if (form) {
          form.reset();
          form.remove();
          result.textContent = 'Süre doldu';
        } else document.getElementById('receiptCode').textContent = 'Süre doldu';
        clock.textContent = 'Siparişiniz kayıtlı. Mağazayla iletişime geçin.';
        return;
      }
      clock.textContent = 'Kalan süre ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      setTimeout(tick, 500);
    }
    tick();
    showToast('Sipariş talebiniz başarıyla gönderildi!', 'success');
  } catch (err) {
    console.error('Talep gönderme hatası:', err);
    els.requestFormError.textContent = err.message || 'Talep kaydedilirken bir hata oluştu. Lütfen anahtarınızı tekrar kontrol edin.';
    els.requestFormError.classList.remove('hidden');
    els.submitRequestBtn.disabled = false;
  } finally {
    els.submitRequestBtn.innerHTML = '<span>Talebi Gönder</span>';
  }
}

// ============================================================================
// ADMIN PANEL LOGIC
// ============================================================================
function updateSoundToggleUI() {
  const enabled = isSoundEnabled();
  if (enabled) {
    els.toggleSoundBtn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25';
    els.soundStatusLabel.textContent = 'Ses Açık';
  } else {
    els.toggleSoundBtn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors bg-slate-800 text-slate-400 border-slate-700 hover:text-white';
    els.soundStatusLabel.textContent = 'Ses Kapalı';
  }
}

function openAdminModal() {
  unlockAudio();
  state.isAdminModalOpen = true;
  els.adminModal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  updateSoundToggleUI();
}

function closeAdminModal() {
  state.isAdminModalOpen = false;
  els.adminModal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function switchAdminTab(tabName) {
  document.getElementById("adminReviews").hidden=tabName!=="reviews";
  document.getElementById('adminNews').hidden=tabName!=='announcements';
  state.activeAdminTab = tabName;
  els.adminTabBtns.forEach((btn) => {
    const active = btn.dataset.adminTab === tabName;
    btn.classList.toggle('border-purple-400', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('border-transparent', !active);
    btn.classList.toggle('text-slate-400', !active);
    btn.classList.toggle('hover:text-slate-200', !active);
  });

  els.adminTabRequests.classList.toggle('hidden', tabName !== 'requests');
  els.adminTabKeys.classList.toggle('hidden', tabName !== 'keys');
  els.adminTabGames.classList.toggle('hidden', tabName !== 'games');
  calendar.admin(tabName === 'calendar');
  els.adminTabTheme.classList.toggle('hidden', tabName !== 'theme');
}

// ============================================================================
// SITE BACKGROUND & AI THEME OPTIMIZER
// ============================================================================
function buildBgFilterCss(cfg) {
  const blur = Number(cfg.blurPx || 0);
  const brightness = Number(cfg.brightness ?? 92);
  const contrast = Number(cfg.contrast ?? 105);
  const saturate = Number(cfg.saturate ?? 105);
  return `blur(${blur}px) brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
}

function applySiteBackground(bg) {
  const safeUrl = bg ? sanitizeImageUrl(bg.imageUrl, false) : '';
  state.siteBackground = safeUrl ? { ...bg, imageUrl: safeUrl } : null;
  setAtmosphere(state.siteBackground);

  try {
    if (state.siteBackground) {
      localStorage.setItem(BG_CACHE_STORAGE_KEY, JSON.stringify(state.siteBackground));
    } else {
      localStorage.removeItem(BG_CACHE_STORAGE_KEY);
    }
  } catch {
    // Sessizce geç
  }

  if (!state.siteBackground) {
    els.siteBackgroundImg.style.opacity = '0';
    els.siteBackgroundLayer.classList.add('hidden');
    els.siteBackgroundImg.removeAttribute('src');
    if (els.defaultCyberBg) {
      els.defaultCyberBg.classList.remove('opacity-0');
      els.defaultCyberBg.classList.add('opacity-100');
    }
    els.bgActiveBadge.classList.add('hidden');
    return;
  }

  if (els.defaultCyberBg) {
    els.defaultCyberBg.classList.remove('opacity-100');
    els.defaultCyberBg.classList.add('opacity-0');
  }

  els.siteBackgroundImg.style.objectPosition = `${state.siteBackground.focusX ?? 50}% ${state.siteBackground.focusY ?? 50}%`;
  els.siteBackgroundImg.style.filter = buildBgFilterCss(state.siteBackground);
  els.siteBackgroundScrim.style.opacity = String(Number(state.siteBackground.overlayOpacity ?? 58) / 100);
  els.siteBackgroundLayer.classList.remove('hidden');

  if (els.siteBackgroundImg.src !== safeUrl) {
    els.siteBackgroundImg.style.opacity = '0';
    const reveal = () => {
      els.siteBackgroundImg.style.opacity = '1';
    };
    els.siteBackgroundImg.addEventListener('load', reveal, { once: true });
    els.siteBackgroundImg.src = safeUrl;
    if (els.siteBackgroundImg.complete && els.siteBackgroundImg.naturalWidth > 0) {
      requestAnimationFrame(reveal);
    }
  } else {
    els.siteBackgroundImg.style.opacity = '1';
  }

  els.bgActiveBadge.classList.remove('hidden');
}

function syncThemeControlsFromDraft() {
  const d = state.draftBg;
  els.bgImageUrlInput.value = d.imageUrl || '';
  els.bgOverlayRange.value = String(d.overlayOpacity ?? 58);
  els.bgOverlayVal.textContent = `${d.overlayOpacity ?? 58}%`;
  els.bgBlurRange.value = String(d.blurPx ?? 0);
  els.bgBlurVal.textContent = `${d.blurPx ?? 0}px`;
  els.bgBrightnessRange.value = String(d.brightness ?? 90);
  els.bgBrightnessVal.textContent = `${d.brightness ?? 90}%`;
  els.bgFocusXRange.value = String(d.focusX ?? 50);
  els.bgFocusXVal.textContent = `${d.focusX ?? 50}%`;
  els.bgFocusYRange.value = String(d.focusY ?? 50);
  els.bgFocusYVal.textContent = `${d.focusY ?? 50}%`;
  updateThemePreviewUI();
}

function updateThemePreviewUI() {
  const d = state.draftBg;
  const safeUrl = sanitizeImageUrl(d.imageUrl);
  const filterCss = buildBgFilterCss(d);
  const posCss = `${d.focusX ?? 50}% ${d.focusY ?? 50}%`;
  const scrimOpacity = String(Number(d.overlayOpacity ?? 58) / 100);

  [els.previewDesktopBgImg, els.previewMobileBgImg].forEach((img) => {
    if (safeUrl) {
      img.src = safeUrl;
      img.classList.remove('hidden');
      img.style.filter = filterCss;
      img.style.objectPosition = posCss;
    } else {
      img.classList.add('hidden');
      img.removeAttribute('src');
    }
  });

  els.previewDesktopScrim.style.opacity = scrimOpacity;
  els.previewMobileScrim.style.opacity = scrimOpacity;
}

const introField = id => document.getElementById('intro'+id);
for(const [id,values] of Object.entries(window.shopIntro?.types || {})) {
  introField('Mode').add(new Option(values[2],id));
}
async function readIntro(url) {
  const mode=introField('Mode').value;
  const name=state.games.find(g=>g.imageUrl===url)?.name;
  const result=await window.shopIntro.analyze(url,name,mode);
  return {...result,mode,enabled:introField('On').checked,duration:Number(introField('Time').value),power:Number(introField('Power').value)};
}
introField('Preview').onclick=async()=>{
  const url=sanitizeImageUrl(els.bgImageUrlInput.value.trim(),false);
  if(!url) return showToast('Önce bir arka plan adresi gir.','warning');
  const intro=await readIntro(url);
  introField('Result').textContent=window.shopIntro.types[intro.scene]?.[2] || 'Yörünge';
  window.shopIntro.play({imageUrl:url,intro},true);
};
function syncAdminThemeTab() {
  const intro=state.siteBackground?.intro || {};
  introField('On').checked=intro.enabled!==false;
  introField('Mode').value=intro.mode||'auto';
  introField('Time').value=intro.duration||2200;
  introField('Power').value=intro.power||1;
  introField('Result').textContent='';
  if (state.siteBackground) {
    state.draftBg = { ...state.siteBackground };
  } else {
    state.draftBg = {
      imageUrl: '',
      focusX: 50,
      focusY: 50,
      overlayOpacity: 58,
      blurPx: 0,
      brightness: 90,
      contrast: 106,
      saturate: 108,
      aiOptimized: false
    };
    els.bgAiReportBox.classList.add('hidden');
  }
  syncThemeControlsFromDraft();
}

async function handleAnalyzeBackground(showSuccessToast = true) {
  const rawUrl = els.bgImageUrlInput.value.trim();
  const safeUrl = sanitizeImageUrl(rawUrl, false);

  if (!safeUrl) {
    showToast('Lütfen geçerli bir http:// veya https:// görsel URL girin.', 'error');
    return null;
  }

  els.analyzeBgBtn.disabled = true;
  els.analyzeBgBtn.innerHTML = '<span>Analiz Ediliyor...</span>';

  try {
    const report = await analyzeAndOptimizeBackground(safeUrl);
    state.draftBg = { ...report.settings };
    syncThemeControlsFromDraft();

    els.bgAiDimensionsBadge.textContent = `${report.width} × ${report.height}`;
    els.bgAiQualityBadge.textContent = report.qualityLabel;
    els.bgAiOrientationBadge.textContent = report.orientationLabel;
    els.bgAiNotesList.innerHTML = report.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('');
    els.bgAiReportBox.classList.remove('hidden');

    if (showSuccessToast) {
      showToast('Görsel analiz edildi ve tüm platformlar için optimize edildi!', 'success');
    }
    return report;
  } catch (err) {
    console.error('Görsel analiz hatası:', err);
    showToast('Görsel URL üzerinden yüklenemedi. Lütfen bağlantıyı kontrol edin.', 'error');
    return null;
  } finally {
    els.analyzeBgBtn.disabled = false;
    els.analyzeBgBtn.innerHTML = `
      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
      <span>Akıllı Optimize Et</span>
    `;
  }
}

async function handleSaveBackground() {
  const rawUrl = els.bgImageUrlInput.value.trim();
  const safeUrl = sanitizeImageUrl(rawUrl, false);
  if (!safeUrl) {
    showToast('Lütfen geçerli bir arka plan görseli URL girin.', 'error');
    return;
  }

  // Eğer kullanıcı doğrudan URL yapıştırıp Optimize Et'e basmadan Kaydet'e bastıysa otomatik analiz et
  if (!state.draftBg.aiOptimized || state.draftBg.imageUrl !== safeUrl) {
    await handleAnalyzeBackground(false);
  }

  els.saveBgBtn.disabled = true;
  els.saveBgBtn.textContent = 'Yayınlanıyor...';

  try {
    const saved = await dbService.saveSiteBackground({
      intro: await readIntro(safeUrl),
      ...state.draftBg,
      imageUrl: safeUrl
    });
    applySiteBackground(saved);
    showToast('Site arka planı tüm platformlar için optimize edilip yayınlandı!', 'success');
  } catch (err) {
    console.error('Arka plan kaydedilemedi:', err);
    showToast('Arka plan kaydedilirken yetki veya bağlantı hatası oluştu.', 'error');
  } finally {
    els.saveBgBtn.disabled = false;
    els.saveBgBtn.textContent = 'Arka Planı Yayınla';
  }
}

async function handleResetBackground() {
  if (!confirm('Site arka planını varsayılan siber temaya döndürmek istiyor musunuz?')) return;
  try {
    await dbService.resetSiteBackground();
    applySiteBackground(null);
    syncAdminThemeTab();
    showToast('Varsayılan VolatileShop teması geri yüklendi.', 'info');
  } catch (err) {
    console.error('Tema sıfırlama hatası:', err);
    showToast('Tema sıfırlanırken hata oluştu.', 'error');
  }
}

function updateFilterPills(buttons, activeValue, attrName) {
  buttons.forEach((btn) => {
    const active = btn.dataset[attrName] === activeValue;
    btn.className = active
      ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 text-white shadow-sm'
      : 'px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white';
    // Preserve marker class
    if (attrName === 'reqFilter') btn.classList.add('req-filter-btn');
    if (attrName === 'keyFilter') btn.classList.add('key-filter-btn');
  });
}

setInterval(() => {
  if (!state.adminUser) return;
  for (const card of els.requestsList.querySelectorAll('[data-shop-expiry]')) {
    if (Date.now() + (dbService.offset || 0) >= Number(card.dataset.shopExpiry)) {
      card.textContent = 'Sipariş kodunun süresi doldu.';
      delete card.dataset.shopExpiry;
    }
  }
}, 1000);

function renderAdminRequests() {
  const pendingCount = state.requests.filter((r) => r.status !== 'completed').length;
  els.pendingRequestsBadge.textContent = String(pendingCount);

  updateFilterPills(els.reqFilterBtns, state.requestFilter, 'reqFilter');

  const filtered = state.requests.filter((r) => {
    if (state.requestFilter === 'pending') return r.status !== 'completed';
    if (state.requestFilter === 'completed') return r.status === 'completed';
    return true;
  });

  if (filtered.length === 0) {
    els.requestsList.innerHTML = '';
    els.requestsEmpty.classList.remove('hidden');
    return;
  }

  els.requestsEmpty.classList.add('hidden');
  els.requestsList.innerHTML = filtered
    .map((req) => {
      const isDone = req.status === 'completed';
      const statusBadge = isDone
        ? '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">Tamamlandı</span>'
        : '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/35">Bekliyor</span>';
      const platformBadge = getPlatformBadgeClasses(req.category);

      return `
        <div class="p-4 rounded-2xl bg-panel/90 border ${isDone ? 'border-emerald-500/25 opacity-80' : 'border-purple-500/35'} flex flex-col justify-between gap-3.5">
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                ${statusBadge}
                <span class="px-2 py-0.5 rounded-md text-[11px] font-bold border ${platformBadge}">${escapeHtml(req.category)}</span>
              </div>
              <span class="text-[11px] text-slate-400">${escapeHtml(formatDateTime(req.createdAt))}</span>
            </div>

            <div>
              <p class="text-[11px] uppercase tracking-wider text-slate-400">Seçilen Oyun</p>
              <p class="font-display text-base font-bold text-white">${escapeHtml(req.gameName)}</p>
            </div>

            ${req.customerNote ? `
              <div class="rounded-xl bg-sky-500/10 px-3 py-2.5">
                <p class="text-xs font-semibold text-sky-300">Müşteri Notu</p>
                <p class="mt-1 text-sm text-slate-200 break-words" style="overflow-wrap:anywhere">${escapeHtml(req.customerNote)}</p>
              </div>` : ''}

            <!-- Copyable Fields -->
            <div class="space-y-2 text-xs">
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-void border border-slate-800">
                <div class="min-w-0">
                  <span class="text-[10px] uppercase text-slate-400 block">İtemSatış Kullanıcı Adı</span>
                  <span class="font-semibold text-white truncate block">${escapeHtml(req.itemsatisUsername)}</span>
                </div>
                <button type="button" data-copy="${escapeHtml(req.itemsatisUsername)}" class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-purple-600/40 text-slate-200 border border-slate-700 transition-colors">
                  Kopyala
                </button>
              </div>

              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-void border border-slate-800">
                <div class="min-w-0">
                  <span class="text-[10px] uppercase text-slate-400 block">Kullanılan Key</span>
                  <span class="font-mono-code font-semibold text-purple-300 truncate block">${escapeHtml(req.key)}</span>
                </div>
                <button type="button" data-copy="${escapeHtml(req.key)}" class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-purple-600/40 text-slate-200 border border-slate-700 transition-colors">
                  Kopyala
                </button>
              </div>
              ${!req.receipt ? '' : req.confirmedCode ? '<p class="text-emerald-300">✓ Sipariş doğrulandı</p>' :
                req.category === 'PSN' ? (req.shopMatched
                  ? '<p class="text-emerald-300">✓ Mağaza kodu müşterinin cihazında eşleşti</p>'
                  : Date.now() + (dbService.offset || 0) >= req.createdAt + 180000
                    ? '<p class="text-slate-400">Sipariş kodunun süresi doldu.</p>'
                    : `<div class="rounded-xl bg-sky-500/10 p-3 text-sky-300" data-shop-expiry="${Number(req.createdAt) + 180000}">
                        İtemSatış üzerinden müşteriye iletilecek mağaza kodu
                        <strong class="block text-lg tracking-widest">${escapeHtml(req.receipt)}</strong>
                      </div>`) :
                `<form data-receipt="${escapeHtml(req.id)}" class="flex gap-2 items-center">
                  <input aria-label="VolatileShop sipariş kodu" placeholder="Sipariş kodu" inputmode="numeric" required pattern="[0-9]{6}" maxlength="6" class="bg-void rounded-xl p-2 min-w-0 flex-1 text-white">
                  <button class="neon-btn-primary rounded-xl px-3 py-2 text-white">Doğrula</button>
                </form>`}


            </div>
          </div>

          <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
            <button
              type="button"
              data-toggle-req="${escapeHtml(req.id)}"
              data-next-status="${isDone ? 'pending' : 'completed'}"
              class="flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                isDone
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'
              }"
            >
              ${isDone ? 'Bekliyora Al' : '✓ Tamamlandı İşaretle'}
            </button>
            <button
              type="button"
              data-delete-req="${escapeHtml(req.id)}"
              class="py-2 px-3 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors"
            >
              Sil
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderAdminKeys() {
  const activeCount = state.keys.filter((k) => !k.used).length;
  els.activeKeysBadge.textContent = String(activeCount);

  updateFilterPills(els.keyFilterBtns, state.keyFilter, 'keyFilter');

  const reqById = new Map(state.requests.map((r) => [r.id, r]));
  const resolveUsedBy = (k) => (k.requestId && reqById.get(k.requestId)?.itemsatisUsername) || k.usedBy || '';

  const q = state.keySearch.trim().toLowerCase();
  const filtered = state.keys.filter((k) => {
    if (state.keyFilter === 'active' && k.used) return false;
    if (state.keyFilter === 'used' && !k.used) return false;
    if (q) {
      const codeMatch = k.code.toLowerCase().includes(q);
      const userMatch = resolveUsedBy(k).toLowerCase().includes(q);
      return codeMatch || userMatch;
    }
    return true;
  });

  if (filtered.length === 0) {
    els.keysList.innerHTML = '';
    els.keysEmpty.classList.remove('hidden');
    return;
  }

  els.keysEmpty.classList.add('hidden');
  els.keysList.innerHTML = filtered
    .map((k) => {
      const isUsed = Boolean(k.used);
      const usedByName = resolveUsedBy(k);
      return `
        <div class="p-3.5 rounded-xl bg-panel/90 border ${isUsed ? 'border-slate-800 opacity-75' : 'border-sky-500/30'} flex flex-col justify-between gap-2.5">
          <div class="flex items-center justify-between gap-2">
            <code class="font-mono-code text-sm font-bold ${isUsed ? 'text-slate-400 line-through' : 'text-sky-300'}">${escapeHtml(k.code)}</code>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              isUsed
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
            }">
              ${isUsed ? 'Kullanıldı' : 'Aktif'}
            </span>
          </div>

          <div class="text-[11px] text-slate-400 space-y-0.5">
            <div>Oluşturma: ${escapeHtml(formatDateTime(k.createdAt))}</div>
            ${isUsed ? `<div>Kullanan: <strong class="text-slate-200">${escapeHtml(usedByName || '-')}</strong></div>` : ''}
            ${isUsed && k.usedAt ? `<div>Kullanım: ${escapeHtml(formatDateTime(k.usedAt))}</div>` : ''}
          </div>

          <div class="flex items-center gap-2 pt-1">
            <button type="button" data-copy="${escapeHtml(k.code)}" class="flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700">
              Kopyala
            </button>
            <button type="button" data-delete-key="${escapeHtml(k.code)}" class="py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30">
              Sil
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderAdminGames() {
  els.totalGamesBadge.textContent = String(gameGroups().length);

  if (state.games.length === 0) {
    els.adminGamesList.innerHTML = '';
    els.adminGamesEmpty.classList.remove('hidden');
    return;
  }

  els.adminGamesEmpty.classList.add('hidden');
  els.adminGamesList.innerHTML = gameGroups()
    .map((g) => {
      const safeImg = escapeHtml(sanitizeImageUrl(g.imageUrl) || FALLBACK_GAME_IMG);

      return `
        <div class="p-3 rounded-xl bg-panel/90 border border-slate-800 flex flex-col justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <img
              src="${safeImg}"
              alt="${escapeHtml(g.name)}"
              data-game-cover
              class="w-16 h-11 rounded-lg object-cover border border-slate-700 shrink-0"
            />
            <div class="min-w-0">
              <p class="font-semibold text-sm text-white break-words line-clamp-2">${escapeHtml(g.name)}</p>
              <div class="flex flex-wrap gap-1 mt-1">${badges(g)}</div>
            </div>
          </div>
          <div class="flex justify-end gap-1.5">
            <button type="button" data-edit-game="${escapeHtml(g.id)}"
            class="py-1.5 px-2 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30">Düzenle</button>
            <button
            type="button"
            data-delete-game="${escapeHtml(g.id)}"
            class="shrink-0 py-1.5 px-3 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30"
          >
            Sil
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

let stopTrends;
function detachAdminSubscriptions() {
  stopTrends?.();stopTrends=null;
  if (state.unsubRequests) {
    state.unsubRequests();
    state.unsubRequests = null;
  }
  if (state.unsubKeys) {
    state.unsubKeys();
    state.unsubKeys = null;
  }
  state.requestsInitialized = false;
  state.knownRequestIds.clear();
  state.requests = [];
  state.keys = [];
}

function attachAdminSubscriptions() {
  detachAdminSubscriptions();
  if(dbService.isLive)stopTrends=startTrends(dbService,state,gameGroups);

  state.unsubRequests = dbService.subscribeAdminRequests(
    (requests) => {
      if (!state.requestsInitialized) {
        requests.forEach((r) => state.knownRequestIds.add(r.id));
        state.requestsInitialized = true;
      } else {
        const newlyAdded = requests.filter((r) => !state.knownRequestIds.has(r.id));
        requests.forEach((r) => state.knownRequestIds.add(r.id));

        if (newlyAdded.length > 0 && state.isAdminModalOpen && state.adminUser) {
          playNotificationSound();
          const latest = newlyAdded[0];
          showToast(
            `Yeni talep geldi: ${latest.itemsatisUsername} — ${latest.gameName}`,
            'info'
          );
        }
      }

      state.requests = requests;
      document.dispatchEvent(new Event("trend-orders"));
      renderAdminRequests();
      renderAdminKeys();
    },
    (err) => {
      console.error('Talepler dinlenemedi:', err);
      showToast('Talepler yüklenirken yetki veya ağ hatası oluştu.', 'error');
    }
  );

  state.unsubKeys = dbService.subscribeAdminKeys(
    (keys) => {
      state.keys = keys;
      renderAdminKeys();
    },
    (err) => {
      console.error('Keyler dinlenemedi:', err);
      showToast('Erişim anahtarları yüklenirken hata oluştu.', 'error');
    }
  );
}

function handleAdminAuthChange(user) {
  reviews.manage(dbService,user,gameGroups,showToast);
  state.adminUser = user || null;

  if (user) {
    const displayUser = (user.email || 'Yönetici').replace('@volatileshop.app', '');
    els.adminUserEmailDisplay.textContent = `Yetkili: ${displayUser}`;
    els.adminAudioControls.classList.remove('hidden');
    els.adminAudioControls.classList.add('flex');
    els.adminLogoutBtn.classList.remove('hidden');

    els.adminLoginView.classList.add('hidden');
    els.adminDashboardView.classList.remove('hidden');
    els.adminLoginError.classList.add('hidden');

    switchAdminTab(state.activeAdminTab);
    attachAdminSubscriptions();
    renderAdminGames();
  } else {
    els.adminUserEmailDisplay.textContent = 'Yetkili Girişi Gerekli';
    els.adminAudioControls.classList.add('hidden');
    els.adminAudioControls.classList.remove('flex');
    els.adminLogoutBtn.classList.add('hidden');

    els.adminLoginView.classList.remove('hidden');
    els.adminDashboardView.classList.add('hidden');
    detachAdminSubscriptions();
    els.requestsList.replaceChildren();
    els.keysList.replaceChildren();
  }
}

async function handleAdminLoginSubmit(e) {
  e.preventDefault();
  unlockAudio();
  els.adminLoginError.classList.add('hidden');

  const email = els.adminEmailInput.value.trim();
  const password = els.adminPasswordInput.value;

  els.adminLoginSubmitBtn.disabled = true;
  els.adminLoginSubmitBtn.textContent = 'Giriş Yapılıyor...';

  try {
    await dbService.signInAdmin(email, password);
    els.adminPasswordInput.value = '';
    showToast('Admin paneline giriş yapıldı.', 'success');
  } catch (err) {
    console.error('Admin giriş hatası:', err);
    let msg = 'Giriş yapılamadı. E-posta ve şifrenizi kontrol edin.';
    if (err.code === 'auth/too-many-requests') {
      msg = 'Çok fazla hatalı deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
    }
    els.adminLoginError.textContent = msg;
    els.adminLoginError.classList.remove('hidden');
  } finally {
    els.adminLoginSubmitBtn.disabled = false;
    els.adminLoginSubmitBtn.textContent = 'Giriş Yap';
  }
}

async function handleGenerateKeys() {
  const count = Number(els.keyBatchCountSelect.value) || 1;
  els.generateKeyBtn.disabled = true;

  try {
    const created = await dbService.createKeys(count);
    const copyText = created.join('\n');
    await copyToClipboard(
      copyText,
      count === 1
        ? `Key üretildi ve kopyalandı: ${created[0]}`
        : `${count} adet key üretildi ve panoya kopyalandı!`
    );
    els.latestGeneratedCode.textContent = created.length === 1 ? created[0] : `${created[0]} (+${created.length - 1} adet)`;
    els.latestGeneratedBanner.dataset.copyValue = copyText;
    els.latestGeneratedBanner.classList.remove('hidden');
  } catch (err) {
    console.error('Key üretme hatası:', err);
    showToast('Key üretilirken bir hata oluştu.', 'error');
  } finally {
    els.generateKeyBtn.disabled = false;
  }
}

function fillGameForm(group = null) {
  editing = group?.variants || [];
  els.addGameForm.reset();
  document.getElementById('gameFormTitle').textContent = group ? 'Oyunu Düzenle' : 'Vitrine Yeni Oyun Ekle';
  cancelEdit.classList.toggle('hidden', !group);
  saveGame.textContent = group ? 'Değişiklikleri Kaydet' : '+ Oyunu Ekle';
  for (const box of els.newGameCategory.querySelectorAll('input')) {
    box.checked = editing.some(v => v.category === box.value);
  }
  document.getElementById('gameIntro').value = group ? introFor(group) : '';
  els.newGameName.value = group?.name || '';
  els.newGameImage.value = group?.imageUrl || '';
  els.newGameImage.dispatchEvent(new Event('input'));
  if (group) {
    els.addGameForm.scrollIntoView({block:'center', behavior:'smooth'});
    els.newGameName.focus({preventScroll:true});
  }
}

async function handleAddGameSubmit(e) {
  e.preventDefault();
  if (saveGame.disabled) return;
  const name = els.newGameName.value.trim();
  const imageUrl = els.newGameImage.value.trim();
  const chosen = selectedCategories();
  if (!chosen.length) return showToast('En az bir kategori seçin.', 'warning');
  if (!name || name.length > 150 || !sanitizeImageUrl(imageUrl, false)) {
    return showToast('Oyun adı ve geçerli bir görsel URL girin.', 'error');
  }
  const updating = editing.length > 0;
  if (updating) {
    const current = gameGroups().find(g => groupKey(g) === groupKey(editing[0]));
    if (JSON.stringify(current?.variants) !== JSON.stringify(editing)) {
      return showToast('Kayıt değişti. Oyunu tekrar seçin.', 'warning');
    }
  }
  saveGame.disabled = true;
  try {
    await dbService.saveGame({name, imageUrl, intro:document.getElementById('gameIntro').value.trim(), categories:chosen}, editing);
    fillGameForm();
    showToast(name + (updating ? ' güncellendi.' : ' vitrine eklendi.'), 'success');
  } catch {
    showToast('Oyun kaydedilemedi. Lütfen tekrar deneyin.', 'error');
  } finally {
    saveGame.disabled = false;
  }
}

// ============================================================================
// EVENT BINDINGS & INIT
// ============================================================================
function renderDiscovery(){
  displayTrends(state.activeCategory==="Tümü" && !state.searchQuery.trim(),gameGroups,openGameDetails,sanitizeImageUrl);
  discover(state.activeCategory==="Tümü" && !state.searchQuery.trim() ? gameGroups() : [],openGameDetails,sanitizeImageUrl);
}
document.addEventListener("librarychange",renderDiscovery);
document.addEventListener("catalogmedia",renderDiscovery);
function openGameDetails(gameId,origin) {
    showDetails(gameId, origin, {
       viewed:g=>{remember(g);reviews.details(g);}, games:gameGroups, category:state.activeCategory, esc:escapeHtml,
      image:url=>sanitizeImageUrl(url)||FALLBACK_GAME_IMG, intro:introFor,
      favoriteButton, toggle:toggleFavorite, order:openRequestModal
    });
}

function bindEvents() {
  initInbox(dbService,showToast);
  initCompare(gameGroups,openGameDetails,sanitizeImageUrl,()=>state.activeCategory==='Yakında');
  initQuiz(gameGroups,openGameDetails,sanitizeImageUrl);
  observeCards(els.gamesGrid);
  els.customerNote.addEventListener('input', () => {
    els.noteCount.textContent = els.customerNote.value.length + '/200';
  });

  // Search games
  els.searchGamesInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderGamesGrid();
  });

  // Open game details or request directly
  els.gamesGrid.addEventListener('click', (e) => {
    const favorite = e.target.closest('[data-fav]');
    if (favorite) return toggleFavorite(favorite.dataset.fav);
    const card = e.target.closest('.game-card');
    if (!card) return;
    const gameId = card.dataset.gameId;
    if (e.target.closest('[data-open-game]')) return openRequestModal(gameId);
    openGameDetails(gameId, card.querySelector('[data-game-cover]') || card);
  });

  // Request Modal controls
  els.closeRequestModalBtn.addEventListener('click', closeRequestModal);
  els.closeSuccessBtn.addEventListener('click', closeRequestModal);
  els.requestModal.addEventListener('click', (e) => {
    if (e.target === els.requestModal.firstElementChild) closeRequestModal();
  });

  els.accessKeyInput.addEventListener('input', (e) => {
    const start = e.target.selectionStart;
    e.target.value = e.target.value.toUpperCase();
    try {
      e.target.setSelectionRange(start, start);
    } catch {
      // Ignore on unsupported input types
    }
  });

  els.accessKeyInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleVerifyKey();
    }
  });

  els.verifyKeyBtn.addEventListener('click', handleVerifyKey);
  els.resetKeyBtn.addEventListener('click', () => {
    state.verifiedKeyCode = null;
    els.keyVerifyBadge.classList.add('hidden');
    els.keyFeedbackText.textContent = 'Yeni bir anahtar girip doğrulayın.';
    els.keyFeedbackText.className = 'text-xs text-slate-400';
    setRequestFormLocked(true);
    els.accessKeyInput.focus();
  });

  els.customerRequestForm.addEventListener('submit', handleCustomerRequestSubmit);

  // Hidden Admin Panel triggers:
  // 1) Footer brand 5x tap/click (mobile-friendly)
  let secretTapCount = 0;
  let secretTapTimer = null;
  if (els.secretAdminTrigger) {
    els.secretAdminTrigger.addEventListener('click', () => {
      secretTapCount += 1;
      clearTimeout(secretTapTimer);
      if (secretTapCount >= 5) {
        secretTapCount = 0;
        openAdminModal();
      } else {
        secretTapTimer = setTimeout(() => {
          secretTapCount = 0;
        }, 2000);
      }
    });
  }

  // 2) URL hash #yonetim
  const checkAdminHash = () => {
    if (window.location.hash.toLowerCase() === '#yonetim') {
      openAdminModal();
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };
  window.addEventListener('hashchange', checkAdminHash);
  checkAdminHash();

  // 3) Keyboard shortcut Ctrl+Shift+A (or Cmd+Shift+A)
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      if (state.isAdminModalOpen) {
        closeAdminModal();
      } else {
        openAdminModal();
      }
    }
  });

  // Admin Modal controls
  els.closeAdminModalBtn.addEventListener('click', closeAdminModal);
  els.adminModal.addEventListener('click', (e) => {
    if (e.target === els.adminModal.firstElementChild) closeAdminModal();
  });

  els.adminLoginForm.addEventListener('submit', handleAdminLoginSubmit);
  els.adminLogoutBtn.addEventListener('click', async () => {
    await dbService.signOutAdmin();
    showToast('Oturum kapatıldı.', 'info');
  });

  // Sound controls
  els.toggleSoundBtn.addEventListener('click', () => {
    unlockAudio();
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    updateSoundToggleUI();
    if (next) playNotificationSound(true);
  });

  els.testSoundBtn.addEventListener('click', () => {
    unlockAudio();
    playNotificationSound(true);
    showToast('Bildirim sesi test edildi.', 'info');
  });

  // Admin tabs
  els.adminTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchAdminTab(btn.dataset.adminTab));
  });

  els.requestsList.addEventListener('submit', async e => {
    const form = e.target;
    if (!form.dataset.receipt) return;
    e.preventDefault();
    const order = state.requests.find(r => r.id === form.dataset.receipt);
    if (!order || order.confirmedCode) return;
    if (Date.now() + (dbService.offset || 0) >= order.createdAt + 180000) {
      return showToast('Kodun üç dakikalık süresi doldu.', 'warning');
    }
    const value = form.querySelector('input').value;
    if (value !== order.receipt) return showToast('Sipariş kodu yanlış.', 'error');
    try {
      await dbService.verifyReceipt(order.id, value);
      showToast('Sipariş doğrulandı.', 'success');
    } catch {
      showToast('Kod doğrulanamadı. Süreyi ve bağlantıyı kontrol edin.', 'error');
    }
  });

  // Request filters & actions
  els.reqFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.requestFilter = btn.dataset.reqFilter;
      renderAdminRequests();
    });
  });

  els.requestsList.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyToClipboard(copyBtn.dataset.copy);
      return;
    }

    const toggleBtn = e.target.closest('[data-toggle-req]');
    if (toggleBtn) {
      const reqId = toggleBtn.dataset.toggleReq;
      const nextStatus = toggleBtn.dataset.nextStatus;
      try {
        await dbService.toggleRequestStatus(reqId, nextStatus);
        showToast(
          nextStatus === 'completed' ? 'Talep tamamlandı olarak işaretlendi.' : 'Talep bekleyenlere alındı.',
          'success'
        );
      } catch {
        showToast('Durum güncellenemedi.', 'error');
      }
      return;
    }

    const delBtn = e.target.closest('[data-delete-req]');
    if (delBtn) {
      if (!confirm('Bu sipariş talebini kalıcı olarak silmek istiyor musunuz?')) return;
      try {
        await dbService.deleteRequest(delBtn.dataset.deleteReq);
        showToast('Talep silindi.', 'info');
      } catch {
        showToast('Talep silinemedi.', 'error');
      }
    }
  });

  // Key generator & list actions
  els.generateKeyBtn.addEventListener('click', handleGenerateKeys);
  els.copyLatestKeyBtn.addEventListener('click', () => {
    const val = els.latestGeneratedBanner.dataset.copyValue || els.latestGeneratedCode.textContent;
    copyToClipboard(val);
  });

  els.keyFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.keyFilter = btn.dataset.keyFilter;
      renderAdminKeys();
    });
  });

  els.searchKeysInput.addEventListener('input', (e) => {
    state.keySearch = e.target.value;
    renderAdminKeys();
  });

  els.keysList.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyToClipboard(copyBtn.dataset.copy);
      return;
    }

    const delBtn = e.target.closest('[data-delete-key]');
    if (delBtn) {
      const code = delBtn.dataset.deleteKey;
      if (!confirm(`${code} anahtarını silmek istiyor musunuz?`)) return;
      try {
        await dbService.deleteKey(code);
        showToast('Anahtar silindi.', 'info');
      } catch {
        showToast('Anahtar silinemedi.', 'error');
      }
    }
  });

  // Game management
  els.newGameImage.addEventListener('input', () => {
    const safeUrl = sanitizeImageUrl(els.newGameImage.value, false);
    if (safeUrl) {
      els.newGamePreviewImg.src = safeUrl;
      els.newGamePreviewImg.classList.remove('hidden');
      els.newGamePreviewHint.textContent = 'Görsel önizlemesi aktif.';
    } else {
      els.newGamePreviewImg.classList.add('hidden');
      els.newGamePreviewHint.textContent = els.newGameImage.value ? 'Geçerli bir görsel URL girin.' : 'Görsel URL girdiğinizde önizleme görünür.';
    }
  });

  cancelEdit.onclick = () => fillGameForm();
  els.addGameForm.addEventListener('submit', handleAddGameSubmit);

  els.adminGamesList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-edit-game], [data-delete-game]');
    if (!btn || saveGame.disabled) return;
    const game = gameGroups().find(g => g.id === (btn.dataset.editGame || btn.dataset.deleteGame));
    if (!game) return;
    if (btn.dataset.editGame) return fillGameForm(game);
    if (!confirm(game.name + ' tüm kategorilerden silinsin mi?')) return;
    try {
      await dbService.writeGameGroup(game.variants, []);
      if (editing.length && groupKey(editing[0]) === groupKey(game)) fillGameForm();
      showToast('Oyun vitrinden silindi.', 'info');
    } catch {
      showToast('Oyun silinemedi.', 'error');
    }
  });

  // Theme / Background controls
  els.bgImageUrlInput.addEventListener('input', () => {
    state.draftBg.imageUrl = els.bgImageUrlInput.value.trim();
    state.draftBg.aiOptimized = false;
    updateThemePreviewUI();
  });

  const bindRange = (inputEl, valEl, key, suffix) => {
    inputEl.addEventListener('input', () => {
      const val = Number(inputEl.value);
      state.draftBg[key] = val;
      valEl.textContent = `${val}${suffix}`;
      updateThemePreviewUI();
    });
  };
  bindRange(els.bgOverlayRange, els.bgOverlayVal, 'overlayOpacity', '%');
  bindRange(els.bgBlurRange, els.bgBlurVal, 'blurPx', 'px');
  bindRange(els.bgBrightnessRange, els.bgBrightnessVal, 'brightness', '%');
  bindRange(els.bgFocusXRange, els.bgFocusXVal, 'focusX', '%');
  bindRange(els.bgFocusYRange, els.bgFocusYVal, 'focusY', '%');

  els.analyzeBgBtn.addEventListener('click', () => handleAnalyzeBackground(true));
  els.saveBgBtn.addEventListener('click', handleSaveBackground);
  els.resetBgBtn.addEventListener('click', handleResetBackground);

  // Escape key closes open modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.isRequestModalOpen) closeRequestModal();
      if (state.isAdminModalOpen) closeAdminModal();
    }
  });
}

async function bootstrap() {
  els.footerYear.textContent = String(new Date().getFullYear());
  updateCategoryTabsUI();
  bindEvents();

  try {
    await dbService.init();

    if (!dbService.isLive) {
      els.demoBanner.classList.remove('hidden');
    }

    calendar.setup(dbService, gameGroups, showToast, game => {
      switchAdminTab('games');
      fillGameForm();
      els.newGameName.value = game.name;
      els.newGameImage.value = game.image || '';
      els.newGameImage.dispatchEvent(new Event('input'));
      document.getElementById('gameIntro').value = game.intro.slice(0,120);
      for (const option of els.newGameCategory.querySelectorAll('input')) {
        option.checked = (option.value === 'PSN' && game.platforms.some(p => /^PS[45]$/.test(p))) ||
          (option.value === 'Steam' && !!game.steam) || game.platforms.includes(option.value);
      }
      els.addGameForm.scrollIntoView({block:'center'});
    });
    dbService.subscribeGames(
      (games) => {
        state.games = games;
        document.dispatchEvent(new Event("trend-orders"));
        showLatest(gameGroups().slice(0, 5), sanitizeImageUrl, openGameDetails);
        gamesReady = true;
        renderCategories();
        if (state.isRequestModalOpen && !state.isKeyVerified) {
          populateGameSelect(state.preselectedGameId);
        }
        if (state.adminUser) {
          renderAdminGames();
        }
      },
      (err) => {
        console.error('Oyunlar yüklenemedi:', err);
        els.gamesLoading.classList.add('hidden');
        els.gamesEmptyState.classList.remove('hidden');
        showToast('Veritabanı bağlantısı kurulamadı. Firebase kurallarını kontrol edin.', 'error');
      }
    );

    dbService.subscribeSiteSettings(
      (settings) => {
        announcements(settings?.announcements);
        receiveTrends(settings?.trends);
        reviews.receive(settings?.reviews,gameGroups);
        calendar.settings(settings?.calendar);
        categories = normalizeCategories(settings?.categories);
        settingsReady = true;
        renderCategories();
        applySiteBackground(settings?.background || null);
        if (state.adminUser && !state.isAdminModalOpen) {
          syncAdminThemeTab();
        }
      },
      (err) => {
        console.warn('Site ayarları yüklenemedi:', err);
      }
    );

    if (dbService.isLive) initMembers(dbService, gameGroups, renderGamesGrid, openRequestModal, openAdminModal);
    dbService.onAuthChange((account) => {
      const user = !dbService.isLive || isAdmin(account) ? account : null;
      handleAdminAuthChange(user);
      if (user) {
        syncAdminThemeTab();
      }
    });
  } catch (err) {
    console.error('Başlatma hatası:', err);
    els.gamesLoading.classList.add('hidden');
    showToast('Uygulama başlatılırken bir hata oluştu.', 'error');
  }
}

bootstrap();

document.addEventListener('error', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.hasAttribute('data-game-cover')) {
    image.removeAttribute('data-game-cover');
    image.src = FALLBACK_GAME_IMG;
  }
}, true);
