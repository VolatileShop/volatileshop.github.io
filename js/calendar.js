import {matchesSearch} from './search.js?v=66';
import {releaseEvents,trackChanges} from './inbox.js?v=66';
import {burst,observeCards,transitionGrid} from './motion.js?v=34';
import {showDetails,refreshHeart,metadata} from './details.js?v=66';
import { isAdmin } from './db-service.js?v=66';

const $ = id => document.getElementById(id);
const panel = $('calendar'), manager = $('calendarAdmin');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const norm = s => String(s).toLowerCase().replace(/ı/g,'i').replace(/[^\p{L}\p{N}]/gu,'');
const platforms = ['PC','PS5','PS4','Xbox','Switch','Switch 2','Android','iOS','Mac','Linux','Diğer'];
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());
const dateLabel = date => date?.length === 10 ? new Date(date+'T12:00:00').toLocaleDateString('tr-TR',{dateStyle:'long'}) :
  date?.length === 7 ? new Date(date+'-01T12:00:00').toLocaleDateString('tr-TR',{month:'long',year:'numeric'}) :
  date ? date+' · Gün belirsiz' : 'Tarih bekleniyor';
const days = date => (Date.parse(date)-Date.parse(today()))/86400000;
const url = s => /^https:\/\//i.test(s) ? esc(s) : '';
const link = (href,title) => url(href) ? `<a target="_blank" rel="noopener noreferrer" href="${url(href)}">${title}</a>` : '';
let db, catalog, toast, transfer, source=[], config={}, watch={}, updated='', error=false;
let query='', device='Tümü', period='all', sort='latest', limit=16;
const matches = (p,d) => d==='Tümü' || p===d || (d==='Xbox' && p.startsWith('Xbox')) ||
  (d==='Diğer' && !platforms.includes(p) && !p.startsWith('Xbox'));
