// ════════════════════ SUCCÈS ════════════════════
function showAchievementToast(id, eclairs) {
  const a = ACHIEVEMENTS[id]; if(!a) return;
  document.getElementById('ach-t-icon').innerHTML  = a.icon;
  document.getElementById('ach-t-name').textContent  = a.label;
  document.getElementById('ach-t-reward').innerHTML = '+'+eclairs+' <i class="fas fa-bolt"></i>';
  const t = document.getElementById('ach-toast');
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 4000);
}

const unlockingAchievements = new Set();

async function unlockAchievement(id) {
  const u = window.currentUserData;
  if (!u || u.achievements?.[id] || unlockingAchievements.has(id)) return;
  const a = ACHIEVEMENTS[id]; if(!a) return;
  unlockingAchievements.add(id);
  try {
    await db.collection('users').doc(window.currentUser.uid).update({
      [`achievements.${id}`]: true,
      eclairs: fv.increment(a.eclairs)
    });
    await loadMyData();
    updateEclairsUI();
    showAchievementToast(id, a.eclairs);
  } finally {
    unlockingAchievements.delete(id);
  }
}

window.checkPostAchievements = async function() {
  const snap = await db.collection('posts').where('authorId','==',window.currentUser.uid).get();
  const count = snap.size;
  if(count>=1)  await unlockAchievement('premier_zap');
  if(count>=5)  await unlockAchievement('zap_x5');
  if(count>=20) await unlockAchievement('zap_x20');
  if(count>=50) await unlockAchievement('zap_x50');
  if(count>=100) await unlockAchievement('zap_x100');
  if(count>=250) await unlockAchievement('zap_x250');
}

async function checkLikeAchievements() {
  const snap = await db.collection('posts').where('authorId','==',window.currentUser.uid).get();
  let total = 0;
  snap.forEach(d => total += (d.data().likes||[]).length);
  if(total>=1)  await unlockAchievement('premier_like');
  if(total>=10) await unlockAchievement('like_x10');
  if(total>=50) await unlockAchievement('like_x50');
  if(total>=100) await unlockAchievement('like_x100');
  if(total>=500) await unlockAchievement('like_x500');
  if(total>=1000) await unlockAchievement('like_x1000');
}

async function checkFollowerAchievements() {
  const u = window.currentUserData;
  const count = (u.followers||[]).length;
  if(count>=1)  await unlockAchievement('premier_sub');
  if(count>=5)  await unlockAchievement('sub_x5');
  if(count>=20) await unlockAchievement('sub_x20');
  if(count>=50) await unlockAchievement('sub_x50');
  if(count>=100) await unlockAchievement('sub_x100');
  if(count>=500) await unlockAchievement('sub_x500');
  const followingCount = (u.following||[]).length;
  if(followingCount>=5) await unlockAchievement('social');
  if(followingCount>=10) await unlockAchievement('following_10');
  if(followingCount>=25) await unlockAchievement('following_25');
  if(followingCount>=50) await unlockAchievement('following_50');
}

async function checkCommentAchievements() {
  const u = window.currentUserData;
  if((u.commentCount||0)>=10) await unlockAchievement('commentateur');
  if((u.commentCount||0)>=25) await unlockAchievement('comment_x25');
  if((u.commentCount||0)>=50) await unlockAchievement('comment_x50');
  if((u.commentCount||0)>=100) await unlockAchievement('comment_x100');
}

async function checkContentAchievements() {
  const uid = window.currentUser?.uid;
  if (!uid) return;
  const [stories, videos] = await Promise.all([
    db.collection('stories').where('authorId', '==', uid).limit(10).get(),
    db.collection('verticalVideos').where('authorId', '==', uid).limit(10).get()
  ]);
  if (stories.size >= 1) await unlockAchievement('story_first');
  if (stories.size >= 10) await unlockAchievement('story_x10');
  if (videos.size >= 1) await unlockAchievement('video_first');
  if (videos.size >= 10) await unlockAchievement('video_x10');
}

async function checkProfileAchievements() {
  const u = window.currentUserData || {};
  if (u.bio?.trim() && (u.photoURL || window.currentUser?.photoURL)) await unlockAchievement('profile_ready');
  if ((u.referrals || 0) >= 1) await unlockAchievement('referral_1');
  if ((u.referrals || 0) >= 5) await unlockAchievement('referral_5');
}

async function checkGameAchievements() {
  const u = window.currentUserData || {};
  if ((u.gamePlays || 0) >= 10) await unlockAchievement('games_x10');
  if ((u.gamePlays || 0) >= 50) await unlockAchievement('games_x50');
  if ((u.bestScore || 0) >= 20) await unlockAchievement('pro_jeu');
  if ((u.bestScore || 0) >= 50) await unlockAchievement('score_x50');
  if ((u.bestScore || 0) >= 100) await unlockAchievement('score_x100');
}

