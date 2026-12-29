// ════════════════════ JEU : ZAP RUSH ════════════════════
let gameState = {
  running:   false,
  score:     0,
  combo:     0,
  maxCombo:  0,
  timeLeft:  GAME_DURATION,
  timer:     null,
  countdownTimer: null,
  spawnTimer:null,
  bolts:     [],
  boltId:    0,
};

let arcadeTimeouts = [];
let memoryState = { cards: [], selected: [], moves: 0, pairs: 0, locked: false };
let reactionState = { round: 0, times: [], phase: 'idle', startedAt: 0 };
let snakeState = { snake: [], food: null, direction: 'right', nextDirection: 'right', score: 0, timer: null, started: false, finished: false };
let ticTacToeState = { board: Array(9).fill(''), finished: false, rewardSent: false };
let state2048 = { board: [], score: 0, finished: false, rewardSent: false };
let currentMiniGame = '';

function getArcadeResetDate(user) {
  const reset = user?.lastGameReset;
  if (reset && typeof reset.toDate === 'function') return reset.toDate().toISOString().slice(0, 10);
  if (reset instanceof Date) return reset.toISOString().slice(0, 10);
  return typeof reset === 'string' ? reset : '';
}

function getArcadeDailyCap(user = window.currentUserData || {}) {
  return hasActiveVip(user) ? DAILY_CAP * 2 : DAILY_CAP;
}

window.showJeu = async () => {
  hideAllViews();
  document.getElementById('jeu-view').style.display = 'block';
  setNavActive('nav-games');
  resetArcadePage();
  await loadMyData();
  updateArcadeDaily();
};

function resetArcadePage() {
  cancelActiveGame();
  document.getElementById('arcade-hub').style.display = 'block';
  ['rush-panel', 'memory-panel', 'reaction-panel', 'snake-panel', 'tictactoe-panel', '2048-panel'].forEach(id => {
    document.getElementById(id).style.display = 'none';
  });
  currentMiniGame = '';
}

function updateArcadeDaily() {
  const user = window.currentUserData || {};
  const today = new Date().toISOString().slice(0, 10);
  const daily = getArcadeResetDate(user) === today ? (user.dailyGameEclairs || 0) : 0;
  const dailyCap = getArcadeDailyCap(user);
  const label = document.getElementById('arcade-daily-earned');
  if (label) label.textContent = `${daily} / ${dailyCap} éclairs`;
}

window.openMiniGame = game => {
  if (!['rush', 'memory', 'reaction', 'snake', 'tictactoe', '2048'].includes(game)) return;
  cancelActiveGame();
  currentMiniGame = game;
  document.getElementById('arcade-hub').style.display = 'none';
  ['rush-panel', 'memory-panel', 'reaction-panel', 'snake-panel', 'tictactoe-panel', '2048-panel'].forEach(id => {
    document.getElementById(id).style.display = 'none';
  });
  document.getElementById(`${game === 'tictactoe' ? 'tictactoe' : game === '2048' ? '2048' : game}-panel`).style.display = 'block';
  if (game === 'rush') {
    showLobby();
    refreshLobbyStats();
  } else if (game === 'memory') {
    startMemoryGame();
  } else if (game === 'reaction') {
    resetReactionGame();
  } else if (game === 'snake') {
    startSnakeGame();
  } else if (game === 'tictactoe') {
    startTicTacToe();
  } else {
    start2048();
  }
};

function cancelArcadeTimeouts() {
  arcadeTimeouts.forEach(clearTimeout);
  arcadeTimeouts = [];
}

function scheduleArcadeTimeout(callback, delay) {
  const timeout = setTimeout(() => {
    arcadeTimeouts = arcadeTimeouts.filter(item => item !== timeout);
    callback();
  }, delay);
  arcadeTimeouts.push(timeout);
  return timeout;
}

window.cancelActiveGame = () => {
  cancelArcadeTimeouts();
  clearInterval(snakeState.timer);
  snakeState.timer = null;
  gameState.running = false;
  clearInterval(gameState.timer);
  clearInterval(gameState.countdownTimer);
  clearTimeout(gameState.spawnTimer);
  gameState.timer = null;
  gameState.countdownTimer = null;
  gameState.spawnTimer = null;
  gameState.bolts.forEach(bolt => {
    clearTimeout(bolt.timeout);
    bolt.el?.remove();
  });
  gameState.bolts = [];
  if (document.getElementById('game-arena')) {
    document.getElementById('game-arena').innerHTML = '<div class="game-arena-bg"></div>';
  }
};

function showLobby() {
  document.getElementById('game-lobby').style.display   = 'block';
  document.getElementById('game-arena-wrap').style.display = 'none';
  document.getElementById('game-results').style.display  = 'none';
}

