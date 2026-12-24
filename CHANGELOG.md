# Changelog

All notable changes to Jobvania: Symphony of Rejection are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## v1.7.1

### Fixed

- The campaign ending letter stays open until Continue is selected. Held
  gameplay keys no longer skip it after the final boss.
- Campaign miniboss and panel completions now show a hiring committee letter
  before play resumes.

## v1.7.0 - 2026-12-20

### Added

- Choose Records Corridor, Networking Stairs or Ghost Listing Passage between
  campaign circles. Each route has different platforms, enemies or rewards.
- Seeded comedy encounters offer optional responses and gameplay bonuses.
- Adaptive offline music changes with the circle, route, boss fights and
  internship. Music can be disabled in Settings.

### Changed

- Campaign saves retain the chosen route and resolved encounters.

## v1.6.0 - 2026-12-20

### Added

- Medium and Hard campaign routes include additional pits and changing
  platforms, with extra routes in boss arenas.
- Bosses deliver character-specific animated dialogue during fights. Reduced
  motion displays the full line immediately.
- The Hard finale leads to a playable unpaid-intern office. Purchase the
  uniform, training and badge, then reach the first shift.

## v1.5.1 - 2026-11-30

### Fixed

- **Campaign win flow** — classic offer/freeze wins no longer leave a blank screen with a flashing cursor. They now show a random “role on hold / budgeting / hiring pause” message and wait for any key or click.
- **Progressive campaign difficulty** — after the message, continue into Medium; completing Medium shows another hold message and continues into Hard.
- **Overlay visibility** — `.overlay[hidden]` is now explicitly hidden, preventing hidden overlay artifacts.

### Changed

- Verification expanded to 84 headless Chromium smoke checks.

## v1.5.0 - 2026-11-30

### Added

- **Recruiter NPC boosts** — a random helpful recruiter drop appears before
  bosses (and between boss-rush bosses): coffee, clout, contractor armour, or a
  short speed boost.
- **LinkedOut unread notifications** — new fake LinkedOut messages add an unread
  count, shown on the LinkedOut button and in the HUD; opening the inbox clears
  it.
- **README screenshots** — title, gameplay, boss and LinkedOut inbox captures.

### Changed

- **Stage clear restores will** — clearing a stage refills will to live.
- **Clout regenerates faster** — passive clout ticks every 2.5s (was 4s).
- **Drop-through platforms** — hold `S` / `↓` to fall through upper platforms.
- **Unlimited low-damage shots** — Cover Letter, Referral Whip and Reference
  Check cost 0 clout but deal reduced damage; premium sub-weapons still spend
  clout.
- Verification expanded to 78 headless Chromium smoke checks.

## v1.4.0 - 2026-11-30

### Added

- **LinkedOut Inbox** — a satirical inbox accessible from the title screen,
  pause menu and result screens. Messages parody fake jobs, CV-writing grifts,
  Geemail-address outreach and jobs with no relevance to the candidate (Chief
  Synergy Officer, Remote Gondola Operator, Junior Cheese Auditor, Data Wizard).
  The satire targets the grift and the process, never real people. No links,
  no tracking, no real brands or service names.

### Changed

- Verification expanded to 72 headless Chromium checks, covering LinkedOut
  rendering, Geemail/brand checks, tag presence and back navigation.

## v1.3.2 - 2026-11-29

### Fixed

- Scorecards no longer truncate the leaderboard name (for example
  `LONGEST STREAK WITHOUT GHOSTING`) and wrap the rejection gag inside a padded
  panel instead of letting it run to the card edge.
- Scorecard PNG resolution now scales with the viewport: 480×620 on small
  screens, up to 720×930 on large ones. Text remains inside the card at every
  size, and the result overlay widens on large screens so controls have room
  to breathe.
- The rejection archive is now randomised per death instead of walking the
  letters in order. Consecutive deaths never receive the same letter, and the
  chosen letter stays stable if the death screen is re-rendered.

### Changed

- Scorecard rejection gags are picked once per result, so repeated downloads
  show the same line.
- Verification expanded to 65 headless Chromium checks, covering responsive
  card sizing, full board labels, stable gags and non-repeating random
  rejections.

## v1.3.1 - 2026-11-29

### Fixed

- Display names now save immediately in both Settings and the result screen,
  with a visible `Saved as ...` confirmation. Editing the name after a run no
  longer requires SUBMIT SCORE to persist it.
- A result-screen name edit now updates the downloadable scorecard, so the
  scorecard, rejection letters, local leaderboard and submitted score all use
  the same name.
- Score submission feedback still updates its own status line after adding the
  name confirmation, preserving the v1.2.1 fix.

### Changed

- Verification expanded to 61 headless Chromium checks, covering persistence
  and confirmation from both name fields plus visible submission feedback.

## v1.3.0 - 2026-11-29

### Added

- Downloadable canvas scorecards on both result screens: player name, outcome,
  time, score, kills, bosses, best style, rank, mode, seed and a satirical
  rejection line. Saved as a PNG, entirely offline.
- Daily Run challenge links (`#challenge=daily-YYYY-MM-DD`). Opening a link
  starts the same seeded daily run for a friend; stale links fall back to the
  current UTC seed. A COPY DAILY LINK button uses the clipboard with a
  selectable-text fallback.
- Visible boss tells: coloured rings, labels and draining bars before attacks,
  a Hiring Manager parry window, a Director stillness meter and phase warnings
  for Count Rejectionula and the internal candidate.
- Coyote time and jump buffering, plus impact freeze and knockback on whip
  hits, kills, boss damage, parries and player damage. Reduced motion disables
  the freeze.

### Fixed

