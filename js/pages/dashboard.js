// Screen 1: Dashboard
import { h } from '../lib/html.js';
import { DATA, S, UI, openItems, itemsIn } from '../store.js';
import { icons, pri, why, actions, searchBox, stateCard } from '../ui.js';
import { nowWall, longDate, ampm, sameDay, hour, minutesBetween, stamp } from '../lib/time.js';

// ---- tile definitions: each is a filter over the open feed ----
// Everything in the open Priority Feed needs Anita's attention, so this tile matches the feed's total and P1 count.
const isNeedsMe = () => true;
const isBlocked = (it) =>
  it.status === 'Blocked' ||
  DATA.blockers.some((b) => b.ticket === it.ref || ((it.why || '').includes(b.ticket) && /block/i.test(it.why)));
// Rule: still in To do after day 4 of the sprint. (No per-ticket "last update" in the mock, so WIP staleness can't be shown.)
const isAtRisk = (it) => it.source === 'Jira' && it.status === 'To do' && DATA.sprint.day > 4;
const isMeeting = (it) => it.source === 'Calendar';
const FILTERS = { needs: isNeedsMe, blocked: isBlocked, risk: isAtRisk, meetings: isMeeting };

function tiles(open) {
  const now = nowWall();
  const needs = open.filter(isNeedsMe);
  const next = open.filter((i) => i.source === 'Calendar' && i.start > now).sort((a, b) => a.start.localeCompare(b.start))[0];
  const nextText = next ? `Next: ${ampm(next.start)} ${next.title.replace(/^Release /, '').replace(/,.*$/, '')}` : 'No more today';
  return [
    { k: 'needs', label: 'Needs me', n: needs.length, sub: `${needs.filter((i) => i.priority === 'P1').length} are P1`, tone: 'red' },
    { k: 'blocked', label: 'Blocked', n: DATA.blockers.length, sub: `${DATA.blockers.filter((b) => b.on_me).length} waiting on you`, tone: 'red' },
    { k: 'risk', label: 'At risk', n: DATA.teams.reduce((s, t) => s + t.at_risk, 0), sub: 'Still To do after day 4', tone: 'amber' },
    { k: 'meetings', label: 'Meetings today', n: open.filter(isMeeting).length, sub: nextText, tone: 'muted' },
  ];
}

// Jira tickets and GitHub PRs carry an ID. Clicking it opens the item in its tool; the title opens WorkRadar's details page.
const idChip = (it) =>
  it.source === 'Jira' || it.source === 'GitHub'
    ? h`<button class="idchip" data-act="open-tool" data-id="${it.id}" aria-label="Open ${it.ref} in ${it.source}">${it.ref}</button>`
    : '';

// A blocker row maps to the feed item that carries it (ticket itself, or the email that mentions it).
const blockerItem = (b) => {
  const all = itemsIn('open').concat(itemsIn('snoozed'), itemsIn('done'));
  return all.find((i) => i.ref === b.ticket) || all.find((i) => (i.why || '').includes(b.ticket) && /block/i.test(i.why));
};

const greeting = () => { const hr = hour(nowWall()); return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; };

function header() {
  const now = nowWall();
  const ago = Math.max(0, minutesBetween(DATA.sync.last_synced, now));
  return h`<header class="pagehead">
    <div><h1>${greeting()}, ${DATA.user.name}</h1>
    <p class="sub">${longDate(now)} · Sprint day ${DATA.sprint.day} of ${DATA.sprint.length} · auto-synced from Jira, Slack, Gmail, GitHub, Calendar ${ago} min ago</p></div>
    ${searchBox()}
  </header>`;
}

function aiBox() {
  if (S.demo.aiFail) {
    return stateCard({
      tone: 'amber', icon: icons.spark, title: 'AI summary unavailable',
      text: "We couldn't write today's summary. Your Priority Feed still works and is ranked as usual.",
      buttons: h`<button class="b primary" data-act="demo-off" data-arg="aiFail">Try again</button><a class="b" href="#/feed">Go to feed</a>`,
    });
  }
  if (S.demo.emptyFeed) {
    const sn = itemsIn('snoozed').length;
    return h`<section class="ai">
      <div class="aihead"><h2>AI summary</h2><span class="small">Generated ${ampm(nowWall())} from ${DATA.ai_summary.from_updates} updates</span></div>
      <ul><li><b>All clear:</b> nothing needs you right now. No open items from Jira, Slack, Gmail, GitHub or Calendar.</li>
      ${sn ? h`<li><b>Coming back later:</b> ${sn} snoozed item${sn === 1 ? '' : 's'} will return to your feed when the snooze ends.</li>` : ''}</ul>
    </section>`;
  }
  const ai = DATA.ai_summary;
  return h`<section class="ai">
    <div class="aihead"><h2>AI summary</h2>
      <span class="small">Generated ${ampm(ai.generated_at)} from ${ai.from_updates} updates · <button class="linkbtn" data-act="regen">Regenerate</button></span></div>
    <ul>${ai.bullets.map((b) => { const i = b.indexOf(': '); return h`<li><b>${b.slice(0, i + 1)}</b> ${b.slice(i + 2)}</li>`; })}</ul>
  </section>`;
}

