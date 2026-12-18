// Screen 2: Priority Feed
import { h } from '../lib/html.js';
import { DATA, S, UI, openItems, itemsIn } from '../store.js';
import { icons, searchBox, stateCard, actions } from '../ui.js';
import { nowWall, ampm, dayShort, dayDiff, stamp, minutesBetween } from '../lib/time.js';

// ---------- filter dimensions (multi-select checklists) ----------
const dateOf = (it) => it.due || it.start || null;
const bucket = (it) => {
  const d = dateOf(it);
  if (!d) return 'none';
  const n = dayDiff(nowWall(), d);
  return n <= 0 ? 'today' : n <= 2 ? 'soon' : n <= 7 ? 'week' : 'later';
};
export const DIMS = {
  team: { label: 'Team', opts: [['PLT', 'Platform'], ['PAY', 'Payments'], ['MOB', 'Mobile'], ['none', 'No team']], get: (it) => it.team || 'none' },
  source: { label: 'Source', opts: ['Jira', 'Gmail', 'Slack', 'GitHub', 'Calendar'].map((x) => [x, x]), get: (it) => it.source },
  priority: { label: 'Priority', opts: [['P1', 'P1'], ['P2', 'P2'], ['P3', 'P3']], get: (it) => it.priority },
  due: { label: 'Due', opts: [['today', 'Today or overdue'], ['soon', 'Next 2 days'], ['week', 'This week'], ['later', 'Later'], ['none', 'No due date']], get: bucket },
};
const SORTS = [['priority', 'AI priority'], ['due', 'Due date'], ['newest', 'Newest'], ['source', 'Source']];

// ---------- list building ----------
const tabItems = (tab) => {
  if (tab === 'open') return openItems();
  const l = itemsIn(tab);
  return tab === 'done'
    ? l.sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''))
    : l.sort((a, b) => (a.snoozed_until || '').localeCompare(b.snoozed_until || ''));
};
const band = (a, b) => (a.priority < b.priority ? -1 : a.priority > b.priority ? 1 : 0) || b.score - a.score;
const SORTERS = {
  priority: band,
  due: (a, b) => (dateOf(a) || '9').localeCompare(dateOf(b) || '9') || b.score - a.score,
  newest: (a, b) => (b.created || b.start || b.due || '').localeCompare(a.created || a.start || a.due || ''),
  source: (a, b) => a.source.localeCompare(b.source) || b.score - a.score,
};
const passes = (it) => Object.entries(UI.feed.filters).every(([k, sel]) => !sel.length || sel.includes(DIMS[k].get(it)));
export const visible = () => {
  const l = tabItems(UI.feed.tab).filter(passes);
  return UI.feed.tab === 'open' ? l.sort(SORTERS[UI.feed.sort]) : l;
};
const activeFilters = () => Object.values(UI.feed.filters).some((s) => s.length);

// ---------- labels ----------
const TAG = { Jira: 'jira', Slack: 'slack', Gmail: 'email', GitHub: 'github', Calendar: 'cal' };
const TAGTEXT = { Gmail: 'Email' };
const hasId = (it) => it.source === 'Jira' || it.source === 'GitHub';
const relDay = (s) => { const n = dayDiff(s, nowWall()); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : dayShort(s); };
function whenLabel(it) {
  if (UI.feed.tab === 'done') return it.done_at ? ampm(it.done_at) : '';
  if (UI.feed.tab === 'snoozed') return it.snoozed_until ? `Until ${stamp(it.snoozed_until, nowWall())}` : '';
  if (it.start) return ampm(it.start);
  if (it.due) { const n = dayDiff(nowWall(), it.due); return n < 0 ? 'Overdue' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? dayShort(it.due) : stamp(it.due, nowWall()).replace(/ \d+:\d+ [AP]M$/, ''); }
  return it.created ? relDay(it.created) : '';
}
const whyText = (it) => (UI.feed.tab === 'done' ? `${it.done_auto ? 'Auto · ' : ''}${it.done_how}` : it.why);

// ---------- pieces ----------
function chipLabel(dim) {
  const sel = UI.feed.filters[dim];
  const names = DIMS[dim].opts.filter(([v]) => sel.includes(v)).map(([, l]) => l);
  return `${DIMS[dim].label}: ${!sel.length ? 'All' : names.length <= 3 ? names.join(', ') : `${names.length} selected`}`;
}