// ════════════════════ PAGE SUCCÈS ════════════════════
window.showSucces = async () => {
  hideAllViews();
  document.getElementById('succes-view').style.display='block';
  setNavActive('nav-succes');
  await loadMyData();
  updateEclairsUI();
  await Promise.allSettled([
    checkFollowerAchievements(), checkPostAchievements(), checkLikeAchievements(),
    checkCommentAchievements(), checkContentAchievements(), checkProfileAchievements(), checkGameAchievements()
  ]);
  renderAchievements();
};

function renderAchievements() {
  const u = window.currentUserData||{};
  const unlocked = u.achievements||{};
  const grid = document.getElementById('achievements-grid');
  const keys  = Object.keys(ACHIEVEMENTS);
  const unlockedCount = keys.filter(k=>unlocked[k]).length;
  const totalEclairs  = keys.filter(k=>unlocked[k]).reduce((s,k)=>s+ACHIEVEMENTS[k].eclairs,0);
  document.getElementById('ach-count').textContent        = unlockedCount;
  document.getElementById('ach-total').textContent        = keys.length;
  document.getElementById('ach-eclairs-earned').textContent = totalEclairs;
  grid.innerHTML='';
  keys.forEach(id=>{
    const a     = ACHIEVEMENTS[id];
    const done  = !!unlocked[id];
    const card  = document.createElement('div');
    card.className='achievement-card'+(done?' unlocked':'');
    card.innerHTML=`
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-info">
        <div class="ach-name">
          ${escH(a.label)}
          ${done?'<span class="ach-check"><svg viewBox="0 0 10 10"><polyline points="2,5 4.5,7.5 8,3"/></svg></span>':''}
        </div>
        <div class="ach-desc">${escH(a.desc)}</div>
        <div class="ach-reward"><span><i class="fas fa-bolt"></i></span> +${a.eclairs} éclairs</div>
      </div>`;
    grid.appendChild(card);
  });
}

// ════════════════════ PAGE BOUTIQUE ════════════════════
window.showBoutique = async () => {
  hideAllViews();
  const boutiqueView = document.getElementById('boutique-view');
  if (!boutiqueView) {
    console.error('Boutique view introuvable dans le DOM.');
    showToast('La boutique est momentanément indisponible.');
    return;
  }
  boutiqueView.style.display='block';
  setNavActive('nav-boutique');
  await loadMyData();
  updateEclairsUI();
  renderShop();
};

window.showRedeem = (addHistoryEntry = true) => {
  const redeemView = document.getElementById('redeem-view');
  if (!redeemView) {
    console.error('Page de rédemption introuvable dans le DOM.');
    showToast('La page des codes cadeaux est momentanément indisponible.');
    return;
  }
  hideAllViews();
  redeemView.style.display = 'block';
  if (addHistoryEntry && window.location.pathname !== '/redeem') {
    history.pushState(null, '', '/redeem');
  }
  updateMetaTags('Codes cadeaux', 'Utilise ton code cadeau pour récupérer ta récompense sur ZAP.');
  document.getElementById('recovery-code-input')?.focus({ preventScroll: true });
};

