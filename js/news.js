(() => {
  const button = document.getElementById('newsButton');
  const news = document.getElementById('shopNews');
  const edition = news.querySelector('.releaseMeta b').textContent;
  const key = 'vs.news.seen';
  try {
    button.classList.toggle('unread', localStorage.getItem(key) !== edition);
  } catch { button.classList.add('unread'); }

  button.onclick = () => {
    news.showModal();
    news.querySelector(".newsList").scrollTop = 0;
    button.classList.remove('unread');
    try { localStorage.setItem(key, edition); } catch {}
  };
  news.onclick = event => {
    if (event.target !== news) return;
    const r = news.getBoundingClientRect();
    const {clientX:x, clientY:y} = event;
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) news.close();
  };
  news.querySelector('a').onclick = event => {
    const tab = document.querySelector('[data-category="Yakında"]');
    if (!tab || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    news.close();
    tab.click();
    document.getElementById('calendar').scrollIntoView({block:'start'});
  };
})();