function chip(dim, base) {
  const key = `chip:${dim}`;
  const open = UI.menu && UI.menu.key === key;
  const on = UI.feed.filters[dim].length > 0;
  const d = DIMS[dim];
  const draft = UI.feed.draft || [];
  const all = d.opts.length;
  return h`<div class="rel"><button class="c${open ? ' open' : on ? ' on' : ''}" data-act="chip" data-menu="chip" data-key="${key}" data-dim="${dim}" data-fk="chip-${dim}" aria-haspopup="true" aria-expanded="${String(open)}">${chipLabel(dim)} ${open ? '▴' : '▾'}</button>
    ${open ? h`<div class="pop checks" role="group" aria-label="${d.label} filter">
      <label><input type="checkbox" data-chk="${dim}" data-val="*" data-fk="chk-${dim}-all" data-indet="${draft.length > 0 && draft.length < all ? '1' : '0'}"${draft.length === all ? h` checked` : ''}>Select all<span class="mut cnt">${base.length}</span></label>
      <hr>
      ${d.opts.map(([v, l]) => h`<label><input type="checkbox" data-chk="${dim}" data-val="${v}" data-fk="chk-${dim}-${v}"${draft.includes(v) ? h` checked` : ''}>${l}<span class="mut cnt">${base.filter((it) => d.get(it) === v).length}</span></label>`)}
      <div class="chkfoot"><button class="b linkish" data-act="chip-clear" data-dim="${dim}">Clear</button><button class="b primary" data-act="chip-apply" data-dim="${dim}"${draft.length ? '' : h` disabled`}>Apply</button></div>
    </div>` : ''}</div>`;
}

function row(it, sel) {
  const p = it.priority.toLowerCase();
  return h`<button class="frow${sel ? ' sel' : ''}${UI.flash === it.id ? ' flash' : ''}" data-act="select" data-id="${it.id}" aria-current="${String(sel)}">
    <span class="stag ${TAG[it.source]}">${TAGTEXT[it.source] || it.source}</span>
    <span class="fmain"><span class="ftitle clamp2" title="${it.title}">${hasId(it) ? h`<b class="rid">${it.ref}</b> ` : ''}${it.title}</span><span class="fwhy ${UI.feed.tab === 'done' ? 'okc' : p}">${whyText(it)}</span></span>
    <span class="fwhen">${whenLabel(it)}<span class="score">Score ${it.score}</span></span></button>`;
}

const GROUPS = [['P1', 'Do now · P1', 'g1'], ['P2', 'Today · P2', 'g2'], ['P3', 'This week · P3', 'g3']];

function list(items, selId) {
  if (UI.feed.tab === 'open' && UI.feed.sort === 'priority') {
    return GROUPS.map(([p, label, cls]) => {
      const g = items.filter((i) => i.priority === p);
      return g.length ? h`<h3 class="ghead ${cls}">${label}</h3>${g.map((i) => row(i, i.id === selId))}` : '';
    });
  }
  return h`${UI.feed.tab === 'open' ? h`<h3 class="ghead g3">Sorted by ${SORTS.find(([k]) => k === UI.feed.sort)[1].toLowerCase()}</h3>` : ''}${items.map((i) => row(i, i.id === selId))}`;
}

