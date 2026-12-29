let activeClanId = null;
let clanWallUnsub = null;
let clanChatUnsub = null;
let allClansCache = [];
let clanDetailTab = 'wall';
let clanWallLastDoc = null;
let clanChatLastDoc = null;
let clanWallLoading = false;
let clanChatLoading = false;
let clanMembersSearch = '';
let activeClanData = null;

const CLAN_MODO_PERMISSION_KEYS = ['manageMembers', 'moderateWall', 'moderateChat'];
const CLAN_DEFAULT_MODO_PERMISSIONS = [...CLAN_MODO_PERMISSION_KEYS];

function normalizeClanModoPermissions(clan, modos = clan.modos || []) {
  if (!clan.modoPermissions) {
    return Object.fromEntries(CLAN_MODO_PERMISSION_KEYS.map(key => [key, [...modos]]));
  }
  return Object.fromEntries(CLAN_MODO_PERMISSION_KEYS.map(key => [
    key,
    Array.isArray(clan.modoPermissions[key])
      ? clan.modoPermissions[key].filter(uid => modos.includes(uid))
      : []
  ]));
}

function clanHasPermission(clan, permission, userId = window.currentUser?.uid) {
  if (!clan || !userId) return false;
  if (clan.ownerId === userId) return true;
  if (!(clan.modos || []).includes(userId)) return false;
  if (!clan.modoPermissions) return CLAN_DEFAULT_MODO_PERMISSIONS.includes(permission);
  return Array.isArray(clan.modoPermissions[permission])
    && clan.modoPermissions[permission].includes(userId);
}

window.showClans = async () => {
  hideAllViews();
  document.getElementById('clans-view').style.display = 'block';
  setNavActive('nav-clans');
  document.getElementById('clan-detail').style.display = 'none';
  document.getElementById('clans-lobby').style.display = 'block';
  if (clanWallUnsub) { clanWallUnsub(); clanWallUnsub = null; }
  if (clanChatUnsub) { clanChatUnsub(); clanChatUnsub = null; }
  activeClanId = null;
  await loadMyData();
  await loadClans();
  await renderMyClanBanner();
};

async function renderMyClanBanner() {
  const u = window.currentUserData || {};
  const banner = document.getElementById('my-clan-banner');
  if (!u.clanId) { banner.style.display = 'none'; return; }
  let c = allClansCache.find(cl => cl.id === u.clanId);
  if (!c) {
    const snap = await db.collection('clans').doc(u.clanId).get();
    if (!snap.exists) { banner.style.display = 'none'; return; }
    c = { id: snap.id, ...snap.data() };
  }
  const role = u.clanRole || 'member';
  const roleLabel = role === 'owner' ? 'Chef' : role === 'modo' ? 'Modérateur' : 'Membre';
  const color = c.color || '#FFE000';
  banner.style.display = 'flex';
  banner.innerHTML = `
    <div class="my-clan-banner-tag" style="color:${color}">[${escH(c.tag)}]</div>
    <div class="my-clan-banner-info">
      <div class="my-clan-banner-name">${escH(c.name)}</div>
      <div class="my-clan-banner-role">${roleLabel} · ${c.memberCount || 0} membre${(c.memberCount||0) > 1 ? 's' : ''}</div>
    </div>
    <div class="my-clan-banner-actions">
      <button class="btn-sm btn-sm-zap" onclick="showClanDetail('${c.id}')"><i class="fas fa-eye"></i> Voir</button>
      <button class="btn-sm btn-sm-ghost" onclick="leaveClan('${c.id}')" style="color:var(--red)"><i class="fas fa-right-from-bracket"></i> Quitter</button>
    </div>`;
}

async function loadClans(filter) {
  const grid = document.getElementById('clans-grid');
  grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snap = await db.collection('clans').orderBy('memberCount', 'desc').get();
    allClansCache = [];
    let totalMembers = 0;
    snap.forEach(d => {
      const data = d.data();
      allClansCache.push({ id: d.id, ...data });
      totalMembers += data.memberCount || 0;
    });
    const tc = document.getElementById('clans-total-count');
    const tm = document.getElementById('clans-total-members');
    if (tc) tc.textContent = allClansCache.length;
    if (tm) tm.textContent = totalMembers;
    renderClansGrid(filter);
  } catch (e) {
    grid.innerHTML = '<div class="clans-empty"><div class="icon"><i class="fas fa-flag"></i></div><p>Erreur chargement des clans</p></div>';
  }
}

function renderClansGrid(filter) {
  const grid = document.getElementById('clans-grid');
  const tab = document.querySelector('.clan-tab.active')?.id || 'ctab-tous';
  let list = [...allClansCache];

  if (filter) {
    const q = filter.toLowerCase();
    list = list.filter(c => c.name?.toLowerCase().includes(q) || c.tag?.toLowerCase().includes(q));
  }

  if (tab === 'ctab-classement') {
    list.sort((a, b) => (b.totalActivity || 0) - (a.totalActivity || 0));
  }

  if (!list.length) {
    grid.innerHTML = '<div class="clans-empty"><div class="icon"><i class="fas fa-flag"></i></div><p>Aucun clan' + (filter ? ' trouvé' : ' pour le moment') + '</p></div>';
    return;
  }

  grid.innerHTML = '';
  list.forEach(c => grid.appendChild(buildClanCard(c)));
}

function buildClanCard(c) {
  const color = c.color || '#FFE000';
  const card = document.createElement('div');
  card.className = 'clan-card';
  card.onclick = () => showClanDetail(c.id);
  const rank = getClanRank(c);
  card.innerHTML = `
    <div class="clan-card-accent" style="background:linear-gradient(90deg,${color},${color}88,transparent)"></div>
    <div class="clan-card-body">
      <div class="clan-card-tag" style="color:${color}"><i class="fas fa-flag"></i> ${escH(c.tag)}</div>
      <div class="clan-card-name">${escH(c.name)}</div>
      <div class="clan-card-desc">${escH(c.description || 'Aucune description')}</div>
    </div>
    <div class="clan-card-footer">
      <span><i class="fas fa-users"></i> ${c.memberCount || 0}</span>
      <span><i class="fas fa-bolt"></i> ${c.totalActivity || 0}</span>
      <span class="clan-card-rank"><i class="fas fa-trophy"></i> #${rank}</span>
    </div>`;
  return card;
}