function refreshLobbyStats() {
  const u     = window.currentUserData || {};
  const today = new Date().toISOString().slice(0,10);
  const sameDay = getArcadeResetDate(u) === today;
  const daily   = sameDay ? (u.dailyGameEclairs||0) : 0;
  const best    = u.bestScore || 0;
  const dailyCap = getArcadeDailyCap(u);
  const pct     = Math.min(100, daily / dailyCap * 100);
  document.getElementById('gs-best').textContent   = best;
  document.getElementById('gs-daily').textContent  = daily;
  document.getElementById('daily-label-txt').innerHTML = daily + ' / ' + dailyCap + " <i class='fas fa-bolt'></i>";
  document.getElementById('daily-fill').style.width = pct + '%';
  updateArcadeDaily();
  const playBtn = document.getElementById('btn-play');
  if (daily >= dailyCap) {
    playBtn.disabled    = true;
    playBtn.innerHTML = '<i class="fas fa-ban"></i> Limite atteinte — reviens demain !';
  } else {
    playBtn.disabled    = false;
    playBtn.innerHTML = '<i class="fas fa-bolt"></i> JOUER';
  }
}

window.startGame = () => {
  const u     = window.currentUserData || {};
  const today = new Date().toISOString().slice(0,10);
  const sameDay = getArcadeResetDate(u) === today;
  const daily   = sameDay ? (u.dailyGameEclairs||0) : 0;
  if (daily >= getArcadeDailyCap(u)) { showToast('Limite journalière atteinte !'); return; }
  currentMiniGame = 'rush';
  cancelArcadeTimeouts();

  document.getElementById('game-lobby').style.display      = 'none';
  document.getElementById('game-arena-wrap').style.display = 'flex';
  document.getElementById('game-results').style.display    = 'none';

  gameState = { running:false, score:0, combo:0, maxCombo:0, timeLeft:GAME_DURATION,
                timer:null, countdownTimer:null, spawnTimer:null, bolts:[], boltId:0 };
  updateHUD();

  const arena = document.getElementById('game-arena');
  arena.innerHTML = '<div class="game-arena-bg"></div>';
  let count = 3;
  const cdEl = document.createElement('div');
  cdEl.className = 'game-countdown';
  cdEl.textContent = count;
  arena.appendChild(cdEl);

  gameState.countdownTimer = setInterval(() => {
    count--;
    if (count > 0) {
      cdEl.textContent = count;
      cdEl.style.animation = 'none';
      void cdEl.offsetWidth;
      cdEl.style.animation = 'scaleIn .2s ease';
    } else {
      clearInterval(gameState.countdownTimer);
      gameState.countdownTimer = null;
      cdEl.remove();
      beginGame();
    }
  }, 900);
};

function beginGame() {
  clearInterval(gameState.countdownTimer);
  gameState.countdownTimer = null;
  gameState.running = true;
  gameState.timer = setInterval(() => {
    gameState.timeLeft--;
    updateHUD();
    if (gameState.timeLeft <= 0) endGame();
  }, 1000);
  scheduleBolt();
}

function scheduleBolt() {
  if (!gameState.running) return;
  const delay = 500 + Math.random() * 600;
  gameState.spawnTimer = setTimeout(() => {
    if (!gameState.running) return;
    spawnBolt();
    scheduleBolt();
  }, delay);
}

function spawnBolt() {
  const arena  = document.getElementById('game-arena');
  const W      = arena.clientWidth  || 560;
  const H      = arena.clientHeight || 380;
  const x      = 40 + Math.random() * (W - 80);
  const y      = 40 + Math.random() * (H - 80);
  const life   = 900 + Math.random() * 600;
  const bId    = ++gameState.boltId;
  const icon   = BOLT_ICONS[Math.floor(Math.random()*BOLT_ICONS.length)];

  const el     = document.createElement('div');
  el.className = 'game-bolt';
  el.id        = 'bolt-' + bId;
  el.style.left = x + 'px';
  el.style.top  = y + 'px';
  el.innerHTML  = `<span class="bolt-icon">${icon}</span>
    <div class="bolt-bar"><div class="bolt-bar-fill" style="animation:boltLifebar ${life}ms linear forwards"></div></div>`;

  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    onBoltClick(bId, x, y, el);
  });

  arena.appendChild(el);

  const to = setTimeout(() => {
    if (document.getElementById('bolt-'+bId)) {
      el.classList.add('dying');
      setTimeout(()=>el.remove(), 200);
      gameState.combo = 0;
      updateHUD();
      spawnMissTxt(x, y, arena);
    }
  }, life);

  gameState.bolts.push({ id:bId, el, timeout:to });
}

