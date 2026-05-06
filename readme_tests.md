Smoke tests

Open `test_smoke.html` in a browser (same folder as the app) and open the devtools console.
Click "Run Tests" to execute a basic smoke test that:
- Adds facts
- Ensures TF-IDF builds
- Runs `semanticSearch` and `generateReplyFallback`

If you want to run more extensive tests, open the console and call functions directly:

- `addFactAndReindex('X is Y')`
- `semanticSearch('query',3).then(r => console.log(r))`
- `generateReplyFallback('Who is X?').then(r => console.log(r))`

Note: These are client-side smoke checks meant for quick verification in a browser.