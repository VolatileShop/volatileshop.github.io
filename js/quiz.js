import {metadata,loaded} from './details.js?v=54';

const moods=[
  ['Adrenalin','ϟ',/aksiyon|action|dövüş|yarış|shooter/i],
  ['Keşif','◎',/macera|adventure|açık dünya|open world|rpg/i],
  ['Rekabet','♜',/spor|dövüş|racing|yarış|fighting/i],
  ['Gerilim','☾',/korku|horror|survival|hayatta kalma/i],
  ['Keyif','☀',/platform|casual|bulmaca|simülasyon/i]
];
const modes=[['Tek başıma','♙','solo'],['Türkçe destekli','TR','tr']];
export function info(game,platform){
  const data=metadata(game);
  const tags=String(data.genre||'').split(/[·,|/]/).map(x=>x.trim()).filter(Boolean);
  let players=[];
  if(/^(Mortal Kombat 11( Ultimate( Edition)?)?|EA Sports FC 26)$/i.test(game.name))players=['solo','multi'];
  if(/^(Uncharted Legacy of Thieves Collection|God of War Ragnarök|Spider-Man 2)$/i.test(game.name))players=['solo'];
  if(platform==='Steam'&&data.modes?.length)players=data.modes;
  if(data.tr)players=[...players,'tr'];
  return {game,tags,players};
}
export function initQuiz(games,openGame,clean){
  const start=document.querySelector('#quizStart');
  const box=document.createElement('dialog');
  box.id='gameQuiz';
  box.setAttribute('aria-labelledby','qTitle');
  box.innerHTML='<header><b>✦　BUGÜN NE OYNASAM?</b><button aria-label="Kapat">×</button></header><main></main><footer><button>← Geri</button><button>Baştan başla</button></footer>';
  document.body.append(box);
  const main=box.querySelector('main');
  const [close,back,reset]=box.querySelectorAll('button');
  let step,answers;
  close.onclick=()=>box.close();
  back.onclick=()=>{step--;answers.length=step;draw();};
  reset.onclick=()=>{step=0;answers=[];draw();};
  start.onclick=async()=>{await loaded;box.showModal();reset.click();};
  function draw(){
    const all=games();
    const [platform,mood,genre,mode]=answers;
    const pool=all.filter(g=>!platform||g.variants.some(v=>v.category===platform)).map(g=>info(g,platform));
    const platforms=[...new Set(all.flatMap(g=>g.variants.map(v=>v.category)))];
    const genres=[...new Set(pool.flatMap(x=>x.tags))];
    const options=[platforms.map(p=>[p,p==='Steam'?'◈':'✜']),moods,genres.map(t=>[t,'◇']),modes];
    back.disabled=!step;
    reset.disabled=!step;
    main.innerHTML='<div class="qSteps"></div><h2 id="qTitle" tabindex="-1"></h2><p></p><div class="qList"></div>';
    const list=main.lastChild;
    const title=main.querySelector('h2');
    title.textContent=['Hangi platformda oynuyorsun?','Bugün nasıl bir oyun istiyorsun?','Hangi tür sana daha yakın?','Hangisi önceliğin?','Senin için seçtiklerimiz'][step];
    for(let i=0;i<4;i++)main.firstChild.append(document.createElement(i<=step?'b':'i'));
    const note=main.querySelector('p');
    if(step<4){
      note.textContent=(step+1)+' / 4  ·  '+(answers.filter(Boolean).join('  ·  ')||'Bir kart seçerek ilerle');
      if(step===2&&!genres.length)note.textContent='Bu platformda henüz tür bilgisi yok. Fark etmez ile ilerleyebilirsin.';
      for(const [name,symbol] of [...options[step],[null,'∞']]){
        const b=document.createElement('button');
        b.innerHTML='<span aria-hidden="true"></span><strong></strong>';
        b.firstChild.textContent=symbol;
        b.lastChild.textContent=name||'Fark etmez';
        b.onclick=()=>{answers[step++]=name;draw();};
        list.append(b);
      }
    }else{
      list.classList.add('qResults');
      const total=answers.filter(Boolean).length;
      const ranked=pool.map(({game,tags,players})=>{
        const matches=[platform,mood&&moods.find(m=>m[0]===mood)[2].test(tags.join(' '))&&mood,
          genre&&tags.includes(genre)&&genre,mode&&players.includes(modes.find(m=>m[0]===mode)[2])&&mode].filter(Boolean);
        return {game,matches,unknown:mode&&!players.length,wrong:mode&&players.length&&!matches.includes(mode)};
      }).filter(r=>!r.wrong).sort((a,b)=>b.matches.length-a.matches.length);
      note.textContent=total?'Her seçimin eşit ağırlıkta. Ruh hali türe göre tahmin edilir. Bilinmeyenler puan kazandırmaz.':'Mağazaya en son eklenen oyunlar';
      if(!ranked.length||total&&!ranked[0].matches.length)note.textContent='Uygun eşleşme bulamadık. Geri dönüp tercihlerini değiştirebilirsin.';
      for(const {game,matches,unknown} of ranked.filter(r=>!total||r.matches.length).slice(0,3)){
        const b=document.createElement('button');
        b.innerHTML='<img alt="" referrerpolicy="no-referrer"><div><strong></strong><small></small></div><em></em>';
        const img=b.firstChild;
        img.onerror=()=>{img.onerror=null;img.src='./assets/hero-bg.jpg';};
        img.src=clean(game.imageUrl)||'./assets/hero-bg.jpg';
        b.querySelector('strong').textContent=game.name;
        b.querySelector('small').textContent=[...matches,unknown?'Oyuncu modu bilinmiyor':''].filter(Boolean).join(' · ');
        b.lastChild.textContent=(total?'%'+Math.round(100*matches.length/total)+' uyum':'Detaylar')+' →';
        b.onclick=()=>{box.close();openGame(game.id,start);};
        list.append(b);
      }
    }
    box.scrollTop=0;
    title.focus({preventScroll:true});
  }
}