function onBoltClick(bId, x, y, el) {
  if (!gameState.running) return;
  const idx = gameState.bolts.findIndex(b => b.id === bId);
  if (idx === -1) return;
  clearTimeout(gameState.bolts[idx].timeout);
  gameState.bolts.splice(idx, 1);

  el.classList.add('dying');
  setTimeout(()=>el.remove(), 200);

  gameState.combo++;
  if (gameState.combo > gameState.maxCombo) gameState.maxCombo = gameState.combo;
  const multi = gameState.combo >= 10 ? 3 : gameState.combo >= 5 ? 2 : 1;

  gameState.score += multi;
  updateHUD();

  const arena = document.getElementById('game-arena');
  spawnParticles(x, y, arena);
  spawnHitTxt(x, y, multi, arena);
}

function updateHUD() {
  const t    = document.getElementById('hud-timer');
  const s    = document.getElementById('hud-score');
  const c    = document.getElementById('hud-combo');
  t.textContent = gameState.timeLeft;
  t.className   = 'hud-timer' + (gameState.timeLeft <= 5 ? ' urgent' : '');
  s.textContent = gameState.score;
  const multi   = gameState.combo >= 10 ? 3 : gameState.combo >= 5 ? 2 : 1;
  c.innerHTML = '<i class="fas fa-bolt"></i> \u00d7 ' + multi + (gameState.combo >= 5 ? ' (' + gameState.combo + ' combo!)' : '');
  c.className   = 'hud-combo combo-' + multi;
}

function spawnParticles(x, y, arena) {
  const emojis = ['<i class="fas fa-bolt"></i>','<i class="fas fa-sparkles"></i>','<i class="fas fa-burst"></i>'];
  for (let i = 0; i < 5; i++) {
    const p  = document.createElement('div');
    p.className = 'particle';
    p.innerHTML = emojis[Math.floor(Math.random()*emojis.length)];
    const angle = (Math.random() * 360) * Math.PI / 180;
    const dist  = 30 + Math.random() * 50;
    p.style.left = x + 'px';
    p.style.top  = y + 'px';
    p.style.setProperty('--tx', Math.cos(angle)*dist + 'px');
    p.style.setProperty('--ty', Math.sin(angle)*dist + 'px');
    arena.appendChild(p);
    setTimeout(()=>p.remove(), 550);
  }
}

function spawnHitTxt(x, y, multi, arena) {
  const el = document.createElement('div');
  el.className   = 'hit-txt';
  el.textContent = multi > 1 ? '+' + multi + ' \u00d7' + multi + '!' : '+1';
  el.style.left  = (x - 15) + 'px';
  el.style.top   = (y - 20) + 'px';
  arena.appendChild(el);
  setTimeout(()=>el.remove(), 650);
}

function spawnMissTxt(x, y, arena) {
  const el = document.createElement('div');
  el.className   = 'miss-txt';
  el.textContent = 'Rat\u00e9 !';
  el.style.left  = (x - 15) + 'px';
  el.style.top   = (y - 10) + 'px';
  arena.appendChild(el);
  setTimeout(()=>el.remove(), 650);
}

async function endGame() {
  gameState.running = false;
  clearInterval(gameState.timer);
  clearTimeout(gameState.spawnTimer);
  gameState.bolts.forEach(b => { clearTimeout(b.timeout); b.el?.remove(); });
  gameState.bolts = [];

  const score = gameState.score;
  const u     = window.currentUserData || {};
  const today = new Date().toISOString().slice(0,10);
  const sameDay    = getArcadeResetDate(u) === today;
  const dailyUsed  = sameDay ? (u.dailyGameEclairs||0) : 0;
  const dailyCap   = getArcadeDailyCap(u);
  const remaining  = Math.max(0, dailyCap - dailyUsed);
  const rawEclairs = Math.floor(score * ECLAIRS_RATIO);
  const earned     = Math.min(rawEclairs, remaining);

  const awarded = await awardArcadeScore(score, earned, sameDay, today, Math.max(score, u.bestScore || 0));
  const saved = awarded !== null;

  if (score > 0) await unlockAchievement('premier_jeu');
  if (score >= 20) await unlockAchievement('pro_jeu');
  if (score >= 50) await unlockAchievement('score_x50');
  if (score >= 100) await unlockAchievement('score_x100');
  await checkGameAchievements();

  document.getElementById('game-arena-wrap').style.display = 'none';
  const resEl = document.getElementById('game-results');
  resEl.style.display = 'flex';
  resEl.style.flexDirection = 'column';
  document.getElementById('res-score').textContent = score;
  document.getElementById('res-eclairs').innerHTML = '+' + (awarded?.earned || 0) + " <i class='fas fa-bolt'></i>";
  document.getElementById('res-title').innerHTML = score >= 30 ? 'Incroyable ! <i class="fas fa-fire"></i>' : score >= 15 ? 'Bien jou\u00e9 ! <i class="fas fa-bolt"></i>' : 'Partie termin\u00e9e !';
  document.getElementById('res-icon').innerHTML = score >= 30 ? '<i class="fas fa-fire"></i>' : score >= 15 ? '<i class="fas fa-bolt"></i>' : '<i class="fas fa-gamepad"></i>';
  const capped = awarded !== null && awarded.earned < rawEclairs;
  document.getElementById('res-sub').innerHTML = !saved
    ? 'Impossible d’enregistrer la partie. Réessaie dans un instant.'
    : capped
    ? 'Limite journali\u00e8re atteinte (' + awarded.dailyCap + ' <i class="fas fa-bolt"></i>/jour).'
    : 'Best combo : ' + gameState.maxCombo + ' | Reviens demain pour plus d\'<i class="fas fa-bolt"></i>clairs !';
}

