// One active preview across both grids. Keep trailer requests off the initial load.
export function installPreviews(getMedia, startVideo) {
  const selector = '.game-card,.calCard';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = new Map();
  let active, blocked, frame;

  function stop() {
    const item = active;
    if (!item) return;
    active = null;
    clearTimeout(item.timer);
    clearTimeout(item.limit);
    cancelAnimationFrame(frame);
    item.card.classList.remove('liveCard','previewing','waitingPreview');
    item.stream?.destroy();
    if (item.video) {
      item.video.remove();
      item.video.removeAttribute('src');
      item.video.load();
      document.dispatchEvent(new CustomEvent("cardPlayback",{detail:false}));
    }
  }

  function tilt(e) {
    const item = active;
    if (!item || item.touch || reduced.matches) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const card = item.card, rect = card.getBoundingClientRect();
      const x = (e.clientX-rect.left)/rect.width, y = (e.clientY-rect.top)/rect.height;
      card.style.setProperty('--rx', (0.5-y)*7+'deg');
      card.style.setProperty('--ry', (x-0.5)*9+'deg');
      card.style.setProperty('--shineX', x*100+'%');
      card.style.setProperty('--shineY', y*100+'%');
    });
  }

  async function illuminate(item) {
    const img = item.card.querySelector('img');
    const src = img?.currentSrc || img?.src;
    if (!src || navigator.connection?.saveData || !window.shopIntro) return;
    if (!colors.has(src)) {
      if (colors.size >= 100) colors.clear();
      colors.set(src, window.shopIntro.analyze(src,'','auto'));
    }
    const {hue} = await colors.get(src);
    if (active===item && Number.isInteger(hue))
      item.card.style.setProperty('--glow','hsl('+hue+',95%,67%)');
  }

  function play(item) {
    if(active!==item || !item.card.isConnected || document.hidden || document.querySelector('dialog[open]')) return stop();
    const {video:url} = getMedia(item.name);
    item.card.classList.remove('waitingPreview');
    if(!url) return;
    if(item.touch) blocked=item.card;
    document.dispatchEvent(new CustomEvent("cardPlayback",{detail:true}));
    const video = item.video = document.createElement('video');
    video.className='cardTrailer';
    video.muted=true;
    video.defaultMuted=true;
    video.playsInline=true;
    video.disablePictureInPicture=true;
    video.setAttribute('aria-hidden','true');
    const end=()=>{if(active===item)stop();};
    video.onplaying=()=>{if(active===item)item.card.classList.add('previewing');};
    video.onended=video.onerror=end;
    item.cover.insertBefore(video,item.button);
    item.limit=setTimeout(end,30000);
    startVideo(url,video,end,item);
  }

  function begin(e,card,touch) {
    stop();
    const button=card.querySelector('.gdOpen');
    if(!button || document.querySelector('dialog[open],.vsIntro'))return;
    const name=card.querySelector('h3').textContent.trim();
    const item=active={card,button,name,touch,cover:button.parentElement,x:e.clientX,y:e.clientY,id:e.pointerId};
    const media=getMedia(name);
    card.style.setProperty('--glow',media.color||'hsl('+((name.codePointAt(0)*17+name.length*23)%360)+',88%,69%)');
    card.classList.add('liveCard');
    tilt(e);
    const allow=!document.documentElement.classList.contains('lite4') && (touch || (!reduced.matches && !navigator.connection?.saveData));
    if(allow && media.video)card.classList.add('waitingPreview');
    item.timer=setTimeout(()=>{
      illuminate(item);
      if(allow)play(item);
    },touch?550:1500);
  }

  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse'||active?.touch)return;
    const card=e.target.closest(selector);
    if(card && active?.card!==card)begin(e,card,false);
  });
  document.addEventListener('pointerout',e=>{
    if(active && !active.touch && !active.card.contains(e.relatedTarget))stop();
  });
  document.addEventListener('pointerdown',e=>{
    blocked=null;
    if(!e.isPrimary || e.pointerType==='mouse')return stop();
    const card=e.target.closest('.gdOpen')?.closest(selector);
    if(card)begin(e,card,true);
  },true);
  document.addEventListener('pointermove',e=>{
    if(!active || e.pointerId!==active.id)return;
    if(active.touch && Math.hypot(e.clientX-active.x,e.clientY-active.y)>13)stop();
    else tilt(e);
  },{passive:true});
  document.addEventListener('contextmenu',e=>{
    if(active?.touch && active.card.contains(e.target))e.preventDefault();
  });
  document.addEventListener('pointerup',()=>{if(active?.touch)stop();},true);
  document.addEventListener('click',e=>{
    if(e.detail && blocked?.contains(e.target)){
      e.preventDefault();e.stopImmediatePropagation();
    }
    blocked=null;
    stop();
  },true);
  for(const type of ['blur','pagehide','pointercancel','scroll','resize'])window.addEventListener(type,stop,{passive:true});
  document.addEventListener('visibilitychange',stop);
  reduced.addEventListener('change',stop);
  new MutationObserver(()=>{
    if(active && (!active.card.isConnected || document.querySelector('dialog[open]')))stop();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
}
