// ════════════════════ ADMIN PANEL ════════════════════
let _adminRendered = false;
let editingAdminRole = 'admin';
let editingPermissionMember = null;
let permissionRoleDrafts = {};
let activeAdminPermissionRoles = [];

function renderAdminPanel() {
  if (_adminRendered) return;
  _adminRendered = true;
  const div = document.createElement('div'); div.id = 'admin-panel';
  div.innerHTML = `
<aside class="admin-sidebar">
  <div class="admin-sidebar-logo"><span class="logo-icon"><i class="fas fa-shield-halved"></i></span><span>ZAP Admin</span></div>
  <nav class="admin-sidebar-nav">
    <button class="admin-sidebar-item active" data-tab="dashboard" onclick="switchAdminTab('dashboard')"><i class="fas fa-chart-simple"></i> <span>Dashboard</span></button>
    <button class="admin-sidebar-item" data-tab="analytics" onclick="switchAdminTab('analytics')"><i class="fas fa-earth-europe"></i> <span>Visibilité</span></button>
    <button class="admin-sidebar-item" data-tab="users" onclick="switchAdminTab('users')"><i class="fas fa-users"></i> <span>Utilisateurs</span></button>
    <button class="admin-sidebar-item" data-tab="new-members" onclick="switchAdminTab('new-members')"><i class="fas fa-user-plus"></i> <span>Nouveaux membres</span></button>
    <button class="admin-sidebar-item" data-tab="grades" onclick="switchAdminTab('grades')"><i class="fas fa-award"></i> <span>Grades</span></button>
    <button class="admin-sidebar-item" data-tab="permissions" onclick="switchAdminTab('permissions')"><i class="fas fa-key"></i> <span>Permissions</span></button>
    <button class="admin-sidebar-item" data-tab="posts" onclick="switchAdminTab('posts')"><i class="fas fa-bolt"></i> <span>Zaps</span></button>
    <button class="admin-sidebar-item" data-tab="moderation" onclick="switchAdminTab('moderation')"><i class="fas fa-hourglass-half"></i> <span>Modération</span><span class="admin-sidebar-badge" id="pending-badge">0</span></button>
    <button class="admin-sidebar-item" data-tab="ads" onclick="switchAdminTab('ads')"><i class="fas fa-bullhorn"></i> <span>Publicités</span><span class="admin-sidebar-badge" id="pending-ads-badge">0</span></button>
    <button class="admin-sidebar-item" data-tab="videos" onclick="switchAdminTab('videos')"><i class="fas fa-film"></i> <span>Vidéos</span><span class="admin-sidebar-badge" id="pending-videos-badge">0</span></button>
    <button class="admin-sidebar-item" data-tab="stories" onclick="switchAdminTab('stories')"><i class="fas fa-circle-play"></i> <span>Stories</span></button>
    <button class="admin-sidebar-item" data-tab="rejected" onclick="switchAdminTab('rejected')"><i class="fas fa-trash-can"></i> <span>Rejetés</span></button>
    <button class="admin-sidebar-item" data-tab="reports" onclick="switchAdminTab('reports')"><i class="fas fa-flag"></i> <span>Signalements</span><span class="admin-sidebar-badge" id="reports-badge">0</span></button>
    <button class="admin-sidebar-item" data-tab="audit" onclick="switchAdminTab('audit')"><i class="fas fa-clock-rotate-left"></i> <span>Audit</span></button>
    <button class="admin-sidebar-item" data-tab="collaborations" onclick="switchAdminTab('collaborations')"><i class="fas fa-handshake"></i> <span>Collaborations</span></button>
    <button class="admin-sidebar-item" data-tab="updates" onclick="switchAdminTab('updates')"><i class="fas fa-bullhorn"></i> <span>Spoiler &amp; mises à jour</span></button>
    <button class="admin-sidebar-item" data-tab="recovery-codes" onclick="switchAdminTab('recovery-codes')"><i class="fas fa-ticket"></i> <span>Codes boutique</span></button>
  </nav>
  <div class="admin-sidebar-footer">
    <button class="admin-sidebar-item" onclick="closeAdminPanel()"><i class="fas fa-arrow-left"></i> <span>Retour</span></button>
  </div>
</aside>
<main class="admin-content">
  <header class="admin-content-header">
    <h2 class="admin-content-title" id="admin-content-title">Dashboard</h2>
    <button class="admin-content-close" onclick="closeAdminPanel()" title="Fermer"><i class="fas fa-xmark"></i></button>
  </header>
  <div class="admin-content-body">
    <div class="admin-section active" id="admin-dashboard">
      <div class="stat-grid" id="admin-stats">
        <div class="stat-card primary"><span class="stat-icon"><i class="fas fa-users" style="color:var(--blue)"></i></span><div class="stat-num" id="stat-users">--</div><div class="stat-label">Utilisateurs</div></div>
        <div class="stat-card primary"><span class="stat-icon"><i class="fas fa-bolt" style="color:var(--zap)"></i></span><div class="stat-num" id="stat-posts">--</div><div class="stat-label">Zaps publiés</div></div>
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-circle-check" style="color:var(--green)"></i></span><div class="stat-num" id="stat-verified">--</div><div class="stat-label">Vérifiés</div></div>
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-ban" style="color:var(--red)"></i></span><div class="stat-num" id="stat-banned">--</div><div class="stat-label">Bannis</div></div>
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-hourglass-half" style="color:var(--purple)"></i></span><div class="stat-num" id="stat-pending">--</div><div class="stat-label">En attente</div></div>
      </div>
      <div class="admin-section-title"><i class="fas fa-clock-rotate-left" style="color:var(--text2)"></i> Activité récente</div>
      <div id="admin-recent-posts"></div>
    </div>
    <div class="admin-section" id="admin-analytics">
      <div class="admin-analytics-toolbar">
        <p>Visites par session et par jour. La région est estimée depuis le fuseau horaire du navigateur, sans utiliser l’adresse IP.</p>
        <div>
          <label for="admin-analytics-period">Période</label>
          <select id="admin-analytics-period" onchange="loadSiteAnalytics()">
            <option value="7">7 derniers jours</option>
            <option value="30" selected>30 derniers jours</option>
            <option value="90">90 derniers jours</option>
          </select>
          <button class="admin-btn" type="button" onclick="loadSiteAnalytics()"><i class="fas fa-rotate"></i> Actualiser</button>
        </div>
      </div>
      <div id="admin-analytics-content"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-users">
      <div class="admin-search-wrap"><i class="fas fa-magnifying-glass admin-search-icon"></i><input class="admin-search" id="user-search" placeholder="Rechercher un utilisateur..." oninput="filterAdminUsers()"></div>
      <div class="admin-table"><div class="admin-table-row admin-table-head"><div style="width:40px"></div><div style="flex:1">Utilisateur <span class="admin-count" id="admin-users-count" style="margin-left:.4rem"></span></div><div style="width:90px">Grade</div><div style="width:200px">Actions</div></div><div id="admin-users-list"><div class="loading-spinner"><div class="spinner"></div></div></div></div>
    </div>
    <div class="admin-section" id="admin-new-members">
      <div class="admin-section-title"><i class="fas fa-user-plus" style="color:var(--blue)"></i> Membres inscrits pendant les 7 derniers jours</div>
      <div class="admin-table"><div class="admin-table-row admin-table-head"><div style="width:40px"></div><div style="flex:1">Membre</div><div style="width:190px">Inscription</div></div><div id="admin-new-members-list"><div class="loading-spinner"><div class="spinner"></div></div></div></div>
      <div id="admin-new-members-pagination" style="display:flex;justify-content:center;margin-top:.75rem"></div>
    </div>
    <div class="admin-section" id="admin-grades">
      <div class="admin-section-title"><i class="fas fa-award" style="color:var(--zap)"></i> Grades personnalisés</div>
      <form class="admin-grade-form" id="admin-grade-form" onsubmit="saveCustomGrade(event)">
        <input type="hidden" id="custom-grade-original-id">
        <input type="hidden" id="custom-grade-image-url">
        <input type="hidden" id="custom-grade-animation" value="none">
        <div class="admin-grade-preview-wrap"><span id="custom-grade-preview" class="grade grade-custom-preview"><i class="fas fa-star"></i> Nouveau grade</span></div>
        <div class="admin-grade-fields">
          <label>Identifiant<input id="custom-grade-id" required maxlength="24" pattern="[a-z0-9_]+" placeholder="ex: legend" oninput="previewCustomGrade()"></label>
          <label>Nom affiché<input id="custom-grade-label" required maxlength="32" placeholder="Légende" oninput="previewCustomGrade()"></label>
          <label>Icône Font Awesome (optionnelle)<input id="custom-grade-icon" maxlength="32" value="fa-star" placeholder="fa-star" oninput="previewCustomGrade()"></label>
          <div class="admin-grade-image-field">
            <label for="custom-grade-image">Image du badge (optionnelle)</label>
            <div class="admin-grade-image-control"><input id="custom-grade-image" type="file" accept="image/*" onchange="handleCustomGradeImageSelection(event)"><button class="admin-btn" type="button" onclick="clearCustomGradeImage()">Retirer l’image</button></div>
            <span class="admin-grade-image-status" id="custom-grade-image-status">PNG, JPG, GIF ou WebP — 10 Mo maximum.</span>
          </div>
          <label>Couleur du texte<input id="custom-grade-text" type="color" value="#FFFFFF" oninput="previewCustomGrade()"></label>
          <label>Couleur du fond<input id="custom-grade-background" type="color" value="#2B333B" oninput="previewCustomGrade()"></label>
          <label>Couleur de bordure<input id="custom-grade-border" type="color" value="#56616C" oninput="previewCustomGrade()"></label>
        </div>
        <div class="admin-grade-actions"><button class="admin-btn admin-btn-green" type="submit"><i class="fas fa-floppy-disk"></i> <span id="custom-grade-submit-label">Créer le grade</span></button><button class="admin-btn" type="button" onclick="resetCustomGradeForm()"><i class="fas fa-rotate-left"></i> Réinitialiser</button></div>
      </form>
      <div id="admin-grades-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-permissions">
      <div class="admin-section-title"><i class="fas fa-key" style="color:var(--zap)"></i> Permissions par rôle</div>
      <p class="admin-permissions-description">Configure les rubriques accessibles pour chaque rôle actif. Les nouveaux rôles n’ont aucun accès par défaut ; les réglages individuels peuvent remplacer ceux du rôle.</p>
      <div class="admin-permission-role-switch" id="admin-permission-role-switch"></div>
      <div id="admin-role-permissions-list"></div>
      <div class="admin-grade-actions">
        <button class="admin-btn admin-btn-green" type="button" onclick="saveAdminRolePermissions()"><i class="fas fa-floppy-disk"></i> Enregistrer le rôle</button>
      </div>
    </div>
    <div class="admin-section" id="admin-posts">
      <div class="admin-search-wrap"><i class="fas fa-magnifying-glass admin-search-icon"></i><input class="admin-search" id="admin-posts-search" placeholder="Rechercher un Zap..." oninput="filterAdminPosts()"></div>
      <div class="admin-count" id="admin-posts-count"></div>
      <div id="admin-posts-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-moderation">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;flex-wrap:wrap;gap:.5rem">
        <div class="admin-section-title" style="margin-bottom:0"><i class="fas fa-hourglass-half" style="color:#FFB800"></i> En attente de validation</div>
        <button class="admin-btn admin-btn-green" onclick="approveAllPending()"><i class="fas fa-circle-check"></i> Tout approuver</button>
      </div>
      <div id="admin-moderation-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-ads">
      <div class="admin-section-title"><i class="fas fa-bullhorn" style="color:var(--zap)"></i> Publicités en attente</div>
      <p style="margin:-.5rem 0 1rem;color:var(--text2);font-size:.8rem">Vérifie la marque, le contenu et le lien avant de publier l’annonce dans le fil.</p>
      <div id="admin-ads-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-videos">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;flex-wrap:wrap;gap:.5rem">
        <div class="admin-section-title" style="margin-bottom:0"><i class="fas fa-film" style="color:var(--cyan)"></i> Vidéos en attente</div>
        <button class="admin-btn admin-btn-green" onclick="approveAllPendingVideos()"><i class="fas fa-circle-check"></i> Tout approuver</button>
      </div>
      <div id="admin-videos-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
      <div class="admin-section-title" style="margin-top:2rem"><i class="fas fa-trash-can" style="color:var(--red)"></i> Vidéos rejetées</div>
      <div id="admin-rejected-videos-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-stories">
      <div class="admin-section-title"><i class="fas fa-circle-play" style="color:var(--zap)"></i> Gestion des stories</div>
      <p style="margin:-.5rem 0 1rem;color:var(--text2);font-size:.8rem">Supprime les stories qui ne doivent plus apparaître sur ZAP.</p>
      <div id="admin-stories-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-rejected">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;flex-wrap:wrap;gap:.5rem">
        <div class="admin-section-title" style="margin-bottom:0"><i class="fas fa-trash-can" style="color:var(--red)"></i> Zaps rejetés</div>
        <button class="admin-btn admin-btn-red" onclick="clearAllRejected()"><i class="fas fa-trash-can"></i> Tout supprimer</button>
      </div>
      <div id="admin-rejected-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-reports">
      <div class="admin-section-title"><i class="fas fa-flag" style="color:var(--purple)"></i> Signalements</div>
      <div id="admin-reports-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-audit">
      <div class="admin-section-title"><i class="fas fa-clock-rotate-left" style="color:var(--blue)"></i> Journal d'audit</div>
      <div id="admin-audit-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-collaborations">
      <div class="admin-section-title"><i class="fas fa-handshake" style="color:var(--cyan)"></i> Cartes de collaboration</div>
      <form class="admin-collaboration-form" id="admin-collaboration-form" onsubmit="saveCollaboration(event)">
        <input type="hidden" id="collaboration-id">
        <div class="admin-collaboration-fields">
          <label>Nom du partenaire<input id="collaboration-name" required maxlength="80" placeholder="Nom du partenaire"></label>
          <label>Logo (URL)<input id="collaboration-logo" type="url" maxlength="500" placeholder="https://exemple.com/logo.png"></label>
          <label class="admin-collaboration-wide">Lien (URL)<input id="collaboration-link" type="url" maxlength="500" placeholder="https://exemple.com"></label>
          <label class="admin-collaboration-wide">Description<textarea id="collaboration-description" required maxlength="500" rows="4" placeholder="Présente cette collaboration..."></textarea></label>
        </div>
        <div class="admin-collaboration-actions">
          <button class="admin-btn admin-btn-green" type="submit"><i class="fas fa-floppy-disk"></i> <span id="collaboration-submit-label">Ajouter la carte</span></button>
          <button class="admin-btn" type="button" onclick="resetCollaborationForm()"><i class="fas fa-rotate-left"></i> Réinitialiser</button>
        </div>
      </form>
      <div id="admin-collaborations-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
    <div class="admin-section" id="admin-updates">
      <div class="admin-section-title"><i class="fas fa-bullhorn" style="color:var(--zap)"></i> Spoiler et notes de mise à jour</div>
      <p style="margin:-.5rem 0 1rem;color:var(--text2);font-size:.8rem">Cette annonce s’affiche aux utilisateurs connectés une fois par version. Chaque enregistrement publie aussi la mise à jour sur Discord.</p>
      <form class="admin-collaboration-form" id="admin-update-form" onsubmit="saveUpdateAnnouncement(event)">
        <div class="admin-collaboration-fields">
          <label class="admin-collaboration-wide">Titre du spoiler<input id="update-spoiler-title" maxlength="100" placeholder="Une nouveauté arrive !"></label>
          <label class="admin-collaboration-wide">Texte du spoiler<textarea id="update-spoiler-text" maxlength="1000" rows="3" placeholder="Présente la nouveauté à venir..."></textarea></label>
          <label class="admin-collaboration-wide">Image du spoiler (URL)<input id="update-spoiler-image" type="url" maxlength="1000" placeholder="https://exemple.com/image.png"></label>
          <label class="admin-collaboration-wide">Notes de mise à jour<textarea id="update-release-notes" maxlength="3000" rows="6" placeholder="Décris les nouveautés et corrections..."></textarea></label>
          <label class="admin-collaboration-wide" style="display:flex;align-items:center;flex-direction:row;gap:.5rem"><input id="update-enabled" type="checkbox" style="width:auto"> Afficher l’annonce aux utilisateurs</label>
        </div>
        <div class="admin-collaboration-actions">
          <button class="admin-btn admin-btn-green" type="submit"><i class="fas fa-floppy-disk"></i> Enregistrer et publier sur Discord</button>
        </div>
      </form>
    </div>
    <div class="admin-section" id="admin-recovery-codes">
      <div class="admin-section-title"><i class="fas fa-ticket" style="color:var(--zap)"></i> Codes de récompense</div>
      <p style="margin:-.5rem 0 1rem;color:var(--text2);font-size:.8rem">Chaque code ne peut être utilisé qu’une seule fois. Les éclairs sont immédiats ; une récompense VIP ajoute des jours à la durée VIP restante.</p>
      <form class="admin-collaboration-form" id="admin-recovery-code-form" onsubmit="createRecoveryCode(event)">
        <div class="admin-collaboration-fields">
          <label>Code<input id="recovery-code-value" required maxlength="32" placeholder="Ex. CADEAU2026 ou ZAP-AB12CD34"></label>
          <label>Récompense<select id="recovery-code-type" onchange="updateRecoveryRewardLabel()"><option value="eclairs">Éclairs</option><option value="vip">Jours VIP</option></select></label>
          <label><span id="recovery-code-amount-label">Nombre d’éclairs</span><input id="recovery-code-amount" type="number" required min="1" max="100000" value="100"></label>
        </div>
        <div class="admin-collaboration-actions">
          <button class="admin-btn" type="button" onclick="generateRecoveryCode()"><i class="fas fa-wand-magic-sparkles"></i> Générer un code</button>
          <button class="admin-btn admin-btn-green" type="submit"><i class="fas fa-plus"></i> Créer le code</button>
        </div>
      </form>
      <div id="admin-recovery-codes-list"><div class="loading-spinner"><div class="spinner"></div></div></div>
    </div>
  </div>
</main>`;
  document.body.appendChild(div);
  const permissionsModal = document.createElement('div');
  permissionsModal.id = 'admin-member-permissions-modal';
  permissionsModal.className = 'admin-permissions-modal';
  permissionsModal.innerHTML = `<div class="admin-permissions-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-member-permissions-title">
    <div class="admin-permissions-dialog-head"><h3 id="admin-member-permissions-title">Permissions du membre</h3><button type="button" class="admin-action-icon ghost" aria-label="Fermer" onclick="closeMemberPermissions()"><i class="fas fa-xmark"></i></button></div>
    <p class="admin-permissions-description">« Hériter du rôle » suit les réglages Admin ou Modo. Tu peux aussi accorder ou refuser une rubrique à ce membre uniquement.</p>
    <div id="admin-member-permissions-list"></div>
    <div class="admin-grade-actions"><button class="admin-btn admin-btn-green" type="button" onclick="saveMemberPermissions()"><i class="fas fa-floppy-disk"></i> Enregistrer</button><button class="admin-btn" type="button" onclick="closeMemberPermissions()">Annuler</button></div>
  </div>`;
  div.appendChild(permissionsModal);
}

