// Shared UI pieces: sidebar, search box, badges, action buttons + menus, banners, empty state, toast.
import { h } from './lib/html.js';
import { DATA, S, UI, personOpen } from './store.js';
import { nowWall, snoozeOptions, ampm } from './lib/time.js';

export const icons = {
  search: (s = 18, c = '#5B6474') => h`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>`,
  check: h`<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F6B62" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"></path></svg>`,
  refresh: h`<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#A1300E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5l2 2"></path><path d="M20 4v5h-5"></path><path d="M20 12a8 8 0 0 1-14 5l-2-2"></path><path d="M4 20v-5h5"></path></svg>`,
  spark: h`<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8A5300" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"></path></svg>`,
  plug: h`<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2F4FC9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0z"></path><path d="M12 18v4"></path></svg>`,
  offline: h`<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#A1300E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z"></path><path d="M4 4l16 16"></path></svg>`,
};

// ---------- sidebar ----------
const DEMO = [
  ['gmailFail', 'Gmail sync failure'],
  ['aiFail', 'AI summary failure'],
  ['offline', 'Offline'],
  ['emptyFeed', 'Empty feed'],
  ['firstTime', 'First-time (no tools)'],
];
export function sidebar(route) {
  const link = (href, label, on) => h`<a href="${href}" class="nav${on ? ' on' : ''}"${on ? h` aria-current="page"` : ''}>${label}</a>`;
  return h`<nav class="side" aria-label="Main">
    <div class="brand">WorkRadar</div>
    ${link('#/', 'Dashboard', route === 'dashboard')}
    ${link('#/feed', 'Priority Feed', route === 'feed' || route === 'item')}
    ${link('#/search', 'Search', route === 'search')}
    <section class="demo" aria-label="Demo controls">
      <h2>Demo controls</h2>
      ${DEMO.map(([k, label]) => h`<label><input type="checkbox" data-demo="${k}" data-fk="demo-${k}"${S.demo[k] ? h` checked` : ''}>${label}</label>`)}
      <button class="b demo-reset" data-act="reset" data-fk="demo-reset">Reset demo data</button>
    </section>
  </nav>`;
}

export const searchBox = () => h`<label class="searchbox" data-act="search-open">${icons.search()}<span class="sr">Search</span>
  <input id="global-search" type="search" readonly placeholder="Search everything (⌘K)" data-fk="gsearch"></label>`;

// ---------- badges ----------
export const pri = (p) => h`<span class="pri ${p.toLowerCase()}">${p}</span>`;
export const why = (it) => h`<span class="why ${it.priority.toLowerCase()}">${it.why}</span>`;

// ---------- banners ----------
export function banners() {
  const out = [];
  if (S.demo.offline) {
    out.push(h`<div class="banner err" role="alert"><span class="bicon err">${icons.offline}</span>
      <div class="btext"><b>You're offline</b><span>Showing data from ${ampm(DATA.ai_summary.generated_at)}. Actions you take will sync when you're back online.</span></div>
      <div class="bbtn"><button class="b primary" data-act="demo-off" data-arg="offline">Retry now</button></div></div>`);
  }
  if (S.demo.gmailFail && !UI.dismissed.gmail) {
    out.push(h`<div class="banner err" role="alert"><span class="bicon err">${icons.refresh}</span>
      <div class="btext"><b>Gmail stopped syncing</b><span>Last synced 2 hours ago. Email items may be out of date. Your other sources are fine.</span></div>
      <div class="bbtn"><button class="b primary" data-act="demo-off" data-arg="gmailFail">Reconnect Gmail</button><button class="b" data-act="dismiss-gmail">Dismiss</button></div></div>`);
  }
  return out;
}

// ---------- empty / error card ----------
export function stateCard({ tone, icon, title, text, buttons, shows }) {
  return h`<section class="card state">
    <span class="bicon big ${tone}" aria-hidden="true">${icon}</span>
    <h2>${title}</h2><p>${text}</p>
    <div class="btns">${buttons}</div>
    ${shows ? h`<p class="shows"><b>Shows on:</b> ${shows}</p>` : ''}
  </section>`;
}

// ---------- action buttons + menus ----------
const TOOL = { Jira: 'Jira', Slack: 'Slack', Gmail: 'Gmail', GitHub: 'GitHub', Calendar: 'Calendar' };

