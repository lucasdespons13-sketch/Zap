// ════════════════════ COLLABORATIONS ════════════════════

window.showCollaborations = async () => {
  hideAllViews();
  const view = document.getElementById('collaborations-view');
  if (!view) return;
  view.style.display = 'block';
  setNavActive('nav-collaborations');
  await loadCollaborations();
};

async function loadCollaborations() {
  const list = document.getElementById('collaborations-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Chargement...</div>';
  try {
    const snap = await db.collection('collaborations').orderBy('createdAt', 'desc').get();
    list.innerHTML = '';
    if (snap.empty) {
      list.innerHTML = '<div class="collaborations-empty"><i class="fas fa-handshake"></i><p>Aucune collaboration pour le moment.</p></div>';
      return;
    }
    snap.forEach(doc => list.appendChild(buildCollaborationCard({ id: doc.id, ...doc.data() })));
  } catch (error) {
    console.error('Collaborations loading error:', error);
    list.innerHTML = '<div class="collaborations-empty"><i class="fas fa-triangle-exclamation"></i><p>Impossible de charger les collaborations.</p></div>';
  }
}

function buildCollaborationCard(collaboration) {
  const card = document.createElement('article');
  card.className = 'collaboration-card';
  const logo = collaboration.logoUrl
    ? `<img class="collaboration-logo" src="${escH(collaboration.logoUrl)}" alt="Logo de ${escH(collaboration.name || 'partenaire')}" loading="lazy">`
    : '<div class="collaboration-logo collaboration-logo-placeholder"><i class="fas fa-handshake"></i></div>';
  const link = collaboration.link
    ? `<a class="collaboration-link" href="${escH(collaboration.link)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-arrow-up-right-from-square"></i> Découvrir le partenaire</a>`
    : '';
  card.innerHTML = `${logo}
    <div class="collaboration-card-body">
      <div class="collaboration-kicker">Partenaire ZAP</div>
      <h2>${escH(collaboration.name || 'Partenaire')}</h2>
      <p>${escH(collaboration.description || '')}</p>
      ${link}
    </div>`;
  return card;
}
