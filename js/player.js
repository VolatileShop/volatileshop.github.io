import {tiers,prestige,rewards,playerCard} from './prestige.js?v=41';
const portraits=['Nova','Atlas','Alev','Kutup','Luna','Kızıl',...tiers.map(t=>t[2])].map((name,i)=>({
  name,url:new URL('../assets/players/'+i+'.svg',import.meta.url).href
}));
export const isPortrait=url=>portraits.some(p=>p.url===url);
const frames=['Sade','Plazma','Kutup ışığı','Güneş','Rütbeme göre'];
const skies=['Gece','Gün batımı','Okyanus','Orman'];
const suffix=/#vs-style-([0-4])-([0-3])$/;
// Cosmetic choices travel with the account photo. Strip the fragment before rendering.
export function styleFor(url=''){
  const match=String(url).match(suffix);
  return {url:String(url||'').replace(suffix,''),frame:match?.[1]||'0',sky:match?.[2]||'0'};
}
export function styledPhoto(url,values){
  if(!url && values.get('frame')==='0' && values.get('sky')==='0')return null;
  const base=styleFor(url).url||portraits[0].url;
  return base+'#vs-style-'+values.get('frame')+'-'+values.get('sky');
}
export function collection(history){
  const owned=new Map();
  for(const r of history){
    if(r.status!=='completed'||typeof r.gameName!=='string'||!r.gameName.trim())continue;
    const id=r.gameName.trim().normalize('NFC').toLowerCase();
    if(!owned.has(id))owned.set(id,{...r,platforms:new Set(),copies:0});
    const game=owned.get(id);
    game.platforms.add(r.category);
    game.copies++;
  }
  return [...owned.values()];
}
export function library(owned,catalog,cover,esc){
  return '<section class="ownedGrid">'+owned.map(r=>{
    const g=catalog.find(g=>g.id===r.gameId||g.variants?.some(v=>v.id===r.gameId))||
      catalog.find(g=>g.name.toLowerCase()===r.gameName.toLowerCase());
    return `<article>${cover(g)}<div><small>${esc([...r.platforms].join(' · '))}</small>
      <h3>${esc(r.gameName)}</h3><small>${r.copies} teslimat · ${new Date(r.createdAt).toLocaleDateString('tr-TR')}</small></div></article>`;
  }).join('')+'</section>';
}
export function progress(owned){
  const stats=prestige(owned),{count,xp,level,index}=stats;
  const platforms=new Set(owned.flatMap(g=>[...g.platforms])).size;
  const badges=achievements(owned);
  return `<div class="xpRow"><strong>Seviye ${level}</strong><span>${xp} XP</span></div>
    <progress max="250" value="${xp%250}" aria-label="Seviye ilerlemesi"></progress>
    <small>Sonraki seviyeye ${250-xp%250} XP · Her tamamlanan sipariş +100 XP</small>
    ${rewards(stats)}
    <div class="playerStats">${[[owned.length,'Oyun'],[count,'Teslimat'],[platforms,'Platform'],[badges.filter(b=>b[2]).length,'Rozet']].map(([n,label])=>`<div><strong>${n}</strong>${label}</div>`).join('')}</div>
    <h3>Başarımlar</h3><div class="playerBadges">${badges.map(([name,desc,earned],i)=>`
      <div class="${earned?'earned':''}"><svg aria-hidden="true" viewBox="0 0 32 36"><path d="M16 2L30 9V26L16 34L2 26V9Z"/><path d="${['M9 18L14 23L23 13','M9 12H23V17Q16 30 9 17ZM16 23V27M12 27H20','M7 15L16 10L25 15L16 20ZM7 20L16 25L25 20','M16 8L21 17L16 27L11 17Z','M7 14L12 19L16 11L20 19L25 14L22 24H10Z','M8 22L16 12L24 22M8 27L16 17L24 27','M6 16L11 10H21L26 16L16 27ZM6 16H26M11 10L16 27L21 10','M6 18Q9 7 16 18T26 18Q23 7 16 18T6 18'][i]}"/></svg>
      <div><strong>${name}</strong><small>${desc}</small><small>${earned?'Kazanıldı':'Kilitli'}</small></div></div>`).join('')}</div>`;
}
export function unlocked(url,owned){
  const pos=portraits.findIndex(p=>p.url===styleFor(url).url.split(/[?#]/)[0]);
  return pos<=6+prestige(owned).index;
}
export function share(owned,url){
  const saved=styleFor(url).url;
  return playerCard(owned,isPortrait(saved)&&unlocked(saved,owned)?saved:portraits[6+prestige(owned).index].url);
}
export function customize(style,owned){
  const choice=(name,label,opts)=>`<label>${label}<select name="${name}">${opts.map((opt,i)=>`<option value="${i}" ${i===Number(style[name])?'selected':''}>${opt}</option>`).join('')}</select></label>`;
  return `<fieldset class="playerChoices"><legend>Avatarını seç</legend>${portraits.map((p,i)=>`<button type="button" data-portrait="${p.url}" ${unlocked(p.url,owned)?'':'disabled data-locked'} aria-pressed="${style.url===p.url}" aria-label="${p.name}${i>=6?' · Seviye '+tiers[i-6][0]:''}" title="${p.name}"><img src="${p.url}" alt="">${i>=6?'<small>Sv. '+tiers[i-6][0]+'</small>':''}</button>`).join('')}</fieldset>
    ${choice('frame','Avatar çerçevesi',frames)}${choice('sky','Profil arka planı',skies)}`;
}
export function preview(form,selected){
  const banner=document.querySelector('.playerBanner');
  if(!banner)return;
  if(selected){
    form.elements.photo.value=selected;
    const img=new Image();
    img.className='memberPic';img.alt='';img.src=selected;
    banner.querySelector('.playerRing').replaceChildren(img);
  }
  form.querySelectorAll('[data-portrait]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.portrait===form.elements.photo.value));
  banner.dataset.sky=form.elements.sky.value;
  banner.dataset.frame=form.elements.frame.value;
}

export function achievements(owned){
  const {count,index}=prestige(owned);
  const platforms=new Set(owned.flatMap(g=>[...g.platforms])).size;
  return [['İlk adım','Üyelik doğrulandı',true],['Oyuncu','İlk teslimat',count>0],
    ['Koleksiyoncu','5 farklı oyun',owned.length>=5],['Gezgin','2 platform',platforms>=2],
    ['Usta','Altın rütbe',index>=2],['Öncü','Platin rütbe',index>=3],['Kristal','Elmas rütbe',index>=4],['Ölümsüz','Efsane rütbe',index>=5]];
}
