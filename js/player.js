const suffix = /#vs-style-([0-4])-([0-3])$/;

export function styleFor(url = '') {
  const match = String(url).match(suffix);
  return { url: String(url || '').replace(suffix, ''), frame: match?.[1] || '0', sky: match?.[2] || '0' };
}

export function collection(history) {
  const owned = new Map();
  for (const r of history) {
    if (r.status !== 'completed' || typeof r.gameName !== 'string' || !r.gameName.trim()) continue;
    const id = r.gameName.trim().normalize('NFC').toLowerCase();
    if (!owned.has(id)) owned.set(id, { ...r, platforms: new Set(), copies: 0 });
    const game = owned.get(id);
    game.platforms.add(r.category);
    game.copies++;
  }
  return [...owned.values()];
}

export function library(owned, catalog, cover, esc) {
  return '<section class="ownedGrid">' + owned.map(r => {
    const g = catalog.find(g => g.id === r.gameId || g.variants?.some(v => v.id === r.gameId)) ||
      catalog.find(g => g.name.toLowerCase() === r.gameName.toLowerCase());
    return `<article>${cover(g)}<div><small>${esc([...r.platforms].join(' · '))}</small>
      <h3>${esc(r.gameName)}</h3><small>${r.copies} teslimat · ${new Date(r.createdAt).toLocaleDateString('tr-TR')}</small></div></article>`;
  }).join('') + '</section>';
}