- The Hiring Manager parry now works: whipping during the announced
  CULTURE FIT window opens the vulnerability window instead of relying on an
  internal timestamp that was never set.

### Changed

- Verification expanded to 34 Node tests and 55 headless Chromium checks,
  covering forgiveness windows, hit-stop, knockback, boss tells, parries,
  scorecards and daily challenge links.

## v1.2.1 - 2026-11-29

### Fixed

- Keyboard shortcuts no longer hijack text fields. Typing a name such as
  "Chris" no longer triggers the sub-weapon or movement shortcuts, and Enter
  in a name field no longer restarts the run.
- Enter/Space on a focused button now activates the button natively instead of
  triggering game shortcuts.
- Score submission now always gives visible feedback: the button changes to
  POSTED LOCALLY and the leaderboard opens with a note explaining whether the
  server verified, rejected, or was unavailable.
- Name fields accept Enter to commit and blur, matching the Settings field.

### Changed

- Verification expanded to 44 headless Chromium checks, including typing in the
  name field and clicking SUBMIT SCORE.

## v1.2.0 - 2026-11-29

### Added

- A 30-letter rejection archive on the death screen. Each letter is addressed
  to the player's Settings display name and cycles deterministically, covering
  the classic "other candidates will proceed" template, no response at all,
  internal candidates, hiring freezes, 60,000-person layoffs, AI-first
  screening, seven-year entry-level requirements, unpaid take-homes,
  vibes-based salary bands and more.
- Eight rotating status updates behind **CHECK STATUS**, including queues that
  no longer exist and requests to schedule a sync about scheduling a sync.

### Changed

- Circles 1–4 now have exactly one mid-stage RE-SUBMIT point each; the throne
  has none. Multiple per-stage checkpoints were removed.
- Verification expanded to 34 Node tests and 39 headless Chromium checks,
  including name insertion and letter variation on repeated deaths.

## v1.1.0 - 2026-11-29

### Added

- Full gamepad support with the standard mapping: sticks/D-pad movement, jump,
  whip, sub-weapon, cycling, coffee, pause and full menu navigation. Multiple
  connected pads are supported; Start on another pad makes it active.
- Rumble feedback for hits, kills, boss phases, checkpoints and menu actions,
  plus on-screen controller prompts that replace keyboard hints when a pad is
  active. Both can be toggled in Settings.
- Three new sub-weapons: Reference Check (homing), Standup Meeting (screen-wide
  stagger) and ATS Bypass (dash with invulnerability).
- Two new relics: Portfolio (+30% kudos per kill) and Timezone Difference
  (slows enemy projectiles).
- Style combo system with a visible meter, decay timer and a combo leaderboard.
- Mid-stage "RE-SUBMIT" checkpoints; death now resumes from the last checkpoint.
- Boss Rush mode: seven bosses back-to-back with its own speed board and ending.
- Daily Run mode: one deterministic UTC seed per day with its own board.

### Changed

- Save and settings schemas bumped to v2; v1 saves migrate forward.
- Submission payloads now carry mode, seed and day; the canonical checksum and
  server validation cover them. New board-specific checks enforce combo chains,
  seven-boss rush runs and current-day seeds.
- Leaderboard UI now exposes all five boards.
- Verification expanded to 34 Node tests and 35 headless Chromium checks.

### Security

- Daily scores are rejected unless the submitted seed matches the server's UTC
  seed for that day. Rush and combo boards require evidence of the claimed mode.

## v1.0.1 - 2026-11-29

### Fixed

- Title screen backdrop no longer reads run state before a run exists; the
  canvas now renders on load instead of leaving a blank frame.
- The animation loop schedules its next frame before drawing, so a single bad
  frame cannot stop rendering permanently.

### Changed

- Smoke suite now renders the title backdrop and checks for boot errors.

## v1.0.0 - 2026-11-29

### Added

- Self-contained browser game with five scrolling castle circles: Gatehouse of
  the ATS, Catacombs of Ghosting, Panel Interview Crypt, Tower of Take-Home and
  Throne of Rejection.
- Whip combat, clout-powered sub-weapons (Cover Letter, Referral Whip, Dark
  Mode), coffee healing, XP/levels and two collectible relics.
- Four mechanically distinct panel bosses, the Ghosting Wraith, the Resume
  Shredder and Count Rejectionula.
- Endings: Offer Letter, secret Hiring Freeze path, walk-in Internal Candidate
  and the "Added to Talent Pool" death screen.
- Versioned, schema-validated local save and leaderboard storage; reduced
  motion, high contrast, mute and sanitised display names.
- Optional Node.js leaderboard service with signed single-use sessions,
  server-side recomputation of scores from event logs, rate limits, CORS
  allowlist and atomic storage.
- CI workflow, `bin/check`, deterministic build, hash-based CSP verifier,
  30 Node tests and 20 headless Chromium smoke checks.

### Security

- Strict `default-src 'none'` CSP with SHA-256 hashes for inline style and
  script; no `unsafe-inline`, `unsafe-eval`, external assets or telemetry.
- Server rejects scores that disagree with the recomputed run, forged or
  replayed session tokens, impossible event rates, oversized payloads and
  hostile display names. Production refuses the default HMAC secret.

[v1.5.1]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.5.1
[v1.5.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.5.0
[v1.4.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.4.0
[v1.3.2]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.3.2
[v1.3.1]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.3.1
[v1.3.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.3.0
[v1.2.1]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.2.1
[v1.2.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.2.0
[v1.1.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.1.0
[v1.0.1]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.0.1
[v1.0.0]: https://github.com/ChrisMunnPS/jobvania/releases/tag/v1.0.0
