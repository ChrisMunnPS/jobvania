# Contributing

Thanks for helping polish the castle. Keep it kind: the joke is about the
hiring system, never about individual recruiters or candidates.

## Workflow

1. Edit the readable sources: `src/page.html`, `src/game.js`, `lib/core.js`,
   `server/` and `tests/`.
2. Run `python3 bin/build` to regenerate the self-contained `index.html`.
3. Run `bin/check`. CI runs the same command.
4. Commit with a conventional prefix (`feat:`, `fix:`, `docs:`, `test:`,
   `chore:`). Update `CHANGELOG.md` under an **Unreleased** heading if the
   change is user-visible.
5. Releases are tagged `v1.x.y` with a matching footer version, changelog entry
   and `VERSION` in `lib/core.js`.

## Rules

- No runtime dependencies, no CDN assets and no network calls in the game
  except the optional leaderboard fetch.
- No `innerHTML` with dynamic data; use `textContent` and the `el()` helper.
- Score rules belong in `lib/core.js` so the browser and server agree.
- Never weaken the CSP. If a new inline block is unavoidable, regenerate
  `index.html` with `bin/build` and confirm `bin/smoke` still passes.
- Add a test for every validation branch you change.

Run `node --test tests/*.test.js` for unit/integration tests and
`CHROMIUM=/path/to/chromium python3 bin/smoke` for the browser suite.
