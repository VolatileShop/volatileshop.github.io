// Accept canonical ItemSatış listing URLs only. Drop tracking parameters.
export function listing(raw){
  if(typeof raw!=='string'||raw.length>1200||!/^https:\/\/(?:www\.)?itemsatis\.com\//i.test(raw)||/[\\\s]/.test(raw))return '';
  try{
    const url=new URL(raw);
    if(!['www.itemsatis.com','itemsatis.com'].includes(url.hostname)||url.port||url.username||url.password)return '';
    const path=decodeURIComponent(url.pathname);
    if(!/^\/(?:[\p{L}\p{N}_-]+\/)+[\p{L}\p{N}_.-]*\d+(?:\.html)?\/?$/u.test(path)||/%(?:2f|5c)/i.test(url.pathname))return '';
    url.search='';url.hash='';
    return url.href;
  }catch{return '';}
}
const box=document.createElement('dialog');
box.id='buyBox';
box.setAttribute('aria-labelledby','buyTitle');
box.innerHTML=`<form autocomplete="off">
  <header class="buyHero">
    <img alt="" referrerpolicy="no-referrer">
    <button type="button" aria-label="Kapat">×</button>
    <div><small>VOLATILESHOP　 /　 <span></span></small>
    <h2 id="buyTitle"></h2></div>
  </header>
  <div class="buyBody">
    <fieldset id="buyOptions"></fieldset>
    <p class="offline5">Bu ilanlarda çevrim içi oyun özellikleri desteklenmez.</p><label class="buyUser">İtemSatış kullanıcı adın<input required maxlength="40" autocapitalize="off" spellcheck="false" placeholder="Kullanıcı adını yaz" autocomplete="off"></label>
    <p>Kullanıcı adın ve seçimin satış kontrolü için kaydedilir. Şifre veya giriş kodu paylaşma.</p>
    <output role="alert"></output>
    <button type="submit">İtemSatış’a devam et　↗</button>
    <footer><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>Ödeme İtemSatış üzerinden yapılır.</footer>
  </div>
</form>`;
document.body.append(box);
const form=box.querySelector('form'),field=form.querySelector('input'),message=form.querySelector('output');
const submit=form.querySelector('[type=submit]');
form.querySelector('button').onclick=()=>box.close();
let sending=false;
box.onclose=()=>{field.value='';form.onsubmit=null;};
export function checkout(game,current,service,toast){
  if(sending)return toast('Yönlendirme kaydediliyor.','info');
  const items=offers(game);
  if(!items.length)return toast('Bu oyunun İtemSatış ilanı henüz hazır değil.','info');
  const panel=box.querySelector('#buyOptions');
  panel.replaceChildren();
  const legend=document.createElement('legend');
  legend.textContent=items.length>1?'İlanını seç':'Seçilen ilan';
  panel.append(legend);
  items.forEach((item,i)=>{
    const card=document.createElement('label');
    card.innerHTML=`<input type="radio" name="offer" required><div><b></b><em></em><small></small></div>`;
    const radio=card.querySelector('input');
    radio.value=String(i);
    radio.checked=items.length===1;
    card.querySelector('b').textContent=item.name;
    card.querySelector('em').textContent=item.badge;
    card.querySelector('small').textContent=item.description;
    panel.append(card);
  });
  if(items.length>1){
    const table=document.createElement('table'),wrap=document.createElement('div');
    wrap.className='editions5';wrap.append(table);
    const features=items.map(i=>i.description.split(/[;\n]/).map(x=>x.trim()).filter(Boolean));
    function row(values){const tr=table.insertRow();for(const v of values)tr.insertCell().textContent=v;return tr;}
    row(['Sürüm',...items.map(i=>i.name)]);
    for(const f of new Set(features.flat()))row([f,...features.map(a=>a.includes(f)?'✓':'—')]);
    const actions=row(['İlan',...items.map(()=> '')]);
    items.forEach((item,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent='Seç';
      b.onclick=()=>{panel.querySelectorAll('input')[i].click();field.focus()};
      actions.cells[i+1].append(b);
    });
    panel.append(wrap);
    const note=document.createElement('p');note.textContent='✓ İlanda belirtilmiş　— Bilgi verilmemiş';panel.append(note);
  }
  const img=box.querySelector('img');
  img.onerror=()=>{img.onerror=null;img.src='./assets/logo.jpg';};
  img.src=/^https:\/\//.test(game.imageUrl)?game.imageUrl:'./assets/logo.jpg';
  box.querySelector('h2').textContent=game.name;
  box.querySelector('span').textContent=game.category;
  message.textContent='';field.value='';
  const account=service.auth?.currentUser;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(sending)return;
    const username=field.value.trim();
    if(!/^[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_.-]{2,40}$/.test(username)){
      message.textContent='2–40 karakterlik kullanıcı adını yaz. Boşluk veya e-posta adresi kullanma.';return;
    }
    const choice=items.length===1?items[0]:items[form.elements.offer.value];
    if(!choice)return;
    const url=choice.url;
    const unchanged=()=>offers(current()).some(x=>x.index===choice.index&&x.name===choice.name&&x.url===url&&x.description===choice.description&&x.badge===choice.badge)&&current()?.name===game.name&&current()?.category===game.category&&account===service.auth?.currentUser;
    if(!unchanged()){message.textContent='İlan veya oturum değişti. Pencereyi kapatıp yeniden dene.';return;}
    if(!navigator.onLine){message.textContent='İnternet bağlantını kontrol et.';return;}
    sending=true;panel.disabled=submit.disabled=true;field.readOnly=true;
    message.textContent='';
    submit.textContent='Kaydediliyor…';
    try{
      await service.recordVisit(game,username,url,choice);
      if(!box.open)return;
      if(!unchanged()){message.textContent='İlan değişti. Güncel ilanı tekrar aç.';return;}
      submit.textContent='İtemSatış’a geçiliyor…';
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        await new Promise(resolve=>setTimeout(resolve,420));
      if(!box.open)return;
      if(!unchanged()){message.textContent='İlan değişti. Lütfen tekrar aç.';return;}
      box.close();
      location.assign(url);
    }catch{message.textContent='Kayıt yapılamadı. Bağlantını kontrol edip yeniden dene.';}
    finally{submit.textContent='İtemSatış’a devam et　↗';sending=false;panel.disabled=submit.disabled=false;field.readOnly=false;}
  };
  box.showModal();box.scrollTop=0;
}

