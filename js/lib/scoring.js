// Ranking rules from the "How WorkRadar ranks an item" image.
// score 0-100 = sum of signal points (+ manual move). P1 >= 70 or auto_p1, P2 40-69, P3 < 40.
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const baseScore = (item) => clamp((item.signals || []).reduce((s, x) => s + x.points, 0), 0, 100);

export const band = (score, autoP1) => (autoP1 || score >= 70 ? 'P1' : score >= 40 ? 'P2' : 'P3');

// move = manual re-ranking offset (multiples of 15). auto_p1 is sticky: the badge stays P1.
export function rank(item, move = 0) {
  const score = clamp(baseScore(item) + move, 0, 100);
  return { score, priority: band(score, item.auto_p1) };
}

// Keep the offset inside what can still change the score, so repeated presses don't pile up unseen.
export const clampMove = (item, move) => {
  const b = baseScore(item);
  return clamp(move, -b, 100 - b);
};