function feedCard(open) {
  const f = open.filter(FILTERS[UI.tile]);
  const top = f.slice(0, 5);
  const t = tiles(open).find((x) => x.k === UI.tile);
  let body;
  if (S.demo.emptyFeed) {
    body = stateCard({
      tone: 'teal', icon: icons.check, title: `All clear, ${DATA.user.name}`,
      text: "Nothing needs you right now. We'll flag new items as they come in from your tools.",
      buttons: h`<button class="b primary" data-act="goto-done">View Done today</button><a class="b" href="#/feed?tab=snoozed">Snoozed (${itemsIn('snoozed').length})</a>`,
    });
  } else if (!top.length) {
    body = h`<p class="muted pad">Nothing in “${t.label}” right now.</p>`;
  } else {
    body = h`<table class="t"><thead><tr><th scope="col" style="width:8%">Priority</th><th scope="col" style="width:9%">Source</th><th scope="col" style="width:31%">Title</th><th scope="col" style="width:22%">Why it's here</th><th scope="col" style="width:30%">Actions</th></tr></thead>
      <tbody>${top.map((it) => h`<tr class="${UI.flash === it.id ? 'flash' : ''}"><td>${pri(it.priority)}<span class="score">Score ${it.score}</span></td><td>${it.source}</td>
        <td class="${it.priority === 'P1' ? 'strong' : ''}">${idChip(it)}<a class="tl" href="#/item/${it.id}">${it.title}</a></td>
        <td>${why(it)}</td><td>${actions(it, 'feed')}</td></tr>`)}</tbody></table>`;
  }
  const riskNote = UI.tile === 'risk' && !S.demo.emptyFeed
    ? h`<p class="foot">Showing the at-risk tickets that are in your feed (${f.length} of ${t.n}). Open Jira for the rest.</p>` : '';
  return h`<section class="card">
    <div class="cardhead"><h2>Priority Feed · top 5${UI.tile !== 'needs' ? h` <span class="muted">· ${t.label}</span>` : ''}</h2>
      <a class="strong-link" href="#/feed">See all ${f.length}</a></div>
    ${body}${riskNote}
  </section>`;
}

const BAR_MAX = 15; // bar width = count / 15 of the track (matches the design's proportions)
function sprint() {
  const row = (label, n, color) => h`<span>${label}</span><div class="track"><div class="fill" style="width:${Math.round((n / BAR_MAX) * 100)}%;background:${color}"></div></div><b class="num">${n}</b>`;
  return h`<section class="card"><h2 class="mb">Jira · sprint progress by team</h2>
    <div class="teams">${DATA.teams.map((t) => h`<div>
      <div class="teamhead"><b>${t.name} (${t.key})</b>
        <span class="tag ${t.at_risk >= 3 ? 'red' : t.at_risk > 0 ? 'amber' : 'teal'}">${t.at_risk ? `⚑ ${t.at_risk} at risk` : 'On track'}</span></div>
      <div class="bars">${row('To do', t.todo, '#7C8DB0')}${row('WIP', t.wip, '#2F4FC9')}${row('Blocked', t.blocked, '#B93A12')}${row('Done', t.done, '#1B998B')}${row('Dropped', t.dropped, '#A3AAB6')}</div>
    </div>`)}</div>
    <p class="foot">⚑ At risk = still in To do after day 4 (week 1 Thursday) of a 10-day sprint, or in WIP with no update for 3 working days.</p>
  </section>`;
}