async function awardArcadeScore(score, earned, _sameDay, today, bestScore) {
  let awarded;
  try {
    if (!Number.isSafeInteger(score) || score < 0
      || !Number.isSafeInteger(earned) || earned < 0
      || (bestScore !== undefined && (!Number.isSafeInteger(bestScore) || bestScore < 0))
      || !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
      throw new Error('Score ou récompense invalide.');
    }

    const userRef = db.collection('users').doc(window.currentUser.uid);
    awarded = await db.runTransaction(async transaction => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists) throw new Error('Profil utilisateur introuvable.');

      const user = userSnap.data();
      const balance = user.eclairs ?? 0;
      const dailyUsed = getArcadeResetDate(user) === today ? (user.dailyGameEclairs ?? 0) : 0;
      const plays = user.gamePlays ?? 0;
      const currentBest = user.bestScore ?? 0;
      if (![balance, dailyUsed, plays, currentBest].every(Number.isSafeInteger)
        || balance < 0 || dailyUsed < 0 || plays < 0 || currentBest < 0) {
        throw new Error('Données de récompense invalides.');
      }

      const dailyCap = getArcadeDailyCap(user);
      const granted = Math.min(
        earned,
        Math.floor(score * ECLAIRS_RATIO),
        Math.max(0, dailyCap - dailyUsed)
      );
      const nextBalance = balance + granted;
      const nextDaily = dailyUsed + granted;
      if (!Number.isSafeInteger(nextBalance) || !Number.isSafeInteger(plays + 1)) {
        throw new Error('Solde ou nombre de parties trop élevé.');
      }
      const updates = {
        gamePlays: plays + 1,
        dailyGameEclairs: nextDaily,
        lastGameReset: fv.serverTimestamp(),
        lastGameRewardAt: fv.serverTimestamp(),
        eclairs: nextBalance
      };
      if (bestScore !== undefined) updates.bestScore = Math.max(score, currentBest, bestScore);
      transaction.update(userRef, updates);
      return {
        earned: granted,
        balance: nextBalance,
        dailyGameEclairs: nextDaily,
        gamePlays: plays + 1,
        bestScore: updates.bestScore ?? currentBest,
        dailyCap
      };
    });
  } catch (error) {
    console.error('Arcade reward could not be saved:', error);
    showToast('Impossible d’enregistrer la récompense de la partie.');
    return null;
  }

  window.currentUserData = {
    ...(window.currentUserData || {}),
    eclairs: awarded.balance,
    dailyGameEclairs: awarded.dailyGameEclairs,
    gamePlays: awarded.gamePlays,
    bestScore: awarded.bestScore,
    lastGameReset: new Date(),
    lastGameRewardAt: new Date()
  };
  updateEclairsUI();
  updateArcadeDaily();
  return awarded;
}

function renderMemoryCards() {
  const grid = document.getElementById('memory-grid');
  grid.innerHTML = memoryState.cards.map((card, index) => `
    <button type="button" class="memory-card${card.revealed ? ' is-revealed' : ''}${card.matched ? ' is-matched' : ''}" data-card-index="${index}" aria-label="${card.revealed || card.matched ? card.iconLabel : 'Carte cachée'}" ${card.revealed || card.matched || memoryState.locked ? 'disabled' : ''}>
      <span class="memory-card-back"><i class="fas fa-bolt"></i></span>
      <span class="memory-card-face"><i class="fas ${card.icon}"></i></span>
    </button>`).join('');
  grid.querySelectorAll('.memory-card').forEach(card => {
    card.addEventListener('click', () => flipMemoryCard(Number(card.dataset.cardIndex)));
  });
}