window.openAdminPanel = async () => {
  renderAdminPanel();
  await loadPermissions();
  if(!_isModo) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  document.getElementById('admin-panel').classList.add('open');
  applyAdminPermissionUI();
  const firstTab = ['dashboard', 'analytics', 'users', 'grades', 'permissions', 'posts', 'moderation', 'ads', 'videos', 'stories', 'rejected', 'reports', 'audit', 'collaborations', 'updates', 'recovery-codes']
    .find(tab => canOpenAdminTab(tab));
  if (!firstTab) {
    showToast('Aucune rubrique administrative ne t’est attribuée.');
    closeAdminPanel();
    return;
  }
  await window.switchAdminTab(firstTab);
};

function adminTabPermission(tab) {
  return tab === 'permissions' ? 'manageAccess' : tab === 'new-members' || tab === 'users' ? 'users'
    : tab === 'rejected' || tab === 'posts' ? 'posts'
    : tab === 'recovery-codes' ? 'recoveryCodes' : tab;
}

function canOpenAdminTab(tab) {
  if (tab === 'users') return window.hasAdminPermission('users')
    || window.hasAdminPermission('manageAccess') || window.hasAdminPermission('eclairs');
  return window.hasAdminPermission(adminTabPermission(tab));
}

function applyAdminPermissionUI() {
  document.querySelectorAll('#admin-panel .admin-sidebar-item[data-tab]').forEach(button => {
    button.style.display = canOpenAdminTab(button.dataset.tab) ? '' : 'none';
  });
}

window.closeAdminPanel = () => {
  const panel = document.getElementById('admin-panel');
  if (panel) panel.classList.remove('open');
  if (window.location.pathname !== '/admin') return;
  if (window.history.state?.zapRoute) {
    window.history.back();
  } else {
    window.history.replaceState(null, '', '/');
    window.restoreCurrentRoute?.();
  }
};

window.switchAdminTab = async tab => {
  if (!canOpenAdminTab(tab)) { showToast('<i class="fas fa-ban"></i> Cette rubrique ne t’est pas autorisée.'); return; }
  document.querySelectorAll('.admin-sidebar-item').forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tab);
  });
  document.querySelectorAll('.admin-section').forEach(el => el.classList.remove('active'));
  document.getElementById('admin-'+tab).classList.add('active');
  const titles = { dashboard:'Dashboard', analytics:'Visibilité', users:'Utilisateurs', 'new-members':'Nouveaux membres', grades:'Grades', permissions:'Permissions', posts:'Zaps', moderation:'Modération', ads:'Publicités', videos:'Vidéos', stories:'Stories', rejected:'Rejetés', reports:'Signalements', audit:'Audit', collaborations:'Collaborations', updates:'Spoiler & mises à jour', 'recovery-codes':'Codes boutique' };
  const titleEl = document.getElementById('admin-content-title');
  if(titleEl) titleEl.textContent = titles[tab] || tab;
  if(tab==='dashboard') await loadAdminDashboard();
  if(tab==='analytics') await loadSiteAnalytics();
  if(tab==='users')      await loadAdminUsers();
  if(tab==='new-members') await loadNewAdminMembers(true);
  if(tab==='grades')     await loadCustomGradesAdmin();
  if(tab==='permissions') await loadAdminPermissionRoles();
  if(tab==='posts')      await loadAdminPosts();
  if(tab==='moderation') await loadAdminModeration();
  if(tab==='ads')        await loadAdminAds();
  if(tab==='videos')      await loadAdminVideos();
  if(tab==='stories')     await loadAdminStories();
  if(tab==='rejected')   await loadAdminRejected();
  if(tab==='reports')    await loadAdminReports();
  if(tab==='audit')      await loadAdminAudit();
  if(tab==='collaborations') await loadAdminCollaborations();
  if(tab==='updates') await loadUpdateAnnouncement();
  if(tab==='recovery-codes') await loadAdminRecoveryCodes();
};

async function loadSiteAnalytics() {
  if (!window.hasAdminPermission('analytics')) return;
  const content = document.getElementById('admin-analytics-content');
  const periodSelect = document.getElementById('admin-analytics-period');
  if (!content || !periodSelect) return;
  content.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

  const days = Number(periodSelect.value);
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - days + 1);
  const startKey = startDate.toISOString().slice(0, 10);
  const endKey = endDate.toISOString().slice(0, 10);
  const queryLimit = 10000;

  try {
    const snapshot = await db.collection('siteAnalyticsVisits')
      .where('dayKey', '>=', startKey)
      .where('dayKey', '<=', endKey)
      .orderBy('dayKey', 'desc')
      .limit(queryLimit)
      .get();
    const byDay = new Map();
    const byRegion = new Map();
    snapshot.forEach(doc => {
      const visit = doc.data();
      byDay.set(visit.dayKey, (byDay.get(visit.dayKey) || 0) + 1);
      byRegion.set(visit.region, (byRegion.get(visit.region) || 0) + 1);
    });

    const visits = snapshot.size;
    const todayVisits = byDay.get(endKey) || 0;
    const maxDay = Math.max(1, ...byDay.values());
    const regionRows = [...byRegion.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    const regionLabels = {
      Africa: 'Afrique',
      Americas: 'Amériques',
      Asia: 'Asie',
      Europe: 'Europe',
      Oceania: 'Océanie',
      Unknown: 'Indéterminée'
    };
    const dailyRows = [];
    for (let date = new Date(startDate); date <= endDate; date.setUTCDate(date.getUTCDate() + 1)) {
      const key = date.toISOString().slice(0, 10);
      const count = byDay.get(key) || 0;
      const label = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
      dailyRows.push(`<div class="admin-analytics-bar-row"><span>${escH(label)}</span><div class="admin-analytics-bar-track"><span style="width:${Math.round(count / maxDay * 100)}%"></span></div><strong>${count}</strong></div>`);
    }

    content.innerHTML = `
      <div class="admin-analytics-stats">
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-eye" style="color:var(--blue)"></i></span><div class="stat-num">${visits.toLocaleString('fr-FR')}</div><div class="stat-label">Visites sur la période</div></div>
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-calendar-day" style="color:var(--zap)"></i></span><div class="stat-num">${todayVisits.toLocaleString('fr-FR')}</div><div class="stat-label">Aujourd’hui</div></div>
        <div class="stat-card"><span class="stat-icon"><i class="fas fa-earth-europe" style="color:var(--green)"></i></span><div class="stat-num">${byRegion.size.toLocaleString('fr-FR')}</div><div class="stat-label">Régions représentées</div></div>
      </div>
      <div class="admin-analytics-panels">
        <section class="admin-analytics-panel"><h3><i class="fas fa-chart-column"></i> Visites quotidiennes</h3>${dailyRows.join('')}</section>
        <section class="admin-analytics-panel"><h3><i class="fas fa-earth-europe"></i> Régions les plus représentées</h3>${regionRows.length
          ? regionRows.map(([region, count]) => `<div class="admin-analytics-region-row"><span>${escH(regionLabels[region] || regionLabels.Unknown)}</span><div class="admin-analytics-bar-track"><span style="width:${Math.round(count / Math.max(1, regionRows[0][1]) * 100)}%"></span></div><strong>${count.toLocaleString('fr-FR')}</strong></div>`).join('')
          : '<p class="admin-analytics-empty">Aucune visite enregistrée sur cette période.</p>'}</section>
      </div>
      ${snapshot.size === queryLimit ? '<p class="admin-analytics-note">Affichage limité aux 10 000 visites les plus récentes de la période.</p>' : ''}
      ${visits === 0 ? '<p class="admin-analytics-empty">Les statistiques apparaîtront après les premières visites consenties.</p>' : ''}`;
  } catch (error) {
    console.error('Site analytics loading error:', error);
    content.innerHTML = '<div class="admin-analytics-error">Impossible de charger les statistiques. Vérifie les règles Firestore puis réessaie.<button class="admin-btn" type="button" onclick="loadSiteAnalytics()"><i class="fas fa-rotate"></i> Réessayer</button></div>';
  }
}
window.loadSiteAnalytics = loadSiteAnalytics;

// ───── NOUVEAUX MEMBRES ─────
let newAdminMembersCursor = null;
let newAdminMembersHasMore = false;
let newAdminMembersLoading = false;
const NEW_ADMIN_MEMBERS_PAGE_SIZE = 50;

