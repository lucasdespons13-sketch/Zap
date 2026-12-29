let composeCircles = [];

window.loadComposeCircles = async () => {
  const select = document.getElementById('compose-audience');
  if (!select || !window.currentUser) return;
  try {
    const snapshot = await db.collection('circles').where('ownerId', '==', window.currentUser.uid).get();
    composeCircles = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(circle => circle.archived !== true);
    const selected = select.value;
    select.innerHTML = '<option value="public">Tout le monde</option>' + composeCircles
      .map(circle => `<option value="circle:${escH(circle.id)}">Cercle : ${escH(circle.name)}</option>`).join('');
    if (selected && ![...select.options].some(option => option.value === selected)) {
      const unavailable = document.createElement('option');
      unavailable.value = selected;
      unavailable.textContent = 'Cercle indisponible (privé)';
      select.appendChild(unavailable);
    }
    select.value = selected || 'public';
    window.onComposeAudienceChange();
  } catch (error) {
    console.error('Circle list loading error:', error);
    showToast('Impossible de charger tes cercles.');
  }
};

window.getComposeAudienceData = () => {
  const value = document.getElementById('compose-audience')?.value;
  if (!value) throw new Error('Choisis une audience valide avant de publier.');
  if (value === 'public') return { audience: 'public' };
  const circleId = value.slice('circle:'.length);
  const circle = composeCircles.find(item => item.id === circleId);
  if (!circle || circle.ownerId !== window.currentUser?.uid || circle.archived) {
    throw new Error('Le cercle sélectionné est introuvable.');
  }
  return {
    audience: 'circle',
    circleId,
    circleOwnerId: circle.ownerId,
    allowedViewerIds: [...new Set([circle.ownerId, ...(circle.memberIds || [])])]
  };
};

window.onComposeAudienceChange = () => {
  const privateAudience = document.getElementById('compose-audience')?.value !== 'public';
  const notice = document.getElementById('compose-audience-notice');
  if (notice) notice.hidden = !privateAudience;
};

window.openCirclesPanel = async () => {
  if (!window.currentUser) return;
  let overlay = document.getElementById('circles-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'circles-modal';
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'circles-modal-title');
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = '<div class="modal-box circles-modal-box"><div class="modal-header"><div class="modal-title" id="circles-modal-title"><i class="fas fa-user-group"></i> Mes cercles privés</div><button class="modal-close" type="button" onclick="closeCirclesPanel()" aria-label="Fermer"><i class="fas fa-xmark"></i></button></div><div class="modal-body"><div class="loading-spinner"><div class="spinner"></div>Chargement de tes abonnés…</div></div></div>';
  overlay.classList.add('open');
  try {
    const [userSnap, circleSnap] = await Promise.all([
      db.collection('users').doc(window.currentUser.uid).get(),
      db.collection('circles').where('ownerId', '==', window.currentUser.uid).get()
    ]);
    if (!userSnap.exists) throw new Error('Profil introuvable.');
    const followerIds = [...new Set(userSnap.data().followers || [])]
      .filter(uid => uid !== window.currentUser.uid).slice(0, 200);
    const followers = (await Promise.all(followerIds.map(async uid => {
      const snap = await db.collection('users').doc(uid).get();
      return snap.exists ? { id: uid, ...snap.data() } : null;
    }))).filter(Boolean);
    const circles = circleSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderCirclesPanel(overlay, circles, followers);
  } catch (error) {
    console.error('Circle manager loading error:', error);
    overlay.querySelector('.modal-body').innerHTML = '<div class="empty-state"><p>Impossible de charger tes cercles. Vérifie les règles Firestore.</p></div>';
  }
};