window.startMemoryGame = () => {
  cancelArcadeTimeouts();
  const icons = [
    ['fa-star', 'Étoile'], ['fa-heart', 'Cœur'],
    ['fa-bolt', 'Éclair'], ['fa-moon', 'Lune']
  ];
  const cards = [...icons, ...icons].map(([icon, iconLabel], index) => ({ icon, iconLabel, pair: index % icons.length, revealed: false, matched: false }));
  for (let index = cards.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
  }
  memoryState = {
    cards,
    selected: [],
    moves: 0,
    pairs: 0,
    locked: false
  };
  document.getElementById('memory-moves').textContent = '0';
  document.getElementById('memory-pairs').textContent = '0 / 4';
  document.getElementById('memory-message').textContent = 'Retourne deux cartes pour commencer.';
  document.getElementById('memory-restart').disabled = false;
  renderMemoryCards();
};

function flipMemoryCard(index) {
  const card = memoryState.cards[index];
  if (!card || card.revealed || card.matched || memoryState.locked) return;
  card.revealed = true;
  memoryState.selected.push(index);
  renderMemoryCards();
  if (memoryState.selected.length < 2) return;
  memoryState.moves++;
  document.getElementById('memory-moves').textContent = memoryState.moves;
  const [firstIndex, secondIndex] = memoryState.selected;
  const first = memoryState.cards[firstIndex];
  const second = memoryState.cards[secondIndex];
  memoryState.selected = [];
  if (first.pair === second.pair) {
    first.matched = true;
    second.matched = true;
    memoryState.pairs++;
    document.getElementById('memory-pairs').textContent = `${memoryState.pairs} / 4`;
    document.getElementById('memory-message').textContent = 'Bien joué, paire trouvée !';
    renderMemoryCards();
    if (memoryState.pairs === 4) {
      document.getElementById('memory-restart').disabled = true;
      finishMiniGame('memory', Math.max(1, 40 - memoryState.moves * 3), `${memoryState.moves} coups`);
    }
    return;
  }
  memoryState.locked = true;
  renderMemoryCards();
  scheduleArcadeTimeout(() => {
    first.revealed = false;
    second.revealed = false;
    memoryState.locked = false;
    document.getElementById('memory-message').textContent = 'Essaie encore !';
    renderMemoryCards();
  }, 750);
}

function resetReactionGame() {
  cancelArcadeTimeouts();
  reactionState = { round: 0, times: [], phase: 'idle', startedAt: 0 };
  const stage = document.getElementById('reaction-stage');
  stage.classList.remove('is-waiting', 'is-ready', 'is-false-start');
  document.getElementById('reaction-message').textContent = 'Prêt à tester tes réflexes ?';
  document.getElementById('reaction-button').textContent = 'Commencer';
  document.getElementById('reaction-round').textContent = '0 / 5';
  document.getElementById('reaction-last').textContent = '—';
  document.getElementById('reaction-message-summary').textContent = 'Une partie comporte cinq manches.';
  document.getElementById('reaction-button').disabled = false;
}

window.handleReactionClick = async () => {
  const stage = document.getElementById('reaction-stage');
  const button = document.getElementById('reaction-button');
  if (reactionState.phase === 'idle' || reactionState.phase === 'complete') {
    reactionState.times = [];
    reactionState.round = 1;
    beginReactionRound();
    return;
  }
  if (reactionState.phase === 'waiting') {
    cancelArcadeTimeouts();
    reactionState.phase = 'false-start';
    stage.classList.remove('is-waiting');
    stage.classList.add('is-false-start');
    document.getElementById('reaction-message').textContent = 'Trop tôt ! Appuie pour réessayer.';
    button.textContent = 'Réessayer';
    return;
  }
  if (reactionState.phase === 'false-start') {
    reactionState.times = [];
    reactionState.round = 1;
    beginReactionRound();
    return;
  }
  if (reactionState.phase !== 'ready') return;

  const reactionTime = Math.round(performance.now() - reactionState.startedAt);
  reactionState.times.push(reactionTime);
  document.getElementById('reaction-last').textContent = `${reactionTime} ms`;
  stage.classList.remove('is-ready');
  reactionState.phase = 'idle';
  if (reactionState.round >= 5) {
    const average = Math.round(reactionState.times.reduce((total, time) => total + time, 0) / reactionState.times.length);
    const score = Math.max(1, Math.round((1800 - average) / 50));
    reactionState.phase = 'saving';
    button.disabled = true;
    await finishMiniGame('reaction', score, `Temps moyen : ${average} ms`);
    reactionState.phase = 'complete';
    button.disabled = false;
    button.textContent = 'Rejouer';
    document.getElementById('reaction-message').textContent = 'Série terminée !';
    return;
  }
  reactionState.round++;
  beginReactionRound();
};

