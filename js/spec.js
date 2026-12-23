import {metadata} from './details.js?v=64';
import {memberScope} from './member.js?v=64';
import {upcoming,calendarDetails} from './calendar.js?v=64';
const key=()=> 'vs.pc5.'+memberScope();
let memory=new Map();
function pc(){try{return memory.get(key())||JSON.parse(localStorage.getItem(key()))}catch{return null}}
const names=['İşletim sistemi','İşlemci','Ekran kartı','Bellek','Depolama'];
function fields(text='',preset={}){
 const markers=['İşletim Sistemi','İşlemci','Ekran Kartı','Bellek','Depolama'];
 return markers.map((s,i)=>text.match(new RegExp(s+':\\s*(.+?)(?=\\s+(?:İşlemci|Bellek|Ekran Kartı|DirectX|Depolama|Ses Kartı|İlave Notlar|Ağ):|$)','iu'))?.[1]||preset[names[i]]||'');
}
const trim=s=>s.toLowerCase().replace(/[-‑–]/g,' ').replace(/\b(intel|core|nvidia|geforce|amd|radeon)\b/g,'').replace(/\s+/g,' ').trim();
function evaluate(spec,d){
 return spec.map((r,i)=>{
  const input=d[i];if(!input||!r)return '?';
  if(i>=3){
   const n=r.match(/(\d+(?:[.,]\d+)?)\s*GB/i);
   return !n?'?':Number(input)>=Number(n[1].replace(',','.'))?'✓':'↓';
  }
  if(!i)return /windows/i.test(r)&&r.match(/\b(?:10|11)\b/g)?.includes(input.match(/\d+/)?.[0])?'✓':'?';
  const x=trim(input);if(!/\d{3}/.test(x))return '?';
  return r.split(/\s*(?:\/|,|\bor\b|\bveya\b)\s*/i).some(v=>trim(v)===x)?'✓':'?';
 });
}
function test(m,d){
 const min=fields(m.minimum,m.pc),rec=fields(m.recommended);
 const result=evaluate(min,d),better=evaluate(rec,d);
 const text=result.includes('↓')?'Bellek veya alan yetersiz':better.every(v=>v==='✓')?'Önerilen bilgiyle eşleşiyor':result.every(v=>v==='✓')?'Minimum bilgiyle eşleşiyor':'Karşılaştırma eksik';
 return {text,min,rec,result,better};
}
function report(m,d,el){
 const r=test(m,d),wrap=el('div',null,'report5');wrap.append(el('b',r.text));
 for(const [label,arr,status] of [['Minimum',r.min,r.result],['Önerilen',r.rec,r.better]]){
  if(!arr.some(Boolean))continue;
  const area=el('details');area.append(el('summary',label));
  arr.forEach((v,i)=>area.append(el('p',status[i]+' '+names[i]+' · '+(v||'Belirtilmemiş'))));wrap.append(area)
 }
 return wrap;
}
const info='✓ Model veya kapasite eşleşti. ↓ Kapasite düşük. ? Veri eksik veya model farklı. CPU ve GPU için birebir eşleşme aranır. İşletim sistemi sürüm ayrıntılarını, SSD ve ek koşulları kaynaktan kontrol et. FPS garantisi vermez.';
const desktop=g=>g.variants?.some(v=>/^(steam|pc)$/i.test(v.category));
export function markHardware(grid,games){
 const d=pc();
 for(const card of grid.querySelectorAll('[data-game-id]')){
  const g=games.find(g=>g.id===card.dataset.gameId);card.querySelector('.pcBadge5')?.remove();
  if(!g||!d||!desktop(g))continue;
  const tag=document.createElement('small');tag.className='pcBadge5';tag.textContent='PC · '+test(metadata(g),d).text;
  card.querySelector('[data-open-game]')?.before(tag);
 }
}
export function hardware(body,el,btn,games,go){
 const form=el('form'),d=pc()||[],out=el('div'),inputs=names.map((name,i)=>{
  const l=el('label',name),input=el('input');input.placeholder=['Windows 11','Ryzen 5 3600','RTX 2060 Super','RAM · GB','Boş alan · GB'][i];
  input.value=d[i]||'';input.maxLength=75;
  if(i>2){input.type='number';input.min=0;input.max=999999}
  l.append(input);form.append(l);return input;
 });
 function draw(){
  out.replaceChildren();if(!pc())return;
  const list=[...games().filter(desktop),...upcoming().filter(g=>g.platforms?.includes('PC')&&!games().some(s=>s.name===g.name)&&metadata(g).minimum).map(g=>({...g,soon:true}))];
  for(const g of list){
   const details=el('details',null,'report5'),m=metadata(g);
   details.append(el('summary',g.name+' · '+test(m,pc()).text),report(m,pc(),el),btn('Detaylar',()=>{if(g.soon){body.closest('dialog').close();calendarDetails(g.id,null,'Tümü')}else go(g)}));out.append(details);
  }
 }
 const clear=btn('Bilgileri sil',()=>{inputs.forEach(n=>n.value='');memory.delete(key());try{localStorage.removeItem(key())}catch{}draw();document.dispatchEvent(new Event('pc5'))});
 form.append(el('button','Kaydet ve karşılaştır','hot5'),clear);
 form.onsubmit=e=>{e.preventDefault();const values=inputs.map(n=>n.value.trim());memory.set(key(),values);try{localStorage.setItem(key(),JSON.stringify(values))}catch{}draw();document.dispatchEvent(new Event('pc5'));out.scrollIntoView({block:'nearest'})};
 body.append(el('p','Bilgiler yalnızca bu tarayıcıda tutulur. '+info),form,out);draw();
}
