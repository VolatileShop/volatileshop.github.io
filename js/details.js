import {offers} from './buy.js?v=54';
let headlines=[];
export const bulletins=()=>headlines;
import {gameLight} from './atmosphere.js?v=54';
import { installPreviews } from './previews.js?v=54';
const panel=document.createElement('dialog');
panel.id='gameDetails';
panel.setAttribute('aria-labelledby','detailTitle');
document.body.append(panel);
const $=s=>panel.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const key=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const info=new Map();
const curated=new Map();
const loaded=fetch('./data/details.json?v=54').then(r=>r.json()).then(data=>{
  for (const [name,entry] of Object.entries(data)) curated.set(key(name),entry);
}).catch(()=>{});
let stamp=0;
async function loadMedia(path){
  const response=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout?.(15000)});
  if(!response.ok)throw Error();
  const data=await response.json();
  if(data.updated>stamp){
    headlines=data.bulletin||[];
    stamp=data.updated;
    info.clear();
    for(const [name,entry] of Object.entries(data.games))info.set(key(name),entry);
    document.dispatchEvent(new Event("catalogmedia"));
  }
}
function syncMedia(){
  const raw='https://raw.githubusercontent.com/VolatileShop/volatileshop.github.io/main/data/game-media.json?v=54';
  return loadMedia(raw).catch(()=>loadMedia('./data/game-media.json')).catch(()=>{});
}
const ready=syncMedia();
setInterval(syncMedia,3600000);
function metadata(g){
  const fixed=curated.get(key(g.name))||{};
  const auto=info.get(key(g.name))||{};
  const data={genre:g.genre,dev:g.dev,steam:g.steam,...fixed,...auto};
  if(fixed.description)data.description=fixed.description;
  if(fixed.genre)data.genre=fixed.genre;
  if(fixed.platform==='PS5')data.platform='PS5';
  return data;
}
let player,streamLib,serial=0,current;
function clearPlayer(){
  player?.destroy();player=null;
  const video=$('video');
  if(video){video.pause();video.removeAttribute('src');video.load();}
}
panel.onclose=()=>{serial++;clearPlayer();panel.replaceChildren();current=null;};
export function refreshHeart(){
  if(!current || !panel.open)return;
  if(current.api.upcoming){
    const item=current.api.status(current.game.id);
    const heart=$('.gdHeart'),alert=$('.gdOrder');
    heart.textContent=item?'♥ Beklediklerimde':'♡ Beklediklerime ekle';
    alert.textContent=item?.alert?'Bildirim açık':'Çıkınca haber ver';
    heart.setAttribute('aria-pressed',String(!!item));
    alert.setAttribute('aria-pressed',String(!!item?.alert));
    return;
  }
  const html=current.api.favoriteButton(current.game);
  const mark=html.includes('aria-pressed="true"');
  const btn=$('.gdHeart');
  btn.hidden=!!document.querySelector('#memberButtons [data-admin]');
  btn.setAttribute('aria-pressed',String(mark));
  btn.textContent=mark?'♥ Favorilerde':'♡ Favorilere ekle';
}
async function startVideo(url,video,failed,preview=null){
  if(url.includes('.m3u8')&&!video.canPlayType('application/vnd.apple.mpegurl')){
    streamLib ??= new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./js/vendor/hls.light.min.js';
      script.onload=resolve;script.onerror=reject;document.head.append(script);
    });
    try{await streamLib;}catch{return failed();}
    if(!video.isConnected || (!preview && !panel.open))return;
    if(!window.Hls?.isSupported())return failed();
    const stream=new window.Hls({enableWorker:false,capLevelToPlayerSize:true,maxBufferLength:preview?5:10});
    if(preview)preview.stream=stream;
    else player=stream;
    stream.on(window.Hls.Events.ERROR,(_,data)=>{if(data.fatal)failed();});
    stream.loadSource(url);stream.attachMedia(video);
  }else video.src=url;
  video.play().catch(e=>{if(e.name!=='AbortError')failed();});
}
export async function showDetails(id,origin,api){
  const turn=++serial;
  await loaded;
  if(!stamp)await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,1200))]);
  if(turn!==serial)return;
  const games=api.games(),game=games.find(g=>g.id===id);
  if(!game)return;
  clearPlayer();
  current={game,api};
  const m=metadata(game),esc=api.esc;
  const text=game.customIntro||(!api.upcoming&&game.intro)||m.description||api.intro(game);
  const dates=api.upcoming?api.dates(game):'';
  const cats=game.variants.map(v=>v.category);
  const genres=m.genre?.toLocaleLowerCase('tr').split(' · ')||[];
  const score=g=>{
    const other=metadata(g);
    const common=other.genre?.toLocaleLowerCase('tr').split(' · ').filter(x=>genres.includes(x))||[];
    return common.length*6 + (m.dev&&m.dev===other.dev?4:0)
      + Number(g.variants.some(v=>cats.includes(v.category))) + (other.modes?.filter(x=>m.modes?.includes(x)).length||0);
  };
  const others=games.filter(g=>g.id!==id).map(g=>({game:g,rank:score(g)}))
    .sort((a,b)=>b.rank-a.rank).slice(0,4).map(item=>item.game);
  const cover=api.image(game.imageUrl);
  const shots=m.shots||[];
  const source=m.platform==='PC'?'Steam':m.platform==='Nintendo'?'Nintendo':'PlayStation';
  const modeNames={solo:'Tek oyunculu',multi:'Çok oyunculu',coop:'Eşli oyun'};
  const facts=[
    ['Oyun modu',!api.upcoming?'Çevrim içi özellikler yok':m.modes?.map(x=>modeNames[x]).filter(Boolean).join(' · ')],
    ['Türkçe',m.tr===false?'Listelenmiyor':m.turkishSupport?.join(' · ')||(m.tr?'Destekleniyor':'')],
    ['Ana hikâye · Tahmini',m.storyTime],
    ['Geliştirici',m.dev]
  ].filter(([,value])=>value);
  const logo=/^\d+$/.test(m.steam)?'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+m.steam+'/logo.png':'';
  const bounds=origin?.getBoundingClientRect();
  panel.style.setProperty('--tone',m.color||(api.upcoming?'hsl('+(parseInt(id.slice(-3),36)%310 || 230)+',85%,75%)':'#9aaaff'));
  panel.innerHTML=`
    <button class="gdClose" aria-label="Detayları kapat" autofocus>×</button>
    <div class="gdMark" aria-hidden="true"><i></i> VOLATILESHOP　 /　 ${api.upcoming?'YAKINDA':'VİTRİN'}</div>
    <section class="gdHero">
      <img class="gdArt" alt="" ${shots[0]||cover?`src="${esc(shots[0]||cover)}"`:'hidden'}>
      <video muted playsinline loop preload="none" aria-hidden="true"></video>
      <div class="gdCopy">
        <div class="gdTags">${cats.map(c=>`<span>${esc(c)}</span>`).join('')}${esc(m.genre||'')}</div>
        ${logo?'<img class="gdLogo" hidden alt="" referrerpolicy="no-referrer">':''}
        <h2 id="detailTitle">${esc(game.name)}</h2>

        <p>${esc(text||game.name+' için mağazadaki platformları incele ve İtemSatış ilanına git.')}</p>
        ${dates}
        <div class="gdActions"><button class="gdOrder">${offers(game).length?'Satın Al':'Takibe al'} &nbsp; →</button><button class="gdHeart"></button>
        ${m.video?'<button class="gdPlay">▷ Fragman</button>':''}</div>
      </div>
      ${shots.length>1?`<div class="gdScenes"><button aria-label="Önceki sahne">‹</button><output></output><button aria-label="Sonraki sahne">›</button></div>`:''}
    </section>
    <div class="gdBody">
      ${facts.length?`<div class="gdOverview">${facts.map(([k,v])=>`<div><small>${k}${m.steam&&['Türkçe','Oyun modu'].includes(k)?' · Steam PC':''}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`:''}
      ${api.upcoming?api.links(game,m):''}
      ${[['Minimum sistem',m.minimum],['Önerilen sistem',m.recommended],['Desteklenen diller',m.languages]].filter(x=>x[1]).map(([k,v])=>`<details class="spec4"><summary>${k}</summary><p>${esc(v)}</p></details>`).join('')}
      ${m.gameplay&&m.gameplay!==m.video?'<button class="spec4" id="play4">▶ Oynanış videosu</button>':''}
      ${shots.length?`<h3>Oyun içinden</h3><div class="gdGallery">${shots.map((src,i)=>`<button aria-label="Görsel ${i+1}"><img loading="lazy" alt="" src="${esc(src.replace('.1920x1080.', '.600x338.'))}"></button>`).join('')}</div>`:''}
      ${m.source?`<div class="gdFacts"><a href="${esc(m.source)}" target="_blank" rel="noopener noreferrer">${source} sayfası ↗</a>
</div>`:''}
      ${m.pc?`<details><summary>Minimum sistem gereksinimleri · PC</summary><dl>${Object.entries(m.pc).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details>`:''}
      ${others.length?`<h3>Bunlar da ilgini çekebilir</h3><div class="gdOthers">${others.map(g=>`<button>${api.image(g.imageUrl)?`<img loading="lazy" alt="" src="${esc(api.image(g.imageUrl))}">`:'<span class="gdBlank" aria-hidden="true">✦</span>'}${esc(g.name)}</button>`).join('')}</div>`:''}
    </div>
    <dialog class="gdZoom" aria-label="Ekran görüntüleri"><img alt=""><button aria-label="Galeriyi kapat">×</button><button aria-label="Önceki">‹</button><button aria-label="Sonraki">›</button><output></output></dialog>`;
  gameLight(panel,game,m,cover);
  panel.classList.toggle('gdStore',!api.upcoming);
  if(logo){
    const brand=$('.gdLogo');
    brand.onload=()=>{brand.hidden=false;};
    brand.src=logo;
  }
  if(!panel.open)panel.showModal();
  document.dispatchEvent(new CustomEvent('guide5',{detail:{game,m,panel}}));
  document.dispatchEvent(new CustomEvent('club-log',{detail:{game,type:'view'}}));
  api.viewed?.(game);
  panel.scrollTop=0;
  $('.gdClose').focus({preventScroll:true});
  $('.gdClose').onclick=()=>panel.close();
  const hero=$('.gdHero'),art=$('.gdArt'),video=$('video'),play=$('.gdPlay');
  art.onerror=()=>{
    if(cover && art.src!==cover)art.src=cover;
    else art.hidden=true;
  };
  if($('#play4'))$('#play4').onclick=()=>{
    const v=document.createElement('video');v.controls=true;v.playsInline=true;v.autoplay=true;
    video.pause();$('#play4').replaceWith(v);v.className='spec4';
    const handle={};startVideo(m.gameplay,v,()=>v.replaceWith('Video şu anda açılamıyor.'),handle);
    panel.addEventListener('close',()=>{v.pause();handle.stream?.destroy();v.remove();},{once:true});
  };
  if(shots.length>1){
    const [back,forward]=panel.querySelectorAll('.gdScenes button');
    const counter=$('.gdScenes output');
    let scene=0;
    const two=n=>String(n).padStart(2,'0');
    counter.textContent='01 / '+two(shots.length);
    function step(delta){
      video.pause();
      hero.classList.remove('playing');
      scene=(scene+delta+shots.length)%shots.length;
      art.hidden=false;
      art.src=shots[scene];
      counter.textContent=two(scene+1)+' / '+two(shots.length);
      if(!reduce.matches)art.animate([{opacity:.4},{opacity:1}],{duration:420});
    }
    back.onclick=()=>step(-1);
    forward.onclick=()=>step(1);
  }
  if(art.complete&&!art.naturalWidth)art.onerror();
  if(!reduce.matches&&bounds){
    const {left,top,width,height}=bounds;
    panel.animate([{clipPath:`inset(${top}px ${innerWidth-left-width}px ${innerHeight-top-height}px ${left}px round 16px)`},{clipPath:'inset(0px 0px 0px 0px round 0px)'}],{duration:390,easing:'cubic-bezier(.2,.75,.22,1)'});
  }
  if(api.upcoming){
    $('.gdOrder').onclick=()=>api.follow(id,true);
    $('.gdHeart').onclick=()=>api.follow(id,false);
    refreshHeart();
  } else {
  $('.gdOrder').onclick=()=>{
    panel.close();
    api.order(game.variants.find(v=>v.category===api.category)?.id||id);
  };
  refreshHeart();
  $('.gdHeart').onclick=()=>{
    if(api.favoriteButton(game))api.toggle(id);
    else {panel.close();document.querySelector('#memberButtons button')?.click();}
  };
  }
  if(play){
    video.muted=true;
    let started=false;
    const fail=()=>{
      if(!video.isConnected || !panel.open)return;
      hero.classList.remove('playing');
      play.textContent='Fragmana git ↗';
      play.onclick=()=>window.open(m.source,'_blank','noopener,noreferrer');
      player?.destroy();player=null;
    };
    video.onerror=fail;
    video.addEventListener('playing',()=>document.dispatchEvent(new CustomEvent('club-log',{detail:{game,type:'trailer'}})),{once:true});
    video.onplaying=()=>{hero.classList.add('playing');play.textContent='Ⅱ Durdur';};
    video.onpause=()=>{hero.classList.remove('playing');play.textContent='▷ Fragman';};
    play.onclick=()=>{
      if(!started){started=true;startVideo(m.video,video,fail);}
      else if(video.paused)video.play().catch(fail);
      else video.pause();
    };
    if(!reduce.matches&&!navigator.connection?.saveData)play.click();
  }
  const zoom=$('.gdZoom');
  let selected=0;
  function slide(i){
    selected=(i+shots.length)%shots.length;
    zoom.querySelector('img').src=shots[selected];
    zoom.querySelector('img').alt=game.name+' · '+(selected+1);
    zoom.querySelector('output').textContent=(selected+1)+' / '+shots.length;
  }
  let start;
  zoom.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null;};
  zoom.ontouchend=e=>{
    if(!start||e.touches.length)return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    if(Math.abs(dx)>Math.max(45,Math.abs(e.changedTouches[0].clientY-start.clientY)))slide(selected+(dx<0?1:-1));
    start=null;
  };
  const [exit,prev,next]=zoom.querySelectorAll('button');
  exit.onclick=()=>zoom.close();prev.onclick=()=>slide(selected-1);next.onclick=()=>slide(selected+1);
  zoom.onkeydown=e=>{if(e.key==='ArrowLeft')prev.click();if(e.key==='ArrowRight')next.click();};
  panel.querySelectorAll('.gdGallery button').forEach((btn,i)=>{
    btn.onclick=()=>{video.pause();slide(i);zoom.showModal();};
    btn.firstChild.onerror=()=>{btn.firstChild.onerror=null;btn.firstChild.src=shots[i];};
  });
  panel.querySelectorAll('.gdOthers button').forEach((btn,i)=>btn.onclick=()=>showDetails(others[i].id,btn,api));
}

installPreviews(name=>metadata({name}),startVideo);

export { metadata, startVideo, loaded };
