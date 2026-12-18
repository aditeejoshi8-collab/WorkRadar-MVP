import { h } from './lib/html.js';
import { setClock, nowWall, dayTime } from './lib/time.js';
import { init, onChange, S, UI, DATA, find, markDone, snooze, assign, move, unsnooze, setDemo, resetDemo, toast, undo, closeToast, addRecent } from './store.js';
import { sidebar, banners, toastHtml, connectScreen } from './ui.js';
import { dashboard } from './pages/dashboard.js';
import { feedPage, DIMS } from './pages/feed.js';
import { itemPage } from './pages/detail.js';
import { searchPage } from './pages/search.js';
import { openModal, closeModal, isOpen, initModal } from './modal.js';

const app = document.getElementById('app');
const toasts = document.getElementById('toasts');

function route() {
  const path = location.hash.replace(/^#/, '').split('?')[0] || '/';
  if (path.startsWith('/feed')) return 'feed';
  if (path.startsWith('/item')) return 'item';
  if (path.startsWith('/search')) return 'search';
  return 'dashboard';
}

const NEXT = { feed: 'Priority Feed', item: 'Item Details', search: 'Search' };
const placeholder = (r) => h`<header class="pagehead"><div><h1>${NEXT[r]}</h1><p class="sub">This screen is built in a later step.</p></div></header>
  <section class="card"><p>Back to the <a href="#/">Dashboard</a>.</p></section>`;

function render() {
  const y = window.scrollY;
  const ae = document.activeElement;
  const fk = ae && ae.dataset ? ae.dataset.fk : null;
  const caret = ae && ae.type === 'search' && fk ? [ae.selectionStart, ae.selectionEnd] : null;
  const r = route();
  app.innerHTML = String(h`<div class="layout">${sidebar(r)}<main class="main">${banners()}${S.demo.firstTime ? connectScreen() : r === 'dashboard' ? dashboard() : r === 'feed' ? feedPage() : r === 'search' ? searchPage(new URLSearchParams(location.hash.split('?')[1] || '').get('q') || '') : r === 'item' ? itemPage(decodeURIComponent(location.hash.replace(/^#\/item\//, '').split('?')[0])) : placeholder(r)}</main></div>`);
  app.querySelectorAll('[data-indet="1"]').forEach((e) => { e.indeterminate = true; });
  toasts.innerHTML = String(toastHtml());
  window.scrollTo(0, y);
  placePops();
  if (UI.flash) { const r = app.querySelector('.flash'); if (r) { const b = r.getBoundingClientRect(); if (b.top < 8 || b.bottom > innerHeight - 8) r.scrollIntoView({ block: 'center' }); } }
  if (UI.focusPop) {
    UI.focusPop = false;
    const pop = app.querySelector('.pop');
    const first = pop && (pop.querySelector('input[type=search], input[type=checkbox]') || pop.querySelector('button'));
    if (first) first.focus();
  } else if (fk) {
    const el = app.querySelector(`[data-fk="${CSS.escape(fk)}"]`) || toasts.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
    if (el) { el.focus(); if (caret && el.setSelectionRange) { try { el.setSelectionRange(caret[0], caret[1]); } catch { /* not a text input */ } } }
  }
}

// Keep an open ⋯ / Assign / Snooze popover fully on screen: flip it above its button when there is no room below.
function placePops() {
  app.querySelectorAll('.pop').forEach((p) => {
    p.style.top = ''; p.style.bottom = ''; p.style.transform = '';
    let r = p.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) {
      p.style.top = 'auto'; p.style.bottom = '44px';
      r = p.getBoundingClientRect();
      if (r.top < 8) { // no room above either: go back below and scroll the page so the popover fits
        p.style.top = ''; p.style.bottom = '';
        window.scrollBy(0, Math.min(p.getBoundingClientRect().bottom - innerHeight + 16, p.parentElement.getBoundingClientRect().top - 8));
      }
    }
    r = p.getBoundingClientRect();
    if (r.left < 8) p.style.transform = `translateX(${8 - r.left}px)`;
    else if (r.right > innerWidth - 8) p.style.transform = `translateX(${innerWidth - 8 - r.right}px)`;
  });
}

