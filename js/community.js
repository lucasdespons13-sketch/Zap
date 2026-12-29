const COMMUNITY_CREATOR_SUB_PRICE = 100;
const COMMUNITY_SUPPORT_PRICE = 20;
const COMMUNITY_SUBSCRIPTIONS_LIMIT = 20;
let communityCreators = [];
let communitySubscriptions = [];
let communityFollowedCreators = [];
let communityOwnCreator = null;
let communityActiveTab = 'discover';

const communityTabNames = ['discover', 'subscriptions', 'exclusive', 'spaces'];

window.showCommunityHub = async () => {
  hideAllViews();
  const view = document.getElementById('community-view');
  if (!view) return;
  view.style.display = 'block';
  setNavActive('nav-community');
  updateMetaTags('Communauté', 'Découvre les créateurs ZAP et les espaces de la communauté.');
  await loadCommunity();
};

window.selectCommunityTab = async tab => {
  if (!communityTabNames.includes(tab)) return;
  communityActiveTab = tab;
  communityTabNames.forEach(name => {
    const button = document.getElementById(`community-tab-${name}`);
    const panel = document.getElementById(`community-panel-${name}`);
    const active = name === tab;
    button?.classList.toggle('active', active);
    button?.setAttribute('aria-selected', String(active));
    if (panel) panel.hidden = !active;
  });

  if (tab === 'subscriptions') renderSubscriptions();
  if (tab === 'exclusive') await renderExclusiveContent();
};

async function loadCommunity() {
  const panel = document.getElementById('community-creators');
  if (panel) panel.innerHTML = communityLoading();
  try {
    const uid = window.currentUser?.uid;
    if (!uid) throw new Error('Utilisateur non connecté.');
    const [creatorSnap, subscriptionSnap, ownCreatorSnap] = await Promise.all([
      db.collection('creatorProfiles').where('enabled', '==', true).limit(40).get(),
      db.collection('creatorSubscriptions').where('subscriberId', '==', uid).limit(COMMUNITY_SUBSCRIPTIONS_LIMIT).get(),
      db.collection('creatorProfiles').doc(uid).get()
    ]);
    communityCreators = await Promise.all(creatorSnap.docs.map(doc =>
      addCreatorIdentity({ id: doc.id, ...doc.data() })
    ));
    communitySubscriptions = subscriptionSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    communityOwnCreator = ownCreatorSnap.exists
      ? await addCreatorIdentity({ id: ownCreatorSnap.id, ...ownCreatorSnap.data() })
      : null;
    const activeCreatorIds = new Set(communityCreators.map(creator => creator.id));
    const inactiveFollowed = await Promise.all(communitySubscriptions
      .filter(subscription => subscription.creatorId && !activeCreatorIds.has(subscription.creatorId))
      .map(async subscription => {
        const snapshot = await db.collection('creatorProfiles').doc(subscription.creatorId).get();
        return snapshot.exists
          ? addCreatorIdentity({ id: snapshot.id, ...snapshot.data() })
          : null;
      }));
    communityFollowedCreators = [
      ...communityCreators.filter(creator => isSubscribed(creator.id)),
      ...inactiveFollowed.filter(Boolean)
    ];
    updateCommunityControls();
    renderCreators();
    updateSubscriptionCount();
    if (communityActiveTab === 'subscriptions') renderSubscriptions();
    if (communityActiveTab === 'exclusive') await renderExclusiveContent();
  } catch (error) {
    console.error('Community loading error:', error);
    if (panel) panel.innerHTML = communityEmptyState('Impossible de charger la communauté.', 'Réessaie dans un instant.');
  }
}

async function addCreatorIdentity(creator) {
  const user = creator.id === window.currentUser?.uid
    ? window.currentUserData
    : (await db.collection('users').doc(creator.id).get()).data();
  return user ? {
    ...creator,
    grade: user.grade,
    vipExpiry: user.vipExpiry,
    verified: user.verified === true,
    teamMember: user.teamMember === true
  } : creator;
}