export function offers(game){
  if(game?.listings)return Object.entries(game.listings)
    .map(([index,item])=>({
      index,name:item?.name,url:listing(item?.url),
      description:String(game.listingDetails?.[index]?.description||'').slice(0,140),
      badge:['Önerilen','Popüler'].includes(game.listingDetails?.[index]?.badge)?game.listingDetails[index].badge:''
    }))
    .filter(item=>item.url && typeof item.name==='string' && item.name.trim());
  const url=listing(game?.listingUrl);
  return url?[{name:'İtemSatış ilanı',url,description:'',badge:''}]:[];
}

const rows=document.getElementById('linksEditor');
function addRow(item={}){
  const row=document.createElement('div');
  row.innerHTML=`<label>İlan adı<input maxlength="60" placeholder="Örn. Deluxe Edition"></label>

  <label>İtemSatış bağlantısı<input type="url" maxlength="1200" placeholder="https://www.itemsatis.com/…" autocomplete="off"></label>
    <label>Rozet<select><option value="">Rozetsiz</option><option>Önerilen</option><option>Popüler</option></select></label>
    <label>Sürüm içeriği · her satıra bir özellik<textarea rows="2" maxlength="140" placeholder="Ana oyun&#10;Ek kostüm paketi"></textarea></label>
    <button type="button">Kaldır</button>`;
  const [name,url]=row.querySelectorAll('input');
  row.querySelector('select').value=item.badge||'';
  row.querySelector('textarea').value=item.description||'';
  name.value=item.name||'';
  url.value=item.url||'';
  row.querySelector('button').onclick=()=>row.remove();
  rows.append(row);
  return name;
}
document.getElementById('addListing').onclick=()=>addRow().focus();
export function editOffers(game){
  rows.replaceChildren();
  const items=offers(game);
  if(items.length)items.forEach(addRow);
  else addRow();
}
export function readOffers(){
  const result=[];
  for(const row of rows.children){
    const [label,link]=row.querySelectorAll('input');
    const name=label.value.trim(),url=listing(link.value.trim());
    const description=row.querySelector('textarea').value.trim(),badge=row.querySelector('select').value;
    if(!name&&!link.value.trim()&&!description&&!badge)continue;
    if(!name || result.some(x=>x.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr'))){
      label.focus();throw Error('Her ilan için farklı bir ad yazın.');
    }
    if(!url){link.focus();throw Error('Geçerli bir İtemSatış ilan bağlantısı girin.');}
    result.push({name,url,description,badge});
  }
  return result;
}
