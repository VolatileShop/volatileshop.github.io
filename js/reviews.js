let mine={},published=[],owner;
const labels={pending:'Onay bekliyor',approved:'Yayımlandı',rejected:'Yayımlanmadı'};
const id=s=>document.getElementById(s);
const node=(type,text)=>{const el=document.createElement(type);el.textContent=text;return el;};
const valid=r=>Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5&&typeof r.text==='string';
const unsafe=text=>/[@\r\n]|\d{5}|https?:|www\.|(?:\d\D*){7}|\bVS-/i.test(text);

export function watchMine(user,sdk,db,refresh){
  owner=user;mine={};id('reviewBox')?.close();
  if(!user)return;
  return sdk.onValue(sdk.ref(db,'reviews/'+user.uid),s=>{
    if(owner!==user)return;
    mine=s.val()||{};refresh();
  });
}
export function reviewLabel(order,esc){
  return mine[order]?'<small>★ '+labels[mine[order].state]+'</small>':
    '<button type="button" data-review="'+esc(order)+'">☆ Değerlendir</button>';
}
export function writeReview(order,user,sdk,db){
  if(!user?.emailVerified||order?.status!=='completed'||order.ownerUid!==user.uid||mine[order.id])return;
  const box=document.createElement('dialog');
  box.id='reviewBox';box.setAttribute('aria-labelledby','reviewTitle');
  box.innerHTML='<form><button type="button" aria-label="Kapat">×</button><small>✓ Doğrulanmış alışveriş</small><h2 id="reviewTitle"></h2><fieldset><legend>Oyuna kaç yıldız verirsin?</legend></fieldset><label>Yorumun (isteğe bağlı)<textarea maxlength="400" rows="4" placeholder="Oyun deneyimini paylaş…"></textarea></label><p>Onaydan sonra puanın ve yorumun herkese açık olacak. Kişisel bilgi, bağlantı veya kod yazma. Her sipariş için bir kez gönderebilirsin.</p><output role="status"></output><button type="submit">Değerlendirmeyi gönder</button></form>';
  document.body.append(box);
  box.onclose=()=>box.remove();
  box.querySelector('h2').textContent=order.gameName;
  const form=box.querySelector('form'),stars=form.querySelector('fieldset'),status=form.querySelector('output');
  for(let n=1;n<=5;n++){
    const label=node('label','');
    label.innerHTML='<input type="radio" required name="score" value="'+n+'" aria-label="'+n+' yıldız"><span aria-hidden="true">★</span>';
    stars.append(label);
  }
  form.querySelector('button').onclick=()=>box.close();
  form.onsubmit=async e=>{
    e.preventDefault();
    const text=form.querySelector('textarea').value.trim();
    if(unsafe(text)){status.textContent='Bağlantı, iletişim bilgisi, satır sonu veya kod içermeyen bir yorum yaz.';return;}
    const send=form.querySelector('[type=submit]');
    if(send.disabled||owner!==user)return;
    send.disabled=true;
    try{
      await sdk.set(sdk.ref(db,'reviews/'+user.uid+'/'+order.id),{
        stars:Number(form.elements.score.value),text,gameId:order.gameId,state:'pending',createdAt:sdk.serverTimestamp()
      });
      box.close();
    }catch{send.disabled=false;status.textContent='Gönderilemedi. Sipariş durumunu ve bağlantını kontrol et.';}
  };
  box.showModal();
}

export function receive(data){
  published=Object.values(data||{}).filter(valid);
}
const forGame=g=>published.filter(r=>g.variants.some(v=>v.id===r.gameId));
export function rating(g){
  const rows=forGame(g);
  if(!rows.length)return '';
  const avg=(rows.reduce((sum,r)=>sum+r.stars,0)/rows.length).toFixed(1).replace('.',',');
  return '<span class="reviewScore">★ '+avg+' / 5 · '+rows.length+' değerlendirme</span>';
}