function renderShop() {
  const u = window.currentUserData||{};
  const eclairs = u.eclairs||0;
  const ownedThemes = u.ownedThemes || [];
  const grid  = document.getElementById('shop-grid');
  const vipEl = document.getElementById('vip-active-info');
  const vipActive = hasActiveVip(u);
  let activeBanner = '';
  if(vipActive && u.vipExpiry) {
    const exp = u.vipExpiry.toDate?u.vipExpiry.toDate():new Date(u.vipExpiry);
    const diff = Math.ceil((exp-new Date())/86400000);
    activeBanner=`<div class="vip-active-banner"><div class="icon"><i class="fas fa-sparkles"></i></div><div class="txt"><strong>VIP actif !</strong><span>Expire dans ${diff} jour(s) — ${exp.toLocaleDateString('fr-FR')}</span></div></div>`;
  }
  vipEl.innerHTML=`${activeBanner}
    <section class="vip-benefits-panel" aria-label="Avantages VIP">
      <div class="vip-benefits-heading"><i class="fas fa-sparkles" aria-hidden="true"></i><div><strong>Avantages VIP</strong><span>Actifs pendant toute la durée de ton pack.</span></div></div>
      <ul class="vip-benefits-list">
        <li><i class="fas fa-check" aria-hidden="true"></i><span>Badge VIP visible sur ton profil, tes Zaps et tes commentaires.</span></li>
        <li><i class="fas fa-check" aria-hidden="true"></i><span>Profil et Zaps mis en valeur avec un style doré.</span></li>
        <li><i class="fas fa-check" aria-hidden="true"></i><span>Fil d’accueil sans publications publicitaires.</span></li>
        <li><i class="fas fa-check" aria-hidden="true"></i><span>Jusqu’à 60 éclairs par jour dans les mini-jeux, au lieu de 30.</span></li>
        <li><i class="fas fa-check" aria-hidden="true"></i><span>Jusqu’à 3 Zaps épinglés sur ton profil.</span></li>
      </ul>
    </section>`;
  grid.innerHTML='';
  SHOP_ITEMS.forEach(item=>{
    const canAfford = eclairs >= item.price;
    const card = document.createElement('div');
    card.className='shop-card shop-card-'+item.type;
    card.innerHTML=`
      <div class="shop-icon">${item.icon}</div>
      <div class="shop-name">${escH(item.label)}</div>
      <div class="shop-desc">${escH(item.desc)}</div>
      ${item.days ? `<div class="shop-duration"><i class="fas fa-stopwatch"></i> ${item.days} jour${item.days>1?'s':''}</div>` : ''}
      <div class="shop-price"><span><i class="fas fa-bolt"></i></span> ${item.price} éclairs</div>
      <button class="btn-buy" onclick="buyItem('${item.id}')" ${item.type === 'theme' && ownedThemes.includes(item.theme) || item.type === 'vip' && vipActive || !canAfford ? 'disabled' : ''}>
        ${item.type === 'theme' && ownedThemes.includes(item.theme) ? 'Déjà débloqué' : item.type === 'vip' && vipActive ? 'VIP déjà actif' : (canAfford?'Acheter':'Pas assez d\'éclairs')}
      </button>`;
    grid.appendChild(card);
  });
}

window.buyItem = async (itemId) => {
  const item = SHOP_ITEMS.find(i=>i.id===itemId); if(!item) return;
  const u    = window.currentUserData||{};
  if (item.type === 'theme' && (u.ownedThemes || []).includes(item.theme)) { showToast('Ce thème est déjà débloqué.'); return; }
  if((u.eclairs||0)<item.price){showToast('Pas assez d\'éclairs !');return;}
  if(!await showConfirm('Acheter "'+item.label+'" pour '+item.price+' ⚡ ?')) return;
  if (item.type === 'theme') {
    await db.collection('users').doc(window.currentUser.uid).update({
      eclairs: fv.increment(-item.price),
      ownedThemes: fv.arrayUnion(item.theme)
    });
    await loadMyData();
    updateEclairsUI();
    renderShop();
    window.selectTheme(item.theme);
    await unlockAchievement('theme_first');
    showToast('<i class="fas fa-circle-check"></i> Thème "'+item.label+'" débloqué !');
    return;
  }
  const userRef = db.collection('users').doc(window.currentUser.uid);
  let expiry;
  try {
    await db.runTransaction(async transaction => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists) throw new Error('Profil utilisateur introuvable.');
      const userData = userSnap.data();
      if (hasActiveVip(userData)) {
        const error = new Error('Le VIP est déjà actif.');
        error.code = 'vip-active';
        throw error;
      }
      const balance = userData.eclairs || 0;
      if (!Number.isSafeInteger(balance) || balance < item.price) {
        const error = new Error('Pas assez d’éclairs.');
        error.code = 'insufficient-eclairs';
        throw error;
      }
      expiry = new Date(Date.now() + item.days * 86400000);
      transaction.update(userRef, {
        eclairs: balance - item.price,
        vipExpiry: firebase.firestore.Timestamp.fromDate(expiry)
      });
    });
  } catch (error) {
    console.error('VIP purchase error:', error);
    if (error.code === 'vip-active') {
      showToast('Ton VIP est déjà actif. Tu pourras acheter un nouveau pack après son expiration.');
    } else if (error.code === 'insufficient-eclairs') {
      showToast('Pas assez d’éclairs !');
    } else {
      showToast('Impossible d’acheter le pack VIP. Réessaie plus tard.');
    }
    return;
  }
  await loadMyData();
  updateEclairsUI();
  renderShop();
  await unlockAchievement('vip_achat');
  showToast('<i class="fas fa-sparkles"></i> VIP activé jusqu\'au '+expiry.toLocaleDateString('fr-FR')+' !');
};

