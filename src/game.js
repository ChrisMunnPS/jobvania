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
    { name: 'GATEHOUSE OF THE ATS', sub: 'Where keywords go to die', len: 3600, mix: ['filter', 'intern', 'screener'], boss: 'shredder',
      props: ['desk', 'scanner', 'plant'], fog: 'rgba(120,150,210,.05)' },
    { name: 'CATACOMBS OF GHOSTING', sub: 'Read receipts are a myth', len: 4000, mix: ['ghost', 'filter', 'drone'], boss: 'wraith',
      props: ['tomb', 'candle', 'cobweb'], fog: 'rgba(170,110,220,.06)' },
    { name: 'PANEL INTERVIEW CRYPT', sub: 'Four rounds of eye contact', len: 4400, mix: ['intern', 'micromanager', 'screener'], boss: 'panel',
      props: ['chair', 'desk', 'screen'], fog: 'rgba(110,210,160,.05)' },
    { name: 'TOWER OF TAKE-HOME', sub: 'Six assignments, no compensation', len: 3900, mix: ['intern', 'filter', 'drone', 'micromanager'], boss: 'waves',
      props: ['laptop', 'papers', 'coffee'], fog: 'rgba(255,208,112,.05)' },
    { name: 'THRONE OF REJECTION', sub: 'Count Rejectionula awaits', len: 3400, mix: ['ghost', 'micromanager', 'screener', 'drone'], boss: 'dracula',
      props: ['banner', 'throne', 'chains'], fog: 'rgba(255,90,120,.06)' }
  ];

  var WEAPONS = [
    { id: 'cover', name: 'COVER LETTER', cost: 0, hint: 'Unlimited paper projectile. Low damage.', glyph: 'X' },
    { id: 'referral', name: 'REFERRAL WHIP', cost: 0, hint: 'Unlimited piercing shot. Low damage, ignores gatekeepers.', glyph: 'X' },
    { id: 'darkmode', name: 'DARK MODE', cost: 3, hint: '6s shield vs ghosting', glyph: 'X' },
    { id: 'reference', name: 'REFERENCE CHECK', cost: 0, hint: 'Unlimited homing shot. Low damage.', glyph: 'X' },
    { id: 'standup', name: 'STANDUP MEETING', cost: 5, hint: 'Staggers every enemy on screen.', glyph: 'X' },
    { id: 'bypass', name: 'ATS BYPASS', cost: 7, hint: 'Dash through gatekeepers.', glyph: 'X' }
  ];

  var RELIC_IDS = ['salary', 'whisperer', 'portfolio', 'timezone'];
  var RELIC_NAMES = {
    salary: 'SALARY TRANSPARENCY', whisperer: 'ATS WHISPERER',
    portfolio: 'PORTFOLIO', timezone: 'TIMEZONE DIFFERENCE'
  };

  var RECRUITER_POWERUPS = [
    { id: 'coffee', name: 'RECRUITER COFFEE', msg: '+2 will to live', color: '#d9a441' },
    { id: 'clout', name: 'NETWORKING BOOST', msg: '+4 clout', color: '#6fd6d2' },
    { id: 'shield', name: 'CONTRACTOR ARMOUR', msg: '8s damage buffer', color: '#9b6bd6' },
    { id: 'speed', name: 'FAST-TRACK', msg: '10s speed boost', color: '#7de0a8' }
  ];

  var DIFFICULTY = {
    normal: { label: 'NORMAL', enemyHp: 1, enemyDmg: 1, enemySpeed: 1, bossHp: 1 },
    medium: { label: 'MEDIUM', enemyHp: 1.4, enemyDmg: 1, enemySpeed: 1.12, bossHp: 1.3 },
    hard:   { label: 'HARD',   enemyHp: 1.8, enemyDmg: 2, enemySpeed: 1.22, bossHp: 1.6 }
  };

  var ROUTES = {
    archive: { name: 'Records Corridor', description: 'Stepped ledges and a free coffee cache. A quieter walk.' },
    network: { name: 'Networking Stairs', description: 'Extra gatekeepers guard a recruiter boost. More action, more rewards.' },
    ghost: { name: 'Ghost Listing Passage', description: 'High ledges and ghost patrols lead to a shield cache.' }
  };
  var ENCOUNTERS = [
    { title: 'Salary Negotiation', text: 'Finance has approved a salary band. Unfortunately it is a brass band playing in the next room.',
      choices: [['Request a coffee break', 'coffee'], ['Ask for the budget in writing', 'clout']] },
    { title: 'Calendar Invitation', text: 'A meeting about reducing meetings has been booked for three hours.',
      choices: [['Accept the short version', 'shield'], ['Decline and leave early', 'speed']] },
    { title: 'LinkedOut Message', text: 'A recruiter offers to endorse your ability to click Endorse.',
      choices: [['Ask for a useful introduction', 'clout'], ['Take the complimentary coffee', 'coffee']] },
    { title: 'Culture Survey', text: 'The anonymous survey asks for your name, manager and preferred emergency contact.',
      choices: [['Submit a detailed response', 'kudos'], ['Take the survey shield', 'shield']] }
  ];

  function encounterPlan(seed, stage) {
    if (stage >= 4) return null;
    var random = C.makeRng((seed + (stage + 1) * 104729) >>> 0);
    if (random() > 0.8) return null;
    return { index: Math.floor(random() * ENCOUNTERS.length), fraction: 0.29 + random() * 0.12 };
  }

  var BOSS_DIALOGUE = {
    shredder: ['Your CV needs a human touch. I am a machine.', 'We require a more keyword-rich scream.'],
    wraith: ['We will be in touch. Eventually.', 'Your follow-up email has been received by the void.'],
    panel0: ['You need experience in the tools we have not bought.', 'Have you considered getting a referral from me?'],
    panel1: ['Culture fit is a highly scientific vibe.', 'That was a surprisingly strong culture.'],
    panel2: ['My vision is to have a vision.', 'Let us circle back to the vision.'],
    panel3: ['I am just here to ask the same question again.', 'Sorry, I was on mute for that answer.'],
    dracula: ['The throne is yours after eight more interviews.', 'We are looking for someone with royal experience.']
  };
  var BOSS_LETTERS = {
    shredder: 'We regret to inform you that your CV has survived our screening process. Please proceed to the next round and upload the same CV again.',
    wraith: 'We tried to contact you through our usual channels. The channels were a void. Your application has been forwarded to the interview panel.',
    panel: 'The panel reached a unanimous decision after four separate meetings. Please proceed to the take-home assignment. Compensation remains under discussion.'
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

  var CAMPAIGN_MESSAGES = [
    'The role has been put on hold while we re-evaluate our budget priorities. We loved your energy.',
    'Great news: the team loved you! Bad news: finance discovered budgeting. The role is on hold.',
    'We are pausing hiring until Q5, which our calendar team is still locating.',
    'Your offer has been approved, pending a budget that is currently in a meeting with another budget.',
    'The headcount was approved, then unapproved, then re-approved as a "learning opportunity". Role on hold.',
    'We have entered a strategic hiring pause. The strategy is to pause. The hiring is theoretical.',
    'The position is still open, but the budget has been reallocated to a very confident slide deck.',
    'Hiring freeze update: the freeze is thawing, refreezing, and asking for a revised forecast.'
  ];

  function spawnRecruiterBoost() {
    if (!G || G.recruiterBoosted) return;
    G.recruiterBoosted = true;
    var pick = RECRUITER_POWERUPS[Math.floor(G.rng() * RECRUITER_POWERUPS.length)];
    G.pickups.push({ kind: 'boost', boost: pick.id, name: pick.name, msg: pick.msg,
      color: pick.color, x: C.clamp(G.player.x + 120, 40, G.worldWidth - 60), y: GROUND - 54, w: 28, h: 28, t: 0 });
    pop(G.player.x + 120, GROUND - 90, 'RECRUITER TIP!', '#d9a441');
  }

  function applyRecruiterBoost(pick) {
    var p = G.player;
    if (pick.boost === 'coffee') p.will = Math.min(p.maxWill, p.will + 2);
    else if (pick.boost === 'clout') p.clout = Math.min(p.maxClout, p.clout + 4);
    else if (pick.boost === 'shield') p.shield = Math.max(p.shield, 8);
    else if (pick.boost === 'speed') G.speedBoost = Math.max(G.speedBoost, 10);
    pop(p.x, p.y - 24, pick.name, pick.color);
    showMessage(pick.name, pick.msg, 1.8);
    beep(660, 0.08, 'triangle', 0.04);
  }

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

  /* Satire aimed at the hiring machinery, never at individuals. Every letter
   * is addressed to the player's configured display name. */
  var REJECTION_LETTERS = [
    'Dear {name},\n\nAt this time we have identified other candidates who will proceed for further consideration. Although you were not selected for this position, we encourage you to apply online again in the future should you identify another role of interest to you. In addition, please note that your resume will be added to our database for reference against future opportunities.\n\nSincerely,\nThe Automated Hiring System',
    'To: {name}\nSubject: Your application\n\n(no response on job application)\n\nThis notification was generated because no human was available to write one.',
    'Dear {name},\n\nThank you for your interest in the {stage} role. After careful consideration, we have decided to move forward with a candidate who applied before the job existed.\n\nWe wish you all the best in your future endeavours.',
    'Dear {name},\n\nFollowing a company-wide restructuring in which 60,000 roles were eliminated, all hiring has been paused. The castle is still hiring, but only for unpaid internships with exposure.\n\nPlease do not reply.',
    'Dear {name},\n\nOur new AI-first screening initiative reviewed your application and requested additional compute. Unfortunately, your resume was deprioritised by a model trained on resumes from 2011.\n\nWe appreciate your understanding.',
    'Dear {name},\n\nWe were impressed by your resume. However, this entry-level position requires seven years of experience with a technology that was invented last Tuesday.\n\nWe encourage you to apply again once you have travelled back in time.',
    'Dear {name},\n\nThe role was put on hold, then unfunded, then refunded, then quietly reposted 14 times. You were not selected in any of those timelines.\n\nThank you for your patience.',
    'Dear {name},\n\nWe went with someone internal. They were in the interview room before the job description was written, and they have already been promoted twice.\n\nThanks for your interest and your time.',
    'Dear {name},\n\nYour cover letter was excellent. Our ATS scored it 61% because you used a font it considers insufficiently legible.\n\nWe will keep your details on file for reference against future opportunities.',
    'Dear {name},\n\nWe would love to circle back in Q4. Q4 has been renamed to Next Year. Next Year has been renamed to Ask Again Never.\n\nWe appreciate your enthusiasm.',
    'Dear {name},\n\nThe hiring manager said we would be in touch by Friday. The hiring manager has left the company. Friday has also left the company.\n\nWe apologise for the delay.',
    'Dear {name},\n\nWe are moving in a different direction. That direction has not been decided yet, but it is very strategic and involves a lot of synergy.\n\nWe wish you the best.',
    'Dear {name},\n\nThe salary band for this role is $60k–$95k depending on vibes, zip code and how well you negotiate with yourself.\n\nUnfortunately, your numbers did not align with the vibes.',
    'Dear {name},\n\nOur compensation budget was reallocated to a leadership offsite where we aligned on the need for more alignment.\n\nWe are unable to discuss specifics at this time.',
    'Dear {name},\n Thank you for completing the six-hour unpaid take-home assignment. We have decided to move forward with a candidate who submitted a LinkedIn post about it.\n\nYour work has been added to our database.',
    'Dear {name},\n\nYou were a strong culture fit, but not a strong spreadsheet fit. Our headcount model has flagged you as a rounding error.\n\nThis decision is final.',
    'Dear {name},\n\nWe regret to inform you that the position was filled by an internal candidate who walked in during your final round and asked whether the role came with a corner office.\n\nIt did.',
    'Dear {name},\n\nWe are currently experiencing higher than usual application volume. Your application is in a queue that was archived during the last reorganisation.\n\nPlease check back never.',
    'Dear {name},\n\nAfter much deliberation, we have chosen to proceed with candidates who have not applied yet. This is not a reflection of your qualifications.\n\nWe thank you for your interest.',
    'Dear {name},\n\nWe were unable to verify your five years of experience standing still and looking visionary. Our records show four years and eleven months.\n\nWe encourage you to reapply after another performance review.',
    'Dear {name},\n\nThe interview panel enjoyed meeting you. Unfortunately, one panel member was not told why they were there, and they voted no.\n\nWe cannot overturn the vote.',
    'Dear {name},\n\nYour application has been added to our talent pool. It is currently indexed behind 60,000 other candidates, a recruiter template and a caffeine addendum.\n\nWe will be in touch.',
    'Dear {name},\n\nWe decided to hire internally, freeze the role, outsource the team, then bring the work back as a contract. You were not selected in any of those phases.\n\nThank you for your interest.',
    'Dear {name},\n\nThis role was cancelled after leadership discovered that the budget had been spent on a rebrand to the exact same name.\n\nWe appreciate your time.',
    'Dear {name},\n\nOur records indicate you applied for {stage}. We would like to inform you that {stage} no longer exists, has been renamed, and is now reporting to a chatbot.\n\nBest of luck.',
    'Dear {name},\n\nWe loved your energy, your portfolio and your reference check. Unfortunately, the role requires someone who can work unpaid overtime while maintaining a growth mindset about it.\n\nWe hope you understand.',
    'Dear {name},\n\nThank you for your application. We have decided to keep the position open indefinitely so we can continue reviewing candidates forever.\n\nNo further action is required on your part.',
    'Dear {name},\n\nWe are writing regarding your application for {stage}. The good news: you made it to the shortlist. The bad news: the shortlist was for a different requisition that closed in 2019.\n\nWe apologise for the confusion.',
    'Dear {name},\n\nYou were not selected for this position. However, your resume has been forwarded to every future hiring manager in the castle, who will ignore it with great interest.\n\nSincerely,\nThe Talent Pool',
    'Dear {name},\n\nAfter careful consideration, we have decided to offer the role to a candidate who has not yet been rejected by our system. This is a policy decision, not a reflection on you.\n\nWe wish you success in your search.'
  ];

  var STATUS_UPDATES = [
    'Still reviewing applications. We will be in touch.',
    'Your application is in a queue that no longer exists.',
    'We are experiencing higher than usual volume. Please check back never.',
    'Your status has been updated to: pending, indefinitely.',
    'The role is on hold. The hold is on hold.',
    'A recruiter would like to schedule a quick sync to discuss the delay in scheduling the quick sync.',
    'We could not find your application. Did you apply? Please apply again.',
    'Your application has been moved to the talent pool. The pool has no bottom.'
  ];

  var SCORECARD_LINES = [
    'Added to a talent pool with no bottom.',
    'Our AI agrees. Our AI cannot explain why.',
    'We went with someone internal. They started yesterday.',
    '60,000 roles eliminated. Exposure still available.',
    'Please check back never. Or Q4. It is basically never.',
    'Your resume will be kept on file. The file is a black hole.',
    'Culture fit confirmed. Headcount model unconvinced.',
    'The role was filled internally, externally, and then unfunded.'
  ];

  /* Static, obviously fake outreach. The joke is the grift and the process,
   * never a real recruiter. No links, no network, no tracking. */
  var LINKEDOUT_MESSAGES = [
    {
      from: 'Talent Scout 88', email: 'careers.team2026@geemail.com',
      subject: 'Your profile is a perfect match (probably)', tag: 'FAKE JOB',
      body: 'Hi {name}, we were impressed by your profile and also by everyone in your postal code. Remote Junior Senior Vice President. Seven years experience, entry-level pay, immediate start. Reply from your personal Geemail account only.'
    },
    {
      from: 'CV Rescue Pros', email: 'bettercv.fast@geemail.com',
      subject: 'We will rewrite your suffering', tag: 'CV WRITING SERVICE',
      body: 'Our certified narrative engineers will turn "I was present during a meeting" into "drove cross-functional alignment at scale." ATS-optimised, keyword-approved, and completely legal in most countries. First rewrite free. Lifetime upgrade fee charged promptly.'
    },
    {
      from: 'Global Hiring Desk', email: 'hr.opportunity.official@geemail.com',
      subject: 'Urgent: paid training (unpaid)', tag: 'FAKE JOB',
      body: 'We have 42 remote roles. No CV needed. Just send your bank details so we can pay you for the training you will pay for. Must be available immediately and own a laptop, a printer, and a positive attitude.'
    },
    {
      from: 'Alex from Talent', email: 'alex.recruiting.now@geemail.com',
      subject: 'Quick sync about your CV', tag: 'GEEMAIL OUTREACH',
      body: 'Hi {name}, I came across your LinkedOut profile. We have a role that is basically made for you. The only catch is that the job description was written by a bot with a thesaurus. Are you free for a 15-minute call that will last 48 hours?'
    },
    {
      from: 'Keyword Alchemist', email: 'ats.magic@geemail.com',
      subject: 'Your CV is invisible', tag: 'CV WRITING SERVICE',
      body: 'Did you know 93% of CVs are rejected by robots before a human blinks? Ours are written by humans who studied robots. Pay now for a PDF so beautiful that the ATS will at least respect its formatting.'
    },
    {
      from: 'Startup Internships Ltd', email: 'founder.ceo@geemail.com',
      subject: 'Founding Intern (equity)', tag: 'FAKE JOB',
      body: 'We are building the Uber for umbrellas. You will be the tenth employee, reporting to the founder, the founder\'s dog, and a Notion board. Salary is equity, exposure, and a branded water bottle that says "rockstar".'
    },
    {
      from: 'Recruitment Person', email: 'jobs.urgent248@geemail.com',
      subject: 'Re: your application (we never opened it)', tag: 'GEEMAIL OUTREACH',
      body: 'Hi {name}, we loved your application. We are moving you to the next round, which is a spreadsheet where your name is in column B. Please confirm your availability for next Tuesday, forever.'
    },
    {
      from: 'CV Whisperer', email: 'miracle.cv@geemail.com',
      subject: 'One small payment. One legendary CV.', tag: 'CV WRITING SERVICE',
      body: 'We will add "stress-resistant", "synergy-ready" and "willing to attend meetings about meetings" to your CV. Refunds are available only if the hiring freeze is lifted and the moon is full.'
    },
    {
      from: 'Official Careers Team', email: 'hiring.desk.official909@geemail.com',
      subject: 'We cannot hire you yet, but we can train you', tag: 'FAKE JOB',
      body: 'Congratulations {name}! You have been selected for a paid trial task. Payment arrives after the final interview, which is after the unpaid trial task, which is after the onboarding fee. Standard industry practice, apparently.'
    },
    {
      from: 'People Person', email: 'talent.acquisition.7@geemail.com',
      subject: 'Do you know anyone?', tag: 'GEEMAIL OUTREACH',
      body: 'Hi {name}, this role is not a fit for you, but would you send it to every person you have ever met? Also connect with our founder, our founder\'s cousin, and our founder\'s cousin\'s LinkedOut guru. Referral bonus paid in "future".'
    },
    {
      from: 'Opportunity Engine', email: 'open.roles.bot9@geemail.com',
      subject: 'Chief Synergy Officer (no synergy)', tag: 'NO RELEVANCE',
      body: 'Hi {name}, your background in "being alive near computers" makes you ideal for our Chief Synergy Officer role. You will own three synergies, report to a whiteboard, and attend a mandatory retreat in a spreadsheet. No synergy experience required.'
    },
    {
      from: 'Hiring Funnel', email: 'talent.pipeline44@geemail.com',
      subject: 'Remote Gondola Operator', tag: 'NO RELEVANCE',
      body: 'We were impressed by your CV and ignored every line of it. Immediate opening: Remote Gondola Operator. Must be comfortable with heights, time zones, and the concept of a gondola. Training provided by a PDF named "training_FINAL_v7.pdf".'
    },
    {
      from: 'People Ops Bot', email: 'hr.matchmaker@geemail.com',
      subject: 'Perfect role: Junior Cheese Auditor', tag: 'NO RELEVANCE',
      body: 'Hi {name}, we think you would be a great Junior Cheese Auditor. We do not know why. The algorithm matched on the word "brie" in your surname. The role is unpaid for the first 90 days, then paid in vouchers for a cheese shop that closed in 2019.'
    },
    {
      from: 'Talent Everywhere', email: 'roles.for.you.365@geemail.com',
      subject: 'Data Wizard (must be a wizard)', tag: 'NO RELEVANCE',
      body: 'Our client is looking for a Data Wizard to turn spreadsheets into spells. You do not need spreadsheet experience, data experience, or a wand. You do need to reply within four minutes and explain why you would "die for the mission".'
    }
  ];

  var settings = loadSettings();
  var keys = Object.create(null);
  var edges = Object.create(null);
  var padHeld = Object.create(null);
  var padEdges = Object.create(null);
  var pad = { index: -1, previous: [], current: null, active: false, announced: false };
  var overlayKind = 'title';
  var linkedOutIndex = -1;
  var linkedOutReturn = 'title';
  var inputMode = 'keys';
  var pendingMode = 'classic';
  var pendingSeed = 0;
  function readCampaignLevel() {
    try {
      var value = localStorage.getItem('jobvania.campaign-difficulty');
      return DIFFICULTY[value] ? value : 'normal';
    } catch (err) { return 'normal'; }
  }
  var pendingDifficulty = readCampaignLevel();
  var campaignMessageIndex = -1;
  var audio = null;
  var music = { context: null, bus: null, next: 0, step: 0, theme: '', active: false };
  var G = null;
  var lastFrame = 0;
  var accum = 0;

  function announce(text) { live.textContent = text; }

  function loadSettings() {
    try { return Object.assign({}, C.normalizeSettings(localStorage.getItem(C.STORAGE.settings)) || defaultSettings()); }
    catch (err) { return defaultSettings(); }
  }
  function defaultSettings() {
    return { schema: C.SAVE_SCHEMA, muted: false, reducedMotion: false,
      highContrast: false, rumble: true, gamepadPrompts: true, name: 'ANON',
      linkedOutUnread: 0, music: true };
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

  function beep(freq, duration, type, volume) {
    if (settings.muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume || 0.05, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + (duration || 0.08));
      osc.connect(gain); gain.connect(audio.destination);
      osc.start(); osc.stop(audio.currentTime + (duration || 0.08));
    } catch (err) { audio = null; }
  }

  /* A small, offline synthesizer. Schedule a short horizon so changes in
   * combat or route can alter the arrangement without a long audio backlog. */
  var MUSIC_THEMES = [
    { root: 50, melody: [0, 7, 12, 10, 7, 3, 5, 7], bpm: 94 },
    { root: 48, melody: [0, 3, 7, 10, 12, 10, 7, 3], bpm: 88 },
    { root: 53, melody: [0, 5, 7, 12, 10, 7, 5, 3], bpm: 100 },
    { root: 45, melody: [0, 7, 10, 12, 15, 12, 10, 7], bpm: 104 },
    { root: 47, melody: [0, 3, 7, 11, 12, 11, 7, 3], bpm: 108 }
  ];
  function noteFrequency(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function musicNote(bus, midi, at, duration, type, volume) {
    var osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = type; osc.frequency.value = noteFrequency(midi);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(volume, at + 0.018);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp); amp.connect(bus);
    osc.start(at); osc.stop(at + duration + 0.02);
    osc.onended = function () { osc.disconnect(); amp.disconnect(); };
  }
  function updateMusic() {
    if (!audio) return;
    try {
      if (music.context !== audio) {
        music.context = audio; music.bus = audio.createGain();
        music.bus.gain.value = 0; music.bus.connect(audio.destination);
        music.next = 0; music.step = 0; music.theme = ''; music.active = false;
      }
      var now = audio.currentTime;
      var active = G && G.screen === 'playing' && overlay.hidden && settings.music && !settings.muted && audio.state === 'running';
      if (Boolean(active) !== music.active) {
        music.active = Boolean(active);
        music.bus.gain.setTargetAtTime(active ? 0.28 : 0, now, 0.035);
      }
      if (!active) { music.next = 0; music.theme = ''; return; }
      var boss = !!(G.boss && !G.boss.dead);
      var theme = G.epilogue ? 'intern' : boss ? 'boss' : G.stage + ':' + G.route;
      if (music.theme !== theme || music.next < now) {
        music.theme = theme; music.next = now + 0.04; music.step = 0;
      }
      var tune = MUSIC_THEMES[G.stage] || MUSIC_THEMES[0];
      var bpm = G.epilogue ? 76 : boss ? 138 : tune.bpm + (G.route === 'network' ? 10 : 0);
      var beat = 30 / bpm;
      while (music.next < now + 0.12) {
        var step = music.step % 8, at = music.next;
        if (G.epilogue) {
          if (step % 4 === 0) musicNote(music.bus, tune.root + 12 + (step ? 7 : 0), at, beat * 2.8, 'sine', 0.07);
          if (step % 2 === 0) musicNote(music.bus, tune.root + 24 + tune.melody[step], at, beat * 1.5, 'sine', 0.035);
        } else {
          if (step % 2 === 0) musicNote(music.bus, tune.root + (step === 4 ? 7 : 0), at, beat * 1.7, 'triangle', 0.1);
          if (boss || step % 2 === 1) musicNote(music.bus, tune.root + 12 + tune.melody[step], at, beat * 0.8, 'sine', 0.055);
          if (boss || G.route === 'network') musicNote(music.bus, tune.root + 36 + (step % 2 ? 3 : 0), at, beat * 0.35, 'triangle', 0.018);
        }
        music.next += beat; music.step++;
      }
    } catch (err) { /* Audio is optional on browsers without Web Audio support. */ }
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

  /* ------------------------------------------------------------------ state */

  function newPlayer(save) {
    var s = save || {};
    return {
      x: 72, y: GROUND - 38, w: 22, h: 38, vx: 0, vy: 0, dir: 1,
      onGround: true, coyote: 0, jumpBuffer: 0,
      will: s.will || 6, maxWill: 8,
      clout: s.clout == null ? 6 : s.clout, maxClout: 9, cloutTimer: 0,
      invuln: 0, attack: 0, attackCd: 0, shield: 0, hitIds: Object.create(null),
      level: s.level || 1, xp: s.xp || 0,
      coffee: s.coffee == null ? 1 : s.coffee,
      weapon: s.weapon || 'cover',
      relics: s.relics || [],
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
      route: G.route, encounterSeen: G.encounterSeen,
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
      platforms: [], props: [], worldWidth: 0, cameraX: 0, shake: 0,
      time: 0, elapsedMs: 0, events: [],
      kudos: save ? save.kudos : 0,
      deaths: 0, streak: 0, bestStreak: 0, lastGhostAt: 0,
      combo: 0, maxCombo: 0, comboTimer: 0,
      speedBoost: 0, recruiterBoosted: false,
      boss: null, bossTriggered: false, nextId: 1,
      wave: 0, waveTimer: 0, coffeeUsed: false, secretPath: false,
      internal: null, internalTimer: 0, ending: null,
      message: null, messageTimer: 0, result: null, deathTimer: 0,
      submitState: 'idle', board: 'streak', localBoard: readBoard(), statusIndex: 0,
      leaderboardNote: '', hitStop: 0, localRank: 0, serverRank: 0,
      rejectionIndex: -1,
      route: save ? save.route : 'main', encounterSeen: save ? save.encounterSeen : false,
      mode: save ? save.mode : pendingMode,
      day: save && save.day ? save.day : C.utcDay(Date.now()),
      checkpointX: save ? save.checkpointX : 72,
      checkpoints: [], checkpointIndex: 0,
      rushQueue: [], rushIndex: 0,
      difficulty: save && DIFFICULTY[save.difficulty] ? save.difficulty : pendingDifficulty || 'normal'
    };
    pendingMode = 'classic'; pendingSeed = 0; pendingDifficulty = G.difficulty;
    if (G.mode === 'daily') { G.seed = pendingSeed || C.dailySeed(G.day); G.rng = C.makeRng(G.seed); G.board = 'daily'; }
    if (G.mode === 'rush') { G.board = 'rush'; loadRushStage(); }
    else loadStage(G.stage);
    hideOverlay();
    announce('Run started. ' + STAGES[G.stage].name);
    beep(440, 0.12, 'triangle', 0.04);
  }

  function startMode(mode) {
    pendingMode = mode;
    pendingSeed = mode === 'daily' ? C.dailySeed(C.utcDay(Date.now())) : 0;
    pendingDifficulty = 'normal';
    startRun(false);
  }

  function campaignDifficulty() {
    if (!G) return 'normal';
    return DIFFICULTY[G.difficulty] ? G.difficulty : 'normal';
  }

  function nextCampaignDifficulty() {
    var d = campaignDifficulty();
    if (d === 'normal') return 'medium';
    if (d === 'medium') return 'hard';
    return 'hard';
  }

  function pickCampaignMessage() {
    var count = CAMPAIGN_MESSAGES.length;
    var index = Math.floor(Math.random() * count);
    if (index === campaignMessageIndex && count > 1) {
      index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    campaignMessageIndex = index;
    return CAMPAIGN_MESSAGES[index];
  }

  function startCampaignRun(difficulty) {
    pendingMode = 'classic';
    pendingSeed = 0;
    pendingDifficulty = DIFFICULTY[difficulty] ? difficulty : 'normal';
    startRun(false);
  }

  function loadRushStage() {
    G.worldWidth = 1100;
    G.platforms = [{ x: 0, y: GROUND, w: G.worldWidth, h: 88 }];
    G.props = [
      { kind: 'banner', x: 180, y: GROUND, w: 24, h: 24, back: true },
      { kind: 'desk', x: 420, y: GROUND, w: 24, h: 24, back: true },
      { kind: 'banner', x: 820, y: GROUND, w: 24, h: 24, back: true }
    ];
    G.checkpoints = [];
    G.enemies.length = 0; G.shots.length = 0; G.pickups.length = 0;
    G.player.x = 90; G.player.y = GROUND - 38; G.player.vx = 0; G.player.vy = 0;
    G.cameraX = 0;
    G.recruiterBoosted = false;
    G.rushQueue = ['shredder', 'wraith', 'panel0', 'panel1', 'panel2', 'panel3', 'dracula'];
    G.rushIndex = 0;
    showMessage('BOSS RUSH', 'Seven interviewers. No breaks.', 2.4);
    announce('Boss rush started');
    spawnRecruiterBoost();
    spawnBoss(G.rushQueue[0]);
    writeSave();
  }

  function loadStage(index) {
    G.stage = index;
    G.enemies.length = 0; G.shots.length = 0; G.pickups.length = 0;
    G.particles.length = 0; G.pops.length = 0;
    G.props = [];
    G.boss = null; G.bossTriggered = false; G.nextId = 1;
    G.wave = 0; G.waveTimer = 0; G.internal = null; G.internalTimer = 0;
    G.recruiterBoosted = false;
    var stage = STAGES[index];
    G.worldWidth = stage.len;
    G.encounter = G.mode === 'classic' ? encounterPlan(G.seed, index) : null;
    G.platforms = [];
    var pits = [];
    if (G.difficulty !== 'normal' && index < 4) {
      pits.push({ x: [2200, 1750, 1850, 2190][index], w: G.difficulty === 'hard' ? 158 : 130 });
      if (G.difficulty === 'hard') pits.unshift({ x: 600, w: 125 });
    }
    var floorX = 0;
    pits.forEach(function (pit) {
      G.platforms.push({ x: floorX, y: GROUND, w: pit.x - floorX, h: 88 });
      G.platforms.push({ x: pit.x + 8, y: GROUND - 82, w: pit.w - 16, h: 14 });
      floorX = pit.x + pit.w;
    });
    G.platforms.push({ x: floorX, y: GROUND, w: stage.len - floorX, h: 88 });
    var rng = C.makeRng(G.seed + index * 7919);
    var propPool = stage.props || ['desk'];
    for (var x = 260; x < stage.len - 500; x += 190 + Math.floor(rng() * 130)) {
      var py = GROUND - 96 - Math.floor(rng() * 120);
      if (G.difficulty === 'medium') py += (Math.floor(x / 200) % 2 ? 24 : -12);
      if (G.difficulty === 'hard') py += (Math.floor(x / 200) % 3 - 1) * 30;
      var pw = 96 + Math.floor(rng() * 64);
      G.platforms.push({ x: x, y: py, w: pw, h: 14 });
      if (rng() > 0.55) spawnEnemy(stage.mix[Math.floor(rng() * stage.mix.length)], x + 30, py - 44);
      if (rng() > 0.35) G.props.push({ kind: propPool[Math.floor(rng() * propPool.length)], x: x + 10 + Math.floor(rng() * Math.max(10, pw - 40)), y: py, w: 24, h: 24 });
    }
    for (var gx = 240; gx < stage.len - 420; gx += 420 + Math.floor(rng() * 280)) {
      var groundType = stage.mix[Math.floor(rng() * stage.mix.length)];
      spawnEnemy(groundType, gx, GROUND - 44);
      /* Occasional flying/extra enemy to vary pacing. */
      if (rng() > 0.45 && stage.mix.length > 2) {
        var extra = stage.mix[Math.floor(rng() * stage.mix.length)];
        var ey = extra === 'drone' ? GROUND - 170 - Math.floor(rng() * 90) : GROUND - 44;
        spawnEnemy(extra, gx + 120 + Math.floor(rng() * 120), ey);
      }
      if (rng() > 0.4) G.props.push({ kind: propPool[Math.floor(rng() * propPool.length)], x: gx + 30, y: GROUND, w: 24, h: 24 });
    }
    /* A few backdrop-only props near start/end for framing. */
    for (var px = 120; px < stage.len - 120; px += 260 + Math.floor(rng() * 220)) {
      if (rng() > 0.5) G.props.push({ kind: propPool[Math.floor(rng() * propPool.length)], x: px, y: GROUND, w: 24, h: 24, back: true });
    }
    /* Exactly one re-submission point per stage, for circles 1–4 only. */
    G.checkpoints = [];
    if (G.mode !== 'rush' && index < STAGES.length - 1) {
      G.checkpoints.push(Math.floor(stage.len * 0.55));
    }
    if (G.difficulty !== 'normal') {
      G.platforms.push({ x: stage.len - 670, y: GROUND - 82, w: 94, h: 14 });
      if (G.difficulty === 'hard') G.platforms.push({ x: stage.len - 340, y: GROUND - 166, w: 104, h: 14 });
    }
    if (G.mode === 'classic' && G.route === 'archive') {
      for (var ax = 0.22; ax < 0.65; ax += 0.14) {
        G.platforms.push({ x: Math.floor(stage.len * ax), y: GROUND - 90, w: 145, h: 14 });
      }
      G.pickups.push({ kind: 'coffee', x: Math.floor(stage.len * 0.48), y: GROUND - 24, t: 0 });
    } else if (G.mode === 'classic' && G.route === 'network') {
      for (var nx = 0.26; nx < 0.65; nx += 0.12) {
        spawnEnemy(index % 2 ? 'drone' : 'micromanager', Math.floor(stage.len * nx), GROUND - 44);
      }
      var boost = RECRUITER_POWERUPS[0];
      G.pickups.push({ kind: 'boost', boost: boost.id, name: boost.name, msg: boost.msg,
        color: boost.color, x: Math.floor(stage.len * 0.58), y: GROUND - 54, w: 28, h: 28, t: 0 });
    } else if (G.mode === 'classic' && G.route === 'ghost') {
      for (var gx = 0.23; gx < 0.64; gx += 0.11) {
        G.platforms.push({ x: Math.floor(stage.len * gx), y: GROUND - 154, w: 120, h: 14 });
        spawnEnemy('ghost', Math.floor(stage.len * gx) + 32, GROUND - 195);
      }
      var shield = RECRUITER_POWERUPS.filter(function (p) { return p.id === 'shield'; })[0];
      if (shield) G.pickups.push({ kind: 'boost', boost: shield.id, name: shield.name, msg: shield.msg,
        color: shield.color, x: Math.floor(stage.len * 0.58), y: GROUND - 178, w: 28, h: 28, t: 0 });
    }
    G.checkpointIndex = 0;
    if (G.checkpointX < 72 || G.checkpointX > G.worldWidth - 100) G.checkpointX = 72;
    G.player.x = G.checkpointX; G.player.y = GROUND - 38; G.player.vx = 0; G.player.vy = 0;
    G.cameraX = C.clamp(G.player.x - W * 0.42, 0, Math.max(0, G.worldWidth - W));
    showMessage(stage.name, stage.sub + (ROUTES[G.route] ? ' · ' + ROUTES[G.route].name : ''), 2.6);
    writeSave();
  }

  function logEvent(type) {
    G.events.push({ t: Math.round(G.elapsedMs), type: type });
  }

  function showMessage(title, sub, seconds) {
    G.message = { title: title, sub: sub || '' };
    G.messageTimer = Math.max(seconds || 1.8, Math.min(10, 4 + (title.length + (sub || '').length) / 24));
  }

  function pop(x, y, text, color) {
    G.pops.push({ x: x, y: y, text: String(text), color: color || '#efe9d9', life: 0.9 });
  }

  function burst(x, y, color, count) {
    if (settings.reducedMotion) return;
    var n = count || 9;
    for (var i = 0; i < n; i++) {
      G.particles.push({
        x: x, y: y,
        vx: (G.rng() - 0.5) * 230, vy: -G.rng() * 190,
        life: 0.4 + G.rng() * 0.5, color: color
      });
    }
  }

  /* ----------------------------------------------------------------- entities */

  function spawnEnemy(type, x, y) {
    var defs = {
      filter:      { w: 30, h: 40, hp: 12, speed: 42, dmg: 1, color: '#8fb6ff' },
      intern:      { w: 22, h: 38, hp: 6,  speed: 96, dmg: 1, color: '#7de0a8' },
      ghost:       { w: 30, h: 34, hp: 9,  speed: 34, dmg: 2, color: '#c58cff', ghost: true },
      micromanager:{ w: 28, h: 42, hp: 10, speed: 52, dmg: 1, color: '#ffb36b' },
      screener:    { w: 26, h: 44, hp: 14, speed: 30, dmg: 1, color: '#8ef0ff' },
      drone:       { w: 28, h: 24, hp: 7,  speed: 74, dmg: 1, color: '#d2a6ff', flyer: true }
    };
    var d = defs[type] || defs.filter;
    var diff = DIFFICULTY[G.difficulty] || DIFFICULTY.normal;
    G.enemies.push({
      id: G.nextId++, type: type, x: x, y: y, w: d.w, h: d.h,
      hp: Math.ceil(d.hp * diff.enemyHp), maxHp: Math.ceil(d.hp * diff.enemyHp),
      speed: d.speed * diff.enemySpeed, dmg: Math.max(1, Math.round(d.dmg * diff.enemyDmg)),
      color: d.color,
      ghost: !!d.ghost, flyer: !!d.flyer, dir: -1, t: G.rng() * 6, cool: 1 + G.rng() * 2,
      baseY: y, dead: false, hitFlash: 0, stun: 0, knock: 0
    });
  }

  function spawnShot(kind, x, y, vx, vy, damage, ghost) {
    var friendly = kind === 'cover' || kind === 'referral' || kind === 'reference';
    var slow = !friendly && G.player.relics.indexOf('timezone') !== -1 ? 0.68 : 1;
    var w = (kind === 'sheet' || kind === 'email') ? 20 : (kind === 'scan' ? 22 : 12);
    var h = (kind === 'sheet' || kind === 'email') ? 12 : (kind === 'scan' ? 4 : 12);
    G.shots.push({ kind: kind, x: x, y: y, w: w, h: h,
      vx: vx * slow, vy: vy * slow, damage: damage || 1, ghost: !!ghost, life: 3,
      friendly: friendly, pierce: kind === 'referral' ? 3 : 0 });
  }

  function spawnBoss(kind) {
    var stageIndex = STAGES[G.stage].boss;
    var hp = kind === 'shredder' ? 60 : kind === 'wraith' ? 90 : kind === 'dracula' ? 220 : 70;
    if (kind === 'panel') kind = 'panel0';
    var diff = DIFFICULTY[G.difficulty] || DIFFICULTY.normal;
    hp = Math.ceil(hp * diff.bossHp);
    G.boss = {
      kind: kind, x: G.cameraX + 700, y: GROUND - 92, w: 78, h: 92,
      hp: hp, maxHp: hp, t: 0, phase: 0, cool: 1.4, lunge: 0,
      vulnerable: kind === 'panel1' ? false : true, stun: 0, hitFlash: 0,
      tell: null, dead: false
    };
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
      showBossBriefing('panel');
      return;
    }
    var diff = DIFFICULTY[G.difficulty] || DIFFICULTY.normal;
    var hp = Math.ceil(70 * diff.bossHp);
    G.boss = {
      kind: 'panel' + index, x: G.cameraX + 700, y: GROUND - 92, w: 78, h: 92,
      hp: hp, maxHp: hp, t: 0, phase: 0, cool: 1.2, lunge: 0,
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

  function showBossBriefing(kind) {
    if (G.mode !== 'classic' || !BOSS_LETTERS[kind] || G.screen !== 'playing') return;
    G.briefing = BOSS_LETTERS[kind];
    G.screen = 'briefing';
    showOverlay('briefing');
    announce('A letter from the hiring committee is available.');
  }

  function continueBossBriefing() {
    if (!G || G.screen !== 'briefing') return;
    G.screen = 'playing';
    G.briefing = null;
    hideOverlay();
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
      'w': 'jump', 's': 'down', 'j': 'attack', 'x': 'attack', 'k': 'sub', 'c': 'sub', 'q': 'prev', 'e': 'next',
      '1': 'coffee', 'f': 'coffee', 'p': 'pause', 'escape': 'pause', 'm': 'mute', 'enter': 'enter', 'h': 'help' };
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
    /* Keep the letter open until the player deliberately selects Continue.
     * A held attack, movement or jump key can repeat after the boss falls. */
    if (overlayKind === 'campaign' || overlayKind === 'briefing') {
      if (e.repeat || keys[name]) { e.preventDefault(); return; }
      if (e.target && e.target.tagName === 'BUTTON' && (name === 'enter' || name === 'jump')) return;
      if (name === 'enter') { e.preventDefault(); handleEnter(); }
      else if (name === 'left' || name === 'up') { e.preventDefault(); moveFocus(-1); }
      else if (name === 'right' || name === 'down') { e.preventDefault(); moveFocus(1); }
      else if (name === 'jump') e.preventDefault();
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
    ['left', 'right', 'jump', 'attack', 'sub', 'weapon'].forEach(function (k) { keys[k] = false; });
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
    if (overlayKind === 'encounter') resolveEncounter(-1);
    else if (overlayKind === 'linkedout') showOverlay(linkedOutReturn);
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
      padHeld.left = false; padHeld.right = false; padHeld.jump = false;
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
    if (!G || G.screen === 'title') startCampaignRun(readCampaignLevel());
    else if (G.screen === 'route' || G.screen === 'encounter') clickFocused();
    else if (G.screen === 'briefing') continueBossBriefing();
    else if (G.screen === 'dead') restartFromCheckpoint();
    else if (G.screen === 'campaign') startCampaignRun(G.campaign ? G.campaign.next : 'medium');
    else if (G.screen === 'won') {
      if (G.mode === 'rush') startMode('rush');
      else if (G.mode === 'daily') startMode('daily');
      else startCampaignRun(campaignDifficulty());
    }
  }

  /* ----------------------------------------------------------------- combat */

  function damageEnemy(enemy, amount, source) {
    if (enemy.dead) return;
    var dmg = amount;
    var hasWhisperer = G.player.relics.indexOf('whisperer') !== -1;
    if (hasWhisperer && (enemy.type === 'filter' || source === 'referral' || source === 'reference')) dmg *= 2;
    if (enemy.ghost && G.player.shield > 0) dmg *= 1.5;
    enemy.hp -= dmg;
    enemy.hitFlash = 0.14;
    enemy.knock = (enemy.x + enemy.w / 2 >= G.player.x + G.player.w / 2 ? 1 : -1) * (dmg >= 10 ? 150 : 85);
    freeze(HITSTOP.whip);
    pop(enemy.x + enemy.w / 2, enemy.y - 6, Math.round(dmg), enemy.color);
    if (enemy.hp <= 0) {
      freeze(HITSTOP.kill);
      enemy.dead = true;
      logEvent('kill');
      addKudos(G.player.relics.indexOf('portfolio') !== -1 ? 13 : 10);
      G.combo++;
      G.comboTimer = 2.5;
      G.maxCombo = Math.max(G.maxCombo, G.combo);
      if (G.combo > 1) pop(enemy.x + enemy.w / 2, enemy.y - 22, 'x' + G.combo + ' STYLE', '#d9a441');
      rumble(0.25, 45);
      burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, enemy.color, 10);
      G.player.xp += 8;
      G.player.clout = Math.min(G.player.maxClout, G.player.clout + 0.5);
      if (G.player.xp >= G.player.level * 34) {
        G.player.xp = 0; G.player.level = Math.min(99, G.player.level + 1);
        G.player.maxWill = Math.min(8, 6 + Math.floor(G.player.level / 2));
        G.player.will = Math.min(G.player.maxWill, G.player.will + 1);
        pop(G.player.x, G.player.y - 20, 'LEVEL ' + G.player.level, '#d9a441');
        beep(660, 0.16, 'triangle', 0.05);
      }
      beep(180, 0.08, 'square', 0.035);
      if (G.rng() > 0.82) {
        var remaining = RELIC_IDS.filter(function (id) { return G.player.relics.indexOf(id) === -1; });
        var isRelic = G.rng() > 0.62 && remaining.length && G.player.relics.length < 4;
        G.pickups.push({ kind: isRelic ? remaining[Math.floor(G.rng() * remaining.length)] : 'coffee',
          x: enemy.x, y: enemy.y - 4, w: 20, h: 20, t: 0 });
      }
    }
  }

  function damageBoss(amount, source) {
    var b = G.boss;
    if (!b || b.dead) return;
    var allowed = true;
    var hint = '';
    if (b.kind === 'panel0' && source !== 'referral') { allowed = false; hint = 'HARD SKILLS REQUIRED'; }
    if (b.kind === 'panel1' && !b.vulnerable) { allowed = false; hint = 'CULTURE FIT: PARRY FIRST'; }
    if (b.kind === 'panel2' && G.player.still < 1) { allowed = false; hint = 'SHOW HIGH-LEVEL VISION'; }
    if (!allowed) {
      if (!G.message || G.messageTimer <= 0) showMessage(hint, '', 0.7);
      return;
    }
    b.hp -= amount;
    b.hitFlash = 0.14;
    freeze(HITSTOP.boss);
    pop(b.x + b.w / 2, b.y - 8, Math.round(amount), '#c43d52');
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
          G.recruiterBoosted = false;
          spawnRecruiterBoost();
          var wait = 1.4;
          G.pops.push({ x: b.x, y: b.y - 30, text: '', color: '', life: wait,
            onEnd: function () { spawnBoss(G.rushQueue[G.rushIndex]); } });
        }
      } else if (b.kind.indexOf('panel') === 0) {
        var delay = 1.2;
        G.pops.push({ x: b.x, y: b.y - 30, text: '', color: '', life: delay, onEnd: nextPanelBoss });
      } else if (b.kind === 'dracula') {
        if (G.mode === 'classic' && G.difficulty === 'hard') beginInternship();
        else finishRun('final_rejection');
      } else {
        G.boss = null;
        showMessage('ROOM CLEARED', 'Proceed to the exit.', 2);
        showBossBriefing(b.kind);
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
    if (ghost) { logEvent('ghostHit'); G.lastGhostAt = G.elapsedMs; G.streak = 0; G.combo = 0; }
    if (p.will <= 0) { p.will = 0; die(); }
  }

  function attack() {
    var p = G.player;
    if (p.attackCd > 0 || p.interrupt > 0) return;
    p.attack = 0.18; p.attackCd = 0.32;
    p.parryAt = G.elapsedMs;
    p.hitIds = Object.create(null);
    var reach = p.dir > 0 ? p.x + p.w : p.x - 42;
    var box = { x: reach, y: p.y + 6, w: 42, h: 26 };
    G.enemies.forEach(function (e) {
      if (!e.dead && overlap(box, e) && !p.hitIds[e.id]) {
        p.hitIds[e.id] = true; damageEnemy(e, 5, 'whip');
      }
    });
    if (G.boss && !G.boss.dead && overlap(box, G.boss)) damageBoss(5, 'whip');
    if (G.internal && !G.internal.dead && overlap(box, G.internal)) {
      G.internal.stun = 3; pop(G.internal.x, G.internal.y - 10, 'WAIT YOUR TURN', '#d9a441');
    }
    if (G.boss && G.boss.kind === 'panel1' && G.boss.tell &&
        G.boss.tell.label === 'CULTURE FIT — PARRY (B / J)' && G.elapsedMs - p.parryAt < 350) {
      G.boss.vulnerable = true; G.boss.stun = 2.2; G.boss.lunge = 0;
      G.boss.tell = null; G.boss.cool = 2.6;
      freeze(HITSTOP.parry);
      burst(G.boss.x + G.boss.w / 2, G.boss.y, '#d9a441', 12);
      showMessage('PARRY!', 'Culture fit achieved.', 1.2);
    }
    beep(320, 0.05, 'square', 0.025);
  }

  function useSub() {
    var p = G.player;
    var w = WEAPONS.filter(function (x) { return x.id === p.weapon; })[0] || WEAPONS[0];
    if (w.cost > 0 && p.clout < w.cost) { showMessage('NOT ENOUGH CLOUT', 'Try a cheaper tool.', 1); return; }
    if (w.cost > 0) p.clout -= w.cost;
    rumble(0.35, 60);
    if (w.id === 'cover') spawnShot('cover', p.x + p.dir * 20, p.y + 10, p.dir * 420, 0, 2);
    else if (w.id === 'referral') spawnShot('referral', p.x + p.dir * 20, p.y + 12, p.dir * 560, 0, 4);
    else if (w.id === 'reference') spawnShot('reference', p.x + p.dir * 20, p.y + 12, p.dir * 300, -40, 3);
    else if (w.id === 'standup') {
      showMessage('STANDUP MEETING', 'Everyone align. Nobody speaks.', 1.4);
      G.enemies.forEach(function (e) {
        if (!e.dead && Math.abs(e.x - G.cameraX - W / 2) < W / 2) { damageEnemy(e, 6, 'standup'); e.stun = 1.6; }
      });
      if (G.boss && !G.boss.dead) G.boss.stun = 1.6;
    } else if (w.id === 'bypass') {
      var from = p.x;
      p.x = C.clamp(p.x + p.dir * 190, 0, G.worldWidth - p.w);
      p.invuln = Math.max(p.invuln, 0.45);
      G.enemies.forEach(function (e) {
        if (!e.dead && e.x > Math.min(from, p.x) - e.w && e.x < Math.max(from, p.x) + p.w) damageEnemy(e, 10, 'bypass');
      });
      if (G.boss && !G.boss.dead && G.boss.x > Math.min(from, p.x) - G.boss.w && G.boss.x < Math.max(from, p.x) + p.w) damageBoss(10, 'bypass');
      burst(p.x, p.y + 20, '#6fd6d2', 8);
    } else { p.shield = 6; pop(p.x, p.y - 22, 'DARK MODE ON', '#6fd6d2'); }
    beep(520, 0.1, 'triangle', 0.04);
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

  function cycleWeapon(dir) {
    var i = WEAPONS.findIndex(function (w) { return w.id === G.player.weapon; });
    G.player.weapon = WEAPONS[(i + dir + WEAPONS.length) % WEAPONS.length].id;
    announce('Sub-weapon: ' + G.player.weapon.replace('darkmode', 'dark mode'));
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /* ------------------------------------------------------------------ update */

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
    p.shield = Math.max(0, p.shield - dt);
    p.interrupt = Math.max(0, p.interrupt - dt);
    G.speedBoost = Math.max(0, G.speedBoost - dt);
    p.anim += dt;
    p.cloutTimer += dt;
    if (p.cloutTimer >= 2.5) { p.cloutTimer -= 2.5; p.clout = Math.min(p.maxClout, p.clout + 1); }

    if (consume('prev')) cycleWeapon(-1);
    if (consume('next')) cycleWeapon(1);
    if (edges.weapon) { edges.weapon = false; cycleWeapon(1); }
    if (consume('coffee')) drinkCoffee();
    if (consume('attack')) attack();
    if (G.epilogue || G.screen !== 'playing') return;
    if (consume('sub')) useSub();

    var leftHeld = held('left'), rightHeld = held('right');
    var moving = leftHeld || rightHeld;
    p.still = moving ? 0 : p.still + dt;
    var speed = (G.player.shield > 0 ? 190 : 226) * (G.speedBoost > 0 ? 1.35 : 1);
    if (leftHeld && !rightHeld) { p.vx = Math.max(p.vx - (p.onGround ? 2000 : 1100) * dt, -speed); p.dir = -1; }
    else if (rightHeld && !leftHeld) { p.vx = Math.min(p.vx + (p.onGround ? 2000 : 1100) * dt, speed); p.dir = 1; }
    else p.vx *= Math.pow(0.0009, dt);
    p.x = C.clamp(p.x + p.vx * dt, 0, G.worldWidth - p.w);

    if (p.onGround) p.coyote = COYOTE; else p.coyote = Math.max(0, p.coyote - dt);
    if (consume('jump')) p.jumpBuffer = JUMP_BUFFER; else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -540; p.onGround = false; p.coyote = 0; p.jumpBuffer = 0;
      beep(400, 0.07, 'triangle', 0.03);
    }
    p.vy = Math.min(760, p.vy + 1600 * dt);
    var prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;
    var dropping = held('down');
    for (var i = 0; i < G.platforms.length; i++) {
      var plat = G.platforms[i];
      /* Drop through upper platforms by holding down; land only when falling. */
      if (!dropping && p.vy >= 0 && prevBottom <= plat.y + 6 && p.y + p.h >= plat.y &&
          p.x + p.w > plat.x && p.x < plat.x + plat.w) {
        p.y = plat.y - p.h; p.vy = 0; p.onGround = true;
      }
    }
    if (p.y > H + 80) { p.will = 0; die(); }

    G.cameraX = C.clamp(p.x - W * 0.42, 0, Math.max(0, G.worldWidth - W));
    if (G.encounter && !G.encounterSeen && p.x >= G.worldWidth * G.encounter.fraction) {
      G.screen = 'encounter';
      showOverlay('encounter');
      announce('A hiring encounter is waiting for your response.');
      return;
    }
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
    if (G.screen !== 'playing') return;

    if (G.mode !== 'rush' && p.x >= G.worldWidth - 110 && !G.boss &&
        !(STAGES[G.stage].boss === 'waves' && G.wave < 6)) {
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
        } else if (e.flyer) {
          e.x += e.dir * e.speed * dt;
          e.y = e.baseY + Math.sin(e.t * 2.8) * 30;
          if (e.x < 20 || e.x > G.worldWidth - 60) e.dir *= -1;
        } else if (e.type === 'screener') {
          /* Phone-screen bots lurch forward in bursts, then pause to "check notes". */
          var burst = Math.sin(e.t * 2.2) > 0.1;
          if (burst) e.x += e.dir * e.speed * (1.4 + Math.sin(e.t * 7) * 0.2) * dt;
          if (e.x < 20 || e.x > G.worldWidth - 60 || (e.x > 0 && blockedAhead(e))) e.dir *= -1;
        } else {
          e.x += e.dir * e.speed * dt;
          if (e.x < 20 || e.x > G.worldWidth - 60 || (e.x > 0 && blockedAhead(e))) e.dir *= -1;
        }
      }
      if (e.cool <= 0 && Math.abs(e.x - p.x) < 460) {
        e.cool = e.type === 'filter' ? 2.6 : e.type === 'ghost' ? 3.2 : e.type === 'screener' ? 2.4 : e.type === 'drone' ? 2.8 : 2.0;
        var dx = p.x - e.x;
        var dy = p.y - e.y;
        var len = Math.max(1, Math.hypot(dx, dy));
        if (e.type === 'filter') spawnShot('reject', e.x, e.y + 8, dx / len * 210, dy / len * 210, 1);
        else if (e.type === 'micromanager') spawnShot('sheet', e.x, e.y + 8, dx / len * 180, dy / len * 180 - 90, 1);
        else if (e.type === 'ghost') spawnShot('ghostmail', e.x, e.y + 10, dx / len * 150, 0, 1, true);
        else if (e.type === 'screener') {
          /* "Quick screen" laser: fast horizontal zap. */
          spawnShot('scan', e.x, e.y + 12, (dx > 0 ? 1 : -1) * 320, 0, 1);
        } else if (e.type === 'drone') {
          /* Rejection drone drops a "per my last email" packet. */
          spawnShot('email', e.x, e.y + 10, dx / len * 120, 90, 1);
        }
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
    /* Shots are unlimited but intentionally weak; whip and specials do the real work. */
    if (kind === 'referral') return 4;
    if (kind === 'reference') return 3;
    return 2;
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
        var hit = false;
        for (var j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j];
          if (!e.dead && overlap(s, e)) {
            damageEnemy(e, shotDamage(s.kind), s.kind);
            hit = true;
            if (s.pierce > 0) { s.pierce--; s.x = e.x + (s.vx > 0 ? e.w : -s.w); }
            else remove = true;
            break;
          }
        }
        if (!remove && G.boss && !G.boss.dead && overlap(s, G.boss)) {
          damageBoss(shotDamage(s.kind), s.kind);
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
      if (overlap(p, { x: item.x, y: item.y, w: item.w || 18, h: item.h || 18 })) {
        if (item.kind === 'coffee') { p.coffee = Math.min(9, p.coffee + 1); pop(item.x, item.y, 'COFFEE', '#d9a441'); }
        else if (item.kind === 'boost') applyRecruiterBoost(item);
        else {
          if (p.relics.indexOf(item.kind) === -1) p.relics.push(item.kind);
          pop(item.x, item.y, RELIC_NAMES[item.kind] || item.kind.toUpperCase(), '#6fd6d2');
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
    if (!b && !G.bossTriggered && stageBoss !== 'waves' && p.x > G.worldWidth - 1000) {
      if (!G.recruiterBoosted) spawnRecruiterBoost();
      spawnBoss(stageBoss);
    }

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
    b.t += dt;
    if (b.dialogue) {
      b.dialogue.age += dt;
      if (b.dialogue.age >= b.dialogue.life) b.dialogue = null;
    }
    if (b.t - (b.spokeAt || 0) >= 13 && !b.dialogue) bossSpeaks(b, (b.lineIndex || 0) + 1);
    b.cool -= dt * (G.difficulty === 'hard' ? 1.25 : G.difficulty === 'medium' ? 1.12 : 1);
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.stun = Math.max(0, b.stun - dt);
    b.lunge = Math.max(0, b.lunge - dt);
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
        b.cool = 3.4; b.lunge = 0.42;
        pop(b.x, b.y - 16, 'CULTURE FIT CHECK', '#d9a441');
      });
    }

    if (b.cool <= 0 && !b.tell) {
      var label = b.kind === 'wraith' ? 'GHOSTING — DODGE'
        : b.kind === 'dracula' ? (b.t > 12 ? 'PHASE 2 — DUCK' : 'REJECTION — DODGE')
          : b.kind === 'shredder' ? 'SHRED — DODGE' : 'PANEL QUESTION — DODGE';
      setTell(b, label, b.kind === 'dracula' ? 0.55 : 0.45, '#ff7591', function () {
        b.cool = b.kind === 'dracula' ? 1.5 : 2.2;
        var dx = p.x - b.x, dy = p.y - b.y;
        var len = Math.max(1, Math.hypot(dx, dy));
        if (b.kind === 'shredder' || b.kind === 'dracula' || b.kind.indexOf('panel') === 0) {
          spawnShot('paper', b.x + 20, b.y + 24, dx / len * 240, dy / len * 240, 1);
          if (b.kind === 'dracula' && b.t > 12) {
            spawnShot('paper', b.x + 20, b.y + 10, -260, -120, 1);
            spawnShot('paper', b.x + 20, b.y + 40, -260, 120, 1);
          }
        } else if (b.kind === 'wraith') {
          spawnShot('ghostmail', b.x + 20, b.y + 30, dx / len * 200, 0, 1, true);
          if (b.t > 9 && G.enemies.length < 4) spawnEnemy('ghost', b.x - 60, GROUND - 80);
        }
      });
    }
    if (overlap(p, b)) hurtPlayer(1, b.kind === 'wraith' || b.kind === 'dracula', b.x + b.w / 2);
  }

  function updateWaves(dt) {
    if (STAGES[G.stage].boss !== 'waves') return;
    if (G.wave >= 6) return;
    if (G.enemies.length === 0) {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) {
        G.wave++;
        if (G.wave > 6) {
          if (!G.coffeeUsed) G.secretPath = true;
          logEvent('stage'); addKudos(500);
          showMessage('TAKE-HOME COMPLETE', 'The role has been filled. Apply again.', 2.4);
          advanceStage();
          return;
        }
        if (G.wave === 1 && !G.recruiterBoosted) spawnRecruiterBoost();
        showMessage('ASSIGNMENT ' + G.wave + ' / 6', 'Due in 12 hours. No payment.', 1.8);
        for (var i = 0; i < 3; i++) {
          spawnEnemy(i === 2 ? 'filter' : 'intern', G.cameraX + 560 + i * 90, GROUND - 44);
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

  function advanceStage(route) {
    if (G.mode === 'classic' && G.stage < STAGES.length - 1 && !ROUTES[route]) {
      G.screen = 'route';
      showOverlay('route');
      return;
    }
    if (ROUTES[route]) {
      G.route = route;
      G.encounterSeen = false;
      G.screen = 'playing';
      hideOverlay();
    }
    logEvent('stage'); addKudos(500);
    if (G.stage >= STAGES.length - 1) { finishRun(G.ending || 'offer'); return; }
    G.player.will = G.player.maxWill;
    G.checkpointX = 72;
    loadStage(G.stage + 1);
    beep(520, 0.22, 'triangle', 0.05);
  }

  function resolveEncounter(choice) {
    if (!G || G.screen !== 'encounter' || !G.encounter) return;
    var event = ENCOUNTERS[G.encounter.index];
    var reward = choice >= 0 && event.choices[choice] ? event.choices[choice][1] : '';
    var p = G.player;
    if (reward === 'coffee') { p.will = Math.min(p.maxWill, p.will + 2); p.coffee = Math.min(9, p.coffee + 1); }
    else if (reward === 'clout') p.clout = Math.min(p.maxClout, p.clout + 4);
    else if (reward === 'shield') p.shield = Math.max(p.shield, 6);
    else if (reward === 'speed') G.speedBoost = Math.max(G.speedBoost, 8);
    else if (reward === 'kudos') addKudos(100);
    G.encounterSeen = true;
    G.screen = 'playing';
    writeSave();
    hideOverlay();
    showMessage(reward ? 'ENCOUNTER RESOLVED' : 'INVITATION DECLINED',
      reward ? 'Your response has been recorded. Enjoy the benefit.' : 'Your calendar remains suspiciously full.', 4);
  }

  function die() {
    if (G.screen === 'dead') return;
    logEvent('death'); G.deaths++; G.result = buildResult(false);
    pickRejection();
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
    clearSave();
    beep(660, 0.4, 'triangle', 0.06);
    rumble(0.6, 200);
    var isCampaignWin = G.mode === 'classic' && (ending === 'final_rejection' || ending === 'intern' || ending === 'offer' || ending === 'freeze');
    if (isCampaignWin) {
      try { localStorage.setItem('jobvania.campaign-difficulty', ending === 'intern' ? 'hard' : nextCampaignDifficulty()); } catch (err) {}
    }
    if (isCampaignWin) {
      G.screen = 'campaign';
      G.campaign = {
        difficulty: campaignDifficulty(),
        next: nextCampaignDifficulty(),
        message: ending === 'intern' ? 'Your first unpaid shift is complete.' :
          ending === 'final_rejection' ? 'Your next application starts at the gatehouse.' : pickCampaignMessage(),
        ending: ending
      };
      announce('Run complete. ' + ending + '. ' + G.campaign.message);
      showOverlay('campaign');
      return;
    }
    G.screen = 'won';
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
    p.will = p.maxWill; p.clout = 6; p.invuln = 1.2; p.shield = 0; p.interrupt = 0;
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
    if (G && G.epilogue) { drawInternship(); return; }
    if (!G) { drawTitleBackdrop(); return; }
    var pal = PALETTES[G.stage];
    var sx = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    var sy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    drawBackground(pal);
    ctx.save();
    ctx.translate(-Math.round(G.cameraX), 0);
    drawProps(pal, true);
    drawEncounterMarker();
    drawPlatforms(pal);
    drawProps(pal, false);
    drawPickups();
    drawEnemies();
    drawInternal();
    drawBoss(pal);
    drawPlayer(pal);
    drawShots();
    drawParticles();
    drawPops();
    ctx.restore();
    drawForeground(pal);
    ctx.restore();
    drawHud(pal);
    drawBossDialogue();
    if (G.message) drawMessage();
    if (G.screen === 'dead' && overlay.hidden) drawDeathVeil();
  }

  function drawTitleBackdrop() {
    var pal = PALETTES[4];
    drawBackground(pal);
    ctx.fillStyle = 'rgba(5,4,9,.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = '28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#efe9d9';
    ctx.fillText('JOBVANIA', W / 2, 230);
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#d9a441';
    ctx.fillText('SYMPHONY OF REJECTION', W / 2, 258);
  }

  function drawEncounterMarker() {
    if (!G.encounter || G.encounterSeen) return;
    var x = G.worldWidth * G.encounter.fraction;
    ctx.save();
    ctx.fillStyle = '#55401d'; ctx.fillRect(x - 3, GROUND - 58, 6, 58);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(x - 17, GROUND - 65, 34, 28);
    ctx.fillStyle = '#100c18'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('?', x, GROUND - 44);
    ctx.restore();
  }

  function drawBackground(pal) {
    /* Also used by the title backdrop, when no run exists yet. */
    var cam = G ? G.cameraX : 0;
    var clock = G ? G.time : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.sky[0]); grad.addColorStop(1, pal.sky[1]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

    // Distant stars / office-window lights for depth.
    ctx.fillStyle = '#fff';
    for (var s = 0; s < 40; s++) {
      var sx = ((s * 97) % W + (W - (cam * 0.03) % W)) % W;
      var sy = (s * 53) % 180;
      ctx.globalAlpha = 0.08 + (s % 5) * 0.03;
      ctx.fillRect(sx, sy, (s % 3) === 0 ? 2 : 1, (s % 4) === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    var moonX = 760 - cam * 0.06;
    ctx.fillStyle = pal.glow; ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.arc(moonX, 90, 62, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(moonX, 90, 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // Far skyline layer.
    ctx.fillStyle = pal.far;
    var off = (cam * 0.18) % 240;
    for (var i = -1; i < 6; i++) {
      var x = i * 240 - off;
      ctx.fillRect(x + 20, 190, 110, 262);
      ctx.beginPath(); ctx.moveTo(x + 20, 190); ctx.lineTo(x + 75, 130); ctx.lineTo(x + 130, 190); ctx.fill();
      ctx.fillRect(x + 58, 240, 34, 52);
      // lit windows
      ctx.fillStyle = pal.glow; ctx.globalAlpha = 0.08;
      for (var wy = 210; wy < 430; wy += 28) {
        if (((i + 3) * 7 + wy) % 3 !== 0) ctx.fillRect(x + 34 + ((wy / 28) % 2) * 28, wy, 10, 12);
      }
      ctx.globalAlpha = 1; ctx.fillStyle = pal.far;
    }

    // Mid parallax arches/pillars.
    ctx.strokeStyle = pal.edge; ctx.globalAlpha = 0.18; ctx.lineWidth = 2;
    for (var c = 0; c < 7; c++) {
      var cx = c * 150 - (cam * 0.5) % 150;
      ctx.beginPath(); ctx.moveTo(cx, GROUND); ctx.lineTo(cx, GROUND - 170); ctx.lineTo(cx + 46, GROUND - 210); ctx.lineTo(cx + 92, GROUND - 170); ctx.lineTo(cx + 92, GROUND); ctx.stroke();
      // hanging cable/light
      ctx.beginPath(); ctx.moveTo(cx + 46, GROUND - 210); ctx.lineTo(cx + 46, GROUND - 185); ctx.stroke();
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.12;
      ctx.beginPath(); ctx.arc(cx + 46, GROUND - 182, 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.18; ctx.strokeStyle = pal.edge;
    }
    ctx.globalAlpha = 1;

    // Stage fog/haze band.
    var fog = (G && STAGES[G.stage] && STAGES[G.stage].fog) || 'rgba(120,120,160,.04)';
    var haze = ctx.createLinearGradient(0, H - 220, 0, H);
    haze.addColorStop(0, 'rgba(0,0,0,0)');
    haze.addColorStop(1, fog);
    ctx.fillStyle = haze; ctx.fillRect(0, H - 240, W, 240);

    if (!settings.reducedMotion) {
      ctx.strokeStyle = pal.glow; ctx.globalAlpha = 0.1;
      for (var r = 0; r < 26; r++) {
        var rx = (r * 79 + clock * 90) % (W + 40) - 20;
        var ry = (r * 131 + clock * 320) % H;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 18); ctx.stroke();
      }
      // subtle drifting motes
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.08;
      for (var m = 0; m < 12; m++) {
        var mx = ((m * 137) + clock * (8 + (m % 3) * 4) - cam * 0.2) % (W + 40);
        if (mx < -20) mx += W + 40;
        var my = 120 + ((m * 71) % 260) + Math.sin(clock * 0.8 + m) * 10;
        ctx.fillRect(mx, my, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPlatforms(pal) {
    for (var i = 0; i < G.platforms.length; i++) {
      var p = G.platforms[i];
      if (p.x + p.w < G.cameraX - 120 || p.x > G.cameraX + W + 120) continue;
      // body
      ctx.fillStyle = pal.stone;
      ctx.fillRect(p.x, p.y + 4, p.w, p.h);
      // top edge + highlight
      ctx.fillStyle = pal.edge;
      ctx.fillRect(p.x, p.y, p.w, 4);
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fillRect(p.x + 2, p.y + 1, Math.max(0, p.w - 4), 1);
      if (p.y < GROUND - 20) {
        // floating platform underside details
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (var b = 0; b < p.w; b += 24) ctx.fillRect(p.x + b + 4, p.y + 8, 16, 4);
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.fillRect(p.x + 4, p.y + p.h - 6, p.w - 8, 3);
        // little hanging bolts
        ctx.fillStyle = pal.edge;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(p.x + 6, p.y + 14, 2, 2);
        ctx.fillRect(p.x + p.w - 8, p.y + 14, 2, 2);
        ctx.globalAlpha = 1;
      } else {
        // ground texture
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        for (var g = p.x % 64; g < p.x + p.w; g += 64) ctx.fillRect(g + 10, p.y + 18, 3, 42);
        ctx.fillStyle = 'rgba(255,255,255,.04)';
        for (var g2 = p.x % 96; g2 < p.x + p.w; g2 += 96) ctx.fillRect(g2 + 18, p.y + 30, 22, 2);
      }
    }
    var exitX = G.worldWidth - 90;
    // exit door/frame
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(exitX - 16, GROUND - 112, 38, 112);
    ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.5 + Math.sin(G.time * 4) * 0.2;
    ctx.lineWidth = 2;
    ctx.strokeRect(exitX - 14, GROUND - 110, 34, 110);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.18 + Math.sin(G.time * 4) * 0.08;
    ctx.fillRect(exitX - 12, GROUND - 108, 30, 108);
    ctx.globalAlpha = 1;
    ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = pal.accent;
    ctx.fillText('EXIT', exitX + 3, GROUND - 118);
    for (var j = 0; j < G.checkpoints.length; j++) {
      var cx = G.checkpoints[j];
      var reached = j < G.checkpointIndex;
      ctx.fillStyle = reached ? '#6fd6d2' : 'rgba(217,164,65,.45)';
      ctx.fillRect(cx, GROUND - 74, 3, 74);
      ctx.fillRect(cx - 8, GROUND - 80, 20, 6);
      // little flag
      ctx.beginPath();
      ctx.moveTo(cx + 3, GROUND - 78);
      ctx.lineTo(cx + 22, GROUND - 70);
      ctx.lineTo(cx + 3, GROUND - 62);
      ctx.closePath();
      ctx.fillStyle = reached ? 'rgba(111,214,210,.8)' : 'rgba(217,164,65,.55)';
      ctx.fill();
      ctx.font = '8px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = reached ? '#6fd6d2' : 'rgba(217,164,65,.7)';
      ctx.fillText(reached ? 'CHECKPOINT' : 'RE-SUBMIT', cx + 2, GROUND - 88);
    }
  }

  function drawPlayer(pal) {
    var p = G.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(p.dir, 1);
    var bob = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.anim * 14) * 2 : 0;
    ctx.fillStyle = '#1b1220';
    ctx.beginPath(); ctx.moveTo(-12, 0 + bob); ctx.lineTo(-8, -26 + bob); ctx.lineTo(8, -26 + bob); ctx.lineTo(13, 0 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c43d52';
    ctx.beginPath(); ctx.moveTo(-10, -2 + bob); ctx.lineTo(9, -2 + bob); ctx.lineTo(6, -20 + bob); ctx.lineTo(-7, -24 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#efe9d9';
    ctx.fillRect(-6, -38 + bob, 12, 12);
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(1, -35 + bob, 4, 2);
    if (p.shield > 0) {
      ctx.strokeStyle = '#6fd6d2'; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -20, 28, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (p.attack > 0) {
      ctx.strokeStyle = '#efe9d9'; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(30, -34, 46, -18); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawEnemies() {
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.x < G.cameraX - 80 || e.x > G.cameraX + W + 80) continue;
      ctx.save();
      ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
      var bob = Math.sin(e.t * (e.flyer ? 4 : 2.5)) * (e.flyer ? 2 : 1);
      ctx.translate(0, bob);
      ctx.globalAlpha = e.ghost ? 0.62 : 1;
      var base = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.fillStyle = base;

      if (e.type === 'filter') {
        // ATS scanner bot: boxy body, red scanner eye, little legs.
        ctx.fillStyle = '#20283a'; ctx.fillRect(-e.w / 2, -e.h / 2 + 4, e.w, e.h - 4);
        ctx.fillStyle = base; ctx.fillRect(-e.w / 2 + 2, -e.h / 2 + 6, e.w - 4, e.h - 10);
        ctx.fillStyle = '#0a0d18'; ctx.fillRect(-9, -10, 18, 6);
        ctx.fillStyle = '#ff6a88'; ctx.fillRect(-6, -8, 12, 2);
        ctx.fillStyle = '#0a0d18'; ctx.fillRect(-10, 0, 20, 3);
        // legs
        ctx.fillStyle = '#20283a';
        var step = Math.sin(e.t * 6) * 2;
        ctx.fillRect(-8, e.h / 2 - 6 + step, 4, 6);
        ctx.fillRect(4, e.h / 2 - 6 - step, 4, 6);
        // antenna
        ctx.strokeStyle = base; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, -e.h / 2 + 4); ctx.lineTo(0, -e.h / 2 - 6); ctx.stroke();
        ctx.fillStyle = '#ff6a88'; ctx.fillRect(-2, -e.h / 2 - 8, 4, 3);

      } else if (e.type === 'intern') {
        // Eager intern: small hoodie-ish silhouette, running pose.
        var run = Math.sin(e.t * 10) * 3;
        ctx.fillStyle = base;
        ctx.beginPath(); ctx.moveTo(-e.w / 2, e.h / 2); ctx.lineTo(0, -e.h / 2 + 6); ctx.lineTo(e.w / 2, e.h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(-5, -e.h / 2, 10, 9); // head
        ctx.fillStyle = '#1b1220'; ctx.fillRect(-2, -e.h / 2 + 3, 2, 2); // eye
        // legs
        ctx.strokeStyle = base; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-6 - run, e.h / 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(3, 6); ctx.lineTo(6 + run, e.h / 2); ctx.stroke();
        // badge
        ctx.fillStyle = '#d9a441'; ctx.fillRect(2, -2, 4, 5);

      } else if (e.type === 'ghost') {
        // Ghost email: floaty sheet with tail.
        ctx.fillStyle = base;
        ctx.beginPath(); ctx.arc(0, -4, e.w / 2, Math.PI, 0);
        ctx.lineTo(e.w / 2, e.h / 2);
        ctx.lineTo(e.w / 4, e.h / 2 - 8); ctx.lineTo(0, e.h / 2);
        ctx.lineTo(-e.w / 4, e.h / 2 - 8); ctx.lineTo(-e.w / 2, e.h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0b0714'; ctx.fillRect(-7, -8, 4, 4); ctx.fillRect(3, -8, 4, 4);
        // envelope mark
        ctx.strokeStyle = '#0b0714'; ctx.lineWidth = 1;
        ctx.strokeRect(-6, 2, 12, 8);
        ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(0, 7); ctx.lineTo(6, 2); ctx.stroke();

      } else if (e.type === 'micromanager') {
        // Micromanager: tall clipboard goblin with big eye.
        ctx.fillStyle = base;
        ctx.fillRect(-e.w / 2 + 2, -e.h / 2 + 10, e.w - 4, e.h - 10);
        ctx.fillStyle = '#f2d7b0'; ctx.fillRect(-7, -e.h / 2, 14, 12); // face
        ctx.fillStyle = '#1b1220'; ctx.fillRect(-3, -e.h / 2 + 4, 6, 3); // unblinking eye
        ctx.fillStyle = '#fff'; ctx.fillRect(-1, -e.h / 2 + 4, 2, 2);
        // clipboard
        ctx.fillStyle = '#cfa86a'; ctx.fillRect(e.w / 2 - 6, -4, 10, 14);
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(e.w / 2 - 4, -2, 6, 10);
        ctx.strokeStyle = '#c44a63'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(e.w / 2 - 3, 1); ctx.lineTo(e.w / 2 + 1, 1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(e.w / 2 - 3, 4); ctx.lineTo(e.w / 2 + 1, 4); ctx.stroke();
        // legs
        var ms = Math.sin(e.t * 5) * 2;
        ctx.fillStyle = '#3a2a22'; ctx.fillRect(-8, e.h / 2 - 6 + ms, 4, 6); ctx.fillRect(4, e.h / 2 - 6 - ms, 4, 6);

      } else if (e.type === 'screener') {
        // Phone screener: headset bot.
        ctx.fillStyle = '#2a3348'; ctx.fillRect(-e.w / 2 + 1, -e.h / 2 + 10, e.w - 2, e.h - 12);
        ctx.fillStyle = base; ctx.fillRect(-e.w / 2 + 3, -e.h / 2 + 12, e.w - 6, e.h - 18);
        ctx.fillStyle = '#d8dde8'; ctx.fillRect(-7, -e.h / 2, 14, 12); // head
        // headset
        ctx.strokeStyle = '#7a8498'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -e.h / 2 + 5, 10, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#7a8498'; ctx.fillRect(-12, -e.h / 2 + 3, 3, 8); ctx.fillRect(9, -e.h / 2 + 3, 3, 8);
        ctx.fillStyle = '#1b1220'; ctx.fillRect(-4, -e.h / 2 + 5, 2, 2); ctx.fillRect(2, -e.h / 2 + 5, 2, 2);
        // mic arm
        ctx.strokeStyle = '#7a8498'; ctx.beginPath(); ctx.moveTo(9, -e.h / 2 + 10); ctx.lineTo(4, -e.h / 2 + 14); ctx.stroke();
        // phone screen glow
        ctx.fillStyle = 'rgba(111,214,210,.25)'; ctx.fillRect(-8, -2, 16, 10);

      } else if (e.type === 'drone') {
        // Rejection drone: hovering mail bot.
        ctx.fillStyle = base;
        ctx.beginPath(); ctx.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1b1220'; ctx.fillRect(-8, -3, 16, 6);
        ctx.fillStyle = '#ff7b95'; ctx.globalAlpha = 0.9; ctx.fillRect(-5, -1, 10, 2); ctx.globalAlpha = e.ghost ? 0.62 : 1;
        // rotors
        ctx.strokeStyle = '#d6d9e4'; ctx.lineWidth = 1.5;
        var rot = Math.sin(e.t * 24) * 10;
        ctx.beginPath(); ctx.moveTo(-e.w / 2 - 8, -e.h / 2 - 2); ctx.lineTo(-e.w / 2 + 8, -e.h / 2 - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(e.w / 2 - 8, -e.h / 2 - 2); ctx.lineTo(e.w / 2 + 8, -e.h / 2 - 2); ctx.stroke();
        ctx.fillStyle = '#d6d9e4';
        ctx.fillRect(-e.w / 2 - rot * 0.2, -e.h / 2 - 3, 3, 2);
        ctx.fillRect(e.w / 2 + rot * 0.2 - 3, -e.h / 2 - 3, 3, 2);
        // dangling mail
        ctx.fillStyle = '#efe9d9'; ctx.fillRect(-5, e.h / 2 - 1, 10, 7);
        ctx.strokeStyle = '#c44a63'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5, e.h / 2 - 1); ctx.lineTo(0, e.h / 2 + 3); ctx.lineTo(5, e.h / 2 - 1); ctx.stroke();

      } else {
        // Fallback generic.
        ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
      }

      // Tiny HP pips for tougher enemies (non-one-shot feel).
      if (e.maxHp > 8 && e.hp > 0) {
        var pips = Math.max(1, Math.ceil(e.maxHp / 6));
        var filled = Math.max(0, Math.ceil(e.hp / 6));
        for (var pi = 0; pi < pips; pi++) {
          ctx.fillStyle = pi < filled ? '#d9a441' : 'rgba(0,0,0,.35)';
          ctx.fillRect(-pips * 3 + pi * 6, -e.h / 2 - 9, 4, 3);
        }
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function drawInternal() {
    if (!G.internal) return;
    var it = G.internal;
    ctx.fillStyle = it.stun > 0 ? '#6b6472' : '#d9a441';
    ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.fillStyle = '#efe9d9'; ctx.fillRect(it.x + 4, it.y - 10, 14, 12);
    ctx.font = '9px ui-monospace, monospace'; ctx.fillStyle = '#d9a441';
    ctx.fillText('INTERNAL', it.x + 12, it.y - 18);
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

  function drawBoss(pal) {
    var b = G.boss;
    if (!b || b.dead) return;
    var cx = b.x + b.w / 2;
    ctx.save();
    ctx.translate(cx, b.y + b.h / 2);
    var body = b.tell ? '#663042' : (b.kind === 'dracula' ? '#511827' : '#2d4a3a');
    ctx.fillStyle = b.hitFlash > 0 ? '#fff' : body;
    ctx.beginPath(); ctx.moveTo(-b.w / 2, b.h / 2); ctx.lineTo(-b.w / 2 + 8, -b.h / 2 + 20);
    ctx.lineTo(0, -b.h / 2); ctx.lineTo(b.w / 2 - 8, -b.h / 2 + 20); ctx.lineTo(b.w / 2, b.h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c43d52';
    ctx.fillRect(-22, -30, 13, 5); ctx.fillRect(9, -30, 13, 5);
    if (b.stun > 0) { ctx.fillStyle = '#d9a441'; ctx.fillRect(-34, -46, 68, 4); }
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
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(bx - 2, b.y - 12, barW + 4, 7);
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
      var friendlyColor = { referral: '#d9a441', reference: '#6fd6d2', cover: '#efe9d9' }[s.kind];
      ctx.save();
      if (friendlyColor) {
        ctx.fillStyle = friendlyColor;
        if (s.kind === 'reference') {
          ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + s.h / 2, 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = friendlyColor; ctx.globalAlpha = 0.4; ctx.strokeRect(s.x - 2, s.y - 2, s.w + 4, s.h + 4);
        } else if (s.kind === 'referral') {
          ctx.fillRect(s.x, s.y + 2, s.w + 6, s.h - 4);
          ctx.fillStyle = '#fff3bf'; ctx.fillRect(s.x + s.w + 2, s.y + 3, 3, s.h - 6);
        } else {
          ctx.fillRect(s.x, s.y, s.w, s.h);
          ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(s.x + 2, s.y + 3, s.w - 4, 2);
        }
      } else if (s.kind === 'ghostmail') {
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#c58cff';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#4b1f61'; ctx.lineWidth = 1;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w / 2, s.y + s.h / 2); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
      } else if (s.kind === 'scan') {
        ctx.fillStyle = '#8ef0ff';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5;
        ctx.fillRect(s.x + 2, s.y + 1, s.w - 4, 1);
      } else if (s.kind === 'email') {
        ctx.fillStyle = '#efe9d9';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#c44a63'; ctx.lineWidth = 1;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w / 2, s.y + s.h / 2); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
      } else if (s.kind === 'sheet') {
        ctx.fillStyle = '#f2ead8';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#c4b89a';
        ctx.fillRect(s.x + 3, s.y + 3, s.w - 6, 1);
        ctx.fillRect(s.x + 3, s.y + 6, s.w - 8, 1);
      } else {
        ctx.fillStyle = s.ghost ? '#c58cff' : '#8fb6ff';
        ctx.fillRect(s.x, s.y, s.w, s.h);
      }
      ctx.restore();
    }
  }

  function drawProps(pal, backLayer) {
    if (!G.props) return;
    for (var i = 0; i < G.props.length; i++) {
      var p = G.props[i];
      var isBack = !!p.back;
      if (isBack !== backLayer) continue;
      if (p.x < G.cameraX - 120 || p.x > G.cameraX + W + 120) continue;
      ctx.save();
      ctx.globalAlpha = isBack ? 0.35 : 0.75;
      var x = p.x, y = p.y;
      switch (p.kind) {
        case 'desk':
          ctx.fillStyle = '#3a2a1e';
          ctx.fillRect(x, y - 18, 34, 4);
          ctx.fillRect(x + 2, y - 14, 3, 14);
          ctx.fillRect(x + 29, y - 14, 3, 14);
          ctx.fillStyle = pal.edge; ctx.fillRect(x + 6, y - 28, 14, 10);
          ctx.fillStyle = '#10131b'; ctx.fillRect(x + 7, y - 27, 12, 8);
          break;
        case 'scanner':
          ctx.fillStyle = '#5a6275';
          ctx.fillRect(x, y - 24, 26, 20);
          ctx.fillStyle = pal.accent; ctx.globalAlpha = (isBack ? 0.2 : 0.55) + Math.sin(G.time * 4 + x) * 0.1;
          ctx.fillRect(x + 3, y - 16, 20, 3);
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          ctx.fillStyle = '#2b2f3a'; ctx.fillRect(x + 4, y - 6, 18, 4);
          break;
        case 'plant':
          ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x + 8, y - 10, 10, 10);
          ctx.fillStyle = '#3f8a5a';
          ctx.beginPath(); ctx.arc(x + 13, y - 18, 8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + 7, y - 14, 5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + 19, y - 14, 5, 0, Math.PI * 2); ctx.fill();
          break;
        case 'tomb':
          ctx.fillStyle = '#5b6272';
          ctx.fillRect(x + 2, y - 28, 20, 28);
          ctx.beginPath(); ctx.arc(x + 12, y - 28, 10, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#2b2f39'; ctx.fillRect(x + 9, y - 22, 6, 2); ctx.fillRect(x + 11, y - 24, 2, 8);
          break;
        case 'candle':
          ctx.fillStyle = '#d8d0bf'; ctx.fillRect(x + 10, y - 18, 6, 18);
          ctx.fillStyle = '#ffcf70'; ctx.globalAlpha = (isBack ? 0.25 : 0.7);
          ctx.beginPath(); ctx.arc(x + 13, y - 24 + Math.sin(G.time * 8 + x) * 1.5, 4, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = isBack ? 0.12 : 0.2;
          ctx.beginPath(); ctx.arc(x + 13, y - 24, 10, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          break;
        case 'cobweb':
          ctx.strokeStyle = 'rgba(230,230,255,.5)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x, y - 40); ctx.lineTo(x + 30, y - 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 30, y - 40); ctx.lineTo(x, y - 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 15, y - 40); ctx.lineTo(x + 15, y - 10); ctx.stroke();
          ctx.beginPath(); ctx.arc(x + 15, y - 10, 16, Math.PI, 0); ctx.stroke();
          break;
        case 'chair':
          ctx.fillStyle = '#3f4658';
          ctx.fillRect(x + 4, y - 28, 18, 4); ctx.fillRect(x + 4, y - 28, 4, 16);
          ctx.fillRect(x + 4, y - 14, 18, 4);
          ctx.fillRect(x + 5, y - 10, 3, 10); ctx.fillRect(x + 18, y - 10, 3, 10);
          break;
        case 'screen':
          ctx.fillStyle = '#2b3142'; ctx.fillRect(x + 2, y - 34, 30, 22);
          ctx.fillStyle = '#0b1018'; ctx.fillRect(x + 4, y - 32, 26, 16);
          ctx.fillStyle = pal.accent; ctx.globalAlpha = (isBack ? 0.15 : 0.45);
          ctx.fillRect(x + 7, y - 28, 12, 2); ctx.fillRect(x + 7, y - 23, 18, 2);
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          ctx.fillStyle = '#596070'; ctx.fillRect(x + 15, y - 12, 4, 8); ctx.fillRect(x + 9, y - 4, 16, 3);
          break;
        case 'laptop':
          ctx.fillStyle = '#7a8498'; ctx.fillRect(x + 2, y - 6, 28, 4);
          ctx.fillRect(x + 6, y - 24, 20, 16);
          ctx.fillStyle = '#111827'; ctx.fillRect(x + 8, y - 22, 16, 12);
          ctx.fillStyle = pal.accent; ctx.globalAlpha = isBack ? 0.15 : 0.35;
          ctx.fillRect(x + 10, y - 19, 8, 2);
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          break;
        case 'papers':
          ctx.fillStyle = '#e8e1cf';
          ctx.fillRect(x + 4, y - 4, 18, 3); ctx.fillRect(x + 6, y - 8, 18, 3); ctx.fillRect(x + 2, y - 12, 18, 3);
          ctx.fillStyle = '#c44a63'; ctx.globalAlpha = 0.6; ctx.fillRect(x + 9, y - 10, 6, 1);
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          break;
        case 'coffee':
          ctx.fillStyle = '#d7d2c8'; ctx.fillRect(x + 8, y - 14, 10, 12);
          ctx.strokeStyle = '#d7d2c8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + 20, y - 9, 3, -Math.PI/2, Math.PI/2); ctx.stroke();
          ctx.fillStyle = '#d9a441'; ctx.globalAlpha = 0.3;
          ctx.beginPath(); ctx.moveTo(x + 11, y - 16); ctx.lineTo(x + 9, y - 22); ctx.moveTo(x + 15, y - 16); ctx.lineTo(x + 17, y - 22); ctx.stroke();
          ctx.globalAlpha = isBack ? 0.35 : 0.75;
          break;
        case 'banner':
          ctx.fillStyle = '#6f2334'; ctx.fillRect(x + 8, y - 70, 20, 42);
          ctx.fillStyle = '#d9a441'; ctx.fillRect(x + 8, y - 70, 20, 3);
          ctx.fillRect(x + 16, y - 62, 4, 16);
          ctx.strokeStyle = '#8c8f99'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 18, y - 70); ctx.lineTo(x + 18, y); ctx.stroke();
          break;
        case 'throne':
          ctx.fillStyle = '#4a1a28'; ctx.fillRect(x - 4, y - 44, 34, 44);
          ctx.fillRect(x, y - 62, 26, 20);
          ctx.fillStyle = '#d9a441'; ctx.fillRect(x + 10, y - 56, 6, 10);
          break;
        case 'chains':
          ctx.strokeStyle = '#8a8f9a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 8, y - 70); ctx.lineTo(x + 8, y - 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 20, y - 70); ctx.lineTo(x + 20, y - 20); ctx.stroke();
          for (var cy = y - 60; cy < y - 10; cy += 10) { ctx.strokeRect(x + 5, cy, 6, 8); }
          break;
      }
      ctx.restore();
    }
  }

  function drawForeground(pal) {
    // Subtle vignette/ground fog in screen space for depth.
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.35, 120, W * 0.5, H * 0.5, 620);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    var mist = ctx.createLinearGradient(0, H - 90, 0, H);
    mist.addColorStop(0, 'rgba(0,0,0,0)');
    mist.addColorStop(1, (G && STAGES[G.stage] && STAGES[G.stage].fog) ? STAGES[G.stage].fog.replace(/[\d.]+\)$/, '0.16)') : 'rgba(60,60,90,0.12)');
    ctx.fillStyle = mist; ctx.fillRect(0, H - 100, W, 100);

    // Stage label watermark (very subtle).
    if (G && G.time < 3.5) {
      ctx.globalAlpha = C.clamp(0.18 - G.time * 0.04, 0, 0.18);
      ctx.fillStyle = pal.edge;
      ctx.font = 'bold 42px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(G.stage + 1), W - 24, H - 24);
      ctx.globalAlpha = 1;
    }
  }

  function drawPickups() {
    for (var i = 0; i < G.pickups.length; i++) {
      var p = G.pickups[i];
      var y = p.y + Math.sin(p.t * 3) * 3;
      if (p.kind === 'boost') {
        ctx.fillStyle = p.color || '#d9a441';
        ctx.fillRect(p.x, y, p.w, p.h);
        ctx.strokeStyle = '#efe9d9'; ctx.globalAlpha = 0.8; ctx.strokeRect(p.x - 1, y - 1, p.w + 2, p.h + 2); ctx.globalAlpha = 1;
        ctx.fillStyle = '#0b0714'; ctx.font = '9px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText('NPC', p.x + p.w / 2, y + 18);
        continue;
      }
      ctx.fillStyle = p.kind === 'coffee' ? '#d9a441' : '#6fd6d2';
      ctx.fillRect(p.x, y, 16, 16);
      ctx.fillStyle = '#0b0714'; ctx.font = '9px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(p.kind === 'coffee' ? 'C' : 'R', p.x + 8, y + 12);
      if (p.kind !== 'coffee') {
        ctx.strokeStyle = '#d9a441'; ctx.globalAlpha = 0.7;
        ctx.strokeRect(p.x - 1, y - 1, 18, 18); ctx.globalAlpha = 1;
      }
    }
  }

  function drawParticles() {
    for (var i = 0; i < G.particles.length; i++) {
      var q = G.particles[i];
      ctx.globalAlpha = C.clamp(q.life * 1.6, 0, 1);
      ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawPops() {
    ctx.textAlign = 'center'; ctx.font = '11px ui-monospace, monospace';
    for (var i = 0; i < G.pops.length; i++) {
      var p = G.pops[i];
      if (!p.text) continue;
      ctx.globalAlpha = C.clamp(p.life * 1.4, 0, 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(pal) {
    var p = G.player;
    ctx.fillStyle = 'rgba(5,4,9,.82)'; ctx.fillRect(0, 0, W, 56);
    ctx.strokeStyle = pal.edge; ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(W, 56); ctx.stroke(); ctx.globalAlpha = 1;

    ctx.textAlign = 'left'; ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#9a91a8'; ctx.fillText('WILL TO LIVE', 16, 18);
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i < p.will ? '#c43d52' : 'rgba(196,61,82,.18)';
      ctx.fillRect(16 + i * 15, 25, 11, 11);
    }
    ctx.fillStyle = '#9a91a8'; ctx.fillText('CLOUT', 154, 18);
    ctx.fillStyle = 'rgba(111,214,210,.18)'; ctx.fillRect(154, 25, 100, 11);
    ctx.fillStyle = '#6fd6d2'; ctx.fillRect(154, 25, 100 * C.clamp(p.clout / p.maxClout, 0, 1), 11);

    ctx.fillStyle = '#9a91a8'; ctx.fillText('LV ' + p.level + '  XP ' + p.xp + '/' + (p.level * 34), 274, 18);
    ctx.fillStyle = '#d9a441'; ctx.font = '15px ui-monospace, monospace';
    ctx.fillText('KUDOS ' + G.kudos, 274, 41);
    if (settings.linkedOutUnread > 0) {
      ctx.textAlign = 'left'; ctx.fillStyle = '#6fd6d2'; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('LINKEDOUT (' + settings.linkedOutUnread + ')', 430, 41);
    }

    var stageName = G.mode === 'rush' ? 'BOSS RUSH — ' + Math.min(G.rushIndex + 1, 7) + '/7'
      : G.mode === 'daily' ? 'DAILY RUN — ' + G.day : STAGES[G.stage].name;
    ctx.textAlign = 'center'; ctx.font = '12px Georgia, serif'; ctx.fillStyle = '#efe9d9';
    ctx.fillText(stageName, W / 2, 24);
    ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = pal.accent;
    var detail = G.mode === 'rush'
      ? 'BOSS RUSH  •  ' + (G.boss && !G.boss.dead ? Math.ceil(G.boss.hp) + ' HP' : 'NEXT INTERVIEWER')
      : STAGES[G.stage].boss === 'waves'
        ? 'ASSIGNMENT ' + Math.min(6, G.wave) + '/6'
        : 'STREAK ' + G.streak + 's  •  BOSS ' + (G.boss && !G.boss.dead ? Math.ceil(G.boss.hp) + ' HP' : '—');
    ctx.fillText(C.formatTime(G.elapsedMs) + '  •  ' + detail, W / 2, 43);

    if (G.combo > 1) {
      ctx.textAlign = 'center'; ctx.fillStyle = '#d9a441'; ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText('x' + G.combo + ' STYLE', W / 2, 76);
      ctx.fillStyle = 'rgba(217,164,65,.2)'; ctx.fillRect(W / 2 - 45, 82, 90, 4);
      ctx.fillStyle = '#d9a441'; ctx.fillRect(W / 2 - 45, 82, 90 * C.clamp(G.comboTimer / 2.5, 0, 1), 4);
    }

    var padMode = inputMode === 'pad' && settings.gamepadPrompts;
    ctx.textAlign = 'right'; ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#9a91a8';
    ctx.fillText('COFFEE x' + p.coffee + '   ' + (padMode ? '[LT]' : '[1]'), W - 16, 18);
    ctx.fillStyle = '#d9a441';
    ctx.fillText(WEAPONS.filter(function (w) { return w.id === p.weapon; })[0].name + '  ' + (padMode ? '[X]' : '[K]'), W - 16, 41);
    if (p.relics.length) {
      ctx.fillStyle = '#6fd6d2'; ctx.font = '9px ui-monospace, monospace';
      ctx.fillText(p.relics.map(function (r) { return RELIC_NAMES[r] || r; }).join(' + '), W - 16, 54);
    }
    if (padMode) {
      ctx.fillStyle = '#6fd6d2'; ctx.font = '9px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('GAMEPAD: A JUMP  B WHIP  X SUB  Y CYCLE  START PAUSE', 16, 74);
    }
    ctx.textAlign = 'left';
  }

  function drawMessage() {
    var m = G.message;
    ctx.fillStyle = 'rgba(5,4,9,.78)'; ctx.fillRect(W / 2 - 300, H / 2 - 46, 600, 80);
    ctx.strokeStyle = '#d9a441'; ctx.globalAlpha = 0.5; ctx.strokeRect(W / 2 - 300, H / 2 - 46, 600, 80); ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#efe9d9'; ctx.font = '20px Georgia, serif';
    ctx.fillText(m.title, W / 2, H / 2 - 12);
    if (m.sub) { ctx.fillStyle = '#9a91a8'; ctx.font = '11px ui-monospace, monospace'; ctx.fillText(m.sub, W / 2, H / 2 + 14); }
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

  function scorecardSize(width, height) {
    /* The card is a logical 480x620 design, but a bigger screen gets a bigger
     * PNG. Text never relies on the browser window to stay inside the card. */
    var short = Math.min(width || window.innerWidth || 480, height || window.innerHeight || 620);
    var scale = short >= 900 ? 1.5 : short >= 680 ? 1.25 : short >= 520 ? 1.1 : 1;
    return { w: Math.round(480 * scale), h: Math.round(620 * scale), scale: scale };
  }

  function scorecardData(result) {
    /* Pick once per result so repeated downloads show the same gag. */
    if (typeof result.gagIndex !== 'number') {
      result.gagIndex = Math.floor(Math.random() * SCORECARD_LINES.length);
    }
    return {
      board: C.BOARDS[result.run.board].label.toUpperCase(),
      gag: SCORECARD_LINES[result.gagIndex]
    };
  }

  function wrapCardLines(g, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var candidate = line ? line + ' ' + words[i] : words[i];
      if (g.measureText(candidate).width > maxWidth && line) {
        lines.push(line); line = words[i];
      } else line = candidate;
    }
    if (line) lines.push(line);
    return lines;
  }

  var VICTORY_LINES = [
    'Cleared every round. Compensation remains a mystery.',
    'The castle is pleased to offer you more interviews.',
    'An offer is being drafted by a very slow raven.',
    'Congratulations. Your exposure package is competitive.'
  ];

  function outcomeLine(result) {
    if (result.ending === 'intern') return 'Hired! Please purchase your own uniform and training.';
    if (result.ending === 'final_rejection') return 'The role went to the hiring manager’s wife’s nephew’s neighbour.';
    var lines = result.won ? VICTORY_LINES : SCORECARD_LINES;
    var offset = result.won ? 0 : Math.max(0, (result.deaths || 1) - 1);
    return lines[(result.run.seed + offset) % lines.length];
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
        : result.run.mode === 'classic' ? ' / ' + String(result.run.difficulty || 'normal').toUpperCase() : '')],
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

  function hideOverlay() {
    overlay.hidden = true; overlay.innerHTML = ''; overlayKind = '';
    if (document.activeElement && overlay.contains(document.activeElement)) document.activeElement.blur();
  }
  function showOverlay(kind) {
    overlay.hidden = false;
    overlayKind = kind;
    if (kind === 'title') renderTitle();
    else if (kind === 'controls') renderControls();
    else if (kind === 'pause') renderPause();
    else if (kind === 'settings') renderSettings();
    else if (kind === 'linkedout') renderLinkedOut();
    else if (kind === 'dead') renderDead();
    else if (kind === 'won') renderWon();
    else if (kind === 'campaign') renderCampaign();
    else if (kind === 'briefing') renderBriefing();
    else if (kind === 'route') renderRoute();
    else if (kind === 'encounter') renderEncounter();
    else if (kind === 'leaderboard') renderLeaderboard(G ? G.board : 'streak');
    if (kind === 'campaign' || kind === 'briefing') {
      var heading = overlay.querySelector('#overlay-title');
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    } else {
      var first = menuButtons()[0];
      if (first) first.focus({ preventScroll: true });
    }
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

  function renderRoute() {
    var box = panel('Choose your route');
    box.appendChild(el('p', 'Next circle — ' + STAGES[G.stage + 1].name, 'status'));
    Object.keys(ROUTES).forEach(function (id) {
      var route = ROUTES[id];
      box.appendChild(el('p', route.description, 'flavor'));
      box.appendChild(button(route.name.toUpperCase(), function () { advanceStage(id); }, 'primary'));
    });
  }

  function renderBriefing() {
    var box = panel('Letter from the hiring committee');
    box.appendChild(el('div', 'Dear ' + C.sanitizeName(settings.name) + ',\n\n' +
      G.briefing + '\n\nKind regards,\nThe Hiring Committee', 'letter'));
    box.appendChild(button('CONTINUE THE APPLICATION', continueBossBriefing, 'primary'));
  }

  function renderEncounter() {
    var event = ENCOUNTERS[G.encounter.index];
    var box = panel(event.title);
    box.appendChild(el('p', event.text, 'letter'));
    var labels = { coffee: '+1 coffee and +2 will', clout: '+4 clout', shield: '6s shield',
      speed: '8s speed boost', kudos: '+100 kudos' };
    event.choices.forEach(function (choice, index) {
      box.appendChild(button(choice[0] + ' (' + labels[choice[1]] + ')', function () { resolveEncounter(index); }));
    });
    box.appendChild(button('DECLINE', function () { resolveEncounter(-1); }, 'ghost'));
  }

  function panel(title) {
    overlay.innerHTML = '';
    var box = el('div', null, 'panel');
    box.setAttribute('role', 'document');
    var h = el('h2', title); h.id = 'overlay-title'; box.appendChild(h);
    overlay.appendChild(box);
    return box;
  }

  function pickLinkedOut() {
    var count = LINKEDOUT_MESSAGES.length;
    var index = Math.floor(Math.random() * count);
    if (index === linkedOutIndex && count > 1) {
      index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    linkedOutIndex = index;
    return index;
  }

  function pushLinkedOutUnread(count) {
    var n = Math.max(0, Math.floor(count || 0));
    settings.linkedOutUnread = Math.min(99, (settings.linkedOutUnread || 0) + n);
    saveSettings();
  }

  function openLinkedOut(from) {
    linkedOutReturn = from || 'title';
    pickLinkedOut();
    if (settings.linkedOutUnread > 0) {
      settings.linkedOutUnread = 0;
      saveSettings();
    }
    showOverlay('linkedout');
  }

  function renderLinkedOut() {
    var box = panel('LinkedOut — Inbox');
    box.appendChild(el('p', 'Unverified outreach from obvious fake accounts. The grift is the joke, not the people.', 'status'));
    var msg = LINKEDOUT_MESSAGES[linkedOutIndex];
    var card = el('div', null, 'inbox-card');
    card.appendChild(el('div', msg.from + '  <' + msg.email + '>', 'inbox-meta'));
    card.appendChild(el('h3', msg.subject, 'inbox-subject'));
    card.appendChild(el('p', fillLetter(msg.body), 'inbox-body'));
    card.appendChild(el('span', msg.tag, 'inbox-tag'));
    box.appendChild(card);
    var row = el('div', null, 'row');
    row.appendChild(button('NEXT MESSAGE', function () { pickLinkedOut(); renderLinkedOut(); }, 'primary'));
    row.appendChild(button('MARK AS READ', function () { announce('Message marked as read. Nothing changed.'); }, 'ghost'));
    row.appendChild(button('BACK', function () { showOverlay(linkedOutReturn); }, 'ghost'));
    box.appendChild(row);
    box.appendChild(el('p', (linkedOutIndex + 1) + ' of ' + countMessages() + '  •  no links, no tracking, no real employers', 'status'));
  }

  function countMessages() { return LINKEDOUT_MESSAGES.length; }

  function linkedOutButton(label, from) {
    var unread = settings.linkedOutUnread || 0;
    var text = unread > 0 ? label + ' (' + unread + ')' : label;
    return button(text, function () { openLinkedOut(from); });
  }

  function renderTitle() {
    var box = panel('Jobvania');
    box.appendChild(el('p', 'A gothic platformer about the job hunt. Punch the system, not the recruiters.', 'flavor'));
    box.appendChild(el('p', 'Climb five circles of hiring purgatory. Collect clout. Avoid the internal candidate.'));
    var menu = el('div', null, 'menu');
    var hasSave = !!readSave();
      menu.appendChild(button(hasSave ? 'CONTINUE APPLICATION' : 'BEGIN APPLICATION', function () {
        if (hasSave) startRun(true); else startCampaignRun(readCampaignLevel());
      }, 'primary'));
    menu.appendChild(button('BOSS RUSH', function () { startMode('rush'); }));
    menu.appendChild(button('DAILY RUN — ' + C.utcDay(Date.now()), function () { startMode('daily'); }));
    menu.appendChild(linkedOutButton('LINKEDOUT INBOX', 'title'));
    menu.appendChild(button('CONTROLS', function () { showOverlay('controls'); }));
    menu.appendChild(button('LEADERBOARD', function () { showOverlay('leaderboard'); }));
    menu.appendChild(button('SETTINGS', function () { showOverlay('settings'); }));
    box.appendChild(menu);
    box.appendChild(el('p', 'Tip: the Browser Back button is not a valid excuse.', 'flavor'));
  }

  function renderControls() {
    var box = panel('Controls');
    var keysGrid = el('div', null, 'keys');
    var rows = [
      ['A / D or ← →', 'Move'], ['W / Space / ↑', 'Jump'],
      ['J or X', 'Resume Slam (whip)'], ['K or C', 'Use sub-weapon'],
      ['Q / E', 'Cycle sub-weapon'], ['1 or F', 'Drink coffee (+2 will)'],
      ['P / Esc', 'Pause'], ['M', 'Mute and open settings']
    ];
    rows.forEach(function (r) { keysGrid.appendChild(el('kbd', r[0])); keysGrid.appendChild(el('span', r[1])); });
    box.appendChild(keysGrid);
    box.appendChild(el('h3', 'Sub-weapons'));
    WEAPONS.forEach(function (w) {
      box.appendChild(el('p', w.name + ' — ' + w.cost + ' clout. ' + w.hint));
    });
    box.appendChild(el('h3', 'Gamepad (standard mapping)'));
    var padGrid = el('div', null, 'keys');
    var padRows = [
      ['Left stick / D-pad', 'Move'], ['A / Cross', 'Jump · confirm'],
      ['B / Circle', 'Whip · back'], ['X / Square', 'Sub-weapon'],
      ['Y / Triangle', 'Cycle sub-weapon'], ['LB / RB', 'Previous / next weapon'],
      ['LT / RT', 'Coffee'], ['Start', 'Pause · switch active pad'],
      ['D-pad in menus', 'Move focus']
    ];
    padRows.forEach(function (r) { padGrid.appendChild(el('kbd', r[0])); padGrid.appendChild(el('span', r[1])); });
    box.appendChild(padGrid);
    box.appendChild(el('p', 'Connect a pad and press a button. Multiple pads are supported; Start on another pad makes it active. Rumble can be disabled in Settings.', 'status'));
    box.appendChild(el('h3', 'Relics'));
    box.appendChild(el('p', 'SALARY TRANSPARENCY reveals boss health and pay band. ATS WHISPERER doubles damage to filters and referrals. PORTFOLIO adds 30% kudos per kill. TIMEZONE DIFFERENCE slows enemy projectiles.'));
    box.appendChild(el('h3', 'Reading the room'));
    box.appendChild(el('p', 'Bosses announce attacks with a coloured ring and a draining bar before they fire. HIRING MANAGER: press whip during PARRY. DIRECTOR OF VISION: stand still until VISION LOCKED. Jumps forgive a late press just after leaving a ledge and an early press just before landing.'));
    box.appendChild(button('BACK', function () { showOverlay(G && G.screen === 'paused' ? 'pause' : 'title'); }, 'ghost'));
  }

  function renderPause() {
    var box = panel('Application paused');
    box.appendChild(el('p', 'Your status has not changed.', 'flavor'));
    var menu = el('div', null, 'menu');
    menu.appendChild(button('RESUME', togglePause, 'primary'));
    menu.appendChild(linkedOutButton('LINKEDOUT INBOX', 'pause'));
    menu.appendChild(button('CONTROLS', function () { showOverlay('controls'); }));
    menu.appendChild(button('SETTINGS', function () { showOverlay('settings'); }));
    menu.appendChild(button('WITHDRAW APPLICATION', function () { clearSave(); startRun(false); }, 'ghost'));
    box.appendChild(menu);
  }

  function renderSettings() {
    var box = panel('Settings');
    var items = [
      ['muted', 'Mute sound'], ['music', 'Adaptive music'], ['reducedMotion', 'Reduced motion'], ['highContrast', 'High contrast'],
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

  function pickRejection() {
    if (!G) return 0;
    var count = REJECTION_LETTERS.length;
    var index = Math.floor(Math.random() * count);
    /* Random, but never the same polite refusal twice in a row. */
    if (index === G.rejectionIndex && count > 1) {
      index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    G.rejectionIndex = index;
    return index;
  }

  function currentRejection() {
    var index = G && G.rejectionIndex >= 0 ? G.rejectionIndex : 0;
    return fillLetter(REJECTION_LETTERS[index % REJECTION_LETTERS.length]);
  }

  function renderDead() {
    var box = panel('Added to Talent Pool');
    pushLinkedOutUnread(1 + Math.floor(Math.random() * 2));
    box.appendChild(el('p', 'Automated correspondence regarding your application', 'status'));
    box.appendChild(el('div', currentRejection(), 'letter'));
    var bar = el('div', null, 'stat');
    bar.appendChild(el('small', 'Will to live'));
    var meter = el('div'); meter.style.cssText = 'height:8px;background:rgba(196,61,82,.18);margin-top:6px';
    var fill = el('div'); fill.style.cssText = 'height:100%;width:100%;background:#c43d52;transition:width .2s linear';
    meter.appendChild(fill); bar.appendChild(meter); box.appendChild(bar);
    var stats = el('div', null, 'stats');
    stats.appendChild(stat('Time', C.formatTime(G.result.timeMs)));
    stats.appendChild(stat('Kudos', G.result.kudos));
    stats.appendChild(stat('Kills', G.result.computed.kills));
    box.appendChild(stats);
    box.appendChild(submitBlock());
    box.appendChild(shareBlock());
    var menu = el('div', null, 'menu');
    menu.appendChild(button('APPLY AGAIN', restartFromCheckpoint, 'primary'));
    menu.appendChild(button('CHECK STATUS', function () {
      overlay.innerHTML = '';
      var statusBox = panel('Application status');
      var index = G.statusIndex++ % STATUS_UPDATES.length;
      statusBox.appendChild(el('p', fillLetter(STATUS_UPDATES[index]), 'flavor'));
      statusBox.appendChild(button('BACK', function () { showOverlay('dead'); }, 'ghost'));
    }, 'ghost'));
    menu.appendChild(linkedOutButton('LINKEDOUT INBOX', 'dead'));
    box.appendChild(menu);
    G.deathFill = fill;
  }

  function renderCampaign() {
    var c = G.campaign || { difficulty: campaignDifficulty(), next: nextCampaignDifficulty(), message: pickCampaignMessage(), ending: G.ending || 'offer' };
    var box = panel(c.ending === 'intern' ? 'Unpaid Intern Offer' : 'Role Status Update');
    if (c.ending === 'final_rejection') {
      box.appendChild(el('div', 'Dear ' + C.sanitizeName(settings.name) + ',\n\nThank you for defeating Count Rejectionula. We hired the hiring manager’s wife’s nephew’s neighbour. They bring a wealth of relevant family connections.\n\nPlease begin a new application at the next difficulty.\n\nKind regards,\nThe Hiring Committee', 'letter'));
    } else if (c.ending === 'intern') {
      box.appendChild(el('div', 'Dear ' + C.sanitizeName(settings.name) + ',\n\nCongratulations! You are hired as an Unpaid Intern. Please purchase your uniform, mandatory training and access badge. Your salary is £0. Training hours are unpaid.\n\nWelcome to the team!\nThe Hiring Committee', 'letter'));
    }
    box.appendChild(el('p', c.message, 'flavor'));
    var nextLabel = DIFFICULTY[c.next] ? DIFFICULTY[c.next].label : 'HARD';
    box.appendChild(el('p', 'Next run: ' + nextLabel + ' difficulty.', 'status'));
    var stats = el('div', null, 'stats');
    stats.appendChild(stat('Ending', c.ending === 'intern' ? 'Unpaid Intern' : 'Rejection Letter'));
    stats.appendChild(stat('Cleared on', (DIFFICULTY[c.difficulty] || DIFFICULTY.normal).label));
    stats.appendChild(stat('Kudos', G.result ? G.result.kudos : G.kudos));
    box.appendChild(stats);
    box.appendChild(el('p', 'Read your letter, then select Continue to start the next application.', 'status'));
    var menu = el('div', null, 'menu');
    menu.appendChild(button('CONTINUE — ' + nextLabel, function () { startCampaignRun(c.next); }, 'primary'));
    menu.appendChild(button('MAIN MENU', function () { G.screen = 'title'; showOverlay('title'); }, 'ghost'));
    box.appendChild(menu);
  }

  function renderWon() {
    pushLinkedOutUnread(1);
    var title = G.ending === 'freeze' ? 'Hiring Freeze'
      : G.ending === 'internal' ? 'Internal Candidate'
      : G.ending === 'rush' ? 'Panel Gauntlet Cleared'
      : 'Offer Letter';
    var box = panel(title);
    if (G.ending === 'rush') {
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
    var menu = el('div', null, 'menu');
    menu.appendChild(button('NEW APPLICATION', function () {
      if (G.mode === 'rush') startMode('rush');
      else if (G.mode === 'daily') startMode('daily');
      else startCampaignRun(campaignDifficulty());
    }, 'primary'));
    menu.appendChild(button('LEADERBOARD', function () { showOverlay(G.result.run.board); }));
    menu.appendChild(linkedOutButton('LINKEDOUT INBOX', 'won'));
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
    updateMusic();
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
    scorecardSize: function (w, h) { return scorecardSize(w, h); },
    scorecardInfo: function () { return G && G.result ? scorecardData(G.result) : null; },
    spawnEnemy: function (type, x, y) { if (G) spawnEnemy(type, x, y); },
    get inputMode() { return inputMode; },
    get padIndex() { return pad.index; }
  };
})();
