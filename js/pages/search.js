// Screen 4b: Search results page
import { h } from '../lib/html.js';
import { DATA, S, UI } from '../store.js';
import { icons, stateCard } from '../ui.js';
import { runSearch, hl, suggest, metaLine, snippetOf, personSub, groupOf, answerFor, GROUP_ORDER } from '../lib/search.js';

const TAG = { Jira: 'jira', Slack: 'slack', Gmail: 'email', GitHub: 'github', Calendar: 'cal', Person: 'person' };
const SF = {
  team: { label: 'Team', opts: [['', 'All'], ['PLT', 'Platform'], ['PAY', 'Payments'], ['MOB', 'Mobile']] },
  date: { label: 'Date', opts: [['any', 'Any time'], ['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']] },
  status: { label: 'Status', opts: [['any', 'Any'], ['open', 'Open'], ['snoozed', 'Snoozed'], ['done', 'Done']] },
  person: { label: 'People', get opts() { return [['', 'Any'], ...DATA.people.map((p) => [p.name, p.name])]; } }, // lazy: DATA loads after this module
};
const DEFAULTS = { team: '', date: '7', status: 'open', person: '' };

const chipLabel = (d) => `${SF[d].label}: ${SF[d].opts.find(([v]) => v === UI.search[d])[1]}`;
function chip(dim) {
  const key = `sf:${dim}`;
  const open = UI.menu && UI.menu.key === key;
  return h`<div class="rel"><button class="c${open ? ' open' : UI.search[dim] !== DEFAULTS[dim] ? ' on' : ''}" data-act="menu" data-menu="schip" data-key="${key}" data-fk="sf-${dim}" aria-haspopup="menu" aria-expanded="${String(open)}">${chipLabel(dim)} ${open ? '▴' : '▾'}</button>
    ${open ? h`<div class="pop" role="menu" style="left:0;right:auto;width:210px">${SF[dim].opts.map(([v, l]) =>
      h`<button role="menuitem" class="mi split" data-act="sf-pick" data-dim="${dim}" data-arg="${v}"><span>${l}</span>${UI.search[dim] === v ? '✓' : ''}</button>`)}</div>` : ''}</div>`;
}

function card(r, toks) {
  if (r.kind === 'person') {
    return h`<button class="rcard" data-act="filter-person" data-arg="${r.p.name}"><span class="stag person">Person</span>
      <span class="rmain"><span class="rtitle">${hl(r.p.name, toks)}</span><span class="rsnip">${personSub(r.p)}</span><span class="rmeta">Click to see their items</span></span></button>`;
  }
  const it = r.it;
  return h`<a class="rcard" href="#/item/${it.id}"><span class="stag ${TAG[it.source]}">${it.source}</span>
    <span class="rmain"><span class="rtitle">${it.source === 'Jira' || it.source === 'GitHub' ? h`<b class="rid">${hl(it.ref, toks)}</b> ` : ''}${hl(it.title, toks)}</span><span class="rsnip">${hl(snippetOf(it, toks), toks)}</span><span class="rmeta">${metaLine(it)}</span></span></a>`;
}

export function searchPage(q) {
  const toks = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const { items, people } = runSearch(q, UI.search);
  const all = [...items, ...people];
  const counts = {};
  all.forEach((r) => { const g = groupOf(r); counts[g] = (counts[g] || 0) + 1; });
  const tabs = ['All', ...GROUP_ORDER.filter((g) => counts[g])];
  if (!tabs.includes(UI.search.tab)) UI.search.tab = 'All';
  const list = UI.search.tab === 'All' ? all : all.filter((r) => groupOf(r) === UI.search.tab);
  const browsing = !toks.length && !UI.search.person;
  const ans = items.length && toks.length ? answerFor(q, items) : null;
  const filtered = Object.keys(DEFAULTS).some((d) => UI.search[d] !== DEFAULTS[d]);

  let results;
  if (browsing) {
    results = h`<section class="card"><p class="muted">Type to search across Jira, Slack, Gmail, GitHub and Calendar, or pick a recent search.</p></section>`;
  } else if (!all.length) {
    const sug = suggest(q);
    results = stateCard({
      tone: 'blue', icon: icons.search(28, '#2F4FC9'), title: q.trim() ? `No results for “${q.trim()}”` : 'Nothing found for these filters',
      text: h`Check the spelling or remove a filter.${sug ? h` Did you mean <b>${sug}</b>?` : ''}`,
      buttons: h`${sug ? h`<button class="b primary" data-act="suggest" data-arg="${sug}">Search “${sug}”</button>` : ''}<button class="b" data-act="search-clear">Clear filters</button>`,
      shows: 'Search page and the ⌘K pop-up',
    });
  } else {
    results = h`<section aria-label="Results" class="rlist"><p class="small">${list.length} result${list.length === 1 ? '' : 's'} · sorted by relevance${UI.search.person && !toks.length ? ` · items involving ${UI.search.person}` : ''}</p>${list.map((r) => card(r, toks))}</section>`;
  }

  return h`<header class="pagehead col"><h1>Search</h1>
    <label class="bigsearch">${icons.search(22, '#2F4FC9')}<span class="sr">Search</span>
      <input type="search" value="${q}" data-input="pagesearch" data-fk="psearch" autocomplete="off" placeholder="Search tickets, messages, emails, people"></label>
    <div class="tabs" role="tablist" aria-label="Source">${tabs.map((g) => h`<button role="tab" class="tab${UI.search.tab === g ? ' on' : ''}" aria-selected="${String(UI.search.tab === g)}" data-act="stab" data-arg="${g}">${g === 'Person' ? 'People' : g} · ${g === 'All' ? all.length : counts[g]}</button>`)}</div>
    <div class="chips">${Object.keys(SF).map(chip)}${filtered ? h`<button class="c plain" data-act="search-clear">Clear filters</button>` : ''}</div>
  </header>
  <div class="feedgrid sgrid">${results}
    <aside class="aians" aria-label="AI answer"><h2>AI answer</h2>
      ${ans ? h`<p>${ans.text}</p><p class="small">Based on ${ans.based} results · <button class="linkbtn" data-act="show-src">${UI.search.showSrc ? 'Hide sources' : 'Show sources'}</button></p>
        ${UI.search.showSrc ? h`<ul class="srcs">${items.slice(0, 5).map((r) => h`<li><a href="#/item/${r.it.id}">${r.it.source} · ${r.it.title}</a></li>`)}</ul>` : ''}`
        : h`<p class="muted">${toks.length ? 'No answer to write for this search.' : 'Ask about a person, ticket or topic and WorkRadar will summarise what it finds.'}</p>`}
      <hr><h3>Recent searches</h3>
      <div class="mrecent">${S.recent.map((r) => h`<button class="c" data-act="recent" data-arg="${r}">${r}</button>`)}</div>
    </aside></div>`;
}
