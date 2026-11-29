# Changelog

All notable changes to Jobvania: Symphony of Rejection are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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

[v1.0.0]: https://github.com/chrismunn/jobvania/releases/tag/v1.0.0