function communityLoading() {
  return '<div class="loading-spinner"><div class="spinner"></div>Chargement...</div>';
}

function communityEmptyState(title, message) {
  return `<div class="community-empty"><i class="fas fa-users"></i><strong>${escH(title)}</strong><span>${escH(message)}</span></div>`;
}

function updateCommunityControls() {
  const ownCreator = communityOwnCreator?.enabled === true;
  const createToggle = document.getElementById('community-create-toggle');
  const createForm = document.getElementById('community-create-form');
  const publishToggle = document.getElementById('community-publish-toggle');
  if (createToggle) {
    createToggle.hidden = ownCreator;
    createToggle.innerHTML = communityOwnCreator ? '<i class="fas fa-rotate"></i> Réactiver mon espace' : '<i class="fas fa-star"></i> Devenir créateur';
  }
  if (createForm && ownCreator) createForm.hidden = true;
  if (publishToggle) publishToggle.hidden = !ownCreator;
}

function updateSubscriptionCount() {
  const count = document.getElementById('community-subscription-count');
  if (count) count.textContent = communitySubscriptions.length ? communitySubscriptions.length : '';
}

function isSubscribed(creatorId) {
  return communitySubscriptions.some(subscription => subscription.creatorId === creatorId);
}

function creatorPrice(creator, field, fallback) {
  const price = Number(creator[field]);
  return Number.isSafeInteger(price) && price > 0 && price <= 100000 ? price : fallback;
}

function renderCreators() {
  const grid = document.getElementById('community-creators');
  if (!grid) return;
  const query = document.getElementById('community-search')?.value.trim().toLocaleLowerCase('fr') || '';
  const creators = communityCreators.filter(creator => {
    const name = creator.displayName || 'Créateur';
    const bio = creator.bio || '';
    return `${name} ${bio}`.toLocaleLowerCase('fr').includes(query);
  });
  grid.replaceChildren();
  if (!creators.length) {
    grid.innerHTML = communityCreators.length
      ? communityEmptyState('Aucun résultat.', 'Essaie un autre nom ou mot-clé.')
      : communityEmptyState('Pas encore de créateur.', 'Reviens bientôt pour découvrir les premiers espaces.');
    return;
  }
  creators.forEach(creator => grid.appendChild(buildCreatorCard(creator, 'discover')));
}

function buildCreatorCard(creator, context) {
  const card = document.createElement('article');
  card.className = 'creator-card';
  const own = creator.id === window.currentUser?.uid;
  const subscribed = isSubscribed(creator.id);
  const subscriptionPrice = creatorPrice(creator, 'subscriptionPrice', COMMUNITY_CREATOR_SUB_PRICE);
  const supportPrice = creatorPrice(creator, 'supportPrice', COMMUNITY_SUPPORT_PRICE);
  const photoURL = creator.photoURL ? `<img src="${escH(creator.photoURL)}" alt="">` : '<i class="fas fa-star"></i>';
  const color = /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(creator.color || '') ? creator.color : '#ffd400';
  const actions = own
    ? '<span class="community-muted"><i class="fas fa-circle-check"></i> Ton espace créateur</span>'
    : context === 'subscriptions'
      ? `<button class="btn-sm btn-sm-ghost" type="button" data-community-action="unsubscribe" data-creator-id="${escH(creator.id)}"><i class="fas fa-user-minus"></i> Se désabonner</button>`
      : subscribed
        ? '<span class="community-muted"><i class="fas fa-check"></i> Tu es abonné</span>'
        : `<div class="creator-actions"><button class="btn-sm btn-sm-zap" type="button" data-community-action="subscribe" data-creator-id="${escH(creator.id)}"><i class="fas fa-bolt"></i> S’abonner · ${subscriptionPrice}</button><button class="btn-sm btn-sm-ghost" type="button" data-community-action="support" data-creator-id="${escH(creator.id)}"><i class="fas fa-heart"></i> Soutenir · ${supportPrice}</button></div>`;
  card.innerHTML = `<div class="creator-cover" style="background:${color}"><span class="creator-avatar">${photoURL}</span></div><div class="creator-body"><div class="creator-name">${escH(creator.displayName || 'Créateur')} ${identityBadgesHTML(creator)}</div><p>${escH(creator.bio || 'Créateur ZAP')}</p><div class="creator-stats"><span><strong>${Number(creator.supportersCount) || 0}</strong> soutiens</span><span><strong>${Number(creator.subscribersCount) || 0}</strong> abonnés</span></div>${actions}</div>`;
  return card;
}