async function loadNewAdminMembers(reset = false) {
  if (!window.hasAdminPermission('users')) return;
  const list = document.getElementById('admin-new-members-list');
  const pagination = document.getElementById('admin-new-members-pagination');
  if (!list || !pagination || newAdminMembersLoading) return;
  if (reset) {
    newAdminMembersCursor = null;
    newAdminMembersHasMore = false;
    list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  }
  newAdminMembersLoading = true;
  pagination.innerHTML = '';
  try {
    const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const cutoff = firebase.firestore.Timestamp.fromDate(cutoffDate);
    let docs = [];
    let hasMoreFromFilteredQuery = false;

    try {
      let query = db.collection('users')
        .where('createdAt', '>=', cutoff)
        .orderBy('createdAt', 'desc')
        .limit(NEW_ADMIN_MEMBERS_PAGE_SIZE);
      if (newAdminMembersCursor) query = query.startAfter(newAdminMembersCursor);
      const snapshot = await query.get();
      docs = snapshot.docs;
      hasMoreFromFilteredQuery = snapshot.size === NEW_ADMIN_MEMBERS_PAGE_SIZE;
    } catch (queryError) {
      console.warn('Recent members query failed, using client-side fallback.', queryError);
      const fallbackSnap = await db.collection('users').orderBy('createdAt', 'desc').limit(500).get();
      docs = fallbackSnap.docs.filter(doc => {
        const createdAt = doc.data().createdAt?.toDate?.();
        return !!createdAt && createdAt.getTime() >= cutoffDate.getTime();
      });
      hasMoreFromFilteredQuery = false;
    }

    if (reset) {
      list.innerHTML = '';
    }
    if (reset && !docs.length) {
      list.innerHTML = '<div class="loading-spinner">Aucun nouveau membre cette semaine.</div>';
    } else {
      docs.forEach(doc => {
        const user = doc.data();
        const row = document.createElement('div');
        row.className = 'admin-table-row';
        const initials = (user.displayName || 'M').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
        const avatar = user.photoURL
          ? `<img src="${escH(user.photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`
          : escH(initials);
        const createdAt = user.createdAt?.toDate?.();
        const joinedAt = createdAt
          ? createdAt.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
          : 'Date inconnue';
        row.innerHTML = `<div class="avatar" style="width:36px;height:36px;font-size:.8rem;cursor:pointer;flex-shrink:0" onclick="closeAdminPanel();showProfile('${escH(doc.id)}')">${avatar}</div>
          <div class="admin-user-info" style="flex:1;min-width:0"><div class="admin-user-name">${escH(user.displayName || 'Anonyme')}${user.verified ? verifiedBadge() : ''}${user.teamMember ? teamMemberBadge() : ''}</div><div class="admin-user-handle">@${escH(user.handle || 'user')}</div></div>
          <div style="width:190px;flex-shrink:0;color:var(--text2);font-size:.78rem">${escH(joinedAt)}</div>`;
        list.appendChild(row);
      });
      if (!docs.length) {
        newAdminMembersCursor = null;
      } else {
        newAdminMembersCursor = docs[docs.length - 1] || newAdminMembersCursor;
      }
      newAdminMembersHasMore = hasMoreFromFilteredQuery;
    }
    if (newAdminMembersHasMore) {
      pagination.innerHTML = '<button class="admin-btn" type="button" onclick="loadMoreNewAdminMembers()"><i class="fas fa-chevron-down"></i> Afficher plus</button>';
    }
  } catch (error) {
    console.error('New admin members loading error:', error);
    if (reset) {
      list.innerHTML = '<div class="admin-table-row">Impossible de charger les nouveaux membres.</div>';
      pagination.innerHTML = '<button class="admin-btn" type="button" onclick="loadNewAdminMembers(true)"><i class="fas fa-rotate"></i> Réessayer</button>';
    }
    else showToast('Impossible de charger davantage de membres.');
  } finally {
    newAdminMembersLoading = false;
  }
}

window.loadMoreNewAdminMembers = () => loadNewAdminMembers(false);

// ───── DASHBOARD ─────
async function loadAdminDashboard() {
  if (!window.hasAdminPermission('dashboard')) return;
  try {
    const stripBtn = document.getElementById('admin-strip-emails');
    if(stripBtn) stripBtn.disabled = false;

    const usersSnap = await db.collection('users').get();
    const users = []; usersSnap.forEach(d => users.push(d.data()));
    document.getElementById('stat-users').textContent = users.length;
    document.getElementById('stat-verified').textContent = users.filter(u => u.verified).length;
    document.getElementById('stat-banned').textContent = users.filter(isActiveBan).length;

    const approvedSnap = await db.collection('posts').where('status','==','approved')
      .orderBy('createdAt','desc').limit(5).get();
    document.getElementById('stat-posts').textContent = '...';
    db.collection('posts').where('status','==','approved').get().then(snap => {
      document.getElementById('stat-posts').textContent = snap.size;
    });

    const rc = document.getElementById('admin-recent-posts');
    rc.innerHTML = '';
    approvedSnap.forEach(d => {
      const p = { id: d.id, ...d.data() };
      const el = document.createElement('div'); el.className = 'admin-table-row';
      const label = p.text ? escH(p.text.slice(0,80)) : (p.videoURL ? '[Vidéo]' : '[Image]');
      el.innerHTML = `<div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${label}</div>
        <div style="font-size:.75rem;color:var(--text2)">@${escH(p.authorHandle)} · ${p.createdAt?fmtTime(p.createdAt.toDate()):''}</div>
      </div>
      ${window.hasAdminPermission('posts') ? `<button class="admin-btn admin-btn-red" onclick="adminDeletePost('${p.id}',this,'approved')"><i class="fas fa-trash-can"></i></button>` : ''}`;
      rc.appendChild(el);
    });

    const statP = document.getElementById('stat-pending');
    if (window.hasAdminPermission('moderation')) {
      const pendingSnap = await db.collection('posts').where('status','==','pending').get();
      const pCount = pendingSnap.size;
      updatePendingBadge(pCount);
      if(statP) statP.textContent = pCount;
    } else if (statP) {
      statP.textContent = '—';
    }
  } catch(err){console.error(err);}
}

// ───── USERS ─────
async function loadAdminUsers() {
  if (!window.hasAdminPermission('users') && !window.hasAdminPermission('manageAccess')
    && !window.hasAdminPermission('eclairs')) return;
  const list = document.getElementById('admin-users-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const [usersSnap, adminsSnap, modosSnap] = await Promise.all([
    db.collection('users').orderBy('displayName').limit(100).get(),
    db.collection('admins').get(),
    db.collection('modos').get()
  ]);
  const adminIds = new Set(); adminsSnap.forEach(d => adminIds.add(d.id));
  const modoIds  = new Set(); modosSnap.forEach(d => modoIds.add(d.id));
  allAdminUsers = [];
  usersSnap.forEach(d => allAdminUsers.push({
    id: d.id, ...d.data(),
    _isAdmin: adminIds.has(d.id),
    _isModo:  modoIds.has(d.id)
  }));
  renderAdminUsers(allAdminUsers);
  const c = document.getElementById('admin-users-count');
  if(c) c.textContent = '· ' + allAdminUsers.length + ' affichés';
}

function adminLoginProviderLabel(provider) {
  const labels = {
    password: 'E-mail et mot de passe',
    emailLink: 'Lien par e-mail',
    'google.com': 'Google',
    'github.com': 'GitHub',
    'oidc.discord': 'Discord',
    'facebook.com': 'Facebook',
    phone: 'Téléphone',
    anonymous: 'Anonyme',
    custom: 'Autre service'
  };
  return labels[provider] || (provider ? `Autre (${provider})` : 'Inconnue');
}

function adminLastLoginAtLabel(authTime) {
  if (!Number.isInteger(authTime) || authTime <= 0) return 'Inconnue';
  const date = new Date(authTime * 1000);
  return Number.isNaN(date.getTime()) ? 'Inconnue' : date.toLocaleString('fr-FR');
}