const summaries = new Map(Object.entries({
  'Fable':'Albion’da verdiğin kararlarla hem kahramanının hem de krallığın kaderini değiştir.',
  'Resident Evil Veronica':'Claire Redfield ile tekinsiz bir adanın sırlarını çöz ve hayatta kal.',
  'Witchbrook':'Mossport’ta büyücülük eğitimi al, dostluklar kur ve kendi ritmini bul.',
  'Ill':'Karanlık bir tesiste biçim değiştiren yaratıklardan kaçmanın bir yolunu bul.',
  'Metro 2039':'Moskova’nın yer altı tünellerinde hayatta kalmak için yeniden yola çık.',
  'Persona 4 Revival':'Inaba’daki gizemli olayların izini okul arkadaşlarınla birlikte sür.',
  'Tomb Raider: Legacy of Atlantis':'Lara Croft ile antik mezarları keşfet ve Atlantis’in izini sür.',
  'The Expanse: Osiris Reborn':'Kendi mürettebatını kur ve Güneş Sistemi’ndeki güç mücadelesinde tarafını seç.',
  'Vindictus: Defying Fate':'Dev rakiplerinin hamlelerini oku ve doğru anda karşı saldırıya geç.',
  'Warhammer 40,000: Dark Heresy':'Engizisyon adına soruşturma yürüt ve ekibine sıra tabanlı çatışmalarda liderlik et.',
  'Nakwon: Last Paradise':'Zombilerin kuşattığı Seul’de kaynak topla ve sığınağına sağ dön.',
  'State of Decay 3':'Zombi salgınının ardından hayatta kalanlarla bir topluluk kur.',
  'Chrono Odyssey':'Zamanı bükerek Setera’nın açık dünyasında dev düşmanlarla yüzleş.'
}));
function all() {
  return [...Object.values(config.manual || {}), ...source].map(g => {
    const mod=config.options?.[g.id] || {};
    const standard=(g.steam ? 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+g.steam+'/header.jpg' : '');
    const candidates=[...new Set([mod.cover,g.art,standard].filter(x=>url(x)))];
    const [image='',...fallbacks]=candidates;
    const intro=g.intro || summaries.get(g.name) || [g.genre, g.dev].filter(x=>x && x!=='—').join(' · ') || 'Ayrıntılar henüz açıklanmadı.';
    return {...g,...mod,image,fallbacks,intro,customIntro:g.intro||summaries.get(g.name)};
  });
}
function next(g, filter='Tümü') {
  const valid=g.platforms.filter(p=>matches(p,filter)).map(p=>g.dates?.[p] || g.date || g.month || String(g.year||''))
    .filter(date=>!date || date>today().slice(0,date.length) || (date.length<10 && date===today().slice(0,date.length)));
  return valid.sort((a,b)=>b.length-a.length || a.localeCompare(b))[0];
}
function upcoming(filter='Tümü') {
  return all().filter(g=>!g.hidden).map(g=>({...g,when:next(g,filter)})).filter(g=>g.when!==undefined);
}
export const total=()=>updated || config.manual ? upcoming().length : '…';
export const followedNames=()=>Object.values(watch).filter(w=>w.alert).map(w=>w.name);
export const followCount=()=>Object.keys(watch).length;
const stamp=()=>updated ? new Date(updated).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'}) : 'Veriler yükleniyor';
const badge = () => {
  const count=document.querySelector('[data-cat-count="Yakında"]');
  if (count) count.textContent=total();
};
function refresh() {
  badge();
  if (!panel.hidden) draw();
  if (!manager.hidden) adminList();
  document.dispatchEvent(new Event('calendar-update'));
  notify();
}
function notify(){
  if(!catalog)return;
  const records=new Map(followCount()?all().filter(g=>!g.hidden).map(g=>[g.id,g]):[]);
  const title=s=>norm(s.replace(/\s+(deluxe|ultimate|standard|standart) edition$/i,''));
  const available=new Set(catalog().map(g=>title(g.name)));
  const events=[];
  for(const [id,w] of Object.entries(watch)){
    if(!w.alert)continue;
    const g=records.get(id);
    let date=w.date;
    if(g){
      date=g.date||g.month||String(g.year||'');
      const media=metadata(g);
      const clip=g.video||media.video||'';
      const video=clip?clip.split('?')[0]+(clip.includes('watch?v=')?clip.split('watch?v=')[1].split('&')[0]:''):mediaReady?'':null;
      events.push(...trackChanges(id,w.name,w.date,date,video,dateLabel,media.trailerIds));
    }
    if(date?.length===10&&date<=today())events.push(['release:'+id+':'+date,'Çıkış günü',w.name+' için duyurulan çıkış tarihi geldi.']);
    if(available.has(title(w.name)))events.push(['store:'+id,'Mağazada yerini aldı',w.name+' mağazaya eklendi.']);
  }
  releaseEvents(events);
}
let mediaReady=false;
document.addEventListener('catalogmedia',()=>{mediaReady=true;notify();});
export function setWatch(value) { watch=value; refreshHeart();  refresh(); }
export function settings(value) { config=value || {}; refresh(); }
async function load() {
  const files=['./data/releases.json','https://raw.githubusercontent.com/VolatileShop/volatileshop.github.io/main/data/releases.json'];
  const results=await Promise.allSettled(files.map(async path=>{
    const res=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout?.(15000)});
    if(!res.ok) throw Error();
    const data=await res.json();
    if (!data.games?.length || !data.games.every(g=>g.id && g.name && Array.isArray(g.platforms))) throw Error();
    if (!updated || Date.parse(data.updated)>Date.parse(updated)) {
      updated=data.updated; source=data.games; error=false; refresh();
    }
  }));
  error=results.every(r=>r.status==='rejected');
  refresh();
}
const bell='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4ZM10 21h4"/></svg>';
function buttons(g) {
  const item=watch[g.id];
  return `<button data-alert="${g.id}" aria-pressed="${!!item?.alert}">${bell}${item?.alert?'Bildirim açık':'Çıkınca haber ver'}</button>
    <button data-follow="${g.id}" aria-label="${item?'Takipten çıkar':'Beklediklerime ekle'}" title="${item?'Takipten çıkar':'Beklediklerime ekle'}" aria-pressed="${!!item}">${item?'♥':'♡'}</button>`;
}
function art(g) {
  return `<div class="calArt" style="--h:${parseInt(g.id.slice(-3),36)%310 || 230}"><strong>${esc(g.name)}</strong>${url(g.image)?`<img loading="lazy" referrerpolicy="no-referrer" data-backups="${esc(JSON.stringify(g.fallbacks || []))}" alt="" src="${url(g.image)}">`:''}</div>`;
}
function calendarDetails(id,origin,filter=device){
  const games=()=>upcoming(filter).map(g=>({...g,imageUrl:g.image,variants:g.platforms.map(category=>({category}))}));
  showDetails(id,origin,{
    games,esc,upcoming:true,image:s=>url(s)?s:'',status:id=>watch[id],
    intro:g=>g.intro||'Çıkış ayrıntıları henüz açıklanmadı.',
    dates:g=>`<div class="gdDates">${g.platforms.map(p=>{
      const date=g.dates?.[p]||g.date||g.month||g.when;
      return `<span>${esc(p)} · ${esc(dateLabel(date))}</span>`;
    }).join('')}</div>`,
    links:(g,m)=>`<div class="gdSources">${link(g.source,'Çıkış takvimi ↗')}${!m.source?link(g.artPage||(g.steam?'https://store.steampowered.com/app/'+g.steam+'/':''),'Mağaza sayfası ↗'):''}${link(g.video,'Fragmana git ↗')}</div>`,
    follow:(id,alert)=>{
      if(!db.auth?.currentUser?.emailVerified || isAdmin(db.auth.currentUser))$('gameDetails').close();
      follow(id,alert);
    }
  });
}
function card(g) {
  const countdown=g.when.length===10 ? days(g.when)+' gün kaldı' : 'Tarih bekleniyor';
  return `<article class="calCard"><div class="calDetailCover">${g.fresh ? '<span class="calFresh">Yeni eklendi</span>' : ''}${art(g)}<button type="button" class="gdOpen" data-details="${esc(g.id)}" aria-haspopup="dialog" aria-label="${esc(g.name)} detaylarını aç"><span>Detaylar ↗</span></button></div>
    <div class="calCopy"><div class="calDate">${dateLabel(g.when)}<b>${countdown}</b></div>
    <h3>${esc(g.name)}</h3><div class="calTags">${g.platforms.map(p=>`<span>${esc(p)}</span>`).join('')}</div>
    <p>${esc(g.intro)}</p>
    <div class="calLinks">${link(g.artPage || g.source,'Kaynak ↗')}${g.steam?link('https://store.steampowered.com/app/'+g.steam+'/',g.trailer?'▶ Steam’de fragman':'Steam ↗'):link(g.video,'▶ Fragman')}</div>
    <div class="calButtons">${buttons(g)}</div></div></article>`;
}
function draw() {
  const date=new Date(today()+'T00:00:00Z');
  const end=new Date(date);
  end.setUTCMonth(end.getUTCMonth()+3);
  const list=upcoming(device).filter(g=>{
    if(!matchesSearch(g,query)) return false;
    if(period==='all') return true;
    if(period==='unknown') return g.when.length!==10;
    if(g.when.length!==10) return false;
    if(period==='week') return days(g.when)<=6-(date.getUTCDay()+6)%7;
    if(period==='month') return g.when.startsWith(today().slice(0,7));
    return Date.parse(g.when)<=end.getTime();
  });
  const cutoff=Date.now()/1000-7*86400;
  for(const g of list) g.fresh=g.firstSeen>cutoff ? g.firstSeen : 0;
  const newest=(a,b)=>sort==='latest' ? b.fresh-a.fresh : 0;
  const priority=g=>sort!=='soon' ? g.rank || 99999 : 0;
  const order=g=>g.when.length===10 ? g.when : '9999'+g.when;
  list.sort((a,b)=>newest(a,b) || Number(!!b.featured)-Number(!!a.featured) || priority(a)-priority(b) || order(a).localeCompare(order(b)) || a.name.localeCompare(b.name));
  $('visibleGamesCount').textContent=list.length;
  $('calUpdated').textContent=(error?'Son kayıt · ':'Güncellendi · ')+stamp();
  if(!updated && !error && !list.length){
    $('calCards').innerHTML='<div class="calendarSkeleton" aria-hidden="true"></div>'.repeat(4);
    $('calMore').hidden=true;
    return;
  }
  $('calCards').innerHTML=list.slice(0,limit).map(card).join('') || `<p class="calEmpty">${!updated ? error?'Takvim yüklenemedi.':'Takvim hazırlanıyor…':'Bu filtrelerle eşleşen oyun bulunamadı.'} <button data-reset>Yenile</button></p>`;
  $('calMore').hidden=list.length<=limit;
  for(const button of panel.querySelectorAll('[data-device]')) button.setAttribute('aria-pressed',button.dataset.device===device);
}
export function display(visible,search) {
  panel.hidden=!visible;
  document.body.classList.toggle('showCalendar',visible);
  if (query!==search) limit=16;
  query=search;
  if(visible && $('calCards')) draw();
  notify();
}
function reset() {
  device='Tümü'; period='all'; sort='latest'; limit=16;
  $('calPeriod').value=period; $('calSort').value=sort;
  $('searchGamesInput').value='';
  $('searchGamesInput').dispatchEvent(new Event('input'));
  if (error) load();
}
function downloadCalendar() {
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VolatileShop//TR'];
  for (const [id,w] of Object.entries(watch)) {
    const g=all().find(item=>item.id===id);
    const date=g?next(g):w.date;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || date<today()) continue;
    lines.push('BEGIN:VEVENT','UID:'+id+'@volatileshop.github.io','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
      'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),'SUMMARY:'+w.name.replace(/[\r\n]/g,' ').replace(/[\\;,]/g,'\\$&'),'END:VEVENT');
  }
  if(lines.length===3) return alert('Kesinleşmiş bir gelecek tarih bulunmuyor.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([[...lines,'END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}));
  a.download='VolatileShop.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export function personal() {
  const map=new Map(all().map(g=>[g.id,g]));
  const rows=Object.entries(watch).map(([id,w])=>{
    const g=map.get(id);
    const date=g ? next(g) ?? g.date : w.date;
    const media=metadata(w);
    const left=date?.length===10?days(date):null;
    const countdown=left===0?'Bugün':left>0?left+' gün kaldı':'';
    return {...w,id,date,countdown,video:g?.video||(media.video&&media.source),image:g?.image,fallbacks:g?.fallbacks};
  }).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  return `<p>Zili açtığın oyunların çıkış, erteleme, fragman ve mağaza haberleri giriş yaptığında bildirim merkezinde görünür. Değişiklikler bu tarayıcıdaki son kontrole göre belirlenir.</p>`+
    (rows.length ? '<button data-ics>Kesinleşen tarihleri takvime indir (.ics)</button>' : '<button data-explore>Yakındaki oyunları keşfet</button>')+
    rows.map(g=>`<article class="libraryItem calPersonal">${art(g)}<div><small>${dateLabel(g.date)} ${g.countdown}</small><h3>${esc(g.name)}</h3><small>${g.alert?"Bildirimler açık":"Bildirimler kapalı"}</small>${g.video?link(g.video,"Fragman ↗"):""}</div><div class="calButtons">${buttons(g)}</div></article>`).join('');
}
async function follow(id,alertOnly) {
  const account=db.auth?.currentUser;
  if (!account || !account.emailVerified || isAdmin(account)) {
    if (!isAdmin(account)) $('memberButtons').querySelector('button')?.click();
    else toast('Takip listesi üye hesaplarında kullanılabilir.','info');
    return;
  }
  const g=all().find(item=>item.id===id) || watch[id];
  if(!g) return;
  const value=!alertOnly && watch[id] ? null : {name:g.name,date:g.date||g.month||String(g.year||''),alert:alertOnly && !watch[id]?.alert};
  try {
    await db.sdk.set(db.sdk.ref(db.db,'watchlist/'+account.uid+'/'+id),value);
    if(value && !alertOnly)burst(document.querySelector('#gameDetails[open] .gdHeart') || document.querySelector('[data-follow="'+CSS.escape(id)+'"]'),true);
    if(!$('memberBox').open) toast(!value?'Takipten çıkarıldı.':value.alert?'Tarih, fragman ve mağaza bildirimleri açık.':'Beklediklerim listene kaydedildi.','success');
  } catch { toast('Takip tercihi kaydedilemedi.','error'); }
}

