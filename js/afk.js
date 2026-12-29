const AFK_REWARD_INTERVAL = 60000;
const AFK_DAILY_LIMIT = 60;
let afkTicker = null;
let afkStartedAt = 0;
let afkLastRewardAt = 0;
let afkDailyDate = null;
let afkDailyEarned = 0;
let afkSessionEarned = 0;
let afkRetryAt = 0;
let afkRewardInFlight = false;
let afkSessionGeneration = 0;

function afkTimestampMillis(value) {
  if (!value) return 0;
  const date = value.toDate ? value.toDate() : new Date(value);
  const millis = date.getTime();
  return Number.isFinite(millis) ? millis : 0;
}

function afkUtcDateKey(value) {
  const millis = afkTimestampMillis(value);
  return millis ? new Date(millis).toISOString().slice(0, 10) : '';
}

function updateAfkScreen() {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const dailyEarned = afkUtcDateKey(afkDailyDate) === today ? afkDailyEarned : 0;
  const earnedEl = document.getElementById('afk-session-earned');
  const dailyEl = document.getElementById('afk-daily-earned');
  const progress = document.getElementById('afk-progress');
  const status = document.getElementById('afk-status');
  if (!earnedEl || !dailyEl || !progress || !status) return;

  earnedEl.textContent = String(afkSessionEarned);
  dailyEl.textContent = `${dailyEarned} / ${AFK_DAILY_LIMIT} éclairs`;
  if (dailyEarned >= AFK_DAILY_LIMIT) {
    progress.style.width = '100%';
    status.textContent = 'Limite de 60 éclairs atteinte pour aujourd’hui.';
    return;
  }

  const nextRewardAt = Math.max(afkStartedAt + AFK_REWARD_INTERVAL, afkLastRewardAt + AFK_REWARD_INTERVAL);
  const remaining = Math.max(0, nextRewardAt - now);
  const elapsed = AFK_REWARD_INTERVAL - Math.min(AFK_REWARD_INTERVAL, remaining);
  progress.style.width = `${elapsed / AFK_REWARD_INTERVAL * 100}%`;
  if (afkRetryAt > now) {
    status.textContent = 'Récompense en attente — nouvelle tentative dans quelques secondes.';
  } else {
    const seconds = Math.ceil(remaining / 1000);
    status.textContent = `Prochain éclair dans ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
}

async function claimAfkReward(generation) {
  if (afkRewardInFlight || generation !== afkSessionGeneration) return;
  afkRewardInFlight = true;
  const userRef = db.collection('users').doc(window.currentUser.uid);
  try {
    const result = await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(userRef);
      if (!snapshot.exists) throw new Error('Profil utilisateur introuvable.');
      const user = snapshot.data();
      const now = Date.now();
      const sessionStartedAt = afkTimestampMillis(user.afkSessionStartedAt);
      const lastRewardAt = afkTimestampMillis(user.afkLastRewardAt);
      if (now - sessionStartedAt < AFK_REWARD_INTERVAL || lastRewardAt && now - lastRewardAt < AFK_REWARD_INTERVAL) {
        const error = new Error('La minute AFK n’est pas encore écoulée.');
        error.code = 'afk-not-ready';
        throw error;
      }

      const today = new Date(now).toISOString().slice(0, 10);
      const sameDay = afkUtcDateKey(user.afkDailyDate) === today;
      const dailyEarned = sameDay ? Number(user.afkDailyEclairs) || 0 : 0;
      if (dailyEarned >= AFK_DAILY_LIMIT) {
        const error = new Error('La limite quotidienne AFK est atteinte.');
        error.code = 'afk-limit';
        throw error;
      }

      const balance = Number(user.eclairs) || 0;
      if (!Number.isSafeInteger(balance) || balance < 0) throw new Error('Solde d’éclairs invalide.');
      transaction.update(userRef, {
        eclairs: balance + 1,
        afkLastRewardAt: fv.serverTimestamp(),
        afkDailyDate: fv.serverTimestamp(),
        afkDailyEclairs: dailyEarned + 1
      });
      return { dailyDate: today, dailyEarned: dailyEarned + 1, balance: balance + 1 };
    });

    if (generation !== afkSessionGeneration) return;
    afkLastRewardAt = Date.now();
    afkDailyDate = new Date(`${result.dailyDate}T00:00:00.000Z`);
    afkDailyEarned = result.dailyEarned;
    afkSessionEarned++;
    window.currentUserData = {...(window.currentUserData || {}), eclairs: result.balance};
    updateEclairsUI();
  } catch (error) {
    if (error.code === 'afk-not-ready') {
      afkRetryAt = Date.now() + 5000;
      return;
    }
    if (error.code === 'afk-limit') {
      afkDailyDate = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
      afkDailyEarned = AFK_DAILY_LIMIT;
      return;
    }
    console.error('AFK reward error:', error);
    afkRetryAt = Date.now() + 10000;
    showToast('Impossible d’ajouter l’éclair AFK. Vérifie les règles Firestore puis réessaie.');
  } finally {
    afkRewardInFlight = false;
    if (generation === afkSessionGeneration) updateAfkScreen();
  }
}

window.stopAfkScreen = () => {
  afkSessionGeneration++;
  clearInterval(afkTicker);
  afkTicker = null;
  afkStartedAt = 0;
  afkLastRewardAt = 0;
  afkDailyDate = null;
  afkDailyEarned = 0;
  afkSessionEarned = 0;
  afkRetryAt = 0;
  afkRewardInFlight = false;
  document.body.classList.remove('afk-active');
};

window.showAfk = async () => {
  hideAllViews();
  const view = document.getElementById('afk-view');
  if (!view) return;
  view.style.display = 'grid';
  document.body.classList.add('afk-active');
  setNavActive('nav-plus');
  document.querySelectorAll('.mobile-nav-btn').forEach(button => {
    button.classList.toggle('active', button.id === 'mobile-nav-plus');
  });

  const status = document.getElementById('afk-status');
  if (!window.currentUser) {
    if (status) status.textContent = 'Connecte-toi pour utiliser l’écran AFK.';
    showToast('Connecte-toi pour utiliser l’écran AFK.');
    return;
  }

  const generation = afkSessionGeneration;
  if (status) status.textContent = 'Démarrage du mode AFK…';
  try {
    const userRef = db.collection('users').doc(window.currentUser.uid);
    const snapshot = await userRef.get();
    if (!snapshot.exists) throw new Error('Profil utilisateur introuvable.');
    const user = snapshot.data();
    await userRef.update({afkSessionStartedAt: fv.serverTimestamp()});
    if (generation !== afkSessionGeneration || !document.body.classList.contains('afk-active')) return;

    afkStartedAt = Date.now();
    afkLastRewardAt = afkTimestampMillis(user.afkLastRewardAt);
    afkDailyDate = user.afkDailyDate || null;
    afkDailyEarned = Number(user.afkDailyEclairs) || 0;
    afkTicker = setInterval(() => {
      updateAfkScreen();
      const dailyToday = afkUtcDateKey(afkDailyDate) === new Date().toISOString().slice(0, 10)
        ? afkDailyEarned
        : 0;
      const nextRewardAt = Math.max(afkStartedAt + AFK_REWARD_INTERVAL, afkLastRewardAt + AFK_REWARD_INTERVAL);
      if (dailyToday < AFK_DAILY_LIMIT && Date.now() >= nextRewardAt && Date.now() >= afkRetryAt) {
        claimAfkReward(generation);
      }
    }, 1000);
    updateAfkScreen();
  } catch (error) {
    console.error('AFK session start error:', error);
    if (generation !== afkSessionGeneration) return;
    if (status) status.textContent = 'Impossible de démarrer le mode AFK. Vérifie les règles Firestore.';
    showToast('Impossible de démarrer le mode AFK. Vérifie les règles Firestore.');
  }
};
