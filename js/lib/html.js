// Tiny safe-HTML tagged template. Plain strings are escaped, nested `h` results pass through.
class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(s);
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const val = (v) =>
  v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.s : esc(v);
export const h = (strs, ...vals) =>
  new Raw(strs.reduce((acc, s, i) => acc + s + (i < vals.length ? val(vals[i]) : ''), ''));