function beginReactionRound() {
  const stage = document.getElementById('reaction-stage');
  const button = document.getElementById('reaction-button');
  reactionState.phase = 'waiting';
  stage.classList.remove('is-ready', 'is-false-start');
  stage.classList.add('is-waiting');
  document.getElementById('reaction-message').textContent = 'Attends le signal vert…';
  button.textContent = 'Attends…';
  button.disabled = false;
  document.getElementById('reaction-round').textContent = `${reactionState.round} / 5`;
  scheduleArcadeTimeout(() => {
    reactionState.phase = 'ready';
    reactionState.startedAt = performance.now();
    stage.classList.remove('is-waiting');
    stage.classList.add('is-ready');
    document.getElementById('reaction-message').textContent = 'MAINTENANT !';
    button.textContent = 'ÉCLAIR !';
  }, 1200 + Math.random() * 1600);
}

async function finishMiniGame(game, score, detail) {
  cancelArcadeTimeouts();
  const user = window.currentUserData || {};
  const today = new Date().toISOString().slice(0, 10);
  const sameDay = getArcadeResetDate(user) === today;
  const dailyUsed = sameDay ? (user.dailyGameEclairs || 0) : 0;
  const rawEclairs = Math.floor(score * ECLAIRS_RATIO);
  const earned = Math.min(rawEclairs, Math.max(0, getArcadeDailyCap(user) - dailyUsed));
  const awarded = await awardArcadeScore(score, earned, sameDay, today);
  const summary = document.getElementById(
    game === 'memory' ? 'memory-message'
      : game === 'reaction' ? 'reaction-message-summary'
      : game === 'snake' ? 'snake-message'
      : game === 'tictactoe' ? 'tictactoe-message'
      : '2048-message'
  );
  if (currentMiniGame === game) {
    summary.textContent = awarded !== null
      ? `${detail} · +${awarded.earned} éclairs${awarded.earned < rawEclairs ? ' · Limite quotidienne atteinte.' : ''}`
      : `${detail} · Impossible d’enregistrer la partie.`;
    if (game === 'memory') document.getElementById('memory-restart').disabled = false;
  }
  if (awarded !== null) {
    if (score > 0) await unlockAchievement('premier_jeu');
    if (score >= 20) await unlockAchievement('pro_jeu');
    await checkGameAchievements();
  }
}

window.restartGame = () => {
  document.getElementById('game-results').style.display = 'none';
  const u     = window.currentUserData || {};
  const today = new Date().toISOString().slice(0,10);
  const sameDay  = getArcadeResetDate(u) === today;
  const daily    = sameDay ? (u.dailyGameEclairs||0) : 0;
  if (daily >= getArcadeDailyCap(u)) {
    showToast('Limite journali\u00e8re atteinte !');
    showJeu();
    return;
  }
  startGame();
};

// Snake ZAP
window.startSnakeGame = () => {
  cancelActiveGame();
  snakeState = { snake: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }], food: null, direction: 'right', nextDirection: 'right', score: 0, timer: null, started: true, finished: false };
  document.getElementById('snake-score').textContent = '0';
  document.getElementById('snake-best').textContent = window.currentUserData?.bestSnakeScore || 0;
  document.getElementById('snake-restart').disabled = true;
  document.getElementById('snake-message').textContent = 'Attrape les éclairs sans toucher les bords.';
  placeSnakeFood();
  drawSnake();
  snakeState.timer = setInterval(stepSnake, 115);
};

function placeSnakeFood() {
  do {
    snakeState.food = { x: Math.floor(Math.random() * 20), y: Math.floor(Math.random() * 20) };
  } while (snakeState.snake.some(part => part.x === snakeState.food.x && part.y === snakeState.food.y));
}

window.setSnakeDirection = direction => {
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
  if (opposite[direction] !== snakeState.direction) snakeState.nextDirection = direction;
};

