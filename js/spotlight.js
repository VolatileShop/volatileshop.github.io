import {offers} from './buy.js?v=66';
import {metadata,startVideo,loaded} from './details.js?v=66';
const intros = new Map([
  ['FC 27', 'İlk düdükten son dakikaya kadar sahanın ritmini sen belirle.'],
  ['Rayman Legends Retold', 'Rayman’la renkli dünyalarda ritmi yakala, engelleri tek hamlede aş.'],
  ['UFC 6', 'Oktagona adım at, rakibinin açığını yakala ve maçı kendi stilinle bitir.'],
  ['Phantom Blade Zero Deluxe Edition', 'Karanlık bir kung fu dünyasında kılıcınla ölümcül bir komplonun izini sür.'],
  ['Call of Duty Modern Warfare 4', 'Takımınla cepheye dön ve her saniyenin önemli olduğu operasyonlara katıl.']
]);
export function introFor(game) {
  return typeof game.intro === 'string' && game.intro.trim() || intros.get(game.name) || '';
}

const root = document.querySelector('#spotlight');
const slides = root.querySelector('#features');
const steps = root.querySelector('#featureSteps');
const controls = root.querySelector('#featureControls');
const auto = root.querySelector('#autoGame');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const sound=root.querySelector('#featureSound');
const conserve=()=>motion.matches||navigator.connection?.saveData;
let paused=!!conserve(), visible=false, blocked=false, audible=false;
let current=0, start, session, games=[], progress, enabled=!conserve();
const count=()=>games.length;
const hold=()=>!visible||blocked||document.hidden||document.body.classList.contains('showCalendar')||
  !!document.querySelector('dialog[open],.vsIntro,.modal-backdrop:not(.hidden)');

