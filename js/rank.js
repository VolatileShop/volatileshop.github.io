const week=7*86400000;
const add=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
function top(m,min=3){
  return [...m].filter(([,n])=>n>=min).sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).slice(0,10).map(([id])=>id);
}
function votes(users,resolve){
  const counts=new Map();
  for(const choices of Object.values(users||{})){
    const ids=new Set(Object.keys(choices||{}).filter(id=>choices[id]).map(resolve).filter(Boolean));
    for(const id of ids)add(counts,id);
  }
  return top(counts);
}
export function rank(games,orders,favorites,watchlist,upcoming,now){
  const ids=new Map();
  for(const game of games)for(const v of game.variants)ids.set(v.id,game.groupId||game.id);
  const total=new Map(),current=new Map(),previous=new Map(),growth=new Map();
  for(const order of orders){
    const id=ids.get(order.gameId);
    if(!id||order.status!=='completed')continue;
    const age=now-order.createdAt;
    if(!Number.isFinite(age)||age<0)continue;
    add(total,id);
    if(age<week)add(current,id);
    else if(age<2*week)add(previous,id);
  }
  for(const [id,n] of current)if(n>=3)growth.set(id,n-(previous.get(id)||0));
  const waiting=new Set(upcoming.map(g=>g.id));
  return {weekly:top(current),orders:top(total),rising:top(growth,1),
    favorites:votes(favorites,id=>ids.get(id)),waiting:votes(watchlist,id=>waiting.has(id)?id:null)};
}
