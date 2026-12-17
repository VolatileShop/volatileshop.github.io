let checking=false;
async function reconnect(){
  if(checking||!navigator.onLine||document.hidden)return;
  checking=true;
  try{
    const r=await fetch('/index.html',{method:'HEAD',cache:'no-store',credentials:'omit',redirect:'error'});
    if(r.ok){location.replace(location.pathname==='/offline.html'?'/':location.href);return;}
  }catch{}
  checking=false;
}
window.addEventListener('online',reconnect);
document.addEventListener('visibilitychange',reconnect);
setInterval(reconnect,8000);
reconnect();