function renderSubscriptions() {
  const grid = document.getElementById('community-subscriptions');
  if (!grid) return;
  grid.replaceChildren();
  const creators = communitySubscriptions
    .map(subscription => communityFollowedCreators.find(creator => creator.id === subscription.creatorId))
    .filter(Boolean);
  if (!creators.length) {
    grid.innerHTML = communityEmptyState('Tu ne suis personne pour le moment.', 'Découvre les créateurs et abonne-toi pour les retrouver ici.');
    return;
  }
  creators.forEach(creator => grid.appendChild(buildCreatorCard(creator, 'subscriptions')));
}

window.toggleCreatorForm = () => {
  const form = document.getElementById('community-create-form');
  if (!form) return;
  form.hidden = !form.hidden;
  if (!form.hidden) document.getElementById('community-creator-bio')?.focus();
};

window.toggleExclusiveForm = () => {
  const form = document.getElementById('community-publish-form');
  if (!form) return;
  form.hidden = !form.hidden;
  if (!form.hidden) document.getElementById('community-exclusive-title')?.focus();
};

window.enableCreatorAccount = async event => {
  event.preventDefault();
  const form = document.getElementById('community-create-form');
  const submit = form?.querySelector('button[type="submit"]');
  const bioInput = document.getElementById('community-creator-bio');
  const bio = bioInput?.value.trim();
  const user = window.currentUser;
  if (!form || !bio || !user) return;
  if (submit) submit.disabled = true;
  try {
    const creatorRef = db.collection('creatorProfiles').doc(user.uid);
    const snapshot = await creatorRef.get();
    const existing = snapshot.exists ? snapshot.data() : {};
    const profile = window.currentUserData || {};
    await creatorRef.set({
      enabled: true,
      displayName: profile.displayName || user.displayName || 'Créateur',
      photoURL: profile.photoURL || user.photoURL || null,
      bio: bio.slice(0, 160),
      color: existing.color || '#FFD400',
      subscriptionPrice: existing.subscriptionPrice || COMMUNITY_CREATOR_SUB_PRICE,
      supportPrice: existing.supportPrice || COMMUNITY_SUPPORT_PRICE,
      subscribersCount: Number(existing.subscribersCount) || 0,
      supportersCount: Number(existing.supportersCount) || 0,
      createdAt: existing.createdAt || fv.serverTimestamp()
    }, { merge: true });
    form.reset();
    form.hidden = true;
    await loadCommunity();
    showToast('<i class="fas fa-star"></i> Ton espace créateur est actif.');
  } catch (error) {
    console.error('Creator account activation error:', error);
    showToast('Impossible d’activer ton espace créateur.');
  } finally {
    if (submit) submit.disabled = false;
  }
};

