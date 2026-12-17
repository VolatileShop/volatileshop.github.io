import {metadata,bulletins} from './details.js?v=54';
import {preferences,memberScope} from './member.js?v=54';
import {upcoming,calendarDetails,followedNames} from './calendar.js?v=54';
import {offers} from './buy.js?v=54';
import {connect,pulse,pushOptions,leaderboard,eventFans} from './live.js?v=54';
const $=s=>document.querySelector(s),root=document.documentElement;
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function btn(label,fn){const n=el('button',label);n.type='button';n.onclick=fn;return n}
const box=el('dialog'),body=el('section'),title=el('h2'),topbar=el('header');
box.id='studioBox';title.id='sTitle';box.setAttribute('aria-labelledby',title.id);
const close=btn('×',()=>box.close());close.setAttribute('aria-label','Kapat');
topbar.append(title,close);box.append(topbar,body);document.body.append(box);
let games,details,clean,db,timer,mode;
const today=()=>new Date(Date.now()+(db?.offset||0)+10800000).toISOString().slice(0,10);
const season=()=>today().slice(0,7);
const key=()=> 'vs.studio.'+memberScope();
const mem=new Map();
function data(){if(!mem.has(key())){let d;try{d=JSON.parse(localStorage.getItem(key()))}catch{}mem.set(key(),d||{})}return mem.get(key())}
function save(){try{localStorage.setItem(key(),JSON.stringify(data()))}catch{}}
const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
const available=g=>g.variants?.some(v=>offers(v).length);
const library=()=>[...games(),...upcoming().map(g=>({...g,soon:true,imageUrl:g.image}))];
export function personalOrder(rows){
 if(!games||data().personal===false)return rows;
 const fav=preferences().saved;if(!fav.size)return rows;
 const genres=new Set(rows.filter(g=>fav.has(g.id)).map(g=>metadata(g).genre).filter(Boolean));
 const score=g=>fav.has(g.id)?2:+genres.has(metadata(g).genre);
 return rows.map(g=>[g,score(g)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
}
function visit(g){box.close();if(g.soon)calendarDetails(g.id,null,'Tümü');else details(g.id,null)}
function tile(g,reason){
 const b=btn('',()=>visit(g)),im=el('img'),info=el('span');im.alt='';im.loading='lazy';im.src=clean(g.imageUrl)||'./assets/logo.jpg';im.onerror=()=>{im.onerror=null;im.src='./assets/logo.jpg'};
 info.append(el('strong',g.name),el('small',reason));b.className='sTile';b.append(im,info,el('b','↗'));return b;
}
const topics=[
 [/gta|acik dunya|serbest|open world/,'Açık dünya',/gta|grand theft|acik dunya|open world|red dead|cyberpunk|forza horizon|watch dogs|far cry/],
 [/kork|gerilim/,'Korku',/horror|kork|silent hill|resident evil/],
 [/arkadas|birlikte|iki kisi|esli|coop/,'Birlikte oyun',/coop|multi|esli|cok oyunculu/],
 [/futbol|spor|dovus/,'Spor ve dövüş',/spor|sport|ufc|fc \d|futbol|kombat|fighting/],
 [/yaris|araba/,'Yarış',/racing|yaris|forza/],
 [/silah|savas|fps|nisanci/,'Nişancı',/fps|tps|shooter|nisanci|call of duty/],
 [/hikaye|macera|senaryo/,'Macera',/hikaye|narrative|macera|adventure|uncharted/],
 [/aksiyon|action|gta/,'Aksiyon',/action|aksiyon|gta|phantom blade/],
 [/strateji|taktik/,'Strateji',/strategy|strateji|taktik/],
 [/rpg|rol yap/,'Rol yapma',/rpg|rol yap/]];
function assistant(){
 const form=el('form'),input=el('input'),results=el('div'),chips=el('div',null,'sRow');
 input.placeholder='GTA gibi açık dünyada geçen bir oyun…';input.maxLength=150;input.required=true;
 form.append(input,el('button','Bul ↗'));body.append(el('p','Oyun, platform veya tür söyle. Öneriler bu cihazda hazırlanır.'),form,chips,results);
 for(const t of ['GTA gibi','Arkadaşımla oynayacağım','Türkçe korku'])chips.append(btn(t,()=>{input.value=t;form.requestSubmit()}));
 form.onsubmit=e=>{
  e.preventDefault();results.replaceChildren();const q=norm(input.value),fav=preferences().saved;
  if(/online|cevrim ici|arkadas|birlikte|coop|iki kisi/.test(q)){
   results.append(el('p','Satışlarımız çevrim içi özellikleri desteklemiyor. Mağazada tek oyunculu bir oyun veya tür arayabilirsin.'));return;
  }
  const requested=topics.filter(([test])=>test.test(q)),words=q.split(/\W+/).filter(w=>w.length>2);
  const taste=new Set(games().filter(g=>fav.has(g.id)).map(g=>metadata(g).genre).filter(Boolean));
  const rows=[];
  for(const g of library()){
   const m=metadata(g),name=norm(g.name),str=norm([name,m.genre,m.description,m.modes,g.intro].join(' '));
   const platform=norm((g.platforms||g.variants.map(v=>v.category)).join(' '));
   if(/turkce/.test(q)&&!(m.tr||m.turkishSupport?.length))continue;
   const target=q.match(/\b(ps5|ps4|psn|steam|pc|xbox|switch)\b/)?.[0];
   if(target&&!platform.includes(target)&&!(target==='pc'&&platform.includes('steam')))continue;
   const tags=requested.filter(t=>t[2].test(str)).map(t=>t[1]);
   const hit=words.some(w=>name.includes(w));
   if(!tags.length&&!hit&&(requested.length||(!target&&!q.includes('turkce'))))continue;
   if(hit)tags.push('İsim eşleşmesi');if(taste.has(m.genre))tags.push('Favorilerine benzer');
   if(m.tr&&q.includes('turkce'))tags.push('Türkçe');
   rows.push({g,score:tags.length*3+(available(g)?5:g.soon?0:2),reason:[available(g)?'Satışta':g.soon?'Yakında':'Mağaza',...tags,target].filter(Boolean).join(' · ')});
  }
  for(const {g,reason} of rows.sort((a,b)=>b.score-a.score).slice(0,8))results.append(tile(g,reason));
  if(!rows.length)results.append(el('p','Eşleşme yok. Başka bir tür veya oyun adı dene.'));
  else task('ask');
 };input.focus();
}
const quests={chest:['Sandık aç',10],riddle:['Günlük tahmini çöz',15],ask:['Asistanla oyun bul',20],view:['Bir oyunu incele',25],trailer:['Fragman izle',30],event:['Çıkışları keşfet',15],favorite:['Favorine ekle',30]};
function progress(){
 const d=data();if(d.month!==season()){d.month=season();d.days={};d.xp=0;d.reward=0}
 return d;
}
function task(id){
 if(!quests[id])return;
 const d=progress(),day=today(),log=d.days[day]??={};
 if(log[id])return;log[id]=1;d.xp+=quests[id][1];
 const week=Math.floor((Date.parse(day)/86400000+3)/7);
 if(Object.keys(d.days).filter(k=>Math.floor((Date.parse(k)/86400000+3)/7)===week).length>=3&&d.bonus!==week){d.xp+=120;d.bonus=week}
 save();welcome();
}
const levels=[[1,'Yeni Oyuncu','✧'],[5,'Kâşif','✦'],[10,'Koleksiyoncu','◆'],[25,'Elite','✪'],[50,'Legendary','⚡'],[100,'Volatile Master','♛']];
function pass(){
 const d=progress(),lv=Math.min(100,1+Math.floor(d.xp/30)),hero=el('div',null,'sHero'),meter=el('progress');
 meter.max=30;meter.value=lv===100?30:d.xp%30;
 hero.append(el('small',season()+'　/　SEZON'),el('h3','Seviye '+lv+'　·　'+d.xp+' XP'),meter);
 body.append(hero,el('h3','Bugünün görevleri'));
 for(const [id,[label,xp]] of Object.entries(quests))body.append(el('p',(d.days[today()]?.[id]?'✓ ':'○ ')+label+'　+'+xp+' XP'));
 body.append(el('p','Haftalık görev · Aynı hafta 3 farklı gün görev yap, 120 XP kazan.'),el('h3','Profil simgesi ve çerçeve'));
 for(const [i,[need,label,icon]] of levels.entries()){
  const b=btn(icon+'　'+label+' · Sv. '+need+(d.reward===i?'　✓':''),()=>{d.reward=i;save();welcome();open('pass')});b.disabled=lv<need;body.append(b);
 }
 body.append(el('p','Kozmetik ödüller bu tarayıcıda saklanır. Sezon her ay yenilenir.'));
 leaderboard(body,d,{el,btn,save});
}
function eventPage(){
 const list=upcoming().filter(g=>/^\d{4}-\d\d-\d\d$/.test(g.when)).sort((a,b)=>a.when.localeCompare(b.when));
 if(!list.length){body.append(el('p','Kesinleşmiş tarih bekleniyor.'));return}
 const picker=el('select'),hero=el('div',null,'sHero'),news=el('div');picker.setAttribute('aria-label','Çıkış seç');
 list.forEach((g,i)=>picker.add(new Option(g.name+' · '+g.when,i)));
 const focus=list.findIndex(g=>g.id===data().eventId||(!data().eventId&&/gta 6|grand theft auto vi/i.test(g.name)));if(focus>=0)picker.selectedIndex=focus;
 function draw(){
  clearInterval(timer);const g=list[picker.selectedIndex],clock=el('h3'),url=clean(g.image);
  hero.style.backgroundImage=url?'linear-gradient(90deg,#090e24 5%,#090e2480),url('+JSON.stringify(url)+')':'';
  function tick(){
   const s=Math.floor((Date.parse(g.when+'T00:00:00+03:00')-Date.now()-(db.offset||0))/1000);
   clock.textContent=s<=0?'Çıkış günü geldi!':Math.floor(s/86400)+' gün '+[s/3600,s/60,s].map((n,i)=>String(Math.floor(n)%(i?60:24)).padStart(2,'0')).join(' : ');
  }
  tick();timer=setInterval(tick,1000);
  hero.replaceChildren(el('small',g.platforms.join(' · ')),el('h2',g.name),clock,btn('Fragman ve takip ↗',()=>visit({...g,soon:true})));
  eventFans(hero,g,btn);
  news.replaceChildren();
  for(const n of bulletins().filter(n=>n.name===g.name&&n.url.startsWith('https://store.steampowered.com/news/')).slice(0,4)){
   const a=el('a',n.title+' ↗');a.href=n.url;a.target='_blank';a.rel='noopener noreferrer';news.append(a);
  }
 }
 picker.onchange=()=>{data().eventId=list[picker.selectedIndex].id;save();draw()};body.append(picker,hero,el('p','Türkiye saatiyle çıkış gününe kalan süre. Açılış saati platforma göre değişebilir.'),news);
 draw();task('event');
}
function support(){
 const log=el('div',null,'chat4'),form=el('form'),input=el('input'),chips=el('div',null,'sRow');
 log.setAttribute('role','log');input.placeholder='Sorunu kısaca yaz…';input.maxLength=200;input.required=true;
 const answers=[
 [/siparis|teslim|odeme|iade|gecik/,'Ödeme ve teslimat için İtemSatış sipariş detayındaki satıcı sohbetini kullan. Mağaza yönlendirmesi tek başına satın alma onayı sayılmaz.'],
 [/satin|fiyat|ilan/,'Oyun kartından Satın Al seçeneğine dokun. İlanı seçip İtemSatış kullanıcı adını yaz. Fiyatı ve ödeme adımını İtemSatış’ta görebilirsin.'],
 [/giris|sifre|uye|hesap/,'Giriş Yap ekranında Google veya e-posta seçeneğini kullan. E-postanı doğruladıktan sonra doğrulama durumunu yenile. Şifreni unuttuysan sıfırlama bağlantısı iste.'],
 [/bildirim|takip/,'Yakında bölümünde oyun detayını açıp zili etkinleştir. Cihaz bildirimlerini Tercihler’den yönetebilirsin.'],
 [/pass|seviye/,'Volatile Pass ekranında günlük görevleri görürsün. İlerleme bu tarayıcıda saklanır.'],
 [/oyun|oneri/,'Oyun bul düğmesine dokunup istediğin türü veya sevdiğin oyunu yaz. Eksik oyunları Oyun İste bölümünden önerebilirsin.']];
 function reply(q){
  log.append(el('p',q,'mine4'),el('p',answers.find(([r])=>r.test(norm(q)))?.[1]||'Bu soruyu yanıtlayamadım. Satıcıyla görüşmek için İtemSatış sipariş ekranındaki mesaj bölümünü aç.'));
  log.scrollTop=log.scrollHeight;
 }
 for(const t of ['Satın alma','Teslimat','Giriş','Bildirimler'])chips.append(btn(t,()=>reply(t)));
 form.append(input,el('button','Gönder'));form.onsubmit=e=>{e.preventDefault();if(input.value.trim())reply(input.value);input.value=''};
 body.append(el('small','OTOMATİK DESTEK · BU CİHAZDA'),el('p','Merhaba! Nasıl yardımcı olabilirim? Şifre, kod veya kişisel bilgi yazma. Mesajların bir temsilciye iletilmez.'),chips,log,form);input.focus();
}
function toggle(label,value,change){
 const l=el('label'),c=el('input');c.type='checkbox';c.checked=value;c.onchange=()=>change(c.checked);l.append(c,label);return l;
}
function prefs(){
 const d=data(),themes=el('div',null,'sRow');
 for(const [name,color] of [['Aurora','#89dfff'],['Orkide','#dfacff'],['Nane','#66f6c6'],['Mercan','#ffa992']])themes.append(btn(name,()=>{d.color=color;save();welcome()}));
 body.append(el('h3','Renk teması'),themes,toggle('Hafif mod',lite(),on=>{d.lite=on;save();welcome();document.dispatchEvent(new Event('lite4'))}),toggle('Favorilerimi vitrinde öne çıkar',d.personal!==false,on=>{d.personal=on;save();$('#searchGamesInput').dispatchEvent(new Event('input'));welcome()}),toggle('Favori oyun kapağını karşılama alanında kullan',!!d.wall,on=>{d.wall=on;save();welcome()}));
 pushOptions(body,{el,btn,toggle},()=>[...games().filter(g=>preferences().saved.has(g.id)).map(g=>g.name),...followedNames(),...trackedNames()]);
}
const lite=()=>data().lite??!!(navigator.connection?.saveData||navigator.deviceMemory<=2||matchMedia('(prefers-reduced-motion: reduce)').matches);
function welcome(){
 const d=progress(),hello=$('#hello4'),saved=preferences().saved,fav=games().find(g=>saved.has(g.id)),[_,label,icon]=levels[d.reward]||levels[0];
 root.style.setProperty('--ice',d.color||'#89dfff');root.classList.toggle('lite4',lite());
 let nick;
 try{nick=JSON.parse(localStorage.getItem('vs.club.1.'+memberScope())||'{}').nick}catch{}
 root.dataset.pass=icon+' '+label;
 const nickname=nick||db.auth?.currentUser?.displayName?.split(' ')[0]||'Oyuncu';
 const name=btn(icon+'　'+nickname+'　·　'+label,()=>open('pass'));name.className='crest4';name.style.setProperty('--rank',d.reward*50+'deg');
 hello.replaceChildren(name);
 const url=d.wall&&clean(fav?.imageUrl);hello.style.backgroundImage=url?'linear-gradient(90deg,#0b1025,#11163180),url('+JSON.stringify(url)+')':'';
 if(fav&&d.personal!==false)hello.append(btn('♥ '+fav.name+' ↗',()=>visit(fav)));
 hello.append(btn('Bildirimler ↗',()=>$('#inboxBell').click()));
}
const pages={ask:['Oyun bul',assistant],event:['Çıkış takvimi',eventPage],pass:['Volatile Pass',pass],prefs:['Tercihler',prefs],help:['Destek sohbeti',support],pulse:['Mağazanın nabzı',()=>pulse(body,{el,btn,tile,games})]};
function open(id){
 mode=id;clearInterval(timer);title.textContent=pages[id][0];body.replaceChildren();if(!box.open)box.showModal();pages[id][1]();box.scrollTop=0;
}
export function studio(service,catalog,detail,safe){
 db=service;games=catalog;details=detail;clean=safe;
 for(const b of document.querySelectorAll('[data-v]'))b.onclick=()=>open(b.dataset.v);
 box.onclose=()=>{clearInterval(timer);mode=null};
 document.addEventListener('club-account',()=>{box.close();welcome()});
 document.addEventListener('store-update',welcome);
 document.addEventListener('fav4',welcome);
 $('#club').addEventListener('close',welcome);
 document.addEventListener('catalogmedia',()=>{if(mode==='event'&&box.open)open('event')});
 document.addEventListener('club-log',e=>task(e.detail.type));
 welcome();connect(games);
}
function trackedNames(){try{return Object.keys(JSON.parse(localStorage.getItem('vs.club.1.'+memberScope())||'{}').tracked||{})}catch{return []}}
export {task,progress,today,save,open as studioOpen};