function updateSound(){
  sound.title=audible?'Sesi kapat':'Sesi aç';
  sound.setAttribute('aria-label',sound.title);
  root.querySelector('#soundWave').setAttribute('d',audible?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6');
}
function release(){
  const previous=session;
  session=null;
  sound.hidden=true;
  if(!previous)return;
  previous.stream?.destroy();
  previous.video.remove();
  previous.video.pause();
  previous.video.removeAttribute('src');
  previous.video.load();
}
function sync(){
  if(!count())return;
  const idle=hold();
  auto.title=paused?'Vitrini oynat':'Vitrini duraklat';
  auto.setAttribute('aria-label',auto.title);
  auto.querySelector('path').setAttribute('d',paused?'M7 4v16l12-8Z':'M8 5v14M16 5v14');
  if(idle||paused){
    progress?.pause();
    if(idle) {
      audible=false;
      release();
    } else {
      session?.video.pause();
      session?.stream?.stopLoad();
    }
    return;
  }
  progress?.play();
  if(session){
    if(session.stopped){
      session.stopped=false;
      session.stream?.startLoad();
      session.video.play().catch(()=>{});
    }
    return;
  }
  const game=games[current], media=metadata(game);
  if(!enabled||!media.video||document.documentElement.classList.contains('lite4'))return;
  const video=document.createElement('video');
  const item=session={video};
  video.playsInline=true;
  video.muted=!audible;
  video.defaultMuted=true;
  video.disablePictureInPicture=true;
  video.setAttribute('aria-hidden','true');
  const fail=()=>{if(item===session)release();};
  video.onerror=fail;
  video.onplaying=()=>{
    if(item!==session)return;
    if(paused){video.pause();item.stopped=true;return;}
    video.classList.add('playing');
    sound.hidden=false;
    updateSound();
  };
  video.onended=()=>count()>1?select(current+1):release();
  slides.children[current].querySelector('.feature-art').append(video);
  startVideo(media.video,video,fail,item);
}
function select(index){
  if(!count())return;
  progress?.cancel();
  release();
  audible=false;
  root.style.setProperty('--direction',index<current?-1:1);
  current=(index+count())%count();
  const game=games[current],media=metadata(game);
  root.style.setProperty('--accent',media.color||'#75daff');
  if(!media.color&&game.imageUrl&&!conserve()&&!document.body.classList.contains("showCalendar"))window.shopIntro?.analyze(game.imageUrl,game.name,'auto').then(({hue})=>{
    if(game===games[current]&&Number.isInteger(hue))root.style.setProperty('--accent','hsl('+hue+',90%,74%)');
  });
  [...slides.children].forEach((item,i)=>{
    item.inert=i!==current;
    item.setAttribute('aria-hidden',i!==current);
    steps.children[i].setAttribute('aria-current',i===current);
  });
  if(count()>1){
    progress=steps.children[current].querySelector('i').animate(
      [{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:12000,fill:'both'});
    progress.onfinish=()=>select(current+1);
  }else progress=null;
  sync();
}
root.querySelector('#backGame').onclick=()=>select(current-1);
root.querySelector('#nextGame').onclick=()=>select(current+1);
auto.onclick=()=>{
  paused=!paused;
  if(!paused)enabled=true;
  if(session)session.stopped=paused;
  sync();
};
sound.onclick=()=>{
  if(!session)return;
  audible=!audible;
  session.video.muted=!audible;
  updateSound();
};
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting&&entry.intersectionRatio>=.18;sync();
},{threshold:[0,.18]}).observe(root);
let wasBlocked=false;
new MutationObserver(()=>{
  const now=hold();
  if(wasBlocked!==now){wasBlocked=now;sync();}
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','class']});
document.addEventListener('cardPlayback',e=>{blocked=e.detail;sync();});
document.addEventListener('visibilitychange',sync);
motion.addEventListener('change',()=>{paused=!!conserve();enabled=!paused;release();sync();});
root.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    select(current + (e.key === 'ArrowLeft' ? -1 : 1));
  }
};
root.onpointerdown = e => {
  if (!e.isPrimary || e.target.closest('button')) return;
  root.setPointerCapture(e.pointerId);
  start = e;
};
root.onpointercancel = () => { start = null; };
root.onpointerup = e => {
  if (start?.pointerId !== e.pointerId) return;
  const dx = e.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(35, Math.abs(e.clientY - start.clientY))) select(current + (dx < 0 ? 1 : -1));
  start = null;
};
export function showLatest(list,safeUrl,openDetails,buy) {
  progress?.cancel();
  release();
  games=list;
  slides.replaceChildren();
  steps.replaceChildren();
  root.hidden=!games.length;
  controls.hidden=games.length<2;
  games.forEach((game,i)=>{
    const item=document.createElement('article');
    item.innerHTML=`
      <div class="feature-art"><img alt="" draggable="false"></div>
      <div class="feature-copy">
        <div class="feature-label">VOLATILE TV　/　YENİ <span></span></div>
        <h2><strong></strong> <span>şimdi mağazamızda</span></h2>
        <p></p>
        <button type="button" class="featureMore" aria-haspopup="dialog">Detaylar <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19L19 5M6 5H19V18"/></svg></button>
      </div>`;
    item.querySelector('.feature-label span').textContent=game.variants.map(v=>v.category).join(' · ');
    item.querySelector('strong').textContent=game.name;
    item.querySelector('p').textContent=introFor(game)||metadata(game).description||'Oyun bilgilerini ve platform seçeneklerini keşfet.';
    item.querySelector('button').onclick=()=>openDetails(game.id,item);
    const step=document.createElement('button');
    step.type='button';
    step.innerHTML='<img alt="" draggable="false"><i></i>';
    step.setAttribute('aria-label',game.name+' oyununu göster');
    step.onclick=()=>select(i);
    const cover=safeUrl(game.imageUrl)||'./assets/hero-bg.jpg';
    for(const img of [item.querySelector('img'),step.querySelector('img')]){
      img.onerror=()=>{img.onerror=null;img.src='./assets/hero-bg.jpg';};
      img.src=cover;
    }
    const actions=document.createElement('div');
    actions.className='tvActions';
    const detail=item.querySelector('.featureMore');
    detail.before(actions);actions.append(detail);
    const trailer=document.createElement('button');
    trailer.textContent='▶ Fragman';trailer.hidden=true;
    trailer.onclick=async()=>{
      await openDetails(game.id,item);
      document.querySelector('#gameDetails[open] .gdPlay')?.click();
    };
    actions.prepend(trailer);
    const variant=game.variants.find(v=>offers(v).length)||game.variants[0];
    if(variant){
      const cta=document.createElement('button');cta.textContent='Talep Et ↗';
      cta.className='tvBuy';cta.onclick=()=>buy(variant.id);actions.append(cta);
    }
    function decorate(){
      const m=metadata(game);trailer.hidden=!m.video;
      if(/^\d+$/.test(m.steam)&&!item.querySelector('.tvLogo')){
        const logo=new Image();logo.alt='';logo.className='tvLogo';logo.hidden=true;
        logo.onload=()=>logo.hidden=false;
        logo.src='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+m.steam+'/logo.png';
        item.querySelector('.feature-art').append(logo);
      }
    }
    item.refreshTV=decorate;decorate();loaded.then(decorate);
    slides.append(item);steps.append(step);
  });
  select(0);
  loaded.then(()=>{if(games===list&&!session&&count()){root.style.setProperty('--accent',metadata(games[current]).color||root.style.getPropertyValue('--accent'));sync();}});
}
document.addEventListener('lite4',()=>{release();sync()});
document.addEventListener('catalogmedia',()=>{
 for(const slide of slides.children)slide.refreshTV?.();
 if(count()&&!session)sync();
});