function preview(it) {
  const tag = h`<span class="stag big ${TAG[it.source]}">${hasId(it) ? `${it.source} · ${it.ref}` : it.source === 'Slack' ? `Slack · ${it.ref}` : TAGTEXT[it.source] || it.source}</span>`;
  const tab = UI.feed.tab;
  const when = it.due ? ['Due', stamp(it.due, nowWall())] : it.start ? ['When', stamp(it.start, nowWall())] : it.created ? ['Received', stamp(it.created, nowWall())] : null;
  const signals = (it.signals || []).filter((s) => s.points > 0 || s.signal === 'auto_p1');
  const details = [
    it.team && ['Team', DATA.teams.find((t) => t.key === it.team).name],
    it.status && ['Status', it.status],
    it.assignee && ['Assignee', it.assignee.replace(' Kumar', '').replace(' Sharma', '')],
    it.from && [it.source === 'Jira' ? 'Reporter' : 'From', it.from],
    when,
    tab === 'snoozed' && it.snoozed_until && ['Snoozed until', stamp(it.snoozed_until, nowWall())],
    tab === 'done' && ['Closed', `${it.done_how} · ${ampm(it.done_at)}`],
  ].filter(Boolean);
  const summary = (it.ai_summary || []).join(' ');
  return h`<aside class="preview" aria-label="Preview">
    <div class="pvtop">${tab === 'open' || tab === 'snoozed' ? h`<span class="pri ${it.priority.toLowerCase()}">${it.priority}</span>` : ''}${tag}</div>
    <h2>${it.title}</h2>
    ${summary ? h`<div class="pvai"><b>AI summary</b><br>${summary}</div>` : ''}
    ${tab !== 'done' && signals.length ? h`<div class="pvwhy"><b>Why ${it.priority}</b> <span class="mut">· score ${it.score}</span><ul>${signals.map((s) => h`<li>${s.label}</li>`)}</ul></div>` : ''}
    <dl class="pvdl">${details.map(([k, v]) => h`<dt>${k}</dt><dd>${v}</dd>`)}</dl>
    ${tab === 'open' ? actions(it, 'preview') : tab === 'snoozed' ? h`<div class="acts"><button class="b primary" data-act="unsnooze" data-id="${it.id}">Move back to Open</button></div>` : ''}
    <div class="pvlinks"><button class="linkbtn big" data-act="open-tool" data-id="${it.id}">Open in ${it.source} ↗</button><a href="#/item/${it.id}">Full details →</a></div>
  </aside>`;
}

function emptyBody() {
  const tab = UI.feed.tab;
  if (activeFilters()) {
    return stateCard({ tone: 'blue', icon: icons.search(28, '#2F4FC9'), title: 'No items match these filters', text: 'Remove a filter to see more of your feed.',
      buttons: h`<button class="b primary" data-act="clear-all">Clear all filters</button>` });
  }
  if (tab === 'open') {
    return stateCard({ tone: 'teal', icon: icons.check, title: `All clear, ${DATA.user.name}`, text: "Nothing needs you right now. We'll flag new items as they come in from your tools.",
      buttons: h`<button class="b primary" data-act="feed-tab" data-arg="done">View Done today</button><button class="b" data-act="feed-tab" data-arg="snoozed">Snoozed (${itemsIn('snoozed').length})</button>`,
      shows: 'Dashboard › Priority Feed, and the Priority Feed page' });
  }
  return h`<p class="muted pad">${tab === 'snoozed' ? 'Nothing is snoozed.' : 'Nothing is done yet.'}</p>`;
}

export function feedPage() {
  const F = UI.feed;
  const now = nowWall();
  const ago = Math.max(0, minutesBetween(DATA.sync.last_synced, now));
  const counts = { open: openItems().length, snoozed: itemsIn('snoozed').length, done: itemsIn('done').length };
  const base = tabItems(F.tab);
  const items = visible();
  // keep a sensible selection: same id if still listed, else the item now sitting at the old position
  let sel = items.find((i) => i.id === F.sel);
  if (!sel && items.length) sel = items[Math.min(F.selIdx, items.length - 1)];
  if (sel) { F.sel = sel.id; F.selIdx = items.indexOf(sel); }
  return h`<header class="pagehead"><div><h1>Priority Feed</h1>
    <p class="sub">Ranked by AI across Jira, Slack, Gmail, GitHub, Calendar · auto-synced ${ago} min ago</p></div>${searchBox()}</header>
    <div class="tabs" role="tablist" aria-label="Feed status">${[['open', 'Open'], ['snoozed', 'Snoozed'], ['done', 'Done']].map(([k, l]) =>
      h`<button role="tab" class="tab${F.tab === k ? ' on' : ''}" aria-selected="${String(F.tab === k)}" data-act="feed-tab" data-arg="${k}" data-fk="tab-${k}">${l} · ${counts[k]}</button>`)}</div>
    <div class="filterbar">
      <div class="chips">${Object.keys(DIMS).map((d) => chip(d, base))}${activeFilters() ? h`<button class="c plain" data-act="clear-all">Clear all</button>` : ''}</div>
      ${F.tab === 'open' ? h`<label class="sortby">Sort by <select data-sort data-fk="sort">${SORTS.map(([k, l]) => h`<option value="${k}"${F.sort === k ? h` selected` : ''}>${l}</option>`)}</select></label>` : ''}
    </div>
    ${items.length
      ? h`<div class="feedgrid"><section class="flist" aria-label="Feed">${list(items, sel && sel.id)}</section>${preview(sel)}</div>`
      : emptyBody()}`;
}