function assignPop(it) {
  const people = DATA.people;
  return h`<div class="pop assign" role="dialog" aria-label="Assign to">
    <label class="srch"><span class="sr">Search teammates</span><input type="search" placeholder="Search teammates" data-input="assignq" autocomplete="off"></label>
    <p class="perr" data-perr role="alert" hidden>No teammate found for “<span data-perr-q></span>”. Check the spelling or try a team (PAY, PLT, MOB).</p>
    <div class="plist">${people.map((p) => h`<button class="prow${it.assignee === p.name ? ' cur' : ''}" data-act="assign" data-id="${it.id}" data-arg="${p.name}" data-q="${(p.name + ' ' + p.team).toLowerCase()}">
      <span><b>${p.name.split(' ')[0]}</b> · ${p.team}</span><span class="mut">${personOpen(p.name)} open</span></button>`)}</div>
    <p class="note">${it.source === 'Jira' ? 'Updates the assignee in Jira too.' : 'Assigns it in WorkRadar only.'}</p>
  </div>`;
}

function snoozePop(it) {
  const opts = snoozeOptions(nowWall());
  return h`<div class="pop" role="menu" style="width:240px">
    ${opts.map((o) => h`<button role="menuitem" class="mi split" data-act="snooze" data-id="${it.id}" data-arg="${o.until}" data-label="${o.label}"><span>${o.label}</span><span class="mut">${o.hint}</span></button>`)}
    ${UI.pick
      ? h`<div class="pickrow"><label><span class="sr">Pick date and time</span><input type="datetime-local" data-pick value="${nowWall().slice(0, 16)}" min="${nowWall().slice(0, 16)}"></label>
          <button class="b primary" data-act="snooze-pick" data-id="${it.id}">Snooze</button></div>`
      : h`<button role="menuitem" class="mi" data-act="pickdate">Pick date and time…</button>`}
    <p class="note">Hides it in WorkRadar only.</p>
  </div>`;
}

function morePop(it) {
  return h`<div class="pop" role="menu" style="width:200px">
    <button role="menuitem" class="mi" data-act="move" data-id="${it.id}" data-arg="1">Move up</button>
    <button role="menuitem" class="mi" data-act="move" data-id="${it.id}" data-arg="-1">Move down</button>
    <button role="menuitem" class="mi" data-act="open-tool" data-id="${it.id}">Open in ${TOOL[it.source]} ↗</button>
    <button role="menuitem" class="mi" data-act="copy" data-id="${it.id}">Copy link</button>
  </div>`;
}

// mode 'feed': Assign Done Snooze ⋯ · mode 'slack': Open in Slack, Done, Snooze
export function actions(it, scope, mode = 'feed', opts = {}) {
  const key = `${scope}:${it.id}`;
  const cur = UI.menu && UI.menu.key === key ? UI.menu.type : null;
  const trig = (type, label, arrow) => h`<button class="b${cur === type ? ' on' : ''}" data-act="menu" data-menu="${type}" data-key="${key}" data-fk="m-${type}-${key}" aria-haspopup="${type === 'assign' ? 'dialog' : 'menu'}" aria-expanded="${String(cur === type)}">${label}${arrow && cur === type ? ' ▴' : ''}</button>`;
  const done = h`<button class="b" data-act="done" data-id="${it.id}">${opts.doneLabel || 'Done'}</button>`;
  const snooze = h`<div class="rel">${trig('snooze', 'Snooze', true)}${cur === 'snooze' ? snoozePop(it) : ''}</div>`;
  if (mode === 'slack') {
    return h`<div class="acts"><button class="b" data-act="open-tool" data-id="${it.id}">Open in Slack</button>${done}${snooze}</div>`;
  }
  return h`<div class="acts">
    <div class="rel">${trig('assign', 'Assign', true)}${cur === 'assign' ? assignPop(it) : ''}</div>
    ${done}${snooze}
    <div class="rel"><button class="b${cur === 'more' ? ' on' : ''}" data-act="menu" data-menu="more" data-key="${key}" data-fk="m-more-${key}" aria-label="More actions" aria-haspopup="menu" aria-expanded="${String(cur === 'more')}">⋯</button>${cur === 'more' ? morePop(it) : ''}</div>
  </div>`;
}

export const toastHtml = () =>
  UI.toast
    ? h`<div class="toast"><span>${UI.toast.msg}</span>${UI.toast.undo ? h`<button data-act="undo" data-fk="undo">Undo</button>` : ''}<button class="x" data-act="toast-close" aria-label="Dismiss">×</button></div>`
    : '';

// ---------- first-time state (full screen) ----------
export function connectScreen() {
  return h`<div class="firstrun">${stateCard({
    tone: 'blue', icon: icons.plug, title: 'Connect your tools',
    text: 'WorkRadar needs at least one source to build your feed. Most PMs start with Jira and Slack.',
    buttons: h`<button class="b primary" data-act="connect" data-arg="Jira" data-fk="connect-jira">Connect Jira</button><button class="b" data-act="connect" data-arg="Slack">Connect Slack</button>`,
  })}</div>`;
}
