# WorkRadar (MVP)

One AI-ranked view of what needs Anita's attention today across Jira, Slack, Gmail, GitHub and Calendar.
Mock data only (`data/workradar-mock-data.json`). No backend, no logins, no build step.

## Run it

```
python3 serve.py
```

Then open http://localhost:5173 (pass a port to change it: `python3 serve.py 8080`). Python 3 ships with macOS.

Use `serve.py` rather than `python3 -m http.server`: the stock server's small connection backlog makes some of the app's ES modules fail to load intermittently. Opening `index.html` directly won't work either, because browsers block loading the JSON from `file://`.

## Status

| Screen | State |
|---|---|
| 1. Dashboard | Done |
| 2. Priority Feed | Done |
| 3. Item Details | Done |
| 4. Search (⌘K + results) | Done |
| 5. Empty and error states | Done (all six states, each switchable from Demo controls) |

## How it works

- `js/lib/scoring.js`: score = sum of signal points (cap 100) + manual move (±15). P1 ≥ 70 or `auto_p1`, P2 40–69, P3 < 40. Auto P1 is sticky: Move down changes the score but the badge stays P1.
- `js/store.js`: item overrides (done / snooze / assign / move) and demo flags, saved in `localStorage` (`workradar.v1`). Every action shows a toast with Undo.
- Demo controls (sidebar): Gmail sync failure, AI summary failure, Offline, Empty feed, First-time (no tools), Reset demo data.
- "Now" is simulated as 18 Dec 2026, 1:05 PM (the mock's `generated_at`), and moves forward while the page is open.
