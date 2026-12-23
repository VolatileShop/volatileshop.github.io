export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeImageUrl(url, allowInternalSvg = true) {
  const trimmed = String(url || '').trim();
  if (!trimmed || trimmed.length > 2000) return '';
  if (allowInternalSvg && trimmed.startsWith('data:image/svg+xml')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export const FALLBACK_GAME_IMG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
    <rect width="640" height="400" fill="#0d1124"/>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="24" font-weight="700">VolatileShop</text>
  </svg>`
)}`;

export function getPlatformBadgeClasses(category) {
  switch (category) {
    case 'PSN':
      return 'bg-sky-500/20 text-sky-300 border-sky-400/40';
    case 'Steam':
      return 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40';
    default:
      return 'bg-purple-500/20 text-purple-300 border-purple-400/40';
  }
}

export function formatDateTime(ts) {
  if (!ts) return '-';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('tr-TR');
  }
}
