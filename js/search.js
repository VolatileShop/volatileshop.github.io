import {metadata} from './details.js?v=63';

const fold=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const themes=[
 ['Futbol',/\b(fc \d\d|fifa|football|soccer|efootball|futbol)\b/],
 ['Korku',/\b(korku|horror|silent hill|resident evil|outlast|dead space)\b/],
 ['Yarış',/\b(racing|yaris|forza|gran turismo|need for speed)\b/],
 ['Aksiyon',/\b(action|aksiyon|god of war|spider man)\b/],
 ['Macera',/\b(adventure|macera|uncharted)\b/],
 ['Açık dünya',/\b(open world|acik dunya|gta|grand theft auto|cyberpunk|elden ring)\b/],
 ['Dövüş',/\b(fighting|dovus|ufc|mortal kombat|tekken)\b/],
 ['Spor',/\b(sports?|spor|fc \d\d|fifa|ufc|nba)\b/],
 ['Rol yapma',/\b(rpg|role playing|rol yapma|elden ring)\b/],
 ['Strateji',/\b(strategy|strateji)\b/],
 ['Simülasyon',/\b(simulation|simulasyon)\b/],
 ['Bulmaca',/\b(puzzle|bulmaca)\b/],
 ['Hayatta kalma',/\b(survival|hayatta kalma)\b/],
 ['Platform',/\b(platformer|platform)\b/],
 ['Nişancı',/\b(shooter|fps|tps|nisanci|call of duty)\b/]
];
// Match one insertion, omission, replacement or adjacent transposition.
function near(a,b){
  if(a.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
const platformNames=new Map([['GEN','Diğer'],['MOBI','Mobil'],['Unknown','Belirtilmedi'],['consoles','Konsol']]);
function describe(game){
  const meta=metadata(game),name=fold(game.name),platforms=game.platforms?[...new Set(game.platforms.map(p=>platformNames.get(p)||p))]:game.variants.map(v=>v.category);
  const genre=fold([game.genre,meta.genre].join(' '));
  const tags=themes.filter(([,re])=>re.test(name+' '+genre)).map(([label])=>label);
  const aliases=[];
  if(platforms.some(p=>p.startsWith('Xbox')))aliases.push('Xbox');
  if(platforms.includes('Steam'))aliases.push('PC');
  if(platforms.some(p=>/^PS[N45]$/.test(p)))aliases.push('PlayStation');
  if(name.includes('call of duty'))aliases.push('cod');
  if(name.startsWith('gta '))aliases.push('grand theft auto');
  if(name.includes('grand theft auto'))aliases.push('gta');
  const words=fold([name,genre,...tags,...platforms,...aliases,meta.dev].join(' ')).split(' ');
  return {game,name,platforms,tags,aliases,words};
}
function score(row,q){
  if(!q)return 1;
  if(row.name===q)return 100;
  if(row.name.startsWith(q))return 90;
  if(row.name.includes(q))return 80;
  if(row.name.replaceAll(' ','').includes(q.replaceAll(' ','')))return 75;
  let rank=65;
  for(const term of q.split(' ')){
    if(row.words.some(w=>w.startsWith(term)))continue;
    if(!row.words.some(w=>near(term,w)))return 0;
    rank=25;
  }
  return rank;
}
export const matchesSearch=(game,query)=>!query||score(describe(game),fold(query))>0;
