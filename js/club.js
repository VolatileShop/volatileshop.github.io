import {metadata,startVideo,bulletins} from './details.js?v=54';
import {preferences,memberScope,toggleFavorite,earned} from './member.js?v=54';
import {offers} from './buy.js?v=54';
import * as cal from './calendar.js?v=54';
import {clubEvents} from './inbox.js?v=54';
import {community,moderate} from './community.js?v=54';

const dialog=document.createElement('dialog');
dialog.id='club';
dialog.innerHTML=`<div class="clTop"><div><small>VOLATILE / CLUB</small><h2></h2></div><button aria-label="Kapat">×</button></div><main></main><output role="status"></output>`;
document.body.append(dialog);
const main=dialog.querySelector('main'),notice=dialog.querySelector('output');
const labels=['Keşfet','Haberler','Günün Düellosu','Oyuncu profilim','Haftam','Oyun İste','Paylaşılan kart'];
let db,games,details,buy,clean,stop,active=-1,wishes={};
const say=text=>notice.textContent=text;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;};
const image=src=>{const i=node('img');i.alt='';i.loading='lazy';i.decoding='async';i.referrerPolicy='no-referrer';i.onerror=()=>{i.onerror=null;i.src='./assets/logo.jpg';};i.src=clean(src)||'./assets/logo.jpg';return i;};
const day=()=>Math.floor((Date.now()+(db.offset||0)+10800000)/86400000);
const norm=s=>s.toLowerCase().replace(/\s+(deluxe|ultimate|standard) edition$/i,'').replace(/[^\p{L}\p{N}]/gu,'');
const scope=()=> 'vs.club.1.'+memberScope();
const memory=new Map();
function load(){
  try{return memory.get(scope())||JSON.parse(localStorage.getItem(scope()))||{};}catch{return {};}
}
function save(data){
  memory.set(scope(),data);
  try{localStorage.setItem(scope(),JSON.stringify(data));}catch{say('Bu tarayıcıda kalıcı kayıt kapalı.');}
}
function genres(g){return (metadata(g).genre||g.genre||'').split(/[·,|/]/).map(x=>x.trim()).filter(Boolean);}
function log(g,type){
  if(!db)return;
  const d=load();
  d.events=(d.events||[]).filter(x=>x.day>day()-7).slice(-999);
  d.events.push({day:day(),name:g.name,type,genre:genres(g)[0]});
  save(d);
}
function catalog(){
  const rows=new Map();
  for(const g of games())rows.set(norm(g.name),g);
  for(const g of cal.upcoming())if(!rows.has(norm(g.name)))rows.set(norm(g.name),{...g,soon:true,imageUrl:g.image});
  return [...rows.values()];
}
function openDetail(g){
  dialog.close();
  if(g.soon)cal.calendarDetails(g.id,null,'Tümü');else details(g.id,null);
}
function liked(g,d=load(),prefs=preferences()){
  return prefs.synced&&!g.soon ? prefs.saved.has(g.id) : !!d.likes?.[g.name];
}
async function like(g,control,force=false){
  if(control.disabled)return;
  const d=load(),prefs=preferences(),on=liked(g,d,prefs);
  if(force&&on)return;
  control.disabled=true;
  try{
    if(!g.soon&&prefs.synced){
      const ok=await toggleFavorite(g.id,true);
      if(!control.isConnected||prefs.scope!==memberScope())return;
      if(!ok){say('Favoriler güncellenemedi. Tekrar dene.');return;}
    }else{
      d.likes??={};
      if(on)delete d.likes[g.name];else d.likes[g.name]=true;
      save(d);
      if(!on)log(g,'favorite');
    }
    if(active===3)open(3);
    else control.textContent=on?'♡ Favori':'♥ Kaydedildi';
  }finally{control.disabled=false;}
}
function feed(){
  const d=load(),weights=new Map(),list=catalog(),prefs=preferences();
  for(const g of list)if(liked(g,d,prefs))for(const t of genres(g))weights.set(t,1+(weights.get(t)||0));
  const rank=g=>genres(g).reduce((s,k)=>s+(weights.get(k)||0),0)+(metadata(g).video?2:0)+Math.random();
  const pool=list.filter(g=>!d.skip?.[g.name]&&(g.imageUrl||metadata(g).shots?.length||metadata(g).video));
  const score=new Map(pool.map(g=>[g,rank(g)]));
  const sorted=pool.sort((a,b)=>score.get(b)-score.get(a));
  const store=sorted.filter(g=>!g.soon),soon=sorted.filter(g=>g.soon),queue=[];
  while(store.length||soon.length)queue.push((store.length&&(!soon.length||queue.length%3===0)?store:soon).shift());
  if(!queue.length){main.append(node('p','Gösterilecek oyun kalmadı.'),button('Gizlenenleri geri getir',()=>{delete d.skip;save(d);open(0);}));return;}
  let index=0,timer,handle,last=0,paused=false,swipe;
  function clear(){
    clearInterval(timer);handle?.stream?.destroy();handle=null;
    const v=main.querySelector('video');if(v){v.pause();v.removeAttribute('src');v.load();}
  }
  function show(delta=0){
    clear();index=(index+delta+queue.length)%queue.length;
    const g=queue[index],m=metadata(g),shots=m.shots?.length?m.shots:[g.imageUrl];
    const frame=node('section',null,'clCinema'),art=image(shots[0]),copy=node('div',null,'clCaption'),bar=node('div',null,'clRow');
    art.loading='eager';
    let shot=0,clip=null;
    paused=false;
    main.replaceChildren(frame);frame.append(art,copy);say('');
    copy.append(node('small',(g.soon?'YAKINDA':'MAĞAZA')+'　/　'+(index+1)+' · '+queue.length),node('h3',g.name),node('p',genres(g).slice(0,2).join(' · ')),bar);
    const heart=button('',()=>like(g,heart));
    heart.textContent=liked(g)?'♥ Kaydedildi':'♡ Favori';
    const play=button('Ⅱ',()=>{paused=!paused;play.textContent=paused?'▶':'Ⅱ';if(clip)paused?clip.pause():clip.play().catch(gallery);});
    play.setAttribute('aria-label','Durdur veya oynat');
    const available=!g.soon&&offers(g).length;
    const action=button(available?'Satın Al ↗':load().tracked?.[g.name]?'Takipte ✓':'Takibe al',()=>{
      if(available){dialog.close();buy(g.id);}else{action.textContent=track(g)?'Takipte ✓':'Takibe al';}
    },'clPrimary');
    bar.append(action,heart,button('Detaylar',()=>openDetail(g)),play);
    const nav=node('div',null,'clRow');
    nav.append(button('↑ Önceki',()=>show(-1)),button('İlgilenmiyorum',()=>{
      const prefs=load();prefs.skip??={};prefs.skip[g.name]=true;save(prefs);
      queue.splice(index,1);if(queue.length)show();else open(0);
    }),button('Sonraki ↓',()=>show(1)));
    copy.append(nav);
    log(g,'view');
    function gallery(){
      if(!frame.isConnected)return;
      handle?.stream?.destroy();handle=null;clip?.remove();clip=null;art.hidden=false;
      clearInterval(timer);
      if(shots.length<2){play.hidden=true;return;}
      timer=setInterval(()=>{if(!paused&&!document.hidden)art.src=shots[++shot%shots.length];},3400);
    }
    if(m.video&&!document.documentElement.classList.contains('lite4')&&!navigator.connection?.saveData&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      clip=node('video');clip.muted=true;clip.loop=true;clip.playsInline=true;
      frame.prepend(clip);handle={};
      clip.onplaying=()=>{if(paused||document.hidden){clip.pause();return;}if(!art.hidden){art.hidden=true;log(g,'trailer');}};
      clip.onerror=gallery;
      startVideo(m.video,clip,gallery,handle).catch(gallery);
    }else gallery();
    let tap=0;
    frame.onclick=e=>{if(e.target.closest('button'))return;const now=Date.now();if(now-tap<390){like(g,heart,true);heart.animate([{transform:'scale(1.2)'},{transform:'scale(1)'}],300);}tap=now;};
  }
  main.onwheel=e=>{e.preventDefault();if(Math.abs(e.deltaY)>18&&Date.now()-last>550){last=Date.now();show(Math.sign(e.deltaY));}};
  main.ontouchstart=e=>swipe=e.touches[0].clientY;
  main.ontouchend=e=>{const dy=swipe-e.changedTouches[0].clientY;if(Math.abs(dy)>55)show(Math.sign(dy));};
  dialog.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();show(e.key==='ArrowDown'?1:-1);}};
  function visibility(){
    const v=main.querySelector('video');
    if(!v)return;
    if(document.hidden)v.pause();
    else if(!paused)v.play().catch(()=>{if(v.isConnected)v.onerror?.();});
  }
  document.addEventListener('visibilitychange',visibility);
  stop=()=>{document.removeEventListener('visibilitychange',visibility);clear();main.onwheel=main.ontouchstart=main.ontouchend=dialog.onkeydown=null;};
  show();
}
function track(g,force=false){
  const d=load();d.tracked??={};
  if(!force&&d.tracked[g.name])delete d.tracked[g.name];else d.tracked[g.name]=true;
  save(d);alertReady();
  say(d.tracked[g.name]?'İlan açıldığında bu cihazda bildirim alacaksın.':'Takip kapatıldı.');
  return !!d.tracked[g.name];
}
function alertReady(){
  const available=new Set(games().filter(g=>offers(g).length).map(g=>norm(g.name)));
  clubEvents(Object.keys(load().tracked||{}).filter(n=>available.has(norm(n))));
}
function news(){
  const list=catalog(),d=load(),byName=new Map(list.map(g=>[g.name,g]));
  const prefs=preferences();
  const priority=name=>!!(d.tracked?.[name]||liked(byName.get(name)||{name,soon:true},d,prefs));
  const data=bulletins().filter(x=>/^https:\/\/store\.steampowered\.com\/news\/app\//.test(x.url));
  const filters=node('div',null,'clRow'),rows=node('div');main.append(filters,rows);
  function draw(filter){
    rows.replaceChildren();
    const items=data.filter(r=>filter==='Tümü'||(filter==='Son 7 gün'?Date.now()-r.time*1000<604800000:filter==='Sana özel'?priority(r.name):r.kind===filter));
    if(!items.length)rows.append(node('p','Henüz eşleşen haber yok. Favorilerine oyun eklemeyi dene.'));
    const week=items.filter(r=>Date.now()-r.time*1000<604800000);
    if(week.length)rows.append(node('p','Son 7 gün · '+week.length+' gelişme · '+new Set(week.map(r=>r.name)).size+' oyun'));
    for(const r of items){
      const card=node('article',null,'clItem'),g=byName.get(r.name),info=node('div');
      const a=node('a','Steam duyurusu ↗');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
      info.append(node('small',r.kind+' · '+new Date(r.time*1000).toLocaleDateString('tr')),node('h4',r.name),node('p',r.title),a);
      card.append(image(g?.imageUrl||metadata({name:r.name}).shots?.[0]),info);
      if(g)info.append(button('Oyunu aç',()=>openDetail(g)));
      rows.append(card);
    }
  }
  for(const k of new Set(['Tümü','Sana özel','Son 7 gün',...data.map(x=>x.kind)]))filters.append(button(k,()=>{for(const b of filters.children)b.classList.toggle('clPrimary',b.textContent===k);draw(k);}));
  filters.firstChild.click();
}

const faces=['◆','⚡','☾','♜','✦','♞'];
const skies=['#5631af','#106b80','#b53961','#22674f'];
const status=['Liste dışı','Oynuyorum','Bitirdim','Oynamak istiyorum'];
function histogram(values){
  const map=new Map();
  for(const v of values.filter(Boolean))map.set(v,(map.get(v)||0)+1);
  return [...map].sort((a,b)=>b[1]-a[1]);
}
function card(data){
  const hero=node('section',null,'clBanner');
  hero.style.setProperty('--sky',skies[data.sky]||skies[0]);
  hero.append(node('strong',faces[data.face]||faces[0]),node('h3',String(data.title||'Oyuncu').slice(0,70)),node('p',String(data.subtitle||'').slice(0,170)));
  for(const label of (Array.isArray(data.items)?data.items:[]).slice(0,6))hero.append(node('b',String(label).slice(0,120)));
  return hero;
}
function shareButton(data){
  return button('Kart bağlantısını kopyala',async()=>{
    const url=location.origin+location.pathname+'#kart='+encodeURIComponent(JSON.stringify(data));
    try{await navigator.clipboard.writeText(url);say('Kart bağlantısı kopyalandı.');}
    catch{const field=node('input');field.readOnly=true;field.value=url;main.append(field);field.select();}
  },'clPrimary');
}
function profile(){
  const d=load(),list=catalog(),prefs=preferences(),favs=list.filter(g=>liked(g,d,prefs));
  const items=[...new Set([...favs.map(g=>g.name),...Object.keys(d.likes||{}).filter(n=>!list.some(g=>g.name===n))])];
  const stats=histogram(list.filter(g=>items.includes(g.name)||d.lists?.[g.name]).flatMap(genres));
  const type=stats.length?stats[0][0]+' tutkunu':'Yeni kaşif';
  const snapshot={title:d.nick||'Oyuncu',subtitle:type,items:d.private?[]:items.slice(0,4),sky:d.sky,face:d.face};
  const banner=card(snapshot);
  banner.append(node('small',[document.documentElement.dataset.pass,document.documentElement.dataset.prize].filter(Boolean).join(' · '),'crest4'));
  main.append(banner);
  const controls=node('div',null,'clRow'),nick=node('input');
  nick.maxLength=26;nick.placeholder='Oyuncu takma adı';nick.value=d.nick||'';
  controls.append(nick,button('Kaydet',()=>{d.nick=nick.value.trim();save(d);open(3);}),button('Avatarı değiştir',()=>{d.face=((d.face||0)+1)%faces.length;save(d);open(3);}),button('Kapağı değiştir',()=>{d.sky=((d.sky||0)+1)%skies.length;save(d);open(3);}));
  main.append(controls,node('p','Kulüp ayarları ve listeler bu tarayıcıda tutulur. Paylaştığın kartın kopyasını bağlantıya sahip herkes görebilir. Eski bağlantılar değişmez.'));
  const privacy=node('label'),check=node('input');check.type='checkbox';check.checked=!d.private;
  check.onchange=()=>{d.private=!check.checked;save(d);open(3);};
  privacy.append(check,' Kartta ilk dört favorimi göster');main.append(privacy,shareButton(snapshot));
  main.append(node('h4','Rozetlerim'),node('p',earned().join('  ·  ')||'Rozetlerini görmek için hesabına giriş yap.'),node('h4','Favori türlerim'));
  for(const [tag,n] of stats.slice(0,5)){
    const bar=node('progress');bar.max=stats[0][1];bar.value=n;
    main.append(node('small',tag+' · '+n),bar);
  }
  if(!stats.length)main.append(node('p','Tür grafiğin favori ve listelerine göre şekillenecek.'));
  main.append(node('h4','Oyun listelerim'));
  const search=node('input'),rows=node('div');
  const group=node('select');
  group.setAttribute('aria-label','Listeye göre filtrele');
  group.add(new Option('Bütün oyunlar',''));
  status.forEach((s,i)=>{if(i)group.add(new Option(s,String(i)));});
  group.onchange=draw;
  search.placeholder='Listene eklemek için oyun ara';search.type='search';
  function draw(){
    rows.replaceChildren();
    const q=norm(search.value);
    const names=[...new Set([...Object.keys(d.lists||{}),...items,...Object.keys(d.tracked||{}),...list.map(g=>g.name)])];
    for(const name of names.filter(n=>norm(n).includes(q)&&(!group.value||d.lists?.[n]===+group.value)).slice(0,q?25:20+items.length+Object.keys(d.lists||{}).length)){
      const row=node('section',null,'clItem'),sel=node('select'),g=list.find(x=>x.name===name);
      sel.setAttribute('aria-label',name+' liste');
      status.forEach((s,i)=>sel.add(new Option(s,String(i))));
      sel.value=String(d.lists?.[name]||0);
      sel.onchange=()=>{d.lists??={};if(+sel.value)d.lists[name]=+sel.value;else delete d.lists[name];save(d);if(group.value)draw();};
      row.append(node('b',name),sel);
      if(g)row.append(button(liked(g,d,prefs)?'♥':'♡',e=>like(g,e.currentTarget)));
      if(d.tracked?.[name])row.append(button('Takibi bırak',()=>{track({name});open(3);}));
      rows.append(row);
    }
  }
  search.oninput=draw;main.append(search,group,rows);draw();
  main.append(button('Gizlediğim oyunları geri getir',()=>{delete d.skip;save(d);say('Gizlenen oyunlar tekrar Keşfet’te.');}),button('Haftalık etkinlik geçmişini temizle',()=>{d.events=[];save(d);say('Geçmiş temizlendi.');}));
}
function week(){
  const d=load(),events=(d.events||[]).filter(e=>e.day>day()-7);
  const names=t=>events.filter(e=>e.type===t).map(e=>e.name);
  const top=histogram(names('view'))[0]?.[0],genre=histogram(events.filter(e=>e.type==='view').map(e=>e.genre))[0]?.[0];
  const items=[new Set(names('view')).size+' farklı oyun keşfettin',new Set(names('favorite')).size+' oyunu favoriledin',new Set(names('trailer')).size+' farklı fragman başlattın'];
  if(top)items.push('En çok incelediğin · '+top);
  if(genre)items.push('Favori türün · '+genre);
  const data={title:'Oyun haftam',subtitle:'Son 7 gün · '+new Date().toLocaleDateString('tr'),items,sky:d.sky,face:d.face};
  const stage=node('div'),controls=node('div',null,'clRow');
  let i=0;
  function slide(n){
    i=(n+items.length+1)%(items.length+1);
    stage.replaceChildren(card(i?{...data,title:items[i-1],items:[],subtitle:i+' / '+items.length}:data));
  }
  slide(0);
  controls.append(button('← Önceki',()=>slide(i-1)),button('Özet',()=>slide(0)),button('Sonraki →',()=>slide(i+1)));
  let start;
  stage.ontouchstart=e=>start=e.touches[0].clientX;
  stage.ontouchend=e=>{const dx=start-e.changedTouches[0].clientX;if(Math.abs(dx)>45)slide(i+Math.sign(dx));};
  main.append(stage,controls,node('p','Bu cihazdaki son 7 günün etkinliği. Paylaşılan bağlantı bu özetin sabit bir kopyasını içerir.'),shareButton(data));
}
function dispose(){stop?.();stop=null;main.replaceChildren();say('');}
function open(mode,data){
  dispose();active=mode;dialog.classList.toggle('cinema',mode===0);
  dialog.querySelector('h2').textContent=labels[mode];dialog.scrollTop=0;
  if(!dialog.open)dialog.showModal();
  if(mode===0)feed();
  else if(mode===1)news();
  else if(mode===3)profile();
  else if(mode===4)week();
  else if(mode===6)main.append(node('p','Kullanıcının paylaştığı kart · doğrulanmamış'),card(data));
  else stop=community({mode,db,node,button,box:main,say,day,image,wishes,track,art:n=>games().find(g=>g.name===n)?.imageUrl||metadata({name:n}).shots?.[0]});
}
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.onclose=()=>{if(!dialog.open){dispose();active=-1;}};
let cancelAdmin;
export function adminClub(on){
  cancelAdmin?.();cancelAdmin=null;
  const box=document.getElementById('clubAdmin');box.hidden=!on;
  if(on)cancelAdmin=moderate(db,box,node,button);
}
export function setWishes(value){
  if(JSON.stringify(wishes)===JSON.stringify(value||{}))return;
  wishes=value||{};
  if(active===5&&dialog.open){
    const input=main.querySelector('input'),draft=input?.value||'',focused=document.activeElement===input;
    open(5);
    const next=main.querySelector('input');
    if(next){next.value=draft;if(focused)next.focus();}
  }
}
export function initClub(service,catalogFn,detailFn,orderFn,imgFn){
  db=service;games=catalogFn;details=detailFn;buy=orderFn;clean=imgFn;
  document.querySelectorAll('#clubNav button').forEach((b,i)=>b.onclick=()=>open(i));
  document.addEventListener('click',e=>{if(e.target.closest('[data-club-profile]'))open(3);});
  document.addEventListener('club-log',e=>log(e.detail.game,e.detail.type));
  document.addEventListener('store-update',alertReady);
  document.addEventListener('club-account',()=>{if(dialog.open&&active!==6)dialog.close();alertReady();});
  document.addEventListener('catalogmedia',()=>{if(active===1&&dialog.open)open(1);});
  let currentDay=day();
  setInterval(()=>{if(day()!==currentDay){currentDay=day();if(dialog.open&&[2,4,5].includes(active))open(active);}},30000);
  function shared(){
    if(!location.hash.startsWith('#kart=')||location.hash.length>10000)return;
    try{const obj=JSON.parse(decodeURIComponent(location.hash.slice(6)));if(typeof obj?.title==='string')open(6,obj);}catch{}
  }
  shared();window.addEventListener('hashchange',shared);
}
export function followStore(g){track(g,true);open(3);say('İlan takibi açık. Bildirimler bu tarayıcıda görünür.');}
