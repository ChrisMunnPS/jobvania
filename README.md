# Jobvania: Symphony of Rejection

A gothic side-scrolling platformer about the absurdity of the job hunt. You play
**The Candidate**: a caped figure with a resume-shaped whip, climbing five
circles of hiring purgatory toward Count Rejectionula.

The satire targets the *process*, never the people in it. Recruiters are
neutral or helpful NPCs; the villains are keyword filters, ghosting, panel
theatre, unpaid take-homes and an internal candidate who walks through the
front door.

> "The castle is hiring. The castle is always hiring."

## Run

The game is a self-contained page. No build step, no package install, no
network, no tracking, no audio files.

```sh
xdg-open index.html
# or just open index.html in any modern browser
```

An optional Node.js leaderboard service adds verified global scores. The game
works fully offline without it.

```sh
JOBVANIA_SECRET="$(openssl rand -hex 32)" node server/server.js
# defaults to http://127.0.0.1:8787
```

Set `JOBVANIA_ORIGINS` to a comma-separated list of allowed browser origins
when serving the page over HTTP. `JOBVANIA_HOST`, `PORT`, `JOBVANIA_DATA_DIR`
and `JOBVANIA_TRUST_PROXY` are also supported. Never run the service on a
public interface without TLS termination and a real secret.

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Move |
| `W` / `Space` / `↑` | Jump |
| `J` / `X` | Resume Slam (whip) |
| `K` / `C` | Use sub-weapon |
| `Q` / `E` | Cycle sub-weapon |
| `1` / `F` | Drink coffee (+2 will) |
| `P` / `Esc` | Pause |
| `M` | Mute and open settings |

Touch controls appear automatically on coarse-pointer devices. The game pauses
on window blur and tab hide, and respects reduced-motion and high-contrast
settings.

## The castle

| Circle | What waits there |
| --- | --- |
| Gatehouse of the ATS | Keyword filters and over-eager interns; the Resume Shredder |
| Catacombs of Ghosting | Ghost emails that drain will; the Ghosting Wraith |
| Panel Interview Crypt | Four bosses with different damage rules |
| Tower of Take-Home | Six survival assignments, no compensation |
| Throne of Rejection | Count Rejectionula, and an internal candidate |

### Panel mechanics

- **Technical Lead** only takes damage from the **Referral Whip**.
- **Hiring Manager** must be parried with a well-timed whip before becoming vulnerable.
- **Director** only takes damage while you stand still and look visionary.
- **Someone Who Doesn't Know Why They're There** interrupts your combos with
  *"Can you tell me about yourself?"*

### Sub-weapons and relics

| Sub-weapon | Cost | Effect |
| --- | --- | --- |
| Cover Letter | 2 clout | Cheap paper projectile |
| Referral Whip | 5 clout | Piercing projectile that bypasses gatekeepers |
| Dark Mode | 3 clout | Six seconds of reduced ghosting damage |

Relics: **Salary Transparency** reveals boss health and the pay band;
**ATS Whisperer** doubles damage to keyword filters.

### Endings

- **Offer Letter** — defeat Rejectionula. The offer is unpaid, but the exposure is invaluable.
- **Hiring Freeze** — secret path: clear all six take-home assignments without
  drinking coffee, then beat Rejectionula. The role was put on hold.
- **Internal Candidate** — linger in the final fight and an internal candidate
  walks in and zeroes the boss bar.
- **Added to Talent Pool** — the death screen, complete with a slowly draining
  will-to-live meter and a rotating list of polite rejections.

## Security and engineering practices

This is deliberately built as a small, auditable codebase that demonstrates
production habits:

- **Strict hash-based CSP.** `default-src 'none'`, one SHA-256 hash each for the
  inline style and script, no `unsafe-inline` or `unsafe-eval`, and a pinned
  `connect-src` for the optional local leaderboard. `bin/check` verifies the
  hashes are current and a headless test confirms an injected script is blocked.
- **No dependencies, no build at play time, no external assets.** The shipped
  `index.html` is the whole game. No telemetry, no CDNs, no third-party code.
- **Server-side score validation.** The client submits a timestamped event log,
  not a score. The server recomputes the score with the same
  `Core.computeRun()` used by the game, checks board-specific requirements,
  validates event rates against physics limits, verifies a canonical checksum,
  and rejects anything that disagrees. Editing `score` in DevTools fails.
- **Signed, single-use sessions.** Short-lived HMAC-SHA256 tokens are IP-bound,
  compared in constant time, expire after five minutes and cannot be replayed.
  Production refuses to start with the development secret.
- **Rate limiting and body limits.** Per-client sliding windows on session and
  submission endpoints, 64 KiB JSON body cap, request/header timeouts and a
  per-socket request ceiling.
- **Data hygiene.** Display names are NFKC-normalised and stripped of markup,
  control characters and bidi overrides. Storage is versioned and schema-valid;
  corrupt saves are rejected instead of executed. Leaderboard rows are
  re-sanitised on load and persistence is atomic (`fsync` + rename, mode 0600).
- **Hardened responses.** `nosniff`, `DENY` framing, `no-referrer`, restrictive
  `Permissions-Policy`, `no-store`, and a CORS allowlist that never reflects
  arbitrary origins.
- **Verification.** `bin/check` runs syntax checks, 30 Node tests (unit plus
  live HTTP integration), 21 headless Chromium smoke checks, CSP verification
  and whitespace checks.

### What anti-cheat does and does not prove

The server validates that the submitted log is physically plausible and that
the score follows from it. It does **not** simulate the full game, so a player
who carefully fabricates an entire valid log can still cheat. Full replay
verification would require deterministic fixed-step simulation on the server;
the architecture keeps scoring in one shared module so that upgrade is
straightforward. Do not treat a meme-game leaderboard as a security boundary.

## Versioning

Semantic versioning, `v1.0.0` at launch. Notable changes are recorded in
[CHANGELOG.md](CHANGELOG.md) using Keep a Changelog, and each release is tagged
(`git tag -a v1.0.0 -m "Jobvania v1.0.0"`). The in-game footer shows the running
version.

## Development

```sh
python3 bin/build          # regenerate the self-contained index.html
bin/check                  # all verification, CI calls this
node --test tests/*.test.js
python3 bin/smoke          # needs Chromium (CHROMIUM=/path/to/browser)
```

`lib/core.js` is the canonical scoring/validation module. `src/game.js` and
`src/page.html` are the readable sources; `bin/build` assembles them into
`index.html`. Edit the sources, rebuild, then run `bin/check`.

## License

MIT — see [LICENSE](LICENSE). Built as a portfolio piece during a job hunt;
satire aimed upward, never sideways.
eeing