export function admin(active) {
  manager.hidden=!active;
  if(active) adminList();
}
function adminList() {
  const q=norm($('calLookup').value);
  const rows=all().filter(g=>norm(g.name).includes(q)).sort((a,b)=>Number(!!b.manual)-Number(!!a.manual) || Number(!!b.featured)-Number(!!a.featured));
  $('calSync').textContent=stamp()+' · '+source.length+' oyun · 6 saatte bir';
  $('calManage').innerHTML=rows.slice(0,50).map(g=>`<div>
    <strong>${esc(g.name)}<small>${dateLabel(next(g) ?? g.date)} · ${esc(g.platforms.join(', '))}</small></strong>
    <button data-id="${g.id}" data-op="cover">${g.cover?'Özel kapak':'Kapak seç'}</button>
    <button data-id="${g.id}" data-op="featured">${g.featured?'Öne çıkarmayı kaldır':'Öne çıkar'}</button>
    <button data-id="${g.id}" data-op="hidden">${g.hidden?'Göster':'Gizle'}</button>
    <button data-id="${g.id}" data-op="transfer">Mağazaya aktar</button>
    ${g.manual?`<button data-id="${g.id}" data-op="delete">Sil</button>`:''}</div>`).join('');
}
async function save(path,value) {
  if (!isAdmin(db.auth?.currentUser)) return;
  try {
    await db.sdk.set(db.sdk.ref(db.db,'settings/calendar/'+path),value);
    toast('Takvim güncellendi.','success');
    return true;
  } catch { toast('Takvim kaydedilemedi.','error'); }
}
function setupAdmin() {
  manager.innerHTML=`<h3>Çıkış takvimi</h3><small id="calSync"></small>
    <a target="_blank" rel="noopener" href="https://github.com/VolatileShop/volatileshop.github.io/actions/workflows/releases.yml">GitHub’da güncelleme çalıştır ↗</a>
    <details><summary>+ Takvime oyun ekle</summary><form id="calNew">
    <input name="title" required placeholder="Oyun adı" maxlength="145">
    <input name="date" type="date" min="${today()}" aria-label="Çıkış tarihi (isteğe bağlı)">
    <input name="platform" required placeholder="Platformlar (PC, PS5, Xbox)" maxlength="100">
    <input name="art" type="url" placeholder="Kapak URL (https)" pattern="https://.+" maxlength="1800">
    <input name="video" type="url" placeholder="Fragman URL (https)" pattern="https://.+" maxlength="1800">
    <input name="genre" placeholder="Tür" required maxlength="60">
    <input name="intro" placeholder="Kısa açıklama" maxlength="120">
    <button>Takvime ekle</button></form></details>
    <input id="calLookup" type="search" placeholder="Takvimde ara · İlk 50 sonuç">
    <div id="calManage"></div>`;
  $('calLookup').oninput=adminList;
  $('calNew').onsubmit=async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.target));
    const name=data.title.trim();
    const list=data.platform.split(',').map(p=>p.trim()).filter(Boolean);
    if(!list.length || !norm(name) || all().some(g=>norm(g.name)===norm(name))) return toast('Ad veya platform eksik ya da oyun zaten takvimde.','error');
    const id=crypto.randomUUID();
    if(await save('manual/'+id,{...data,id,name,manual:true,firstSeen:Math.floor(Date.now()/1000),platforms:list})) e.target.reset();
  };
  $('calManage').onclick=async e=>{
    const {op,id}=e.target.dataset;
    const g=all().find(x=>x.id===id);
    if (!g || !op) return;
    if (op==='cover') {
      const entry=prompt(g.name+' için HTTPS görsel adresi gir. Otomatik kapağa dönmek için boş bırak.',g.cover || '');
      if(entry===null) return;
      const cover=entry.trim();
      if(cover) {
        try {
          const parsed=new URL(cover);
          if(parsed.protocol!=='https:' || parsed.username || parsed.password || cover.length>2048) throw Error();
          const preview=new Image();
          preview.referrerPolicy='no-referrer';
          preview.src=cover;
          await preview.decode();
        } catch { return toast('Görsel açılamadı. HTTPS adresini kontrol et.','error'); }
      }
      return save('options/'+id+'/cover',cover || null);
    }
    if (op==='transfer') {
      if(catalog().some(item=>norm(item.name)===norm(g.name))) return toast('Oyun zaten mağazada.','info');
      return transfer(g);
    }
    if(op==='delete') {
      if(g.manual && confirm(g.name+' takvimden silinsin mi?')) await save('manual/'+id,null);
    } else if(['hidden','featured'].includes(op)) await save('options/'+id+'/'+op,!g[op]);
  };
}

