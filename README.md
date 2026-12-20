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

## Screenshots

| Title | Gameplay |
| --- | --- |
| ![Jobvania title screen](docs/screenshots/title.png) | ![Jobvania gameplay](docs/screenshots/gameplay.png) |

| Boss encounter | LinkedOut inbox |
| --- | --- |
| ![Boss encounter](docs/screenshots/boss.png) | ![LinkedOut inbox](docs/screenshots/linkedout.png) |

## Controls

### Campaign routes and encounters

Between circles, choose the Records Corridor for coffee and extra ledges,
Networking Stairs for more gatekeepers and a recruiter boost, or Ghost Listing
Passage for elevated ledges and a shield cache. Choices are saved when the next
circle begins. Optional encounters appear during campaign circles and can be
declined. Daily Run and Boss Rush keep their existing fixed rules.

The offline soundtrack adapts to the stage, route, boss fights and internship.
Toggle **Adaptive music** in Settings, or mute all sound with the existing mute
control.

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Move |
| `W` / `Space` / `↑` | Jump |
| `S` / `↓` | Drop through upper platform |
| `J` / `X` | Resume Slam (whip) |
| `K` / `C` | Use sub-weapon |
| `Q` / `E` | Cycle sub-weapon |
| `1` / `F` | Drink coffee (+2 will) |
| `P` / `Esc` | Pause |
| `M` | Mute and open settings |

### Gamepad

Any standard-mapping controller works. Connect a pad and press a button:
HUD prompts switch to controller glyphs automatically. Multiple pads are
supported — press **Start** on another pad to make it active.

| Gamepad | Action |
| --- | --- |
| Left stick / D-pad | Move |
| A / Cross | Jump · confirm menu item |
| B / Circle | Resume Slam · back |
| X / Square | Use sub-weapon |
| Y / Triangle | Cycle sub-weapon |
| LB / RB | Previous / next sub-weapon |
| LT / RT | Drink coffee |
| Start | Pause · switch active pad |
| D-pad in menus | Move focus (wraps around) |

Haptics fire on hits, kills, boss phases, checkpoints and menu confirmation.
Disable rumble or controller prompts in **Settings** if you prefer.

Touch controls appear automatically on coarse-pointer devices. The game pauses
on window blur and tab hide, and respects reduced-motion and high-contrast
settings.

### LinkedOut Inbox

A satirical in-game inbox of fake outreach, accessible from the title screen,
pause menu and result screens. Messages include CV-writing grifts, fake jobs,
Geemail-address recruiters, and jobs with no relevance to you at all (Chief
Synergy Officer, Remote Gondola Operator, etc.). The satire targets the grift
and the process, never real people. No links, no tracking, no real brands.

### Feel and readability

- **Coyote time and jump buffering.** A jump pressed just after leaving a ledge
  or just before landing still fires; both windows are 120–140 ms.
- **Impact freeze and knockback.** Whips, kills, boss hits, parries and damage
  add a brief simulation pause and visible push-back. Reduced motion disables
  the freeze.
- **Boss tells.** Every boss attack announces itself with a coloured ring, a
  label and a draining bar before it resolves. The Hiring Manager shows
  `CULTURE FIT — PARRY (B / J)`; the Director shows a `VISION CHECK — STAND
  STILL` meter; Rejectionula calls out phase 2 and the incoming internal
  candidate.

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
| Reference Check | 4 clout | Homing projectile that finds the right contact |
| Standup Meeting | 5 clout | Staggers every enemy on screen |
| ATS Bypass | 7 clout | Dash through gatekeepers with brief invulnerability |

Relics: **Salary Transparency** reveals boss health and the pay band;
**ATS Whisperer** doubles damage to filters and referrals; **Portfolio** adds
30% kudos per kill; **Timezone Difference** slows enemy projectiles.

### Style, checkpoints and modes

- **Style chains** — kills within 2.5 seconds stack a combo multiplier; taking
  a ghost hit breaks the chain. The best chain feeds the combo leaderboard.
- **Drop-through platforms** — hold `S` / `↓` to fall through upper platforms.
- **One save point per circle** — circles 1–4 each have a single mid-stage
  "RE-SUBMIT" point; the throne has none. Death resumes from that point instead
  of restarting the whole circle. Clearing a stage restores your will to live.
