// ⌘K quick search pop-up. Lives in #modal, outside #app, so the page re-rendering never disturbs the input.
import { h } from './lib/html.js';
import { UI, addRecent, S, refresh } from './store.js';
import { runSearch, hl, suggest, metaLine, personSub, groupOf, SRC_GROUP, GROUP_ORDER } from './lib/search.js';
import { icons } from './ui.js';

const root = () => document.getElementById('modal');
const TAG = { Jira: 'jira', Slack: 'slack', Gmail: 'email', GitHub: 'github', Calendar: 'cal', Person: 'person' };
let M = null; // { q, tab, sel, rows, chips, prev }
export const isOpen = () => !!M;

const FILTERS = { team: '', date: 'any', status: 'any', person: '' };
const CAP = 3; // rows per group when "All" is selected

export function openModal(q = '') {
  if (M) { document.getElementById('msearch').focus(); return; }
  M = { q, tab: 'All', sel: 0, rows: [], chips: ['All'], prev: document.activeElement };
  root().innerHTML = String(h`<div class="overlay" data-modal-overlay>
    <div class="sdialog" role="dialog" aria-modal="true" aria-label="Search">
      <label class="sinput">${icons.search(22)}<span class="sr">Search</span>
        <input id="msearch" type="search" role="combobox" aria-expanded="true" aria-controls="mlist" aria-autocomplete="list" placeholder="Search tickets, messages, emails, people" autocomplete="off" value="${q}">
        <kbd>Esc</kbd></label>
      <div id="mchips" class="mchips" role="tablist" aria-label="Filter by source"></div>
      <div id="mlist" class="mlist" role="listbox" aria-label="Results"></div>
      <div id="mfoot" class="mfoot"></div>
    </div></div>`);
  const app = document.getElementById('app');
  app.inert = true;
  update();
  const inp = document.getElementById('msearch');
  inp.focus();
  inp.setSelectionRange(q.length, q.length);
}

export function closeModal(restore = true) {
  if (!M) return;
  const prev = M.prev;
  M = null;
  root().innerHTML = '';
  document.getElementById('app').inert = false;
  if (restore && prev && document.contains(prev)) prev.focus();
}

function goAll() {
  const q = M.q.trim();
  addRecent(q);
  closeModal(false);
  UI.search.tab = 'All';
  const target = `#/search?q=${encodeURIComponent(q)}`;
  if (location.hash === target) refresh(); else location.hash = target;
}

function activate(i) {
  const r = M.rows[i];
  if (!r) { if (M.q.trim()) goAll(); return; }
  addRecent(M.q);
  closeModal(false);
  if (r.kind === 'item') { location.hash = `#/item/${r.it.id}`; return; }
  UI.search.person = r.p.name; UI.search.tab = 'All';
  if (location.hash === '#/search?q=') refresh(); else location.hash = '#/search?q=';
}