function renderAdminUsers(users) {
  const list = document.getElementById('admin-users-list');
  list.innerHTML = '';
  users.forEach(u => {
    const ini = (u.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const av = u.photoURL ? `<img src="${u.photoURL}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    const row = document.createElement('div');
    const activeBan = isActiveBan(u);
    const banExpiry = activeBan ? getBanExpiryDate(u) : null;
    row.className = 'admin-table-row' + (activeBan ? ' banned-row' : '');
    const gradeOpts = Object.entries(GRADES).map(([k,v]) =>
      `<option value="${k}"${u.grade===k?' selected':''}>${v.label}</option>`).join('');
    const isSelf = u.id === window.currentUser?.uid;
    const banTitle = activeBan ? 'Débannir' : 'Bannir temporairement';
    const banBadge = activeBan
      ? `<span class="banned-badge">${banExpiry ? `Banni jusqu’au ${escH(banExpiry.toLocaleString('fr-FR'))}` : 'Banni définitivement'}</span>`
      : '';
    const gradeControl = window.hasAdminPermission('grades')
      ? `<select class="admin-grade-sel" onchange="adminSetGrade('${u.id}',this.value,'${escH(u.displayName||'')}')">${gradeOpts}</select>`
      : u.teamMember ? '' : gradeBadge(effectiveGrade(u));
    const actions = [
      window.hasAdminPermission('eclairs') ? '<button class="admin-action-icon yellow admin-grant-eclairs" type="button" title="Donner des éclairs"><i class="fas fa-bolt"></i></button>' : '',
      window.hasAdminPermission('users') && !isSelf ? `<button class="admin-action-icon ${u.verified?'red':'blue'}" title="${u.verified?'Retirer vérif':'Vérifier'}" onclick="adminToggleVerify('${u.id}',${!!u.verified})"><i class="fas fa-check"></i></button>` : '',
      window.hasAdminPermission('users') && !isSelf ? `<button class="admin-action-icon ${u.teamMember?'red':'purple'}" title="${u.teamMember?'Retirer équipe ZAP':'Ajouter à l’équipe ZAP'}" onclick="adminToggleTeamMember('${u.id}',${!!u.teamMember})"><i class="fas fa-users"></i></button>` : '',
      window.hasAdminPermission('manageAccess') && !isSelf ? `<button class="admin-action-icon ${u._isAdmin?'red':'purple'}" title="${u._isAdmin?'Retirer Admin':'Admin'}" onclick="adminToggleAdminPerm('${u.id}',${!!u._isAdmin})"><i class="fas fa-fire"></i></button><button class="admin-action-icon ${u._isModo&&!u._isAdmin?'red':'ghost'}" title="${u._isModo&&!u._isAdmin?'Retirer Modo':'Modo'}" onclick="adminToggleModoPerm('${u.id}',${!!u._isModo})"><i class="fas fa-shield-halved"></i></button>` : '',
      window.hasAdminPermission('users') && !isSelf ? `<button class="admin-action-icon ${activeBan?'green':'red'}" title="${banTitle}" onclick="adminToggleBan('${u.id}',${activeBan},'${escH(u.displayName||'')}')"><i class="fas fa-ban"></i></button>` : '',
      window.hasAdminPermission('manageAccess') ? `<button class="admin-action-icon blue" title="Permissions individuelles" onclick="openMemberPermissions('${u.id}')"><i class="fas fa-key"></i></button>` : ''
    ].filter(Boolean).join('');
    row.innerHTML = `
      <div class="avatar" style="width:36px;height:36px;font-size:.8rem;cursor:pointer;flex-shrink:0"
        onclick="closeAdminPanel();showProfile('${u.id}')">${av}</div>
      <div class="admin-user-info">
        <div class="admin-user-name">
          ${escH(u.displayName||'Anonyme')}
          ${u.verified ? verifiedBadge() : ''}
          ${u.teamMember ? teamMemberBadge() : ''}
          ${banBadge}
        </div>
        <div class="admin-user-handle">@${escH(u.handle||'user')}</div>
        <div class="admin-user-login-method">Inscription : ${escH(adminLoginProviderLabel(u.signupProvider))}</div>
        <div class="admin-user-login-method">Dernière connexion : ${escH(adminLoginProviderLabel(u.lastLoginProvider))} · ${escH(adminLastLoginAtLabel(u.lastLoginAt))}</div>
      </div>
      ${gradeControl}
      <div class="admin-actions">
        ${actions}
        <button class="admin-action-icon ghost" title="Voir le profil"
          onclick="closeAdminPanel();showProfile('${u.id}')"><i class="fas fa-eye"></i></button>
      </div>`;
    row.querySelector('.admin-grant-eclairs')?.addEventListener('click', () => {
        window.adminGrantEclairs(u.id, u.displayName || u.handle || 'cet utilisateur');
    });
    list.appendChild(row);
  });
  if(!users.length) list.innerHTML = '<div class="loading-spinner">Aucun résultat</div>';
}

window.filterAdminUsers = () => {
  const q = document.getElementById('user-search').value.toLowerCase();
  const filtered = allAdminUsers.filter(u =>
    (u.displayName||'').toLowerCase().includes(q) || (u.handle||'').toLowerCase().includes(q)
  );
  renderAdminUsers(filtered);
  const c = document.getElementById('admin-users-count');
  if(c) c.textContent = '· ' + filtered.length + ' sur ' + allAdminUsers.length;
};

window.loadAdminPermissionRoles = async () => {
  const list = document.getElementById('admin-role-permissions-list');
  if (!list) return;
  if (!_isAdmin) { showToast('<i class="fas fa-ban"></i> Seuls les administrateurs peuvent modifier les permissions des rôles.'); return; }
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    activeAdminPermissionRoles = Object.entries(GRADES)
      .filter(([roleId, grade]) => grade && (roleId === 'créateur' || /^[a-z0-9_]+$/.test(roleId)))
      .map(([id, grade]) => ({ id, label: grade.label || id }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    if (!activeAdminPermissionRoles.length) throw new Error('Aucun rôle actif.');
    const snapshots = await Promise.all(activeAdminPermissionRoles.map(role =>
      db.collection('adminRoles').doc(role.id).get()
    ));
    permissionRoleDrafts = {};
    activeAdminPermissionRoles.forEach((role, index) => {
      const defaults = getDefaultAdminRolePermissions(role.id);
      permissionRoleDrafts[role.id] = normalizePermissionMap(
        snapshots[index].exists ? snapshots[index].data().permissions : defaults,
        defaults
      );
    });
    if (!activeAdminPermissionRoles.some(role => role.id === editingAdminRole)) {
      editingAdminRole = activeAdminPermissionRoles[0].id;
    }
    renderAdminRolePermissions();
  } catch (error) {
    console.error('Admin role permissions loading error:', error);
    list.innerHTML = '<div class="empty-state"><p>Impossible de charger les permissions des rôles.</p></div>';
  }
};

function normalizePermissionMap(value, fallback) {
  return Object.fromEntries(ADMIN_PERMISSION_KEYS.map(key => [
    key,
    typeof value?.[key] === 'boolean' ? value[key] : fallback[key] === true
  ]));
}

function renderAdminRolePermissions() {
  const list = document.getElementById('admin-role-permissions-list');
  if (!list) return;
  const permissions = permissionRoleDrafts[editingAdminRole] || getDefaultAdminRolePermissions(editingAdminRole);
  const roleSwitch = document.getElementById('admin-permission-role-switch');
  if (roleSwitch) {
    roleSwitch.innerHTML = '';
    activeAdminPermissionRoles.forEach(role => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'admin-btn';
      button.textContent = role.label;
      button.classList.toggle('admin-btn-green', role.id === editingAdminRole);
      button.addEventListener('click', () => selectAdminPermissionRole(role.id));
      roleSwitch.appendChild(button);
    });
  }
  list.innerHTML = ADMIN_PERMISSION_KEYS.map(key => `
    <label class="admin-permission-row">
      <span>${escH(ADMIN_PERMISSION_LABELS[key])}</span>
      <input type="checkbox" data-admin-role-permission="${key}" ${permissions[key] ? 'checked' : ''}>
    </label>`).join('');
  list.querySelectorAll('[data-admin-role-permission]').forEach(input => {
    input.addEventListener('change', () => {
      permissionRoleDrafts[editingAdminRole][input.dataset.adminRolePermission] = input.checked;
    });
  });
}

window.selectAdminPermissionRole = role => {
  if (!_isAdmin || !activeAdminPermissionRoles.some(activeRole => activeRole.id === role)) return;
  editingAdminRole = role;
  renderAdminRolePermissions();
};

window.saveAdminRolePermissions = async () => {
  if (!_isAdmin || !activeAdminPermissionRoles.some(role => role.id === editingAdminRole)
    || !permissionRoleDrafts[editingAdminRole]) {
    showToast('<i class="fas fa-ban"></i> Accès refusé.');
    return;
  }
  try {
    await db.collection('adminRoles').doc(editingAdminRole).set({
      permissions: permissionRoleDrafts[editingAdminRole],
      updatedAt: fv.serverTimestamp(),
      updatedBy: window.currentUser.uid
    });
    showToast(`Permissions du rôle ${escH(GRADES[editingAdminRole]?.label || editingAdminRole)} enregistrées.`);
    await loadPermissions();
    applyAdminPermissionUI();
  } catch (error) {
    console.error('Admin role permissions save error:', error);
    showToast('Impossible d’enregistrer les permissions du rôle.');
  }
};

window.openMemberPermissions = async uid => {
  if (!window.hasAdminPermission('manageAccess')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const modal = document.getElementById('admin-member-permissions-modal');
  const list = document.getElementById('admin-member-permissions-list');
  if (!modal || !list) return;
  editingPermissionMember = allAdminUsers.find(user => user.id === uid) || { id: uid, displayName: uid };
  const memberRole = editingPermissionMember._isAdmin ? 'Admin' : editingPermissionMember._isModo ? 'Modo' : 'Membre';
  document.getElementById('admin-member-permissions-title').textContent =
    `Permissions de ${editingPermissionMember.displayName || editingPermissionMember.handle || uid} · ${memberRole}`;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  modal.classList.add('open');
  try {
    const snap = await db.collection('adminMemberPermissions').doc(uid).get();
    const overrides = snap.exists ? snap.data().permissions || {} : {};
    list.innerHTML = ADMIN_PERMISSION_KEYS.map(key => {
      const current = typeof overrides[key] === 'boolean' ? String(overrides[key]) : 'inherit';
      return `<label class="admin-permission-row"><span>${escH(ADMIN_PERMISSION_LABELS[key])}</span>
        <select data-member-permission="${key}">
          <option value="inherit"${current === 'inherit' ? ' selected' : ''}>Hériter du rôle</option>
          <option value="true"${current === 'true' ? ' selected' : ''}>Autoriser</option>
          <option value="false"${current === 'false' ? ' selected' : ''}>Refuser</option>
        </select></label>`;
    }).join('');
  } catch (error) {
    console.error('Member permissions loading error:', error);
    list.innerHTML = '<div class="empty-state"><p>Impossible de charger les permissions de ce membre.</p></div>';
  }
};

window.closeMemberPermissions = () => {
  document.getElementById('admin-member-permissions-modal')?.classList.remove('open');
  editingPermissionMember = null;
};

window.saveMemberPermissions = async () => {
  if (!window.hasAdminPermission('manageAccess') || !editingPermissionMember) {
    showToast('<i class="fas fa-ban"></i> Accès refusé.');
    return;
  }
  const permissionControls = document.querySelectorAll('#admin-member-permissions-list [data-member-permission]');
  if (permissionControls.length !== ADMIN_PERMISSION_KEYS.length) {
    showToast('Les permissions du membre ne sont pas chargées.');
    return;
  }
  const uid = editingPermissionMember.id;
  const permissions = {};
  permissionControls.forEach(select => {
    if (select.value !== 'inherit') permissions[select.dataset.memberPermission] = select.value === 'true';
  });
  try {
    const ref = db.collection('adminMemberPermissions').doc(uid);
    if (Object.keys(permissions).length) {
      await ref.set({ permissions, updatedAt: fv.serverTimestamp(), updatedBy: window.currentUser.uid });
    } else {
      await ref.delete();
    }
    if (window.hasAdminPermission('audit')) await logAudit('member_permissions_update', uid);
    showToast('Permissions individuelles enregistrées.');
    if (uid === window.currentUser.uid) {
      await loadPermissions();
      applyAdminPermissionUI();
    }
    closeMemberPermissions();
  } catch (error) {
    console.error('Member permissions save error:', error);
    showToast('Impossible d’enregistrer les permissions de ce membre.');
  }
};

// ───── GRADES PERSONNALISÉS ─────
let customGradePreviewObjectUrl = '';

function getCustomGradeFormData() {
  const id = document.getElementById('custom-grade-id').value.trim().toLowerCase();
  const label = document.getElementById('custom-grade-label').value.trim();
  const icon = document.getElementById('custom-grade-icon').value.trim().toLowerCase() || 'fa-star';
  const imageUrl = document.getElementById('custom-grade-image-url').value.trim();
  const textColor = document.getElementById('custom-grade-text').value;
  const backgroundColor = document.getElementById('custom-grade-background').value;
  const borderColor = document.getElementById('custom-grade-border').value;
  const animation = document.getElementById('custom-grade-animation').value;
  if (!/^[a-z0-9_]{2,24}$/.test(id)) throw new Error('L’identifiant doit contenir 2 à 24 caractères : lettres minuscules, chiffres ou _.');
  if (!/^fa-[a-z0-9-]{2,30}$/.test(icon)) throw new Error('L’icône doit être une classe Font Awesome comme fa-star.');
  if (imageUrl && !isTrustedGradeImageUrl(imageUrl)) throw new Error('L’image du badge doit provenir de Cloudinary.');
  if (!/^#[0-9a-f]{6}$/i.test(textColor) || !/^#[0-9a-f]{6}$/i.test(backgroundColor) || !/^#[0-9a-f]{6}$/i.test(borderColor)) throw new Error('Les couleurs sont invalides.');
  if (animation !== 'none') throw new Error('Les animations lumineuses des grades sont désactivées.');
  return { id, label, icon, imageUrl, textColor, backgroundColor, borderColor, animation };
}

window.previewCustomGrade = () => {
  const preview = document.getElementById('custom-grade-preview');
  if (!preview) return;
  const label = document.getElementById('custom-grade-label').value.trim() || 'Nouveau grade';
  const icon = document.getElementById('custom-grade-icon').value.trim().toLowerCase() || 'fa-star';
  const imageUrl = customGradePreviewObjectUrl || document.getElementById('custom-grade-image-url').value.trim();
  preview.className = 'grade grade-custom-preview';
  preview.style.setProperty('--grade-text', document.getElementById('custom-grade-text').value);
  preview.style.setProperty('--grade-bg', document.getElementById('custom-grade-background').value);
  preview.style.setProperty('--grade-border', document.getElementById('custom-grade-border').value);
  const iconHTML = customGradePreviewObjectUrl
    ? `<img class="grade-badge-image" src="${escH(imageUrl)}" alt="" draggable="false">`
    : customGradeIconHTML({ icon: /^fa-[a-z0-9-]+$/.test(icon) ? icon : 'fa-star', imageUrl });
  preview.innerHTML = `${iconHTML} ${escH(label)}`;
};

window.handleCustomGradeImageSelection = event => {
  const input = event.target;
  const file = input.files?.[0];
  if (customGradePreviewObjectUrl) URL.revokeObjectURL(customGradePreviewObjectUrl);
  customGradePreviewObjectUrl = '';
  if (!file) { previewCustomGrade(); return; }
  if (!file.type.startsWith('image/')) {
    input.value = '';
    document.getElementById('custom-grade-image-status').textContent = 'PNG, JPG, GIF ou WebP — 10 Mo maximum.';
    showToast('Le fichier du badge doit être une image.');
    previewCustomGrade();
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    input.value = '';
    document.getElementById('custom-grade-image-status').textContent = 'PNG, JPG, GIF ou WebP — 10 Mo maximum.';
    showToast('L’image du badge ne doit pas dépasser 10 Mo.');
    previewCustomGrade();
    return;
  }
  customGradePreviewObjectUrl = URL.createObjectURL(file);
  document.getElementById('custom-grade-image-status').textContent = `${file.name} — envoyée à l’enregistrement.`;
  previewCustomGrade();
};

window.clearCustomGradeImage = () => {
  document.getElementById('custom-grade-image').value = '';
  document.getElementById('custom-grade-image-url').value = '';
  if (customGradePreviewObjectUrl) URL.revokeObjectURL(customGradePreviewObjectUrl);
  customGradePreviewObjectUrl = '';
  document.getElementById('custom-grade-image-status').textContent = 'PNG, JPG, GIF ou WebP — 10 Mo maximum.';
  previewCustomGrade();
};

window.resetCustomGradeForm = () => {
  document.getElementById('admin-grade-form')?.reset();
  document.getElementById('custom-grade-original-id').value = '';
  document.getElementById('custom-grade-id').disabled = false;
  document.getElementById('custom-grade-submit-label').textContent = 'Créer le grade';
  if (customGradePreviewObjectUrl) URL.revokeObjectURL(customGradePreviewObjectUrl);
  customGradePreviewObjectUrl = '';
  document.getElementById('custom-grade-image-url').value = '';
  document.getElementById('custom-grade-image-status').textContent = 'PNG, JPG, GIF ou WebP — 10 Mo maximum.';
  previewCustomGrade();
};

window.saveCustomGrade = async event => {
  event.preventDefault();
  if (!window.hasAdminPermission('grades')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  if (submitButton.disabled) return;
  submitButton.disabled = true;
  try {
    const data = getCustomGradeFormData();
    const imageFile = document.getElementById('custom-grade-image').files?.[0];
    if (imageFile) {
      if (!imageFile.type.startsWith('image/')) throw new Error('Le fichier du badge doit être une image.');
      if (imageFile.size > 10 * 1024 * 1024) throw new Error('L’image du badge ne doit pas dépasser 10 Mo.');
      data.imageUrl = await uploadCloud(imageFile, 'zap/grades', 'image');
    }
    const originalId = document.getElementById('custom-grade-original-id').value;
    if (!originalId && (GRADES[data.id] && !GRADES[data.id].custom)) throw new Error('Cet identifiant est réservé à un grade système.');
    const ref = db.collection('grades').doc(data.id);
    await ref.set({ ...data, updatedAt: fv.serverTimestamp(), updatedBy: window.currentUser.uid }, { merge: true });
    if (originalId && originalId !== data.id) await db.collection('grades').doc(originalId).delete();
    await loadCustomGrades();
    await loadCustomGradesAdmin();
    if (document.getElementById('admin-users-list')) renderAdminUsers(allAdminUsers);
    resetCustomGradeForm();
    showToast(`<i class="fas fa-award"></i> Grade « ${escH(data.label)} » enregistré.`);
    logAudit(originalId ? 'grade_custom_update' : 'grade_custom_create', data.id);
  } catch (error) {
    console.error('Custom grade save error:', error);
    showToast(`<i class="fas fa-ban"></i> ${escH(error.message)}`);
  } finally {
    submitButton.disabled = false;
  }
};

async function loadCustomGradesAdmin() {
  const list = document.getElementById('admin-grades-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const snap = await db.collection('grades').orderBy('label').get();
  list.innerHTML = '';
  if (snap.empty) { list.innerHTML = '<div class="empty-state"><p>Aucun grade personnalisé.</p></div>'; return; }
  snap.forEach(doc => {
    const grade = doc.data();
    const row = document.createElement('div'); row.className = 'admin-custom-grade-row';
    row.innerHTML = `<span class="grade" style="--grade-text:${escH(grade.textColor || '#fff')};--grade-bg:${escH(grade.backgroundColor || '#2b333b')};--grade-border:${escH(grade.borderColor || '#56616c')}">${customGradeIconHTML(grade)} ${escH(grade.label || doc.id)}</span><code>${escH(doc.id)}</code><span class="admin-custom-grade-meta">Statique</span><div class="admin-actions"><button class="admin-action-icon blue" title="Modifier" onclick="editCustomGrade('${escH(doc.id)}')"><i class="fas fa-pen"></i></button><button class="admin-action-icon red" title="Supprimer" onclick="deleteCustomGrade('${escH(doc.id)}','${escH(grade.label || doc.id)}')"><i class="fas fa-trash-can"></i></button></div>`;
    list.appendChild(row);
  });
}

window.editCustomGrade = async id => {
  if (!window.hasAdminPermission('grades')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const snap = await db.collection('grades').doc(id).get();
  if (!snap.exists) return;
  const grade = snap.data();
  document.getElementById('custom-grade-original-id').value = id;
  document.getElementById('custom-grade-id').value = id;
  document.getElementById('custom-grade-id').disabled = true;
  document.getElementById('custom-grade-label').value = grade.label || '';
  document.getElementById('custom-grade-icon').value = grade.icon || 'fa-star';
  document.getElementById('custom-grade-image').value = '';
  if (customGradePreviewObjectUrl) URL.revokeObjectURL(customGradePreviewObjectUrl);
  customGradePreviewObjectUrl = '';
  if (grade.imageUrl && !isTrustedGradeImageUrl(grade.imageUrl)) {
    console.error(`Rejected untrusted custom grade image URL for ${id}`);
  }
  document.getElementById('custom-grade-image-url').value = isTrustedGradeImageUrl(grade.imageUrl) ? grade.imageUrl : '';
  document.getElementById('custom-grade-image-status').textContent = isTrustedGradeImageUrl(grade.imageUrl)
    ? 'Image actuelle chargée. Choisis un fichier pour la remplacer.'
    : 'PNG, JPG, GIF ou WebP — 10 Mo maximum.';
  document.getElementById('custom-grade-text').value = grade.textColor || '#FFFFFF';
  document.getElementById('custom-grade-background').value = grade.backgroundColor || '#2B333B';
  document.getElementById('custom-grade-border').value = grade.borderColor || '#56616C';
  document.getElementById('custom-grade-animation').value = 'none';
  document.getElementById('custom-grade-submit-label').textContent = 'Enregistrer les changements';
  previewCustomGrade();
  document.getElementById('admin-grade-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.deleteCustomGrade = async (id, label) => {
  if (!window.hasAdminPermission('grades')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (!await showConfirm(`Supprimer le grade personnalisé <strong>${escH(label)}</strong> ? Les utilisateurs concernés repasseront en grade Zappeur.`)) return;
  try {
    await db.collection('grades').doc(id).delete();
    delete GRADES[id];
    await loadCustomGradesAdmin();
    if (document.getElementById('admin-users-list')) renderAdminUsers(allAdminUsers);
    showToast('<i class="fas fa-trash-can"></i> Grade supprimé.');
    logAudit('grade_custom_delete', id);
  } catch (error) { showToast('<i class="fas fa-ban"></i> Erreur : ' + error.message); }
};

// ───── GESTION DES STORIES ─────
async function loadAdminStories() {
  if (!window.hasAdminPermission('stories')) return;
  const list = document.getElementById('admin-stories-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('stories').limit(100).get();
    const stories = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    list.innerHTML = '';
    if (!stories.length) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-play"></i></div><p>Aucune story à gérer.</p></div>';
      return;
    }
    stories.forEach(story => list.appendChild(buildAdminStoryCard(story)));
  } catch (error) {
    console.error('Admin stories loading error:', error);
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Impossible de charger les stories.</p></div>';
  }
}

function buildAdminStoryCard(story) {
  const card = document.createElement('article');
  card.className = 'admin-story-card';
  card.id = 'admin-story-' + story.id;
  const created = story.createdAt?.toDate ? fmtTime(story.createdAt.toDate()) : 'date inconnue';
  const expires = story.expiresAt?.toDate ? story.expiresAt.toDate().toLocaleString('fr-FR') : 'inconnue';
  const media = story.mediaType === 'text'
    ? `<div class="admin-story-text">${escH(story.text || '')}</div>`
    : story.mediaType === 'video'
      ? `<video src="${escH(story.mediaUrl)}" controls playsinline preload="metadata"></video>`
      : `<img src="${escH(story.mediaUrl)}" alt="Story de ${escH(story.authorName || 'Anonyme')}" loading="lazy">`;
  const text = story.text && story.mediaType !== 'text'
    ? `<div class="admin-story-text-content">${escH(story.text)}</div>`
    : '';
  card.innerHTML = `
    <div class="admin-story-media">${media}</div>
    <div class="admin-story-content">
      <div class="admin-story-author"><i class="fas fa-user"></i> ${escH(story.authorName || 'Anonyme')}</div>
      ${text}
      <div class="admin-story-meta">Publiée ${escH(created)} · Expire le ${escH(expires)}</div>
      <div class="admin-story-meta"><i class="fas fa-eye"></i> ${(story.viewers || []).length} vue(s) · ${story.mediaType === 'video' ? 'Vidéo' : story.mediaType === 'text' ? 'Texte' : 'Image'}</div>
      <button class="admin-btn admin-btn-red" type="button" onclick="deleteAdminStory('${story.id}')"><i class="fas fa-trash-can"></i> Supprimer la story</button>
    </div>`;
  return card;
}

window.deleteAdminStory = async storyId => {
  if (!window.hasAdminPermission('stories')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (!await showConfirm('Supprimer définitivement cette story ? Cette action est irréversible.')) return;
  try {
    await db.collection('stories').doc(storyId).delete();
    document.getElementById('admin-story-' + storyId)?.remove();
    const list = document.getElementById('admin-stories-list');
    if (list && !list.querySelector('.admin-story-card')) list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucune story à gérer.</p></div>';
    showToast('<i class="fas fa-trash-can"></i> Story supprimée.');
    logAudit('story_delete', storyId);
  } catch (error) { showToast('<i class="fas fa-ban"></i> Impossible de supprimer cette story.'); }
};

// ───── POSTS ─────
let allAdminPosts = [];

async function loadAdminPosts() {
  if (!window.hasAdminPermission('posts')) return;
  const list = document.getElementById('admin-posts-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const snap = await db.collection('posts').orderBy('createdAt','desc').limit(50).get();
  allAdminPosts = [];
  snap.forEach(d => allAdminPosts.push({id:d.id,...d.data()}));
  renderAdminPosts(allAdminPosts);
}

function renderAdminPosts(posts) {
  const list = document.getElementById('admin-posts-list');
  const count = document.getElementById('admin-posts-count');
  count.textContent = posts.length + ' résultat' + (posts.length>1?'s':'');
  list.innerHTML = '';
  const table = document.createElement('div'); table.className = 'admin-table';
  posts.forEach(p => {
    const row = document.createElement('div'); row.className = 'admin-table-row'; row.id = 'admin-post-'+p.id;
    const label = p.text ? escH(p.text.slice(0,80)) : (p.videoURL ? '[Vidéo]' : '[Image]');
    const statusBadge = p.status === 'pending' ? '<span class="mod-badge" style="margin-left:.4rem">En attente</span>' :
                        p.status === 'rejected' ? '<span class="mod-badge rejected" style="margin-left:.4rem">Rejeté</span>' : '';
    row.innerHTML = `<div style="flex:1;min-width:0">
      <div style="font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">${label}${statusBadge}</div>
      <div style="font-size:.75rem;color:var(--text2)">@${escH(p.authorHandle)} · <i class="fas fa-heart"></i>${(p.likes||[]).length} · <i class="fas fa-comment"></i>${p.commentCount||0} · ${p.createdAt?fmtTime(p.createdAt.toDate()):''}</div>
    </div>
    <button class="admin-btn admin-btn-red" onclick="adminDeletePost('${p.id}',this,'${p.status}')"><i class="fas fa-trash-can"></i></button>`;
    table.appendChild(row);
  });
  list.appendChild(table);
  if(!posts.length) list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-bolt"></i></div><p>Aucun Zap.</p></div>';
}

window.filterAdminPosts = () => {
  const q = document.getElementById('admin-posts-search').value.toLowerCase();
  if(!q.trim()) { renderAdminPosts(allAdminPosts); return; }
  const filtered = allAdminPosts.filter(p =>
    (p.text||'').toLowerCase().includes(q) || (p.authorHandle||'').toLowerCase().includes(q) || (p.authorName||'').toLowerCase().includes(q)
  );
  renderAdminPosts(filtered);
};

// ───── ACTIONS ─────
window.adminSetGrade = async (uid, grade, name) => {
  if(!window.hasAdminPermission('grades')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  if(!await showConfirm(`Changer le grade de ${escH(name||'cet utilisateur')} en <strong>${GRADES[grade]?.label||grade}</strong> ?`)){
    if(document.getElementById('admin-panel').classList.contains('open')) loadAdminUsers();
    return;
  }
  let postsLoaded = false;
  let postsCount = 0;
  let postsUpdated = 0;
  let postsSynced = false;
  let commentsUpdated = 0;
  let commentsSynced = false;
  try {
    const userRef = db.collection('users').doc(uid);
    const userSnapshot = await userRef.get();
    if(!userSnapshot.exists) throw new Error('Profil utilisateur introuvable.');
    const gradeToDisplay = effectiveGrade({...userSnapshot.data(), grade});
    const posts = await db.collection('posts').get();
    postsLoaded = true;
    const userPosts = posts.docs.filter(post =>
      post.data().authorId === uid && post.data().authorGrade !== gradeToDisplay
    );
    postsCount = userPosts.length;
    for (let offset = 0; offset < userPosts.length; offset += 500) {
      const batch = db.batch();
      const postBatch = userPosts.slice(offset, offset + 500);
      postBatch.forEach(post => {
        batch.update(post.ref, { authorGrade: gradeToDisplay });
      });
      await batch.commit();
      postsUpdated += postBatch.length;
    }
    postsSynced = true;
    for (let offset = 0; offset < posts.docs.length; offset += 20) {
      const commentSnapshots = await Promise.all(posts.docs.slice(offset, offset + 20).map(post =>
        post.ref.collection('comments').where('authorId', '==', uid).get()
      ));
      const comments = commentSnapshots.flatMap(snapshot => snapshot.docs)
        .filter(comment => comment.data().authorGrade !== gradeToDisplay);
      for (let commentOffset = 0; commentOffset < comments.length; commentOffset += 500) {
        const batch = db.batch();
        const commentBatch = comments.slice(commentOffset, commentOffset + 500);
        commentBatch.forEach(comment => {
          batch.update(comment.ref, { authorGrade: gradeToDisplay });
        });
        await batch.commit();
        commentsUpdated += commentBatch.length;
      }
    }
    commentsSynced = true;
    await userRef.update({grade});
    showToast(`${GRADES[gradeToDisplay]?.icon} Grade mis à jour sur ${postsUpdated} ancien${postsUpdated > 1 ? 's' : ''} post${postsUpdated > 1 ? 's' : ''} et ${commentsUpdated} commentaire${commentsUpdated > 1 ? 's' : ''}.`);
    logAudit('grade_change', `${name||uid} → ${GRADES[grade]?.label||grade}`);
    if(viewingUserId===uid) showProfile(uid);
  } catch(e){
    console.error('Grade update error:', e);
    const detail = escH(e.code || e.message || 'erreur inconnue');
    let message = `Impossible de synchroniser les anciens posts (${detail}). Le grade du profil n’a pas été modifié. Vérifie les règles Firestore et leur déploiement.`;
    if (postsLoaded && postsUpdated < postsCount) {
      message = `Synchronisation interrompue après ${postsUpdated} sur ${postsCount} posts (${detail}). Le grade du profil n’a pas été modifié. Réessaie après avoir vérifié les règles Firestore.`;
    } else if (postsSynced && !commentsSynced) {
      message = `Les posts sont synchronisés, mais la synchronisation des commentaires a échoué après ${commentsUpdated} commentaire${commentsUpdated > 1 ? 's' : ''} (${detail}). Le grade du profil n’a pas été modifié. Vérifie les règles Firestore et leur déploiement.`;
    } else if (postsSynced) {
      message = `Les posts et commentaires sont synchronisés, mais le grade du profil n’a pas pu être enregistré (${detail}).`;
    }
    showToast('<i class="fas fa-triangle-exclamation"></i> '+message);
    loadAdminUsers();
  }
};

window.adminGrantEclairs = async (uid, name) => {
  if (!window.hasAdminPermission('eclairs')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const input = prompt(`Combien d’éclairs donner à ${name || 'cet utilisateur'} ?`, '100');
  if (input === null) return;
  const amount = Number(input.trim());
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 9999999) {
    showToast('Saisis un nombre entier entre 1 et 9 999 999.');
    return;
  }
  if (!await showConfirm(`Ajouter ${amount.toLocaleString('fr-FR')} éclairs au compte de <strong>${escH(name || uid)}</strong> ?`)) return;
  try {
    await db.runTransaction(async transaction => {
      const userRef = db.collection('users').doc(uid);
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists) throw new Error('Utilisateur introuvable.');
      const balance = userSnap.data().eclairs ?? 0;
      if (!Number.isSafeInteger(balance) || balance < 0 || balance + amount > Number.MAX_SAFE_INTEGER) {
        throw new Error('Le solde actuel est invalide ou trop élevé pour recevoir ces éclairs.');
      }
      transaction.update(userRef, { eclairs: balance + amount });
    });
    await logAudit('eclairs_grant', `${name || uid} : +${amount} éclairs`);
    showToast(`<i class="fas fa-bolt"></i> ${amount.toLocaleString('fr-FR')} éclairs ajoutés à ${escH(name || 'ce membre')}.`);
  } catch (error) {
    console.error('Admin eclairs grant error:', error);
    showToast(`Impossible d’ajouter les éclairs : ${escH(error.message || 'erreur inconnue')}`);
  }
};

window.adminToggleVerify = async (uid, isVerified) => {
  if(!window.hasAdminPermission('users')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  try {
    await db.collection('users').doc(uid).update({verified:!isVerified});
    showToast(!isVerified?'<i class="fas fa-check"></i> Compte vérifié !':'Vérification retirée.');
    logAudit(!isVerified?'verify_add':'verify_remove', uid);
    if(viewingUserId===uid) showProfile(uid);
    if(document.getElementById('admin-panel').classList.contains('open')) loadAdminUsers();
  } catch(e){showToast('<i class="fas fa-ban"></i> Erreur : '+e.message);}
};

window.adminToggleTeamMember = async (uid, isTeamMember) => {
  if(!window.hasAdminPermission('users')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  try {
    await db.collection('users').doc(uid).update({teamMember:!isTeamMember});
    showToast(!isTeamMember?'<i class="fas fa-users"></i> Membre ajouté à l’équipe ZAP.':'Rôle équipe ZAP retiré.');
    logAudit(!isTeamMember?'team_member_add':'team_member_remove', uid);
    if(viewingUserId===uid) showProfile(uid);
    if(document.getElementById('admin-panel').classList.contains('open')) loadAdminUsers();
  } catch(error) {
    console.error('Team member role update error:', error);
    showToast('Impossible de modifier le rôle équipe ZAP.');
  }
};

window.adminToggleAdminPerm = async (uid, hasAdmin) => {
  if(!window.hasAdminPermission('manageAccess')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  if(uid===window.currentUser.uid){showToast('Vous ne pouvez pas modifier vos propres perms.');return;}
  if(!await showConfirm((hasAdmin?'Retirer':'Donner')+' les droits Admin à cet utilisateur ?')) return;
  try {
    if(hasAdmin){await db.collection('admins').doc(uid).delete();showToast('<i class="fas fa-fire"></i> Droits Admin retirés.');logAudit('admin_perm_remove', uid);}
    else {await db.collection('admins').doc(uid).set({grantedBy:window.currentUser.uid,grantedAt:fv.serverTimestamp()});showToast('<i class="fas fa-fire"></i> Droits Admin accordés !');logAudit('admin_perm_grant', uid);}
    await loadAdminUsers();
  } catch(err){showToast('Erreur : '+err.message);}
};

window.adminToggleModoPerm = async (uid, hasModo) => {
  if(!window.hasAdminPermission('manageAccess')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  if(uid===window.currentUser.uid){showToast('Vous ne pouvez pas modifier vos propres perms.');return;}
  if(!await showConfirm((hasModo?'Retirer':'Donner')+' les droits Modérateur à cet utilisateur ?')) return;
  try {
    if(hasModo){await db.collection('modos').doc(uid).delete();showToast('<i class="fas fa-shield-halved"></i> Droits Modo retirés.');logAudit('modo_perm_remove', uid);}
    else {await db.collection('modos').doc(uid).set({grantedBy:window.currentUser.uid,grantedAt:fv.serverTimestamp()});showToast('<i class="fas fa-shield-halved"></i> Droits Modo accordés !');logAudit('modo_perm_grant', uid);}
    await loadAdminUsers();
  } catch(err){showToast('Erreur : '+err.message);}
};

window.adminToggleBan = async (uid, isBanned, name) => {
  if(!window.hasAdminPermission('users')){showToast('<i class="fas fa-ban"></i> Accès refusé.');return;}
  if(uid===window.currentUser.uid){showToast("Vous ne pouvez pas vous bannir vous-même.");return;}
  let bannedUntil = null;
  let banDurationLabel = '';
  if (!isBanned) {
    const duration = prompt('Durée du bannissement : 1h, 24h, 7j, 30j ou permanent.', '24h');
    if (duration === null) return;
    const durations = { '1h': 60 * 60 * 1000, '24h': 24 * 60 * 60 * 1000, '7j': 7 * 24 * 60 * 60 * 1000, '30j': 30 * 24 * 60 * 60 * 1000, permanent: null };
    const selectedDuration = duration.trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(durations, selectedDuration)) {
      showToast('Durée invalide. Choisis 1h, 24h, 7j, 30j ou permanent.');
      return;
    }
    const durationMs = durations[selectedDuration];
    bannedUntil = durationMs === null ? null : new Date(Date.now() + durationMs);
    banDurationLabel = durationMs === null ? 'définitivement' : `pendant ${selectedDuration}`;
  }
  const action = isBanned ? 'débannir' : 'bannir';
  if(!await showConfirm(`Voulez-vous vraiment ${action} <strong>${escH(name||'cet utilisateur')}</strong>${isBanned ? '' : ` ${banDurationLabel}`} ?`)) return;
  try {
    await db.collection('users').doc(uid).update({
      banned: !isBanned,
      bannedUntil: isBanned ? null : bannedUntil
    });
    showToast(!isBanned?'<i class="fas fa-ban"></i> Bannissement appliqué.':'<i class="fas fa-circle-check"></i> Utilisateur débanni.');
    logAudit(!isBanned?'ban':'unban', `${name||uid}${isBanned ? '' : ` · ${banDurationLabel}${bannedUntil ? ` jusqu’au ${bannedUntil.toLocaleString('fr-FR')}` : ''}`}`);
    await loadAdminUsers();
  } catch(e){showToast('<i class="fas fa-ban"></i> Erreur : '+e.message);}
};

window.adminDeletePost = async (postId, btn, status) => {
  const canDelete = window.hasAdminPermission('posts') || window.hasAdminPermission('moderation') || window.hasAdminPermission('reports');
  if (!canDelete) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if(!await showConfirm('Supprimer ce Zap définitivement ?')) return;
  try {
    await db.collection('posts').doc(postId).delete();
    const row = document.getElementById('admin-post-'+postId);
    if(row) row.remove();
    document.getElementById('mod-'+postId)?.remove();
    document.getElementById('rejected-'+postId)?.remove();
    showToast('Zap supprimé par admin.');
    if(status === 'approved'){
      const sEl = document.getElementById('stat-posts');
      if(sEl) sEl.textContent = Math.max(0, parseInt(sEl.textContent||'0')-1);
    }
    logAudit('post_delete', `Post ${postId} (${status})`);
  } catch(e){showToast('<i class="fas fa-ban"></i> Erreur : '+e.message);}
};

// ───── PUBLICITÉS ─────
async function loadAdminAds() {
  if (!window.hasAdminPermission('ads')) return;
  const list = document.getElementById('admin-ads-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const snap = await db.collection('posts').where('isAdvertisement', '==', true).get();
  const ads = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    .filter(ad => ad.status === 'pending')
    .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  const badge = document.getElementById('pending-ads-badge');
  if (badge) { badge.textContent = ads.length; badge.style.display = ads.length ? 'inline' : 'none'; }
  list.innerHTML = '';
  if (!ads.length) { list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucune publicité en attente.</p></div>'; return; }
  ads.forEach(ad => {
    const card = document.createElement('div'); card.className = 'mod-card'; card.id = 'mod-ad-' + ad.id;
    card.innerHTML = `<div class="mod-card-head"><div class="avatar" style="width:34px;height:34px;font-size:.75rem"><i class="fas fa-bullhorn"></i></div><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:.85rem">${escH(ad.adBrand || 'Annonce')}</div><div style="font-size:.75rem;color:var(--text2)">Proposée par @${escH(ad.authorHandle || 'user')} · ${ad.createdAt?.toDate ? fmtTime(ad.createdAt.toDate()) : ''}</div></div><span class="mod-badge"><i class="fas fa-hourglass-half"></i> En attente</span></div><div class="ad-admin-preview"><strong>${escH(ad.adTitle || '')}</strong><p>${escH(ad.adDescription || '')}</p><a href="${escH(ad.adLink || '#')}" target="_blank" rel="noopener noreferrer">${escH(ad.adLink || '')}</a>${ad.adImageURL ? `<img src="${escH(ad.adImageURL)}" alt="Visuel proposé"/>` : ''}<div class="ad-admin-contact"><i class="fas fa-envelope"></i> ${escH(ad.adContactEmail || 'Email non renseigné')}</div></div><div class="mod-card-actions"><button class="admin-btn admin-btn-green" onclick="approveAd('${ad.id}')"><i class="fas fa-circle-check"></i> Approuver</button><button class="admin-btn admin-btn-red" onclick="rejectAd('${ad.id}')"><i class="fas fa-trash-can"></i> Rejeter</button></div>`;
    list.appendChild(card);
  });
}

window.approveAd = async adId => {
  if (!window.hasAdminPermission('ads')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  await approvePost(adId);
  document.getElementById('mod-ad-' + adId)?.remove();
  loadAdminAds();
};
window.rejectAd = async adId => {
  if (!window.hasAdminPermission('ads')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (await rejectPost(adId)) {
    document.getElementById('mod-ad-' + adId)?.remove();
    loadAdminAds();
  }
};

// ───── MODÉRATION ─────
async function loadAdminModeration() {
  if (!window.hasAdminPermission('moderation')) return;
  const list = document.getElementById('admin-moderation-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const snap = await db.collection('posts').where('status','==','pending')
    .orderBy('createdAt','asc').limit(50).get();
  const posts = []; snap.forEach(d => { if (!d.data().isAdvertisement) posts.push({id:d.id,...d.data()}); });
    updatePendingBadge(posts.length);
  document.getElementById('stat-pending').textContent = posts.length;
  list.innerHTML = '';
  if(!posts.length){
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap en attente !</p></div>';
    return;
  }
  posts.forEach(p => {
    const div = document.createElement('div');
    div.className = 'mod-card'; div.id = 'mod-'+p.id;
    const ini = (p.authorName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const av = p.authorPhoto ? `<img src="${p.authorPhoto}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    div.innerHTML = `
      <div class="mod-card-head">
        <div class="avatar" style="width:34px;height:34px;font-size:.75rem">${av}</div>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.85rem">${escH(p.authorName||'Anonyme')} ${identityBadgesHTML(p)}</div>
          <div style="font-size:.75rem;color:var(--text2)">@${escH(p.authorHandle||'user')} · ${p.createdAt?fmtTime(p.createdAt.toDate()):''}</div>
        </div>
        <span class="mod-badge"><i class="fas fa-hourglass-half"></i> En attente</span>
      </div>
      ${p.text ? `<div class="mod-card-body">${renderText(p.text,{allowMentions:p.authorVerified === true})}</div>` : ''}
      ${p.imageURL ? `<img src="${p.imageURL}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;cursor:pointer;margin-bottom:.75rem" onclick="openLightbox('${p.imageURL}')"/>` : ''}
      ${p.videoURL ? `<video controls preload="metadata" playsinline style="width:100%;max-height:200px;border-radius:10px;margin-bottom:.75rem;background:#000"><source src="${p.videoURL}" type="video/mp4"></video>` : ''}
      <div class="mod-card-actions">
        <button class="admin-btn admin-btn-green" onclick="approvePost('${p.id}')"><i class="fas fa-circle-check"></i> Approuver</button>
        <button class="admin-btn admin-btn-red" onclick="rejectPost('${p.id}')"><i class="fas fa-trash-can"></i> Rejeter</button>
      </div>`;
    list.appendChild(div);
  });
}

// Badge — si count >=0 : set direct ; si count <0 : delta
function updatePendingBadge(count) {
  const badge = document.getElementById('pending-badge');
  if(!badge) return;
  const cur = parseInt(badge.textContent||'0');
  const n = count >= 0 ? count : Math.max(0, cur + count);
  badge.textContent = n;
  badge.style.display = n > 0 ? 'inline' : 'none';
}

function getPostMentionRecipients(post) {
  const allowedViewerIds = Array.isArray(post.allowedViewerIds) ? post.allowedViewerIds : [];
  return [...new Set((Array.isArray(post.mentionedUserIds) ? post.mentionedUserIds : [])
    .filter(uid => typeof uid === 'string' && uid && uid.length <= 128 && !uid.includes('/')
      && uid !== post.authorId && (post.audience !== 'circle' || allowedViewerIds.includes(uid))))];
}

function addPostMentionNotifications(batch, postId, post) {
  if (post.mentionNotificationsSent === true) return 0;
  const mentionedUserIds = getPostMentionRecipients(post);
  mentionedUserIds.forEach(uid => {
    const notificationRef = db.collection('users').doc(uid).collection('notifications').doc(`mention_${postId}`);
    batch.set(notificationRef, {
      type: 'mention',
      actorId: post.authorId,
      actorName: String(post.authorName || 'Un membre').slice(0, 80),
      actorPhoto: post.authorPhoto || '',
      contentType: 'post',
      postId,
      excerpt: String(post.text || '').trim().slice(0, 100),
      read: false,
      createdAt: fv.serverTimestamp()
    });
  });
  return mentionedUserIds.length;
}

function addPostApprovalToBatch(batch, postId, post, postRef) {
  const updates = { status: post.audience === 'circle' ? 'approved_circle' : 'approved' };
  if (!post.isAdvertisement) updates.mentionNotificationsSent = true;
  batch.update(postRef, updates);
  if (post.isAdvertisement) return 1;
  return 1 + addPostMentionNotifications(batch, postId, post);
}

window.approvePost = async postId => {
  if (!window.hasAdminPermission('moderation') && !window.hasAdminPermission('posts') && !window.hasAdminPermission('ads')) {
    showToast('<i class="fas fa-ban"></i> Accès refusé.');
    return;
  }
  try {
    const ref = db.collection('posts').doc(postId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error('Zap introuvable.');
    const batch = db.batch();
    addPostApprovalToBatch(batch, postId, snap.data(), ref);
    await batch.commit();
    document.getElementById('mod-'+postId)?.remove();
    updatePendingBadge(-1);
    const sEl = document.getElementById('stat-posts');
    if(sEl) sEl.textContent = parseInt(sEl.textContent||'0')+1;
    showToast('<i class="fas fa-circle-check"></i> Zap approuvé !');
    const list = document.getElementById('admin-moderation-list');
    if(list && !list.querySelector('.mod-card'))
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap en attente !</p></div>';
  } catch(e){showToast('<i class="fas fa-ban"></i> Erreur : permissions insuffisantes');}
};

// UX7: Reject = soft-delete vers status:'rejected'
window.rejectPost = async postId => {
  if (!window.hasAdminPermission('moderation') && !window.hasAdminPermission('ads')) {
    showToast('<i class="fas fa-ban"></i> Accès refusé.');
    return false;
  }
  const reason = await askPostRejectionReason();
  if (!reason) return false;
  try {
    const postRef = db.collection('posts').doc(postId);
    const postSnap = await postRef.get();
    if (!postSnap.exists) throw new Error('Zap introuvable.');
    const post = postSnap.data();
    if (typeof post.authorId !== 'string' || !post.authorId) throw new Error('Auteur du Zap introuvable.');
    const actor = window.currentUserData || {};
    const batch = db.batch();
    batch.update(postRef, {
      status: 'rejected',
      moderationReason: reason,
      moderatedAt: fv.serverTimestamp(),
      moderatedBy: window.currentUser.uid
    });
    const notificationRef = db.collection('users').doc(post.authorId).collection('notifications').doc();
    batch.set(notificationRef, {
      type: 'post_rejected',
      actorId: window.currentUser.uid,
      actorName: actor.displayName || window.currentUser.displayName || 'Un modérateur',
      actorPhoto: actor.photoURL || window.currentUser.photoURL || '',
      contentType: 'post',
      postId,
      excerpt: String(post.text || post.adTitle || '').slice(0, 100),
      moderationReason: reason,
      read: false,
      createdAt: fv.serverTimestamp()
    });
    await batch.commit();
    document.getElementById('mod-'+postId)?.remove();
    document.getElementById('mod-ad-'+postId)?.remove();
    updatePendingBadge(-1);
    showToast('<i class="fas fa-trash-can"></i> Zap rejeté.');
    const list = document.getElementById('admin-moderation-list');
    if(list && !list.querySelector('.mod-card'))
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap en attente !</p></div>';
    return true;
  } catch (error) {
    console.error('Post rejection failed:', error);
    showToast(`<i class="fas fa-ban"></i> Impossible de rejeter le Zap : ${escH(error.message || 'erreur inconnue')}`);
    return false;
  }
};

function askPostRejectionReason() {
  const modal = document.getElementById('reject-post-modal');
  const form = document.getElementById('reject-post-form');
  const input = document.getElementById('reject-post-reason');
  const error = document.getElementById('reject-post-error');
  const cancel = document.getElementById('reject-post-cancel');
  modal.classList.add('open');
  input.value = '';
  error.hidden = true;
  input.focus();

  return new Promise(resolve => {
    const cleanup = reason => {
      modal.classList.remove('open');
      form.removeEventListener('submit', onSubmit);
      cancel.removeEventListener('click', onCancel);
      document.removeEventListener('keydown', onKeyDown);
      resolve(reason);
    };
    const onSubmit = event => {
      event.preventDefault();
      const reason = input.value.trim();
      if (!reason) {
        error.hidden = false;
        input.focus();
        return;
      }
      cleanup(reason);
    };
    const onCancel = () => cleanup('');
    const onKeyDown = event => {
      if (event.key === 'Escape') onCancel();
    };
    form.addEventListener('submit', onSubmit);
    cancel.addEventListener('click', onCancel);
    document.addEventListener('keydown', onKeyDown);
  });
}

window.approveAllPending = async () => {
  if (!window.hasAdminPermission('moderation')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if(!await showConfirm('Approuver tous les Zaps en attente ?')) return;
  const snap = await db.collection('posts').where('status','==','pending').get();
  if(!snap.size){showToast('Aucun Zap en attente.');return;}
  const docs = []; snap.forEach(d => { if (!d.data().isAdvertisement) docs.push(d); });
  let total = 0;
  let batch = db.batch();
  let operationCount = 0;
  for (const doc of docs) {
    const post = doc.data();
    const requiredOperations = 1 + (post.mentionNotificationsSent === true
      ? 0
      : getPostMentionRecipients(post).length);
    if (operationCount && operationCount + requiredOperations > 450) {
      await batch.commit();
      batch = db.batch();
      operationCount = 0;
    }
    operationCount += addPostApprovalToBatch(batch, doc.id, post, doc.ref);
    total++;
  }
  if (operationCount) await batch.commit();
  showToast(`<i class="fas fa-circle-check"></i> ${total} Zap(s) approuvé(s) !`);
  document.getElementById('admin-moderation-list').innerHTML =
    '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap en attente !</p></div>';
  updatePendingBadge(-total);
  const sEl = document.getElementById('stat-posts');
  if(sEl) sEl.textContent = parseInt(sEl.textContent||'0')+total;
};

// ───── MODÉRATION DES VIDÉOS ─────
async function loadAdminVideos() {
  if (!window.hasAdminPermission('videos')) return;
  const list = document.getElementById('admin-videos-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const [pendingSnap, scheduledSnap] = await Promise.all([
      db.collection('verticalVideos').where('status', '==', 'pending').limit(50).get(),
      db.collection('verticalVideos').where('status', '==', 'scheduled').limit(50).get()
    ]);
    const videos = [...pendingSnap.docs, ...scheduledSnap.docs].map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    updatePendingVideosBadge(videos.length);
    list.innerHTML = '';
    if (!videos.length) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucune vidéo en attente.</p></div>';
    } else {
      videos.forEach(video => list.appendChild(buildAdminVideoCard(video)));
    }
    await loadAdminRejectedVideos();
  } catch (error) {
    console.error('Admin videos loading error:', error);
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Impossible de charger les vidéos.</p></div>';
  }
}

function updatePendingVideosBadge(count) {
  const badge = document.getElementById('pending-videos-badge');
  if (!badge) return;
  badge.textContent = count;
  badge.style.display = count > 0 ? 'inline' : 'none';
}

function buildAdminVideoCard(video) {
  const card = document.createElement('div');
  card.className = 'mod-card';
  card.id = 'admin-video-' + video.id;
  const date = video.createdAt?.toDate ? fmtTime(video.createdAt.toDate()) : '';
  card.innerHTML = `
    <div class="mod-card-head">
      <div class="avatar" style="width:34px;height:34px;font-size:.75rem"><i class="fas fa-film"></i></div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:.85rem">${escH(video.authorName || 'Anonyme')}</div>
        <div style="font-size:.75rem;color:var(--text2)">${date} · Short vertical</div>
      </div>
      <span class="mod-badge"><i class="fas fa-hourglass-half"></i> ${video.status === 'scheduled' ? 'Programmée · à publier manuellement' : 'En attente'}</span>
    </div>
    <video controls preload="metadata" playsinline style="display:block;width:min(100%,${video.videoType === 'long' ? '720px' : '260px'});max-height:${video.videoType === 'long' ? 'none' : '360px'};${video.videoType === 'long' ? 'aspect-ratio:16/9;' : ''}margin:0 auto .8rem;border-radius:10px;background:#000"><source src="${escH(video.videoUrl)}"></video>
    <div class="mod-card-body"><strong>${escH(video.title || 'Vidéo sans titre')}</strong>${video.description ? `<div style="margin-top:.35rem;color:var(--text2)">${escH(video.description)}</div>` : ''}</div>
    <div class="mod-card-actions">
      <button class="admin-btn admin-btn-green" onclick="approveVideo('${video.id}')"><i class="fas fa-circle-check"></i> ${video.status === 'scheduled' ? 'Publier maintenant' : 'Approuver'}</button>
      <button class="admin-btn admin-btn-red" onclick="rejectVideo('${video.id}')"><i class="fas fa-trash-can"></i> Rejeter</button>
    </div>`;
  return card;
}

window.approveVideo = async videoId => {
  if (!window.hasAdminPermission('videos')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  try {
    const videoRef = db.collection('verticalVideos').doc(videoId);
    await videoRef.update({ status: 'approved', moderatedAt: fv.serverTimestamp(), moderatedBy: window.currentUser.uid });
    document.getElementById('admin-video-' + videoId)?.remove();
    updatePendingVideosBadge(Math.max(0, parseInt(document.getElementById('pending-videos-badge')?.textContent || '0') - 1));
    showToast('<i class="fas fa-circle-check"></i> Vidéo approuvée et publiée.');
    logAudit('video_approve', `Vidéo ${videoId}`);
    ensureAdminVideosEmpty();
  } catch (error) { showToast('<i class="fas fa-ban"></i> Erreur : permissions insuffisantes'); }
};

window.rejectVideo = async videoId => {
  if (!window.hasAdminPermission('videos')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const reason = prompt('Pourquoi rejeter cette vidéo ?\n(Ex: contenu inapproprié, spam, droits d’auteur)');
  if (!reason?.trim()) return;
  try {
    await db.collection('verticalVideos').doc(videoId).update({ status: 'rejected', moderationReason: reason.trim(), moderatedAt: fv.serverTimestamp(), moderatedBy: window.currentUser.uid });
    document.getElementById('admin-video-' + videoId)?.remove();
    updatePendingVideosBadge(Math.max(0, parseInt(document.getElementById('pending-videos-badge')?.textContent || '0') - 1));
    showToast('<i class="fas fa-trash-can"></i> Vidéo rejetée.');
    logAudit('video_reject', `Vidéo ${videoId}`);
    ensureAdminVideosEmpty();
  } catch (error) { showToast('<i class="fas fa-ban"></i> Erreur : permissions insuffisantes'); }
};

function ensureAdminVideosEmpty() {
  const list = document.getElementById('admin-videos-list');
  if (list && !list.querySelector('.mod-card')) list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucune vidéo en attente.</p></div>';
}

window.approveAllPendingVideos = async () => {
  if (!window.hasAdminPermission('videos')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (!await showConfirm('Approuver les vidéos en attente et publier maintenant celles qui étaient programmées ?')) return;
  const [pendingSnap, scheduledSnap] = await Promise.all([
    db.collection('verticalVideos').where('status', '==', 'pending').get(),
    db.collection('verticalVideos').where('status', '==', 'scheduled').get()
  ]);
  const docs = [...pendingSnap.docs, ...scheduledSnap.docs];
  if (!docs.length) { showToast('Aucune vidéo en attente.'); return; }
  for (let i = 0; i < docs.length; i += 500) {
    const batch = db.batch();
    docs.slice(i, i + 500).forEach(doc => {
      batch.update(doc.ref, { status: 'approved', moderatedAt: fv.serverTimestamp(), moderatedBy: window.currentUser.uid });
    });
    await batch.commit();
  }
  updatePendingVideosBadge(0);
  ensureAdminVideosEmpty();
  showToast(`<i class="fas fa-circle-check"></i> ${docs.length} vidéo(s) approuvée(s) !`);
  logAudit('video_approve_all', `${docs.length} vidéo(s)`);
};

async function loadAdminRejectedVideos() {
  if (!window.hasAdminPermission('videos')) return;
  const list = document.getElementById('admin-rejected-videos-list');
  if (!list) return;
  const snap = await db.collection('verticalVideos').where('status', '==', 'rejected').limit(50).get();
  const videos = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  list.innerHTML = videos.length ? '' : '<div class="empty-state"><p>Aucune vidéo rejetée.</p></div>';
  videos.forEach(video => {
    const card = document.createElement('div');
    card.className = 'mod-card'; card.id = 'rejected-video-' + video.id;
    card.innerHTML = `<div class="mod-card-head"><div style="flex:1"><strong>${escH(video.title || 'Vidéo')}</strong><div style="font-size:.75rem;color:var(--text2)">${escH(video.authorName || 'Anonyme')}</div></div><span class="mod-badge rejected"><i class="fas fa-trash-can"></i> Rejetée</span></div><div class="mod-card-body"><strong>Motif :</strong> ${escH(video.moderationReason || 'Aucun motif indiqué')}</div><div class="mod-card-actions"><button class="admin-btn admin-btn-green" onclick="restoreVideo('${video.id}')"><i class="fas fa-rotate-left"></i> Restaurer</button><button class="admin-btn admin-btn-red" onclick="deleteVideo('${video.id}')"><i class="fas fa-trash-can"></i> Supprimer</button></div>`;
    list.appendChild(card);
  });
}

window.restoreVideo = async videoId => {
  if (!window.hasAdminPermission('videos')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  const ref = db.collection('verticalVideos').doc(videoId);
  await ref.update({
    status: 'approved',
    moderationReason: firebase.firestore.FieldValue.delete()
  });
  document.getElementById('rejected-video-' + videoId)?.remove();
  showToast('<i class="fas fa-rotate-left"></i> Vidéo restaurée.');
};

window.deleteVideo = async videoId => {
  if (!window.hasAdminPermission('videos') && !window.hasAdminPermission('reports')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (!await showConfirm('Supprimer définitivement cette vidéo ?')) return;
  await db.collection('verticalVideos').doc(videoId).delete();
  document.getElementById('rejected-video-' + videoId)?.remove();
  showToast('<i class="fas fa-trash-can"></i> Vidéo supprimée.');
};

// ───── REJETÉS ─────
async function loadAdminRejected() {
  if (!window.hasAdminPermission('posts')) return;
  const list = document.getElementById('admin-rejected-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const snap = await db.collection('posts').where('status','==','rejected')
    .orderBy('createdAt','desc').limit(50).get();
  const posts = []; snap.forEach(d => posts.push({id:d.id,...d.data()}));
  list.innerHTML = '';
  if(!posts.length){
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap rejeté.</p></div>';
    return;
  }
  posts.forEach(p => {
    const div = document.createElement('div');
    div.className = 'mod-card'; div.id = 'rejected-'+p.id;
    const ini = (p.authorName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const av = p.authorPhoto ? `<img src="${p.authorPhoto}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    div.innerHTML = `
      <div class="mod-card-head">
        <div class="avatar" style="width:34px;height:34px;font-size:.75rem">${av}</div>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.85rem">${escH(p.authorName||'Anonyme')} ${identityBadgesHTML(p)}</div>
          <div style="font-size:.75rem;color:var(--text2)">@${escH(p.authorHandle||'user')} · ${p.createdAt?fmtTime(p.createdAt.toDate()):''}</div>
        </div>
        <span class="mod-badge rejected"><i class="fas fa-trash-can"></i> Rejeté</span>
      </div>
      ${p.text ? `<div class="mod-card-body" style="opacity:.6">${renderText(p.text,{allowMentions:p.authorVerified === true})}</div>` : ''}
      <div class="mod-card-actions">
        <button class="admin-btn" style="flex:1;padding:.5rem;justify-content:center;font-size:.82rem;background:rgba(74,222,128,.1);color:var(--green);border:1px solid rgba(74,222,128,.18)" onclick="approvePost('${p.id}')"><i class="fas fa-rotate-left"></i> Restaurer</button>
        <button class="admin-btn admin-btn-red" onclick="adminDeletePost('${p.id}',this,'rejected')"><i class="fas fa-trash-can"></i> Supprimer</button>
      </div>`;
    list.appendChild(div);
  });
}

window.clearAllRejected = async () => {
  if (!window.hasAdminPermission('posts')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if(!await showConfirm('Supprimer définitivement tous les Zaps rejetés ?')) return;
  const snap = await db.collection('posts').where('status','==','rejected').get();
  if(!snap.size){showToast('Aucun Zap rejeté.');return;}
  const docs = []; snap.forEach(d => docs.push(d));
  for(let i=0;i<docs.length;i+=500){
    const batch = db.batch();
    docs.slice(i,i+500).forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
  showToast(`<i class="fas fa-trash-can"></i> ${docs.length} Zap(s) supprimé(s) définitivement.`);
  document.getElementById('admin-rejected-list').innerHTML =
    '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-circle-check"></i></div><p>Aucun Zap rejeté.</p></div>';
};

// ───── SIGNALEMENTS ─────
async function loadAdminReports() {
  if (!window.hasAdminPermission('reports')) return;
  const list = document.getElementById('admin-reports-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('reports').orderBy('createdAt','desc').limit(50).get();
    const reports = []; snap.forEach(d => reports.push({id:d.id,...d.data()}));
    const badge = document.getElementById('reports-badge');
    const pending = reports.filter(r => r.status === 'pending').length;
    if(badge) { badge.textContent = pending; badge.style.display = pending ? 'inline' : 'none'; }
    list.innerHTML = '';
    if(!reports.length){ list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-flag"></i></div><p>Aucun signalement.</p></div>'; return; }
  reports.forEach(r => {
    const div = document.createElement('div');
    div.className = 'mod-card'; div.id = 'report-'+r.id;
    const isVideoReport = Boolean(r.videoId);
    const date = r.createdAt?.toDate ? fmtTime(r.createdAt.toDate()) : '';
    div.innerHTML = `
      <div class="mod-card-head">
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.85rem"><i class="fas ${isVideoReport ? 'fa-film' : 'fa-flag'}" style="color:var(--purple)"></i> ${isVideoReport ? 'Vidéo signalée' : 'Signalement de'} ${escH(r.authorName||'Inconnu')}</div>
          <div style="font-size:.75rem;color:var(--text2)">Par ${escH(r.reporterName||'Anonyme')} · ${date}</div>
        </div>
        <span class="mod-badge ${r.status==='dismissed'?'rejected':''}">${r.status === 'pending' ? 'En attente' : 'Ignoré'}</span>
      </div>
      <div class="mod-card-body" style="font-size:.85rem;background:var(--bg3);padding:.65rem .85rem;border-radius:10px;margin-bottom:.75rem">${escH(r.reason)}</div>
      <div class="mod-card-actions">
        <button class="admin-btn admin-btn-green" onclick="dismissReport('${r.id}')"><i class="fas fa-circle-check"></i> Ignorer</button>
        <button class="admin-btn admin-btn-red" onclick="${isVideoReport ? `deleteReportedVideo('${r.videoId}','${r.id}')` : `adminDeletePost('${r.postId}',null,'reported');dismissReport('${r.id}')`}"><i class="fas fa-trash-can"></i> Supprimer ${isVideoReport ? 'la vidéo' : 'le post'}</button>
      </div>`;
    list.appendChild(div);
  });
  } catch(e){ console.error(e); list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Erreur de chargement des signalements.</p></div>'; }
}

window.dismissReport = async reportId => {
  if (!window.hasAdminPermission('reports')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  try {
    await db.collection('reports').doc(reportId).update({status:'dismissed'});
    document.getElementById('report-'+reportId)?.remove();
    showToast('Signalement ignoré.');
  } catch(e){showToast('Erreur.');}
};

window.deleteReportedVideo = async (videoId, reportId) => {
  if (!window.hasAdminPermission('reports')) { showToast('<i class="fas fa-ban"></i> Accès refusé.'); return; }
  if (!await showConfirm('Supprimer définitivement cette vidéo signalée ?')) return;
  try {
    await db.collection('verticalVideos').doc(videoId).delete();
    await db.collection('reports').doc(reportId).update({ status: 'dismissed' });
    document.getElementById('report-' + reportId)?.remove();
    showToast('<i class="fas fa-trash-can"></i> Vidéo supprimée.');
    logAudit('video_delete_reported', `Vidéo ${videoId}`);
  } catch (error) { showToast('<i class="fas fa-ban"></i> Erreur lors de la suppression.'); }
};

// ───── AUDIT ─────
async function loadAdminAudit() {
  if (!window.hasAdminPermission('audit')) return;
  const list = document.getElementById('admin-audit-list');
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('audit_logs').orderBy('createdAt','desc').limit(50).get();
    list.innerHTML = '';
    if(snap.empty){ list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-clock-rotate-left"></i></div><p>Aucune action enregistrée.</p></div>'; return; }
    const table = document.createElement('div'); table.className = 'admin-table';
    snap.forEach(d => {
      const r = d.data();
      const time = r.createdAt?.toDate ? fmtTime(r.createdAt.toDate()) : '';
      const actionLabels = {
        grade_change:'Changement de grade', verify_add:'Vérification ajoutée', verify_remove:'Vérification retirée',
        team_member_add:'Membre ajouté à l’équipe ZAP', team_member_remove:'Rôle équipe ZAP retiré',
        admin_perm_grant:'Droits Admin accordés', admin_perm_remove:'Droits Admin retirés',
        modo_perm_grant:'Droits Modo accordés', modo_perm_remove:'Droits Modo retirés',
        ban:'Bannissement', unban:'Débanissement', post_delete:'Suppression de post'
      };
      const label = actionLabels[r.action] || r.action;
      const row = document.createElement('div'); row.className = 'admin-table-row';
      row.innerHTML = `<div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:.85rem">${label}</div>
        <div style="font-size:.75rem;color:var(--text2)">Par ${escH(r.adminName||'Inconnu')} · ${r.details||''} · ${time}</div>
      </div>`;
      table.appendChild(row);
    });
    list.appendChild(table);
  } catch(e){ console.error(e); list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Erreur de chargement du journal d\'audit.</p></div>'; }
}

// ───── COLLABORATIONS ─────
async function loadAdminCollaborations() {
  if (!window.hasAdminPermission('collaborations')) return;
  const list = document.getElementById('admin-collaborations-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('collaborations').orderBy('createdAt', 'desc').get();
    list.innerHTML = '';
    if (snap.empty) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-handshake"></i></div><p>Aucune carte de collaboration.</p></div>';
      return;
    }
    snap.forEach(doc => {
      const collaboration = { id: doc.id, ...doc.data() };
      const row = document.createElement('div');
      row.className = 'admin-collaboration-row';
      const logo = collaboration.logoUrl
        ? `<img src="${escH(collaboration.logoUrl)}" alt="" class="admin-collaboration-logo">`
        : '<div class="admin-collaboration-logo admin-collaboration-logo-empty"><i class="fas fa-handshake"></i></div>';
      row.innerHTML = `${logo}
        <div class="admin-collaboration-row-info"><strong>${escH(collaboration.name || 'Partenaire')}</strong><span>${escH(collaboration.description || '')}</span></div>
        <div class="admin-collaboration-row-actions">
          <button class="admin-btn" type="button" onclick="editCollaboration('${collaboration.id}')"><i class="fas fa-pen"></i></button>
          <button class="admin-btn admin-btn-red" type="button" onclick="deleteCollaboration('${collaboration.id}')"><i class="fas fa-trash-can"></i></button>
        </div>`;
      list.appendChild(row);
    });
  } catch (error) {
    console.error('Admin collaborations loading error:', error);
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Erreur de chargement des collaborations.</p></div>';
  }
}

window.resetCollaborationForm = () => {
  const form = document.getElementById('admin-collaboration-form');
  if (form) form.reset();
  const id = document.getElementById('collaboration-id');
  const label = document.getElementById('collaboration-submit-label');
  if (id) id.value = '';
  if (label) label.textContent = 'Ajouter la carte';
};

window.editCollaboration = async id => {
  if (!window.hasAdminPermission('collaborations')) { showToast('Accès refusé.'); return; }
  try {
    const snap = await db.collection('collaborations').doc(id).get();
    if (!snap.exists) return;
    const data = snap.data();
    document.getElementById('collaboration-id').value = id;
    document.getElementById('collaboration-name').value = data.name || '';
    document.getElementById('collaboration-logo').value = data.logoUrl || '';
    document.getElementById('collaboration-link').value = data.link || '';
    document.getElementById('collaboration-description').value = data.description || '';
    document.getElementById('collaboration-submit-label').textContent = 'Enregistrer les modifications';
    document.getElementById('collaboration-name').focus();
  } catch (error) { showToast('Impossible de charger cette collaboration.'); }
};

window.saveCollaboration = async event => {
  event.preventDefault();
  if (!window.hasAdminPermission('collaborations')) { showToast('Accès refusé.'); return; }
  const id = document.getElementById('collaboration-id').value;
  const data = {
    name: document.getElementById('collaboration-name').value.trim(),
    logoUrl: document.getElementById('collaboration-logo').value.trim(),
    link: document.getElementById('collaboration-link').value.trim(),
    description: document.getElementById('collaboration-description').value.trim(),
    updatedAt: fv.serverTimestamp()
  };
  const submit = document.querySelector('#admin-collaboration-form button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    if (id) await db.collection('collaborations').doc(id).update(data);
    else await db.collection('collaborations').add({ ...data, createdAt: fv.serverTimestamp(), createdBy: window.currentUser.uid });
    resetCollaborationForm();
    await loadAdminCollaborations();
    showToast(id ? 'Collaboration mise à jour.' : 'Collaboration ajoutée.');
    if (document.getElementById('collaborations-view')?.style.display === 'block') loadCollaborations();
  } catch (error) {
    console.error('Collaboration save error:', error);
    showToast('Erreur lors de l’enregistrement.');
  } finally {
    if (submit) submit.disabled = false;
  }
};

window.deleteCollaboration = async id => {
  if (!window.hasAdminPermission('collaborations') || !await showConfirm('Supprimer cette carte de collaboration ?')) return;
  try {
    await db.collection('collaborations').doc(id).delete();
    await loadAdminCollaborations();
    showToast('Collaboration supprimée.');
    if (document.getElementById('collaborations-view')?.style.display === 'block') loadCollaborations();
  } catch (error) { showToast('Erreur lors de la suppression.'); }
};

// ───── SPOILER ET NOTES DE MISE À JOUR ─────
async function loadUpdateAnnouncement() {
  if (!window.hasAdminPermission('updates')) return;
  try {
    const snap = await db.collection('site_content').doc('updates').get();
    const data = snap.exists ? snap.data() : {};
    document.getElementById('update-spoiler-title').value = data.spoilerTitle || '';
    document.getElementById('update-spoiler-text').value = data.spoilerText || '';
    document.getElementById('update-spoiler-image').value = data.spoilerImage || '';
    document.getElementById('update-release-notes').value = data.releaseNotes || '';
    document.getElementById('update-enabled').checked = data.enabled === true;
  } catch (error) {
    console.error('Update announcement loading error:', error);
    showToast('Impossible de charger l’annonce de mise à jour.');
  }
}

window.saveUpdateAnnouncement = async event => {
  event.preventDefault();
  if (!window.hasAdminPermission('updates')) { showToast('Accès refusé.'); return; }
  const image = document.getElementById('update-spoiler-image').value.trim();
  if (image && !/^https?:\/\//i.test(image)) {
    showToast('L’image doit utiliser une adresse HTTP ou HTTPS.');
    return;
  }
  const submit = document.querySelector('#admin-update-form button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    const announcement = {
      spoilerTitle: document.getElementById('update-spoiler-title').value.trim(),
      spoilerText: document.getElementById('update-spoiler-text').value.trim(),
      spoilerImage: image,
      releaseNotes: document.getElementById('update-release-notes').value.trim()
    };
    const limits = { spoilerTitle: 100, spoilerText: 1000, spoilerImage: 1000, releaseNotes: 3000 };
    if (Object.entries(limits).some(([field, max]) => announcement[field].length > max)) {
      showToast('Un ou plusieurs champs dépassent la longueur autorisée.');
      return;
    }
    if (!announcement.releaseNotes && !announcement.spoilerTitle && !announcement.spoilerText) {
      showToast('Ajoutez un titre ou un contenu à la mise à jour.');
      return;
    }
    const enabled = document.getElementById('update-enabled').checked;
    await db.collection('site_content').doc('updates').set({
      ...announcement,
      enabled,
      updatedAt: fv.serverTimestamp(),
      publishedAt: fv.serverTimestamp(),
      updatedBy: window.currentUser.uid
    });

    const idToken = await window.currentUser.getIdToken();
    const response = await fetch('/api/publish-update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ...announcement, idToken })
    });
    const responseBody = await response.text();
    let result;
    try {
      result = JSON.parse(responseBody);
    } catch {
      throw new Error('Réponse invalide du serveur.');
    }
    if (!response.ok) {
      throw new Error(result.error || 'Impossible d’envoyer l’annonce sur Discord.');
    }
    showToast('Annonce enregistrée et publiée sur Discord.');
  } catch (error) {
    console.error('Update announcement save error:', error);
    showToast(error.message || 'Erreur lors de la publication de l’annonce.');
  } finally {
    if (submit) submit.disabled = false;
  }
};

// ───── CODES DE RÉCOMPENSE ─────
window.updateRecoveryRewardLabel = () => {
  const type = document.getElementById('recovery-code-type').value;
  const amount = document.getElementById('recovery-code-amount');
  document.getElementById('recovery-code-amount-label').textContent = type === 'vip' ? 'Nombre de jours VIP' : 'Nombre d’éclairs';
  amount.max = type === 'vip' ? '365' : '100000';
};

window.generateRecoveryCode = () => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  document.getElementById('recovery-code-value').value = `ZAP-${suffix}`;
};

async function loadAdminRecoveryCodes() {
  if (!window.hasAdminPermission('recoveryCodes')) return;
  const list = document.getElementById('admin-recovery-codes-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('recoveryCodes').orderBy('createdAt', 'desc').get();
    list.innerHTML = '';
    if (snap.empty) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-ticket"></i></div><p>Aucun code de récompense.</p></div>';
      return;
    }
    snap.forEach(doc => {
      const code = doc.data();
      const reward = code.reward?.type === 'vip'
        ? `${code.reward.amount} jour(s) VIP`
        : `${code.reward?.amount || 0} éclairs`;
      const usageCount = Math.max(
        Number.isInteger(code.redeemedCount) ? code.redeemedCount : 0,
        Array.isArray(code.redeemedByUids) ? new Set(code.redeemedByUids).size : 0,
        code.redeemedBy ? 1 : 0
      );
      const usage = usageCount
        ? `Utilisé par ${usageCount} personne(s)`
        : 'Disponible';
      const row = document.createElement('div');
      row.className = 'admin-collaboration-row';
      row.innerHTML = `<div class="admin-collaboration-row-info"><strong>${escH(doc.id)}</strong><span>${escH(reward)} · ${escH(usage)}</span></div>
        <div class="admin-collaboration-row-actions"><button class="admin-btn admin-btn-red" type="button"><i class="fas fa-trash-can"></i> Supprimer</button></div>`;
      row.querySelector('button').addEventListener('click', () => window.deleteRecoveryCode(doc.id));
      list.appendChild(row);
    });
  } catch (error) {
    console.error('Recovery codes loading error:', error);
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-triangle-exclamation"></i></div><p>Erreur lors du chargement des codes.</p></div>';
  }
}

window.createRecoveryCode = async event => {
  event.preventDefault();
  if (!window.hasAdminPermission('recoveryCodes')) { showToast('Accès refusé.'); return; }
  const code = normalizeRecoveryCode(document.getElementById('recovery-code-value').value);
  const type = document.getElementById('recovery-code-type').value;
  const amount = Number(document.getElementById('recovery-code-amount').value);
  const maxAmount = type === 'vip' ? 365 : 100000;
  if (!code || !['eclairs', 'vip'].includes(type) || !Number.isInteger(amount) || amount < 1 || amount > maxAmount) {
    showToast('Vérifie le code (1 à 32 caractères compatibles) et le montant de la récompense.');
    return;
  }
  const submit = document.querySelector('#admin-recovery-code-form button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await db.runTransaction(async transaction => {
      const ref = db.collection('recoveryCodes').doc(code);
      const existing = await transaction.get(ref);
      if (existing.exists) throw new Error('Ce code existe déjà.');
      transaction.set(ref, {
        reward: { type, amount },
        createdBy: window.currentUser.uid,
        createdAt: fv.serverTimestamp(),
        redeemedCount: 0,
        redeemedBy: null,
        redeemedAt: null
      });
    });
    document.getElementById('recovery-code-value').value = '';
    await loadAdminRecoveryCodes();
    showToast('Code de récompense créé.');
  } catch (error) {
    console.error('Recovery code creation error:', error);
    showToast(error.message === 'Ce code existe déjà.' ? error.message : 'Erreur lors de la création du code.');
  } finally {
    if (submit) submit.disabled = false;
  }
};

window.deleteRecoveryCode = async code => {
  if (!window.hasAdminPermission('recoveryCodes') || !await showConfirm(`Supprimer le code <strong>${escH(code)}</strong> ?`)) return;
  try {
    const codeRef = db.collection('recoveryCodes').doc(code);
    const claims = await codeRef.collection('claims').get();
    for (let start = 0; start < claims.docs.length; start += 400) {
      const batch = db.batch();
      claims.docs.slice(start, start + 400).forEach(claim => batch.delete(claim.ref));
      await batch.commit();
    }
    await codeRef.delete();
    await loadAdminRecoveryCodes();
    showToast('Code supprimé.');
  } catch (error) {
    console.error('Recovery code deletion error:', error);
    showToast('Erreur lors de la suppression du code.');
  }
};