function closeMenu(refocus) {
  if (!UI.menu) return;
  const m = UI.menu;
  UI.menu = null; UI.pick = false;
  render();
  if (refocus) { const t = app.querySelector(`[data-menu="${m.type}"][data-key="${CSS.escape(m.key)}"]`); if (t) t.focus(); }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (UI.menu && !e.target.closest('.rel')) closeMenu(false); return; }
  const { act, id, arg, label } = el.dataset;
  switch (act) {
    case 'menu':
      if (UI.menu && UI.menu.key === el.dataset.key && UI.menu.type === el.dataset.menu) { closeMenu(true); return; }
      UI.menu = { type: el.dataset.menu, key: el.dataset.key }; UI.pick = false; UI.focusPop = true; render(); return;
    case 'chip': {
      const dim = el.dataset.dim;
      if (UI.menu && UI.menu.key === el.dataset.key) { closeMenu(true); return; }
      const cur = UI.feed.filters[dim];
      UI.feed.draft = cur.length ? [...cur] : DIMS[dim].opts.map(([v]) => v); // "All" opens with everything ticked
      UI.menu = { type: 'chip', key: el.dataset.key }; UI.focusPop = true; render(); return;
    }
    case 'chip-apply': {
      const dim = el.dataset.dim, all = DIMS[dim].opts.length;
      UI.feed.filters[dim] = UI.feed.draft.length === all ? [] : [...UI.feed.draft];
      UI.menu = null; UI.feed.draft = null; render(); return;
    }
    case 'chip-clear': UI.feed.filters[el.dataset.dim] = []; UI.menu = null; UI.feed.draft = null; render(); return;
    case 'clear-all': UI.feed.filters = { team: [], source: [], priority: [], due: [] }; UI.menu = null; render(); return;
    case 'feed-tab': UI.feed.tab = arg; UI.feed.sel = null; UI.feed.selIdx = 0; UI.menu = null; if (route() !== 'feed') location.hash = '#/feed'; else render(); return;
    case 'select': UI.feed.sel = id; UI.menu = null; render(); return;
    case 'ask-slack': toast(`Demo only: would open Slack to message ${arg}`); return;
    case 'unsnooze': unsnooze(id); return;
    case 'search-open': openModal(); return;
    case 'sf-pick': UI.search[el.dataset.dim] = arg; UI.search.tab = 'All'; UI.menu = null; render(); return;
    case 'stab': UI.search.tab = arg; render(); return;
    case 'show-src': UI.search.showSrc = !UI.search.showSrc; render(); return;
    case 'search-clear': Object.assign(UI.search, { team: '', date: 'any', status: 'any', person: '', tab: 'All' }); UI.menu = null; render(); return;
    case 'filter-person': UI.search.person = arg; UI.search.tab = 'All'; history.replaceState(null, '', '#/search?q='); render(); return;
    case 'recent': case 'suggest': { const t = `#/search?q=${encodeURIComponent(arg)}`; if (act === 'recent') addRecent(arg); if (location.hash === t) render(); else location.hash = t; return; }
    case 'tile': UI.tile = UI.tile === arg && arg !== 'needs' ? 'needs' : arg; render(); return;
    case 'slack-tab': UI.slack = arg; render(); return;
    case 'done': markDone(id); return;
    case 'assign': assign(id, arg); return;
    case 'snooze': snooze(id, arg, label); return;
    case 'pickdate': UI.pick = true; UI.focusPop = false; render(); app.querySelector('[data-pick]')?.focus(); return;
    case 'snooze-pick': {
      const v = app.querySelector('[data-pick]')?.value;
      if (!v) return;
      const until = `${v}:00+05:30`;
      if (until <= nowWall()) { toast('Pick a time in the future'); return; }
      snooze(id, until, dayTime(until)); return;
    }
    case 'move': move(id, +arg); return;
    case 'open-tool': { UI.menu = null; toast(`Demo only: would open this ${find(id).source} item in ${find(id).source}`); return; }
    case 'copy': {
      const link = `${location.origin}${location.pathname}#/item/${id}`;
      UI.menu = null;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copied'), () => toast('Couldn’t copy the link'));
      return;
    }
    case 'undo': undo(); return;
    case 'toast-close': closeToast(); return;
    case 'connect': setDemo('firstTime', false); toast(`${arg} connected (demo) · building your feed`); return;
    case 'reset': resetDemo(); return;
    case 'demo-off': setDemo(arg, false); toast(arg === 'offline' ? 'Back online' : arg === 'gmailFail' ? 'Gmail reconnected' : 'AI summary refreshed'); return;
    case 'dismiss-gmail': UI.dismissed.gmail = true; render(); return;
    case 'regen': toast('AI summary is up to date (mock data)'); return;
    case 'goto-done': document.getElementById('done-today')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
  }
});

