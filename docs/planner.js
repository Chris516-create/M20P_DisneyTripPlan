// Trip planner: the same algorithm as Section 7 of the Python notebook.
// expected score = 2023-2025 average for the same calendar date (±3 days), exported by the notebook.

const PLANNER = (function () {
  const DAY_MS = 86400000;

  function parseDate(s) { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); }
  function addDays(date, n) { return new Date(date.getTime() + n * DAY_MS); }
  function dayOfYear(date) {   // position in the leap reference year 2024 (1-366)
    return Math.round((Date.UTC(2024, date.getUTCMonth(), date.getUTCDate()) - Date.UTC(2024, 0, 1)) / DAY_MS) + 1;
  }
  function expectedScore(park, date) { return D.expected[park][dayOfYear(date)]; }

  // Every way to place the chosen parks on the days; each park must appear at least once.
  function bestAssignment(days, parks) {
    let best = null;
    const assignment = new Array(days.length);
    (function place(i) {
      if (i === days.length) {
        if (new Set(assignment).size !== parks.length) return;
        const scores = assignment.map((p, k) => expectedScore(p, days[k]));
        const sum = scores.reduce((a, b) => a + b, 0), max = Math.max(...scores);
        if (!best || sum < best.sum - 1e-9 || (Math.abs(sum - best.sum) < 1e-9 && max < best.max))
          best = { sum, max, parks: assignment.slice(), scores };
        return;
      }
      for (const p of parks) { assignment[i] = p; place(i + 1); }
    })(0);
    return best;
  }

  function windows(start, end, n) {
    const total = Math.round((end - start) / DAY_MS) + 1, out = [];
    for (let off = 0; off <= total - n; off++) out.push(Array.from({ length: n }, (_, i) => addDays(start, off + i)));
    return out;
  }
  const byQuiet = (a, b) => a.mean - b.mean || a.max - b.max;
  const round1 = x => Math.round(x * 10) / 10;

  function planTrip(parks, start, end, n, topK = 3) {
    return windows(start, end, n).map(days => {
      const a = bestAssignment(days, parks);
      return { days, parks: a.parks, scores: a.scores, mean: round1(a.sum / n), max: a.max };
    }).sort(byQuiet).slice(0, topK);
  }

  function leastCrowdedPlan(start, end, n, topK = 3) {
    return windows(start, end, n).map(days => {
      const parks = days.map(d => D.parks.reduce((best, p) => expectedScore(p, d) < expectedScore(best, d) ? p : best));
      const scores = parks.map((p, k) => expectedScore(p, days[k]));
      return { days, parks, scores, mean: round1(scores.reduce((a, b) => a + b, 0) / n), max: Math.max(...scores) };
    }).sort(byQuiet).slice(0, topK);
  }

  // The three cases: one park, several parks, no preference (parks = [])
  function recommend(parks, start, end, n) {
    if (parks.length === 1) return [["Best dates for " + parks[0], planTrip(parks, start, end, n)]];
    if (parks.length > 1) return [["Best dates and park order", planTrip(parks, start, end, n)]];
    const k = Math.min(n, D.parks.length);
    return [["Most popular plan", planTrip(D.popularityRank.slice(0, k), start, end, n)],
            ["Least crowded plan", leastCrowdedPlan(start, end, n)]];
  }

  return { parseDate, addDays, expectedScore, recommend, dayOfYear };
})();
if (typeof module !== "undefined") module.exports = PLANNER;