window.onClanSearch = () => {
  const q = document.getElementById('clan-search-input').value;
  renderClansGrid(q);
};

window.switchClanTab = (tab) => {
  document.querySelectorAll('.clan-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('ctab-' + tab)?.classList.add('active');
  renderClansGrid(document.getElementById('clan-search-input').value);
};

window.showCreateClan = () => {
  document.getElementById('create-clan-modal').classList.add('open');
  document.getElementById('cc-name').value = '';
  document.getElementById('cc-tag').value = '';
  document.getElementById('cc-desc').value = '';
  document.getElementById('cc-color').value = '#FFE000';
  document.getElementById('cc-color-label').textContent = 'Jaune ZAP';
  document.getElementById('cc-submit').disabled = false;
  document.getElementById('cc-submit').innerHTML = '<i class="fas fa-flag"></i> Créer le clan';
  document.getElementById('cc-error').textContent = '';
  document.getElementById('cc-color').oninput = function() {
    const names = { '#FFE000': 'Jaune ZAP', '#FF4545': 'Rouge', '#4ADE80': 'Vert', '#4A9EFF': 'Bleu', '#C084FC': 'Violet', '#FF6B35': 'Orange', '#FF69B4': 'Rose', '#FFFFFF': 'Blanc' };
    document.getElementById('cc-color-label').textContent = names[this.value] || this.value;
  };
};

window.closeCreateClan = () => {
  document.getElementById('create-clan-modal').classList.remove('open');
};

window.createClan = async () => {
  const name = document.getElementById('cc-name').value.trim();
  const tag = document.getElementById('cc-tag').value.trim().toUpperCase();
  const desc = document.getElementById('cc-desc').value.trim();
  const color = document.getElementById('cc-color').value;
  const errEl = document.getElementById('cc-error');
  errEl.textContent = '';
  if (!name || !tag) { errEl.textContent = 'Nom et tag requis.'; return; }
  if (tag.length < 2 || tag.length > 6) { errEl.textContent = 'Le tag doit faire 2 à 6 caractères.'; return; }
  if (!/^[A-Z0-9]+$/.test(tag)) { errEl.textContent = 'Tag : lettres et chiffres uniquement.'; return; }
  const btn = document.getElementById('cc-submit');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-hourglass-half"></i> Création...';
  try {
    const tagRef = db.collection('clanTags').doc(tag);
    const tagSnap = await tagRef.get();
    if (tagSnap.exists) { errEl.textContent = 'Ce tag est déjà utilisé.'; btn.disabled = false; btn.innerHTML = '<i class="fas fa-flag"></i> Créer le clan'; return; }

    await db.runTransaction(async (t) => {
      const tTagSnap = await t.get(tagRef);
      if (tTagSnap.exists) throw new Error('Tag déjà utilisé');
      const ref = db.collection('clans').doc();
      const clanData = {
        name, tag, description: desc, color,
        ownerId: window.currentUser.uid,
        ownerName: window.currentUserData?.displayName || window.currentUser.displayName || 'Inconnu',
        members: [window.currentUser.uid],
        modos: [],
        modoPermissions: {
          manageMembers: [],
          moderateWall: [],
          moderateChat: []
        },
        memberCount: 1,
        totalActivity: 0,
        joinType: 'open',
        createdAt: fv.serverTimestamp()
      };
      t.set(ref, clanData);
      t.set(tagRef, { clanId: ref.id, ownerId: window.currentUser.uid, createdAt: fv.serverTimestamp() });
      t.update(db.collection('users').doc(window.currentUser.uid), {
        clanId: ref.id,
        clanTag: tag,
        clanColor: color,
        clanRole: 'owner',
        clanJoinedAt: fv.serverTimestamp()
      });
    });
    await loadMyData();
    closeCreateClan();
    showToast('<i class="fas fa-flag"></i> Clan "' + name + '" créé !');
    const newClan = allClansCache.find(c => c.tag === tag);
    if (newClan) showClanDetail(newClan.id);
  } catch (e) {
    errEl.textContent = e.message || 'Erreur création';
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-flag"></i> Créer le clan';
  }
};

window.showClanDetail = async (clanId) => {
  activeClanId = clanId;
  if (clanWallUnsub) { clanWallUnsub(); clanWallUnsub = null; }
  if (clanChatUnsub) { clanChatUnsub(); clanChatUnsub = null; }
  clanWallLastDoc = null;
  clanChatLastDoc = null;
  document.getElementById('clans-lobby').style.display = 'none';
  document.getElementById('clan-detail').style.display = 'block';

  const snap = await db.collection('clans').doc(clanId).get();
  if (!snap.exists) { showToast('Clan introuvable.'); backToClans(); return; }
  const c = { id: snap.id, ...snap.data() };
  activeClanData = c;
  renderClanDetail(c);
  switchClanDetailTab('wall');
};

function getClanRank(c) {
  let rank = 1;
  for (const cl of allClansCache) {
    if ((cl.totalActivity || 0) > (c.totalActivity || 0)) rank++;
  }
  return rank;
}

function renderClanDetail(c) {
  const color = c.color || '#FFE000';
  const u = window.currentUserData || {};
  const isMember = (c.members || []).includes(window.currentUser.uid);
  const isOwner = c.ownerId === window.currentUser.uid;

  const bg = document.getElementById('clan-banner-bg');
  if (bg) bg.style.background = `linear-gradient(135deg, ${color}33, ${color}11, #0a0a0a)`;

  document.getElementById('clan-banner-tag').style.color = color;
  document.getElementById('clan-banner-tag').textContent = '[' + c.tag + ']';
  document.getElementById('clan-banner-name').textContent = c.name || 'Clan';
  document.getElementById('clan-banner-desc').textContent = c.description || '';

  document.getElementById('cd-member-count').textContent = c.memberCount || 0;
  document.getElementById('cd-wallposts').textContent = c.totalActivity || 0;

  const rank = getClanRank(c);
  document.getElementById('cd-ranking').textContent = '#' + (rank > 0 ? rank : '?');

  const totalAct = c.totalActivity || 0;
  const level = Math.floor(Math.sqrt(totalAct / 10)) + 1;
  const xpInLevel = totalAct % (level * 10);
  const xpForNext = level * 10;
  const xpPct = Math.min(100, Math.round((xpInLevel / xpForNext) * 100));
  const lvlBadge = document.getElementById('cd-level-badge');
  const xpFill = document.getElementById('cd-xp-fill');
  if (lvlBadge) lvlBadge.textContent = 'Niv.' + level;
  if (xpFill) {
    xpFill.style.width = xpPct + '%';
    xpFill.style.background = `linear-gradient(90deg, ${color}, ${color}88)`;
  }

  const actions = document.getElementById('clan-detail-actions');
  if (!isMember) {
    actions.innerHTML = `<button class="btn-sm btn-sm-zap" onclick="joinClan('${c.id}')"><i class="fas fa-right-to-bracket"></i> Rejoindre</button>`;
  } else if (isOwner) {
    actions.innerHTML = `
      <button class="btn-sm btn-sm-zap" onclick="showEditClan()" style="background:var(--bg3);color:var(--text);border-color:var(--border)"><i class="fas fa-pen"></i></button>
      <button class="btn-sm btn-sm-ghost" onclick="deleteClan('${c.id}')" style="color:var(--red)"><i class="fas fa-trash-can"></i></button>
      <button class="btn-sm btn-sm-ghost" onclick="leaveClan('${c.id}')" style="color:var(--text2)"><i class="fas fa-right-from-bracket"></i></button>`;
  } else {
    actions.innerHTML = `<button class="btn-sm btn-sm-ghost" onclick="leaveClan('${c.id}')" style="color:var(--text2)"><i class="fas fa-right-from-bracket"></i></button>`;
  }

  const wallCompose = document.querySelector('.cd-wall-compose');
  if (wallCompose) wallCompose.style.display = isMember ? 'flex' : 'none';

  triggerClanConfetti(color);
}

function triggerClanConfetti(color) {
  const canvas = document.getElementById('clan-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;

  const particles = [];
  const colors = [color, '#FFE000', '#FF6B35', '#4ADE80', '#4A9EFF', '#C084FC'];

  for (let i = 0; i < 30; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: canvas.height + Math.random() * 20,
      vx: (Math.random() - 0.5) * 3,
      vy: -Math.random() * 4 - 2,
      size: Math.random() * 4 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      rotation: Math.random() * 360
    });
  }

  let frame = 0;
  function animate() {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    particles.forEach(p => {
      if (p.alpha <= 0) return;
      alive = true;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.alpha -= 0.008;
      p.rotation += 2;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation * Math.PI / 180);
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
    if (alive && frame < 120) requestAnimationFrame(animate);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  animate();
}

window.switchClanDetailTab = (tab) => {
  clanDetailTab = tab;
  document.querySelectorAll('.cd-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('cdtab-' + tab)?.classList.add('active');
  document.getElementById('cd-wall').style.display = tab === 'wall' ? 'block' : 'none';
  document.getElementById('cd-members').style.display = tab === 'members' ? 'block' : 'none';
  document.getElementById('cd-chat').style.display = tab === 'chat' ? 'flex' : 'none';
  if (tab === 'wall') loadClanWall();
  else if (tab === 'members') loadClanMembers();
  else if (tab === 'chat') initClanChat();
};

window.backToClans = async () => {
  if (clanWallUnsub) { clanWallUnsub(); clanWallUnsub = null; }
  if (clanChatUnsub) { clanChatUnsub(); clanChatUnsub = null; }
  activeClanId = null;
  clanWallLastDoc = null;
  clanChatLastDoc = null;
  document.getElementById('clan-detail').style.display = 'none';
  document.getElementById('clans-lobby').style.display = 'block';
  await loadClans();
  renderMyClanBanner();
};

async function deleteSubCollection(collectionRef) {
  const batchSize = 50;
  const snap = await collectionRef.limit(batchSize).get();
  if (snap.empty) return;
  const batch = db.batch();
  snap.docs.forEach(doc => batch.delete(doc.ref));
  await batch.commit();
  if (snap.size >= batchSize) {
    await deleteSubCollection(collectionRef);
  }
}

window.joinClan = async (clanId) => {
  const u = window.currentUserData || {};
  if (u.clanId) { showToast('Tu es déjà dans un clan.'); return; }
  try {
    await db.runTransaction(async (t) => {
      const ref = db.collection('clans').doc(clanId);
      const snap = await t.get(ref);
      if (!snap.exists) throw new Error('Clan introuvable');
      const c = snap.data();
      if (c.joinType !== 'open') throw new Error('Ce clan est privé.');
      if ((c.members || []).includes(window.currentUser.uid)) throw new Error('Déjà membre.');
      t.update(ref, {
        members: fv.arrayUnion(window.currentUser.uid),
        memberCount: fv.increment(1)
      });
      t.update(db.collection('users').doc(window.currentUser.uid), {
        clanId,
        clanTag: c.tag,
        clanColor: c.color || '#FFE000',
        clanRole: 'member',
        clanJoinedAt: fv.serverTimestamp()
      });
    });
    await loadMyData();
    showToast('<i class="fas fa-flag"></i> Clan rejoint !');
    renderMyClanBanner();
    showClanDetail(clanId);
  } catch (e) {
    showToast(e.message || 'Erreur');
  }
};

window.leaveClan = async (clanId) => {
  const u = window.currentUserData || {};
  if (u.clanId !== clanId) return;
  if (u.clanRole === 'owner') {
    if (!await showConfirm('Tu es le chef du clan. La suppression du clan est définitive. Confirmer ?')) return;
    return deleteClan(clanId);
  }
  if (!await showConfirm('Quitter ce clan ?')) return;
  try {
    await db.runTransaction(async (t) => {
      const ref = db.collection('clans').doc(clanId);
      const snap = await t.get(ref);
      if (!snap.exists) throw new Error('Clan introuvable');
      const c = snap.data();
      const isModo = (c.modos || []).includes(window.currentUser.uid);
      const update = {
        members: fv.arrayRemove(window.currentUser.uid),
        memberCount: fv.increment(-1)
      };
      if (isModo) {
        const modos = (c.modos || []).filter(uid => uid !== window.currentUser.uid);
        const modoPermissions = normalizeClanModoPermissions(c, c.modos || []);
        CLAN_MODO_PERMISSION_KEYS.forEach(key => {
          modoPermissions[key] = modoPermissions[key].filter(uid => uid !== window.currentUser.uid);
        });
        update.modos = modos;
        update.modoPermissions = modoPermissions;
      }
      t.update(ref, update);
      t.update(db.collection('users').doc(window.currentUser.uid), {
        clanId: fv.delete(),
        clanTag: fv.delete(),
        clanColor: fv.delete(),
        clanRole: fv.delete(),
        clanJoinedAt: fv.delete()
      });
    });
    await loadMyData();
    showToast('Tu as quitté le clan.');
    backToClans();
  } catch (e) {
    showToast(e.message || 'Erreur');
  }
};

window.deleteClan = async (clanId) => {
  if (!await showConfirm('Supprimer définitivement ce clan ? Cette action est irréversible.')) return;
  try {
    const snap = await db.collection('clans').doc(clanId).get();
    if (!snap.exists) return;
    const c = snap.data();
    if (c.ownerId !== window.currentUser.uid && !_isAdmin) { showToast('Seul le chef peut supprimer le clan.'); return; }

    await deleteSubCollection(db.collection('clans').doc(clanId).collection('wall'));
    await deleteSubCollection(db.collection('clans').doc(clanId).collection('chat'));

    const members = c.members || [];
    await Promise.all(members.map(uid =>
      db.collection('users').doc(uid).update({
        clanId: fv.delete(),
        clanTag: fv.delete(),
        clanColor: fv.delete(),
        clanRole: fv.delete(),
        clanJoinedAt: fv.delete()
      })
    ));

    const deletion = db.batch();
    deletion.delete(db.collection('clans').doc(clanId));
    deletion.delete(db.collection('clanTags').doc(c.tag));
    await deletion.commit();

    await loadMyData();
    showToast('Clan supprimé.');
    backToClans();
  } catch (e) {
    showToast('Erreur suppression : ' + e.message);
  }
};

window.postClanWall = async () => {
  if (!activeClanId) return;
  const input = document.getElementById('cd-wall-input');
  const text = input.value.trim();
  if (!text) return;
  const u = window.currentUserData || {};
  input.value = '';
  try {
    await db.collection('clans').doc(activeClanId).collection('wall').add({
      authorId: window.currentUser.uid,
      authorName: u.displayName || window.currentUser.displayName || 'Anonyme',
      authorHandle: u.handle || 'user',
      authorPhoto: u.photoURL || window.currentUser.photoURL || null,
      authorGrade: effectiveGrade(u),
      authorVerified: u.verified === true,
      authorTeamMember: u.teamMember === true,
      content: text,
      likes: [],
      createdAt: fv.serverTimestamp()
    });
    await db.collection('clans').doc(activeClanId).update({
      totalActivity: fv.increment(1)
    });
  } catch (e) {
    showToast('Erreur publication');
  }
};

function loadClanWall() {
  if (!activeClanId || clanDetailTab !== 'wall') return;
  const container = document.getElementById('cd-wall-posts');
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  if (clanWallUnsub) { clanWallUnsub(); clanWallUnsub = null; }
  clanWallLastDoc = null;
  clanWallUnsub = db.collection('clans').doc(activeClanId).collection('wall')
    .orderBy('createdAt', 'desc').limit(20)
    .onSnapshot(snap => {
      container.innerHTML = '';
      if (snap.empty) {
        container.innerHTML = '<div class="cd-wall-empty">Aucun message sur le mur. Sois le premier !</div>';
        return;
      }
      snap.docChanges().forEach(change => {
        if (change.type === 'added') {
          const p = change.doc.data();
          const div = buildWallPostEl(change.doc.id, p);
          container.appendChild(div);
        } else if (change.type === 'modified') {
          const p = change.doc.data();
          const existing = container.querySelector(`[data-post-id="${change.doc.id}"]`);
          if (existing) {
            existing.replaceWith(buildWallPostEl(change.doc.id, p));
          }
        } else if (change.type === 'removed') {
          const existing = container.querySelector(`[data-post-id="${change.doc.id}"]`);
          if (existing) existing.remove();
        }
      });
      clanWallLastDoc = snap.docs[snap.docs.length - 1] || null;
      updateWallLoadMore();
    }, error => {
      container.innerHTML = '<div class="cd-wall-empty">Erreur de chargement du mur</div>';
    });
}

function buildWallPostEl(postId, p) {
  const ini = (p.authorName || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const av = p.authorPhoto ? `<img src="${p.authorPhoto}"/>` : ini;
  const time = p.createdAt?.toDate ? fmtTime(p.createdAt.toDate()) : '';
  const liked = (p.likes || []).includes(window.currentUser.uid);
  const canDelete = p.authorId === window.currentUser.uid
    || clanHasPermission(activeClanData, 'moderateWall');
  const div = document.createElement('div');
  div.className = 'cd-wall-post';
  div.setAttribute('data-post-id', postId);
  div.innerHTML = `
    <div class="cd-wall-post-head">
      <div class="cd-wall-post-avatar" onclick="showProfile('${p.authorId}')">${av}</div>
      <div class="cd-wall-post-author" onclick="showProfile('${p.authorId}')">${escH(p.authorName)}${identityBadgesHTML(p)}</div>
      <div class="cd-wall-post-time">${time}</div>
    </div>
    <div class="cd-wall-post-text">${escH(p.content)}</div>
    <div class="cd-wall-post-actions">
      <button class="cd-wall-action-btn ${liked ? 'liked' : ''}" onclick="likeClanWall('${postId}', this)"><i class="fa${liked ? 's' : 'r'} fa-heart"></i> <span class="like-count">${(p.likes || []).length}</span></button>
      ${canDelete ? `<button class="cd-wall-action-btn cd-wall-delete-btn" onclick="deleteClanWallPost('${postId}')"><i class="fas fa-trash-can"></i> Supprimer</button>` : ''}
    </div>`;
  return div;
}

window.deleteClanWallPost = async postId => {
  if (!activeClanId) return;
  try {
    const ref = db.collection('clans').doc(activeClanId).collection('wall').doc(postId);
    const snap = await ref.get();
    if (!snap.exists) return;
    const post = snap.data();
    if (post.authorId !== window.currentUser.uid
      && !clanHasPermission(activeClanData, 'moderateWall')) {
      showToast('Tu n’as pas la permission de supprimer ce message.');
      return;
    }
    if (!await showConfirm('Supprimer ce message du mur ?')) return;
    await ref.delete();
  } catch (e) {
    showToast('Erreur lors de la suppression : ' + (e.message || 'réessaie.'));
  }
};

function updateWallLoadMore() {
  let btn = document.getElementById('cd-wall-load-more');
  if (!clanWallLastDoc) {
    if (btn) btn.remove();
    return;
  }
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'cd-wall-load-more';
    btn.className = 'cd-wall-load-more';
    btn.textContent = 'Voir plus';
    btn.onclick = loadMoreWall;
    document.getElementById('cd-wall-posts').after(btn);
  }
}

async function loadMoreWall() {
  if (!activeClanId || !clanWallLastDoc || clanWallLoading) return;
  clanWallLoading = true;
  try {
    const snap = await db.collection('clans').doc(activeClanId).collection('wall')
      .orderBy('createdAt', 'desc').startAfter(clanWallLastDoc).limit(20).get();
    const container = document.getElementById('cd-wall-posts');
    snap.forEach(d => {
      const p = d.data();
      container.appendChild(buildWallPostEl(d.id, p));
    });
    clanWallLastDoc = snap.docs[snap.docs.length - 1] || null;
    updateWallLoadMore();
  } catch (e) { showToast('Erreur chargement'); }
  clanWallLoading = false;
}

window.likeClanWall = async (postId, btn) => {
  if (!activeClanId) return;
  const countEl = btn.querySelector('.like-count');
  const iconEl = btn.querySelector('i');
  const wasLiked = btn.classList.contains('liked');
  const currentCount = parseInt(countEl.textContent) || 0;

  btn.classList.toggle('liked');
  countEl.textContent = wasLiked ? currentCount - 1 : currentCount + 1;
  iconEl.className = wasLiked ? 'far fa-heart' : 'fas fa-heart';

  try {
    const ref = db.collection('clans').doc(activeClanId).collection('wall').doc(postId);
    const snap = await ref.get();
    if (!snap.exists) return;
    const likes = snap.data().likes || [];
    const had = likes.includes(window.currentUser.uid);
    await ref.update({ likes: had ? fv.arrayRemove(window.currentUser.uid) : fv.arrayUnion(window.currentUser.uid) });
  } catch (e) {
    btn.classList.toggle('liked');
    countEl.textContent = currentCount;
    iconEl.className = wasLiked ? 'fas fa-heart' : 'far fa-heart';
  }
};

window.onClanMemberSearch = () => {
  clanMembersSearch = document.getElementById('cd-members-search-input').value.toLowerCase();
  loadClanMembers();
};

async function loadClanMembers() {
  if (!activeClanId) return;
  const snap = await db.collection('clans').doc(activeClanId).get();
  if (!snap.exists) return;
  const c = snap.data();
  activeClanData = c;
  const memberIds = c.members || [];
  const modos = c.modos || [];
  const ownerId = c.ownerId;
  const container = document.getElementById('cd-members-list');
  const statsEl = document.getElementById('cd-members-stats');

  if (!memberIds.length) {
    container.innerHTML = '<div class="cd-wall-empty">Aucun membre</div>';
    if (statsEl) statsEl.innerHTML = '';
    return;
  }

  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const userDocs = await Promise.all(memberIds.map(uid =>
    db.collection('users').doc(uid).get().then(s => s.exists ? { id: uid, ...s.data() } : null)
  ));

  const me = window.currentUserData || {};
  const isOwner = ownerId === window.currentUser.uid;
  const canManageMembers = clanHasPermission(c, 'manageMembers');

  let filtered = userDocs.filter(Boolean);
  if (clanMembersSearch) {
    filtered = filtered.filter(u =>
      (u.displayName || '').toLowerCase().includes(clanMembersSearch) ||
      (u.handle || '').toLowerCase().includes(clanMembersSearch)
    );
  }

  if (statsEl) {
    const ownerCount = 1;
    const modoCount = modos.length;
    const memberCount = memberIds.length - ownerCount - modoCount;
    statsEl.innerHTML = `
      <span class="cd-members-stat"><i class="fas fa-crown" style="color:var(--zap)"></i> <strong>1</strong> Chef</span>
      <span class="cd-members-stat"><i class="fas fa-shield-halved" style="color:var(--blue)"></i> <strong>${modoCount}</strong> Modo</span>
      <span class="cd-members-stat"><i class="fas fa-user" style="color:var(--text2)"></i> <strong>${memberCount}</strong> Membres</span>
      <span class="cd-members-stat"><strong>${filtered.length}</strong> affichés</span>`;
  }

  container.innerHTML = '';
  if (!filtered.length) {
    container.innerHTML = '<div class="cd-wall-empty">Aucun membre trouvé</div>';
    return;
  }

  filtered.forEach(u => {
    const role = u.id === ownerId ? 'owner' : modos.includes(u.id) ? 'modo' : 'member';
    const roleLabel = role === 'owner' ? 'Chef' : role === 'modo' ? 'Modo' : 'Membre';
    const roleClass = role === 'owner' ? 'cd-member-role-owner' : role === 'modo' ? 'cd-member-role-modo' : 'cd-member-role-member';
    const ini = (u.displayName || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const av = u.photoURL ? `<img src="${u.photoURL}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    const div = document.createElement('div');
    div.className = 'cd-member-card';
    div.onclick = () => showProfile(u.id);
    let actionsHTML = '';
    if ((isOwner || (canManageMembers && role === 'member')) && u.id !== window.currentUser.uid) {
      actionsHTML = `<div class="cd-member-actions">`;
      if (isOwner && role === 'member') {
        actionsHTML += `<button class="cd-member-action cd-member-action-promote" onclick="event.stopPropagation();showClanModoSettings('${u.id}', true)" title="Nommer modérateur" aria-label="Nommer ${escH(u.displayName || 'ce membre')} modérateur"><i class="fas fa-user-shield"></i></button>`;
      }
      if (isOwner && role === 'modo') {
        actionsHTML += `<button class="cd-member-action cd-member-action-permissions" onclick="event.stopPropagation();showClanModoSettings('${u.id}')" title="Permissions du modérateur" aria-label="Gérer les permissions de ${escH(u.displayName || 'ce modérateur')}"><i class="fas fa-sliders"></i></button>`;
      }
      if (isOwner && role !== 'owner') {
        actionsHTML += `<button class="cd-member-action" onclick="event.stopPropagation();showTransferOwnership('${u.id}')" title="Transmettre la chefferie"><i class="fas fa-crown"></i></button>`;
      }
      if (isOwner || (canManageMembers && role === 'member')) {
        actionsHTML += `<button class="cd-member-action" onclick="event.stopPropagation();kickMember('${activeClanId}','${u.id}')" title="Retirer"><i class="fas fa-user-minus"></i></button>`;
      }
      actionsHTML += `</div>`;
    }
    div.innerHTML = `
      <div class="cd-member-avatar-wrap">
        <div class="avatar" style="width:38px;height:38px;font-size:.75rem;flex-shrink:0">${av}</div>
        <div class="cd-member-online ${u.online ? 'active' : ''}"></div>
      </div>
      <div class="cd-member-info">
        <div class="cd-member-name">
          ${escH(u.displayName || 'Anonyme')}
          ${identityBadgesHTML(u)}
          <span class="cd-member-role ${roleClass}">${roleLabel}</span>
        </div>
        <div class="cd-member-handle">@${escH(u.handle || 'user')}</div>
      </div>
      ${actionsHTML}`;
    container.appendChild(div);
  });
}

window.showClanModoSettings = async (userId, promote = false) => {
  try {
    const snap = await db.collection('clans').doc(activeClanId).get();
    if (!snap.exists) throw new Error('Clan introuvable.');
    const clan = snap.data();
    if (clan.ownerId !== window.currentUser.uid) throw new Error('Seul le chef peut gérer les modérateurs.');
    if (!(clan.members || []).includes(userId) || userId === clan.ownerId) {
      throw new Error('Ce membre ne peut pas devenir modérateur.');
    }
    const isModo = (clan.modos || []).includes(userId);
    if (promote === isModo) throw new Error('Le rôle de ce membre a changé. Actualise la liste.');

    const permissions = isModo
      ? CLAN_MODO_PERMISSION_KEYS.filter(key => normalizeClanModoPermissions(clan)[key].includes(userId))
      : CLAN_DEFAULT_MODO_PERMISSIONS;
    document.getElementById('clan-modo-modal').dataset.clanId = activeClanId;
    document.getElementById('clan-modo-modal').dataset.userId = userId;
    document.getElementById('clan-modo-modal').dataset.promote = String(promote);
    document.getElementById('clan-modo-modal-title').textContent = promote
      ? 'Nommer modérateur'
      : 'Permissions du modérateur';
    document.getElementById('clan-modo-save-label').textContent = promote
      ? 'Nommer'
      : 'Enregistrer';
    document.getElementById('clan-modo-demote').hidden = promote;
    CLAN_MODO_PERMISSION_KEYS.forEach(key => {
      document.getElementById('clan-modo-' + key).checked = permissions.includes(key);
    });
    document.getElementById('clan-modo-modal').classList.add('open');
  } catch (e) {
    showToast(e.message || 'Impossible d’ouvrir les permissions.');
  }
};

window.closeClanModoSettings = () => {
  document.getElementById('clan-modo-modal').classList.remove('open');
};

window.saveClanModoSettings = async () => {
  const modal = document.getElementById('clan-modo-modal');
  const clanId = modal.dataset.clanId;
  const userId = modal.dataset.userId;
  const promote = modal.dataset.promote === 'true';
  const selected = CLAN_MODO_PERMISSION_KEYS.filter(key =>
    document.getElementById('clan-modo-' + key).checked
  );
  if (!clanId || !userId) return;
  try {
    await db.runTransaction(async t => {
      const ref = db.collection('clans').doc(clanId);
      const userRef = db.collection('users').doc(userId);
      const snap = await t.get(ref);
      const userSnap = await t.get(userRef);
      if (!snap.exists || !userSnap.exists) throw new Error('Clan ou membre introuvable.');
      const clan = snap.data();
      if (clan.ownerId !== window.currentUser.uid) throw new Error('Seul le chef peut gérer les modérateurs.');
      if (!(clan.members || []).includes(userId) || userSnap.data().clanId !== clanId) {
        throw new Error('Ce membre ne fait plus partie du clan.');
      }
      const modos = [...(clan.modos || [])];
      const isModo = modos.includes(userId);
      if (promote === isModo) throw new Error('Le rôle de ce membre a changé. Actualise la liste.');
      if (promote) modos.push(userId);

      const modoPermissions = normalizeClanModoPermissions(clan, clan.modos || []);
      CLAN_MODO_PERMISSION_KEYS.forEach(key => {
        modoPermissions[key] = modoPermissions[key].filter(uid => uid !== userId);
        if (selected.includes(key)) modoPermissions[key].push(userId);
      });
      t.update(ref, { modos, modoPermissions });
      if (promote) t.update(userRef, { clanRole: 'modo' });
    });
    closeClanModoSettings();
    showToast(promote ? 'Modérateur nommé !' : 'Permissions mises à jour.');
    await loadClanMembers();
  } catch (e) {
    showToast(e.message || 'Erreur lors de la mise à jour des permissions.');
  }
};

window.demoteClanModo = async () => {
  const modal = document.getElementById('clan-modo-modal');
  const clanId = modal.dataset.clanId;
  const userId = modal.dataset.userId;
  if (!clanId || !userId
    || !await showConfirm('Retirer le rôle de modérateur à ce membre ?')) return;
  try {
    await db.runTransaction(async t => {
      const ref = db.collection('clans').doc(clanId);
      const userRef = db.collection('users').doc(userId);
      const snap = await t.get(ref);
      const userSnap = await t.get(userRef);
      if (!snap.exists || !userSnap.exists) throw new Error('Clan ou membre introuvable.');
      const clan = snap.data();
      if (clan.ownerId !== window.currentUser.uid) throw new Error('Seul le chef peut gérer les modérateurs.');
      if (!(clan.modos || []).includes(userId)
        || !(clan.members || []).includes(userId)
        || userSnap.data().clanId !== clanId) {
        throw new Error('Ce membre n’est plus modérateur.');
      }
      const modos = clan.modos.filter(uid => uid !== userId);
      const modoPermissions = normalizeClanModoPermissions(clan, clan.modos);
      CLAN_MODO_PERMISSION_KEYS.forEach(key => {
        modoPermissions[key] = modoPermissions[key].filter(uid => uid !== userId);
      });
      t.update(ref, { modos, modoPermissions });
      t.update(userRef, { clanRole: 'member' });
    });
    closeClanModoSettings();
    showToast('Rôle de modérateur retiré.');
    await loadClanMembers();
  } catch (e) {
    showToast(e.message || 'Erreur lors du retrait du rôle.');
  }
};

window.showTransferOwnership = async (userId) => {
  if (!await showConfirm('Transmettre la chefferie à ce membre ? Tu deviendras modérateur.')) return;
  try {
    await db.runTransaction(async (t) => {
      const ref = db.collection('clans').doc(activeClanId);
      const snap = await t.get(ref);
      if (!snap.exists) throw new Error('Clan introuvable');
      const clan = snap.data();
      if (clan.ownerId !== window.currentUser.uid) throw new Error('Seul le chef peut transférer');
      if (!(clan.members || []).includes(userId) || userId === clan.ownerId) {
        throw new Error('Ce membre ne peut pas devenir chef.');
      }
      const modos = (clan.modos || []).filter(uid => uid !== userId && uid !== window.currentUser.uid);
      modos.push(window.currentUser.uid);
      const modoPermissions = normalizeClanModoPermissions(clan, clan.modos || []);
      CLAN_MODO_PERMISSION_KEYS.forEach(key => {
        modoPermissions[key] = modoPermissions[key].filter(uid => uid !== userId && uid !== window.currentUser.uid);
        modoPermissions[key].push(window.currentUser.uid);
      });
      t.update(ref, { ownerId: userId, modos, modoPermissions });
      t.update(db.collection('users').doc(window.currentUser.uid), { clanRole: 'modo' });
      t.update(db.collection('users').doc(userId), { clanRole: 'owner' });
    });
    await loadMyData();
    showToast('Chefferie transférée !');
    showClanDetail(activeClanId);
  } catch (e) {
    showToast(e.message || 'Erreur transfert');
  }
};

window.kickMember = async (clanId, userId) => {
  if (!await showConfirm('Retirer ce membre du clan ?')) return;
  try {
    await db.runTransaction(async (t) => {
      const ref = db.collection('clans').doc(clanId);
      const snap = await t.get(ref);
      if (!snap.exists) throw new Error('Clan introuvable');
      const c = snap.data();
      const isOwner = c.ownerId === window.currentUser.uid;
      const isTargetModo = (c.modos || []).includes(userId);
      if (!isOwner && (!clanHasPermission(c, 'manageMembers') || isTargetModo)) {
        throw new Error('Action non autorisée.');
      }
      if (userId === window.currentUser.uid) throw new Error('Utilise le bouton « Quitter » pour partir.');
      if (userId === c.ownerId) throw new Error('Impossible de retirer le chef.');
      const update = {
        members: fv.arrayRemove(userId),
        memberCount: fv.increment(-1)
      };
      if (isTargetModo) {
        const modos = (c.modos || []).filter(uid => uid !== userId);
        const modoPermissions = normalizeClanModoPermissions(c, c.modos || []);
        CLAN_MODO_PERMISSION_KEYS.forEach(key => {
          modoPermissions[key] = modoPermissions[key].filter(uid => uid !== userId);
        });
        update.modos = modos;
        update.modoPermissions = modoPermissions;
      }
      t.update(ref, update);
      t.update(db.collection('users').doc(userId), {
        clanId: fv.delete(),
        clanTag: fv.delete(),
        clanColor: fv.delete(),
        clanRole: fv.delete(),
        clanJoinedAt: fv.delete()
      });
    });
    showToast('Membre retiré.');
    loadClanMembers();
  } catch (e) {
    showToast(e.message || 'Erreur');
  }
};

function initClanChat() {
  if (!activeClanId || clanDetailTab !== 'chat') return;
  const container = document.getElementById('cd-chat-messages');
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  if (clanChatUnsub) { clanChatUnsub(); clanChatUnsub = null; }
  clanChatLastDoc = null;
  clanChatUnsub = db.collection('clans').doc(activeClanId).collection('chat')
    .orderBy('createdAt', 'asc').limit(50)
    .onSnapshot(snap => {
      const wasEmpty = container.querySelector('.loading-spinner') !== null;
      container.innerHTML = '';
      if (snap.empty) {
        container.innerHTML = '<div class="cd-wall-empty">Aucun message. Commence la discussion !</div>';
        return;
      }
      const myUid = window.currentUser.uid;
      const canDelete = clanHasPermission(activeClanData, 'moderateChat');
      snap.docs.forEach(doc => {
        const m = doc.data();
        const isOwn = m.authorId === myUid;
        const time = m.createdAt?.toDate ? fmtTime(m.createdAt.toDate()) : '';
        const div = document.createElement('div');
        div.className = 'cd-chat-msg' + (isOwn ? ' own' : '') + (canDelete ? ' can-moderate' : '');
        div.setAttribute('data-msg-id', doc.id);
        div.innerHTML = `
          <div class="cd-chat-msg-author">${escH(m.authorName || 'Anonyme')}${identityBadgesHTML(m)}</div>
          <div>${escH(m.content || '')}</div>
          ${canDelete ? `<button class="cd-chat-delete" type="button" onclick="deleteClanChatMessage('${doc.id}')" title="Supprimer le message" aria-label="Supprimer le message"><i class="fas fa-trash-can"></i></button>` : ''}
          <div class="cd-chat-msg-time">${time}</div>`;
        container.appendChild(div);
      });
      clanChatLastDoc = snap.docs[snap.docs.length - 1] || null;
      updateChatLoadMore();
      if (!wasEmpty) container.scrollTop = container.scrollHeight;
      else setTimeout(() => { container.scrollTop = container.scrollHeight; }, 50);
    }, error => {
      container.innerHTML = '<div class="cd-wall-empty">Erreur de chargement du chat</div>';
    });
}

window.deleteClanChatMessage = async msgId => {
  if (!activeClanId || !clanHasPermission(activeClanData, 'moderateChat')) {
    showToast('Tu n’as pas la permission de supprimer ce message.');
    return;
  }
  if (!await showConfirm('Supprimer ce message du chat ?')) return;
  try {
    await db.collection('clans').doc(activeClanId).collection('chat').doc(msgId).delete();
  } catch (e) {
    showToast('Erreur lors de la suppression : ' + (e.message || 'réessaie.'));
  }
};

function updateChatLoadMore() {
  let btn = document.getElementById('cd-chat-load-more');
  if (!clanChatLastDoc) {
    if (btn) btn.remove();
    return;
  }
}

window.sendClanChat = async () => {
  if (!activeClanId) return;
  const input = document.getElementById('cd-chat-input');
  const text = input.value.trim();
  if (!text) return;
  const u = window.currentUserData || {};
  input.value = '';
  try {
    await db.collection('clans').doc(activeClanId).collection('chat').add({
      authorId: window.currentUser.uid,
      authorName: u.displayName || window.currentUser.displayName || 'Anonyme',
      authorHandle: u.handle || 'user',
      authorPhoto: u.photoURL || window.currentUser.photoURL || null,
      authorGrade: effectiveGrade(u),
      authorVerified: u.verified === true,
      authorTeamMember: u.teamMember === true,
      content: text,
      createdAt: fv.serverTimestamp()
    });
    await db.collection('clans').doc(activeClanId).update({
      totalActivity: fv.increment(1)
    });
    const container = document.getElementById('cd-chat-messages');
    setTimeout(() => { container.scrollTop = container.scrollHeight; }, 50);
  } catch (e) {
    showToast('Erreur envoi message');
  }
};

window.showEditClan = () => {
  const snap = db.collection('clans').doc(activeClanId).get().then(snap => {
    if (!snap.exists) return;
    const c = snap.data();
    document.getElementById('ec-name').value = c.name || '';
    document.getElementById('ec-tag').value = c.tag || '';
    document.getElementById('ec-desc').value = c.description || '';
    document.getElementById('ec-color').value = c.color || '#FFE000';
    document.getElementById('ec-color-label').textContent = c.color || 'Jaune ZAP';
    document.getElementById('ec-join-type').value = c.joinType || 'open';
    document.getElementById('ec-tag').readOnly = true;
    document.getElementById('ec-color').oninput = function() {
      const names = { '#FFE000': 'Jaune ZAP', '#FF4545': 'Rouge', '#4ADE80': 'Vert', '#4A9EFF': 'Bleu', '#C084FC': 'Violet', '#FF6B35': 'Orange', '#FF69B4': 'Rose', '#FFFFFF': 'Blanc' };
      document.getElementById('ec-color-label').textContent = names[this.value] || this.value;
    };
    document.getElementById('edit-clan-modal').classList.add('open');
  });
};

window.closeEditClan = () => {
  document.getElementById('edit-clan-modal').classList.remove('open');
};

window.saveEditClan = async () => {
  const name = document.getElementById('ec-name').value.trim();
  const desc = document.getElementById('ec-desc').value.trim();
  const color = document.getElementById('ec-color').value;
  const joinType = document.getElementById('ec-join-type').value;
  if (!name) { showToast('Nom requis.'); return; }
  try {
    await db.collection('clans').doc(activeClanId).update({ name, description: desc, color, joinType });
    showToast('Clan mis à jour !');
    closeEditClan();
    showClanDetail(activeClanId);
  } catch (e) {
    showToast('Erreur : ' + e.message);
  }
};

window.clanBadgeHTML = (clanId, tag, color) => {
  if (!clanId || !tag) return '';
  const c = color || '#FFE000';
  return `<span class="clan-badge" style="color:${c};border:1px solid ${c}44;background:${c}11"><i class="fas fa-flag" style="color:${c}"></i> ${escH(tag)}</span>`;
};

window.closeClans = () => {
  if (clanWallUnsub) { clanWallUnsub(); clanWallUnsub = null; }
  if (clanChatUnsub) { clanChatUnsub(); clanChatUnsub = null; }
};