document.addEventListener('change', (e) => {
  const d = e.target.dataset || {};
  if (d.demo) setDemo(d.demo, e.target.checked);
  if (d.sort !== undefined) { UI.feed.sort = e.target.value; render(); }
  if (d.chk) {
    const all = DIMS[d.chk].opts.map(([v]) => v);
    const set = new Set(UI.feed.draft);
    if (d.val === '*') { UI.feed.draft = e.target.checked ? all : []; }
    else { e.target.checked ? set.add(d.val) : set.delete(d.val); UI.feed.draft = all.filter((v) => set.has(v)); }
    render();
  }
});

document.addEventListener('input', (e) => {
  if (e.target.dataset && e.target.dataset.input === 'pagesearch') {
    history.replaceState(null, '', `#/search?q=${encodeURIComponent(e.target.value)}`);
    UI.search.person = ''; // typing starts a fresh text search
    render();
    return;
  }
  if (e.target.dataset && e.target.dataset.input === 'assignq') {
    const q = e.target.value.trim().toLowerCase();
    const pop = e.target.closest('.pop');
    let shown = 0;
    pop.querySelectorAll('.prow').forEach((b) => { b.hidden = !!q && !b.dataset.q.includes(q); if (!b.hidden) shown++; });
    const none = !!q && shown === 0;
    pop.querySelector('[data-perr]').hidden = !none;
    pop.querySelector('[data-perr-q]').textContent = e.target.value.trim();
    e.target.setAttribute('aria-invalid', String(none));
    e.target.closest('.srch').classList.toggle('bad', none);
  }
});

document.addEventListener('keydown', (e) => {
  if (isOpen()) return; // the pop-up handles its own keys
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openModal(); return; }
  if (e.key === 'Escape' && UI.menu) { closeMenu(true); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'global-search') { e.preventDefault(); openModal(); return; }
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.input === 'pagesearch') { addRecent(e.target.value); render(); return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest && e.target.closest('.pop')) {
    const list = [...e.target.closest('.pop').querySelectorAll('button:not([hidden]), input')];
    const i = list.indexOf(e.target);
    const n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
    if (n) { e.preventDefault(); n.focus(); }
  }
});

function applyQuery() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  if (route() === 'feed' && ['open', 'snoozed', 'done'].includes(q.get('tab'))) { UI.feed.tab = q.get('tab'); UI.feed.sel = null; UI.feed.selIdx = 0; }
}
window.addEventListener('hashchange', () => {
  UI.menu = null; applyQuery(); render(); window.scrollTo(0, 0);
  if (route() === 'search') document.querySelector('[data-fk="psearch"]')?.focus();
});

(async function boot() {
  try {
    const res = await fetch('data/workradar-mock-data.json');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    init(data);
    setClock(data.generated_at);
    onChange(render);
    initModal();
    applyQuery();
    render();
  } catch (err) {
    app.innerHTML = '<p style="padding:32px;font-family:Inter,system-ui,sans-serif">Couldn’t load the mock data. Start the app with <code>python3 -m http.server 5173</code> from this folder and open <code>http://localhost:5173</code> (opening index.html directly won’t work in most browsers).</p>';
    console.error(err);
  }
})();