async function purchaseCreatorAction(creatorId, type, price) {
  if (!Number.isSafeInteger(price) || price <= 0 || price > 100000) throw new Error('price');
  const uid = window.currentUser.uid;
  const userRef = db.collection('users').doc(uid);
  const creatorRef = db.collection('creatorProfiles').doc(creatorId);
  const subscriptionRef = db.collection('creatorSubscriptions').doc(`${uid}_${creatorId}`);
  const supportRef = db.collection('creatorSupports').doc(`${uid}_${creatorId}_${Date.now()}`);
  await db.runTransaction(async transaction => {
    const userSnap = await transaction.get(userRef);
    const creatorSnap = await transaction.get(creatorRef);
    const subscriptionSnap = type === 'subscription' ? await transaction.get(subscriptionRef) : null;
    if (!userSnap.exists || !creatorSnap.exists || creatorSnap.data().enabled !== true) throw new Error('creator');
    if ((Number(userSnap.data().eclairs) || 0) < price) throw new Error('eclairs');
    if (type === 'subscription' && subscriptionSnap.exists) throw new Error('subscribed');
    transaction.update(userRef, { eclairs: fv.increment(-price) });
    if (type === 'subscription') {
      transaction.update(creatorRef, { subscribersCount: fv.increment(1) });
    } else {
      transaction.update(creatorRef, {
        supportersCount: fv.increment(1),
        lastSupportId: supportRef.id
      });
    }
    if (type === 'subscription') {
      transaction.set(subscriptionRef, { subscriberId: uid, creatorId, price, createdAt: fv.serverTimestamp() });
    } else {
      transaction.set(supportRef, { supporterId: uid, creatorId, amount: price, createdAt: fv.serverTimestamp() });
    }
  });
}

window.subscribeCreator = async creatorId => {
  if (!window.currentUser || creatorId === window.currentUser.uid || isSubscribed(creatorId)) return;
  const creator = communityCreators.find(item => item.id === creatorId);
  if (!creator) return;
  const price = creatorPrice(creator, 'subscriptionPrice', COMMUNITY_CREATOR_SUB_PRICE);
  if (!await showConfirm(`S’abonner à ${escH(creator.displayName || 'ce créateur')} pour ${price} éclairs ?`)) return;
  try {
    await purchaseCreatorAction(creatorId, 'subscription', price);
    await loadMyData();
    await loadCommunity();
    showToast('<i class="fas fa-circle-check"></i> Abonnement activé.');
  } catch (error) {
    console.error('Creator subscription error:', error);
    showToast(error.message === 'eclairs' ? 'Pas assez d’éclairs.' : error.message === 'subscribed' ? 'Tu es déjà abonné à ce créateur.' : 'Abonnement impossible.');
  }
};

window.unsubscribeCreator = async creatorId => {
  const uid = window.currentUser?.uid;
  if (!uid || !isSubscribed(creatorId)) return;
  const creator = communityCreators.find(item => item.id === creatorId);
  if (!await showConfirm(`Se désabonner de ${escH(creator?.displayName || 'ce créateur')} ?`, 'Se désabonner')) return;
  const subscriptionRef = db.collection('creatorSubscriptions').doc(`${uid}_${creatorId}`);
  const creatorRef = db.collection('creatorProfiles').doc(creatorId);
  try {
    await db.runTransaction(async transaction => {
      const [subscriptionSnap, creatorSnap] = await Promise.all([
        transaction.get(subscriptionRef),
        transaction.get(creatorRef)
      ]);
      if (!subscriptionSnap.exists) return;
      if (creatorSnap.exists) {
        const count = Number(creatorSnap.data().subscribersCount) || 0;
        if (count > 0) transaction.update(creatorRef, { subscribersCount: count - 1 });
      }
      transaction.delete(subscriptionRef);
    });
    await loadCommunity();
    showToast('Abonnement supprimé.');
  } catch (error) {
    console.error('Creator unsubscription error:', error);
    showToast('Impossible de supprimer cet abonnement.');
  }
};

window.supportCreator = async creatorId => {
  if (!window.currentUser || creatorId === window.currentUser.uid) return;
  const creator = communityCreators.find(item => item.id === creatorId);
  if (!creator) return;
  const price = creatorPrice(creator, 'supportPrice', COMMUNITY_SUPPORT_PRICE);
  if (!await showConfirm(`Envoyer un soutien à ${escH(creator.displayName || 'ce créateur')} pour ${price} éclairs ?`)) return;
  try {
    await purchaseCreatorAction(creatorId, 'support', price);
    await loadMyData();
    await loadCommunity();
    showToast('<i class="fas fa-heart"></i> Soutien envoyé.');
  } catch (error) {
    console.error('Creator support error:', error);
    showToast(error.message === 'eclairs' ? 'Pas assez d’éclairs.' : 'Soutien impossible.');
  }
};