export function setup(service, getCatalog, showToast, importGame) {
  db=service; catalog=getCatalog; toast=showToast; transfer=importGame;
  panel.innerHTML=`<div class="calTools">
    <div class="calHead"><div><small>VOLATILESHOP &nbsp; / &nbsp; YAKINDA</small><h2>Oyun çıkış takvimi</h2></div>
    <span id="calUpdated"></span></div>
    <div class="calDevices">${['Tümü',...platforms].map(p=>`<button data-device="${p}">${p==='Switch'?'Nintendo Switch':p}</button>`).join('')}</div>
    <div class="calFilters"><select id="calPeriod" aria-label="Çıkış aralığı">
      <option value="all">Tüm tarihler</option><option value="week">Bu hafta</option><option value="month">Bu ay</option>
      <option value="three">Önümüzdeki 3 ay</option><option value="unknown">Günü belirsiz</option>
    </select><select id="calSort" aria-label="Sıralama"><option value="latest">Yeni eklenenler önce</option><option value="popular">En çok beklenenler</option><option value="soon">En yakın tarih</option></select>
    <button data-reset>Filtreleri temizle</button></div>
    <p>Planlanan tarihler değişebilir. Kaynaklar: ${link('https://en.wikipedia.org/wiki/List_of_video_games_released_in_'+today().slice(0,4),'Wikipedia')} · ${link('https://store.steampowered.com/search/?filter=popularwishlist','Steam istek listesi')} · ${link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')}</p>
    </div><div id="calCards"></div><button id="calMore" hidden>Daha fazla göster ↓</button>`;
  $('calPeriod').onchange=e=>{period=e.target.value;limit=16;draw();};
  $('calSort').onchange=e=>{sort=e.target.value;limit=16;draw();};
  $('calMore').onclick=()=>{limit+=16;draw();};
  document.addEventListener('error',e=>{
    const img=e.target;
    if(!img.matches?.('.calArt img')) return;
    const backups=JSON.parse(img.dataset.backups || '[]');
    if(!backups.length) return img.remove();
    const nextImage=backups.shift();
    img.dataset.backups=JSON.stringify(backups);
    img.src=nextImage;
  },true);
  document.addEventListener('click',e=>{
    const b=e.target.closest('#calendar button,#memberBody button');
    if (!b) return;
    const data=b.dataset;
    if(data.details)return calendarDetails(data.details,b);
    if (data.device) {device=data.device;limit=16;draw();transitionGrid($('calCards'));}
    if ('reset' in data) reset();
    if (data.alert || data.follow) follow(data.alert || data.follow,!!data.alert);
    if ('ics' in data) downloadCalendar();
    if ('explore' in data) {
      $('memberBox').close();
      document.querySelector('[data-category="Yakında"]')?.click();
      reset();panel.scrollIntoView();
    }
  });
  observeCards($('calCards'));
  setupAdmin();
  load();
  let day=today();
  setInterval(()=>{if(day!==today()){day=today();refresh();}},60000);
  setInterval(load,3600000);
}
export {upcoming,calendarDetails};
export const waitNames=()=>Object.values(watch).map(g=>g.name);
