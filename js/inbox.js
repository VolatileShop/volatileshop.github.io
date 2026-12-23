import {tiers} from './prestige.js?v=41';
import {isAdmin} from './db-service.js?v=63';

const types={
  club:['◈','Takip ettiğim ilanlar'],
  games:['✦','Tarih, erteleme, fragman ve mağaza bildirimleri'],
  favorite:['♥','Favorilerde yeni platformlar'],
  orders:['✓','Tamamlanan siparişler'],
  rewards:['◆','Rozetler ve rütbeler'],
  news:['◈','Kampanyalar ve duyurular']
};
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
const byId=id=>document.getElementById(id);
const bell=byId('inboxBell'),badge=bell.querySelector('b'),panel=byId('adminNews');
const box=el('dialog');
box.id='inbox';box.setAttribute('aria-labelledby','inboxTitle');
box.innerHTML=`<header><div><small>VOLATILESHOP</small><h2 id="inboxTitle">Bildirimler</h2></div><button aria-label="Kapat">×</button></header>
<nav><button>Geçmiş</button><button>Tercihler</button><button>Tümünü okudum</button></nav>
<section aria-live="polite"></section><footer>Kişisel bildirimlerde ilk görülme zamanı gösterilir. Tercihler ve okundu bilgisi bu tarayıcıda saklanır.</footer>`;
document.body.append(box);
const [close,history,prefs,readAll]=box.querySelectorAll('button'),feed=box.querySelector('section');
let scope,state,events,publicRows=[],favorites,catalog,settings=false,service,toast;
function load(){
  try{return JSON.parse(localStorage.getItem(scope))||{};}catch{return {};}
}
function save(){
  try{localStorage.setItem(scope,JSON.stringify(state));}catch{}
}
function visible(){
  return [...events.values()].filter(e=>!state.muted[e.type]).sort((a,b)=>b.time-a.time);
}
function draw(){
  const rows=visible(),count=rows.filter(e=>!state.read[e.id]).length;
  badge.hidden=!count;badge.textContent=count>99?'99+':String(count);
  bell.classList.toggle('hasNews',!!count);
  bell.setAttribute('aria-label',count?'Bildirimler, '+count+' okunmamış':'Bildirimler');
  if(!box.open)return;
  prefs.setAttribute('aria-pressed',settings);history.setAttribute('aria-pressed',!settings);
  readAll.hidden=settings||!count;
  feed.replaceChildren();
  if(settings){
    for(const [type,[icon,name]] of Object.entries(types)){
      const label=el('label',icon+'　'+name),input=el('input');
      input.type='checkbox';input.checked=!state.muted[type];
      input.onchange=()=>{state.muted[type]=!input.checked;save();draw();feed.querySelectorAll('input')[Object.keys(types).indexOf(type)].focus();};
      label.append(input);feed.append(label);
    }
    feed.append(el('p','Oyun çıkışları için Yakında bölümünde “Çıkınca haber ver” seçeneğini aç. Kapattığın kategoriler geçmişte gizlenir.'));
    return;
  }
  if(!rows.length)feed.append(el('p','Henüz bildirim yok. Yeni haberler burada görünecek.'));
  for(const e of rows){
    const item=el('button'),unread=!state.read[e.id];
    item.className=unread?'fresh':'';
    const body=el('span'),time=new Date(e.time).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'});
    body.append(el('strong',e.title),el('span',e.text),el('small',time+(unread?'  ·  Okundu işaretle':'  ·  Okundu')));
    item.append(el('b',types[e.type][0]),body);
    item.onclick=()=>{state.read[e.id]=true;save();draw();};
    feed.append(item);
  }
}
function replace(type,rows){
  for(const [key,event] of events)if(event.type===type)events.delete(key);
  let changed=false;
  for(const [id,title,text,at] of rows){
    if(!state.times[id]){state.times[id]=at||Date.now();changed=true;}
    events.set(id,{id,type,title,text,time:state.times[id]});
  }
  if(changed)save();
  draw();
}
export function switchInbox(uid){
  if(box.open)box.close();
  scope='vs.inbox.1.'+(uid||'guest');
  state={muted:{},read:{},times:{},platforms:{},...load()};
  events=new Map();favorites=catalog=null;
  replace('news',publicRows);
}
switchInbox(null);
window.addEventListener('storage',e=>{if(e.key===scope){Object.assign(state,load());draw();}});
bell.onclick=()=>{settings=false;box.showModal();draw();feed.scrollTop=0;};
close.onclick=()=>box.close();
prefs.onclick=()=>{settings=true;draw();};
history.onclick=()=>{settings=false;draw();};
readAll.onclick=()=>{for(const row of visible())state.read[row.id]=true;save();draw();};
export function releaseEvents(rows){
  replace('games',rows);
}
// Store only the last observed public schedule and trailer signature per followed game.
export function trackChanges(id,name,initial,date,video,format,trailers){
  state.followed??={};
  const key='game:'+id;
  const previous=state.followed[key]||{date:initial,video:null,changes:[]};
  const changes=[...previous.changes];
  const push=(kind,title,body)=>changes.unshift([kind+':'+id+':'+Date.now(),title,name+' · '+body]);
  if(date!==previous.date){
    const exact=date.length===10,wasExact=previous.date?.length===10;
    const label=exact&&!wasExact?'Çıkış günü belli oldu':wasExact&&exact&&date>previous.date?'Çıkış ertelendi':'Çıkış takvimi değişti';
    push('date',label,(previous.date?format(previous.date)+' → ':'')+format(date));
  }
  if(video===null)video=previous.video;
  const added=Array.isArray(trailers)&&Array.isArray(previous.trailers)&&trailers.some(t=>!previous.trailers.includes(t));
  if(added||(video&&previous.video!=null&&previous.video!==video))push('video','Yeni fragman','Beklediklerim bölümünden fragmana ulaşabilirsin.');
  if(!state.followed[key]||date!==previous.date||video!==previous.video||JSON.stringify(trailers)!==JSON.stringify(previous.trailers)){
    state.followed[key]={date,video,trailers,changes:changes.slice(0,5)};
    save();
  }
  return changes.slice(0,5);
}
export function orderEvents(orders,badges,stats){
  const done=orders.filter(r=>r.status==='completed');
  replace('orders',done.map(r=>['order:'+r.id,'Siparişin tamamlandı',r.gameName+' · '+r.category]));
  const earned=badges.filter(b=>b[2]).map(([name,desc])=>['badge:'+name,'Rozet kazandın',name+' · '+desc]);
  for(const [level,name] of tiers.slice(1,stats.index+1))earned.unshift(['rank:'+level,'Yeni rütben · '+name,'Seviye '+level+' ödüllerin açıldı.']);
  replace('rewards',earned);
}
export function favoriteEvents(saved,getGames){
  favorites=saved;catalog=getGames;checkFavorites();
}
function checkFavorites(){
  if(!catalog)return;
  const rows=[],games=catalog();
  if(!games.length)return;
  const next={};
  for(const g of games){
    const variants=g.variants||[g];
    if(!variants.some(v=>favorites[v.id]))continue;
    const key='g:'+ (g.groupId||g.id);
    const before=state.platforms[key];
    next[key]=variants.map(v=>v.id);
    for(const v of variants){
      const id='favorite:'+v.id;
      if(state.times[id]||(before&&!before.includes(v.id)))rows.push([id,'Favorin yeni bir platformda',g.name+' · '+v.category]);
    }
  }
  state.platforms=next;save();replace('favorite',rows);
}
document.addEventListener('trend-orders',checkFavorites);

