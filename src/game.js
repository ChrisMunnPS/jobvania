/* Jobvania: Symphony of Rejection — game layer.
 * Runs entirely in the browser with no dependencies and no network requirement.
 */
(function () {
  'use strict';

  var C = window.JobvaniaCore;
  var overlay = document.getElementById('overlay');
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var live = document.getElementById('live');
  if (!C || !ctx) { overlay.textContent = 'Jobvania failed to initialise.'; return; }

  var W = 960, H = 540, GROUND = 452, TILE = 32;
  /* Small forgiveness windows and micro-freezes make the whip and jumps land
   * the way players expect, particularly on a controller. */
  var COYOTE = 0.12, JUMP_BUFFER = 0.14;
  var HITSTOP = { whip: 0.03, kill: 0.055, boss: 0.045, bossKill: 0.11, hurt: 0.07, parry: 0.1 };

  var PALETTES = [
    { sky: ['#0a0d18', '#141a2b'], far: '#1b2338', stone: '#3a4358', edge: '#7f8ba8', glow: '#8fb6ff', accent: '#6fd6d2' },
    { sky: ['#0b0714', '#1a0f26'], far: '#241633', stone: '#463052', edge: '#a371b7', glow: '#c58cff', accent: '#c58cff' },
    { sky: ['#070e0c', '#101c17'], far: '#152b21', stone: '#2d4a3a', edge: '#6ba887', glow: '#7de0a8', accent: '#7de0a8' },
    { sky: ['#120c06', '#241708'], far: '#33220d', stone: '#55401d', edge: '#c49a4d', glow: '#ffd070', accent: '#ffd070' },
    { sky: ['#0b0408', '#1d0710'], far: '#2b0a16', stone: '#511827', edge: '#c44a63', glow: '#ff7591', accent: '#c43d52' }
  ];

  var STAGES = [
    { name: 'GATEHOUSE OF THE ATS', sub: 'Ghost jobs & keyword traps', len: 3600, mix: ['filter', 'intern', 'cvgrifter'], boss: 'shredder' },
    { name: 'CATACOMBS OF GHOSTING', sub: 'Jobs that never existed', len: 4000, mix: ['ghost', 'filter', 'cvgrifter'], boss: 'wraith' },
    { name: 'PANEL INTERVIEW CRYPT', sub: 'Eight rounds for an entry role', len: 4200, mix: ['intern', 'micromanager', 'cvgrifter'], boss: 'panel' },
    { name: 'TOWER OF TAKE-HOME', sub: 'Six assignments, zero pay', len: 3600, mix: ['intern', 'micromanager', 'aiscreener'], boss: 'waves' },
    { name: 'THRONE OF REJECTION', sub: 'Count Rejectionula awaits', len: 3200, mix: ['ghost', 'micromanager', 'aiscreener'], boss: 'dracula' }
  ];

  /* Fixed scenery and route features keep each circle recognizable across seeds. */
  var STAGE_SCENERY = [
    { signs: ['PLEASE ATTACH YOUR CV AGAIN', 'KEYWORDS ONLY BEYOND THIS POINT', 'EXPERIENCE: REQUIRED'], route: [0, 24, 48] },
    { signs: ['LAST SEEN: NEVER', 'MAILROOM OF NO REPLY', 'YOUR STATUS IS STILL PENDING'], route: [48, 24, 0] },
    { signs: ['PANEL 4 OF 8: INTRODUCTIONS', 'CULTURE FIT WAITING ROOM', 'PLEASE CIRCLE BACK'], route: [0, 48, 0] },
    { signs: ['UNPAID WORK OBSERVATORY', 'ESTIMATED TIME: 4 HOURS*', '* HOURS MAY VARY'], route: [24, 0, 48] },
    { signs: ['INTERNAL CANDIDATES THIS WAY', 'BUDGET: APPROVAL PENDING', 'THE POSITION IS ON HOLD'], route: [48, 0, 24] }
  ];
  var RECRUITER_QUIPS = [
    'The scanner prefers the word synergy.',
    'I can confirm your email exists.',
    'I was told this was the final panel.',
    'Please invoice the imaginary budget.',
    'The side door is for internal hires.'
  ];

  var ASSIGNMENT_TITLES = [
    'Build a Stripe clone in 4 hours',
    'Unpaid system architecture spec',
    'Fix our live production bug for free',
    'Record a 20-minute passion video',
    'Reverse a binary tree on a napkin',
    'Present roadmap to 12 silent VPs'
  ];

  var RECRUITER_TIPS = [
    { line: 'Real recruiters never charge you! Watch out for fake CV-writer bots ahead.', boon: 'clout' },
    { line: 'Half these job posts are ghost listings—grab Powerups to cut through the noise.', boon: 'coffee' },
    { line: 'Parry the Hiring Manager during CULTURE FIT; grab Referral Boost for Tech Lead!', boon: 'coffee' },
    { line: 'Skip all coffee in the Tower to uncover the secret Hiring Freeze ending.', boon: 'clout' },
    { line: 'Duck [S / Down] under Rejectionula\'s Phase 2 wave. Good luck out there!', boon: 'coffee' }
  ];

  var POWERUPS = [
    { id: 'referral', name: 'REFERRAL BOOST', dur: 12, color: '#d9a441', hint: 'Piercing gold shots (cuts Technical Lead)' },
    { id: 'reference', name: 'HOMING REFS', dur: 12, color: '#6fd6d2', hint: 'Shots home in on enemies' },
    { id: 'darkmode', name: 'DARK MODE', dur: 10, color: '#c58cff', hint: 'Shields vs ghosting, fog & spotlights' },
    { id: 'overclock', name: 'CAFFEINE RUSH', dur: 9, color: '#ffd070', hint: 'Rapid fire + staggers enemies on pickup' },
    { id: 'bypass', name: 'ATS BYPASS', dur: 8, color: '#7de0a8', hint: 'Speed boost + laser immunity' }
  ];

  var LINKEDOUT_MAIL = [
    {
      id: 'cv1', tag: 'FAKE RECRUITER', from: 'Chadley Growth-Hacker (No Company)',
      subject: 'Urgent!! Your profile is 98% ready for a $350k role!',
      body: 'Hi {name},\n\nI am totally a real recruiter. Before I send your file to my imaginary client, our Specialised CV Writers need to rewrite your resume for just $399.\n\nReply "SYNERGY" to pay!'
    },
    {
      id: 'ghost1', tag: 'GHOST JOB', from: 'PhantomCorp Talent Bot',
      subject: 'Exciting Senior Role (Reposted 19th Time)',
      body: 'Hi {name},\n\nWe noticed you viewed our req that has no headcount, no budget, and has been open since 2024 to look busy to investors. Please re-type your entire CV into Worknight anyway!'
    },
    {
      id: 'cv2', tag: 'CV WRITER SCAM', from: 'Executive Resume Artisans LLC',
      subject: 'Your CV failed our proprietary ATS vibe-check (38%)',
      body: 'Dear {name},\n\nI claimed to be hiring for a Stealth AI Unicorn, actually I just sell $499 bullet-point makeovers written by the exact same chatbot reading them.'
    },
    {
      id: 'ai1', tag: 'AI SCREENING', from: 'HireTron 9000',
      subject: '1-Way Video Interview Invitation',
      body: 'Congratulations {name}!\n\nPlease record yourself answering 14 behavioral prompts to an empty webcam while our 2026 empathy-scoring AI checks if you blink enthusiastically enough.'
    },
    {
      id: 'stealth1', tag: 'UNPAID STEALTH', from: 'Stealth Pre-Seed Visionary',
      subject: '10x Founding Engineer (Equity Only, 0.001%)',
      body: 'Hey {name},\n\nWe need 70 hrs/wk building our whole platform. Salary: $0 until Series B (Q4 2029). Must have 12 years of experience in a framework released last Thursday.'
    },
    {
      id: 'anniv', tag: 'LINKEDOUT', from: 'LinkedOut Notifications',
      subject: 'Congratulate yourself on 2 years of #OpenToWork!',
      body: 'Your network is buzzing, {name}! 0 hiring managers and 47 CV-rewrite coaches viewed your profile this week. Upgrade to LinkedOut Ultra-Gold for $79/mo to see who ghosted you.'
    },
    {
      id: 'human', tag: 'REAL RECRUITER', from: 'Maya (Actual Human Recruiter)',
      subject: 'Quick heads-up on that req',
      body: 'Hey {name} — just keeping it honest: leadership put that role on hold mid-loop, which stinks. Hang in there, skip the paid CV-writer DMs, and I\'ll ping you the second a real req opens!'
    }
  ];

  var RELIC_IDS = ['salary', 'whisperer', 'portfolio', 'timezone'];
  var RELIC_NAMES = {
    salary: 'SALARY TRANSPARENCY', whisperer: 'ATS WHISPERER',
    portfolio: 'PORTFOLIO', timezone: 'TIMEZONE DIFFERENCE'
  };

  var PAD_BUTTONS = Object.freeze({
    jump: 0, attack: 1, sub: 2, cycle: 3, prev: 4, next: 5,
    coffee: 6, confirm: 0, back: 1, pause: 9,
    up: 12, down: 13, padLeft: 14, padRight: 15
  });

  var BOSS_NAMES = {
    shredder: 'THE RESUME SHREDDER',
    wraith: 'THE GHOSTING WRAITH',
    panel0: 'TECHNICAL LEAD',
    panel1: 'HIRING MANAGER',
    panel2: 'DIRECTOR OF VISION',
    panel3: 'SOMEONE WHO DOESN’T KNOW WHY THEY’RE HERE',
    dracula: 'COUNT REJECTIONULA'
  };

  /* Satire aimed at the 2026/27 hiring machinery, never at real people.
   * Every letter addresses the player's display name and keeps it funny. */
  var REJECTION_LETTERS = [
    'CONGRATS {name}!!\n\nYou have been promoted to our Bottomless Talent Pool! The {stage} position was actually a 2026 Ghost Job we posted to look "high-growth" to investors. While no role exists, our AI did sell your email to 14 "Specialised CV Writers" offering a $399 makeover!',
    'Dear {name},\n\nGreat news on your {stage} application: our 1-way AI video bot loved your resume, then rejected you because a houseplant behind your head lacked "urgent synergy." Your file is now resting in DefinitelyRealJobs_Final_v9.',
    'To: {name}\nSubject: Quick update on {stage}!\n\nAfter 6 interviews and an unpaid 12-hour prototype, we hired the scheduling chatbot instead. Please stay in our Talent Pool in case the chatbot asks for a weekend off.',
    'Dear {name},\n\nI claimed to be a Senior Talent Partner for {stage}, actually I am three chatbots in a trench coat selling $499 CV rewrites. Your application scored 41% on our vibe-checker—swipe card to unlock 42%!',
    'Dear {name},\n\nFollowing a restructuring in which 60,000 roles were eliminated to fund an AI keynote, your {stage} application was moved to an unpaid internship paying 400 Exposures per hour.',
    'Dear {name},\n\nOur 2026 AI-first screening pipeline reviewed your {stage} application and requested three more GPUs. Unfortunately, a neural net trained on 2011 buzzwords decided your font lacked "founder energy."',
    'Dear {name},\n\nWe loved your resume! Sadly, this entry-level {stage} role requires 9 years of experience in a framework invented last Tuesday. Apply again once you finish inventing time travel.',
    'Dear {name},\n\nThe {stage} role was put on hold, unfunded, refunded, split into two unpaid contracts, and quietly reposted 19 times. You were ghosted in every single timeline.',
    'Dear {name},\n\nWe went with someone internal for {stage}. They walked into the final round holding a corner-office key, and honestly, the vibes were undeniable.',
    'Dear {name},\n\nYour cover letter for {stage} was phenomenal! Our ATS rejected it in 0.002 seconds because you wrote "built" instead of "synergistically architected."',
    'Dear {name},\n\nWe would love to circle back in Q4 for this {stage} role. Q4 has been renamed Next Year, and Next Year has been outsourced to a prompt.',
    'Dear {name},\n\nThe hiring manager promised to follow up on your {stage} application by Friday. The hiring manager left the company, and Friday was deprecated in v2.0.',
    'Dear {name},\n\nThe salary band for this {stage} role is $45k–$180k depending on vibes, zip code, and how aggressively you negotiate against yourself. Unfortunately, your numbers offended the spreadsheet.',
    'Dear {name},\n\nThank you for finishing our 8-hour unpaid take-home assignment for {stage}! We shipped your code to production on Tuesday and rejected your application on Wednesday.',
    'Dear {name},\n\nYou were a phenomenal culture fit for {stage}, but one panelist who wasn\'t told why they were in the meeting clicked "No" by accident. HR says the button cannot be unclicked.',
    'Dear {name},\n\nYour {stage} application has been added to our Talent Pool, currently indexed behind 84,000 other candidates, an AI recruiter template, and three CV-writer spam bots.',
    'Dear {name},\n\nOur compensation budget for {stage} was reallocated to an executive retreat where leadership aligned on the urgent need for more alignment.',
    'Dear {name},\n\nWe regret to inform you that {stage} was cancelled after leadership discovered the role had been rebranded to the exact same title with 40% less pay.',
    'Dear {name},\n\nYour {stage} application reached the final shortlist! Unfortunately, that shortlist belonged to a requisition that closed in 2019. Good luck in the Talent Pool!',
    'Dear {name},\n\nAfter careful deliberation, we offered the {stage} position to a candidate who hasn\'t applied yet. This is not a reflection on your resume—our AI just likes mystery.'
  ];

  var STATUS_UPDATES = [
    'Status: Still "reviewing" your application (nobody has opened the tab since 2025).',
    'Status: Your application is in a queue that reports to a disconnected chatbot.',
    'Status: High application volume! 12 real applicants and 9,000 AI auto-appliers.',
    'Status: Pending, indefinitely. Have you considered paying $399 for a CV rewrite? (Don\'t.)',
    'Status: The role is on hold. The hold is also on hold.',
    'Status: A fake recruiter wants a 15-minute sync to pitch their Specialised CV Writers.',
    'Status: We could not find your application. Please re-type all 12 pages of your CV again.',
    'Status: Moved to the Talent Pool. Warning: the pool has no bottom.'
  ];

  var SCORECARD_LINES = [
    'Promoted to a Talent Pool with no bottom.',
    'Our AI rejected you. Our AI cannot explain why.',
    'Declined the $399 CV rewrite. Respect.',
    'Applied to 14 Ghost Jobs. Zero headcount found.',
    '60,000 roles eliminated. Exposure still available!',
    'The role was filled internally before it was posted.',
    'Check back never. Or Q4. It is basically never.',
    'Culture fit confirmed. Headcount model unconvinced.'
  ];
  var VICTORY_LINES = [
    'Cleared every round. Compensation remains a mystery.',
    'The castle is pleased to offer you more interviews.',
    'Count Rejectionula has requested your references.',
    'An offer is being drafted by a very slow raven.',
    'You earned the title. The salary band is still loading.',
    'Congratulations. Your exposure package is competitive.'
  ];
  var DIFFICULTIES = [
    { name: 'EASY', hp: 1, speed: 1, attackRate: 1 },
    { name: 'MEDIUM', hp: 1.2, speed: 1.1, attackRate: 1.12 },
    { name: 'HARD', hp: 1.45, speed: 1.2, attackRate: 1.25 }
  ];
  var PROGRESS_KEY = 'jobvania.campaign-difficulty';
  function readDifficulty() {
    try { return C.safeInt(localStorage.getItem(PROGRESS_KEY), 0, 0, 2); }
    catch (err) { return 0; }
  }
  var campaignDifficulty = readDifficulty();
  function advanceDifficulty() {
    campaignDifficulty = Math.min(2, campaignDifficulty + 1);
    try { localStorage.setItem(PROGRESS_KEY, String(campaignDifficulty)); } catch (err) { /* storage may be blocked */ }
  }
  function difficulty() { return DIFFICULTIES[G ? G.difficulty : 0] || DIFFICULTIES[0]; }

  var BOSS_DIALOGUE = {
    shredder: ['Your CV needs a human touch. I am a machine.', 'We require a more keyword-rich scream.'],
    wraith: ['We will be in touch. Eventually.', 'Your follow-up email has been received by the void.'],
    panel0: ['You need experience in the tools we have not bought.', 'Have you considered getting a referral from me?'],
    panel1: ['Culture fit is a highly scientific vibe.', 'That was a surprisingly strong culture.'],
    panel2: ['My vision is to have a vision.', 'Let us circle back to the vision.'],
    panel3: ['I am just here to ask the same question again.', 'Sorry, I was on mute for that answer.'],
    dracula: ['The throne is yours after eight more interviews.', 'We are looking for someone with royal experience.']
  };
  var INTERN_STATIONS = [
    { id: 'uniform', name: 'Company uniform', cost: 89, x: 350 },
    { id: 'training', name: 'Mandatory training', cost: 249, x: 870 },
    { id: 'badge', name: 'Access badge', cost: 35, x: 1380 }
  ];

  function bossSpeaks(boss, index) {
    var lines = BOSS_DIALOGUE[boss.kind];
    if (!lines) return;
    boss.dialogue = { text: lines[index % lines.length], age: 0, life: 6 };
    boss.spokeAt = boss.t;
    boss.lineIndex = index;
    announce((BOSS_NAMES[boss.kind] || boss.kind) + ': ' + boss.dialogue.text);
  }

  function outcomeLine(result) {
    if (result.ending === 'intern') return 'Hired! Please purchase your own uniform and training.';
    if (result.ending === 'final_rejection') return 'The role went to the hiring manager’s wife’s nephew’s neighbour.';
    var lines = result.won ? VICTORY_LINES : SCORECARD_LINES;
    var offset = result.won ? 0 : Math.max(0, (result.deaths || 1) - 1);
    return lines[(result.run.seed + offset) % lines.length];
  }

  var PERKS = [
    { id: 'synergy', name: '10X SYNERGY', color: '#d9a441', desc: 'Double cover-letter spread shot!' },
    { id: 'quiet', name: 'QUIET QUITTING', color: '#6fd6d2', desc: '+18% speed & 25% faster whip!' },
    { id: 'ai_inflate', name: 'AI RESUME INFLATION', color: '#ff7591', desc: '+2 whip & projectile damage!' },
    { id: 'reply_all', name: 'REPLY-ALL TORNADO', color: '#c58cff', desc: 'Kills shockwave nearby foes!' },
    { id: 'open_work', name: '#OPENTOWORK HALO', color: '#7de0a8', desc: '+1 max Will & heal +2 Will now!' },
    { id: 'unpaid_ot', name: 'UNPAID OVERTIME', color: '#ffd070', desc: 'Double clout gain for rapid Overdrive!' }
  ];

  var DAILY_MODIFIERS = [
    { id: 'layoff', name: 'LAYOFF TUESDAY', desc: 'Extra Ghost Emails · +25% Kudos' },
    { id: 'ai_week', name: 'AI SCREENING WEEK', desc: 'Extra AI Screeners & Filters · 2x Kudos' },
    { id: 'freeze_warn', name: 'FREEZE WARNING', desc: 'No coffee drops · Start with 8 Will' },
    { id: 'grifter_surge', name: 'CV-GRIFTER SURGE', desc: 'Extra $399 CV bots · More Powerups' },
    { id: 'vibe_econ', name: 'VIBE ECONOMY', desc: 'Faster movement & rapid Clout Overdrive' }
  ];

  var BADGES = [
    { id: 'GHOSTED', name: 'Professional Ghostee', desc: 'Take 5 ghost hits or get ghosted in the Catacombs.' },
    { id: 'NO_SCAM', name: 'Declined the $399 CV', desc: 'Defeat 3 CV-Writer Grifters or flag 3 spam DMs.' },
    { id: 'BAIT_SURVIVOR', name: '1-Click Survivor', desc: 'Survive a fake $300K Ghost Job ambush.' },
    { id: 'DECAF', name: 'Zero-Coffee Miracle', desc: 'Clear the Tower of Take-Home without coffee.' },
    { id: 'GAUNTLET', name: 'Panel Survivor', desc: 'Clear all 7 interviewers in Boss Rush.' },
    { id: 'OFFER', name: 'Exposure Millionaire', desc: 'Defeat Count Rejectionula.' }
  ];

  var BADGE_STORAGE = 'jobvania.badges.v1';

  function loadBadges() {
    try {
      var raw = JSON.parse(localStorage.getItem(BADGE_STORAGE) || '[]');
      if (!Array.isArray(raw)) return [];
      var valid = BADGES.map(function (b) { return b.id; });
      return raw.filter(function (id, idx) { return valid.indexOf(id) !== -1 && raw.indexOf(id) === idx; });
    } catch (err) { return []; }
  }

  function unlockBadge(id) {
    if (unlockedBadges.indexOf(id) !== -1) return;
    var def = BADGES.filter(function (b) { return b.id === id; })[0];
    if (!def) return;
    unlockedBadges.push(id);
    try { localStorage.setItem(BADGE_STORAGE, JSON.stringify(unlockedBadges)); } catch (err) { /* ignore */ }
    if (G && G.screen === 'playing') {
      pop(G.player.x, G.player.y - 36, 'BADGE: ' + def.name, '#d9a441');
      playSfx('level');
    }
    announce('Badge unlocked: ' + def.name);
  }

  function dailyModifier(day) {
    var seed = C.dailySeed(day || C.utcDay(Date.now()));
    return DAILY_MODIFIERS[seed % DAILY_MODIFIERS.length];
  }

  var unlockedBadges = loadBadges();

  var settings = loadSettings();
  var keys = Object.create(null);
  var edges = Object.create(null);
  var padHeld = Object.create(null);
  var padEdges = Object.create(null);
  var pad = { index: -1, previous: [], current: null, active: false, announced: false };
  var overlayKind = 'title';
  var inputMode = 'keys';
  var pendingMode = 'classic';
  var pendingSeed = 0;
  var audio = null;
  var G = null;
  var lastFrame = 0;
  var accum = 0;

  function announce(text) { live.textContent = text; }

  function loadSettings() {
    try { return C.normalizeSettings(localStorage.getItem(C.STORAGE.settings)) || defaultSettings(); }
    catch (err) { return defaultSettings(); }
  }
  function defaultSettings() {
    return { schema: C.SAVE_SCHEMA, muted: false, reducedMotion: false,
      highContrast: false, rumble: true, gamepadPrompts: true, name: 'ANON' };
  }
  function saveSettings() {
    try { localStorage.setItem(C.STORAGE.settings, JSON.stringify(settings)); } catch (err) { /* storage may be blocked */ }
    document.body.classList.toggle('reduced-motion', settings.reducedMotion);
    document.body.classList.toggle('high-contrast', settings.highContrast);
  }
  saveSettings();

  /* There are two display-name fields (Settings and the result screen). Both
   * commit as the player types so the name is never lost by navigating away,
   * and both keep the finished run's scorecard name in sync. */
  function bindNameInput(input, status) {
    function persist(rewrite, quiet) {
      var clean = C.sanitizeName(input.value);
      settings.name = clean;
      if (G && G.result && G.result.run) G.result.run.name = clean;
      saveSettings();
      if (rewrite && input.value !== clean) input.value = clean;
      if (status) status.textContent = 'Saved as ' + clean;
      if (!quiet) announce('Name saved: ' + clean);
      return clean;
    }
    input.addEventListener('input', function () { persist(false, true); });
    input.addEventListener('change', function () { persist(true, false); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    });
    return { commit: function () { return persist(true, false); } };
  }

  function beep(freq, duration, type, volume, delay) {
    if (settings.muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      var startAt = audio.currentTime + (delay || 0);
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume || 0.05, startAt);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + (duration || 0.08));
      osc.connect(gain); gain.connect(audio.destination);
      osc.start(startAt); osc.stop(startAt + (duration || 0.08));
    } catch (err) { audio = null; }
  }

  function playSfx(kind) {
    if (kind === 'parry') {
      beep(520, 0.07, 'triangle', 0.05, 0);
      beep(780, 0.12, 'triangle', 0.055, 0.05);
    } else if (kind === 'deflect') {
      beep(680, 0.05, 'triangle', 0.04, 0);
      beep(920, 0.06, 'sine', 0.035, 0.03);
    } else if (kind === 'prop') {
      beep(240, 0.05, 'square', 0.03, 0);
      beep(380, 0.07, 'triangle', 0.03, 0.03);
    } else if (kind === 'npc') {
      beep(440, 0.08, 'sine', 0.04, 0);
      beep(554, 0.08, 'sine', 0.04, 0.06);
      beep(660, 0.14, 'sine', 0.045, 0.12);
    } else if (kind === 'level') {
      beep(523, 0.09, 'triangle', 0.045, 0);
      beep(659, 0.09, 'triangle', 0.045, 0.07);
      beep(784, 0.18, 'triangle', 0.05, 0.14);
    }
  }

  function rumble(strength, duration) {
    if (!settings.rumble || !pad.current || !pad.current.vibrationActuator) return;
    try {
      var effect = {
        startDelay: 0, duration: duration || 90,
        weakMagnitude: strength > 0.7 ? 0.45 : 0.2,
        strongMagnitude: strength > 0.7 ? 0.85 : 0.35
      };
      var result = pad.current.vibrationActuator.playEffect('dual-rumble', effect);
      if (result && typeof result.catch === 'function') result.catch(function () { /* unsupported pad */ });
    } catch (err) { /* haptics are optional */ }
  }

  function held(name) { return !!keys[name] || !!padHeld[name]; }

  var mailState = { read: Object.create(null), spammed: Object.create(null), selected: 0 };

  function unreadMailCount() {
    var count = 0;
    for (var i = 0; i < LINKEDOUT_MAIL.length; i++) {
      var id = LINKEDOUT_MAIL[i].id;
      if (!mailState.read[id] && !mailState.spammed[id]) count++;
    }
    return count;
  }

  /* ------------------------------------------------------------------ state */

  function newPlayer(save) {
    var s = save || {};
    return {
      x: 72, y: GROUND - 38, w: 22, h: 38, vx: 0, vy: 0, dir: 1,
      onGround: true, coyote: 0, jumpBuffer: 0, crouching: false, dropThrough: 0,
      safeX: 72, safeY: GROUND - 38,
      will: s.will || 6, maxWill: 8,
      clout: s.clout == null ? 3 : s.clout, maxClout: 9, cloutTimer: 0,
      invuln: 0, attack: 0, attackCd: 0, shootCd: 0, shield: 0, hitIds: Object.create(null),
      buffs: { referral: 0, reference: 0, overclock: 0, bypass: 0 },
      level: s.level || 1, xp: s.xp || 0,
      coffee: s.coffee == null ? 1 : s.coffee,
      weapon: s.weapon || 'cover',
      relics: s.relics || [],
      perks: [],
      anim: 0, still: 0, parryAt: -9, interrupt: 0
    };
  }

  function readSave() {
    try { return C.normalizeSave(localStorage.getItem(C.STORAGE.save)); }
    catch (err) { return null; }
  }
  function writeSave() {
    if (!G) return;
    var p = G.player;
    var save = {
      schema: C.SAVE_SCHEMA,
      stage: G.stage,
      checkpoint: G.stage,
      will: Math.max(1, Math.round(p.will)),
      clout: Math.round(p.clout),
      level: p.level, xp: p.xp, kudos: G.kudos,
      relics: p.relics, weapon: p.weapon, coffee: p.coffee,
      seed: G.seed, offerSeen: G.ending === 'offer',
      mode: G.mode, day: G.day, difficulty: G.difficulty, checkpointX: Math.round(G.checkpointX),
      bestCombo: G.maxCombo
    };
    try { localStorage.setItem(C.STORAGE.save, JSON.stringify(save)); } catch (err) { /* ignore */ }
  }
  function clearSave() { try { localStorage.removeItem(C.STORAGE.save); } catch (err) { /* ignore */ } }

  function startRun(resume) {
    var save = resume ? readSave() : null;
    /* A daily save from a previous UTC day would carry an unpostable seed. */
    if (save && save.mode === 'daily' && save.day !== C.utcDay(Date.now())) {
      pendingMode = 'daily';
      pendingSeed = C.dailySeed(C.utcDay(Date.now()));
      save = null;
    }
    var seed = save ? save.seed : (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    G = {
      screen: 'playing', stage: save ? C.clamp(save.stage, 0, 4) : 0,
      seed: seed, rng: C.makeRng(seed),
      player: newPlayer(save),
      enemies: [], shots: [], pickups: [], particles: [], pops: [],
      platforms: [], pits: [], hazards: [], props: [], npcs: [], baits: [],
      ambushes: Object.create(null), nextDraftId: 1,
      worldWidth: 0, cameraX: 0, shake: 0,
      time: 0, elapsedMs: 0, events: [],
      kudos: save ? save.kudos : 0,
      deaths: 0, streak: 0, bestStreak: 0, lastGhostAt: 0,
      ghostHits: 0, griftersKilled: 0,
      combo: 0, maxCombo: 0, comboTimer: 0,
      boss: null, bossTriggered: false, nextId: 1,
      wave: 0, waveTimer: 0, wavesDone: false, coffeeUsed: false, secretPath: false,
      internal: null, internalTimer: 0, ending: null,
      message: null, messageTimer: 0, result: null, deathTimer: 0,
      submitState: 'idle', board: 'streak', localBoard: readBoard(), statusIndex: 0,
      leaderboardNote: '', hitStop: 0, localRank: 0, serverRank: 0,
      mode: save ? save.mode : pendingMode,
      difficulty: save ? (save.mode === 'classic' ? save.difficulty : 0)
        : (pendingMode === 'classic' ? campaignDifficulty : 0),
      day: save && save.day ? save.day : C.utcDay(Date.now()),
      dailyMod: null,
      checkpointX: save ? save.checkpointX : 72,
      checkpoints: [], checkpointIndex: 0,
      rushQueue: [], rushIndex: 0
    };
    pendingMode = 'classic'; pendingSeed = 0;
    if (G.mode === 'daily') {
      G.seed = pendingSeed || C.dailySeed(G.day);
      G.rng = C.makeRng(G.seed);
      G.board = 'daily';
      G.dailyMod = dailyModifier(G.day);
      if (G.dailyMod.id === 'freeze_warn') { G.player.maxWill = 8; G.player.will = 8; G.player.coffee = 0; }
    }
    if (G.mode === 'rush') { G.board = 'rush'; loadRushStage(); }
    else loadStage(G.stage);
    hideOverlay();
    announce('Run started. ' + STAGES[G.stage].name);
    beep(440, 0.12, 'triangle', 0.04);
  }

  function startMode(mode) {
    pendingMode = mode;
    pendingSeed = mode === 'daily' ? C.dailySeed(C.utcDay(Date.now())) : 0;
    startRun(false);
  }

  function loadRushStage() {
    G.worldWidth = 1100;
    G.platforms = [
      { x: 0, y: GROUND, w: G.worldWidth, h: 88, kind: 'stone' },
      { x: 180, y: GROUND - 108, w: 140, h: 14, kind: 'stone' },
      { x: 520, y: GROUND - 134, w: 140, h: 14, kind: 'stone' }
    ];
    G.pits = []; G.hazards = []; G.props = []; G.npcs = []; G.baits = [];
    G.checkpoints = [];
    G.enemies.length = 0; G.shots.length = 0; G.pickups.length = 0;
    G.player.x = 90; G.player.y = GROUND - 38; G.player.vx = 0; G.player.vy = 0;
    G.player.h = 38; G.player.crouching = false;
    G.player.safeX = 90; G.player.safeY = GROUND - 38;
    G.cameraX = 0;
    G.rushQueue = ['shredder', 'wraith', 'panel0', 'panel1', 'panel2', 'panel3', 'dracula'];
    G.rushIndex = 0;
    showMessage('BOSS RUSH', 'Seven interviewers. No breaks.', 2.4);
    announce('Boss rush started');
    spawnBoss(G.rushQueue[0]);
    writeSave();
  }

  function inPitRange(x, pad) {
    var margin = pad || 0;
    for (var i = 0; i < G.pits.length; i++) {
      var pit = G.pits[i];
      if (x >= pit.x - margin && x <= pit.x + pit.w + margin) return true;
    }
    return false;
  }

  function buildGroundWithPits(len, pits) {
    G.pits = pits.slice().sort(function (a, b) { return a.x - b.x; });
    G.platforms = [];
    var cursor = 0;
    for (var i = 0; i < G.pits.length; i++) {
      var pit = G.pits[i];
      if (pit.x > cursor) G.platforms.push({ x: cursor, y: GROUND, w: pit.x - cursor, h: 88, kind: 'stone' });
      cursor = pit.x + pit.w;
    }
    if (cursor < len) G.platforms.push({ x: cursor, y: GROUND, w: len - cursor, h: 88, kind: 'stone' });
  }

  function stagePlatformKind(index, rng) {
    if (index === 0 && rng() > 0.58) return 'conveyor';
    if (index === 1 && rng() > 0.52) return 'ghost';
    if (index === 3 && rng() > 0.52) return 'crumble';
    return 'stone';
  }

  function spawnStagePropsAndNpcs(index, stage, rng) {
    var propKinds = index === 0 ? ['cabinet', 'candle'] : index === 1 ? ['candle', 'candle']
      : index === 3 ? ['cart', 'cabinet'] : ['candle', 'cabinet'];
    for (var px = 220; px < stage.len - 1150; px += 250 + Math.floor(rng() * 140)) {
      if (inPitRange(px, 28)) continue;
      G.props.push({
        x: px, y: GROUND - 26, w: 18, h: 26,
        kind: propKinds[Math.floor(rng() * propKinds.length)], broken: false, t: rng() * 6
      });
    }
    /* Helpful Recruiter NPC: never an enemy, drops a care package & stage tip. */
    var tip = RECRUITER_TIPS[index] || RECRUITER_TIPS[0];
    var npcX = index < 4 ? Math.floor(stage.len * 0.55) - 96 : 260;
    G.npcs.push({
      x: npcX, y: GROUND - 38, w: 22, h: 38,
      tip: tip.line, boon: tip.boon, remark: RECRUITER_QUIPS[index],
      greeted: false, quipTimer: 0, quip: ''
    });
    /* Guaranteed Relic Pedestal on an elevated secret ledge in Circles 1–4. */
    if (index < 4) {
      var sx = Math.floor(stage.len * 0.72);
      var sy = GROUND - 178;
      G.platforms.push({ x: sx - 55, y: sy + 52, w: 110, h: 14, kind: 'stone' });
      G.platforms.push({ x: sx + 85, y: sy, w: 120, h: 14, kind: 'stone' });
      var remaining = RELIC_IDS.filter(function (id) { return G.player.relics.indexOf(id) === -1; });
      var relicKind = remaining.length ? remaining[(index + Math.floor(rng() * remaining.length)) % remaining.length] : 'coffee';
      G.pickups.push({ kind: relicKind, x: sx + 136, y: sy - 24, t: 0, shrine: true });
    }
    /* Powerup caches along each circle */
    for (var pui = 0; pui < 2; pui++) {
      var pux = Math.floor(stage.len * (0.28 + pui * 0.38));
      if (!inPitRange(pux, 24)) {
        var pu = POWERUPS[(index + pui) % POWERUPS.length];
        G.pickups.push({ kind: 'powerup_' + pu.id, x: pux, y: GROUND - 24, t: rng() * 3 });
      }
    }
    /* Optional Fake "1-Click Apply ($300K)" Ghost Job Bait in Circles 1–4 */
    if (index < 4) {
      var bx = Math.floor(stage.len * 0.36);
      if (inPitRange(bx, 40)) bx += 180;
      G.baits.push({ id: index + 1, x: bx, y: GROUND - 44, w: 32, h: 44, triggered: false });
    }
  }

  function spawnStageHazards(index, stage, rng) {
    if (index === 0) {
      for (var lx = 680; lx < stage.len - 1250; lx += 620) {
        if (inPitRange(lx, 40)) continue;
        G.hazards.push({ kind: 'laser', x: lx, y: GROUND - 88, w: 12, h: 88, period: 3.2, offset: rng() * 2 });
      }
    } else if (index === 1) {
      for (var fx = 660; fx < stage.len - 1300; fx += 680) {
        if (inPitRange(fx, 40)) continue;
        G.hazards.push({ kind: 'fog', x: fx, y: GROUND - 34, w: 150, h: 34, tick: 0 });
      }
    } else if (index === 2) {
      for (var sp = 740; sp < stage.len - 1300; sp += 760) {
        G.hazards.push({ kind: 'spotlight', x: sp, y: GROUND - 220, w: 74, h: 220, originX: sp, range: 110, t: rng() * 4 });
      }
    } else if (index === 3) {
      for (var cl = 700; cl < stage.len - 1250; cl += 640) {
        if (inPitRange(cl, 40)) continue;
        G.hazards.push({ kind: 'laser', x: cl, y: GROUND - 84, w: 12, h: 84, period: 2.8, offset: rng() * 2 });
      }
    }
  }

  function loadStage(index) {
    G.stage = index;
    G.enemies.length = 0; G.shots.length = 0; G.pickups.length = 0;
    G.particles.length = 0; G.pops.length = 0;
    G.hazards = []; G.props = []; G.npcs = []; G.baits = [];
    G.ambushes = Object.create(null);
    G.boss = null; G.bossTriggered = false; G.nextId = 1;
    G.wave = 0; G.waveTimer = 0; G.wavesDone = false; G.internal = null; G.internalTimer = 0;
    var stage = STAGES[index];
    G.worldWidth = stage.len;
    var rng = C.makeRng(G.seed + index * 7919);

    var pitSpecs = [
      [{ x: 940, w: 130 }, { x: 1580, w: 130 }],
      [{ x: 980, w: 145 }, { x: 2480, w: 150 }],
      [{ x: 1080, w: 135 }, { x: 2620, w: 145 }],
      [{ x: 960, w: 135 }, { x: 1560, w: 135 }],
      []
    ];
    var pits = (pitSpecs[index] || []).slice();
    if (G.difficulty > 0 && index < 4) {
      var extraX = [2200, 1750, 1850, 2190][index];
      pits.push({ x: extraX, w: G.difficulty === 2 ? 158 : 130 });
      if (G.difficulty === 2) pits.push({ x: 600, w: 125 });
    }
    buildGroundWithPits(stage.len, pits);

    /* Bridge every pit with a fair overhead platform so crossing is always reliable. */
    for (var pi = 0; pi < G.pits.length; pi++) {
      var pit = G.pits[pi];
      G.platforms.push({
        x: pit.x + 8, y: GROUND - 82, w: pit.w - 16, h: 14,
        kind: index === 1 ? 'ghost' : 'stone', phase: 0, crumble: 0
      });
    }

    var mix = stage.mix.slice();
    if (G.dailyMod) {
      if (G.dailyMod.id === 'layoff') mix.push('ghost', 'ghost');
      else if (G.dailyMod.id === 'ai_week') mix.push('aiscreener', 'filter');
      else if (G.dailyMod.id === 'grifter_surge') mix.push('cvgrifter', 'cvgrifter');
    }

    for (var x = 280; x < stage.len - 1100; x += 210 + Math.floor(rng() * 120)) {
      var py = GROUND - 96 - Math.floor(rng() * 116);
      /* Alternate the height of successive ledges to give each circle a route rhythm. */
      var route = STAGE_SCENERY[index].route;
      var step = Math.floor((x - 280) / 210) % route.length;
      py = Math.min(GROUND - 84, py + route[step] - 24);
      var pw = 104 + Math.floor(rng() * 60);
      var pkind = stagePlatformKind(index, rng);
      if (G.difficulty === 2 && step === 1 && index !== 4) pkind = index === 1 ? 'ghost' : 'crumble';
      G.platforms.push({
        x: x, y: py, w: pw, h: 14, kind: pkind,
        dir: rng() > 0.5 ? 1 : -1, phase: rng() * 5, crumble: 0
      });
      if (x >= 780 && rng() > 0.48) spawnEnemy(mix[Math.floor(rng() * mix.length)], x + 28, py - 44);
    }
    /* Arena balconies for boss fights */
    G.platforms.push({ x: stage.len - 820, y: GROUND - 108, w: 130, h: 14, kind: 'stone' });
    G.platforms.push({ x: stage.len - 520, y: GROUND - 134, w: 130, h: 14, kind: 'stone' });
    if (G.difficulty > 0) {
      G.platforms.push({ x: stage.len - 670, y: GROUND - 82, w: 94, h: 14,
        kind: G.difficulty === 2 ? 'crumble' : 'conveyor', dir: -1, crumble: 0 });
    }
    if (G.difficulty === 2) {
      G.platforms.push({ x: stage.len - 340, y: GROUND - 166, w: 104, h: 14,
        kind: 'ghost', phase: 0, crumble: 0 });
    }

    for (var gx = 780; gx < stage.len - 1150; gx += 380 + Math.floor(rng() * 220)) {
      if (!inPitRange(gx, 36)) {
        spawnEnemy(mix[Math.floor(rng() * mix.length)], gx, GROUND - 44);
      }
    }

    spawnStagePropsAndNpcs(index, stage, rng);
    spawnStageHazards(index, stage, rng);

    /* Exactly one re-submission point per stage, for circles 1–4 only. */
    G.checkpoints = [];
    if (G.mode !== 'rush' && index < STAGES.length - 1) {
      G.checkpoints.push(Math.floor(stage.len * 0.55));
    }
    G.checkpointIndex = 0;
    if (G.checkpointX < 72 || G.checkpointX > G.worldWidth - 100 || inPitRange(G.checkpointX, 24)) G.checkpointX = 72;
    G.player.x = G.checkpointX; G.player.y = GROUND - 38; G.player.vx = 0; G.player.vy = 0;
    G.player.h = 38; G.player.crouching = false;
    G.player.safeX = G.player.x; G.player.safeY = G.player.y;
    G.cameraX = C.clamp(G.player.x - W * 0.42, 0, Math.max(0, G.worldWidth - W));
    showMessage(stage.name, stage.sub, 2.6);
    writeSave();
  }

  function logEvent(type) {
    G.events.push({ t: Math.round(G.elapsedMs), type: type });
  }

  function showMessage(title, sub, seconds) {
    G.message = { title: title, sub: sub || '' };
    /* Allow time to read longer subtitles, including recruiter advice. */
    G.messageTimer = Math.max(seconds || 1.8, Math.min(10, 4 + (title.length + (sub || '').length) / 24));
  }

  function pop(x, y, text, color) {
    G.pops.push({ x: x, y: y, text: String(text), color: color || '#efe9d9', life: 0.9 });
  }

  function burst(x, y, color, count, shape) {
    if (settings.reducedMotion) return;
    var n = count || 9;
    for (var i = 0; i < n; i++) {
      G.particles.push({
        x: x, y: y,
        vx: (G.rng() - 0.5) * 230, vy: -G.rng() * 190,
        life: 0.4 + G.rng() * 0.5, maxLife: 0.9, color: color,
        shape: shape || (i % 4 === 0 ? 'paper' : 'spark'),
        size: 2 + Math.floor(G.rng() * 3), rot: G.rng() * Math.PI * 2
      });
    }
  }

  /* ----------------------------------------------------------------- entities */

  function spawnEnemy(type, x, y, ambushId) {
    var defs = {
      filter: { w: 30, h: 40, hp: 12, speed: 42, dmg: 1, color: '#8fb6ff' },
      intern: { w: 22, h: 38, hp: 6, speed: 96, dmg: 1, color: '#7de0a8' },
      ghost: { w: 30, h: 34, hp: 9, speed: 34, dmg: 2, color: '#c58cff', ghost: true },
      micromanager: { w: 28, h: 38, hp: 11, speed: 62, dmg: 1, color: '#ffd070' },
      aiscreener: { w: 28, h: 36, hp: 14, speed: 32, dmg: 1, color: '#6fd6d2' },
      cvgrifter: { w: 26, h: 38, hp: 10, speed: 56, dmg: 1, color: '#ff7591' }
    };
    var d = defs[type] || defs.filter;
    var diff = difficulty();
    var hp = Math.ceil(d.hp * diff.hp);
    G.enemies.push({
      id: G.nextId++, type: type, x: x, y: y, w: d.w, h: d.h,
      hp: hp, maxHp: hp, speed: d.speed * diff.speed, dmg: d.dmg, color: d.color,
      ghost: !!d.ghost, dir: -1, t: G.rng() * 6, cool: 1 + G.rng() * 2,
      baseY: y, dead: false, hitFlash: 0, stun: 0, knock: 0, ambushId: ambushId || 0
    });
  }

  function spawnShot(kind, x, y, vx, vy, damage, ghost) {
    var friendly = kind === 'cover' || kind === 'referral' || kind === 'reference';
    var slow = !friendly && G.player.relics.indexOf('timezone') !== -1 ? 0.68 : 1;
    var w = kind === 'sheet' ? 20 : kind === 'highwave' ? 32 : kind === 'saw' ? 20 : kind === 'referral' ? 22 : kind === 'spam' ? 18 : 12;
    var h = kind === 'highwave' ? 14 : kind === 'saw' ? 20 : 12;
    G.shots.push({ kind: kind, x: x, y: y, w: w, h: h,
      vx: vx * slow, vy: vy * slow, damage: damage || 1, ghost: !!ghost, life: kind === 'highwave' || kind === 'saw' ? 4 : 3,
      friendly: friendly, pierce: kind === 'referral' ? 3 : 0 });
  }

  function spawnBoss(kind) {
    var hp = kind === 'shredder' ? 65 : kind === 'wraith' ? 95 : kind === 'dracula' ? 220 : 70;
    hp = Math.ceil(hp * difficulty().hp);
    if (kind === 'panel') kind = 'panel0';
    G.boss = {
      kind: kind, x: G.cameraX + 700, y: GROUND - 92, w: 78, h: 92,
      hp: hp, maxHp: hp, t: 0, phase: 0, cool: 1.4, lunge: 0, lungeDir: -1,
      vulnerable: kind === 'panel1' ? false : true, stun: 0, hitFlash: 0,
      tell: null, dead: false
    };
    if (kind === 'panel0') {
      G.pickups.push({ kind: 'powerup_referral', x: Math.max(80, G.cameraX + 180), y: GROUND - 26, t: 0 });
    }
    G.bossTriggered = true;
    bossSpeaks(G.boss, 0);
    showMessage(BOSS_NAMES[kind] || kind, 'A hiring decision approaches.', 2.2);
    beep(110, 0.45, 'sawtooth', 0.05);
    announce('Boss: ' + (BOSS_NAMES[kind] || kind));
  }

  function nextPanelBoss() {
    var index = G.boss ? Number(G.boss.kind.slice(-1)) + 1 : 0;
    if (index > 3) {
      G.boss = null;
      showMessage('PANEL COMPLETE', 'You may now proceed to the next room.', 2.2);
      logEvent('stage');
      addKudos(500);
      return;
    }
    G.boss = {
      kind: 'panel' + index, x: G.cameraX + 700, y: GROUND - 92, w: 78, h: 92,
      hp: Math.ceil(70 * difficulty().hp), maxHp: Math.ceil(70 * difficulty().hp),
      t: 0, phase: 0, cool: 1.2, lunge: 0, lungeDir: -1,
      vulnerable: index === 1 ? false : true, stun: 0, hitFlash: 0,
      tell: null, dead: false
    };
    bossSpeaks(G.boss, 0);
    showMessage(BOSS_NAMES['panel' + index], panelHint(index), 2.2);
    announce('Panel member: ' + BOSS_NAMES['panel' + index]);
  }

  function panelHint(i) {
    return [
      'Only a REFERRAL cuts through hard skills.',
      'Parry the lunge, then strike. Culture fit is a timing game.',
      'Stand still and look thoughtful. Vision requires stillness.',
      'He will interrupt you. Keep your composure.'
    ][i];
  }

  function addKudos(n) { G.kudos = C.clamp(G.kudos + n, 0, 50000); }

  /* Hit-stop is a very short simulation pause for impact weight. Reduced
   * motion opts out entirely, so this never becomes a flashing effect. */
  function freeze(seconds) {
    if (settings.reducedMotion || !G || G.screen !== 'playing') return;
    G.hitStop = Math.max(G.hitStop, seconds);
  }

  /* Boss attacks are announced before they resolve: a label, a coloured ring
   * and a draining bar. The action runs when the tell expires. */
  function setTell(boss, label, seconds, color, action) {
    boss.tell = { label: label, left: seconds, total: seconds,
      color: color || '#ff7591', action: action || null };
  }

  /* ------------------------------------------------------------------- input */

  function keyName(e) {
    var k = e.key.toLowerCase();
    var map = { arrowleft: 'left', arrowright: 'right', arrowup: 'jump', arrowdown: 'down', ' ': 'jump', 'a': 'left', 'd': 'right',
      'w': 'jump', 's': 'down', 'j': 'attack', 'x': 'attack', 'k': 'sub', 'c': 'sub', 'z': 'sub', 'l': 'sub',
      'q': 'prev', 'e': 'next', '1': 'coffee', 'f': 'coffee', 'p': 'pause', 'escape': 'pause', 'm': 'mute', 'enter': 'enter', 'h': 'help' };
    return map[k] || k;
  }

  function inFormField(e) {
    var target = e.target;
    if (!target) return false;
    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' || target.isContentEditable === true;
  }

  window.addEventListener('keydown', function (e) {
    var name = keyName(e);
    /* Text fields and buttons keep their native keyboard behaviour: typing a
     * name such as "Chris" must not trigger sub-weapons or menu shortcuts. */
    if (inFormField(e)) {
      if (name === 'pause' && e.target.blur) { e.target.blur(); e.preventDefault(); }
      return;
    }
    if (e.target && e.target.tagName === 'BUTTON' && (name === 'enter' || name === 'jump')) return;
    if (['left', 'right', 'down', 'jump', 'attack', 'sub', 'coffee', 'pause', 'enter'].indexOf(name) !== -1) e.preventDefault();
    inputMode = 'keys';
    if (!keys[name]) edges[name] = true;
    keys[name] = true;
    if (name === 'mute') { settings.muted = !settings.muted; saveSettings(); showOverlay('settings'); return; }
    if (name === 'pause' && G && (G.screen === 'playing' || G.screen === 'paused')) { togglePause(); return; }
    if (name === 'enter' && (!overlay.hidden || (G && G.screen === 'title'))) { handleEnter(); return; }
    if (!overlay.hidden) {
      if (name === 'left' || name === 'up') moveFocus(-1);
      else if (name === 'right' || name === 'down') moveFocus(1);
      else if (name === 'attack') clickFocused();
      else if (name === 'sub') menuBack();
    }
  });

  window.addEventListener('keyup', function (e) { keys[keyName(e)] = false; });

  document.getElementById('touch').addEventListener('pointerdown', function (e) {
    var btn = e.target.closest('button[data-key]');
    if (!btn) return;
    e.preventDefault();
    var name = btn.dataset.key;
    edges[name] = true; keys[name] = true;
  });
  document.getElementById('touch').addEventListener('pointerup', function (e) {
    var btn = e.target.closest('button[data-key]');
    if (btn) keys[btn.dataset.key] = false;
  });
  document.getElementById('touch').addEventListener('pointercancel', function () {
    ['left', 'right', 'down', 'jump', 'attack', 'sub', 'weapon'].forEach(function (k) { keys[k] = false; });
  });
  canvas.addEventListener('pointerdown', function (e) {
    if (!G || G.screen !== 'playing' || !overlay.hidden || e.button !== 0) return;
    var rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      var worldX = ((e.clientX - rect.left) / rect.width) * W + G.cameraX;
      G.player.dir = worldX >= G.player.x + G.player.w / 2 ? 1 : -1;
    }
    useSub();
  });

  window.addEventListener('blur', function () {
    Object.keys(keys).forEach(function (k) { keys[k] = false; });
    if (G && G.screen === 'playing') togglePause();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && G && G.screen === 'playing') togglePause();
  });

  /* ------------------------------------------------------------- gamepad */

  function menuButtons() {
    return Array.prototype.slice.call(overlay.querySelectorAll('button:not([disabled])'));
  }

  function moveFocus(direction) {
    if (overlay.hidden) return;
    var buttons = menuButtons();
    if (!buttons.length) return;
    var index = buttons.indexOf(document.activeElement);
    if (index === -1) index = 0;
    else index = (index + direction + buttons.length) % buttons.length;
    buttons[index].focus();
  }

  function clickFocused() {
    if (overlay.hidden) return;
    var buttons = menuButtons();
    var target = buttons.indexOf(document.activeElement) === -1 ? buttons[0] : document.activeElement;
    if (target) { target.click(); rumble(0.2, 40); }
  }

  function menuBack() {
    if (overlay.hidden) return;
    if (overlayKind === 'mailbox') showOverlay(mailReturnTo || 'title');
    else if (overlayKind === 'controls' || overlayKind === 'settings' || overlayKind === 'leaderboard') showOverlay(G && G.screen === 'paused' ? 'pause' : 'title');
    else if (overlayKind === 'pause') togglePause();
    rumble(0.2, 40);
  }

  function padPressed(index) {
    var current = pad.current;
    if (!current || !current.buttons[index]) return false;
    var b = current.buttons[index];
    return b.pressed === true || b.value > 0.5;
  }

  function padEdge(action) {
    var index = PAD_BUTTONS[action];
    if (index == null) return false;
    return padPressed(index) && !pad.previous[index];
  }

  function axis(name) {
    var current = pad.current;
    if (!current || !current.axes) return 0;
    var value = current.axes[name === 'horizontal' ? 0 : 1] || 0;
    return Math.abs(value) > 0.5 ? value : 0;
  }

  function pollPad(now) {
    var list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; }
    catch (err) { list = []; }

    var candidate = pad.index >= 0 ? list[pad.index] : null;
    if (!candidate) {
      candidate = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i]) {
          pad.index = i;
          candidate = list[i];
          break;
        }
      }
      if (!candidate) pad.index = -1;
    }

    /* Pressing Start on another connected pad makes it the active controller. */
    for (var j = 0; j < list.length; j++) {
      var other = list[j];
      if (!other || j === pad.index || !other.buttons[PAD_BUTTONS.pause]) continue;
      if (other.buttons[PAD_BUTTONS.pause].pressed && now - (pad.switchAt || 0) > 600) {
        pad.index = j; candidate = other; pad.switchAt = now;
        showMessage('CONTROLLER ' + (j + 1) + ' ACTIVE', '', 1.2);
      }
    }

    pad.current = candidate || null;
    if (!candidate) {
      Object.keys(padHeld).forEach(function (key) { padHeld[key] = false; });
      pad.previous = [];
      pad.axisUp = pad.axisDown = pad.axisLeft = pad.axisRight = false;
      return;
    }

    if (!pad.announced) {
      pad.announced = true;
      announce('Controller connected: ' + candidate.id);
      if (!overlay.hidden) showMessage('CONTROLLER CONNECTED', candidate.id.slice(0, 30), 1.8);
    }
    pad.active = true;
    var menuOpen = !overlay.hidden;
    var dx = axis('horizontal');
    var dy = axis('vertical');

    if (menuOpen) {
      padHeld.left = false; padHeld.right = false; padHeld.down = false; padHeld.jump = false;
      /* Axis directions are edges too, so a held stick does not spin the menu. */
      var up = padEdge('up') || (dy < -0.5 && !pad.axisUp);
      var downEdge = padEdge('down') || (dy > 0.5 && !pad.axisDown);
      var leftEdge = padEdge('padLeft') || (dx < -0.5 && !pad.axisLeft);
      var rightEdge = padEdge('padRight') || (dx > 0.5 && !pad.axisRight);
      pad.axisUp = dy < -0.5; pad.axisDown = dy > 0.5;
      pad.axisLeft = dx < -0.5; pad.axisRight = dx > 0.5;
      if (up || leftEdge) moveFocus(-1);
      if (downEdge || rightEdge) moveFocus(1);
      if (padEdge('confirm')) { inputMode = 'pad'; clickFocused(); }
      if (padEdge('back')) { inputMode = 'pad'; menuBack(); }
    } else {
      padHeld.left = dx < -0.5 || padPressed(PAD_BUTTONS.padLeft);
      padHeld.right = dx > 0.5 || padPressed(PAD_BUTTONS.padRight);
      padHeld.down = dy > 0.5 || padPressed(PAD_BUTTONS.down);
      padHeld.jump = padPressed(PAD_BUTTONS.jump);
      if (padEdge('jump')) { edges.jump = true; inputMode = 'pad'; }
      if (padEdge('attack')) { edges.attack = true; inputMode = 'pad'; }
      if (padEdge('sub')) { edges.sub = true; inputMode = 'pad'; }
      if (padEdge('cycle')) { edges.next = true; inputMode = 'pad'; }
      if (padEdge('prev')) { edges.prev = true; inputMode = 'pad'; }
      if (padEdge('next')) { edges.next = true; inputMode = 'pad'; }
      if (padEdge('coffee')) { edges.coffee = true; inputMode = 'pad'; }
    }
    if (padEdge('pause') && G && (G.screen === 'playing' || G.screen === 'paused')) {
      inputMode = 'pad'; togglePause();
    }

    for (var b = 0; b < candidate.buttons.length; b++) {
      pad.previous[b] = padPressed(b);
    }
  }

  window.addEventListener('gamepadconnected', function () { pad.announced = false; });
  window.addEventListener('gamepaddisconnected', function (e) {
    if (e.gamepad && e.gamepad.index === pad.index) {
      pad.index = -1; pad.current = null; pad.announced = false;
      Object.keys(padHeld).forEach(function (key) { padHeld[key] = false; });
      announce('Controller disconnected');
      if (G && G.screen === 'playing') showMessage('CONTROLLER DISCONNECTED', 'Keyboard still works.', 1.6);
    }
  });

  function consume(name) { var v = !!edges[name]; edges[name] = false; return v; }

  function togglePause() {
    if (G.screen === 'playing') { G.screen = 'paused'; showOverlay('pause'); }
    else if (G.screen === 'paused') { G.screen = 'playing'; hideOverlay(); }
  }

  function handleEnter() {
    if (!G || G.screen === 'title') startRun(false);
    else if (G.screen === 'dead') restartFromCheckpoint();
    else if (G.screen === 'won') {
      if (G.mode === 'rush') startMode('rush');
      else if (G.mode === 'daily') startMode('daily');
      else startRun(false);
    }
  }

  /* ----------------------------------------------------------------- combat */

  function hasPerk(id) { return G && G.player && G.player.perks.indexOf(id) !== -1; }

  function applyPerk(id) {
    var p = G.player;
    var def = PERKS.filter(function (x) { return x.id === id; })[0] || PERKS[0];
    if (p.perks.indexOf(id) === -1) p.perks.push(id);
    if (id === 'open_work') {
      p.maxWill = Math.min(8, p.maxWill + 1);
      p.will = Math.min(p.maxWill, p.will + 2);
    }
    pop(p.x, p.y - 26, 'PERK: ' + def.name, def.color);
    showMessage('BUZZWORD ACQUIRED: ' + def.name, def.desc, 2.0);
    playSfx('level');
    announce('Perk acquired: ' + def.name);
  }

  function spawnPerkDraft(centerX) {
    var pool = PERKS.filter(function (pk) { return G.player.perks.indexOf(pk.id) === -1; });
    if (!pool.length) return;
    var group = G.nextDraftId++;
    var base = C.clamp(centerX - 110, 140, G.worldWidth - 360);
    for (var i = 0; i < Math.min(3, pool.length); i++) {
      var pickIdx = Math.floor(G.rng() * pool.length);
      var perk = pool.splice(pickIdx, 1)[0];
      G.pickups.push({ kind: 'perk_' + perk.id, x: base + i * 95, y: GROUND - 34, t: i, draftGroup: group });
    }
    showMessage('PICK A BUZZWORD PERK!', 'Choose 1 of 3 career upgrades before the exit.', 2.6);
  }

  function addClout(amount) {
    var p = G.player;
    var mult = (hasPerk('unpaid_ot') ? 2 : 1) * (G.dailyMod && G.dailyMod.id === 'vibe_econ' ? 1.5 : 1);
    p.clout += amount * mult;
    if (p.clout >= p.maxClout) {
      p.clout = 0;
      var pu = POWERUPS[Math.floor(G.rng() * POWERUPS.length)];
      grantPowerup(pu.id, true);
    }
  }

  function grantPowerup(id, overdrive) {
    var p = G.player;
    var def = POWERUPS.filter(function (x) { return x.id === id; })[0] || POWERUPS[0];
    if (id === 'darkmode') {
      p.shield = Math.max(p.shield, def.dur);
    } else if (id === 'overclock') {
      p.buffs.overclock = Math.max(p.buffs.overclock, def.dur);
      G.enemies.forEach(function (e) {
        if (!e.dead && Math.abs(e.x - G.cameraX - W / 2) < W / 2) { e.stun = 1.6; }
      });
      if (G.boss && !G.boss.dead) G.boss.stun = 1.4;
    } else if (id === 'bypass') {
      p.buffs.bypass = Math.max(p.buffs.bypass, def.dur);
      p.invuln = Math.max(p.invuln, 0.8);
    } else if (id === 'referral' || id === 'reference') {
      p.buffs[id] = Math.max(p.buffs[id], def.dur);
    }
    var prefix = overdrive ? 'CLOUT OVERDRIVE: ' : 'POWERUP: ';
    pop(p.x, p.y - 24, def.name, def.color);
    showMessage(prefix + def.name, def.hint, 1.7);
    playSfx('level');
    announce(def.name + ' active');
  }

  function damageEnemy(enemy, amount, source) {
    if (enemy.dead) return;
    var dmg = amount + (hasPerk('ai_inflate') && source !== 'shockwave' ? 2 : 0);
    var hasWhisperer = G.player.relics.indexOf('whisperer') !== -1;
    if (hasWhisperer && (enemy.type === 'filter' || enemy.type === 'aiscreener' || source === 'referral' || source === 'reference')) dmg *= 2;
    if (enemy.ghost && G.player.shield > 0) dmg *= 1.5;
    enemy.hp -= dmg;
    enemy.hitFlash = 0.14;
    enemy.knock = (enemy.x + enemy.w / 2 >= G.player.x + G.player.w / 2 ? 1 : -1) * (dmg >= 9 ? 140 : 75);
    freeze(HITSTOP.whip);
    pop(enemy.x + enemy.w / 2, enemy.y - 6, Math.round(dmg), enemy.color);
    if (source === 'whip') addClout(0.5);
    if (enemy.hp <= 0) {
      freeze(HITSTOP.kill);
      enemy.dead = true;
      logEvent('kill');
      var kudos = G.player.relics.indexOf('portfolio') !== -1 ? 13 : 10;
      if (G.dailyMod && G.dailyMod.id === 'ai_week') kudos *= 2;
      else if (G.dailyMod && G.dailyMod.id === 'layoff') kudos = Math.round(kudos * 1.25);
      addKudos(kudos);
      G.combo++;
      G.comboTimer = 2.5;
      G.maxCombo = Math.max(G.maxCombo, G.combo);
      if (G.combo > 1) pop(enemy.x + enemy.w / 2, enemy.y - 22, 'x' + G.combo + ' STYLE', '#d9a441');
      rumble(0.25, 45);
      burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, enemy.color, 10);
      G.player.xp += 8;
      addClout(1);
      if (enemy.type === 'cvgrifter') {
        G.griftersKilled++;
        if (G.griftersKilled >= 3) unlockBadge('NO_SCAM');
      }
      if (enemy.ambushId && G.ambushes[enemy.ambushId]) {
        G.ambushes[enemy.ambushId].left--;
        if (G.ambushes[enemy.ambushId].left <= 0) {
          delete G.ambushes[enemy.ambushId];
          addKudos(150);
          unlockBadge('BAIT_SURVIVOR');
          showMessage('GHOST JOB CLEARED!', '+150 Kudos! Free Powerup!', 2.0);
          var pu = POWERUPS[Math.floor(G.rng() * POWERUPS.length)];
          G.pickups.push({ kind: 'powerup_' + pu.id, x: enemy.x, y: GROUND - 26, t: 0 });
        }
      }
      if (hasPerk('reply_all') && source !== 'shockwave') {
        for (var ri = 0; ri < G.enemies.length; ri++) {
          var other = G.enemies[ri];
          if (!other.dead && Math.abs(other.x - enemy.x) < 130) damageEnemy(other, 4, 'shockwave');
        }
      }
      if (G.player.xp >= G.player.level * 34) {
        G.player.xp = 0; G.player.level = Math.min(99, G.player.level + 1);
        G.player.maxWill = Math.min(8, 6 + Math.floor(G.player.level / 2));
        G.player.will = Math.min(G.player.maxWill, G.player.will + 1);
        pop(G.player.x, G.player.y - 20, 'LEVEL ' + G.player.level, '#d9a441');
        playSfx('level');
      }
      beep(180, 0.08, 'square', 0.035);
      var dropChance = G.dailyMod && G.dailyMod.id === 'grifter_surge' ? 0.65 : 0.78;
      if (G.rng() > dropChance) {
        var remaining = RELIC_IDS.filter(function (id) { return G.player.relics.indexOf(id) === -1; });
        var roll = G.rng();
        var noCoffee = G.dailyMod && G.dailyMod.id === 'freeze_warn';
        var dropKind = roll > 0.72 && remaining.length && G.player.relics.length < 4
          ? remaining[Math.floor(G.rng() * remaining.length)]
          : (roll > 0.35 || noCoffee)
            ? 'powerup_' + POWERUPS[Math.floor(G.rng() * POWERUPS.length)].id
            : 'coffee';
        G.pickups.push({ kind: dropKind, x: enemy.x, y: enemy.y - 4, t: 0 });
      }
    }
  }

  function damageBoss(amount, source) {
    var b = G.boss;
    if (!b || b.dead) return;
    var dmg = amount;
    if (b.kind === 'panel0' && source !== 'referral') {
      dmg = Math.max(1, Math.floor(amount * 0.35));
      if (!G.message || G.messageTimer <= 0) showMessage('HARD SKILLS SHIELD', 'Grab REFERRAL BOOST for full damage.', 0.9);
      addClout(0.8);
    }
    if (b.kind === 'panel1' && !b.vulnerable) {
      if (!G.message || G.messageTimer <= 0) showMessage('CULTURE FIT: PARRY FIRST', '', 0.7);
      return;
    }
    if (b.kind === 'panel2' && G.player.still < 1) {
      if (!G.message || G.messageTimer <= 0) showMessage('SHOW HIGH-LEVEL VISION', '', 0.7);
      return;
    }
    b.hp -= dmg;
    b.hitFlash = 0.14;
    freeze(HITSTOP.boss);
    pop(b.x + b.w / 2, b.y - 8, Math.round(dmg), '#c43d52');
    if (b.hp <= 0) {
      b.dead = true;
      freeze(HITSTOP.bossKill);
      addKudos(1000);
      logEvent('boss');
      burst(b.x + b.w / 2, b.y + b.h / 2, '#c43d52', 20);
      beep(90, 0.5, 'sawtooth', 0.06);
      rumble(1, 180);
      if (G.mode === 'rush') {
        G.rushIndex++;
        if (G.rushIndex >= G.rushQueue.length) finishRun('rush');
        else {
          var wait = 1.4;
          G.pops.push({ x: b.x, y: b.y - 30, text: '', color: '', life: wait,
            onEnd: function () { spawnBoss(G.rushQueue[G.rushIndex]); } });
        }
      } else if (b.kind.indexOf('panel') === 0) {
        var delay = 1.2;
        G.pops.push({ x: b.x, y: b.y - 30, text: '', color: '', life: delay, onEnd: nextPanelBoss });
      } else if (b.kind === 'dracula') {
        if (G.mode === 'classic' && G.difficulty === 2) beginInternship();
        else finishRun('final_rejection');
      } else {
        G.boss = null;
        showMessage('ROOM CLEARED', 'Proceed to the exit.', 2);
        if (G.stage < 4) spawnPerkDraft(b.x);
      }
    }
  }

  function hurtPlayer(amount, ghost, fromX) {
    var p = G.player;
    if (p.invuln > 0 || G.screen !== 'playing') return;
    var dmg = ghost && p.shield > 0 ? 1 : amount;
    p.will -= dmg;
    p.invuln = 0.9;
    if (typeof fromX === 'number') {
      p.vx = (p.x + p.w / 2 >= fromX ? 1 : -1) * 175;
      p.vy = Math.min(p.vy, -110);
      p.onGround = false;
    }
    freeze(HITSTOP.hurt);
    G.shake = settings.reducedMotion ? 0 : 7;
    pop(p.x, p.y - 16, '-' + dmg + ' WILL', '#ff7591');
    beep(140, 0.18, 'sawtooth', 0.05);
    rumble(0.8, 120);
    if (ghost) {
      logEvent('ghostHit'); G.lastGhostAt = G.elapsedMs; G.streak = 0; G.combo = 0;
      G.ghostHits++;
      if (G.ghostHits >= 5) unlockBadge('GHOSTED');
    }
    if (p.will <= 0) { p.will = 0; die(); }
  }

  function breakProp(prop) {
    if (prop.broken) return;
    prop.broken = true;
    playSfx('prop');
    burst(prop.x + prop.w / 2, prop.y + prop.h / 2, '#d9a441', 7);
    var roll = G.rng();
    var noCoffee = G.dailyMod && G.dailyMod.id === 'freeze_warn';
    var kind = roll > 0.82 && !noCoffee ? 'coffee'
      : roll > 0.45 ? 'powerup_' + POWERUPS[Math.floor(G.rng() * POWERUPS.length)].id
        : roll > 0.2 ? 'clout_orb' : 'kudos_gem';
    G.pickups.push({ kind: kind, x: prop.x, y: prop.y + 4, t: 0 });
  }

  function attack() {
    var p = G.player;
    if (p.attackCd > 0 || p.interrupt > 0) return;
    p.attack = 0.18; p.attackCd = hasPerk('quiet') ? 0.24 : 0.32;
    p.parryAt = G.elapsedMs;
    p.hitIds = Object.create(null);
    var whipDmg = 5 + Math.min(5, Math.floor((p.level - 1) / 2)) + (hasPerk('ai_inflate') ? 2 : 0);
    var reach = p.dir > 0 ? p.x + p.w : p.x - 44;
    var box = { x: reach, y: p.y + (p.crouching ? 2 : 6), w: 44, h: 24 };
    G.enemies.forEach(function (e) {
      if (!e.dead && overlap(box, e) && !p.hitIds[e.id]) {
        p.hitIds[e.id] = true; damageEnemy(e, whipDmg, 'whip');
      }
    });
    for (var pr = 0; pr < G.props.length; pr++) {
      if (!G.props[pr].broken && overlap(box, G.props[pr])) breakProp(G.props[pr]);
    }
    for (var si = G.shots.length - 1; si >= 0; si--) {
      var sh = G.shots[si];
      if (!sh.friendly && !sh.ghost && sh.kind !== 'saw' && sh.kind !== 'highwave' && overlap(box, sh)) {
        G.shots.splice(si, 1);
        addKudos(5);
        addClout(1);
        pop(sh.x, sh.y - 8, 'DEFLECT', '#6fd6d2');
        burst(sh.x, sh.y, '#6fd6d2', 5);
        playSfx('deflect');
      }
    }
    for (var ni = 0; ni < G.npcs.length; ni++) {
      var npc = G.npcs[ni];
      if (overlap(box, npc) && npc.quipTimer <= 0) {
        npc.quip = 'I am on your side, Candidate.'; npc.quipTimer = 5;
      }
    }
    if (G.boss && !G.boss.dead && overlap(box, G.boss)) damageBoss(whipDmg, 'whip');
    if (G.internal && !G.internal.dead && overlap(box, G.internal)) {
      G.internal.stun = 3; pop(G.internal.x, G.internal.y - 10, 'WAIT YOUR TURN', '#d9a441');
    }
    if (G.boss && G.boss.kind === 'panel1' && G.boss.tell &&
        G.boss.tell.label === 'CULTURE FIT — PARRY (B / J)' && G.elapsedMs - p.parryAt < 350) {
      G.boss.vulnerable = true; G.boss.stun = 2.2; G.boss.lunge = 0;
      G.boss.tell = null; G.boss.cool = 2.6;
      freeze(HITSTOP.parry);
      burst(G.boss.x + G.boss.w / 2, G.boss.y, '#d9a441', 12);
      playSfx('parry');
      showMessage('PARRY!', 'Culture fit achieved.', 1.2);
    }
    beep(320, 0.05, 'square', 0.025);
  }

  /* Unlimited main firing (low base damage; boosted by temporary powerups). */
  function useSub() {
    var p = G.player;
    if (p.shootCd > 0 || p.interrupt > 0) return;
    p.shootCd = p.buffs.overclock > 0 ? 0.13 : 0.24;
    rumble(0.2, 35);
    var sy = p.y + (p.crouching ? 4 : 11);
    var bonus = hasPerk('ai_inflate') ? 2 : 0;
    var kind = p.buffs.referral > 0 ? 'referral' : p.buffs.reference > 0 ? 'reference' : 'cover';
    var spd = kind === 'referral' ? 540 : kind === 'reference' ? 320 : 420;
    var vy = kind === 'reference' ? -25 : 0;
    var dmg = (kind === 'referral' ? 9 : kind === 'reference' ? 6 : 3) + bonus;
    spawnShot(kind, p.x + p.dir * 18, sy, p.dir * spd, vy, dmg);
    if (hasPerk('synergy')) {
      spawnShot(kind, p.x + p.dir * 18, sy - 6, p.dir * spd, vy - 55, dmg);
    }
    beep(520, 0.06, 'triangle', 0.03);
  }

  function drinkCoffee() {
    var p = G.player;
    if (p.coffee <= 0 || p.will >= p.maxWill) return;
    p.coffee--; p.will = Math.min(p.maxWill, p.will + 2);
    G.coffeeUsed = true;
    pop(p.x, p.y - 22, '+2 WILL', '#d9a441');
    beep(720, 0.12, 'sine', 0.05);
    rumble(0.2, 50);
  }

  function cycleWeapon() {}

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /* ------------------------------------------------------------------ update */

  function updatePlatforms(dt) {
    for (var i = 0; i < G.platforms.length; i++) {
      var pl = G.platforms[i];
      if (pl.kind === 'ghost') {
        pl.phase = ((pl.phase || 0) + dt) % 5.8;
        pl.solid = pl.phase < 4.4;
      } else if (pl.kind === 'crumble') {
        if (pl.crumble > 0) {
          pl.crumble -= dt;
          if (pl.crumble <= 0) { pl.crumble = -2.2; pl.solid = false; burst(pl.x + pl.w / 2, pl.y + 6, '#ffd070', 6); }
        } else if (pl.crumble < 0) {
          pl.crumble += dt;
          if (pl.crumble >= 0) { pl.crumble = 0; pl.solid = true; }
        } else {
          pl.solid = true;
        }
      } else {
        pl.solid = true;
      }
    }
  }

  function updateHazards(dt) {
    var p = G.player;
    p.spotlightSlow = false;
    for (var i = 0; i < G.hazards.length; i++) {
      var h = G.hazards[i];
      if (h.kind === 'laser') {
        var cycle = (G.time + h.offset) % h.period;
        h.warn = cycle > h.period - 1.6 && cycle <= h.period - 1.0;
        h.active = cycle > h.period - 1.0;
        if (h.active && p.buffs.bypass <= 0 && overlap(p, h)) hurtPlayer(1, false, h.x + h.w / 2);
      } else if (h.kind === 'fog') {
        if (overlap(p, h) && p.shield <= 0) {
          h.tick += dt;
          if (h.tick >= 1.1) { h.tick = 0; hurtPlayer(1, true); }
        } else h.tick = 0.5;
      } else if (h.kind === 'spotlight') {
        h.x = h.originX + Math.sin(G.time * 1.4 + h.t) * h.range;
        if (overlap(p, h) && p.shield <= 0) p.spotlightSlow = true;
      }
    }
  }

  function updateNpcs(dt) {
    var p = G.player;
    for (var i = 0; i < G.npcs.length; i++) {
      var n = G.npcs[i];
      if (n.quipTimer > 0) n.quipTimer = Math.max(0, n.quipTimer - dt);
      if (!n.greeted && Math.abs((p.x + p.w / 2) - (n.x + n.w / 2)) < 56 && Math.abs(p.y - n.y) < 60) {
        n.greeted = true;
        n.quip = n.remark || 'Watch out for the CV-writer bots!';
        n.quipTimer = 6;
        showMessage('FRIENDLY RECRUITER', n.tip, 3.2);
        addKudos(25);
        if (n.boon === 'coffee') { p.coffee = Math.min(9, p.coffee + 1); pop(n.x, n.y - 26, '+1 COFFEE', '#d9a441'); }
        else { addClout(4); pop(n.x, n.y - 26, '+4 CLOUT', '#6fd6d2'); }
        playSfx('npc');
      }
    }
  }

  function update(dt) {
    if (!G || G.screen !== 'playing') return;
    if (G.epilogue) { updateInternship(dt); return; }
    G.time += dt;
    G.elapsedMs += dt * 1000;
    /* Impact freeze: the clock runs, but the simulation holds for a moment. */
    if (G.hitStop > 0) { G.hitStop = Math.max(0, G.hitStop - dt); return; }
    G.shake = Math.max(0, G.shake - dt * 30);
    G.messageTimer -= dt;
    if (G.messageTimer <= 0) G.message = null;

    var p = G.player;
    p.invuln = Math.max(0, p.invuln - dt);
    p.attack = Math.max(0, p.attack - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.buffs.referral = Math.max(0, p.buffs.referral - dt);
    p.buffs.reference = Math.max(0, p.buffs.reference - dt);
    p.buffs.overclock = Math.max(0, p.buffs.overclock - dt);
    p.buffs.bypass = Math.max(0, p.buffs.bypass - dt);
    p.interrupt = Math.max(0, p.interrupt - dt);
    p.dropThrough = Math.max(0, p.dropThrough - dt);
    p.anim += dt;
    p.cloutTimer += dt;
    if (p.cloutTimer >= 3) { p.cloutTimer -= 3; addClout(1); }

    updatePlatforms(dt);
    updateHazards(dt);
    updateNpcs(dt);

    if (consume('coffee')) drinkCoffee();
    if (consume('attack')) attack();
    if (G.epilogue || G.screen !== 'playing') return;
    if (consume('sub') || held('sub')) useSub();

    var leftHeld = held('left'), rightHeld = held('right'), downHeld = held('down');
    var wantCrouch = downHeld && p.onGround && p.attack <= 0;
    var targetH = wantCrouch ? 22 : 38;
    if (p.h !== targetH) { p.y += p.h - targetH; p.h = targetH; }
    p.crouching = wantCrouch;

    var moving = leftHeld || rightHeld;
    p.still = moving ? 0 : p.still + dt;
    var speed = (p.buffs.bypass > 0 ? 286 : p.shield > 0 ? 205 : 226) * (p.spotlightSlow ? 0.75 : 1) * (p.crouching ? 0.45 : 1);
    if (leftHeld && !rightHeld) { p.vx = Math.max(p.vx - (p.onGround ? 2000 : 1100) * dt, -speed); p.dir = -1; }
    else if (rightHeld && !leftHeld) { p.vx = Math.min(p.vx + (p.onGround ? 2000 : 1100) * dt, speed); p.dir = 1; }
    else p.vx *= Math.pow(0.0009, dt);
    p.x = C.clamp(p.x + p.vx * dt, 0, G.worldWidth - p.w);

    if (p.onGround) p.coyote = COYOTE; else p.coyote = Math.max(0, p.coyote - dt);
    var jumpPressed = consume('jump');
    if (jumpPressed && downHeld && p.onGround && p.y + p.h < GROUND - 4) {
      p.dropThrough = 0.24; p.onGround = false; p.y += 4; p.coyote = 0; p.jumpBuffer = 0;
    } else if (jumpPressed) {
      p.jumpBuffer = JUMP_BUFFER;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -540; p.onGround = false; p.coyote = 0; p.jumpBuffer = 0;
      beep(400, 0.07, 'triangle', 0.03);
    }
    if (!held('jump') && p.vy < -220) p.vy = Math.max(p.vy * 0.65, -220);
    p.vy = Math.min(760, p.vy + 1600 * dt);
    var prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;
    var standingPlat = null;
    for (var i = 0; i < G.platforms.length; i++) {
      var plat = G.platforms[i];
      if (plat.solid === false) continue;
      if (p.dropThrough > 0 && plat.y < GROUND - 20) continue;
      if (p.vy >= 0 && prevBottom <= plat.y + 6 && p.y + p.h >= plat.y &&
          p.x + p.w > plat.x && p.x < plat.x + plat.w) {
        p.y = plat.y - p.h; p.vy = 0; p.onGround = true;
        standingPlat = plat;
      }
    }
    if (standingPlat) {
      if (standingPlat.kind === 'crumble' && standingPlat.crumble === 0) standingPlat.crumble = 0.65;
      if (standingPlat.kind === 'conveyor') p.x = C.clamp(p.x + (standingPlat.dir || -1) * 72 * dt, 0, G.worldWidth - p.w);
      if (standingPlat.kind !== 'ghost' && standingPlat.kind !== 'crumble' && !inPitRange(p.x, 12)) {
        p.safeX = p.x; p.safeY = p.y;
      }
    }
    if (p.y > H + 30) {
      if (G.pits.length > 0 && p.will > 2) {
        hurtPlayer(2, false);
        p.x = p.safeX; p.y = p.safeY; p.vx = 0; p.vy = 0; p.invuln = 1.4;
        pop(p.x, p.y - 20, 'LAYOFF PIT -2 WILL', '#ff7591');
      } else {
        p.will = 0; die();
      }
    }

    G.cameraX = C.clamp(p.x - W * 0.42, 0, Math.max(0, G.worldWidth - W));
    G.streak = Math.floor(Math.max(0, G.elapsedMs - G.lastGhostAt) / 1000);
    G.bestStreak = Math.max(G.bestStreak, G.streak);
    if (G.comboTimer > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) G.combo = 0;
    }
    if (G.mode !== 'rush' && G.checkpointIndex < G.checkpoints.length && p.x >= G.checkpoints[G.checkpointIndex]) {
      G.checkpointX = G.checkpoints[G.checkpointIndex];
      G.checkpointIndex++;
      showMessage('CHECKPOINT — RE-SUBMIT', 'Progress saved.', 1.6);
      pop(p.x, p.y - 30, 'CHECKPOINT', '#6fd6d2');
      rumble(0.4, 70);
      writeSave();
    }

    updateEnemies(dt);
    updateShots(dt);
    if (G.epilogue || G.screen !== 'playing') return;
    updatePickups(dt);
    updateBoss(dt);
    updateWaves(dt);
    updateParticles(dt);

    if (G.mode !== 'rush' && p.x >= G.worldWidth - 110 && !G.boss &&
        !(STAGES[G.stage].boss === 'waves' && !G.wavesDone)) {
      advanceStage();
    }
  }

  function beginInternship() {
    G.epilogue = { paid: {}, debt: 0, t: 0 };
    G.boss = null; G.enemies = []; G.shots = []; G.hazards = [];
    G.particles = []; G.pops = []; G.message = null;
    G.worldWidth = 1860; G.cameraX = 0;
    var p = G.player;
    p.h = 38; p.x = 72; p.y = GROUND - p.h; p.vx = 0; p.vy = 0;
    p.onGround = true; p.crouching = false; p.attack = 0;
    showMessage('WELCOME, UNPAID INTERN', 'Collect your uniform, training and badge. Press J / X near each station.', 6);
    announce('Internship epilogue. Visit all three stations using the attack button.');
  }

  function updateInternship(dt) {
    var ep = G.epilogue, p = G.player;
    ep.t += dt; G.time += dt;
    G.messageTimer -= dt;
    if (G.messageTimer <= 0) G.message = null;
    var dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (dir) p.dir = dir;
    p.vx = dir * 226;
    p.x = C.clamp(p.x + p.vx * dt, 0, G.worldWidth - p.w);
    if (consume('jump') && p.onGround) { p.vy = -540; p.onGround = false; }
    p.vy += 1600 * dt; p.y += p.vy * dt;
    if (p.y + p.h >= GROUND) { p.y = GROUND - p.h; p.vy = 0; p.onGround = true; }
    p.anim += dt;
    if (consume('attack') || consume('sub')) {
      for (var i = 0; i < INTERN_STATIONS.length; i++) {
        var station = INTERN_STATIONS[i];
        if (!ep.paid[station.id] && Math.abs(p.x + p.w / 2 - station.x) < 75) {
          ep.paid[station.id] = true; ep.debt += station.cost;
          showMessage(station.name.toUpperCase() + ' PURCHASED', '£' + station.cost + ' added to your internship bill.', 5);
          beep(440, 0.15, 'triangle', 0.04);
          break;
        }
      }
    }
    G.cameraX = C.clamp(p.x - W * 0.42, 0, G.worldWidth - W);
    if (Object.keys(ep.paid).length === INTERN_STATIONS.length && p.x >= 1760) {
      finishRun('intern');
    }
  }

  function updateEnemies(dt) {
    var p = G.player;
    for (var i = G.enemies.length - 1; i >= 0; i--) {
      var e = G.enemies[i];
      if (e.dead) { G.enemies.splice(i, 1); continue; }
      if (Math.abs(e.x - p.x) > W * 0.85) continue;
      e.t += dt; e.cool -= dt; e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.stun = Math.max(0, e.stun - dt);
      if (e.knock) {
        e.x = C.clamp(e.x + e.knock * dt, 0, G.worldWidth - e.w);
        e.knock *= Math.pow(0.015, dt);
        if (Math.abs(e.knock) < 4) e.knock = 0;
      }
      if (e.stun <= 0) {
        if (e.ghost) {
          e.x += Math.sin(e.t * 1.4) * e.speed * dt;
          e.y = e.baseY + Math.sin(e.t * 2.2) * 26;
        } else if (e.type === 'aiscreener') {
          e.x += Math.sin(e.t * 1.2) * e.speed * dt;
          e.y = e.baseY + Math.sin(e.t * 3.1) * 10;
        } else {
          e.x += e.dir * e.speed * dt;
          if (e.x < 20 || e.x > G.worldWidth - 60 || (e.x > 0 && blockedAhead(e)) ||
              (e.y + e.h >= GROUND - 4 && inPitRange(e.x + (e.dir > 0 ? e.w + 8 : -8), 4))) {
            e.dir *= -1;
          }
        }
      }
      if (e.cool <= 0 && Math.abs(e.x - p.x) < 420) {
        e.cool = e.type === 'filter' ? 2.6 : e.type === 'aiscreener' ? 2.2 : e.type === 'cvgrifter' ? 2.9 : e.type === 'ghost' ? 3.2 : 3.6;
        var dx = p.x - e.x;
        var dy = (p.y + p.h / 2) - (e.y + e.h / 2);
        var len = Math.max(1, Math.hypot(dx, dy));
        if (e.type === 'filter' || e.type === 'aiscreener') spawnShot('reject', e.x, e.y + 8, dx / len * 210, dy / len * 210, 1);
        else if (e.type === 'cvgrifter') spawnShot('spam', e.x, e.y + 10, (dx >= 0 ? 1 : -1) * 195, 0, 1);
        else if (e.type === 'micromanager') spawnShot('sheet', e.x, e.y + 8, dx / len * 180, dy / len * 180 - 90, 1);
        else if (e.type === 'ghost') spawnShot('ghostmail', e.x, e.y + 10, dx / len * 150, 0, 1, true);
      }
      if (overlap(p, e)) hurtPlayer(e.dmg, e.ghost, e.x + e.w / 2);
    }
  }

  function blockedAhead(e) {
    var probe = e.x + (e.dir > 0 ? e.w + 4 : -4);
    for (var i = 0; i < G.platforms.length; i++) {
      var pl = G.platforms[i];
      if (pl.y < GROUND - 20 && probe > pl.x && probe < pl.x + pl.w && e.y + e.h > pl.y && e.y < pl.y + pl.h) return true;
    }
    return false;
  }

  function shotDamage(kind) {
    if (kind === 'referral') return 9;
    if (kind === 'reference') return 6;
    return 3;
  }

  function updateShots(dt) {
    var p = G.player;
    for (var i = G.shots.length - 1; i >= 0; i--) {
      var s = G.shots[i];
      if (s.kind === 'reference') {
        var target = null;
        var best = 900;
        for (var k = 0; k < G.enemies.length; k++) {
          var candidate = G.enemies[k];
          if (candidate.dead) continue;
          var distance = Math.hypot(candidate.x - s.x, candidate.y - s.y);
          if (distance < best) { best = distance; target = candidate; }
        }
        if (G.boss && !G.boss.dead) {
          var bossDistance = Math.hypot(G.boss.x - s.x, G.boss.y - s.y);
          if (bossDistance < best) { best = bossDistance; target = G.boss; }
        }
        if (target && best > 4) {
          var tx = target.x + target.w / 2 - s.x;
          var ty = target.y + target.h / 2 - s.y;
          var tl = Math.max(1, Math.hypot(tx, ty));
          var steer = Math.min(1, dt * 7);
          s.vx += (tx / tl * 420 - s.vx) * steer;
          s.vy += (ty / tl * 420 - s.vy) * steer;
        }
      }
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.kind === 'sheet') s.vy += 260 * dt;
      var remove = s.life <= 0 || s.x < G.cameraX - 60 || s.x > G.cameraX + W + 60 || s.y > H + 40;
      if (!remove && s.friendly) {
        var dmg = s.damage || shotDamage(s.kind);
        for (var j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j];
          if (!e.dead && overlap(s, e)) {
            damageEnemy(e, dmg, s.kind);
            if (s.pierce > 0) { s.pierce--; s.x = e.x + (s.vx > 0 ? e.w : -s.w); }
            else remove = true;
            break;
          }
        }
        if (!remove) {
          for (var pr = 0; pr < G.props.length; pr++) {
            if (!G.props[pr].broken && overlap(s, G.props[pr])) { breakProp(G.props[pr]); break; }
          }
        }
        if (!remove && G.boss && !G.boss.dead && overlap(s, G.boss)) {
          damageBoss(dmg, s.kind);
          if (G.epilogue || G.screen !== 'playing') return;
          remove = true;
        }
        if (!remove && G.internal && !G.internal.dead && overlap(s, G.internal)) {
          G.internal.stun = 3; remove = true;
        }
      } else if (!remove && overlap(s, p)) {
        hurtPlayer(s.damage, s.ghost, s.x);
        remove = true;
      }
      if (remove) G.shots.splice(i, 1);
    }
  }

  function updatePickups(dt) {
    var p = G.player;
    for (var i = G.pickups.length - 1; i >= 0; i--) {
      var item = G.pickups[i];
      item.t += dt;
      if (overlap(p, { x: item.x, y: item.y, w: 18, h: 18 })) {
        if (item.kind === 'coffee') {
          p.coffee = Math.min(9, p.coffee + 1);
          pop(item.x, item.y, 'COFFEE', '#d9a441');
        } else if (item.kind === 'clout_orb') {
          addClout(2);
          pop(item.x, item.y, '+2 CLOUT', '#6fd6d2');
        } else if (item.kind === 'kudos_gem') {
          addKudos(25);
          pop(item.x, item.y, '+25 KUDOS', '#d9a441');
        } else if (item.kind.indexOf('powerup_') === 0) {
          grantPowerup(item.kind.slice(8), false);
        } else {
          if (p.relics.indexOf(item.kind) === -1) p.relics.push(item.kind);
          pop(item.x, item.y, RELIC_NAMES[item.kind] || item.kind, '#6fd6d2');
          announce('Relic acquired: ' + (RELIC_NAMES[item.kind] || item.kind));
        }
        beep(880, 0.16, 'sine', 0.05);
        G.pickups.splice(i, 1);
      }
    }
  }

  function updateBoss(dt) {
    var b = G.boss;
    var p = G.player;
    var stageBoss = STAGES[G.stage].boss;
    if (!b && !G.bossTriggered && stageBoss !== 'waves' && p.x > G.worldWidth - 1000) spawnBoss(stageBoss);

    if (G.internal) {
      var it = G.internal;
      it.stun = Math.max(0, it.stun - dt);
      if (it.stun <= 0) {
        it.x += 52 * dt;
        if (b && !b.dead && it.x > b.x - 30) {
          b.hp = 0; b.dead = true;
          showMessage('WE WENT WITH SOMEONE INTERNAL', '', 3);
          finishRun('internal');
          return;
        }
      }
      if (overlap(p, it)) hurtPlayer(1, false, it.x);
    }

    if (!b || b.dead) return;
    b.t += dt; b.cool -= dt * difficulty().attackRate; b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.dialogue) {
      b.dialogue.age += dt;
      if (b.dialogue.age >= b.dialogue.life) b.dialogue = null;
    }
    if (b.t - (b.spokeAt || 0) >= 13 && !b.dialogue) bossSpeaks(b, (b.lineIndex || 0) + 1);
    b.stun = Math.max(0, b.stun - dt);
    if (b.lunge > 0) {
      b.lunge = Math.max(0, b.lunge - dt);
      var arenaMin = Math.max(120, G.worldWidth - 1020);
      b.x = C.clamp(b.x + (b.lungeDir || -1) * 320 * dt, arenaMin, G.worldWidth - b.w - 40);
    }
    if (b.kind === 'panel1') b.vulnerable = b.stun > 0;

    /* Every attack telegraphs first. The action fires when the bar empties,
     * so patterns are learnable rather than guesses. */
    if (b.tell) {
      b.tell.left -= dt;
      if (b.tell.left <= 0) {
        var action = b.tell.action;
        b.tell = null;
        if (action) action();
      }
    }

    if (b.kind === 'panel3' && b.t > 4 && b.cool <= 0 && !b.tell) {
      setTell(b, 'QUESTION — INTERRUPTION', 0.8, '#d9a441', function () {
        b.cool = 5.4; p.interrupt = 1.4;
        showMessage('CAN YOU TELL ME ABOUT YOURSELF?', 'The interruption begins.', 1.6);
        beep(250, 0.2, 'square', 0.04);
      });
      return;
    }
    if (b.stun > 0) {
      if (b.tell) { b.tell = null; b.cool = Math.max(b.cool, 0.8); }
      return;
    }

    if (b.kind === 'panel1' && b.cool <= 0 && !b.tell) {
      setTell(b, 'CULTURE FIT — PARRY (B / J)', 0.7, '#d9a441', function () {
        b.cool = 3.2; b.lunge = 0.48;
        b.lungeDir = p.x < b.x ? -1 : 1;
        pop(b.x, b.y - 16, 'CULTURE FIT CHECK', '#d9a441');
      });
    }

    if (b.cool <= 0 && !b.tell) {
      b.phase++;
      var dracPhase2 = b.kind === 'dracula' && (b.hp <= b.maxHp * 0.5 || b.t > 12);
      var label = b.kind === 'wraith' ? (b.phase % 3 === 0 ? 'READ RECEIPT — TELEPORT' : 'GHOSTING — DODGE')
        : b.kind === 'dracula' ? (dracPhase2 ? 'PHASE 2 — DUCK' : 'REJECTION — DODGE')
          : b.kind === 'shredder' ? (b.phase % 2 === 0 ? 'PAPER JAM — JUMP SAW' : 'SHRED — DODGE')
            : 'PANEL QUESTION — DODGE';
      setTell(b, label, b.kind === 'dracula' ? 0.58 : 0.48, '#ff7591', function () {
        b.cool = b.kind === 'dracula' ? 1.55 : 2.1;
        var dx = p.x - b.x, dy = (p.y + p.h / 2) - (b.y + 30);
        var len = Math.max(1, Math.hypot(dx, dy));
        if (b.kind === 'shredder') {
          if (b.phase % 2 === 0) {
            spawnShot('saw', b.x, GROUND - 22, (p.x < b.x ? -1 : 1) * 280, 0, 1);
          } else {
            spawnShot('paper', b.x + 20, b.y + 24, dx / len * 240, dy / len * 240, 1);
            spawnShot('paper', b.x + 20, b.y + 24, -220, -90, 1);
          }
        } else if (b.kind === 'dracula') {
          if (dracPhase2) {
            var dir = p.x < b.x ? -1 : 1;
            spawnShot('highwave', b.x + 10, GROUND - 37, dir * 320, 0, 1);
            spawnShot('paper', b.x + 20, b.y + 10, dir * 240, -110, 1);
          } else {
            spawnShot('paper', b.x + 20, b.y + 24, dx / len * 250, dy / len * 250, 1);
          }
        } else if (b.kind === 'wraith') {
          if (b.phase % 3 === 0) {
            var arenaMin = Math.max(140, G.worldWidth - 960);
            b.x = b.x > G.worldWidth - 520 ? arenaMin + 40 : G.worldWidth - 220;
            burst(b.x + b.w / 2, b.y + b.h / 2, '#c58cff', 10);
          }
          spawnShot('ghostmail', b.x + 20, b.y + 30, (p.x < b.x ? -1 : 1) * 210, 0, 1, true);
          if (b.t > 9 && G.enemies.length < 4) spawnEnemy('ghost', b.x - 60, GROUND - 80);
        } else {
          spawnShot(b.kind === 'panel0' ? 'bracket' : b.kind === 'panel2' ? 'vision' : 'paper',
            b.x + 20, b.y + 24, dx / len * 230, dy / len * 230, 1);
        }
      });
    }
    if (overlap(p, b)) hurtPlayer(1, b.kind === 'wraith' || b.kind === 'dracula', b.x + b.w / 2);
  }

  function updateWaves(dt) {
    if (STAGES[G.stage].boss !== 'waves' || G.wavesDone) return;
    if (G.wave === 0 && G.player.x < G.worldWidth - 1150) return;
    if (G.enemies.length === 0) {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) {
        if (G.wave >= 6) {
          G.wavesDone = true;
          G.wave = 7;
          if (!G.coffeeUsed) G.secretPath = true;
          logEvent('stage'); addKudos(500);
          showMessage('TAKE-HOME COMPLETE', 'The role has been filled. Apply again.', 2.4);
          return;
        }
        G.wave++;
        var subtitle = ASSIGNMENT_TITLES[G.wave - 1] || 'Due in 12 hours. No payment.';
        showMessage('ASSIGNMENT ' + G.wave + ' / 6', subtitle, 2.0);
        var count = G.wave >= 5 ? 4 : 3;
        var base = Math.max(G.cameraX + 460, G.worldWidth - 760);
        for (var i = 0; i < count; i++) {
          var kind = G.wave >= 4 && i === 3 ? 'micromanager'
            : i === 2 ? (G.wave % 2 === 0 ? 'aiscreener' : 'filter')
              : (G.wave >= 3 && i === 1 ? 'micromanager' : 'intern');
          spawnEnemy(kind, Math.min(G.worldWidth - 140, base + i * 95), GROUND - 44);
        }
        G.waveTimer = 1.6;
      }
    } else G.waveTimer = 1.6;
  }

  function updateParticles(dt) {
    for (var i = G.particles.length - 1; i >= 0; i--) {
      var q = G.particles[i];
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 620 * dt;
      if (q.life <= 0) G.particles.splice(i, 1);
    }
    for (var j = G.pops.length - 1; j >= 0; j--) {
      var po = G.pops[j];
      po.life -= dt; po.y -= 26 * dt;
      if (po.life <= 0) {
        if (typeof po.onEnd === 'function') po.onEnd();
        G.pops.splice(j, 1);
      }
    }
  }

  function advanceStage() {
    logEvent('stage'); addKudos(500);
    if (G.stage >= STAGES.length - 1) { finishRun(G.ending || 'offer'); return; }
    G.checkpointX = 72;
    loadStage(G.stage + 1);
    beep(520, 0.22, 'triangle', 0.05);
  }

  function die() {
    if (G.screen === 'dead') return;
    logEvent('death'); G.deaths++; G.result = buildResult(false);
    G.screen = 'dead'; G.deathTimer = 0;
    beep(80, 0.7, 'sawtooth', 0.06);
    rumble(1, 260);
    announce('Added to talent pool. Application rejected.');
    showOverlay('dead');
  }

  function finishRun(ending) {
    if (G.screen === 'won') return;
    G.ending = ending;
    G.result = buildResult(true);
    if (G.mode === 'classic') advanceDifficulty();
    G.screen = 'won';
    clearSave();
    beep(660, 0.4, 'triangle', 0.06);
    rumble(0.6, 200);
    announce('Run complete. ' + ending);
    showOverlay('won');
  }

  function buildResult(won) {
    var run = {
      board: G.board,
      mode: G.mode,
      difficulty: G.difficulty,
      seed: G.seed,
      day: G.day,
      durationMs: Math.max(30000, Math.round(G.elapsedMs)),
      events: G.events.slice(0, C.LIMITS.events),
      version: C.VERSION
    };
    var computed = C.computeRun(run) || { score: 0, kills: 0, stages: 0, streakSeconds: 0, bosses: 0, maxCombo: 0 };
    run.checksum = C.fnv1a(C.canonicalRun(run));
    run.name = settings.name;
    run.token = '';
    return {
      won: won, ending: G.ending || 'rejected',
      timeMs: Math.round(G.elapsedMs), kudos: G.kudos,
      deaths: G.deaths, secret: G.secretPath && !G.coffeeUsed,
      computed: computed, run: run
    };
  }

  function restartFromCheckpoint() {
    var p = G.player;
    p.will = p.maxWill; p.clout = 3; p.invuln = 1.2; p.shield = 0; p.interrupt = 0;
    p.shootCd = 0; p.buffs = { referral: 0, reference: 0, overclock: 0, bypass: 0 };
    G.screen = 'playing';
    G.events = []; G.elapsedMs = 0; G.lastGhostAt = 0; G.streak = 0;
    G.combo = 0; G.maxCombo = 0; G.comboTimer = 0;
    if (G.mode === 'rush') loadRushStage();
    else loadStage(G.stage);
    showMessage('CHECKPOINT RETRY', 'Resuming from re-submission point.', 2);
    hideOverlay();
  }

  /* ----------------------------------------------------------------- render */

  function render() {
    if (!G) { drawTitleBackdrop(); return; }
    if (G.epilogue) { drawInternship(); return; }
    var pal = PALETTES[G.stage];
    var sx = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    var sy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    drawBackground(pal);
    ctx.translate(-Math.round(G.cameraX), 0);
    drawNoticeboards(pal);
    drawPlatforms(pal);
    drawHazards();
    drawProps();
    drawNpcs();
    drawPickups();
    drawEnemies();
    drawInternal();
    drawBoss(pal);
    drawPlayer(pal);
    drawShots();
    drawParticles();
    drawPops();
    ctx.restore();
    drawHud(pal);
    drawBossDialogue();
    if (G.message) drawMessage();
    if (G.screen === 'dead' && overlay.hidden) drawDeathVeil();
  }

  function drawInternship() {
    var ep = G.epilogue, p = G.player;
    drawBackground(PALETTES[3]);
    ctx.save(); ctx.translate(-Math.round(G.cameraX), 0);
    /* The office has three payment desks and an exit at the far end. */
    for (var col = 0; col < G.worldWidth; col += 120) {
      ctx.fillStyle = 'rgba(217,164,65,.12)'; ctx.fillRect(col, 145, 5, GROUND - 145);
    }
    ctx.fillStyle = '#55401d'; ctx.fillRect(0, GROUND, G.worldWidth, H - GROUND);
    ctx.fillStyle = '#c49a4d'; ctx.fillRect(0, GROUND, G.worldWidth, 4);
    ctx.fillStyle = '#33220d';
    for (var tile = 0; tile < G.worldWidth; tile += 48) ctx.fillRect(tile, GROUND + 5, 2, 38);
    INTERN_STATIONS.forEach(function (s) {
      var paid = !!ep.paid[s.id], x = s.x;
      ctx.fillStyle = '#21170d'; ctx.fillRect(x - 56, GROUND - 58, 112, 58);
      ctx.fillStyle = paid ? '#7de0a8' : '#d9a441'; ctx.fillRect(x - 58, GROUND - 60, 116, 4);
      ctx.strokeStyle = paid ? '#7de0a8' : '#d9a441'; ctx.lineWidth = 2;
      ctx.strokeRect(x - 48, GROUND - 50, 96, 40);
      ctx.fillStyle = '#efe9d9'; ctx.font = 'bold 12px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.name.toUpperCase(), x, GROUND - 82);
      ctx.fillStyle = paid ? '#7de0a8' : '#ffd070'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(paid ? 'PURCHASED' : '£' + s.cost, x, GROUND - 66);
      ctx.fillStyle = paid ? '#7de0a8' : '#d9a441'; ctx.font = 'bold 17px Georgia, serif';
      ctx.fillText(s.id === 'uniform' ? 'CAPE' : s.id === 'training' ? '101' : 'ID', x, GROUND - 24);
    });
    ctx.fillStyle = '#d9a441'; ctx.fillRect(1790, GROUND - 100, 5, 100);
    ctx.fillStyle = '#efe9d9'; ctx.font = 'bold 13px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('FIRST SHIFT', 1790, GROUND - 110);
    drawPlayer(PALETTES[3]);
    ctx.restore();
    ctx.fillStyle = 'rgba(10,7,16,.94)'; ctx.fillRect(0, 0, W, 60);
    ctx.textAlign = 'left'; ctx.font = 'bold 15px Georgia, serif'; ctx.fillStyle = '#ffd070';
    ctx.fillText('UNPAID INTERNSHIP', 18, 23);
    ctx.font = '12px ui-monospace, monospace'; ctx.fillStyle = '#efe9d9';
    ctx.fillText('Salary £0  •  Your bill £' + ep.debt, 18, 44);
    ctx.textAlign = 'right';
    ctx.fillText('Requirements ' + Object.keys(ep.paid).length + ' / ' + INTERN_STATIONS.length, W - 18, 23);
    var near = INTERN_STATIONS.filter(function (s) {
      return !ep.paid[s.id] && Math.abs(p.x + p.w / 2 - s.x) < 75;
    })[0];
    ctx.fillStyle = '#ffd070';
    ctx.fillText(near ? 'J / X / ATTACK: PURCHASE' : 'Visit each desk, then reach the first shift', W - 18, 44);
    ctx.textAlign = 'left';
    if (G.message) drawMessage();
  }

  function drawBossDialogue() {
    var b = G.boss;
    if (!b || b.dead || !b.dialogue) return;
    var d = b.dialogue;
    var visible = settings.reducedMotion ? d.text : d.text.slice(0, Math.floor(d.age * 32));
    ctx.save();
    ctx.fillStyle = 'rgba(10,7,16,.94)'; ctx.fillRect(150, 466, 660, 62);
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1; ctx.strokeRect(150, 466, 660, 62);
    ctx.textAlign = 'left'; ctx.fillStyle = '#d9a441';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillText(BOSS_NAMES[b.kind] || b.kind, 166, 483);
    ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#efe9d9';
    ctx.fillText(visible, 166, 510, 626);
    ctx.restore();
  }

  function drawTitleBackdrop() {
    var pal = PALETTES[4];
    drawBackground(pal);
    ctx.fillStyle = 'rgba(5,4,9,.48)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = pal.stone;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = pal.edge;
    ctx.fillRect(0, GROUND, W, 3);
    ctx.font = '28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#efe9d9';
    ctx.fillText('JOBVANIA', W / 2, 230);
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#d9a441';
    ctx.fillText('SYMPHONY OF REJECTION', W / 2, 258);
  }

  function drawBackground(pal) {
    /* Also used by the title backdrop, when no run exists yet. */
    var cam = G ? G.cameraX : 0;
    var st = G ? G.stage : 4;
    var clock = G ? G.time : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.sky[0]); grad.addColorStop(0.75, pal.sky[1]); grad.addColorStop(1, '#050409');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

    /* Distant stars */
    ctx.fillStyle = '#efe9d9';
    for (var s = 0; s < 32; s++) {
      var sx = ((s * 173 + 41) % W);
      var sy = ((s * 97 + 19) % 210);
      var tw = settings.reducedMotion ? 0.35 : 0.2 + Math.abs(Math.sin(clock * 1.4 + s)) * 0.45;
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, s % 5 === 0 ? 2 : 1, s % 5 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    /* Gothic Moon + Halo + Craters */
    var moonX = 760 - cam * 0.05;
    var moonRad = ctx.createRadialGradient(moonX, 92, 16, moonX, 92, 110);
    moonRad.addColorStop(0, pal.glow);
    moonRad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.26; ctx.fillStyle = moonRad;
    ctx.beginPath(); ctx.arc(moonX, 92, 110, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.85; ctx.fillStyle = st === 4 ? '#ff8da3' : '#efe9d9';
    ctx.beginPath(); ctx.arc(moonX, 92, 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.2; ctx.fillStyle = pal.far;
    ctx.beginPath(); ctx.arc(moonX - 10, 84, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 12, 102, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 6, 78, 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    /* Drifting cloud wisps */
    ctx.fillStyle = pal.far; ctx.globalAlpha = 0.45;
    for (var cl = 0; cl < 5; cl++) {
      var clx = ((cl * 260 - cam * 0.09 + clock * (settings.reducedMotion ? 0 : 8)) % (W + 220)) - 110;
      var cly = 62 + (cl % 3) * 34;
      ctx.fillRect(clx, cly, 120, 12);
      ctx.fillRect(clx + 20, cly - 8, 72, 10);
    }
    ctx.globalAlpha = 1;

    /* Far Gothic Skyline (0.16x parallax) */
    var off = (cam * 0.16) % 240;
    for (var i = -1; i < 6; i++) {
      var x = i * 240 - off;
      ctx.fillStyle = pal.far;
      ctx.fillRect(x + 18, 195, 112, 262);
      /* Battlements */
      for (var bt = 0; bt < 5; bt++) ctx.fillRect(x + 18 + bt * 24, 185, 14, 10);
      /* Tall spire */
      ctx.fillRect(x + 148, 232, 62, 224);
      ctx.beginPath(); ctx.moveTo(x + 144, 232); ctx.lineTo(x + 179, 148); ctx.lineTo(x + 214, 232); ctx.fill();
      /* Lit lancet windows */
      ctx.fillStyle = pal.glow; ctx.globalAlpha = 0.28;
      ctx.fillRect(x + 48, 224, 14, 38);
      ctx.fillRect(x + 86, 224, 14, 38);
      ctx.fillRect(x + 172, 260, 14, 32);
      ctx.globalAlpha = 1;
      if (st === 0) {
        ctx.strokeStyle = pal.glow; ctx.globalAlpha = 0.14;
        ctx.beginPath(); ctx.arc(x + 74, 315, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 52, 315); ctx.lineTo(x + 96, 315); ctx.moveTo(x + 74, 293); ctx.lineTo(x + 74, 337); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (st === 3) {
        ctx.strokeStyle = pal.glow; ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.arc(x + 74, 224, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 74, 224); ctx.lineTo(x + 74, 211);
        ctx.moveTo(x + 74, 224); ctx.lineTo(x + 85, 224 + Math.sin(clock) * 4); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    drawLandmarks(st, cam, pal);

    /* Midground Gothic Colonnade & Stage Motif (0.45x parallax) */
    for (var c = -1; c < 8; c++) {
      var cx = c * 150 - (cam * 0.45) % 150;
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(cx, GROUND - 178, 14, 178);
      ctx.fillRect(cx + 80, GROUND - 178, 14, 178);
      ctx.strokeStyle = pal.edge; ctx.globalAlpha = 0.22; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + 7, GROUND - 178); ctx.lineTo(cx + 47, GROUND - 216); ctx.lineTo(cx + 87, GROUND - 178); ctx.stroke();
      if (st === 0) {
        /* Iron portcullis grate */
        ctx.strokeStyle = pal.glow; ctx.globalAlpha = 0.1;
        for (var bar = 24; bar <= 72; bar += 16) {
          ctx.beginPath(); ctx.moveTo(cx + bar, GROUND - 176); ctx.lineTo(cx + bar, GROUND - 110); ctx.stroke();
        }
      } else if (st === 1) {
        /* Tombstone silhouettes */
        ctx.fillStyle = pal.far; ctx.globalAlpha = 0.65;
        ctx.fillRect(cx + 34, GROUND - 54, 26, 54);
        ctx.beginPath(); ctx.arc(cx + 47, GROUND - 54, 13, Math.PI, 0); ctx.fill();
      } else if (st === 2) {
        /* Stained glass conference frame */
        ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.22;
        ctx.strokeRect(cx + 25, GROUND - 150, 44, 30);
        ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.08;
        ctx.fillRect(cx + 25, GROUND - 150, 44, 30);
      } else if (st === 4) {
        /* Crimson throne velvet drapes */
        ctx.fillStyle = '#c43d52'; ctx.globalAlpha = 0.18;
        ctx.fillRect(cx + 33, GROUND - 178, 28, 140);
        ctx.fillStyle = '#d9a441'; ctx.globalAlpha = 0.24;
        ctx.fillRect(cx + 33, GROUND - 178, 28, 4);
      }
      ctx.globalAlpha = 1;
    }

    /* Atmospheric weather (rain / embers / motes) */
    if (!settings.reducedMotion) {
      ctx.strokeStyle = st === 4 ? '#ff7591' : pal.glow;
      ctx.globalAlpha = st === 4 ? 0.16 : 0.11;
      for (var r = 0; r < 28; r++) {
        var rx = (r * 79 + clock * (st === 4 ? -28 : 90)) % (W + 40);
        if (rx < -20) rx += W + 40;
        var ry = (r * 131 + clock * (st === 4 ? -65 : 310)) % H;
        if (ry < 0) ry += H;
        ctx.beginPath();
        if (st === 4) {
          ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ff7591'; ctx.fill();
        } else {
          ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 16); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawLandmarks(stage, cam, pal) {
    /* Large silhouettes sit behind the playable masonry. */
    ctx.save();
    var offset = (cam * 0.27) % 420;
    for (var i = -1; i < 4; i++) {
      var x = i * 420 - offset + 42;
      var y = 322;
      ctx.fillStyle = pal.far;
      ctx.strokeStyle = pal.edge;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.75;
      if (stage === 0) {
        /* A filing gate with a huge keyhole. */
        ctx.fillRect(x, y - 72, 112, 94);
        ctx.beginPath(); ctx.arc(x + 56, y - 72, 56, Math.PI, 0); ctx.fill();
        ctx.strokeRect(x + 12, y - 68, 88, 78);
        ctx.fillStyle = pal.glow;
        ctx.beginPath(); ctx.arc(x + 56, y - 55, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 52, y - 50); ctx.lineTo(x + 48, y - 32);
        ctx.lineTo(x + 64, y - 32); ctx.lineTo(x + 60, y - 50); ctx.fill();
      } else if (stage === 1) {
        /* Empty envelopes drift through the crypt's rose window. */
        ctx.beginPath(); ctx.arc(x + 56, y - 54, 44, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 56, y - 54, 38, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeRect(x + 31, y - 68, 50, 30);
        ctx.beginPath(); ctx.moveTo(x + 31, y - 68); ctx.lineTo(x + 56, y - 49);
        ctx.lineTo(x + 81, y - 68); ctx.stroke();
      } else if (stage === 2) {
        /* A round interview table under three tall arches. */
        ctx.fillRect(x, y - 55, 112, 76);
        for (var a = 0; a < 3; a++) {
          ctx.beginPath(); ctx.arc(x + 20 + a * 36, y - 60, 15, Math.PI, 0); ctx.fill();
          ctx.strokeRect(x + 12 + a * 36, y - 59, 16, 32);
        }
        ctx.beginPath(); ctx.ellipse(x + 56, y - 20, 43, 8, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (stage === 3) {
        /* An hourglass tower with an absurdly large time dial. */
        ctx.fillRect(x + 25, y - 110, 62, 132);
        ctx.beginPath(); ctx.moveTo(x + 19, y - 110); ctx.lineTo(x + 56, y - 139);
        ctx.lineTo(x + 93, y - 110); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 56, y - 79, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 56, y - 91); ctx.lineTo(x + 56, y - 79);
        ctx.lineTo(x + 66, y - 74); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 42, y - 48); ctx.lineTo(x + 70, y - 48);
        ctx.lineTo(x + 42, y - 12); ctx.lineTo(x + 70, y - 12); ctx.closePath(); ctx.stroke();
      } else {
        /* A crowned throne and a conveniently private side door. */
        ctx.fillRect(x + 24, y - 95, 65, 110);
        ctx.beginPath(); ctx.moveTo(x + 24, y - 95); ctx.lineTo(x + 19, y - 112);
        ctx.lineTo(x + 39, y - 103); ctx.lineTo(x + 56, y - 124);
        ctx.lineTo(x + 74, y - 103); ctx.lineTo(x + 94, y - 112);
        ctx.lineTo(x + 89, y - 95); ctx.fill();
        ctx.strokeRect(x + 40, y - 82, 33, 58);
        ctx.strokeRect(x + 98, y - 45, 22, 60);
      }
    }
    ctx.restore();
  }

  function drawNoticeboards(pal) {
    if (!G || G.mode === 'rush') return;
    var signs = STAGE_SCENERY[G.stage].signs;
    ctx.save();
    for (var i = 0; i < signs.length; i++) {
      var x = Math.floor(G.worldWidth * (0.16 + i * 0.24));
      if (x < G.cameraX - 210 || x > G.cameraX + W + 20) continue;
      var y = 174 + (i % 2) * 18;
      var width = 192;
      ctx.strokeStyle = pal.edge; ctx.globalAlpha = 0.65; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 12, 0); ctx.lineTo(x + 12, y);
      ctx.moveTo(x + width - 12, 0); ctx.lineTo(x + width - 12, y); ctx.stroke();
      ctx.globalAlpha = 0.94; ctx.fillStyle = '#16121d';
      ctx.fillRect(x, y, width, 27);
      ctx.strokeStyle = pal.edge; ctx.strokeRect(x + 1, y + 1, width - 2, 25);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x + 5, y + 11, 3, 3); ctx.fillRect(x + width - 8, y + 11, 3, 3);
      ctx.font = 'bold 9px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#efe9d9'; ctx.fillText(signs[i], x + width / 2, y + 17, width - 22);
    }
    ctx.restore();
  }

  function drawPlatforms(pal) {
    for (var pi = 0; pi < G.pits.length; pi++) {
      var pit = G.pits[pi];
      var pitGrad = ctx.createLinearGradient(0, GROUND, 0, H);
      pitGrad.addColorStop(0, 'rgba(5,4,9,.92)');
      pitGrad.addColorStop(1, 'rgba(196,61,82,.42)');
      ctx.fillStyle = pitGrad;
      ctx.fillRect(pit.x, GROUND, pit.w, H - GROUND);
      ctx.fillStyle = '#7f8ba8';
      for (var sp = pit.x + 4; sp < pit.x + pit.w - 8; sp += 16) {
        ctx.beginPath(); ctx.moveTo(sp, H); ctx.lineTo(sp + 6, H - 18); ctx.lineTo(sp + 12, H); ctx.fill();
        ctx.fillStyle = '#ff7591';
        ctx.fillRect(sp + 5, H - 18, 2, 4);
        ctx.fillStyle = '#7f8ba8';
      }
    }
    for (var i = 0; i < G.platforms.length; i++) {
      var p = G.platforms[i];
      if (p.kind === 'ghost') {
        var alpha = p.phase < 3.4 ? 0.92 : p.phase < 4.4 ? (0.4 + Math.sin(G.time * 24) * 0.3) : 0.16;
        ctx.globalAlpha = C.clamp(alpha, 0.12, 1);
        ctx.fillStyle = '#2d1c44';
        ctx.fillRect(p.x, p.y + 3, p.w, p.h - 3);
        ctx.fillStyle = '#c58cff';
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.strokeStyle = '#efe9d9'; ctx.globalAlpha *= 0.45;
        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        ctx.globalAlpha = 1;
        if (p.phase >= 4.4) {
          ctx.font = '8px ui-monospace, monospace'; ctx.fillStyle = '#c58cff'; ctx.textAlign = 'center';
          ctx.fillText('READ 3W AGO', p.x + p.w / 2, p.y - 4);
        }
        continue;
      }
      if (p.kind === 'crumble' && p.solid === false) {
        ctx.strokeStyle = 'rgba(255,208,112,.3)'; ctx.setLineDash([4, 4]);
        ctx.strokeRect(p.x, p.y, p.w, p.h); ctx.setLineDash([]);
        continue;
      }
      var shakeX = p.kind === 'crumble' && p.crumble > 0 && !settings.reducedMotion ? Math.sin(G.time * 48) * 2 : 0;
      var px = p.x + shakeX;
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(px + 4, p.y + 8, p.w, p.h + 3);
      ctx.fillStyle = p.kind === 'conveyor' ? '#1e2c44' : p.kind === 'crumble' ? '#5c4119' : pal.stone;
      ctx.fillRect(px, p.y + 4, p.w, p.h);
      ctx.fillStyle = p.kind === 'conveyor' ? '#6fd6d2' : p.kind === 'crumble' ? '#ffd070' : pal.edge;
      ctx.fillRect(px, p.y, p.w, 4);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fillRect(px, p.y, p.w, 1);
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(px, p.y + 4, p.w, 3);

      if (p.kind === 'conveyor') {
        ctx.fillStyle = '#0a0d18'; ctx.fillRect(px + 2, p.y + 5, p.w - 4, p.h - 7);
        ctx.fillStyle = '#6fd6d2';
        var step = ((G.time * 42 * (p.dir || -1)) % 18 + 18) % 18;
        for (var cv = px + step; cv < px + p.w - 6; cv += 18) {
          ctx.fillRect(cv, p.y + 7, 6, 3);
        }
      } else if (p.y < GROUND - 20) {
        /* Stone masonry blocks on ledges */
        ctx.fillStyle = 'rgba(0,0,0,.38)';
        for (var b = 0; b < p.w - 8; b += 24) {
          ctx.fillRect(px + b + 20, p.y + 4, 2, p.h - 4);
          ctx.fillRect(px + b + 4, p.y + 9, 14, 2);
        }
        if (p.kind === 'crumble') {
          ctx.strokeStyle = '#120c06'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(px + p.w * 0.4, p.y); ctx.lineTo(px + p.w * 0.48, p.y + 8); ctx.lineTo(px + p.w * 0.44, p.y + p.h); ctx.stroke();
        }
      } else {
        /* Gothic floor stone rows + mortar */
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        for (var row = 18; row < p.h; row += 22) ctx.fillRect(px, p.y + row, p.w, 2);
        for (var g = px - (px % 48); g < px + p.w; g += 48) {
          if (g > px && g < px + p.w) ctx.fillRect(g, p.y + 4, 2, 16);
          if (g + 24 > px && g + 24 < px + p.w) ctx.fillRect(g + 24, p.y + 20, 2, 20);
        }
        /* Small highlights along the first row catch the light from the sky. */
        ctx.fillStyle = 'rgba(239,233,217,.12)';
        for (var gl = Math.max(px + 6, Math.floor(G.cameraX / 48) * 48); gl < Math.min(px + p.w - 8, G.cameraX + W); gl += 48) {
          ctx.fillRect(gl, p.y + 8, 14, 1);
        }
      }
    }

    /* Ornate Gothic Exit Portal */
    var exitX = G.worldWidth - 96;
    ctx.fillStyle = pal.stone;
    ctx.fillRect(exitX - 18, GROUND - 114, 12, 114);
    ctx.fillRect(exitX + 24, GROUND - 114, 12, 114);
    ctx.fillStyle = pal.edge;
    ctx.fillRect(exitX - 22, GROUND - 120, 62, 8);
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.25 + Math.sin(G.time * 4) * 0.12;
    ctx.fillRect(exitX - 6, GROUND - 112, 30, 112);
    ctx.globalAlpha = 0.75;
    ctx.fillRect(exitX + 6, GROUND - 108, 6, 108);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#efe9d9';
    ctx.fillText('EXIT', exitX + 9, GROUND - 126);

    /* Checkpoint Brazier Shrine */
    for (var ci = 0; ci < G.checkpoints.length; ci++) {
      var cx = G.checkpoints[ci];
      var reached = ci < G.checkpointIndex;
      ctx.fillStyle = '#3a4358';
      ctx.fillRect(cx - 4, GROUND - 66, 10, 66);
      ctx.fillStyle = '#7f8ba8';
      ctx.fillRect(cx - 12, GROUND - 72, 26, 8);
      if (reached) {
        ctx.fillStyle = '#6fd6d2';
        ctx.beginPath(); ctx.arc(cx + 1, GROUND - 78 + Math.sin(G.time * 10) * 2, 7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#d9a441'; ctx.fillRect(cx - 4, GROUND - 75, 10, 3);
      }
      ctx.font = '8px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = reached ? '#6fd6d2' : '#d9a441';
      ctx.fillText(reached ? 'CHECKPOINT' : 'RE-SUBMIT', cx + 1, GROUND - 90);
    }
  }

  function drawHazards() {
    for (var i = 0; i < G.hazards.length; i++) {
      var h = G.hazards[i];
      if (h.x + h.w < G.cameraX - 60 || h.x > G.cameraX + W + 60) continue;
      if (h.kind === 'laser') {
        ctx.fillStyle = '#3a4358';
        ctx.fillRect(h.x - 4, h.y - 10, h.w + 8, 10);
        ctx.fillStyle = h.active ? '#ff7591' : h.warn ? '#d9a441' : '#6fd6d2';
        ctx.fillRect(h.x + 2, h.y - 4, h.w - 4, 3);
        if (h.active) {
          ctx.fillStyle = 'rgba(255,117,145,.28)'; ctx.fillRect(h.x - 2, h.y, h.w + 4, h.h);
          ctx.fillStyle = '#ff7591'; ctx.fillRect(h.x + 2, h.y, h.w - 4, h.h);
          ctx.fillStyle = '#fff'; ctx.fillRect(h.x + 5, h.y, 2, h.h);
        } else if (h.warn) {
          ctx.strokeStyle = '#d9a441'; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(h.x + h.w / 2, h.y); ctx.lineTo(h.x + h.w / 2, h.y + h.h); ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (h.kind === 'fog') {
        var fogGrad = ctx.createLinearGradient(0, h.y, 0, h.y + h.h);
        fogGrad.addColorStop(0, 'rgba(197,140,255,0)');
        fogGrad.addColorStop(1, 'rgba(197,140,255,.34)');
        ctx.fillStyle = fogGrad;
        ctx.fillRect(h.x, h.y - 10, h.w, h.h + 10);
        ctx.font = '8px ui-monospace, monospace'; ctx.fillStyle = '#c58cff'; ctx.textAlign = 'center';
        ctx.fillText('GHOST FOG', h.x + h.w / 2, h.y - 8);
      } else if (h.kind === 'spotlight') {
        var spotGrad = ctx.createLinearGradient(0, h.y, 0, h.y + h.h);
        spotGrad.addColorStop(0, 'rgba(255,208,112,.25)');
        spotGrad.addColorStop(1, 'rgba(255,208,112,.06)');
        ctx.fillStyle = spotGrad;
        ctx.beginPath(); ctx.moveTo(h.x + h.w * 0.3, h.y); ctx.lineTo(h.x + h.w * 0.7, h.y);
        ctx.lineTo(h.x + h.w, h.y + h.h); ctx.lineTo(h.x, h.y + h.h); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawProps() {
    for (var i = 0; i < G.props.length; i++) {
      var pr = G.props[i];
      if (pr.broken || pr.x < G.cameraX - 40 || pr.x > G.cameraX + W + 40) continue;
      if (pr.kind === 'candle') {
        var fl = Math.sin(G.time * 11 + pr.t) * 1.4;
        ctx.fillStyle = 'rgba(217,164,65,.18)';
        ctx.beginPath(); ctx.arc(pr.x + 9, pr.y + 3, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7f8ba8'; ctx.fillRect(pr.x + 7, pr.y + 9, 4, 17); ctx.fillRect(pr.x + 3, pr.y + 23, 12, 3);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(pr.x + 4, pr.y + 6, 10, 4);
        ctx.fillStyle = '#ff7591';
        ctx.beginPath(); ctx.arc(pr.x + 9, pr.y + 3 + fl, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd070';
        ctx.beginPath(); ctx.arc(pr.x + 9, pr.y + 3 + fl, 2, 0, Math.PI * 2); ctx.fill();
      } else if (pr.kind === 'cart') {
        ctx.fillStyle = '#6b4d22'; ctx.fillRect(pr.x, pr.y + 6, 18, 16);
        ctx.fillStyle = '#c49a4d'; ctx.fillRect(pr.x - 1, pr.y + 5, 20, 3);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(pr.x + 4, pr.y + 1, 10, 4);
        ctx.fillStyle = '#1b1220';
        ctx.beginPath(); ctx.arc(pr.x + 4, pr.y + 24, 3, 0, Math.PI * 2); ctx.arc(pr.x + 14, pr.y + 24, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#2b1c38'; ctx.fillRect(pr.x, pr.y, 18, 26);
        ctx.fillStyle = '#463052'; ctx.fillRect(pr.x + 2, pr.y + 2, 14, 10); ctx.fillRect(pr.x + 2, pr.y + 14, 14, 10);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(pr.x + 6, pr.y + 6, 6, 2); ctx.fillRect(pr.x + 6, pr.y + 18, 6, 2);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(pr.x + 3, pr.y - 3, 7, 3);
      }
    }
  }

  function drawNpcs() {
    for (var i = 0; i < G.npcs.length; i++) {
      var n = G.npcs[i];
      if (n.x < G.cameraX - 80 || n.x > G.cameraX + W + 80) continue;
      var bob = Math.sin(G.time * 3) * 1.2;
      /* Warm lantern halo */
      ctx.fillStyle = 'rgba(111,214,210,.15)';
      ctx.beginPath(); ctx.arc(n.x + 18, n.y + 14, 22, 0, Math.PI * 2); ctx.fill();
      /* Boots & coat */
      ctx.fillStyle = '#152b21'; ctx.fillRect(n.x + 4, n.y + 30, 5, 8); ctx.fillRect(n.x + 13, n.y + 30, 5, 8);
      ctx.fillStyle = '#2d4a3a'; ctx.fillRect(n.x + 2, n.y + 12 + bob, 18, 20);
      ctx.fillStyle = '#6ba887'; ctx.fillRect(n.x + 8, n.y + 12 + bob, 6, 14);
      /* Head & hair */
      ctx.fillStyle = '#efe9d9'; ctx.fillRect(n.x + 5, n.y + bob, 12, 12);
      ctx.fillStyle = '#6b4d22'; ctx.fillRect(n.x + 4, n.y - 2 + bob, 14, 4);
      ctx.fillStyle = '#0a0810'; ctx.fillRect(n.x + 12, n.y + 4 + bob, 3, 2);
      /* Clipboard & lantern */
      ctx.fillStyle = '#d9a441'; ctx.fillRect(n.x + 17, n.y + 16 + bob, 5, 8);
      ctx.fillStyle = '#6fd6d2'; ctx.fillRect(n.x + 18, n.y + 18 + bob, 3, 4);
      ctx.font = '8px ui-monospace, monospace'; ctx.fillStyle = '#7de0a8'; ctx.textAlign = 'center';
      ctx.fillText('RECRUITER', n.x + n.w / 2, n.y - 8);
      if (n.quipTimer > 0 && n.quip) {
        var qw = Math.max(96, n.quip.length * 5.6);
        ctx.fillStyle = 'rgba(5,4,9,.86)'; ctx.fillRect(n.x + n.w / 2 - qw / 2, n.y - 34, qw, 16);
        ctx.strokeStyle = '#7de0a8'; ctx.lineWidth = 1; ctx.strokeRect(n.x + n.w / 2 - qw / 2, n.y - 34, qw, 16);
        ctx.fillStyle = '#efe9d9'; ctx.fillText(n.quip, n.x + n.w / 2, n.y - 23);
      }
    }
  }

  function drawPlayer(pal) {
    var p = G.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(p.dir, 1);
    var moving = Math.abs(p.vx) > 20;
    var bob = p.onGround && moving ? Math.sin(p.anim * 15) * 2 : 0;
    var stride = p.onGround && moving ? Math.sin(p.anim * 15) * 4 : 0;
    var capeTrail = Math.min(12, Math.abs(p.vx) * 0.045) + (p.onGround ? 0 : 4);

    if (p.crouching) {
      /* Crouched gothic silhouette */
      ctx.fillStyle = '#2b1220';
      ctx.beginPath(); ctx.moveTo(-14 - capeTrail * 0.4, 0); ctx.lineTo(-10, -14); ctx.lineTo(10, -14); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c43d52';
      ctx.fillRect(-10, -13, 18, 8);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-4, -8, 8, 2);
      ctx.fillStyle = '#efe9d9';
      ctx.fillRect(-5, -22, 12, 10);
      ctx.fillStyle = '#9a91a8';
      ctx.fillRect(-7, -23, 14, 3);
      ctx.fillStyle = '#0a0810';
      ctx.fillRect(2, -19, 4, 2);
    } else {
      /* Dynamic billowing cape */
      ctx.fillStyle = '#661a2b';
      ctx.beginPath();
      ctx.moveTo(-6, -24 + bob);
      ctx.lineTo(-15 - capeTrail, -2 + bob * 0.5);
      ctx.lineTo(-6 - capeTrail * 0.4, 0);
      ctx.lineTo(2, -10 + bob);
      ctx.closePath(); ctx.fill();
      /* Striding boots */
      ctx.fillStyle = '#120d18';
      ctx.fillRect(-6 - stride * 0.5, -9, 5, 9);
      ctx.fillRect(2 + stride * 0.5, -9, 5, 9);
      /* Coat & crimson waistcoat */
      ctx.fillStyle = '#1b1220';
      ctx.fillRect(-8, -26 + bob, 16, 19);
      ctx.fillStyle = '#c43d52';
      ctx.fillRect(-6, -24 + bob, 12, 14);
      /* Gold belt buckle */
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-6, -13 + bob, 12, 2);
      ctx.fillRect(1, -14 + bob, 3, 4);
      /* High collar */
      ctx.fillStyle = '#c43d52';
      ctx.fillRect(-8, -28 + bob, 4, 5);
      /* Face, silver hair & determined eye */
      ctx.fillStyle = '#efe9d9';
      ctx.fillRect(-5, -37 + bob, 11, 11);
      ctx.fillStyle = '#b9b2c4';
      ctx.fillRect(-7, -39 + bob, 13, 4);
      ctx.fillRect(-7, -36 + bob, 3, 6);
      ctx.fillStyle = '#0a0810';
      ctx.fillRect(2, -34 + bob, 3, 2);
    }

    if (p.shield > 0) {
      ctx.strokeStyle = '#6fd6d2'; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -p.h / 2, 28, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#6fd6d2'; ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (p.interrupt > 0) {
      ctx.fillStyle = '#d9a441'; ctx.font = 'bold 10px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText('?!', 0, -p.h - 8);
    }
    if (p.attack > 0) {
      var wy = p.crouching ? -12 : -23;
      /* Multi-segment Resume Whip with golden crescent tip */
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 4; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(6, wy); ctx.quadraticCurveTo(28, wy - 12, 50, wy + 5); ctx.stroke();
      ctx.strokeStyle = '#efe9d9'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.96;
      ctx.beginPath(); ctx.moveTo(6, wy); ctx.quadraticCurveTo(28, wy - 10, 48, wy + 4); ctx.stroke();
      ctx.fillStyle = '#ffd070';
      ctx.fillRect(45, wy + 1, 6, 6);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawEnemies() {
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.x < G.cameraX - 60 || e.x > G.cameraX + W + 60) continue;
      ctx.save();
      ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
      ctx.globalAlpha = e.ghost ? 0.68 : 1;
      var flash = e.hitFlash > 0;
      var walk = Math.sin(e.t * 10) * 2;
      ctx.fillStyle = flash ? '#fff' : e.color;

      if (e.type === 'filter') {
        /* Towering ATS Server Monolith */
        ctx.fillStyle = flash ? '#fff' : '#26344d';
        ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
        ctx.strokeStyle = flash ? '#fff' : e.color; ctx.lineWidth = 2;
        ctx.strokeRect(-e.w / 2 + 1, -e.h / 2 + 1, e.w - 2, e.h - 2);
        ctx.fillStyle = '#0a0d18'; ctx.fillRect(-10, -14, 20, 6);
        ctx.fillStyle = Math.sin(e.t * 8) > 0 ? '#ff7591' : '#6fd6d2';
        ctx.fillRect(-8 + Math.sin(e.t * 5) * 6, -12, 6, 2);
        ctx.fillStyle = '#0a0d18'; ctx.fillRect(-9, 0, 18, 3); ctx.fillRect(-9, 7, 18, 3);
      } else if (e.type === 'intern') {
        /* Fast Caffeinated Intern */
        ctx.fillStyle = flash ? '#fff' : '#1b2b24';
        ctx.fillRect(-6, 10 + walk * 0.4, 4, 8); ctx.fillRect(2, 10 - walk * 0.4, 4, 8);
        ctx.fillStyle = flash ? '#fff' : e.color;
        ctx.fillRect(-8, -6, 16, 18);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(-5, -18, 10, 11);
        ctx.fillStyle = '#c43d52'; ctx.fillRect(-1, -4, 3, 11);
        ctx.fillStyle = '#0a0810'; ctx.fillRect(-3, -14, 2, 2); ctx.fillRect(2, -14, 2, 2);
      } else if (e.type === 'micromanager') {
        /* Hovering Spectacled Micromanager with Clipboard */
        ctx.fillStyle = flash ? '#fff' : '#55401d';
        ctx.fillRect(-11, -6, 22, 24);
        ctx.fillStyle = flash ? '#fff' : e.color;
        ctx.fillRect(-8, -19, 16, 13);
        ctx.strokeStyle = '#efe9d9'; ctx.lineWidth = 1.5;
        ctx.strokeRect(-7, -16, 6, 5); ctx.strokeRect(1, -16, 6, 5);
        ctx.fillStyle = '#c43d52'; ctx.fillRect(-5, -15, 2, 2); ctx.fillRect(3, -15, 2, 2);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(9, -2, 6, 10);
      } else if (e.type === 'aiscreener') {
        /* Floating Geometric Eye-Prism */
        ctx.fillStyle = flash ? '#fff' : '#18383d';
        ctx.beginPath(); ctx.moveTo(0, -e.h / 2); ctx.lineTo(e.w / 2, 0); ctx.lineTo(0, e.h / 2); ctx.lineTo(-e.w / 2, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = flash ? '#fff' : e.color; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#0a0d18'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7591'; ctx.beginPath(); ctx.arc(Math.sin(e.t * 4) * 2, 0, 3, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'cvgrifter') {
        /* Fake Recruiter Pitching Specialised CV Writers */
        ctx.fillStyle = flash ? '#fff' : '#3a1426';
        ctx.fillRect(-10, -6, 20, 24);
        ctx.fillStyle = flash ? '#fff' : '#ff7591';
        ctx.fillRect(-6, -18, 12, 12);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(-11, -3, 22, 4);
        ctx.fillStyle = '#0a0810'; ctx.fillRect(-3, -14, 7, 2);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(8, 2, 7, 9);
        ctx.font = '7px ui-monospace, monospace'; ctx.fillStyle = '#ffd070'; ctx.textAlign = 'center';
        ctx.fillText('CV $399', 0, -22);
      } else {
        /* Ghost Email Phantom */
        ctx.beginPath(); ctx.arc(0, -4, e.w / 2, Math.PI, 0);
        ctx.lineTo(e.w / 2, e.h / 2); ctx.lineTo(e.w / 4, e.h / 2 - 7); ctx.lineTo(0, e.h / 2);
        ctx.lineTo(-e.w / 4, e.h / 2 - 7); ctx.lineTo(-e.w / 2, e.h / 2); ctx.fill();
        ctx.strokeStyle = '#efe9d9'; ctx.globalAlpha *= 0.45;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(0, 6); ctx.lineTo(10, 0); ctx.stroke();
        ctx.globalAlpha = e.ghost ? 0.78 : 1;
        ctx.fillStyle = '#0b0714'; ctx.fillRect(-7, -8, 4, 4); ctx.fillRect(3, -8, 4, 4);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      if (e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(e.x, e.y - 7, e.w, 3);
        ctx.fillStyle = e.color; ctx.fillRect(e.x, e.y - 7, e.w * C.clamp(e.hp / e.maxHp, 0, 1), 3);
      }
    }
  }

  function drawInternal() {
    if (!G.internal) return;
    var it = G.internal;
    ctx.fillStyle = 'rgba(217,164,65,.2)';
    ctx.beginPath(); ctx.arc(it.x + it.w / 2, it.y + it.h / 2, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = it.stun > 0 ? '#6b6472' : '#d9a441';
    ctx.fillRect(it.x + 2, it.y + 10, it.w - 4, it.h - 10);
    ctx.fillStyle = '#1b1220'; ctx.fillRect(it.x + 18, it.y + 22, 10, 8);
    ctx.fillStyle = '#efe9d9'; ctx.fillRect(it.x + 4, it.y - 4, 14, 13);
    ctx.fillStyle = '#0a0810'; ctx.fillRect(it.x + 7, it.y, 10, 3);
    ctx.font = 'bold 9px ui-monospace, monospace'; ctx.fillStyle = '#d9a441'; ctx.textAlign = 'center';
    ctx.fillText('INTERNAL VIP', it.x + 12, it.y - 12);
  }

  function drawBoss(pal) {
    var b = G.boss;
    if (!b || b.dead) return;
    var cx = b.x + b.w / 2;
    var floatY = b.kind === 'wraith' ? Math.sin(G.time * 3.5) * 5 : 0;
    ctx.save();
    ctx.translate(cx, b.y + b.h / 2 + floatY);
    var flash = b.hitFlash > 0;
    var body = flash ? '#fff' : b.tell ? '#663042' : (b.kind === 'dracula' ? '#511827'
      : b.kind === 'shredder' ? '#2c3d59' : b.kind === 'wraith' ? '#3b1e54' : '#2d4a3a');
    ctx.fillStyle = body;

    if (b.kind === 'shredder') {
      ctx.fillRect(-b.w / 2, -b.h / 2 + 12, b.w, b.h - 12);
      ctx.strokeStyle = flash ? '#fff' : '#8fb6ff'; ctx.lineWidth = 2;
      ctx.strokeRect(-b.w / 2 + 1, -b.h / 2 + 13, b.w - 2, b.h - 14);
      ctx.fillStyle = '#8fb6ff';
      for (var t = -32; t <= 22; t += 14) {
        ctx.beginPath(); ctx.moveTo(t, -b.h / 2 + 12); ctx.lineTo(t + 7, -b.h / 2); ctx.lineTo(t + 14, -b.h / 2 + 12); ctx.fill();
      }
      ctx.fillStyle = '#0a0d18'; ctx.fillRect(-28, -14, 56, 12);
      ctx.fillStyle = '#ff7591'; ctx.fillRect(-24, -10, 48, 4);
      ctx.fillStyle = '#efe9d9'; ctx.fillRect(-20, 14, 40, 14);
      ctx.fillStyle = '#2c3d59';
      for (var sl = -14; sl <= 14; sl += 7) ctx.fillRect(sl, 14, 2, 14);
    } else if (b.kind === 'wraith') {
      ctx.globalAlpha = 0.82;
      ctx.beginPath(); ctx.arc(0, -16, 32, Math.PI, 0); ctx.lineTo(36, 46); ctx.lineTo(14, 32);
      ctx.lineTo(0, 46); ctx.lineTo(-14, 32); ctx.lineTo(-36, 46); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1b1220'; ctx.beginPath(); ctx.arc(0, -18, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c58cff'; ctx.fillRect(-12, -22, 8, 4); ctx.fillRect(4, -22, 8, 4);
      ctx.strokeStyle = '#c58cff'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-32 + Math.sin(G.time * 2) * 8, -4, 14, 10);
      ctx.strokeRect(18 - Math.sin(G.time * 2) * 8, 6, 14, 10);
    } else if (b.kind === 'dracula') {
      /* High pointed Dracula cape, gold crown, blood amulet */
      ctx.fillStyle = flash ? '#fff' : '#240911';
      ctx.beginPath(); ctx.moveTo(-b.w / 2 - 12, b.h / 2); ctx.lineTo(-b.w / 2, -b.h / 2 + 6);
      ctx.lineTo(0, -b.h / 2 - 6); ctx.lineTo(b.w / 2, -b.h / 2 + 6); ctx.lineTo(b.w / 2 + 12, b.h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body;
      ctx.fillRect(-22, -b.h / 2 + 14, 44, b.h - 14);
      ctx.fillStyle = '#efe9d9'; ctx.fillRect(-14, -b.h / 2 + 6, 28, 22);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-16, -b.h / 2 + 2, 32, 5);
      ctx.fillRect(-14, -b.h / 2 - 4, 5, 6); ctx.fillRect(-2, -b.h / 2 - 6, 5, 8); ctx.fillRect(9, -b.h / 2 - 4, 5, 6);
      ctx.fillStyle = '#c43d52'; ctx.fillRect(-10, -b.h / 2 + 14, 7, 4); ctx.fillRect(3, -b.h / 2 + 14, 7, 4);
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      /* Panel Bosses with distinct accessories */
      ctx.beginPath(); ctx.moveTo(-b.w / 2, b.h / 2); ctx.lineTo(-b.w / 2 + 8, -b.h / 2 + 20);
      ctx.lineTo(0, -b.h / 2); ctx.lineTo(b.w / 2 - 8, -b.h / 2 + 20); ctx.lineTo(b.w / 2, b.h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#efe9d9'; ctx.fillRect(-16, -b.h / 2 + 8, 32, 22);
      if (b.kind === 'panel0') {
        ctx.strokeStyle = '#6fd6d2'; ctx.lineWidth = 2; ctx.strokeRect(-15, -34, 12, 9); ctx.strokeRect(3, -34, 12, 9);
      } else if (b.kind === 'panel1') {
        ctx.fillStyle = '#d9a441'; ctx.fillRect(-4, -14, 8, 34);
      } else if (b.kind === 'panel2') {
        ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(8, -28, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#7de0a8'; ctx.fillRect(-12, -b.h / 2 + 2, 24, 5);
      } else if (b.kind === 'panel3') {
        ctx.fillStyle = '#d9a441'; ctx.fillRect(22, 0, 12, 14);
        ctx.fillStyle = '#efe9d9'; ctx.font = 'bold 16px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText('?', 0, -b.h / 2 - 4);
      }
      ctx.fillStyle = '#c43d52';
      ctx.fillRect(-12, -31, 7, 3); ctx.fillRect(5, -31, 7, 3);
    }

    if (b.stun > 0) {
      ctx.fillStyle = '#d9a441';
      for (var st = -20; st <= 20; st += 20) {
        ctx.fillRect(st + Math.sin(G.time * 8 + st) * 6, -b.h / 2 - 14, 4, 4);
      }
    }
    if (b.tell) {
      var progress = C.clamp(1 - b.tell.left / b.tell.total, 0, 1);
      ctx.strokeStyle = b.tell.color; ctx.lineWidth = 3;
      ctx.globalAlpha = settings.reducedMotion ? 0.8 : 0.5 + Math.sin(G.time * 18) * 0.22;
      ctx.beginPath(); ctx.arc(0, 0, 62 + progress * 12, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    ctx.textAlign = 'center';
    var barW = 220, bx = cx - barW / 2;
    if (b.tell) {
      ctx.font = 'bold 11px ui-monospace, monospace'; ctx.fillStyle = b.tell.color;
      ctx.fillText(b.tell.label, cx, b.y - 46);
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(bx, b.y - 41, barW, 4);
      ctx.fillStyle = b.tell.color;
      ctx.fillRect(bx, b.y - 41, barW * C.clamp(1 - b.tell.left / b.tell.total, 0, 1), 4);
    }
    if (b.kind === 'panel2') {
      var still = C.clamp(G.player.still, 0, 1);
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillStyle = still >= 1 ? '#7de0a8' : '#d9a441';
      ctx.fillText(still >= 1 ? 'VISION LOCKED — STRIKE NOW' : 'VISION CHECK — STAND STILL', cx, b.y - 58);
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(bx + 55, b.y - 55, 110, 3);
      ctx.fillStyle = still >= 1 ? '#7de0a8' : '#d9a441';
      ctx.fillRect(bx + 55, b.y - 55, 110 * still, 3);
    }
    ctx.font = '11px ui-monospace, monospace'; ctx.fillStyle = '#efe9d9';
    ctx.fillText(BOSS_NAMES[b.kind] || b.kind, cx, b.y - 16);
    ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(bx - 2, b.y - 12, barW + 4, 7);
    ctx.fillStyle = settings.highContrast ? '#ff7591' : '#c43d52';
    ctx.fillRect(bx, b.y - 11, barW * C.clamp(b.hp / b.maxHp, 0, 1), 5);
    if (G.player.relics.indexOf('salary') !== -1) {
      ctx.fillStyle = '#d9a441'; ctx.font = '9px ui-monospace, monospace';
      ctx.fillText('BAND: $60k–$95k (depending on vibes)', cx, b.y - 22);
    }
  }

  function drawShots() {
    for (var i = 0; i < G.shots.length; i++) {
      var s = G.shots[i];
      if (s.kind === 'saw') {
        ctx.save();
        ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
        ctx.rotate(G.time * 16);
        ctx.fillStyle = '#8fb6ff';
        ctx.beginPath(); ctx.arc(0, 0, s.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#efe9d9';
        ctx.fillRect(-s.w / 2 - 2, -2, s.w + 4, 4); ctx.fillRect(-2, -s.h / 2 - 2, 4, s.h + 4);
        ctx.fillStyle = '#ff7591'; ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      } else if (s.kind === 'highwave') {
        ctx.fillStyle = 'rgba(196,61,82,.35)'; ctx.fillRect(s.x - 4, s.y - 2, s.w + 8, s.h + 4);
        ctx.fillStyle = '#c43d52'; ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#ff7591'; ctx.fillRect(s.x + 2, s.y + 4, s.w - 4, 5);
      } else if (s.kind === 'referral') {
        ctx.fillStyle = 'rgba(217,164,65,.3)'; ctx.fillRect(s.x - 4, s.y + 1, s.w + 6, 10);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(s.x, s.y + 3, s.w, 6);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(s.x + s.w - 5, s.y + 1, 5, 10);
      } else if (s.kind === 'cover') {
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(s.x, s.y + 2, s.w, s.h - 3);
        ctx.strokeStyle = '#c43d52'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(s.x, s.y + 2); ctx.lineTo(s.x + s.w / 2, s.y + 7); ctx.lineTo(s.x + s.w, s.y + 2); ctx.stroke();
      } else if (s.kind === 'reference') {
        ctx.fillStyle = '#6fd6d2';
        ctx.beginPath(); ctx.moveTo(s.x + 6, s.y); ctx.lineTo(s.x + 12, s.y + 6); ctx.lineTo(s.x + 6, s.y + 12); ctx.lineTo(s.x, s.y + 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(s.x + 4, s.y + 4, 4, 4);
      } else if (s.kind === 'sheet') {
        ctx.fillStyle = '#7de0a8'; ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#070e0c'; ctx.fillRect(s.x + 3, s.y + 4, s.w - 6, 2); ctx.fillRect(s.x + 3, s.y + 8, s.w - 6, 2);
      } else if (s.kind === 'bracket') {
        ctx.fillStyle = '#6fd6d2'; ctx.font = 'bold 12px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText('{}', s.x + s.w / 2, s.y + 10);
      } else if (s.kind === 'vision') {
        ctx.strokeStyle = '#7de0a8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + s.h / 2, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#d9a441'; ctx.fillRect(s.x + 4, s.y + 4, 4, 4);
      } else if (s.kind === 'spam') {
        ctx.fillStyle = '#ffd070'; ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#511827'; ctx.fillRect(s.x + 2, s.y + 3, s.w - 4, 2); ctx.fillRect(s.x + 2, s.y + 7, s.w - 4, 2);
      } else {
        ctx.fillStyle = s.ghost ? '#c58cff' : '#efe9d9';
        ctx.fillRect(s.x, s.y + 1, s.w, s.h - 2);
        ctx.fillStyle = s.ghost ? '#3b1e54' : '#c43d52';
        ctx.fillRect(s.x + 2, s.y + 4, s.w - 4, 2);
      }
    }
  }

  function drawPickups() {
    for (var i = 0; i < G.pickups.length; i++) {
      var p = G.pickups[i];
      var y = p.y + Math.sin(p.t * 3) * 3;
      if (p.shrine) {
        ctx.fillStyle = 'rgba(217,164,65,.24)';
        ctx.beginPath(); ctx.arc(p.x + 8, y + 8, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7f8ba8'; ctx.fillRect(p.x - 4, p.y + 16, 24, 8);
      }
      if (p.kind === 'coffee') {
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(p.x + 2, y + 4, 11, 12);
        ctx.fillStyle = '#6b4d22'; ctx.fillRect(p.x + 4, y + 5, 7, 3);
        ctx.strokeStyle = '#efe9d9'; ctx.lineWidth = 2; ctx.strokeRect(p.x + 13, y + 6, 3, 6);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(p.x + 5, y - 1, 2, 3); ctx.fillRect(p.x + 9, y, 2, 2);
      } else if (p.kind === 'clout_orb') {
        ctx.fillStyle = '#6fd6d2';
        ctx.beginPath(); ctx.moveTo(p.x + 8, y); ctx.lineTo(p.x + 15, y + 8); ctx.lineTo(p.x + 8, y + 16); ctx.lineTo(p.x + 1, y + 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(p.x + 6, y + 5, 3, 3);
      } else if (p.kind === 'kudos_gem') {
        ctx.fillStyle = '#d9a441';
        ctx.beginPath(); ctx.arc(p.x + 8, y + 8, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd070'; ctx.fillRect(p.x + 6, y + 4, 4, 8);
      } else if (p.kind.indexOf('powerup_') === 0) {
        var pid = p.kind.slice(8);
        var pu = POWERUPS.filter(function (x) { return x.id === pid; })[0] || POWERUPS[0];
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.beginPath(); ctx.arc(p.x + 8, y + 8, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#100c18'; ctx.fillRect(p.x, y, 16, 16);
        ctx.strokeStyle = pu.color; ctx.lineWidth = 2; ctx.strokeRect(p.x, y, 16, 16);
        ctx.fillStyle = pu.color; ctx.font = 'bold 9px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText(pu.name.slice(0, 1), p.x + 8, y + 12);
      } else {
        ctx.fillStyle = '#1b2338'; ctx.fillRect(p.x, y, 16, 16);
        ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.5; ctx.strokeRect(p.x, y, 16, 16);
        ctx.fillStyle = '#6fd6d2'; ctx.font = 'bold 9px ui-monospace, monospace'; ctx.textAlign = 'center';
        var sym = p.kind === 'salary' ? '$' : p.kind === 'whisperer' ? 'W' : p.kind === 'portfolio' ? 'P' : 'T';
        ctx.fillText(sym, p.x + 8, y + 12);
      }
    }
  }

  function drawParticles() {
    for (var i = 0; i < G.particles.length; i++) {
      var q = G.particles[i];
      ctx.globalAlpha = C.clamp(q.life * 1.6, 0, 1);
      ctx.fillStyle = q.color;
      if (q.shape === 'paper') {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate((q.rot || 0) + G.time * 6);
        ctx.fillRect(-3, -2, 6, 4);
        ctx.restore();
      } else {
        var sz = q.size || 3;
        ctx.fillRect(q.x, q.y, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPops() {
    ctx.textAlign = 'center'; ctx.font = 'bold 11px ui-monospace, monospace';
    for (var i = 0; i < G.pops.length; i++) {
      var p = G.pops[i];
      if (!p.text) continue;
      ctx.globalAlpha = C.clamp(p.life * 1.4, 0, 1);
      ctx.fillStyle = '#050409'; ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(pal) {
    var p = G.player;
    ctx.fillStyle = 'rgba(5,4,9,.88)'; ctx.fillRect(0, 0, W, 58);
    ctx.strokeStyle = pal.edge; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(W, 58); ctx.stroke();
    ctx.strokeStyle = '#d9a441'; ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(W, 56); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.textAlign = 'left'; ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#9a91a8'; ctx.fillText('WILL TO LIVE', 16, 17);
    for (var i = 0; i < 8; i++) {
      var hx = 16 + i * 15, hy = 24;
      ctx.fillStyle = i < p.will ? '#c43d52' : 'rgba(196,61,82,.18)';
      ctx.fillRect(hx, hy, 11, 12);
      if (i < p.will) { ctx.fillStyle = '#ff7591'; ctx.fillRect(hx + 2, hy + 2, 3, 4); }
    }
    ctx.fillStyle = '#9a91a8'; ctx.fillText('CLOUT', 154, 17);
    ctx.fillStyle = 'rgba(111,214,210,.16)'; ctx.fillRect(154, 24, 100, 12);
    ctx.fillStyle = '#6fd6d2'; ctx.fillRect(154, 24, 100 * C.clamp(p.clout / p.maxClout, 0, 1), 12);
    ctx.strokeStyle = 'rgba(239,233,217,.25)'; ctx.strokeRect(154, 24, 100, 12);

    ctx.fillStyle = '#9a91a8'; ctx.fillText('LV ' + p.level + '  XP ' + p.xp + '/' + (p.level * 34), 274, 17);
    ctx.fillStyle = '#d9a441'; ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillText('KUDOS ' + G.kudos, 274, 40);

    var stageName = G.mode === 'rush' ? 'BOSS RUSH — ' + Math.min(G.rushIndex + 1, 7) + '/7'
      : G.mode === 'daily' ? 'DAILY RUN — ' + G.day : STAGES[G.stage].name + ' · ' + difficulty().name;
    ctx.textAlign = 'center'; ctx.font = '12px Georgia, serif'; ctx.fillStyle = '#efe9d9';
    ctx.fillText(stageName, W / 2, 23);
    ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = pal.accent;
    var detail = G.mode === 'rush'
      ? 'BOSS RUSH  •  ' + (G.boss && !G.boss.dead ? Math.ceil(G.boss.hp) + ' HP' : 'NEXT INTERVIEWER')
      : STAGES[G.stage].boss === 'waves'
        ? (G.wavesDone ? 'TAKE-HOME COMPLETE' : 'ASSIGNMENT ' + Math.min(6, G.wave) + '/6')
        : 'STREAK ' + G.streak + 's  •  BOSS ' + (G.boss && !G.boss.dead ? Math.ceil(G.boss.hp) + ' HP' : '—');
    ctx.fillText(C.formatTime(G.elapsedMs) + '  •  ' + detail, W / 2, 42);

    if (G.combo > 1) {
      ctx.textAlign = 'center'; ctx.fillStyle = '#d9a441'; ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText('x' + G.combo + ' STYLE', W / 2, 76);
      ctx.fillStyle = 'rgba(217,164,65,.2)'; ctx.fillRect(W / 2 - 45, 82, 90, 4);
      ctx.fillStyle = '#d9a441'; ctx.fillRect(W / 2 - 45, 82, 90 * C.clamp(G.comboTimer / 2.5, 0, 1), 4);
    }

    var padMode = inputMode === 'pad' && settings.gamepadPrompts;
    var activeBuffs = [];
    if (p.buffs.referral > 0) activeBuffs.push('REFERRAL ' + Math.ceil(p.buffs.referral) + 's');
    if (p.buffs.reference > 0) activeBuffs.push('HOMING ' + Math.ceil(p.buffs.reference) + 's');
    if (p.buffs.overclock > 0) activeBuffs.push('RUSH ' + Math.ceil(p.buffs.overclock) + 's');
    if (p.buffs.bypass > 0) activeBuffs.push('BYPASS ' + Math.ceil(p.buffs.bypass) + 's');
    if (p.shield > 0) activeBuffs.push('DARK ' + Math.ceil(p.shield) + 's');

    ctx.textAlign = 'right'; ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#9a91a8';
    ctx.fillText('COFFEE x' + p.coffee + '  ' + (padMode ? '[LT]' : '[1]') + '  •  WHIP ' + (padMode ? '[B]' : '[J]'), W - 16, 17);
    ctx.fillStyle = activeBuffs.length ? '#7de0a8' : '#d9a441';
    var shootText = activeBuffs.length ? activeBuffs.slice(0, 2).join(' + ') : 'COVER LETTER (UNLIMITED)';
    ctx.fillText(shootText + '  •  SHOOT ' + (padMode ? '[X]' : '[K/Z]'), W - 16, 39);
    if (p.relics.length) {
      ctx.fillStyle = '#6fd6d2'; ctx.font = '9px ui-monospace, monospace';
      ctx.fillText(p.relics.map(function (r) { return RELIC_NAMES[r] || r; }).join(' + '), W - 16, 53);
    }
    if (padMode) {
      ctx.fillStyle = '#6fd6d2'; ctx.font = '9px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('GAMEPAD: A JUMP  B WHIP  X SHOOT  LT COFFEE  START PAUSE', 16, 74);
    }
    ctx.textAlign = 'left';
  }

  function drawMessage() {
    var m = G.message;
    ctx.fillStyle = 'rgba(5,4,9,.86)'; ctx.fillRect(W / 2 - 300, H / 2 - 46, 600, 82);
    ctx.strokeStyle = '#d9a441'; ctx.globalAlpha = 0.65; ctx.strokeRect(W / 2 - 300, H / 2 - 46, 600, 82);
    ctx.globalAlpha = 0.25; ctx.strokeRect(W / 2 - 296, H / 2 - 42, 592, 74); ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#efe9d9'; ctx.font = '20px Georgia, serif';
    ctx.fillText(m.title, W / 2, H / 2 - 12, 560);
    if (m.sub) {
      ctx.fillStyle = '#c9c1d1'; ctx.font = '13px ui-monospace, monospace';
      ctx.fillText(m.sub, W / 2, H / 2 + 14, 560);
    }
  }

  function drawDeathVeil() {
    ctx.fillStyle = 'rgba(5,4,9,' + (0.35 + Math.min(0.45, G.deathTimer * 0.06)) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  /* ---------------------------------------------------------------- sharing */

  function challengeLink(day) {
    var base = String(window.location.href || '').split('#')[0];
    return base + '#challenge=daily-' + day;
  }

  function challengeDayFromHash() {
    var match = /(?:^#|&)challenge=daily-(\d{4}-\d{2}-\d{2})/.exec(String(window.location.hash || ''));
    if (!match) return '';
    /* A stale link must fall back to today's seed, which is the only seed the
     * leaderboard service will accept for a daily score. */
    return match[1] === C.utcDay(Date.now()) ? match[1] : '';
  }

  function loadChallenge() {
    var day = challengeDayFromHash();
    if (!day) return '';
    pendingMode = 'daily'; pendingSeed = C.dailySeed(day);
    startRun(false);
    showMessage('CHALLENGE ACCEPTED', 'Daily seed for ' + day + '.', 2.4);
    return day;
  }

  function copyText(text, btn) {
    function done() {
      if (btn) {
        var original = btn.textContent;
        btn.textContent = 'COPIED';
        setTimeout(function () { btn.textContent = original; }, 1600);
      }
      announce('Challenge link copied');
    }
    function fallback() {
      var field = el('textarea');
      field.value = text; field.readOnly = true;
      field.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(field); field.select();
      try { if (document.execCommand('copy')) done(); else announce('Copy unavailable in this browser'); }
      catch (err) { announce('Copy unavailable in this browser'); }
      field.remove();
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  function cardTextLines(g, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      if (!word) continue;
      var candidate = line ? line + ' ' + word : word;
      if (g.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
      if (line) { lines.push(line); line = ''; }
      /* Long unbroken names and values must also fit inside the card. */
      var chars = Array.from(word);
      for (var j = 0; j < chars.length; j++) {
        if (line && g.measureText(line + chars[j]).width > maxWidth) {
          lines.push(line); line = '';
        }
        line += chars[j];
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  function makeScorecard(result) {
    var card = document.createElement('canvas');
    var width = 560, scale = 2, center = width / 2, margin = 52;
    var g = card.getContext('2d');
    if (!g) return card;
    var ending = result.ending;
    var outcome = !result.won ? 'APPLICATION REJECTED'
      : ending === 'intern' ? 'UNPAID INTERN OFFER'
        : ending === 'final_rejection' || ending === 'freeze' || ending === 'internal' ? 'ROLE NO LONGER AVAILABLE'
        : ending === 'rush' ? 'PANEL GAUNTLET CLEARED' : 'OFFER LETTER (UNPAID)';
    var rank = G.serverRank || G.localRank || 0;
    var rows = [
      ['BOARD', C.BOARDS[result.run.board].label.toUpperCase()],
      ['RESULT', C.formatTime(result.timeMs) + '   ' + result.computed.score + ' PTS'],
      ['KILLS / BOSSES', result.computed.kills + ' / ' + result.computed.bosses],
      ['BEST STYLE', 'x' + result.computed.maxCombo],
      ['RANK', rank ? '#' + rank : 'UNRANKED'],
      ['MODE', result.run.mode + (result.run.mode === 'daily' ? '   ' + result.run.day
        : result.run.mode === 'classic' ? ' / ' + DIFFICULTIES[result.run.difficulty || 0].name : '')],
      ['SEED', String(result.run.seed)]
    ];
    var gag = outcomeLine(result);
    var rowFont = '13px ui-monospace, monospace';
    var nameFont = 'bold 24px Georgia, serif';
    var gagFont = 'italic 16px Georgia, serif';
    /* Measure first, then size the image to the content. Resizing resets canvas state. */
    g.font = nameFont;
    var nameLines = cardTextLines(g, C.sanitizeName(result.run.name || settings.name), width - margin * 2);
    g.font = rowFont;
    var measuredRows = rows.map(function (row) {
      return [cardTextLines(g, row[0], 142), cardTextLines(g, row[1], width - margin * 2 - 162)];
    });
    g.font = gagFont;
    var gagLines = cardTextLines(g, gag, width - margin * 2 - 32);
    var nameY = 160, outcomeY = nameY + (nameLines.length - 1) * 29 + 34;
    var rowY = outcomeY + 35, rowHeights = measuredRows.map(function (row) {
      return Math.max(row[0].length, row[1].length) * 19 + 15;
    });
    var gagY = rowY + rowHeights.reduce(function (a, b) { return a + b; }, 0) + 8;
    var gagHeight = 24 + gagLines.length * 22;
    var footerY = gagY + gagHeight + 30, height = footerY + 30;
    card.width = width * scale; card.height = height * scale;
    g.scale(scale, scale);
    var grad = g.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#100c18'); grad.addColorStop(1, '#24101c');
    g.fillStyle = grad; g.fillRect(0, 0, width, height);
    g.strokeStyle = 'rgba(217,164,65,.65)'; g.lineWidth = 2; g.strokeRect(18, 18, width - 36, height - 36);
    g.textAlign = 'center';
    g.fillStyle = '#efe9d9'; g.font = '38px Georgia, serif'; g.fillText('JOBVANIA', center, 78);
    g.fillStyle = '#d9a441'; g.font = '11px ui-monospace, monospace';
    g.fillText('SYMPHONY OF REJECTION', center, 102);
    g.fillStyle = 'rgba(217,164,65,.4)'; g.fillRect(margin, 120, width - margin * 2, 1);
    g.fillStyle = '#efe9d9'; g.font = nameFont;
    nameLines.forEach(function (line, i) { g.fillText(line, center, nameY + i * 29); });
    g.fillStyle = result.won ? '#6fd6d2' : '#c43d52';
    g.font = '14px ui-monospace, monospace'; g.fillText(outcome, center, outcomeY);
    g.font = rowFont;
    var y = rowY;
    measuredRows.forEach(function (row, i) {
      g.textAlign = 'left'; g.fillStyle = '#9a91a8';
      row[0].forEach(function (line, j) { g.fillText(line, margin, y + j * 19); });
      g.textAlign = 'right'; g.fillStyle = '#e8e2d4';
      row[1].forEach(function (line, j) { g.fillText(line, width - margin, y + j * 19); });
      y += rowHeights[i];
    });
    g.fillStyle = 'rgba(196,61,82,.12)'; g.fillRect(margin, gagY, width - margin * 2, gagHeight);
    g.strokeStyle = 'rgba(196,61,82,.5)'; g.lineWidth = 1;
    g.strokeRect(margin, gagY, width - margin * 2, gagHeight);
    g.textAlign = 'center'; g.fillStyle = '#e8e2d4';
    g.font = gagFont;
    gagLines.forEach(function (line, i) { g.fillText(line, center, gagY + 24 + i * 22); });
    g.fillStyle = '#9a91a8'; g.font = '9px ui-monospace, monospace';
    g.fillText('NO TRACKING  •  STRICT CSP  •  v' + C.VERSION, center, footerY);
    return card;
  }

  function downloadScorecard(result) {
    if (!result) return;
    var name = 'jobvania-' + result.run.mode + '-' +
      (result.run.mode === 'daily' ? result.run.day : result.run.seed) + '.png';
    function save(href, revoke) {
      var link = el('a');
      link.href = href; link.download = name;
      document.body.appendChild(link); link.click(); link.remove();
      if (revoke) setTimeout(function () { URL.revokeObjectURL(href); }, 2000);
      announce('Scorecard saved as an image');
    }
    try {
      var card = makeScorecard(result);
      if (card.toBlob) card.toBlob(function (blob) {
        if (blob) save(URL.createObjectURL(blob), true);
        else save(card.toDataURL('image/png'), false);
      }, 'image/png');
      else save(card.toDataURL('image/png'), false);
    } catch (err) { announce('Scorecard unavailable in this browser'); }
  }

  function shareBlock() {
    var wrap = el('div', null, 'share');
    wrap.appendChild(el('h3', 'Share the outcome'));
    var row = el('div', null, 'row');
    row.appendChild(button('SAVE SCORECARD', function () { downloadScorecard(G.result); }, 'ghost'));
    if (G.mode === 'daily') {
      var link = challengeLink(G.day);
      wrap.appendChild(el('p', 'Same seed, same castle. Send this link to a friend:', 'status'));
      wrap.appendChild(el('code', link, 'challenge-link'));
      row.appendChild(button('COPY DAILY LINK', function () { copyText(link, this); }, 'ghost'));
    }
    wrap.appendChild(row);
    return wrap;
  }

  /* --------------------------------------------------------------- overlays */

  var mailReturnTo = 'title';

  function hideOverlay() {
    overlay.hidden = true; overlay.innerHTML = ''; overlayKind = '';
    if (document.activeElement && overlay.contains(document.activeElement)) document.activeElement.blur();
  }
  function showOverlay(kind) {
    if (kind === 'mailbox' && overlayKind && overlayKind !== 'mailbox') mailReturnTo = overlayKind;
    overlay.hidden = false;
    overlayKind = kind;
    overlay.scrollTop = 0;
    if (kind === 'title') renderTitle();
    else if (kind === 'controls') renderControls();
    else if (kind === 'pause') renderPause();
    else if (kind === 'settings') renderSettings();
    else if (kind === 'dead') renderDead();
    else if (kind === 'won') renderWon();
    else if (kind === 'mailbox') renderMailbox();
    else if (kind === 'leaderboard') renderLeaderboard(G ? G.board : 'streak');
    var first = menuButtons()[0];
    if (first) first.focus({ preventScroll: true });
  }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(label, fn, cls) {
    var b = el('button', label, cls);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  function panel(title) {
    overlay.innerHTML = '';
    var box = el('div', null, 'panel');
    box.setAttribute('role', 'document');
    var h = el('h2', title); h.id = 'overlay-title'; box.appendChild(h);
    overlay.appendChild(box);
    return box;
  }

  function mailboxLabel() {
    var unread = unreadMailCount();
    return unread > 0 ? 'LINKEDOUT MAILBOX (' + unread + ' NEW)' : 'LINKEDOUT MAILBOX';
  }

  function renderTitle() {
    var box = panel('Jobvania');
    box.appendChild(el('p', 'Campaign difficulty: ' + DIFFICULTIES[campaignDifficulty].name, 'status'));
    box.appendChild(el('p', '2026/27 Edition: dodge ghost jobs, CV-rewrite grifters, and endless panels.', 'flavor'));
    box.appendChild(el('p', 'Punch the system, never the recruiters. Unlimited cover-letter fire + field powerups.'));
    var menu = el('div', null, 'menu');
    var hasSave = !!readSave();
    menu.appendChild(button(hasSave ? 'CONTINUE APPLICATION' : 'BEGIN APPLICATION', function () { startRun(hasSave); }, 'primary'));
    menu.appendChild(button('BOSS RUSH', function () { startMode('rush'); }));
    menu.appendChild(button('DAILY RUN — ' + C.utcDay(Date.now()), function () { startMode('daily'); }));
    menu.appendChild(button(mailboxLabel(), function () { mailReturnTo = 'title'; showOverlay('mailbox'); }));
    menu.appendChild(button('CONTROLS', function () { showOverlay('controls'); }));
    menu.appendChild(button('LEADERBOARD', function () { showOverlay('leaderboard'); }));
    menu.appendChild(button('SETTINGS', function () { showOverlay('settings'); }));
    box.appendChild(menu);
    box.appendChild(el('p', 'Tip: real recruiters never charge you to rewrite your CV.', 'flavor'));
  }

  function renderMailbox() {
    var box = panel('LinkedOut Mailbox');
    box.appendChild(el('p', 'Your 2026/27 inbox: fake recruiters, ghost jobs, and one actual human.', 'status'));
    var wrap = el('div', null, 'mailbox');
    var list = el('div', null, 'mail-list');
    var body = el('div', null, 'mail-body');
    var visible = LINKEDOUT_MAIL.filter(function (m) { return !mailState.spammed[m.id]; });
    if (!visible.length) {
      box.appendChild(el('p', 'Inbox zero achieved! (14 new CV-writer DMs are already queuing.)', 'flavor'));
    } else {
      if (mailState.selected >= visible.length) mailState.selected = 0;
      var current = visible[mailState.selected];
      mailState.read[current.id] = true;
      visible.forEach(function (m, idx) {
        var unread = !mailState.read[m.id];
        var cls = 'mail-item' + (idx === mailState.selected ? ' primary' : unread ? ' unread' : '');
        var item = button('[' + m.tag + '] ' + m.subject, function () {
          mailState.selected = idx;
          renderMailbox();
        }, cls);
        list.appendChild(item);
      });
      body.appendChild(el('span', current.tag, 'mail-tag'));
      body.appendChild(el('p', 'From: ' + current.from, 'status'));
      body.appendChild(el('p', current.subject, 'flavor'));
      body.appendChild(el('div', fillLetter(current.body), 'letter'));
      var actions = el('div', null, 'row');
      actions.style.marginTop = '8px';
      if (current.id !== 'human') {
        actions.appendChild(button('REPORT AS SPAM', function () {
          mailState.spammed[current.id] = true;
          renderMailbox();
        }, 'ghost'));
      }
      body.appendChild(actions);
      wrap.appendChild(list);
      wrap.appendChild(body);
      box.appendChild(wrap);
    }
    var footerMenu = el('div', null, 'menu inline');
    footerMenu.appendChild(button('BACK', function () { showOverlay(mailReturnTo || 'title'); }, 'ghost'));
    box.appendChild(footerMenu);
  }

  function renderControls() {
    var box = panel('Controls');
    var keysGrid = el('div', null, 'keys');
    var rows = [
      ['A / D or ← →', 'Move'], ['W / Space / ↑', 'Jump (hold for higher)'],
      ['S or ↓', 'Duck · Down+Jump to drop through ledge'],
      ['J or X', 'Resume Slam (whip · deflects papers)'],
      ['K / C / Z / Click', 'Shoot Cover Letter (unlimited ammo!)'],
      ['1 or F', 'Drink coffee (+2 will)'],
      ['P / Esc', 'Pause'], ['M', 'Mute and open settings']
    ];
    rows.forEach(function (r) { keysGrid.appendChild(el('kbd', r[0])); keysGrid.appendChild(el('span', r[1])); });
    box.appendChild(keysGrid);
    box.appendChild(el('h3', 'Powerups (field drops & Clout Overdrive)'));
    POWERUPS.forEach(function (pu) {
      box.appendChild(el('p', pu.name + ' (' + pu.dur + 's) — ' + pu.hint));
    });
    box.appendChild(el('h3', 'Gamepad (standard mapping)'));
    var padGrid = el('div', null, 'keys');
    var padRows = [
      ['Left stick / D-pad', 'Move'], ['A / Cross', 'Jump · confirm'],
      ['B / Circle', 'Whip · back'], ['X / Square', 'Shoot (unlimited)'],
      ['LT / RT', 'Coffee'], ['Start', 'Pause · switch active pad'],
      ['D-pad in menus', 'Move focus']
    ];
    padRows.forEach(function (r) { padGrid.appendChild(el('kbd', r[0])); padGrid.appendChild(el('span', r[1])); });
    box.appendChild(padGrid);
    box.appendChild(el('h3', 'Relics & Reading the room'));
    box.appendChild(el('p', 'Whip filing cabinets for powerups, clout, and coffee. Friendly human recruiters share tips and supplies (fake CV-writer bots fire spam!). Parry HIRING MANAGER during CULTURE FIT, stand still for DIRECTOR OF VISION, and duck [S / ↓] under Rejectionula\'s Phase 2 wave.'));
    box.appendChild(button('BACK', function () { showOverlay(G && G.screen === 'paused' ? 'pause' : 'title'); }, 'ghost'));
  }

  function renderPause() {
    var box = panel('Application paused');
    box.appendChild(el('p', 'Your status has not changed.', 'flavor'));
    var menu = el('div', null, 'menu');
    menu.appendChild(button('RESUME', togglePause, 'primary'));
    menu.appendChild(button(mailboxLabel(), function () { mailReturnTo = 'pause'; showOverlay('mailbox'); }));
    menu.appendChild(button('CONTROLS', function () { showOverlay('controls'); }));
    menu.appendChild(button('SETTINGS', function () { showOverlay('settings'); }));
    menu.appendChild(button('WITHDRAW APPLICATION', function () { clearSave(); startRun(false); }, 'ghost'));
    box.appendChild(menu);
  }

  function renderSettings() {
    var box = panel('Settings');
    var items = [
      ['muted', 'Mute sound'], ['reducedMotion', 'Reduced motion'], ['highContrast', 'High contrast'],
      ['rumble', 'Controller rumble'], ['gamepadPrompts', 'Controller button prompts']
    ];
    items.forEach(function (item) {
      var b = button((settings[item[0]] ? 'ON — ' : 'OFF — ') + item[1], function () {
        settings[item[0]] = !settings[item[0]]; saveSettings(); renderSettings();
      });
      b.setAttribute('aria-pressed', String(!!settings[item[0]]));
      box.appendChild(b);
    });
    box.appendChild(el('h3', 'Display name (leaderboard + rejection letters)'));
    var row = el('div', null, 'row');
    var input = el('input');
    input.type = 'text'; input.maxLength = 18; input.value = settings.name;
    input.setAttribute('aria-label', 'Leaderboard display name');
    var nameStatus = el('p', 'Saved as ' + settings.name, 'status');
    var nameControl = bindNameInput(input, nameStatus);
    row.appendChild(input);
    row.appendChild(button('SAVE', function () { nameControl.commit(); }, 'ghost'));
    box.appendChild(row);
    box.appendChild(nameStatus);
    box.appendChild(el('p', 'Names are filtered to plain characters. No markup, no control characters, no bidi tricks.', 'status'));
    box.appendChild(button('BACK', function () { showOverlay(G && G.screen !== 'title' ? 'pause' : 'title'); }, 'ghost'));
  }

  function stat(label, value) {
    var s = el('div', null, 'stat');
    s.appendChild(el('small', label));
    s.appendChild(el('b', String(value)));
    return s;
  }

  function fillLetter(template) {
    var name = C.sanitizeName(settings.name || 'ANON');
    var stage = G && STAGES[G.stage] ? STAGES[G.stage].name.toLowerCase() : 'the position';
    return String(template).replace(/\{name\}/g, name).replace(/\{stage\}/g, stage);
  }

  function currentRejection() {
    var index = G ? Math.max(0, G.deaths - 1) : 0;
    var offset = G ? G.seed : 0;
    return fillLetter(REJECTION_LETTERS[(offset + index) % REJECTION_LETTERS.length]);
  }

  function renderDead() {
    var box = panel('Added to Talent Pool');
    box.appendChild(el('p', outcomeLine(G.result), 'flavor'));
    box.appendChild(el('div', currentRejection(), 'letter'));
    var bar = el('div', null, 'stat');
    bar.style.marginTop = '6px';
    bar.appendChild(el('small', 'Will to live'));
    var meter = el('div'); meter.style.cssText = 'height:6px;background:rgba(196,61,82,.18);margin-top:4px';
    var fill = el('div'); fill.style.cssText = 'height:100%;width:100%;background:#c43d52;transition:width .2s linear';
    meter.appendChild(fill); bar.appendChild(meter); box.appendChild(bar);
    var stats = el('div', null, 'stats');
    stats.appendChild(stat('Time', C.formatTime(G.result.timeMs)));
    stats.appendChild(stat('Kudos', G.result.kudos));
    stats.appendChild(stat('Kills', G.result.computed.kills));
    box.appendChild(stats);
    box.appendChild(submitBlock());
    box.appendChild(shareBlock());
    var menu = el('div', null, 'menu inline');
    menu.appendChild(button('APPLY AGAIN', restartFromCheckpoint, 'primary'));
    menu.appendChild(button('CHECK STATUS', function () {
      overlay.innerHTML = '';
      var statusBox = panel('Application status');
      var index = G.statusIndex++ % STATUS_UPDATES.length;
      statusBox.appendChild(el('p', fillLetter(STATUS_UPDATES[index]), 'flavor'));
      statusBox.appendChild(button('BACK', function () { showOverlay('dead'); }, 'ghost'));
    }, 'ghost'));
    menu.appendChild(button(mailboxLabel(), function () { mailReturnTo = 'dead'; showOverlay('mailbox'); }, 'ghost'));
    box.appendChild(menu);
    G.deathFill = fill;
  }

  function renderWon() {
    var title = G.ending === 'intern' ? 'Unpaid Intern Offer'
      : G.ending === 'final_rejection' ? 'A Letter from Hiring'
      : G.ending === 'freeze' ? 'Hiring Freeze'
      : G.ending === 'internal' ? 'Internal Candidate'
      : G.ending === 'rush' ? 'Panel Gauntlet Cleared'
      : 'Offer Letter';
    var box = panel(title);
    if (G.ending === 'final_rejection') {
      box.appendChild(el('div', 'Dear ' + C.sanitizeName(settings.name) + ',\n\nThank you for defeating Count Rejectionula. After careful consideration, we hired the hiring manager’s wife’s nephew’s neighbour. They bring a wealth of relevant family connections.\n\nYour next application begins at the start of the castle. We look forward to reviewing it with higher expectations.\n\nKind regards,\nThe Hiring Committee', 'letter'));
      box.appendChild(el('p', 'Next campaign: ' + DIFFICULTIES[campaignDifficulty].name, 'flavor'));
    } else if (G.ending === 'intern') {
      box.appendChild(el('div', 'Dear ' + C.sanitizeName(settings.name) + ',\n\nCongratulations! We are delighted to offer you the position of Unpaid Intern. Your compensation package includes exposure, valuable experience, and permission to purchase your own uniform.\n\nPlease pay for mandatory training, your access badge, and the company-branded cape before your first shift. Training hours are unpaid.\n\nWelcome to the team!\nThe Hiring Committee', 'letter'));
    } else if (G.ending === 'rush') {
      box.appendChild(el('p', 'Seven interviewers, back to back. The only thing faster than your rise was the rejection email that followed.', 'flavor'));
    } else if (G.ending === 'freeze') {
      box.appendChild(el('p', 'You survived six take-home assignments without a single coffee. Count Rejectionula falls.', 'flavor'));
      box.appendChild(el('p', 'Then the recruiter emails: "The role was put on a hiring freeze." The castle is still hiring, though.', 'danger'));
    } else if (G.ending === 'internal') {
      box.appendChild(el('p', 'An internal candidate walked past you and the boss bar dropped to zero. Nobody saw it happen.', 'danger'));
    } else {
      box.appendChild(el('p', 'You defeated Count Rejectionula. The offer is unpaid, but the exposure is invaluable.', 'flavor'));
    }
    var stats = el('div', null, 'stats');
    stats.appendChild(stat('Time', C.formatTime(G.result.timeMs)));
    stats.appendChild(stat('Kudos', G.result.kudos));
    stats.appendChild(stat('Kills', G.result.computed.kills));
    stats.appendChild(stat('Bosses', G.result.computed.bosses));
    stats.appendChild(stat('Best style', 'x' + G.result.computed.maxCombo));
    box.appendChild(stats);
    box.appendChild(submitBlock());
    box.appendChild(shareBlock());
    var menu = el('div', null, 'menu inline');
    menu.appendChild(button(G.ending === 'final_rejection' || G.ending === 'intern' ? 'CONTINUE TO NEW APPLICATION' : 'NEW APPLICATION', function () {
      if (G.mode === 'rush') startMode('rush');
      else if (G.mode === 'daily') startMode('daily');
      else startRun(false);
    }, 'primary'));
    menu.appendChild(button('LEADERBOARD', function () { showOverlay('leaderboard'); }));
    menu.appendChild(button(mailboxLabel(), function () { mailReturnTo = 'won'; showOverlay('mailbox'); }, 'ghost'));
    box.appendChild(menu);
  }

  function submitBlock() {
    var wrap = el('div');
    wrap.appendChild(el('h3', 'Post your result'));
    var row = el('div', null, 'row');
    var input = el('input');
    input.type = 'text'; input.maxLength = 18; input.value = settings.name;
    input.setAttribute('aria-label', 'Display name for leaderboard');
    var nameStatus = el('p', 'Saved as ' + settings.name, 'status');
    var nameControl = bindNameInput(input, nameStatus);
    row.appendChild(input);
    var select = el('select');
    select.setAttribute('aria-label', 'Leaderboard to post to');
    var allowed = G.mode === 'rush' ? ['rush'] : G.mode === 'daily' ? ['daily'] : ['streak', 'speed', 'combo'];
    allowed.forEach(function (board) {
      var option = el('option', C.BOARDS[board].label);
      option.value = board;
      if (board === G.result.run.board) option.selected = true;
      select.appendChild(option);
    });
    select.addEventListener('change', function () {
      G.result.run.board = select.value;
      G.result.computed = C.computeRun(G.result.run) || G.result.computed;
      G.board = select.value;
    });
    row.appendChild(select);
    var btn = button('SUBMIT SCORE', function () {
      nameControl.commit();
      submitScore(btn);
    }, 'primary');
    row.appendChild(btn);
    wrap.appendChild(row);
    wrap.appendChild(nameStatus);
    var status = el('p', 'Scores are recomputed by the server from your run log. Local board always works offline.', 'status');
    wrap.appendChild(status);
    btn._status = status;
    return wrap;
  }

  function localBoard() {
    try {
      var parsed = JSON.parse(localStorage.getItem(C.STORAGE.board) || '{}');
      if (!parsed || parsed.schema !== C.SAVE_SCHEMA || !Array.isArray(parsed.entries)) return [];
      return parsed.entries.filter(function (e) {
        return e && typeof e.name === 'string' && Number.isFinite(e.score) && Boolean(C.BOARDS[e.board]);
      }).slice(0, 20);
    } catch (err) { return []; }
  }
  function readBoard() { return localBoard(); }

  function saveLocalScore(entry) {
    var entries = localBoard();
    entries.push(entry);
    entries.sort(function (a, b) { return C.BOARDS[a.board].better === 'low' ? a.score - b.score : b.score - a.score; });
    try { localStorage.setItem(C.STORAGE.board, JSON.stringify({ schema: C.SAVE_SCHEMA, entries: entries.slice(0, 20) })); }
    catch (err) { /* ignore */ }
  }

  function submitScore(btn) {
    if (!G || !G.result) return;
    var result = G.result;
    if (result.run.durationMs < 30000) {
      var note = btn && btn._status;
      if (note) note.textContent = 'Runs under 30 seconds cannot be posted.';
      return;
    }
    var entry = { board: result.run.board, name: settings.name, score: result.computed.score,
      timeMs: result.timeMs, source: 'local', at: Date.now(),
      id: result.run.checksum + '-' + Date.now() };
    saveLocalScore(entry);
    G.localBoard = readBoard();
    var ranked = G.localBoard.filter(function (e) { return e.board === entry.board; })
      .sort(function (a, b) { return C.BOARDS[entry.board].better === 'low' ? a.score - b.score : b.score - a.score; });
    var localIndex = ranked.findIndex(function (e) { return e.id === entry.id; });
    G.localRank = localIndex === -1 ? 0 : localIndex + 1;
    if (btn) { btn.disabled = true; btn.textContent = 'POSTED LOCALLY'; }
    var status = btn && btn._status;
    if (status) status.textContent = 'Posted locally. Verifying with server…';
    postToServer(result, status);
  }

  var API = 'http://localhost:8787';

  function postToServer(result, status) {
    var owner = G;
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 4000);
    fetch(API + '/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: '{}', signal: controller.signal, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('session'); return r.json(); })
      .then(function (session) {
        if (!session || typeof session.token !== 'string') throw new Error('session token');
        var run = Object.assign({}, result.run, { token: session.token });
        return fetch(API + '/api/scores', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(run), signal: controller.signal, cache: 'no-store'
        });
      })
      .then(function (r) {
        if (r.status === 400 || r.status === 413 || r.status === 429) {
          return r.json().then(function (payload) { throw new Error('rejected: ' + (payload.reason || 'invalid run')); });
        }
        if (!r.ok) throw new Error('submit');
        return r.json();
      })
      .then(function (payload) {
        if (status) status.textContent = 'Verified by server. Rank #' + (payload.rank || '?') + ' on ' + result.run.board + '.';
        G.submitState = 'verified';
        if (owner) { owner.serverRank = payload.rank || 0; owner.submitState = 'verified'; }
        G.leaderboardNote = status ? status.textContent : 'Verified by server.';
        if (G === owner && (G.screen === 'won' || G.screen === 'dead')) showOverlay('leaderboard');
      })
      .catch(function (err) {
        var rejected = String(err && err.message || '').indexOf('rejected:') === 0;
        var note = rejected
          ? 'Server rejected the run: ' + err.message.slice(9) + '. Only the local board keeps it.'
          : 'Posted locally. Server unavailable — the run stays on this device.';
        if (status) status.textContent = note;
        G.leaderboardNote = note;
        G.submitState = 'local';
        if (G === owner && (G.screen === 'won' || G.screen === 'dead')) showOverlay('leaderboard');
      })
      .finally(function () { clearTimeout(timer); });
  }

  function renderLeaderboard(board) {
    G = G || { board: 'streak', localBoard: readBoard() };
    G.board = Boolean(C.BOARDS[board]) ? board : 'streak';
    var box = panel('Leaderboard');
    var tabs = el('div', null, 'tabs');
    Object.keys(C.BOARDS).forEach(function (b) {
      var t = button(C.BOARDS[b].label, function () { renderLeaderboard(b); }, G.board === b ? 'primary' : 'ghost');
      tabs.appendChild(t);
    });
    box.appendChild(tabs);
    box.appendChild(el('p', C.BOARDS[G.board].label + (C.BOARDS[G.board].better === 'low' ? ' — lowest wins' : ' — highest wins')));
    if (G.leaderboardNote) box.appendChild(el('p', G.leaderboardNote, 'status'));
    var table = el('table');
    var thead = el('thead'); var hrow = el('tr');
    ['#', 'NAME', 'SCORE', 'SOURCE'].forEach(function (h) { hrow.appendChild(el('th', h)); });
    thead.appendChild(hrow); table.appendChild(thead);
    var tbody = el('tbody');
    var entries = readBoard().filter(function (e) { return e.board === G.board; });
    entries.sort(function (a, b) { return C.BOARDS[G.board].better === 'low' ? a.score - b.score : b.score - a.score; });
    if (!entries.length) {
      var tr = el('tr'); var td = el('td', 'No scores yet. Be the first.', 'name'); td.colSpan = 4; tr.appendChild(td); tbody.appendChild(tr);
    }
    entries.slice(0, 12).forEach(function (e, i) {
      var tr = el('tr');
      tr.appendChild(el('td', String(i + 1), 'rank'));
      tr.appendChild(el('td', C.sanitizeName(e.name), 'name'));
      tr.appendChild(el('td', C.BOARDS[G.board].better === 'low' ? C.formatTime(e.score) : String(e.score), 'value'));
      tr.appendChild(el('td', e.source === 'server' ? 'VERIFIED' : 'LOCAL', 'status'));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody); box.appendChild(table);
    box.appendChild(el('p', 'Fetching server rows when the optional leaderboard service is running.', 'source'));
    box.appendChild(button('BACK', function () { showOverlay(G.screen === 'won' || G.screen === 'dead' ? (G.screen === 'won' ? 'won' : 'dead') : 'title'); }, 'ghost'));
    loadRemoteBoard(G.board, tbody, box);
  }

  function loadRemoteBoard(board, tbody, box) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 2500);
    fetch(API + '/api/scores?board=' + encodeURIComponent(board) + '&limit=12', { signal: controller.signal, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('offline'); return r.json(); })
      .then(function (data) {
        if (!data || !Array.isArray(data.scores) || board !== G.board) return;
        tbody.innerHTML = '';
        if (!data.scores.length) {
          var tr = el('tr'); var td = el('td', 'No verified scores yet.', 'name'); td.colSpan = 4; tr.appendChild(td); tbody.appendChild(tr);
        }
        data.scores.forEach(function (entry, i) {
          var tr = el('tr');
          tr.appendChild(el('td', String(i + 1), 'rank'));
          tr.appendChild(el('td', C.sanitizeName(entry.name), 'name'));
          tr.appendChild(el('td', C.BOARDS[board].better === 'low' ? C.formatTime(entry.score) : String(entry.score), 'value'));
          tr.appendChild(el('td', 'VERIFIED', 'status'));
          tbody.appendChild(tr);
        });
      })
      .catch(function () { /* offline is a supported mode */ })
      .finally(function () { clearTimeout(timer); });
  }

  /* ------------------------------------------------------------------- loop */

  function frame(now) {
    /* Schedule first so one bad frame cannot permanently stop the loop. */
    requestAnimationFrame(frame);
    pollPad(now);
    if (!lastFrame) lastFrame = now;
    var dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (G && G.screen === 'playing') {
      accum += dt;
      var guard = 0;
      while (accum >= 1 / 120 && guard++ < 8) { update(1 / 120); accum -= 1 / 120; }
    } else accum = 0;
    if (G && G.screen === 'dead') {
      G.deathTimer += dt;
      if (G.deathFill) G.deathFill.style.width = Math.max(0, 100 - G.deathTimer * 3.2) + '%';
    }
    render();
  }

  renderTitle();
  loadChallenge();
  requestAnimationFrame(frame);

  /* Exposed only for the headless smoke test; no game logic reads this hook. */
  window.__jobvania = {
    get state() { return G; },
    start: function () { startRun(false); },
    startMode: function (mode) { startMode(mode); },
    setName: function (name) { settings.name = C.sanitizeName(name); saveSettings(); },
    die: function () { die(); },
    restart: function () { restartFromCheckpoint(); },
    core: C,
    key: function (name, down) { if (down && !keys[name]) edges[name] = true; keys[name] = !!down; },
    step: function (seconds) { var n = Math.ceil(seconds * 120); for (var i = 0; i < n; i++) update(1 / 120); },
    render: function () { render(); },
    poll: function () { pollPad(performance.now()); },
    togglePause: function () { togglePause(); },
    loadChallenge: function () { return loadChallenge(); },
    challengeLink: function (day) { return challengeLink(day || C.utcDay(Date.now())); },
    scorecardUrl: function () { return G && G.result ? makeScorecard(G.result).toDataURL('image/png') : ''; },
    spawnEnemy: function (type, x, y) { if (G) spawnEnemy(type, x, y); },
    get inputMode() { return inputMode; },
    get padIndex() { return pad.index; }
  };
})();