function blocked() {
  return h`<section class="card"><h2 class="mb">Who's blocked</h2>
    <table class="t"><thead><tr><th scope="col" style="width:11%">Ticket</th><th scope="col" style="width:13%">Feature</th><th scope="col" style="width:10%">Who</th><th scope="col" style="width:13%">Waiting on</th><th scope="col" style="width:26%">Reason</th><th scope="col" style="width:12%">Blocked for</th><th scope="col" style="width:15%">Action</th></tr></thead>
    <tbody>${DATA.blockers.map((b) => {
      const it = blockerItem(b);
      return h`<tr class="${b.on_me ? 'onme' : ''}"><td class="strong">${it ? h`<a class="tl" href="#/item/${it.id}">${b.ticket}</a>` : b.ticket}</td><td>${b.feature}</td><td>${b.who}</td>
      <td class="${b.on_me ? 'redb' : ''}">${b.waiting_on}</td><td>${b.reason}</td><td>${b.days} ${b.days === 1 ? 'day' : 'days'}</td>
      <td>${it ? (b.on_me ? h`<a class="b primary" href="#/item/${it.id}">Decide now</a>` : h`<a class="b" href="#/item/${it.id}">View details</a>`) : ''}</td></tr>`;
    })}</tbody></table>
  </section>`;
}

function slack(open) {
  const all = open.filter((i) => i.source === 'Slack');
  const rows = all.filter((i) => UI.slack === 'All' || (UI.slack === 'DMs' ? i.channel_type === 'DM' : i.channel_type === 'Group'));
  const now = nowWall();
  const from = (i) => (i.channel_type === 'DM' ? `${i.from.split(' ')[0]} (${i.team})` : i.from);
  const msg = (i) => { const t = i.title.replace(/^[A-Za-z]+: /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  return h`<section class="card">
    <div class="cardhead"><div class="inline"><h2>Slack</h2><span class="pill purple">${all.length} unread</span></div>
      <div class="seg" role="group" aria-label="Message type">${['All', 'DMs', 'Group'].map((l) => h`<button class="${UI.slack === l ? 'on' : ''}" data-act="slack-tab" data-arg="${l}" aria-pressed="${String(UI.slack === l)}">${l}</button>`)}</div></div>
    ${rows.length ? h`<table class="t"><thead><tr><th scope="col" style="width:16%">From</th><th scope="col" style="width:10%">Type</th><th scope="col" style="width:30%">Message</th><th scope="col" style="width:16%">Date and time</th><th scope="col" style="width:28%">Actions</th></tr></thead>
      <tbody>${rows.map((i) => h`<tr><td>${from(i)}</td><td>${i.channel_type}</td><td><span class="clamp2" title="${msg(i)}">${msg(i)}</span></td>
        <td class="muted">${stamp(i.created, now)}</td><td>${actions(i, 'slack', 'slack')}</td></tr>`)}</tbody></table>`
      : h`<p class="muted pad">No ${UI.slack === 'All' ? '' : UI.slack === 'DMs' ? 'direct ' : 'group '}messages need you.</p>`}
  </section>`;
}

function doneToday() {
  const now = nowWall();
  const done = itemsIn('done').filter((i) => i.done_at && sameDay(i.done_at, now)).sort((a, b) => b.done_at.localeCompare(a.done_at));
  const auto = done.filter((i) => i.done_auto).length;
  return h`<section class="card" id="done-today">
    <div class="cardhead"><div class="inline"><h2>Done today</h2><span class="pill teal">${done.length} closed · ${auto} auto-detected</span></div>
      <a class="strong-link" href="#/feed?tab=done">See this week</a></div>
    ${done.length ? h`<table class="t"><thead><tr><th scope="col" style="width:9%">Source</th><th scope="col" style="width:39%">Item</th><th scope="col" style="width:34%">How it closed</th><th scope="col" style="width:18%">When</th></tr></thead>
      <tbody>${done.map((i) => h`<tr><td>${i.source}</td><td>${i.source === 'Jira' ? `${i.ref} ` : i.source === 'GitHub' ? `${i.ref} ` : ''}${i.title}</td>
        <td>${i.done_auto ? h`<span class="why done">Auto · ${i.done_how.replace(/^([A-Z])([a-z])/, (_, a, b) => a.toLowerCase() + b)}</span>` : h`<span class="why manual">${i.done_how}</span>`}</td>
        <td class="muted">${ampm(i.done_at)}</td></tr>`)}</tbody></table>` : h`<p class="muted pad">Nothing closed yet today.</p>`}
  </section>`;
}

export function dashboard() {
  const open = openItems();
  return h`${header()}
    <div class="kpis">${tiles(open).map((t) => {
      const sel = UI.tile === t.k;
      return h`<button class="kpi${sel ? ' sel' : ''}" data-act="tile" data-arg="${t.k}" data-fk="tile-${t.k}" aria-pressed="${String(sel)}">
        <div class="klabel">${t.label}${sel ? ' · showing' : ''}</div><div class="knum">${t.n}</div><div class="ksub ${t.tone}">${t.sub}</div></button>`;
    })}</div>
    ${aiBox()}${feedCard(open)}${sprint()}${blocked()}${slack(open)}${doneToday()}`;
}