export function announcements(data){
  publicRows=Object.entries(data||{}).filter(([,a])=>a?.title&&a.text&&Number.isFinite(a.at))
    .map(([key,a])=>['news:'+key,a.title,a.text,a.at]).sort((a,b)=>b[3]-a[3]);
  replace('news',publicRows);
  const list=panel.querySelector('section');
  if(!list)return;
  list.replaceChildren();
  for(const [id,title,text] of publicRows){
    const row=el('article'),remove=el('button','Yayından kaldır');
    remove.onclick=async()=>{
      if(!isAdmin(service.auth?.currentUser)||!confirm('Bu duyuru herkesin bildirimlerinden kaldırılsın mı?'))return;
      try{await service.sdk.remove(service.sdk.ref(service.db,'settings/announcements/'+id.slice(5)));}
      catch{toast('Duyuru kaldırılamadı.','error');}
    };
    row.append(el('strong',title),el('p',text),remove);list.append(row);
  }
}
export function initInbox(db,showToast){
  service=db;toast=showToast;
  panel.innerHTML=`<form><h3>Mağaza duyurusu</h3><p>Yayımladığın mesaj ziyaretçiler dahil herkesin bildirim merkezine eklenir. Kişisel bilgi paylaşma.</p>
    <label>Başlık<input required maxlength="70" name="headline" placeholder="Örn. Hafta sonu kampanyası"></label>
    <label>Mesaj<textarea required name="message" maxlength="400" rows="3"></textarea></label>
    <button>Herkese yayımla</button></form><section></section>`;
  const form=panel.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const title=form.elements.headline.value.trim(),text=form.elements.message.value.trim();
    if(!title||!text||!isAdmin(db.auth?.currentUser))return toast('Başlık, mesaj ve yönetici oturumu gerekli.','error');
    if(!confirm(title+'\n\n'+text+'\n\nTüm ziyaretçilere yayımlansın mı?'))return;
    const button=form.querySelector('button');button.disabled=true;
    try{
      await db.sdk.push(db.sdk.ref(db.db,'settings/announcements'),{title,text,at:db.sdk.serverTimestamp()});
      form.reset();toast('Duyuru yayımlandı.','success');
    }catch{toast('Duyuru yayımlanamadı.','error');}
    finally{button.disabled=false;}
  };
}

export function clubEvents(names){replace('club',names.map(n=>['listing:'+n,'İlan hazır',n+' için Satın Al seçeneği açıldı.']));}
