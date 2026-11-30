# Security policy

Jobvania is a single-page game plus an optional local leaderboard service. This
document explains the trust model and how to report a problem.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.5.x | Yes |
| 1.4.x | Yes |
| 1.3.x | Security fixes only |
| < 1.3 | No |

## Trust model

The game is untrusted input. The leaderboard server treats every submitted run
as hostile:

- Scores are never accepted from the client. The server recomputes them from
  the submitted event log using `lib/core.js`.
- Event logs are bounded (2,000 events, one hour) and checked for monotonic
  timestamps, known event types and physically possible rates. Board-specific
  rules require evidence of the claimed mode, including all seven bosses for a
  rush run and the server's current UTC seed for a daily run.
- Daily challenge links only carry a UTC date in the URL fragment. The client
  derives the seed with `Core.dailySeed()`, never accepts a seed from the link,
  and ignores links for any day other than today.
- Session tokens are HMAC-SHA256 signed, IP-bound, five-minute-lived and
  single-use. Comparison is constant-time.
- Display names are normalised and stripped of markup, control characters and
  bidi overrides on both client and server. Stored rows are re-sanitised, and
  local settings are sanitised on every edit rather than only on an explicit
  save.
- Per-client rate limits and a 64 KiB body cap bound abuse. Response headers
  disable framing, sniffing, referrers and powerful browser features.

The game page uses a hash-based CSP with `default-src 'none'` and pins the
optional leaderboard origin. `bin/check` fails if hashes go stale or if an
injected script executes in the real page.

## Known limitations

- The server validates plausibility, not a full replay. A determined player can
  fabricate a valid-looking log. Do not use this leaderboard for anything with
  real-world value.
- When `JOBVANIA_TRUST_PROXY=1`, the client IP comes from `X-Forwarded-For`;
  only enable this behind a proxy that overwrites that header.
- The default HMAC secret is for development. Production startup fails without
  `JOBVANIA_SECRET`.
- The optional leaderboard is intended for localhost or an HTTPS origin listed
  in `JOBVANIA_ORIGINS` and the page CSP.

## Reporting a vulnerability

Open a private security advisory on the repository, or email
`chris.munn@outlook.com` with the affected version, reproduction steps and
impact. Please do not open a public issue for an unpatched vulnerability.
You should receive an acknowledgement within seven days.
