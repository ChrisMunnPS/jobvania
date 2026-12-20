/* Jobvania core rules — shared by the browser game and the leaderboard server.
 *
 * This file is the canonical copy. index.html embeds an exact duplicate between
 * the CORE:START / CORE:END markers; `bin/sync-core` keeps the two in sync.
 * Keeping the scoring rules in one auditable module is what lets the server
 * recompute every score from a run's event log instead of trusting the browser.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JobvaniaCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.7.0';
  var SAVE_SCHEMA = 2;
  var EVENT_SCHEMA = 2;

  var STORAGE = Object.freeze({
    save: 'jobvania.save.v1',
    board: 'jobvania.board.v1',
    settings: 'jobvania.settings.v1'
  });

  var BOARDS = Object.freeze({
    streak: Object.freeze({ label: 'Longest streak without ghosting', better: 'high', min: 0, max: 50000 }),
    speed: Object.freeze({ label: 'Fastest offer', better: 'low', min: 30000, max: 3600000 }),
    combo: Object.freeze({ label: 'Highest style combo', better: 'high', min: 0, max: 50000 }),
    rush: Object.freeze({ label: 'Fastest boss rush', better: 'low', min: 30000, max: 3600000 }),
    daily: Object.freeze({ label: 'Daily seeded run', better: 'high', min: 0, max: 50000 })
  });

  var EVENT_TYPES = Object.freeze(['kill', 'stage', 'ghostHit', 'boss', 'offer', 'death']);

  var LIMITS = Object.freeze({
    events: 2000,
    durationMs: 3600000,
    killsPerSecond: 5,
    ghostHits: 200,
    deaths: 1,
    bosses: 8,
    comboWindowMs: 2500
  });

  var MODES = Object.freeze(['classic', 'rush', 'daily']);

  function clamp(n, lo, hi) {
    return n < lo ? lo : n > hi ? hi : n;
  }

  function safeInt(value, fallback, lo, hi) {
    var n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.trunc(n), lo, hi);
  }

  /* Display names are data, never markup. Keep the alphabet deliberately small
   * so leaderboard rows cannot smuggle scripts, control characters or bidi
   * overrides into another player's DOM. */
  function sanitizeName(raw) {
    if (typeof raw !== 'string') return 'ANON';
    var cleaned = raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    cleaned = cleaned.replace(/[^A-Za-z0-9 ._'-]/g, '').replace(/\s+/g, ' ').trim();
    return cleaned.slice(0, 18) || 'ANON';
  }

  /* Non-cryptographic integrity hash. It detects accidental corruption and
   * casual tampering; authenticity comes from the server's HMAC session token
   * and its independent recomputation of the score. */
  function fnv1a(input) {
    var h1 = 0x811c9dc5;
    var h2 = 0x01000193;
    var str = String(input);
    for (var i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ str.charCodeAt(i), 0x85ebca6b) >>> 0;
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
  }

  /* A UTC day maps to one deterministic seed. Shared so the client can only
   * post a daily score for the seed the server expects on that date. */
  function dailySeed(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return 0;
    var hash = fnv1a('jobvania-daily-' + day);
    return (parseInt(hash.slice(0, 8), 16) >>> 0) || 1;
  }

  function utcDay(now) {
    var date = new Date(now);
    return date.toISOString().slice(0, 10);
  }

  function canonicalRun(run) {
    return [
      EVENT_SCHEMA,
      run.board,
      run.mode,
      run.seed,
      run.day || '',
      run.durationMs,
      run.events.length,
      run.events.map(function (e) { return e.t + ':' + e.type; }).join(','),
      VERSION
    ].join('|');
  }

  /* Deterministic RNG so a seed reproduces a stage layout for both players and
   * any future server-side replay verification. */
  function makeRng(seed) {
    var s = safeInt(seed, 1, 1, 0xffffffff) >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function validateEvents(events, durationMs) {
    if (!Array.isArray(events) || events.length > LIMITS.events) return 'invalid event log';
    if (!Number.isInteger(durationMs) || durationMs < 30000 || durationMs > LIMITS.durationMs) return 'invalid duration';

    var counts = Object.create(null);
    var previous = -1;
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (!e || typeof e !== 'object' || Array.isArray(e)) return 'malformed event';
      if (EVENT_TYPES.indexOf(e.type) === -1) return 'unknown event type';
      if (!Number.isInteger(e.t) || e.t < 0 || e.t > durationMs || e.t < previous) return 'invalid event time';
      previous = e.t;
      counts[e.type] = (counts[e.type] || 0) + 1;
    }

    var maxKills = Math.floor((durationMs / 1000) * LIMITS.killsPerSecond) + 5;
    if ((counts.kill || 0) > maxKills) return 'impossible kill rate';
    if ((counts.stage || 0) > 5) return 'impossible stage count';
    if ((counts.boss || 0) > LIMITS.bosses) return 'impossible boss count';
    if ((counts.ghostHit || 0) > LIMITS.ghostHits) return 'impossible ghost count';
    if ((counts.death || 0) > LIMITS.deaths) return 'impossible death count';
    if ((counts.offer || 0) > 1) return 'impossible offer count';
    return null;
  }

  /* The one scoring function. The game uses it for the HUD/results screen and
   * the server calls it again on the submitted event log. A player who edits
   * `score` in DevTools now disagrees with the server's own answer. */
  function computeRun(run) {
    if (!run || typeof run !== 'object') return null;
    if (!Object.prototype.hasOwnProperty.call(BOARDS, run.board)) return null;
    var problem = validateEvents(run.events, run.durationMs);
    if (problem) return null;

    var kills = 0;
    var stages = 0;
    var bosses = 0;
    var offers = 0;
    var deaths = 0;
    var lastGhostAt = 0;
    var kudos = 0;
    var combo = 0;
    var maxCombo = 0;
    var lastKillAt = -Infinity;

    for (var i = 0; i < run.events.length; i++) {
      var e = run.events[i];
      if (e.type === 'kill') {
        kills++; kudos += 10;
        combo = e.t - lastKillAt <= LIMITS.comboWindowMs ? combo + 1 : 1;
        lastKillAt = e.t;
        if (combo > maxCombo) maxCombo = combo;
      }
      else if (e.type === 'stage') { stages++; kudos += 500; }
      else if (e.type === 'boss') { bosses++; kudos += 1000; }
      else if (e.type === 'offer') { offers++; kudos += 2500; }
      else if (e.type === 'death') { deaths++; combo = 0; }
      else if (e.type === 'ghostHit') { lastGhostAt = e.t; combo = 0; }
    }

    var streakSeconds = Math.floor(Math.max(0, run.durationMs - lastGhostAt) / 1000);
    var styleBonus = Math.max(0, maxCombo - 1) * 25;
    var base = kills * 5 + bosses * 50 + styleBonus;
    var score;
    if (run.board === 'speed' || run.board === 'rush') score = Math.trunc(run.durationMs);
    else if (run.board === 'combo') score = maxCombo * 100 + kills * 5 + bosses * 50;
    else score = streakSeconds * 10 + base;

    return {
      score: clamp(score, BOARDS[run.board].min, BOARDS[run.board].max),
      streakSeconds: streakSeconds,
      kills: kills,
      stages: stages,
      bosses: bosses,
      offers: offers,
      deaths: deaths,
      maxCombo: maxCombo,
      styleBonus: styleBonus,
      kudos: kudos
    };
  }

  function validateSubmissionShape(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return 'invalid payload';
    if (!Object.prototype.hasOwnProperty.call(BOARDS, body.board)) return 'unknown board';
    if (typeof body.name !== 'string') return 'invalid name';
    if (!Number.isInteger(body.score)) return 'invalid score';
    if (!Number.isInteger(body.durationMs)) return 'invalid duration';
    if (body.version !== VERSION) return 'unsupported version';
    if (typeof body.checksum !== 'string' || !/^[0-9a-f]{16}$/.test(body.checksum)) return 'invalid checksum';
    if (typeof body.token !== 'string' || body.token.length > 512) return 'invalid token';
    if (MODES.indexOf(body.mode) === -1) return 'invalid mode';
    if (!Number.isInteger(body.seed) || body.seed < 1) return 'invalid seed';
    if (body.mode === 'daily') {
      if (typeof body.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.day)) return 'invalid day';
      if (body.seed !== dailySeed(body.day)) return 'daily seed mismatch';
    }
    return null;
  }

  function normalizeSave(raw) {
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (err) { return null; }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    /* v1 saves are migrated forward; unknown or future schemas are rejected. */
    if (data.schema !== 1 && data.schema !== SAVE_SCHEMA) return null;
    var relicIds = ['salary', 'whisperer', 'portfolio', 'timezone'];
    var weaponIds = ['cover', 'referral', 'darkmode', 'reference', 'standup', 'bypass'];
    return Object.freeze({
      schema: SAVE_SCHEMA,
      stage: safeInt(data.stage, 0, 0, 4),
      checkpoint: safeInt(data.checkpoint, 0, 0, 4),
      checkpointX: safeInt(data.checkpointX, 0, 0, 20000),
      will: safeInt(data.will, 6, 1, 8),
      clout: safeInt(data.clout, 3, 0, 9),
      level: safeInt(data.level, 1, 1, 99),
      xp: safeInt(data.xp, 0, 0, 999999),
      kudos: safeInt(data.kudos, 0, 0, 50000),
      relics: Array.isArray(data.relics)
        ? Object.freeze(data.relics.filter(function (r) { return relicIds.indexOf(r) !== -1; }).slice(0, 4))
        : Object.freeze([]),
      weapon: weaponIds.indexOf(data.weapon) === -1 ? 'cover' : data.weapon,
      coffee: safeInt(data.coffee, 1, 0, 9),
      seed: safeInt(data.seed, 1, 1, 0xffffffff),
      mode: MODES.indexOf(data.mode) === -1 ? 'classic' : data.mode,
      difficulty: ['normal', 'medium', 'hard'].indexOf(data.difficulty) === -1 ? 'normal' : data.difficulty,
      route: ['archive', 'network', 'ghost'].indexOf(data.route) === -1 ? 'main' : data.route,
      encounterSeen: Boolean(data.encounterSeen),
      day: typeof data.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.day) ? data.day : '',
      bestCombo: safeInt(data.bestCombo, 0, 0, 999),
      offerSeen: Boolean(data.offerSeen)
    });
  }

  function normalizeSettings(raw) {
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (err) { return null; }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    if (data.schema !== 1 && data.schema !== SAVE_SCHEMA) return null;
    return Object.freeze({
      schema: SAVE_SCHEMA,
      muted: Boolean(data.muted),
      reducedMotion: Boolean(data.reducedMotion),
      highContrast: Boolean(data.highContrast),
      rumble: Boolean(data.rumble),
      gamepadPrompts: Boolean(data.gamepadPrompts),
      music: data.music !== false,
      name: sanitizeName(data.name),
      linkedOutUnread: safeInt(data.linkedOutUnread, 0, 0, 99)
    });
  }

  function formatTime(ms) {
    var total = Math.max(0, Math.trunc(ms));
    var minutes = Math.floor(total / 60000);
    var seconds = Math.floor((total % 60000) / 1000);
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  }

  return Object.freeze({
    VERSION: VERSION,
    SAVE_SCHEMA: SAVE_SCHEMA,
    EVENT_SCHEMA: EVENT_SCHEMA,
    STORAGE: STORAGE,
    BOARDS: BOARDS,
    MODES: MODES,
    EVENT_TYPES: EVENT_TYPES,
    LIMITS: LIMITS,
    clamp: clamp,
    safeInt: safeInt,
    sanitizeName: sanitizeName,
    fnv1a: fnv1a,
    dailySeed: dailySeed,
    utcDay: utcDay,
    canonicalRun: canonicalRun,
    makeRng: makeRng,
    validateEvents: validateEvents,
    computeRun: computeRun,
    validateSubmissionShape: validateSubmissionShape,
    normalizeSave: normalizeSave,
    normalizeSettings: normalizeSettings,
    formatTime: formatTime
  });
});
