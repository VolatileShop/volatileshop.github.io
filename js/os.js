import {preferences,memberScope,earned} from './member.js?v=54';
import {metadata,startVideo} from './details.js?v=54';
import {task,progress,today,save,studioOpen} from './studio.js?v=54';
import {waitNames,upcoming} from './calendar.js?v=54';
import {guide,hardware,markHardware} from './spec.js?v=54';
const $=s=>document.querySelector(s);
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function btn(t,f,c){const b=el('button',t,c);b.type='button';b.onclick=f;return b}
function img(url){const i=el('img');i.alt='';i.draggable=false;i.onerror=()=>{i.onerror=null;i.src='./assets/logo.jpg'};i.src=clean(url)||'./assets/logo.jpg';return i}
const group=(...nodes)=>{const row=el('div',null,'osRow');row.append(...nodes);return row};
const box=el('dialog'),body=el('section'),title=el('h2'),bar=el('header'),nav=el('nav'),panel=el('div');
let games,details,clean,service,stop,mode,section=0;
const favorite=()=>{const ids=preferences().saved;return games().filter(g=>ids.has(g.id))};
const light=()=>document.documentElement.classList.contains('lite4');
const player=()=>service.auth?.currentUser?.displayName?.split(' ')[0]||'Oyuncu';
const clipText=(s,l=55)=>String(s).length>l?String(s).slice(0,l-1)+'…':String(s);
const hash=s=>Array.from(s).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,1);
function dispose(){stop?.();stop=null;box.onkeydown=null;body.replaceChildren()}
function close(){if(box.open)box.close();dispose()}
function go(g){close();details(g.id,null)}
function open(name,fn,cls=''){
 dispose();mode=name;title.textContent=name;box.className=cls;
 if(!box.open)box.showModal();box.scrollTop=0;fn();
}
const show=(name,fn,cls)=>()=>open(name,fn,cls);
const club=i=>()=>$('#clubNav').children[i].click();
const studio=id=>()=>studioOpen(id);
const click=s=>()=>$(s)?.click();
const hardwarePage=()=>hardware(body,el,btn,games,go);
const entries=[
 [['Konsol modu',show('Konsol',()=>theatre(false),'wide5')],['Oyun evreni',show('Oyun evreni',()=>theatre(true),'wide5')],['Donanım',show('Bilgisayarım kaldırır mı?',hardwarePage)],['Destek',studio('help')]],
 [['Oyun bul',studio('ask')],['Fragman akışı',club(0)],['Bugün ne oynasam?',click('#quizStart')],['Oyun evreni',show('Oyun evreni',()=>theatre(true),'wide5')],['Mağaza nabzı',studio('pulse')]],
 [['Geri sayım',studio('event')],['Haberler',club(1)],['Oyun iste',club(5)]],
 [['Günlük sandık',show('Günlük sandık',chest)],['Tahmin et',show('Günün oyunu',riddle)],['Volatile Pass',studio('pass')],['Düello',club(2)],['Oyun iste',club(5)],['Haftam',club(4)]],
 [['Odam',show('Oyun odam',()=>room())],['Hikâye hazırla',show('Volatile Stories',stories)],['Oyuncu profilim',club(3)],['Hesabım',click('#memberButtons button')],['Bildirimler',click('#inboxBell')],['Tercihler',studio('prefs')],['Destek',studio('help')]]
];
function switchTo(i,change=true){
 section=i;document.body.dataset.os=i;
 [...nav.querySelectorAll('[data-section]')].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 panel.replaceChildren();
 if(i)panel.append(el('h2',['','Senin için','Çıkış takvimi','Volatile Club',player()][i]));
 const links=group(...entries[i].map(([label,run])=>btn(label,run)));
 if(!i)links.append(btn('⌕　Ctrl K',commands,'quick5'));
 panel.append(links);
 if(change){
  const tab=$('[data-category="'+(i===2?'Yakında':'Tümü')+'"]');
  if(tab){tab.click();switchTo(i,false)}
  window.scrollTo(0,0);
 }
}
function commands(){
 open('Hızlı erişim',()=>{
  const input=el('input'),list=el('div');input.placeholder='Oyun veya özellik ara';input.type='search';body.append(input,list);
  const actions=new Map([...entries.flat(),...games().map(g=>[g.name,()=>go(g)])]);
  function draw(){
   list.replaceChildren();
   for(const [name,run] of actions)if(name.toLocaleLowerCase('tr').includes(input.value.toLocaleLowerCase('tr')))list.append(btn(name+'　↗',()=>{close();run()},'line5'));
  }
  input.oninput=draw;input.onkeydown=e=>{if(e.key==='Enter')list.firstChild?.click()};draw();input.focus();
 });
}
function theatre(universe){
 const list=games().slice(0,universe?48:150);
 if(!list.length){body.append(el('p','Oyunlar yükleniyor.'));return}
 const stage=el('div',null,'stage5'),art=img(''),rail=el('div',null,'rail5'),copy=el('div',null,'copy5'),note=el('small'),name=el('h3'),desc=el('p');
 const scene=el('div',null,'sky5'),world=el('div',null,'world5'),ids=preferences().saved;
 let i=0,delay,handle,anim,last=0,angle=0,pitch=0,drag,start,muted=true,zoom=1;
 const forward=()=>go(list[i]),prev=()=>select(i-1),next=()=>select(i+1);
 const end=()=>{clearTimeout(delay);handle?.stream?.destroy();handle=null;const v=stage.querySelector('video');if(v){v.pause();v.remove();v.removeAttribute('src');v.load()}};
 const full=btn('⛶ Tam ekran',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await box.parentElement.requestFullscreen()}catch{box.classList.toggle('max5')}});
 const controls=group(btn('‹',prev),btn('Detaylar ↗',forward,'hot5'),btn('›',next),full,btn('Ses kapalı',e=>{muted=!muted;e.currentTarget.textContent=muted?'Ses kapalı':'Ses açık';const v=stage.querySelector('video');if(v)v.muted=muted}));
 copy.append(note,name,desc,controls);stage.append(art,copy);body.append(stage,rail,el('small','← → Seç　·　Enter / A İncele　·　Esc / B Çık'));
 if(universe){
  stage.classList.add('space5');stage.insertBefore(scene,copy);scene.append(world);
  controls.append(btn('−',()=>scale(-.15)),btn('+',()=>scale(.15)),btn('Yakında',()=>{close();switchTo(2)}));
 }
 const cards=list.map((g,j)=>{
  const c=btn('',()=>select(j));c.setAttribute('aria-label',g.name);c.append(img(g.imageUrl));rail.append(c);return c;
 });
 const nodes=[];
 function map(){
  world.replaceChildren();nodes.length=0;
  const center=list[i],genre=metadata(center).genre?.split(/[·,]/)[0].trim();
  const similar=g=>!!genre&&metadata(g).genre?.includes(genre);
  const neighbors=list.map((g,j)=>({g,j})).filter(o=>o.j!==i).sort((a,b)=>Number(similar(b.g))-Number(similar(a.g))).slice(0,8);
  function put(g,x,y,z,run,front=false){
   const star=btn('',run,'star5');star.append(img(g.imageUrl),el('span',(ids.has(g.id)?'♥ ':'')+g.name));
   star.style.transform='translate3d('+x+'px,'+y+'px,'+z+'px)';star.classList.toggle('front5',front);
   if(ids.has(g.id))star.classList.add('fav5');
   world.append(star);nodes.push(star);return star;
  }
  const w=Math.min(scene.clientWidth*.36,320),h=Math.min(scene.clientHeight*.34,140);
  neighbors.forEach(({g,j},k)=>{
   const a=k*Math.PI*2/neighbors.length,x=Math.cos(a)*w,y=Math.sin(a)*h;
   if(similar(g)){
    const line=el('i');line.style.width=Math.hypot(x,y)+'px';line.style.transform='rotate('+a+'rad)';world.prepend(line);
   }
   put(g,x,y,similar(g)?0:-65,()=>{if(!drag)select(j)});
  });
  return put(center,0,0,55,forward,true);
 }
 function pose(){world.style.transform='scale('+zoom+') rotateX('+pitch+'deg) rotateY('+angle+'deg)'}
 function scale(delta){zoom=Math.min(1.45,Math.max(.65,zoom+delta));pose()}
 scene.onwheel=e=>{e.preventDefault();scale(-Math.sign(e.deltaY)*.1)};
 scene.onpointerdown=e=>{start=[e.clientX,e.clientY,angle,pitch];drag=false};
 scene.onpointermove=e=>{
  if(!start)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];if(Math.abs(dx)+Math.abs(dy)<7)return;
  scene.setPointerCapture(e.pointerId);drag=true;angle=Math.max(-55,Math.min(55,start[2]+dx*.24));pitch=Math.max(-40,Math.min(40,start[3]-dy*.25));pose();
 };
 scene.onpointerup=scene.onpointercancel=()=>{start=null};
 function select(j){
  end();i=(j+list.length)%list.length;
  const g=list[i],m=metadata(g);
  art.src=clean(m.shots?.[0]||g.imageUrl)||'./assets/logo.jpg';
  note.textContent=(i+1)+' / '+list.length+'　·　'+(m.genre||g.category);
  name.textContent=g.name;desc.textContent=clipText(m.description||g.intro||'Platform ve sürüm bilgilerini incele.',125);
  cards.forEach((c,k)=>c.setAttribute('aria-pressed',k===i));cards[i].scrollIntoView({block:'nearest',inline:'center',behavior:light()?'instant':'smooth'});
  const target=universe?map():stage;
  if(m.video&&!light())delay=setTimeout(()=>{
   const v=el('video');v.muted=muted;v.playsInline=true;v.loop=true;target.prepend(v);handle={};
   v.onplaying=()=>{v.classList.add('ready5');task('trailer')};
   const fail=()=>{if(v.isConnected)end()};v.onerror=fail;startVideo(m.video,v,fail,handle).catch(fail);
  },900);
 }
 box.onkeydown=e=>{
  if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='ArrowRight'||e.key==='ArrowDown')next();else prev()}
  if(e.key==='Enter'&&document.activeElement===box){e.preventDefault();forward()}
 };
 function poll(t){
  if(!box.open)return;
  const pad=navigator.getGamepads?.()?.find(Boolean);
  if(pad&&!document.hidden&&t-last>320){
   const hit=n=>pad.buttons[n]?.pressed;
   if(hit(0))return forward();
   if(hit(1))return close();
   if(hit(14)||pad.axes[0]<-.55){prev();last=t}
   if(hit(15)||pad.axes[0]>.55){next();last=t}
  }
  anim=requestAnimationFrame(poll);
 }
 const visibility=()=>document.hidden?end():select(i);
 document.addEventListener('visibilitychange',visibility);
 stop=()=>{end();cancelAnimationFrame(anim);document.removeEventListener('visibilitychange',visibility);if(document.fullscreenElement===box.parentElement)document.exitFullscreen().catch(()=>{})};
 box.tabIndex=-1;box.focus();select(0);anim=requestAnimationFrame(poll);
}
const prizes=[['Kutup ışığı','#67f6c3',50,'✧'],['Safir','#51bfff',28,'❖'],['Nebula','#c59aff',15,'✦'],['Güneş','#ffcd6a',6,'♛'],['Volatile','#ff758e',1,'⚡']];
function equip(){
 const d=progress(),p=prizes[d.equipped];
 document.documentElement.style.setProperty('--prize',p?.[1]||'var(--ice)');
 document.documentElement.dataset.prize=p?p[3]+' '+p[0]:'';
}
function chest(){
 const d=progress(),done=d.boxDay===today(),gift=el('div',done?prizes[d.lastBox]?.[3]:'✦','gift5');
 const claim=btn(done?'Yarın tekrar gel':'Ücretsiz aç　+10 XP',()=>{
  if(d.boxDay===today())return;
  let roll;do{roll=crypto.getRandomValues(new Uint8Array(1))[0]}while(roll>=200);
  roll%=100;d.lastBox=prizes.findIndex(p=>(roll-=p[2])<0);d.boxDay=today();
  d.prizes??={};d.prizes[d.lastBox]=(d.prizes[d.lastBox]||0)+1;d.equipped=d.lastBox;
  save();task('chest');equip();open('Günlük sandık',chest);
  if(!light())$('.gift5').animate([{transform:'rotateY(-180deg) scale(.3)'},{transform:'rotateY(0) scale(1.2)'},{transform:'none'}],{duration:800});
 },'hot5');
 claim.disabled=done;
 body.append(gift,el('h3',done?'Bugünkü ödülün · '+prizes[d.lastBox][0]:'Her gün bir profil stili'),claim,el('p','Yalnızca kozmetik. Tekrar çıkabilir. Ödüller bu tarayıcıda saklanır. Türkiye saatiyle gece yarısı yenilenir.'));
 prizes.forEach(([label,color,odds,icon],i)=>{
  const owned=d.prizes?.[i]||0;
  const b=btn(icon+'　'+label+'　·　%'+odds+(owned?'　× '+owned+(i===d.equipped?'　✓':'　Uygula'):''),()=>{d.equipped=i;save();equip();open('Günlük sandık',chest)},'line5');
  b.style.color=color;b.disabled=!owned;body.append(b);
 });
}
function riddle(){
 const d=progress(),list=games().sort((a,b)=>hash(a.id+today())-hash(b.id+today())).slice(0,4);
 if(list.length<2){body.append(el('p','En az iki oyun gerekiyor.'));return}
 const g=list[hash(today())%list.length],m=metadata(g),done=d.solved===today(),art=img(g.imageUrl);
 art.className='hint5';art.style.filter=done?'':'blur(17px)';
 const msg=el('p',done?'Doğru cevap · '+g.name:'Bu kapak hangi oyuna ait?'),row=group();
 body.append(art,msg,row);
 if(done){row.append(btn('Oyunu aç',()=>go(g)));return}
 let misses=0;
 for(const o of list)row.append(btn(o.name,e=>{
  if(g===o){d.solved=today();save();task('riddle');open('Günün oyunu',riddle);return}
  e.currentTarget.disabled=true;art.style.filter='blur('+Math.max(2,14-4*++misses)+'px)';
  msg.textContent='Bir ipucu daha · '+(m.genre||g.category)+' · '+(m.dev||g.name[0]+' ile başlıyor');
 }));
 body.append(el('small','Günde bir doğru cevap · +15 XP'));
}
const shades=['#69dfff','#b486ff','#ff817b','#75f6bf','#ffc153'];
function room(shared){
 const d=progress(),all=games(),owned=preferences().owned;
 const config=shared||(d.room??={posters:favorite().slice(0,3).map(g=>g.id),color:0});
 const view=el('div',null,'view5'),cube=el('div',null,'cube5'),wall=el('div',null,'wall5'),shelf=el('div',null,'shelf5'),desk=el('div',null,'desk5');
 view.style.setProperty('--rgb',shades[config.color]||shades[0]);
 view.append(cube);cube.append(el('div',null,'floor5'),el('div',null,'left5'),el('div',null,'right5'),wall,shelf,desk);
 const posters=config.posters.map(id=>all.find(g=>g.id===id)).filter(Boolean).slice(0,3);
 for(const g of posters){const poster=btn('',()=>go(g));poster.append(img(g.imageUrl));poster.title=g.name;wall.append(poster)}
 if(!posters.length)wall.append(el('strong','VOLATILE'));
 desk.append(el('b',config.screen?'✦　LEVEL '+config.screen:'VS'),el('i','◈'));
 desk.classList.toggle('alt5',!!config.alt);
 const titles=shared?[]:all.filter(g=>owned.has(g.name.toLowerCase().trim()));
 for(const g of titles.slice(0,5))shelf.append(img(g.imageUrl));
 const trophies=shared?[]:earned();shelf.append(el('strong',shared?'✧':'♛ × '+trophies.length));
 view.onpointermove=e=>{if(light())return;const r=view.getBoundingClientRect();cube.style.transform='rotateY('+((e.clientX-r.left)/r.width-.5)*22+'deg) rotateX('+(.5-(e.clientY-r.top)/r.height)*10+'deg)'};
 view.onpointerleave=()=>cube.style.transform='';
 body.append(view);
 if(shared){body.append(el('p','Paylaşılan oda · Posterleri incelemek için seç.'));return}
 const redraw=()=>{save();open('Oyun odam',()=>room())};
 const controls=group(...shades.map((color,i)=>{
  const b=btn('●',()=>{config.color=i;redraw()});b.style.color=color;b.setAttribute('aria-label','Işık '+(i+1));return b
 }),btn('Masa değiştir',()=>{config.alt=!config.alt;redraw()}));
 const level=Math.min(100,1+Math.floor(d.xp/30));
 const screen=btn(level>=2?'Seviye ekranı':'Seviye ekranı · Sv. 2',()=>{config.screen=config.screen?0:level;redraw()});screen.disabled=level<2;controls.append(screen);
 body.append(controls,el('p','Rafında tamamlanmış siparişlerin ve '+trophies.length+' başarın var. Paylaşımda sadece seçtiğin posterler ve dekor görünür.'));
 for(let i=0;i<3;i++){
  const select=el('select');select.setAttribute('aria-label','Poster '+(i+1));select.add(new Option('Poster '+(i+1)+' · Boş',''));
  for(const g of all)select.add(new Option(g.name,g.id));select.value=config.posters[i]||'';
  select.onchange=()=>{config.posters[i]=select.value;redraw()};body.append(select)
 }
 body.append(btn('Oda bağlantısını kopyala',async e=>{
  const b=e.currentTarget,url=location.origin+location.pathname+'#oda='+encodeURIComponent(JSON.stringify(config));
  try{await navigator.clipboard.writeText(url);b.textContent='Kopyalandı ✓'}catch{const t=el('input');t.value=url;t.readOnly=true;body.append(t);t.select()}
 },'hot5'));
}
function stories(){
 const d=progress(),list=favorite(),club=(()=>{try{return JSON.parse(localStorage.getItem('vs.club.1.'+memberScope()))||{}}catch{return {}}})();
 const fav=[...new Set([...list.map(g=>g.name),...Object.keys(club.likes||{})])];
 const next=upcoming().filter(g=>waitNames().includes(g.name)&&g.when?.length===10).sort((a,b)=>a.when.localeCompare(b.when))[0];
 const categories=[['Favori oyunlarım',fav],['Beklediklerim',waitNames()],['Sezonum',[d.xp+' XP',...earned()]],['Koleksiyonum',games().filter(g=>preferences().owned.has(g.name.toLowerCase().trim())).map(g=>g.name)],['Oyuncu tarzım',[metadata(list[0]||{name:''}).genre||'Yeni kaşif',...fav]],['Geri sayım',next?[next.name,next.when]:[]]];
 const select=el('select'),canvas=el('canvas'),ctx=canvas.getContext('2d'),qr=new Image();let version=0,file,url;
 qr.src='./assets/app/mobile-qr.png';qr.onload=()=>draw();canvas.width=1080;canvas.height=1920;select.setAttribute('aria-label','Hikâye konusu');
 categories.forEach(([label],i)=>select.add(new Option(label,i)));select.onchange=draw;
 function draw(){
  const [label,lines]=categories[+select.value],bg=ctx.createLinearGradient(0,0,1080,1920);
  bg.addColorStop(0,'#482694');bg.addColorStop(.6,'#11162f');bg.addColorStop(1,'#073f58');ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920);
  ctx.strokeStyle='#88faff31';ctx.lineWidth=4;
  for(let i=0;i<18;i++){ctx.beginPath();ctx.arc(990,150,i*41,0,Math.PI*2);ctx.stroke()}
  function line(s,y,size,c='#fff'){ctx.fillStyle=c;ctx.font='bold '+size+'px sans-serif';ctx.fillText(s,78,y,925)}
  line('V O L A T I L E   /   S H O P',170,40,'#8eeaff');line(label,425,95);
  const rows=lines.slice(0,5);if(!rows.length)line('Henüz kayıt yok',820,48);
  rows.forEach((s,i)=>{const y=620+i*165;ctx.fillStyle='#ffffff12';ctx.fillRect(54,y-90,972,135);line('0'+(i+1)+'    '+s,y,54)});
  if(qr.naturalWidth){ctx.imageSmoothingEnabled=false;ctx.fillStyle='white';ctx.fillRect(72,1532,260,260);ctx.drawImage(qr,82,1542,240,240)}
  ctx.fillStyle='#a6edff';ctx.font='bold 38px sans-serif';ctx.fillText('volatileshop.github.io',377,1680);
  const current=++version;
  download.disabled=share.disabled=true;
  if(url)URL.revokeObjectURL(url);
  if(!rows.length||!qr.naturalWidth)return;
  canvas.toBlob(blob=>{
   if(!blob||current!==version||!canvas.isConnected)return;
   file=new File([blob],'VolatileShop.png',{type:'image/png'});
   url=URL.createObjectURL(blob);download.disabled=share.disabled=false;
  },'image/png');
 }
 async function publish(send){
  if(!file||!url)return;
  if(send&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const a=el('a');a.download=file.name;a.href=url;body.append(a);a.click();a.remove();
 }
 const download=btn('PNG indir',()=>publish(false),'hot5'),share=btn('Paylaş',()=>publish(true));share.hidden=!navigator.share;
 stop=()=>{version++;if(url)setTimeout(()=>URL.revokeObjectURL(url),30000)};
 body.append(select,canvas,group(download,share));draw();
}
function greet(){
 const user=service.auth?.currentUser;
 if(!user||section!==0||light()||location.hash||box.open||$('dialog[open],.modal-backdrop:not(.hidden),.vsIntro'))return;
 const d=progress();if(d.greet===today()||d.noGreet)return;
 const f=favorite()[0],unread=$('#inboxBell b')?.textContent;
 d.greet=today();save();
 open('VolatileShop',()=>{
  if(f){const im=img(f.imageUrl);im.className='hint5';body.append(im)}
  body.append(el('h3','Tekrar hoş geldin, '+player()),el('p',(Number(unread)>0?unread+' yeni bildirim · ':'')+(d.xp>=2970?'En yüksek seviyedesin':'Sıradaki seviyeye '+(30-d.xp%30)+' XP')),btn('Devam et',close,'hot5'),btn('Bir daha gösterme',()=>{d.noGreet=true;save();close()}));
  const t=setTimeout(close,3600);stop=()=>clearTimeout(t);
 });
}
export function mountOS(getGames,detail,safe,db,initial){
 games=getGames;details=detail;clean=safe;service=db;
 box.id='osBox';title.id='osTitle';box.setAttribute('aria-labelledby','osTitle');
 const exit=btn('×',close);exit.setAttribute('aria-label','Kapat');bar.append(title,exit);box.append(bar,body);
 box.onclose=()=>{if(!box.open)dispose()};
 nav.id='osNav';nav.setAttribute('aria-label','Ana bölümler');panel.id='osPanel';
 const expand=btn('☰',()=>nav.classList.toggle('expanded'));expand.setAttribute('aria-label','Menüyü genişlet');nav.append(expand);
 ['Mağaza','Keşfet','Yakında','Club','Profil'].forEach((name,i)=>{
  const b=btn('',()=>switchTo(i));b.dataset.section=i;b.append(el('i',['⌂','✧','◷','♛','◎'][i]),el('span',name));nav.append(b);
 });
 document.body.append(nav,box);$('#spotlight').after(panel);switchTo(initial==='Yakında'?2:0,false);
 document.addEventListener('click',e=>{const cat=e.target.closest('[data-category]');if(cat)switchTo(cat.dataset.category==='Yakında'?2:0,false)},true);
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open],.modal-backdrop:not(.hidden)')){e.preventDefault();commands()}});
 document.addEventListener('guide5',e=>guide(e.detail,el,btn,()=>open('Bilgisayarım kaldırır mı?',hardwarePage)));
 const grid=$('#gamesGrid');new MutationObserver(()=>markHardware(grid,games())).observe(grid,{childList:true});
 document.addEventListener('catalogmedia',()=>markHardware(grid,games()));
 document.addEventListener('pc5',()=>markHardware(grid,games()));
 document.addEventListener('club-account',()=>{close();equip();setTimeout(greet,4000)});
 document.addEventListener('store-update',()=>{
  if(location.hash.startsWith('#oda=')&&location.hash.length<2500){
   try{const x=JSON.parse(decodeURIComponent(location.hash.slice(5)));if(Array.isArray(x.posters)&&Number.isInteger(x.color)&&(!x.screen||Number.isInteger(x.screen)))open('Paylaşılan oda',()=>room(x))}catch{}
  }
 });
 setTimeout(greet,4500);equip();
}
