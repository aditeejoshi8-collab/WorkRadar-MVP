// State + actions. Persisted: per-item overrides and demo flags (localStorage). Everything else is derived.
import { rank, clampMove } from './lib/scoring.js';
import { nowWall } from './lib/time.js';

export const KEY = 'workradar.v1';
const demo0 = () => ({ gmailFail: false, aiFail: false, offline: false, emptyFeed: false, firstTime: false });

export let DATA = null;
const RECENT0 = () => ['sprint 24 blockers', 'Northwind', 'PR waiting review'];
export const S = { overrides: {}, demo: demo0(), recent: RECENT0() };
// UI-only state (not persisted)
export const UI = {
  tile: 'needs', flash: null, slack: 'All', menu: null, toast: null, dismissed: { gmail: false }, pick: false, focusPop: false,
  // Priority Feed view state. Empty filter list = "All".
  // Search page state (the query itself lives in the URL). Defaults match the design: Last 7 days, Open.
  search: { tab: 'All', team: '', date: '7', status: 'open', person: '', showSrc: false },
  feed: { tab: 'open', filters: { team: [], source: [], priority: [], due: [] }, sort: 'priority', sel: null, selIdx: 0, draft: null },
};

let render = () => {};
export const onChange = (fn) => { render = fn; };
export const refresh = () => render();
export function addRecent(q) {
  q = (q || '').trim();
  if (!q) return;
  S.recent = [q, ...S.recent.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
  save();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: keep going in memory */ } };

export function init(data) {
  DATA = data;
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && r.overrides) { S.overrides = r.overrides; S.demo = { ...demo0(), ...r.demo }; if (Array.isArray(r.recent)) S.recent = r.recent; }
  } catch { /* ignore corrupt storage */ }
}

// ---------- derived data ----------
export const items = () =>
  DATA.items.map((it) => {
    const o = S.overrides[it.id] || {};
    return { ...it, ...o, ...rank(it, o.move || 0), move: o.move || 0 };
  });
const byRank = (a, b) => (a.priority < b.priority ? -1 : a.priority > b.priority ? 1 : 0) || b.score - a.score;
export const openItems = () => (S.demo.emptyFeed ? [] : items().filter((i) => i.state === 'open').sort(byRank));
export const itemsIn = (state) => items().filter((i) => i.state === state);
export const find = (id) => items().find((i) => i.id === id);
export const personOpen = (name) =>
  DATA.people.find((x) => x.name === name).open + items().filter((i) => (S.overrides[i.id] || {}).assignee === name).length;

// ---------- toast ----------
let timer;
export function toast(msg, undo) {
  clearTimeout(timer);
  UI.toast = { msg, undo };
  timer = setTimeout(() => { UI.toast = null; render(); }, 7000);
  render();
}
export function closeToast() { clearTimeout(timer); UI.toast = null; render(); }
export function undo() {
  const t = UI.toast;
  if (!t || !t.undo) return;
  t.undo();
  save();
  toast('Undone');
}

// ---------- actions (each: update, persist, toast with Undo) ----------
const short = (it) => (it.source === 'Jira' ? it.ref : it.title.length > 44 ? it.title.slice(0, 43) + '…' : it.title);

function commit(id, patch, msg) {
  const prev = S.overrides[id] ? { ...S.overrides[id] } : null;
  S.overrides[id] = { ...S.overrides[id], ...patch };
  save();
  UI.menu = null; UI.pick = false;
  toast(S.demo.offline ? `${msg} · will sync when you're back online` : msg, () => { if (prev) S.overrides[id] = prev; else delete S.overrides[id]; });
}

export function markDone(id) {
  commit(id, { state: 'done', done_how: 'Marked done by you', done_auto: false, done_at: nowWall() }, `Marked done: ${short(find(id))}`);
}
export function snooze(id, until, label) {
  commit(id, { state: 'snoozed', snoozed_until: until }, `Snoozed until ${label}`);
}
export function unsnooze(id) {
  commit(id, { state: 'open', snoozed_until: null }, `Moved back to Open: ${short(find(id))}`);
}
export function assign(id, name) {
  const it = find(id);
  commit(id, { assignee: name }, `Assigned to ${name.split(' ')[0]}${it.source === 'Jira' ? ' · Jira updated (mock)' : ''}`);
}
export function move(id, dir) {
  const it = find(id);
  const m = clampMove(it, it.move + dir * 15);
  UI.menu = null;
  if (m === it.move) { toast(dir > 0 ? 'Already at the top score (100)' : 'Already at the lowest score (0)'); return; }
  const r = rank(it, m);
  UI.flash = id; setTimeout(() => { if (UI.flash === id) UI.flash = null; }, 2500);
  commit(id, { move: m }, `Moved ${dir > 0 ? 'up' : 'down'} · score ${r.score} (${r.priority}${it.auto_p1 ? ', auto P1' : ''})`);
}

export function setDemo(key, value) {
  S.demo[key] = value;
  if (key === 'gmailFail' && value) UI.dismissed.gmail = false;
  save();
  render();
}
export function resetDemo() {
  S.overrides = {}; S.demo = demo0(); S.recent = RECENT0(); UI.search = { tab: 'All', team: '', date: '7', status: 'open', person: '', showSrc: false }; UI.tile = 'needs'; UI.slack = 'All'; UI.menu = null; UI.dismissed.gmail = false;
  UI.feed.tab = 'open'; UI.feed.filters = { team: [], source: [], priority: [], due: [] }; UI.feed.sort = 'priority'; UI.feed.sel = null;
  save();
  toast('Demo data reset');
}
