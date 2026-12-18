// Screen 3: Item Details
import { h } from '../lib/html.js';
import { DATA, S, UI, items, find } from '../store.js';
import { searchBox, actions } from '../ui.js';
import { nowWall, ampm, dayShort, dayDiff, stamp, minutesBetween, sameDay } from '../lib/time.js';
import { baseScore } from '../lib/scoring.js';

const TAG = { Jira: 'jira', Slack: 'slack', Gmail: 'email', GitHub: 'github', Calendar: 'cal' };
const hasId = (it) => it.source === 'Jira' || it.source === 'GitHub';
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const RAMP = ['#A1300E', '#D0573A', '#E8907A', '#F4C3B5', '#F9DDD4']; // dark → light red, by weight
const REPLY = { Jira: 'Open in Jira', Slack: 'Reply in Slack', Gmail: 'Reply in Gmail', GitHub: 'Review in GitHub', Calendar: 'Open in Calendar' };

const whenOf = (it) => it.due || it.start || null;
function dueChip(it) {
  const d = whenOf(it);
  if (!d) return '';
  const n = dayDiff(nowWall(), d);
  const label = n < 0 ? 'Overdue' : n === 0 ? `Due today, ${ampm(d)}` : n === 1 ? `Due tomorrow, ${ampm(d)}` : `Due ${dayShort(d)} ${d.slice(8, 10).replace(/^0/, '')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]}`;
  const prefix = it.start ? label.replace(/^Due/, 'Starts') : label;
  return h`<span class="hchip ${n <= 0 ? 'red' : 'muted'}">${prefix}</span>`;
}

// related = ids listed on this item + items that list this item
const relatedOf = (it) => {
  const all = items();
  const ids = new Set([...(it.related || []), ...all.filter((o) => (o.related || []).includes(it.id)).map((o) => o.id)]);
  return all.filter((o) => ids.has(o.id) && o.id !== it.id);
};

function activityOf(it) {
  if (it.activity && it.activity.length) return it.activity;
  if (it.created) return [{ at: it.created, source: it.source, text: `${it.from ? it.from + ': ' : ''}${it.title}` }];
  return [];
}
const actTime = (at) => (sameDay(at, nowWall()) ? ampm(at) : stamp(at, nowWall()));