- **Recruiter NPC boosts** — a random recruiter drops a helpful power-up before
  each boss: coffee, clout, contractor armour, or a short speed boost. Clearing a stage restores your will to live.
- **Recruiter NPC boosts** — a random recruiter drops a helpful power-up before
  each boss: coffee, clout, contractor armour, or a short speed boost.
- **Boss Rush** — all seven interviewers back-to-back in one arena, with its
  own speed board.
- **Daily Run** — one deterministic UTC seed per day for everyone, with a
  dedicated board. The server rejects scores for the wrong day's seed.
- **Shareable results** — every result screen can download a canvas scorecard
  (name, outcome, stats, rank, mode, seed and a random rejection gag) as a PNG.
  The card uses the full board label, wraps its rejection line inside a padded
  panel and scales its PNG resolution to the viewport, so text is not clipped
  on larger screens. Daily runs also produce a `#challenge=daily-YYYY-MM-DD`
  link: opening it starts the same seeded run for a friend. Both are fully
  offline and dependency-free.

### Endings

- **Offer Letter** — defeat Rejectionula. The offer is unpaid, but the exposure is invaluable.
- **Hiring Freeze** — secret path: clear all six take-home assignments without
  drinking coffee, then beat Rejectionula. The role was put on hold.
- **Internal Candidate** — linger in the final fight and an internal candidate
  walks in and zeroes the boss bar.
- **Panel Gauntlet Cleared** — the Boss Rush ending.
- **Added to Talent Pool** — the death screen, complete with a slowly draining
  will-to-live meter and a 30-letter rotating rejection archive. Each letter
  addresses you by the display name from Settings and picks a random letter for
  each death (never the same one twice in a row): the classic "other
  candidates will proceed", total silence on your application, internal
  candidates, hiring freezes, 60,000-person layoffs, AI-first screening,
  seven-years-experience entry-level roles, take-home assignments, vibes-based
  salary bands and more. **CHECK STATUS** has its own rotating queue updates.
  Display-name edits save immediately in Settings and on either result screen,
  with a visible `Saved as ...` confirmation; a result-screen edit also updates
  the downloadable scorecard.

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
  `Core.computeRun()` used by the game, checks board-specific requirements
  (including combo chains, seven-boss rush runs and the current daily seed),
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
  corrupt saves are rejected instead of executed; v1 saves migrate forward to
  the v2 schema. Leaderboard rows are re-sanitised on load and persistence is
  atomic (`fsync` + rename, mode 0600).
- **Hardened responses.** `nosniff`, `DENY` framing, `no-referrer`, restrictive
  `Permissions-Policy`, `no-store`, and a CORS allowlist that never reflects
  arbitrary origins.
- **Verification.** `bin/check` runs syntax checks, 34 Node tests (unit plus
  live HTTP integration), 78 headless Chromium smoke checks, CSP verification
  and whitespace checks.

### What anti-cheat does and does not prove

The server validates that the submitted log is physically plausible and that
the score follows from it. It does **not** simulate the full game, so a player
who carefully fabricates an entire valid log can still cheat. Full replay
verification would require deterministic fixed-step simulation on the server;
the architecture keeps scoring in one shared module so that upgrade is
straightforward. Do not treat a meme-game leaderboard as a security boundary.

## Versioning

Semantic versioning, `v1.0.0` at launch, `v1.1.0` for the controller and mode
update, `v1.2.0` for the rejection archive and checkpoint revision, `v1.2.1`
for the input and submission fixes, `v1.3.0` for game feel, boss tells and
sharing, `v1.3.1` for immediate display-name saving, `v1.3.2` for scorecard
layout and random rejection letters, `v1.4.0` for the LinkedOut inbox, `v1.5.0` for balance, recruiter boosts and screenshots. Notable
changes are recorded in [CHANGELOG.md](CHANGELOG.md) using Keep a Changelog,
and each release is tagged (`git tag -a v1.5.1 -m "Jobvania v1.5.1"`). The
in-game footer shows the running version.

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
## v1.6.0 campaign additions

Medium and Hard add new routes. Bosses speak during fights, and the Hard finale leads to a playable unpaid internship.

## v1.7.0 additions

Campaign exits offer three route choices and optional satirical encounters.
Adaptive music changes with the stage, route and boss fights. Disable it in
Settings if you prefer.