async function renderExclusiveContent() {
  const panel = document.getElementById('community-exclusive');
  if (!panel) return;
  panel.innerHTML = communityLoading();
  const uid = window.currentUser?.uid;
  if (!uid) {
    panel.innerHTML = communityEmptyState('Connecte-toi pour continuer.', 'Tes contenus exclusifs apparaîtront ici.');
    return;
  }
  const creatorIds = [...new Set([
    ...communitySubscriptions.map(subscription => subscription.creatorId),
    (communityOwnCreator ? uid : null)
  ])].filter(Boolean).slice(0, COMMUNITY_SUBSCRIPTIONS_LIMIT + 1);
  if (!creatorIds.length) {
    panel.innerHTML = communityEmptyState('Pas encore de contenu exclusif.', 'Abonne-toi à un créateur pour retrouver ses publications ici.');
    return;
  }
  try {
    const snapshots = await Promise.all(creatorIds.map(creatorId =>
      db.collection('creatorExclusiveContent').where('creatorId', '==', creatorId).orderBy('createdAt', 'desc').limit(10).get()
    ));
    const items = snapshots.flatMap(snapshot => snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      .slice(0, 30);
    if (!items.length) {
      panel.innerHTML = communityEmptyState('Pas encore de contenu exclusif.', 'Les nouvelles publications de tes créateurs apparaîtront ici.');
      return;
    }
    panel.replaceChildren();
    items.forEach(item => {
      const card = document.createElement('article');
      card.className = 'exclusive-content-card';
      const creator = communityFollowedCreators.find(entry => entry.id === item.creatorId)
        || communityCreators.find(entry => entry.id === item.creatorId);
      const date = item.createdAt?.toDate ? ` · ${fmtTime(item.createdAt.toDate())}` : '';
      card.innerHTML = `<div class="exclusive-content-meta"><i class="fas fa-lock"></i> ${escH(creator?.displayName || item.creatorName || 'Créateur')}${date ? escH(date) : ''}</div><h3>${escH(item.title || 'Contenu exclusif')}</h3><p>${escH(item.content || '')}</p>`;
      panel.appendChild(card);
    });
  } catch (error) {
    console.error('Exclusive content loading error:', error);
    panel.innerHTML = communityEmptyState('Impossible de charger les contenus.', 'Vérifie ta connexion puis réessaie.');
  }
}

window.publishExclusiveContent = async event => {
  event.preventDefault();
  const creator = communityCreators.find(item => item.id === window.currentUser?.uid);
  const form = document.getElementById('community-publish-form');
  const submit = form?.querySelector('button[type="submit"]');
  const title = document.getElementById('community-exclusive-title')?.value.trim();
  const content = document.getElementById('community-exclusive-content')?.value.trim();
  if (!creator || !form || !title || !content) return;
  if (submit) submit.disabled = true;
  try {
    await db.collection('creatorExclusiveContent').add({
      creatorId: window.currentUser.uid,
      creatorName: creator.displayName || 'Créateur',
      title: title.slice(0, 100),
      content: content.slice(0, 2000),
      createdAt: fv.serverTimestamp()
    });
    form.reset();
    form.hidden = true;
    await renderExclusiveContent();
    showToast('<i class="fas fa-lock"></i> Publication partagée avec tes abonnés.');
  } catch (error) {
    console.error('Exclusive content publishing error:', error);
    showToast('Publication impossible.');
  } finally {
    if (submit) submit.disabled = false;
  }
};

document.addEventListener('input', event => {
  if (event.target?.id === 'community-search') renderCreators();
});

document.getElementById('community-view')?.addEventListener('click', event => {
  const button = event.target.closest('[data-community-action]');
  if (!button) return;
  const creatorId = button.dataset.creatorId;
  if (button.dataset.communityAction === 'subscribe') window.subscribeCreator(creatorId);
  if (button.dataset.communityAction === 'support') window.supportCreator(creatorId);
  if (button.dataset.communityAction === 'unsubscribe') window.unsubscribeCreator(creatorId);
});