function whyCard(it) {
  const sig = (it.signals || []).filter((s) => s.points > 0 || s.signal === 'auto_p1');
  if (!sig.length && !it.move) return '';
  const rows = sig.slice().sort((a, b) => b.points - a.points).map((s, i) => ({ label: s.label, pts: s.points, color: RAMP[Math.min(i, RAMP.length - 1)], auto: s.signal === 'auto_p1' }));
  if (it.move) rows.push({ label: `Manual move ${it.move > 0 ? 'up' : 'down'}`, pts: it.move, color: it.move > 0 ? RAMP[1] : '#A3AAB6' });
  const raw = baseScore(it) + it.move;
  return h`<section class="card">
    <div class="cardhead"><h2>Why it's ${it.priority}</h2><span class="small">Priority score ${it.score} / 100</span></div>
    <div class="whygrid">${rows.map((r) => h`<span>${r.label}</span>
      <div class="track" role="img" aria-label="${r.auto ? 'Auto P1' : `${r.pts > 0 ? '+' : ''}${r.pts} points`}"><div class="fill" style="width:${r.auto ? 0 : Math.max(8, Math.round((Math.abs(r.pts) / 35) * 100))}%;background:${r.color}"></div></div>
      <b>${r.auto ? 'Auto' : `${r.pts > 0 ? '+' : ''}${r.pts}`}</b>`)}</div>
    ${it.auto_p1 && it.score < 70 ? h`<p class="foot">Auto P1: from your manager and you're in To, so it stays P1 whatever the score.</p>` : ''}
    ${raw > 100 ? h`<p class="foot">Score is capped at 100.</p>` : ''}
    <p class="foot">Disagree? Use ⋯ → Move up / Move down. WorkRadar learns from it.</p>
  </section>`;
}

function detailsCard(it) {
  const team = it.team && DATA.teams.find((t) => t.key === it.team);
  const w = it.due ? ['Due', stamp(it.due, nowWall())] : it.start ? ['When', stamp(it.start, nowWall())] : it.created ? ['Received', stamp(it.created, nowWall())] : null;
  const ago = Math.max(0, minutesBetween(DATA.sync.last_synced, nowWall()));
  const rows = [
    ['Source', hasId(it) ? `${it.source} · ${it.ref}` : it.source],
    team && ['Team', `${team.name} (${team.key})`],
    it.feature && ['Feature', it.feature],
    it.assignee && ['Assignee', it.assignee === DATA.user.name ? `${it.assignee} (you)` : it.assignee],
    it.from && [it.source === 'Jira' ? 'Reporter' : 'From', it.from],
    it.source === 'Jira' && ['Sprint', `${DATA.sprint.name} · day ${DATA.sprint.day} of ${DATA.sprint.length}`],
    w,
    ['Last synced', `${ago} min ago`],
  ].filter(Boolean);
  return h`<section class="card"><h2 class="mb12">Details</h2><dl class="dgrid">${rows.map(([k, v]) => h`<dt>${k}</dt><dd>${v}</dd>`)}</dl></section>`;
}

function relatedCard(it) {
  const rel = relatedOf(it);
  return h`<section class="card"><h2 class="mb12">Related</h2>${rel.length
    ? h`<ul class="rel-list">${rel.map((o) => h`<li><a href="#/item/${o.id}">${o.source} · ${clip(`${hasId(o) ? o.ref + ' ' : ''}${o.title}`, 64)}</a>
        <div class="rsub ${o.state === 'open' && o.priority === 'P1' ? 'red' : ''}">${o.state === 'open' ? `${o.priority} · ${o.why}` : o.state === 'done' ? `Done · ${o.done_how}` : 'Snoozed'}</div></li>`)}</ul>`
    : h`<p class="muted small">No related items.</p>`}</section>`;
}

export function itemPage(id) {
  const it = find(id);
  const search = searchBox();
  if (!it) {
    return h`<header class="pagehead"><nav aria-label="Breadcrumb" class="crumb"><a href="#/feed">Priority Feed</a> / Not found</nav>${search}</header>
      <section class="card"><h1 style="font-size:22px">We couldn't find that item</h1><p class="muted" style="margin-top:8px">It may have been removed. <a href="#/feed">Back to the Priority Feed</a>.</p></section>`;
  }
  const crumb = hasId(it) ? it.ref : clip(it.title, 40);
  const act = activityOf(it);
  const actSources = [...new Set(act.map((a) => a.source.split(' ')[0]))];
  const asked = it.from && it.source !== 'Slack' && DATA.people.find((p) => it.from.startsWith(p.name.split(' ')[0]));
  const stateChip = it.state === 'done' ? h`<span class="hchip teal">Done · ${it.done_how}</span>` : it.state === 'snoozed' ? h`<span class="hchip muted">Snoozed${it.snoozed_until ? ` until ${stamp(it.snoozed_until, nowWall())}` : ''}</span>` : '';
  const open = it.state === 'open';
  return h`<header class="pagehead"><nav aria-label="Breadcrumb" class="crumb"><a href="#/feed">Priority Feed</a> / <span aria-current="page">${crumb}</span></nav>${search}</header>
  <header class="dhead">
    <div class="hchips">${open || it.state === 'snoozed' ? h`<span class="pri ${it.priority.toLowerCase()}">${it.priority}</span>` : ''}
      <span class="hchip ${TAG[it.source]}">${hasId(it) ? `${it.source} · ${it.ref}` : it.source === 'Slack' ? `Slack · ${it.ref}` : it.source === 'Gmail' ? 'Email' : it.source}</span>
      ${it.status ? h`<span class="hchip blue">${it.status}</span>` : ''}${open ? dueChip(it) : ''}${stateChip}</div>
    <h1>${it.title}</h1>
    <div class="acts">${open ? actions(it, 'detail', 'feed', { doneLabel: 'Mark done' }) : it.state === 'snoozed' ? h`<button class="b" data-act="unsnooze" data-id="${it.id}">Move back to Open</button>` : ''}
      <button class="b primary" data-act="open-tool" data-id="${it.id}">Open in ${it.source} ↗</button></div>
  </header>
  <div class="dgridwrap">
    <div class="dcol">
      ${it.ai_next_step ? h`<section class="nextstep"><div class="eyebrow">AI · SUGGESTED NEXT STEP</div><p>${it.ai_next_step}</p>
        <div class="acts"><button class="b" data-act="open-tool" data-id="${it.id}">${REPLY[it.source]} ↗</button>${asked ? h`<button class="b ghostw" data-act="ask-slack" data-arg="${asked.name.split(' ')[0]}">Ask ${asked.name.split(' ')[0]} in Slack ↗</button>` : ''}</div></section>` : ''}
      ${it.ai_summary && it.ai_summary.length ? h`<section class="ai"><div class="aihead"><h2>AI summary</h2><span class="small">Generated ${ampm(DATA.ai_summary.generated_at)} · <button class="linkbtn" data-act="regen">Regenerate</button></span></div>
        <ul>${it.ai_summary.map((b) => h`<li>${b}</li>`)}</ul></section>` : ''}
      ${whyCard(it)}
      <section class="card"><h2 class="mb12">Activity ${act.length ? h`<span class="actsub">· auto-synced from ${actSources.join(', ')}</span>` : ''}</h2>
        ${act.length ? h`<ol class="timeline">${act.map((a, i) => h`<li${i === act.length - 1 ? h` class="last"` : ''}><span class="dot"></span><div class="small">${actTime(a.at)} · ${a.source}</div><div class="atext">${a.text}</div></li>`)}</ol>`
          : h`<p class="muted small">No activity synced for this item yet.</p>`}</section>
    </div>
    <div class="dcol">${detailsCard(it)}${relatedCard(it)}</div>
  </div>`;
}