function stepSnake() {
  if (!snakeState.started || snakeState.finished) return;
  snakeState.direction = snakeState.nextDirection;
  const head = snakeState.snake[0];
  const move = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[snakeState.direction];
  const newHead = { x: head.x + move[0], y: head.y + move[1] };
  const hitWall = newHead.x < 0 || newHead.x >= 20 || newHead.y < 0 || newHead.y >= 20;
  const hitBody = snakeState.snake.some(part => part.x === newHead.x && part.y === newHead.y);
  if (hitWall || hitBody) {
    endSnakeGame();
    return;
  }
  snakeState.snake.unshift(newHead);
  if (newHead.x === snakeState.food.x && newHead.y === snakeState.food.y) {
    snakeState.score++;
    document.getElementById('snake-score').textContent = snakeState.score;
    placeSnakeFood();
  } else {
    snakeState.snake.pop();
  }
  drawSnake();
}

function drawSnake() {
  const canvas = document.getElementById('snake-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width / 20;
  ctx.fillStyle = '#080a0c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,.035)';
  for (let i = 0; i <= 20; i++) {
    ctx.beginPath(); ctx.moveTo(i * size, 0); ctx.lineTo(i * size, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * size); ctx.lineTo(canvas.width, i * size); ctx.stroke();
  }
  snakeState.snake.forEach((part, index) => {
    ctx.fillStyle = index === 0 ? '#ffe000' : '#a9bd28';
    ctx.beginPath();
    ctx.roundRect(part.x * size + 2, part.y * size + 2, size - 4, size - 4, 5);
    ctx.fill();
  });
  if (snakeState.food) {
    ctx.fillStyle = '#58d6a2';
    ctx.beginPath();
    ctx.arc(snakeState.food.x * size + size / 2, snakeState.food.y * size + size / 2, size * .28, 0, Math.PI * 2);
    ctx.fill();
  }
}

async function endSnakeGame() {
  if (snakeState.finished) return;
  snakeState.finished = true;
  clearInterval(snakeState.timer);
  snakeState.timer = null;
  document.getElementById('snake-restart').disabled = false;
  const best = Math.max(snakeState.score, window.currentUserData?.bestSnakeScore || 0);
  document.getElementById('snake-best').textContent = best;
  await finishMiniGame('snake', snakeState.score * 2, `Score : ${snakeState.score} éclairs`);
  try {
    await db.collection('users').doc(window.currentUser.uid).update({ bestSnakeScore: best });
  } catch (error) {
    console.error('Impossible d’enregistrer le record Snake:', error);
  }
}

// Morpion ZAP
window.startTicTacToe = () => {
  ticTacToeState = { board: Array(9).fill(''), finished: false, rewardSent: false };
  document.getElementById('tictactoe-message').textContent = 'À toi de jouer !';
  renderTicTacToe();
};

function renderTicTacToe() {
  const grid = document.getElementById('tictactoe-grid');
  grid.innerHTML = ticTacToeState.board.map((value, index) =>
    `<button type="button" class="tictactoe-cell${value ? ` is-${value.toLowerCase()}` : ''}" data-index="${index}" ${value || ticTacToeState.finished ? 'disabled' : ''}>${value}</button>`
  ).join('');
  grid.querySelectorAll('.tictactoe-cell').forEach(button => button.addEventListener('click', () => playTicTacToe(Number(button.dataset.index))));
}

async function playTicTacToe(index) {
  if (ticTacToeState.finished || ticTacToeState.board[index]) return;
  ticTacToeState.board[index] = 'X';
  let result = getTicTacToeWinner(ticTacToeState.board);
  if (!result && ticTacToeState.board.includes('')) {
    const move = chooseTicTacToeMove();
    if (move >= 0) ticTacToeState.board[move] = 'O';
  }
  result = getTicTacToeWinner(ticTacToeState.board);
  renderTicTacToe();
  if (result) {
    ticTacToeState.finished = true;
    renderTicTacToe();
    if (result === 'X') {
      document.getElementById('tictactoe-message').textContent = 'Victoire ! Trois X alignés.';
      await finishMiniGame('tictactoe', 12, 'Victoire au morpion');
    } else if (result === 'O') {
      document.getElementById('tictactoe-message').textContent = 'L’ordinateur gagne cette fois.';
      await finishMiniGame('tictactoe', 3, 'Défaite au morpion');
    }
  } else if (!ticTacToeState.board.includes('')) {
    ticTacToeState.finished = true;
    renderTicTacToe();
    document.getElementById('tictactoe-message').textContent = 'Match nul.';
    await finishMiniGame('tictactoe', 5, 'Match nul au morpion');
  }
}

function getTicTacToeWinner(board) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of lines) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  return null;
}

function chooseTicTacToeMove() {
  const board = ticTacToeState.board;
  const moves = board.map((v,i) => v ? null : i).filter(v => v !== null);
  for (const move of moves) { board[move] = 'O'; if (getTicTacToeWinner(board) === 'O') { board[move] = ''; return move; } board[move] = ''; }
  for (const move of moves) { board[move] = 'X'; if (getTicTacToeWinner(board) === 'X') { board[move] = ''; return move; } board[move] = ''; }
  if (!board[4]) return 4;
  return moves[Math.floor(Math.random() * moves.length)] ?? -1;
}

