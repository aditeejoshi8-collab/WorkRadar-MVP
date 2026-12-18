// Search: AND-match every word across title / ID / why / AI summary / people, with simple relevance ranking.
import { h } from './html.js';
import { DATA, items } from '../store.js';
import { dayDiff, nowWall, stamp } from './time.js';

export const tokensOf = (q) => q.toLowerCase().trim().split(/\s+/).filter(Boolean);
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const teamName = (k) => (DATA.teams.find((t) => t.key === k) || {}).name || '';
const has = (text, t) => text.toLowerCase().includes(t);
const wordStart = (text, t) => new RegExp('(^|[^a-z0-9])' + reEsc(t)).test(text.toLowerCase());

export const SRC_GROUP = { Jira: 'Tickets', GitHub: 'Pull requests', Slack: 'Messages', Gmail: 'Emails', Calendar: 'Meetings', Person: 'People' };
export const GROUP_ORDER = ['Jira', 'GitHub', 'Slack', 'Gmail', 'Calendar', 'Person'];

function scoreItem(it, toks) {
  const f = {
    title: it.title,
    ref: `${it.ref || ''} ${it.source}${it.source === 'Gmail' ? ' email' : ''}`,
    why: it.why || '',
    sum: (it.ai_summary || []).join(' '),
    meta: [it.from, it.feature, it.status, it.assignee, teamName(it.team), it.channel_type].filter(Boolean).join(' '),
  };
  let total = 0;
  for (const t of toks) {
    let s = 0;
    if (has(f.title, t)) s = Math.max(s, 10 + (wordStart(f.title, t) ? 4 : 0));
    if (has(f.ref, t)) s = Math.max(s, 12);
    if (has(f.why, t)) s = Math.max(s, 5);
    if (has(f.sum, t)) s = Math.max(s, 3);
    if (has(f.meta, t)) s = Math.max(s, 2);
    if (!s) return 0;
    total += s;
  }
  return total + (it.state === 'open' ? 3 : 0) + it.score / 50;
}

const personText = (p) => `${p.name} ${p.team} ${p.role} ${teamName(p.team)}`;
const dateOf = (it) => it.created || it.done_at || it.start || it.due || null;

const passes = (it, f) => {
  if (f.team && it.team !== f.team) return false;
  if (f.status && f.status !== 'any' && it.state !== f.status) return false;
  if (f.person) { const fn = f.person.split(' ')[0]; if (!((it.from || '').includes(fn) || (it.assignee || '').includes(fn))) return false; }
  if (f.date && f.date !== 'any') {
    const d = dateOf(it);
    if (!d || Math.abs(dayDiff(nowWall(), d)) > +f.date) return false;
  }
  return true;
};

// -> { items: [{kind:'item', it, score}], people: [{kind:'person', p, score}] } sorted by relevance
export function runSearch(q, filters = {}) {
  const toks = tokensOf(q);
  const browse = !toks.length && !!filters.person;
  let list = [];
  if (toks.length || browse) {
    list = items().filter((it) => passes(it, filters))
      .map((it) => ({ kind: 'item', it, score: browse ? it.score : scoreItem(it, toks) }))
      .filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  }
  const people = toks.length
    ? DATA.people.filter((p) => (!filters.team || p.team === filters.team) && toks.every((t) => has(`${p.name} ${p.role}`, t))).map((p) => ({ kind: 'person', p, score: 8 }))
    : [];
  return { items: list, people, toks };
}

export const groupOf = (r) => (r.kind === 'person' ? 'Person' : r.it.source);

// ---- did-you-mean ----
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function suggest(q) {
  const toks = tokensOf(q);
  if (!toks.length) return null;
  const vocab = new Set();
  const add = (s) => (s || '').toLowerCase().split(/[^a-z0-9-]+/).filter((w) => w.length >= 4).forEach((w) => vocab.add(w));
  items().forEach((it) => { add(it.title); add(it.why); add(it.feature); (it.ai_summary || []).forEach(add); });
  DATA.people.forEach((p) => add(personText(p)));
  let changed = false;
  const out = toks.map((t) => {
    if ([...vocab].some((w) => w.includes(t))) return t;
    let best = null, bd = 3;
    for (const w of vocab) { const d = lev(t, w); if (d < bd) { bd = d; best = w; } }
    if (best) changed = true;
    return best || t;
  });
  return changed ? out.join(' ') : null;
}

// ---- presentation helpers ----
export function hl(text, toks) {
  if (!toks.length) return text;
  const re = new RegExp('(' + toks.map(reEsc).join('|') + ')', 'gi');
  return text.split(re).map((p, i) => (i % 2 ? h`<mark>${p}</mark>` : p));
}
export function snippetOf(it, toks) {
  const sents = [...(it.ai_summary || []), it.why].filter(Boolean);
  return sents.find((s) => toks.some((t) => has(s, t)) && !has(it.title, toks.find((t) => has(s, t)))) || sents.find((s) => toks.some((t) => has(s, t))) || sents[0] || '';
}
export function metaLine(it) {
  const now = nowWall();
  const parts = [];
  if (it.source === 'Slack') parts.push(it.channel_type === 'DM' ? 'DM' : 'Group');
  if (it.team) parts.push(teamName(it.team));
  if (it.status) parts.push(it.status);
  const d = it.due || it.start || it.created || it.done_at;
  if (d) parts.push((it.due ? 'due ' : '') + stamp(d, now).replace(/^(Today|Yesterday)/, (m) => m.toLowerCase()));
  if (it.state === 'open' && it.priority !== 'P3') parts.push(`${it.priority} in your feed`);
  if (it.state !== 'open') parts.push(it.state === 'done' ? 'Done' : 'Snoozed');
  return parts.join(' · ');
}
export const personSub = (p) => `${teamName(p.team)} ${p.role.toLowerCase()} · ${p.open} open items`;

// A canned answer for the design's example query; everything else is stitched from the top results' summaries.
const CANNED = {
  'payments outage': "Payments staging has been down since this morning (PAY-219). A fix is in review (PR #493). It's the only open risk on the PAY-214 release sign-off, and Northwind thinks it's linked to their login failures.",
};
export function answerFor(q, results) {
  const key = tokensOf(q).join(' ');
  const top = results.slice(0, 3).filter((r) => r.it.ai_summary && r.it.ai_summary.length);
  if (!top.length) return null;
  const text = CANNED[key] || top.map((r) => r.it.ai_summary[0]).join(' ');
  return { text, based: Math.min(results.length, 5) };
}