function renderCirclesPanel(overlay, circles, followers) {
  const followerOptions = (members, circleId) => followers.map(user => {
    const name = escH(user.displayName || user.handle || 'Membre');
    const handle = escH(user.handle || '');
    return `<label class="circle-member-option"><input type="checkbox" value="${escH(user.id)}" ${members.includes(user.id) ? 'checked' : ''}><span>${name}${handle ? ` <small>@${handle}</small>` : ''}</span></label>`;
  }).join('') || '<p class="circle-empty-followers">Tes abonnés apparaîtront ici. Tu peux aussi créer un cercle vide.</p>';
  const card = (circle, isNew = false) => {
    const id = isNew ? 'new' : circle.id;
    const members = isNew ? [] : (circle.memberIds || []).filter(uid => uid !== circle.ownerId);
    return `<section class="circle-edit-card" data-circle-id="${escH(id)}">
      <label>Nom du cercle<input class="circle-name" maxlength="40" value="${isNew ? '' : escH(circle.name || '')}" placeholder="Ex. Mes proches"></label>
      <div class="circle-members-heading">Abonnés autorisés <span>(maximum 199)</span></div>
      <div class="circle-members-list">${followerOptions(members, id)}</div>
      <div class="circle-edit-actions"><button class="btn-sm btn-sm-zap" type="button" onclick="saveCircle('${escH(id)}')"><i class="fas fa-floppy-disk"></i> ${isNew ? 'Créer le cercle' : 'Enregistrer'}</button>${isNew ? '' : `<button class="btn-sm btn-sm-danger" type="button" onclick="deleteCircle('${escH(id)}')"><i class="fas fa-trash"></i> Supprimer</button>`}</div>
    </section>`;
  };
  overlay.querySelector('.modal-body').innerHTML = `<p class="settings-help">Choisis les abonnés qui pourront voir les ZAP publiés dans chaque cercle. Seuls les ZAP futurs sont partagés avec les nouveaux membres.</p><div class="circles-list">${circles.map(circle => card(circle)).join('') || '<div class="empty-state"><p>Crée un cercle pour partager des ZAP avec un groupe choisi.</p></div>'}</div><h3 class="circle-create-heading">Créer un cercle</h3>${card({}, true)}`;
}

window.closeCirclesPanel = () => document.getElementById('circles-modal')?.classList.remove('open');

window.saveCircle = async id => {
  const overlay = document.getElementById('circles-modal');
  const card = [...overlay.querySelectorAll('.circle-edit-card')].find(item => item.dataset.circleId === id);
  if (!card) return;
  const name = card.querySelector('.circle-name').value.trim();
  const selectedIds = [...card.querySelectorAll('.circle-members-list input:checked')].map(input => input.value);
  if (!name || name.length > 40) { showToast('Choisis un nom de cercle de 1 à 40 caractères.'); return; }
  if (selectedIds.length > 199) { showToast('Un cercle peut contenir au maximum 199 abonnés.'); return; }

  const isNew = id === 'new';
  const circleRef = isNew ? db.collection('circles').doc() : db.collection('circles').doc(id);
  const members = [...new Set([window.currentUser.uid, ...selectedIds])];
  const batch = db.batch();
  const circleData = {
    ownerId: window.currentUser.uid,
    name,
    memberIds: members,
    updatedAt: fv.serverTimestamp()
  };
  if (isNew) circleData.createdAt = fv.serverTimestamp();
  batch.set(circleRef, circleData, { merge: true });

  try {
    if (!isNew) {
      const posts = await db.collection('posts').where('circleId', '==', id).get();
      if (posts.size > 499) {
        showToast('Ce cercle contient trop de ZAP privés pour modifier ses membres en une seule opération. Contacte le support.');
        return;
      }
      posts.forEach(post => {
        const previousViewerIds = Array.isArray(post.data().allowedViewerIds)
          ? post.data().allowedViewerIds
          : [];
        const allowedViewerIds = [...new Set([
          window.currentUser.uid,
          ...previousViewerIds.filter(uid => members.includes(uid))
        ])];
        batch.update(post.ref, { allowedViewerIds });
      });
    }
    await batch.commit();
    showToast(isNew ? 'Cercle créé.' : 'Cercle mis à jour.');
    await Promise.all([window.loadComposeCircles(), window.openCirclesPanel()]);
  } catch (error) {
    console.error('Circle save error:', error);
    showToast(error.code === 'permission-denied' ? 'Permissions insuffisantes. Publie les nouvelles règles Firestore.' : 'Impossible d’enregistrer le cercle.');
  }
};

window.deleteCircle = async id => {
  const confirmed = await showConfirm('Supprimer ce cercle ? Ses ZAP privés ne seront plus visibles que par leurs auteurs et la modération.');
  if (!confirmed) return;
  try {
    const posts = await db.collection('posts').where('circleId', '==', id).get();
    if (posts.size > 499) {
      showToast('Ce cercle contient trop de ZAP pour être archivé en une seule opération. Contacte le support.');
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('circles').doc(id));
    posts.forEach(post => batch.update(post.ref, { status: 'circle_archived' }));
    await batch.commit();
    showToast('Cercle supprimé.');
    await Promise.all([window.loadComposeCircles(), window.openCirclesPanel()]);
  } catch (error) {
    console.error('Circle delete error:', error);
    showToast(error.code === 'permission-denied' ? 'Permissions insuffisantes. Publie les nouvelles règles Firestore.' : 'Impossible de supprimer ce cercle.');
  }
};