// 2048 ZAP
window.start2048 = () => {
  state2048 = { board: Array(16).fill(0), score: 0, finished: false, rewardSent: false };
  add2048Tile(); add2048Tile();
  document.getElementById('2048-score').textContent = '0';
  document.getElementById('2048-best').textContent = window.currentUserData?.best2048Score || 0;
  document.getElementById('2048-message').textContent = 'Fusionne les cases jusqu’à atteindre 2048.';
  render2048();
  document.getElementById('2048-grid').focus();
};

function add2048Tile() {
  const empty = state2048.board.map((v,i) => v === 0 ? i : null).filter(v => v !== null);
  if (!empty.length) return;
  state2048.board[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < .9 ? 2 : 4;
}

function render2048() {
  const grid = document.getElementById('2048-grid');
  grid.innerHTML = state2048.board.map(value =>
    `<div class="game-2048-tile"${value ? ` data-value="${value}"` : ''}>${value || ''}</div>`
  ).join('');
  document.getElementById('2048-score').textContent = state2048.score;
}

async function move2048(direction) {
  if (state2048.finished) return;
  const before = state2048.board.join(',');
  for (let line = 0; line < 4; line++) {
    let values = [];
    for (let pos = 0; pos < 4; pos++) {
      const index = direction === 'left' || direction === 'right'
        ? line * 4 + pos
        : pos * 4 + line;
      values.push(state2048.board[index]);
    }
    if (direction === 'right' || direction === 'down') values.reverse();
    const merged = [];
    for (let i = 0; i < values.length; i++) {
      if (!values[i]) continue;
      if (values[i] === values[i + 1]) {
        const sum = values[i] * 2;
        merged.push(sum);
        state2048.score += sum;
        i++;
      } else merged.push(values[i]);
    }
    while (merged.length < 4) merged.push(0);
    if (direction === 'right' || direction === 'down') merged.reverse();
    for (let pos = 0; pos < 4; pos++) {
      const index = direction === 'left' || direction === 'right'
        ? line * 4 + pos
        : pos * 4 + line;
      state2048.board[index] = merged[pos];
    }
  }
  if (before !== state2048.board.join(',')) {
    add2048Tile();
    render2048();
  }
  if (state2048.board.includes(2048) && !state2048.rewardSent) {
    state2048.rewardSent = true;
    state2048.finished = true;
    document.getElementById('2048-message').textContent = 'Bravo, tu as atteint 2048 !';
    save2048Best();
    await finishMiniGame('2048', Math.max(20, Math.floor(state2048.score / 100)), '2048 atteint');
  } else if (!has2048Move()) {
    state2048.finished = true;
    document.getElementById('2048-message').textContent = 'Plus aucun mouvement possible.';
    save2048Best();
    await finishMiniGame('2048', Math.max(1, Math.floor(state2048.score / 200)), `Score 2048 : ${state2048.score}`);
  }
}

async function save2048Best() {
  const best = Math.max(state2048.score, window.currentUserData?.best2048Score || 0);
  document.getElementById('2048-best').textContent = best;
  try {
    await db.collection('users').doc(window.currentUser.uid).update({ best2048Score: best });
  } catch (error) {
    console.error('Impossible d’enregistrer le record 2048:', error);
  }
}

function has2048Move() {
  for (let i = 0; i < 16; i++) {
    if (!state2048.board[i]) return true;
    if (i % 4 < 3 && state2048.board[i] === state2048.board[i + 1]) return true;
    if (i < 12 && state2048.board[i] === state2048.board[i + 4]) return true;
  }
  return false;
}

document.addEventListener('keydown', event => {
  if (currentMiniGame === 'snake') {
    const directions = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (directions[event.key]) { event.preventDefault(); setSnakeDirection(directions[event.key]); }
  } else if (currentMiniGame === '2048') {
    const directions = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (directions[event.key]) { event.preventDefault(); move2048(directions[event.key]); }
  }
});

function bindSwipe(elementId, callback) {
  const element = document.getElementById(elementId);
  if (!element) return;
  let startX = 0, startY = 0;
  element.addEventListener('pointerdown', event => { startX = event.clientX; startY = event.clientY; });
  element.addEventListener('pointerup', event => {
    const dx = event.clientX - startX, dy = event.clientY - startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    callback(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
}

bindSwipe('snake-canvas', direction => setSnakeDirection(direction));
bindSwipe('2048-grid', direction => move2048(direction));