const row = (r, i, toks) => {
  const sel = i === M.sel;
  const tag = r.kind === 'person' ? 'Person' : r.it.source;
  const hasId = r.kind !== 'person' && (r.it.source === 'Jira' || r.it.source === 'GitHub');
  const title = r.kind === 'person' ? r.p.name : r.it.title;
  const sub = r.kind === 'person' ? personSub(r.p) : metaLine(r.it);
  return h`<a href="${r.kind === 'person' ? '#/search?q=' : `#/item/${r.it.id}`}" class="srow${sel ? ' sel' : ''}" role="option" id="sr-${i}" aria-selected="${String(sel)}" data-i="${i}" tabindex="-1">
    <span class="stag ${TAG[tag]}">${tag}</span>
    <span class="smain"><span class="stitle">${hasId ? h`<b class="rid">${hl(r.it.ref, toks)}</b> ` : ''}${hl(title, toks)}</span><span class="ssub">${sub}</span></span>
    ${sel ? h`<kbd class="open">↵ Open</kbd>` : ''}</a>`;
};

function update() {
  const q = M.q;
  const { items, people, toks } = runSearch(q, FILTERS);
  const all = [...items, ...people];
  const counts = {};
  all.forEach((r) => { const g = groupOf(r); counts[g] = (counts[g] || 0) + 1; });
  M.chips = ['All', ...GROUP_ORDER.filter((g) => counts[g])];
  if (!M.chips.includes(M.tab)) M.tab = 'All';
  const list = M.tab === 'All' ? all : all.filter((r) => groupOf(r) === M.tab);

  // build visible rows grouped by section, capped when browsing "All"
  const sections = [];
  GROUP_ORDER.forEach((g) => {
    const rs = list.filter((r) => groupOf(r) === g);
    if (rs.length) sections.push([g, rs, M.tab === 'All' ? rs.slice(0, CAP) : rs]);
  });
  M.rows = sections.flatMap(([, , shown]) => shown);
  M.sel = Math.min(M.sel, Math.max(0, M.rows.length - 1));

  document.getElementById('mchips').innerHTML = String(h`${M.chips.map((g) =>
    h`<button class="c${M.tab === g ? ' open' : ''}" role="tab" aria-selected="${String(M.tab === g)}" data-chip="${g}">${g === 'All' ? 'All' : g} ${g === 'All' ? all.length : counts[g]}</button>`)}`);

  let body;
  if (!toks.length) {
    body = h`<div class="mhint"><p>Type to search tickets, messages, emails and people.</p>
      <div class="mrecent"><span class="small">Recent</span>${S.recent.map((r) => h`<button class="c" data-recent="${r}">${r}</button>`)}</div></div>`;
  } else if (!all.length) {
    const sug = suggest(q);
    body = h`<div class="mempty"><span class="bicon big blue">${icons.search(28, '#2F4FC9')}</span>
      <h2>No results for “${q.trim()}”</h2>
      <p>Check the spelling or remove a filter.${sug ? h` Did you mean <b>${sug}</b>?` : ''}</p>
      <div class="btns">${sug ? h`<button class="b primary" data-suggest="${sug}">Search “${sug}”</button>` : ''}<button class="b" data-clear-filters>Clear filters</button></div></div>`;
  } else {
    let idx = 0;
    body = h`${sections.map(([g, rs, shown]) => h`<div class="sgroup">${SRC_GROUP[g]} · ${rs.length}</div>${shown.map((r) => row(r, idx++, toks))}`)}`;
  }
  document.getElementById('mlist').innerHTML = String(body);
  document.getElementById('msearch').setAttribute('aria-activedescendant', M.rows.length ? `sr-${M.sel}` : '');
  document.getElementById('mfoot').innerHTML = String(h`<span>↑ ↓ to move · ↵ to open · Tab to filter</span>${all.length ? h`<a href="#/search?q=${encodeURIComponent(q.trim())}" data-all>See all ${all.length} results →</a>` : ''}`);
}

export function initModal() {
  const r = root();
  r.addEventListener('input', (e) => {
    if (e.target.id !== 'msearch') return;
    M.q = e.target.value; M.sel = 0; update();
  });
  r.addEventListener('click', (e) => {
    if (!M) return;
    const t = e.target;
    if (t.matches('[data-modal-overlay]')) { closeModal(); return; }
    const chip = t.closest('[data-chip]');
    if (chip) { M.tab = chip.dataset.chip; M.sel = 0; update(); document.getElementById('msearch').focus(); return; }
    const rec = t.closest('[data-recent]');
    if (rec) { M.q = rec.dataset.recent; const i = document.getElementById('msearch'); i.value = M.q; M.sel = 0; update(); i.focus(); return; }
    const sg = t.closest('[data-suggest]');
    if (sg) { M.q = sg.dataset.suggest; const i = document.getElementById('msearch'); i.value = M.q; M.sel = 0; update(); i.focus(); return; }
    if (t.closest('[data-clear-filters]')) { M.tab = 'All'; update(); return; }
    if (t.closest('[data-all]')) { e.preventDefault(); goAll(); return; }
    const rowEl = t.closest('[data-i]');
    if (rowEl) { e.preventDefault(); activate(+rowEl.dataset.i); }
  });
  r.addEventListener('keydown', (e) => {
    if (!M) return;
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!M.rows.length) return;
      M.sel = (M.sel + (e.key === 'ArrowDown' ? 1 : -1) + M.rows.length) % M.rows.length;
      update();
      document.getElementById(`sr-${M.sel}`)?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter' && e.target.id === 'msearch') { e.preventDefault(); activate(M.sel); return; }
    if (e.key === 'Tab') { // Tab cycles the source filter; it also keeps focus inside the dialog
      e.preventDefault();
      const i = M.chips.indexOf(M.tab);
      M.tab = M.chips[(i + (e.shiftKey ? -1 : 1) + M.chips.length) % M.chips.length];
      M.sel = 0; update();
    }
  });
}