window.redeemRecoveryCode = async event => {
  event.preventDefault();
  const input = document.getElementById('recovery-code-input');
  const submit = document.getElementById('recovery-code-submit');
  const errorEl = document.getElementById('recovery-code-error');
  const code = normalizeRecoveryCode(input.value);
  errorEl.textContent = '';
  submit.disabled = true;
  try {
    if (!code) {
      throw Object.assign(new Error('Code invalide'), { code: 'invalid-code' });
    }
    if (!window.currentUser?.uid) {
      throw Object.assign(new Error('Authentification requise'), { code: 'unauthenticated' });
    }

    const userId = window.currentUser.uid;
    const codeRef = db.collection('recoveryCodes').doc(code);
    const userRef = db.collection('users').doc(userId);
    let reward;
    await db.runTransaction(async transaction => {
      const claimRef = codeRef.collection('claims').doc(userId);
      const [codeSnap, userSnap, claimSnap] = await Promise.all([
        transaction.get(codeRef),
        transaction.get(userRef),
        transaction.get(claimRef)
      ]);
      if (!codeSnap.exists) throw Object.assign(new Error('Code introuvable'), { code: 'not-found' });
      if (!userSnap.exists) throw Object.assign(new Error('Profil utilisateur introuvable'), { code: 'failed-precondition' });
      if (claimSnap.exists) throw Object.assign(new Error('Code déjà utilisé'), { code: 'already-exists' });

      const codeData = codeSnap.data();
      if (codeData.redeemedBy) throw Object.assign(new Error('Code déjà utilisé'), { code: 'already-exists' });
      if (Array.isArray(codeData.redeemedByUids) && codeData.redeemedByUids.includes(userId)) {
        throw Object.assign(new Error('Code déjà utilisé'), { code: 'already-exists' });
      }
      reward = codeData.reward;
      if (!reward || !Number.isSafeInteger(reward.amount) || reward.amount < 1) {
        throw Object.assign(new Error('Récompense invalide'), { code: 'failed-precondition' });
      }
      if (codeData.redeemedCount !== undefined
        && (!Number.isSafeInteger(codeData.redeemedCount) || codeData.redeemedCount < 0)) {
        throw Object.assign(new Error('Compteur du code invalide'), { code: 'failed-precondition' });
      }

      const userData = userSnap.data();
      if (reward.type === 'eclairs' && reward.amount <= 100000) {
        const balance = userData.eclairs || 0;
        if (!Number.isSafeInteger(balance) || balance < 0 || balance + reward.amount > Number.MAX_SAFE_INTEGER) {
          throw Object.assign(new Error('Solde invalide'), { code: 'failed-precondition' });
        }
        transaction.update(userRef, {
          eclairs: balance + reward.amount,
          lastRecoveryCode: code
        });
      } else if (reward.type === 'vip' && reward.amount <= 365) {
        const expiry = userData.vipExpiry?.toDate ? userData.vipExpiry.toDate() : new Date(userData.vipExpiry || 0);
        const baseTime = Number.isNaN(expiry.getTime()) ? Date.now() : Math.max(Date.now(), expiry.getTime());
        transaction.update(userRef, {
          vipExpiry: firebase.firestore.Timestamp.fromDate(new Date(baseTime + reward.amount * 86400000)),
          lastRecoveryCode: code
        });
      } else {
        throw Object.assign(new Error('Récompense invalide'), { code: 'failed-precondition' });
      }

      transaction.update(codeRef, {
        redeemedCount: (codeData.redeemedCount === undefined ? 0 : codeData.redeemedCount) + 1
      });
      transaction.set(claimRef, {
        uid: userId,
        rewardType: reward.type,
        rewardAmount: reward.amount,
        createdAt: fv.serverTimestamp()
      });
    });

    document.getElementById('recovery-reward-description').textContent = reward.type === 'vip'
      ? `${reward.amount} jour(s) de VIP ajouté(s) à ton compte.`
      : `${reward.amount} éclairs ont été ajoutés à ton compte.`;
    document.getElementById('recovery-reward-popup').classList.add('open');
    input.value = '';
    try {
      await loadMyData();
      updateEclairsUI();
      renderShop();
    } catch (refreshError) {
      console.error('Reward account refresh error:', refreshError);
      showToast('Récompense reçue. Recharge la page pour actualiser ton solde.');
    }
  } catch (error) {
    console.error('Recovery code redemption error:', error);
    const messages = {
      'invalid-code': 'Ce code est invalide.',
      'not-found': 'Ce code n’existe pas.',
      'already-exists': 'Tu as déjà utilisé ce code.',
      'failed-precondition': 'La récompense de ce code est invalide ou indisponible.',
      unauthenticated: 'Connecte-toi pour utiliser un code.',
      'permission-denied': 'La rédemption a été refusée par les règles Firestore. Déploie les nouvelles règles puis réessaie.',
      unavailable: 'Firestore est momentanément indisponible. Réessaie plus tard.'
    };
    errorEl.textContent = messages[error.code] || 'Impossible d’utiliser ce code pour le moment. Réessaie plus tard.';
  } finally {
    submit.disabled = false;
  }
};

window.closeRecoveryRewardPopup = () => {
  document.getElementById('recovery-reward-popup').classList.remove('open');
};
