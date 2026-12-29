// ══════════════════ PROFIL ══════════════════
let currentViewProfile = null;
let currentProfileData = null;
let profilePostsUnsub = null;
let profileTab = 'zaps';
let viewingProfileHasVip = false;

window.switchProfileTab = (tab) => {
  profileTab = tab;
  document.getElementById('tab-zaps').classList.toggle('active', tab === 'zaps');
  document.getElementById('tab-likes').classList.toggle('active', tab === 'likes');
  document.getElementById('tab-saves').classList.toggle('active', tab === 'saves');
  document.getElementById('tab-gallery').classList.toggle('active', tab === 'gallery');
  document.getElementById('tab-video-likes').classList.toggle('active', tab === 'video-likes');
  document.getElementById('profile-posts-container').style.display = tab === 'zaps' ? '' : 'none';
  document.getElementById('profile-likes-container').style.display = tab === 'likes' ? '' : 'none';
  document.getElementById('profile-saves-container').style.display = tab === 'saves' ? '' : 'none';
  document.getElementById('profile-gallery-container').style.display = tab === 'gallery' ? '' : 'none';
  document.getElementById('profile-video-likes-container').style.display = tab === 'video-likes' ? '' : 'none';
  if (tab === 'zaps') loadProfilePosts();
  else if (tab === 'likes') loadProfileLikes();
  else if (tab === 'saves') loadProfileSaves();
  else if (tab === 'gallery') loadProfileGallery();
  else loadProfileVideoLikes();
};

function loadProfileVideoLikes() {
  const container = document.getElementById('profile-video-likes-container');
  if (!container) return;
  if (!currentViewProfile) {
    container.innerHTML = '<div class="empty-state"><p>Profil en cours de chargement.</p></div>';
    return;
  }
  if (!window.currentUser) {
    container.innerHTML = '<div class="empty-state"><p>Connecte-toi pour voir les vidéos aimées.</p></div>';
    return;
  }
  const profileUid = currentViewProfile;
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  db.collection('verticalVideos')
    .where('likes', 'array-contains', profileUid)
    .where('status', '==', 'approved')
    .get().then(snap => {
    if (currentViewProfile !== profileUid) return;
    container.innerHTML = '';
    const videos = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(video => Array.isArray(video.likes) && video.likes.includes(profileUid))
      .sort((a, b) => (b.views || 0) - (a.views || 0));
    videos.forEach(video => container.appendChild(buildVerticalVideoCard(video)));
    if (!videos.length) container.innerHTML = '<div class="empty-state"><p>Aucune vidéo aimée</p></div>';
  }).catch(error => {
    console.error('Profile liked videos loading error:', error);
    container.innerHTML = '<div class="empty-state"><p>Impossible de charger les vidéos aimées.</p></div>';
  });
}

function loadProfileSaves() {
  const c = document.getElementById('profile-saves-container');
  if (!currentViewProfile) return;
  c.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  // Only show saves for own profile
  if (currentViewProfile !== window.currentUser?.uid) {
    c.innerHTML = '<div class="empty-state"><p>Accès réservé</p></div>';
    return;
  }
  const saved = window.currentUserData?.savedPosts || [];
  if (!saved.length) {
    c.innerHTML = '<div class="empty-state"><p>Aucun favori</p></div>';
    return;
  }
  c.innerHTML = '';
  Promise.all(saved.slice(0, 20).map(id =>
    db.collection('posts').doc(id).get().then(d => d.exists ? buildCard(d.id, d.data()) : null)
  )).then(cards => {
    c.innerHTML = '';
    cards.forEach(card => { if (card) c.appendChild(card); });
    if (!c.children.length) c.innerHTML = '<div class="empty-state"><p>Aucun favori</p></div>';
  });
}

function loadProfileLikes() {
  const c = document.getElementById('profile-likes-container');
  if (!c) return;
  if (!currentViewProfile) {
    c.innerHTML = '<div class="empty-state"><p>Profil en cours de chargement.</p></div>';
    return;
  }
  if (!window.currentUser) {
    c.innerHTML = '<div class="empty-state"><p>Connecte-toi pour voir les ZAP aimés.</p></div>';
    return;
  }
  c.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const publicQuery = db.collection('posts').where('likes', 'array-contains', currentViewProfile)
    .where('status', '==', 'approved').orderBy('createdAt', 'desc').limit(20).get();
  const circleQuery = db.collection('posts').where('status', '==', 'approved_circle')
      .where('allowedViewerIds', 'array-contains', window.currentUser.uid)
      .orderBy('createdAt', 'desc').limit(100).get();
  Promise.allSettled([publicQuery, circleQuery]).then(results => {
    c.innerHTML = '';
    const docsById = new Map();
    const errors = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        result.value.docs.forEach(doc => docsById.set(doc.id, doc));
      } else {
        const queryName = index === 0 ? 'public' : 'circle';
        console.error(`Profile ${queryName} likes loading error:`, result.reason);
        errors.push(result.reason);
      }
    });
    const docs = [...docsById.values()]
      .filter(doc => doc.data().likes?.includes(currentViewProfile))
      .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
      .slice(0, 20);
    docs.forEach(doc => c.appendChild(buildCard(doc.id, doc.data())));
    if (!docs.length && !errors.length) c.innerHTML = '<div class="empty-state"><p>Aucun zap aimé</p></div>';
    if (errors.length) {
      const warning = document.createElement('div');
      warning.className = 'empty-state';
      warning.setAttribute('role', 'alert');
      warning.textContent = docs.length
        ? 'Certains ZAP aimés n’ont pas pu être chargés.'
        : 'Impossible de charger les ZAP aimés.';
      c.appendChild(warning);
    }
  }).catch(error => {
    console.error('Profile likes rendering error:', error);
    c.innerHTML = '<div class="empty-state"><p>Impossible de charger les ZAP aimés.</p></div>';
  });
}

window.showProfile = async (uid) => {
  hideAllViews();
  setNavActive('nav-profile');
  document.getElementById('profile-view').style.display = 'block';
  try {
    const snap = await db.collection('users').doc(uid).get();
    if (!snap.exists) { showToast('Profil introuvable.'); return; }
    const d = snap.data();
    currentViewProfile = uid;
    currentProfileData = d;
    profileTab = 'zaps';
    document.getElementById('tab-zaps')?.classList.add('active');
    document.getElementById('tab-likes')?.classList.remove('active');
    document.getElementById('tab-saves')?.classList.remove('active');
    document.getElementById('tab-gallery')?.classList.remove('active');
    document.getElementById('tab-video-likes')?.classList.remove('active');
    document.getElementById('profile-posts-container').style.display = '';
    document.getElementById('profile-likes-container').style.display = 'none';
    document.getElementById('profile-saves-container').style.display = 'none';
    document.getElementById('profile-gallery-container').style.display = 'none';
    document.getElementById('profile-video-likes-container').style.display = 'none';
    renderProfileCard(d, uid);
    loadProfilePosts();
    // URL + meta tags
    const handle = d.handle || 'user';
    const profilePath = '/@' + encodeURIComponent(handle);
    if (window.location.pathname === '/profile') history.replaceState(null, '', profilePath);
    else if (window.location.pathname !== profilePath) history.pushState(null, '', profilePath);
    updateMetaTags(
      d.displayName || 'Utilisateur',
      (d.bio || 'Membre de ZAP') + ' · ' + (d.followers||[]).length + ' abonnés',
      safeProfileImageUrl(d.photoURL) || 'https://app-zap.fr/logo1.png'
    );
  } catch(e) { showToast('Erreur chargement profil.'); }
};

window.shareCurrentProfile = async () => {
  const user = currentProfileData || {};
  const handle = typeof user.handle === 'string' ? user.handle.trim() : '';
  if (!handle) {
    showToast('Ce profil ne possède pas encore de lien partageable.');
    return;
  }
  const url = `${window.location.origin}/@${encodeURIComponent(handle)}`;
  const name = user.displayName || 'un membre';
  try {
    if (navigator.share) {
      await navigator.share({title: `${name} sur ZAP`, text: `Découvre le profil de ${name} sur ZAP !`, url});
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      showToast('<i class="fas fa-link"></i> Lien du profil copié !');
    } else {
      showToast('Le partage n’est pas disponible sur cet appareil.');
    }
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('Profile sharing error:', error);
      showToast('Impossible de partager ce profil.');
    }
  }
};

function renderProfileCard(d, uid) {
  const isMe = uid === window.currentUser?.uid;
  const isFollowing = (window.currentUserData?.following || []).includes(uid);
  const ini = (d.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  const photoURL = safeProfileImageUrl(d.photoURL);
  const av = photoURL ? `<img src="${escH(photoURL)}" alt="Photo de ${escH(d.handle||'user')}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
  const displayedGrade = effectiveGrade(d);
  const gBadge = d.teamMember ? '' : gradeBadge(displayedGrade);
  viewingProfileHasVip = hasActiveVip(d);
  const vBadge = d.verified ? verifiedBadge() : '';
  const teamBadge = d.teamMember ? teamMemberBadge() : '';
  const freshBadge = isNewUser(d.createdAt) ? newUserBadge() : '';
  const profileView = document.getElementById('profile-view');
  const profileThemeClasses = ['zappeur', 'vip', 'modo', 'admin', 'fonda', 'biston', 'createur', 'dev', 'coeur', 'custom'];
  profileThemeClasses.forEach(theme => profileView.classList.remove(`profile-theme-${theme}`));
  const gradeTheme = {
    zappeur: 'zappeur',
    vip: 'vip',
    modo: 'modo',
    admin: 'admin',
    fonda: 'fonda',
    custom: 'biston',
    créateur: 'createur',
    dev: 'dev',
    coeur: 'coeur'
  }[displayedGrade];
  const profileGrade = GRADES[displayedGrade];
  if (gradeTheme) profileView.classList.add(`profile-theme-${gradeTheme}`);
  if (profileGrade?.custom) {
    profileView.classList.add('profile-theme-custom');
    profileView.style.setProperty('--profile-grade-text', profileGrade.textColor);
    profileView.style.setProperty('--profile-grade-background', profileGrade.backgroundColor);
    profileView.style.setProperty('--profile-grade-border', profileGrade.borderColor);
  } else {
    profileView.classList.remove('profile-theme-custom');
    profileView.style.removeProperty('--profile-grade-text');
    profileView.style.removeProperty('--profile-grade-background');
    profileView.style.removeProperty('--profile-grade-border');
  }
  const profileBoxColors = getProfileBoxColors(d.profileBoxColors);
  profileView.classList.toggle('has-custom-profile-box', Boolean(profileBoxColors));
  if (profileBoxColors) {
    profileView.style.setProperty(
      '--profile-box-background',
      profileBoxColors.mode === 'gradient'
        ? `linear-gradient(135deg,${profileBoxColors.color1},${profileBoxColors.color2})`
        : profileBoxColors.color1
    );
    profileView.style.setProperty('--profile-box-border', profileBoxColors.color1);
  } else {
    profileView.style.removeProperty('--profile-box-background');
    profileView.style.removeProperty('--profile-box-border');
  }
  const games = (d.favoriteGames||[]).filter(Boolean);
  const platforms = d.platforms||[];
  const platIcons = { pc:'fa-desktop', ps5:'fa-playstation', xbox:'fa-xbox', switch:'fa-gamepad' };

  document.getElementById('pv-avatar').innerHTML = av;
  const cBadge = d.clanId && d.clanTag ? window.clanBadgeHTML(d.clanId, d.clanTag, d.clanColor) : '';
  document.getElementById('pv-name').innerHTML = `${escH(d.displayName || 'Inconnu')}<span class="profile-inline-badges">${vBadge}${teamBadge}${cBadge}${gBadge}${freshBadge}</span>`;
  document.getElementById('pv-handle').textContent = '@' + (d.handle || 'user');
  document.getElementById('pv-bio').textContent = d.bio || '';
  const onlineEl = document.getElementById('pv-online');
  if (isOnline(d.lastActive, d.doNotDisturb)) {
    onlineEl.style.display = 'inline-flex';
    onlineEl.title = 'En ligne';
  } else {
    onlineEl.style.display = 'none';
  }
  const joinedEl = document.getElementById('pv-joined');
  if (d.createdAt) {
    const date = d.createdAt.toDate ? d.createdAt.toDate() : new Date(d.createdAt);
    joinedEl.textContent = 'Membre depuis ' + date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    joinedEl.style.display = '';
  } else { joinedEl.style.display = 'none'; }
  // Invite card
  const inviteEl = document.getElementById('pv-invite');
  if (isMe) {
  }
  inviteEl.innerHTML = '';
  // Games
  let gamesHTML = '';
  if (games.length) {
    gamesHTML = '<div class="profile-games">' + games.map(g => {
      const platIco = g.platform && platIcons[g.platform] ? `<i class="fab ${platIcons[g.platform]}"></i>` : '';
      return `<span class="profile-game-badge">${platIco} ${escH(g.name)}</span>`;
    }).join('') + '</div>';
  }
  // Platforms
  let platHTML = '';
  if (platforms.length) {
    platHTML = '<div class="profile-platforms">' + platforms.map(p => {
      const ico = platIcons[p] || 'fa-gamepad';
      return `<span class="profile-platform-icon"><i class="fab ${ico}"></i></span>`;
    }).join('') + '</div>';
  }
  document.getElementById('pv-games').innerHTML = gamesHTML + platHTML;
  // Social links
  const socialIcons = { youtube:'fab fa-youtube', twitch:'fab fa-twitch', discord:'fab fa-discord', twitter:'fab fa-x-twitter', tiktok:'fab fa-tiktok', instagram:'fab fa-instagram', github:'fab fa-github', website:'fas fa-globe' };
  const social = d.socialLinks || [];
  let socialHTML = '';
  if (social.length) {
    socialHTML = '<div class="profile-social">' + social.map(s => {
      const ico = socialIcons[s.platform] || 'fas fa-link';
      return `<a href="${escH(s.url)}" target="_blank" rel="noopener noreferrer" class="profile-social-link" title="${s.platform}"><i class="${ico}"></i></a>`;
    }).join('') + '</div>';
  }
  document.getElementById('pv-social').innerHTML = socialHTML;
  document.getElementById('pv-posts').textContent = '—';
  document.getElementById('pv-followers').textContent = (d.followers||[]).length;
  document.getElementById('pv-following').textContent = (d.following||[]).length;

  const profileBanner = document.getElementById('pv-banner');
  const bannerImage = document.getElementById('pv-banner-image');
  const bannerURL = safeProfileImageUrl(d.bannerURL);
  bannerImage.alt = bannerURL ? `Bannière de ${d.displayName || 'ce membre'}` : '';
  bannerImage.hidden = !bannerURL;
  profileBanner.classList.toggle('has-custom-banner', Boolean(bannerURL));
  bannerImage.onerror = () => {
    bannerImage.hidden = true;
    profileBanner.classList.remove('has-custom-banner');
  };
  if (bannerURL) bannerImage.src = bannerURL;
  else bannerImage.removeAttribute('src');
  document.getElementById('avatar-upload-input').style.display = 'none';

  const actions = document.getElementById('pv-actions');
  const shareButton = '<button class="btn-secondary" type="button" onclick="shareCurrentProfile()"><i class="fas fa-share-nodes"></i> Partager</button>';
  if (isMe) {
    actions.innerHTML = `<button class="btn-secondary" onclick="showEditView()"><i class="fas fa-pen"></i> Modifier le profil</button>${shareButton}`;
  } else {
    const btn = isFollowing
      ? `<button class="btn-secondary" onclick="stopFollowing('${uid}')"><i class="fas fa-user-check"></i> Suivi(e)</button>`
      : `<button class="btn-primary" onclick="startFollowing('${uid}')"><i class="fas fa-user-plus"></i> Suivre</button>`;
    actions.innerHTML = btn + `<button class="btn-secondary" onclick="startConversation('${uid}')"><i class="fas fa-comment"></i></button>${shareButton}`;
  }

  const profilePostQueries = [
    db.collection('posts').where('authorId','==',uid).where('status','==','approved').get(),
    db.collection('posts').where('authorId','==',uid).where('status','==','approved_circle')
      .where('allowedViewerIds','array-contains',window.currentUser.uid).get()
  ];
  Promise.all(profilePostQueries).then(snapshots => {
    document.getElementById('pv-posts').textContent = snapshots.reduce((count, snapshot) => count + snapshot.size, 0);
  }).catch(error => console.error('Profile post count loading error:', error));
}

function getProfileBoxColors(value) {
  if (!value || !['solid', 'gradient'].includes(value.mode)) return null;
  const isHexColor = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  if (!isHexColor(value.color1) || (value.mode === 'gradient' && !isHexColor(value.color2))) return null;
  return {
    mode: value.mode,
    color1: value.color1,
    color2: value.mode === 'gradient' ? value.color2 : value.color1
  };
}

function loadProfilePosts() {
  if (profilePostsUnsub) { profilePostsUnsub(); profilePostsUnsub = null; }
  const c = document.getElementById('profile-posts-container');
  if (!currentViewProfile || !c) return;
  const publicPosts = new Map();
  const circlePosts = new Map();
  const render = () => {
    const docs = [...publicPosts.values(), ...circlePosts.values()]
      .sort((a, b) => (b.data.createdAt?.toMillis?.() || 0) - (a.data.createdAt?.toMillis?.() || 0))
      .slice(0, 20);
    c.innerHTML = '';
    const pinnedCards = [];
    const regularCards = [];
    const pinnedLimit = viewingProfileHasVip ? 3 : 1;
    docs.forEach(({ id, data }) => {
      const card = buildCard(id, data);
      if (data.pinned && pinnedCards.length < pinnedLimit) pinnedCards.push(card);
      else regularCards.push(card);
    });
    [...pinnedCards, ...regularCards].forEach(card => c.appendChild(card));
    if (!docs.length) c.innerHTML = '<div class="empty-state"><p>Aucun zap public</p></div>';
  };
  const unsubscribers = [
    db.collection('posts')
    .where('authorId', '==', currentViewProfile)
    .where('status', '==', 'approved')
    .orderBy('createdAt', 'desc')
    .limit(20)
    .onSnapshot(snap => {
      publicPosts.clear();
      snap.forEach(doc => publicPosts.set(doc.id, { id: doc.id, data: doc.data() }));
      render();
    }),
    db.collection('posts')
      .where('authorId', '==', currentViewProfile)
      .where('status', '==', 'approved_circle')
      .where('allowedViewerIds', 'array-contains', window.currentUser.uid)
      .orderBy('createdAt', 'desc')
      .limit(20)
      .onSnapshot(snap => {
        circlePosts.clear();
        snap.forEach(doc => circlePosts.set(doc.id, { id: doc.id, data: doc.data() }));
        render();
      }, error => {
        console.error('Circle profile posts loading error:', error);
        circlePosts.clear();
        render();
      })
  ];
  profilePostsUnsub = () => unsubscribers.forEach(unsubscribe => unsubscribe());
}

window.showFollowers = (uid, type) => showFollowsPopup(uid, type === 'followers' ? 'followers' : 'following');

window.showFollowing = (uid, type) => showFollowsPopup(uid, type === 'following' ? 'following' : 'followers');

window.showFollowList = (type) => showFollowsPopup(currentViewProfile, type);

async function showFollowsPopup(uid, type) {
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) return;
  const d = snap.data();
  const ids = d[type] || [];
  if (ids.length === 0) { showToast(type === 'followers' ? 'Aucun abonné.' : 'Aucun abonnement.'); return; }

  const list = await Promise.all(ids.slice(0, 50).map(async id => {
    const s = await db.collection('users').doc(id).get();
    return s.exists ? { id, ...s.data() } : null;
  }));

  const rows = list.filter(Boolean).map(u => {
    const ini = (u.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const photoURL = safeProfileImageUrl(u.photoURL);
    const av = photoURL ? `<img src="${escH(photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    return `<div class="search-user-card" onclick="showProfile('${u.id}')">
      <div class="avatar" style="width:36px;height:36px;font-size:.8rem;flex-shrink:0">${av}</div>
      <div><div style="font-weight:600;font-size:.9rem">${escH(u.displayName)}${identityBadgesHTML(u)}${u.clanId && u.clanTag ? window.clanBadgeHTML(u.clanId, u.clanTag, u.clanColor) : ''}</div>
      <div style="font-size:.8rem;color:var(--text3)">@${escH(u.handle)}</div></div>
    </div>`;
  }).join('');

  document.getElementById('follow-modal-list').innerHTML = rows || '<p style="text-align:center">Aucun résultat</p>';
  document.getElementById('follow-modal').style.display = 'flex';
  document.getElementById('follow-modal-label').textContent = type === 'followers' ? 'Abonnés' : 'Abonnements';
}

window.closeFollowModal = () => {
  document.getElementById('follow-modal').style.display = 'none';
};

window.startFollowing = async uid => {
  const uid2 = window.currentUser.uid;
  if (uid2 === uid) return;
  await db.collection('users').doc(uid2).update({ following: fv.arrayUnion(uid) });
  await db.collection('users').doc(uid).update({ followers: fv.arrayUnion(uid2) });
  await loadMyData();
  showProfile(uid);
};

window.stopFollowing = async uid => {
  const uid2 = window.currentUser.uid;
  if (!await showConfirm('Se désabonner ?')) return;
  await db.collection('users').doc(uid2).update({ following: fv.arrayRemove(uid) });
  await db.collection('users').doc(uid).update({ followers: fv.arrayRemove(uid2) });
  await loadMyData();
  showProfile(uid);
};

// ══════════════════ BANNER / AVATAR ══════════════════
async function syncAvatarOnZaps(uid, photoURL) {
  const postsSnapshot = await db.collection('posts').where('authorId', '==', uid).get();
  const posts = postsSnapshot.docs.filter(post => post.data().authorPhoto !== photoURL);
  const updatePhotos = async documents => {
    for (let offset = 0; offset < documents.length; offset += 500) {
      const batch = db.batch();
      documents.slice(offset, offset + 500).forEach(document => {
        batch.update(document.ref, {authorPhoto: photoURL});
      });
      await batch.commit();
    }
  };
  await updatePhotos(posts);

  const commentsSnapshot = await db.collectionGroup('comments').where('authorId', '==', uid).get();
  const comments = commentsSnapshot.docs.filter(comment =>
    comment.ref.path.startsWith('posts/') && comment.data().authorPhoto !== photoURL
  );
  await updatePhotos(comments);
}

window.handleAvatarClick = () => {
  if(currentViewProfile!==window.currentUser.uid) return;
  document.getElementById('avatar-upload-input').click();
};

window.handleDirectAvatarUpload = async e => {
  const file=e.target.files[0]; if(!file) return;
  showToast('<i class="fas fa-hourglass-half"></i> Upload avatar...');
  try {
    const photoURL=await uploadCloud(file,'zap/avatars');
    await window.currentUser.updateProfile({displayName:window.currentUserData?.displayName||window.currentUser.displayName,photoURL});
    await db.collection('users').doc(window.currentUser.uid).update({photoURL});
    let avatarSyncFailed = false;
    try {
      await syncAvatarOnZaps(window.currentUser.uid, photoURL);
    } catch(err) {
      console.error('Avatar sync error:', err);
      avatarSyncFailed = true;
    }
    await loadMyData(); updateSidebar();
    showProfile(window.currentUser.uid);
    showToast(avatarSyncFailed
      ? 'Avatar mis à jour, mais certains anciens Zaps n’ont pas pu être actualisés.'
      : '<i class="fas fa-circle-check"></i> Avatar mis à jour !');
  } catch(err){
    console.error('Avatar upload error:', err);
    showToast('Erreur upload avatar');
  }
};

// ══════════════════ EDIT VIEW ══════════════════

window.showEditView = () => {
  hideAllViews();
  document.getElementById('edit-view').style.display = 'flex';
  const u=window.currentUserData||{};
  const profileColorsAllowed = window.hasAdminPermission('profileBoxColors');
  const profileBoxColors = getProfileBoxColors(u.profileBoxColors) || {
    mode: 'gradient',
    color1: '#141923',
    color2: '#293241'
  };
  const profileColorControls = document.getElementById('edit-profile-box-colors');
  profileColorControls.hidden = !profileColorsAllowed;
  if (profileColorsAllowed) {
    document.getElementById('edit-profile-box-mode').value = profileBoxColors.mode;
    document.getElementById('edit-profile-box-color1').value = profileBoxColors.color1;
    document.getElementById('edit-profile-box-color2').value = profileBoxColors.color2;
    updateProfileBoxColorPreview();
  }
  document.getElementById('edit-name').value=u.displayName||'';
  document.getElementById('edit-handle').value=u.handle||'';
  document.getElementById('edit-bio').value=u.bio||'';
  // Games
  const games=u.favoriteGames||[];
  for(let i=0;i<3;i++){
    const g=games[i]||{};
    document.getElementById('eg-game'+(i+1)).value=g.name||'';
    document.getElementById('eg-plat'+(i+1)).value=g.platform||'';
  }
  // Platforms
  const plats=u.platforms||[];
  document.querySelectorAll('.plat-toggle').forEach(b=>{
    b.classList.toggle('active', plats.includes(b.dataset.plat));
  });
  // Social links
  const social = u.socialLinks || [];
  for (let i = 0; i < 3; i++) {
    const s = social[i] || {};
    document.getElementById('esl-plat' + (i + 1)).value = s.platform || '';
    document.getElementById('esl-url' + (i + 1)).value = s.url || '';
  }
  // Avatar preview
  const photo=safeProfileImageUrl(u.photoURL)||safeProfileImageUrl(window.currentUser.photoURL);
  const avP=document.getElementById('edit-avatar-prev');
  if (photo) {
    const img = document.createElement('img');
    img.src = photo;
    img.alt = 'Avatar';
    Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' });
    avP.replaceChildren(img);
  } else {
    avP.textContent = (u.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  }
  // Banner preview
  const banP=document.getElementById('edit-banner-preview');
  const bannerURL = safeProfileImageUrl(u.bannerURL);
  if(bannerURL){banP.style.backgroundImage=`url("${bannerURL}")`;banP.style.backgroundSize='cover';
    document.getElementById('edit-banner-label').style.opacity='.5';}
  else{banP.style.backgroundImage='';document.getElementById('edit-banner-label').style.opacity='1';}
  modalAvatarFile=null; modalBannerFile=null;
};

window.updateProfileBoxColorPreview = () => {
  const mode = document.getElementById('edit-profile-box-mode')?.value;
  const color1 = document.getElementById('edit-profile-box-color1')?.value;
  const color2 = document.getElementById('edit-profile-box-color2')?.value;
  const secondColor = document.getElementById('edit-profile-box-color2-wrap');
  const preview = document.getElementById('edit-profile-box-preview');
  if (!mode || !color1 || !color2 || !secondColor || !preview) return;
  secondColor.hidden = mode !== 'gradient';
  preview.style.background = mode === 'gradient'
    ? `linear-gradient(135deg,${color1},${color2})`
    : color1;
};

window.hideEditView = () => {
  document.getElementById('edit-view').style.display = 'none';
  showProfile(window.currentUser.uid);
};

window.previewEditAvatar = e => {
  const file=e.target.files[0]; if(!file) return;
  modalAvatarFile=file;
  const rd=new FileReader(); rd.onload=ev=>{
    const avP=document.getElementById('edit-avatar-prev');
    avP.innerHTML=`<img src="${ev.target.result}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`;
  }; rd.readAsDataURL(file);
};

window.previewEditBanner = e => {
  const file=e.target.files[0]; if(!file) return;
  modalBannerFile=file;
  const rd=new FileReader(); rd.onload=ev=>{
    const bp=document.getElementById('edit-banner-preview');
    bp.style.backgroundImage=`url(${ev.target.result})`; bp.style.backgroundSize='cover';
    document.getElementById('edit-banner-label').style.opacity='.3';
  }; rd.readAsDataURL(file);
};

window.saveProfile = async () => {
  const name=document.getElementById('edit-name').value.trim();
  const handle=document.getElementById('edit-handle').value.trim().toLowerCase();
  const bio=document.getElementById('edit-bio').value.trim();
  if(!name||!handle){showToast("Nom et identifiant requis.");return;}
  if(handle.length < 3 || handle.length > 30 || !/^[a-z0-9_.-]+$/i.test(handle)){showToast("L’identifiant doit contenir 3 à 30 lettres, chiffres, points, tirets ou tirets bas.");return;}
  const btn=document.getElementById('save-profile-btn');
  btn.innerHTML='<i class="fas fa-hourglass-half"></i>...'; btn.disabled=true;
  let avatarSyncFailed = false;
  try {
    let photoURL=window.currentUserData?.photoURL||window.currentUser.photoURL||null;
    let bannerURL=window.currentUserData?.bannerURL||null;
    if(modalAvatarFile){photoURL=await uploadCloud(modalAvatarFile,'zap/avatars');await window.currentUser.updateProfile({displayName:name,photoURL});}
    if(modalBannerFile){bannerURL=await uploadCloud(modalBannerFile,'zap/banners');}
    // Games
    const favoriteGames = [];
    for(let i=1;i<=3;i++){
      const gn = document.getElementById('eg-game'+i).value.trim();
      if (gn) favoriteGames.push({ name: gn, platform: document.getElementById('eg-plat'+i).value });
    }
    // Platforms
    const platforms = [];
    document.querySelectorAll('.plat-toggle.active').forEach(b => platforms.push(b.dataset.plat));
    // Social links
    const socialLinks = [];
    for (let i = 1; i <= 3; i++) {
      const plat = document.getElementById('esl-plat' + i).value;
      const url = document.getElementById('esl-url' + i).value.trim();
      if (plat && url) socialLinks.push({ platform: plat, url });
    }
    const profileUpdate = {displayName:name,handle,bio,photoURL,bannerURL,favoriteGames,platforms,socialLinks};
    if (window.hasAdminPermission('profileBoxColors')) {
      const mode = document.getElementById('edit-profile-box-mode').value;
      const color1 = document.getElementById('edit-profile-box-color1').value;
      const color2 = document.getElementById('edit-profile-box-color2').value;
      if (!['solid', 'gradient'].includes(mode) || !/^#[0-9a-f]{6}$/i.test(color1)
        || (mode === 'gradient' && !/^#[0-9a-f]{6}$/i.test(color2))) {
        throw new Error('Les couleurs de la box de profil sont invalides.');
      }
      profileUpdate.profileBoxColors = { mode, color1, color2: mode === 'gradient' ? color2 : color1 };
    }
    const userRef = db.collection('users').doc(window.currentUser.uid);
    await db.runTransaction(async transaction => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists) throw new Error('Profil utilisateur introuvable.');
      const currentHandle = userSnap.data().handle;
      const handleChanged = currentHandle !== handle;
      let nextHandleRef = null;
      let nextHandleSnap = null;
      let previousHandleRef = null;
      let previousHandleSnap = null;
      if (handleChanged) {
        nextHandleRef = db.collection('handles').doc(handle);
        const reads = [transaction.get(nextHandleRef)];
        if (typeof currentHandle === 'string' && currentHandle) {
          previousHandleRef = db.collection('handles').doc(currentHandle);
          reads.push(transaction.get(previousHandleRef));
        }
        const snapshots = await Promise.all(reads);
        nextHandleSnap = snapshots[0];
        previousHandleSnap = snapshots[1] || null;
        if (nextHandleSnap.exists && nextHandleSnap.data().uid !== window.currentUser.uid) {
          throw new Error('Cet identifiant est déjà utilisé.');
        }
      }
      transaction.update(userRef, profileUpdate);
      if (handleChanged && nextHandleRef && !nextHandleSnap.exists) {
        transaction.set(nextHandleRef, { uid: window.currentUser.uid });
      }
      if (handleChanged && previousHandleRef && previousHandleSnap?.exists
        && previousHandleSnap.data().uid === window.currentUser.uid) {
        transaction.delete(previousHandleRef);
      }
    });
    if(modalAvatarFile) {
      try {
        await syncAvatarOnZaps(window.currentUser.uid, photoURL);
      } catch(err) {
        console.error('Avatar sync error:', err);
        avatarSyncFailed = true;
      }
    }
    if(!modalAvatarFile) await window.currentUser.updateProfile({displayName:name});
    await loadMyData(); updateSidebar(); hideEditView();
    showToast(avatarSyncFailed
      ? 'Profil mis à jour, mais certains anciens Zaps n’ont pas pu être actualisés.'
      : '<i class="fas fa-circle-check"></i> Profil mis à jour !');
  } catch(err){showToast('Erreur : '+err.message);}
  finally{btn.innerHTML='<i class="fas fa-floppy-disk"></i> Sauvegarder';btn.disabled=false;}
};

// ══════════════════ GALERIE ══════════════════
function loadProfileGallery() {
  const c = document.getElementById('profile-gallery-container');
  if (!c) return;
  if (!currentViewProfile) {
    c.innerHTML = '<div class="empty-state"><p>Profil en cours de chargement.</p></div>';
    return;
  }
  if (!window.currentUser) {
    c.innerHTML = '<div class="empty-state"><p>Connecte-toi pour voir cette galerie.</p></div>';
    return;
  }
  c.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const publicGallery = db.collection('posts')
    .where('authorId', '==', currentViewProfile)
    .where('status', '==', 'approved')
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();
  const circleGallery = db.collection('posts')
    .where('authorId', '==', currentViewProfile)
    .where('status', '==', 'approved_circle')
    .where('allowedViewerIds', 'array-contains', window.currentUser.uid)
    .orderBy('createdAt', 'desc').limit(50).get();
  Promise.allSettled([publicGallery, circleGallery]).then(results => {
    c.innerHTML = '';
    const docsById = new Map();
    const errors = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        result.value.docs.forEach(doc => docsById.set(doc.id, doc));
      } else {
        const queryName = index === 0 ? 'public' : 'circle';
        console.error(`Profile ${queryName} gallery loading error:`, result.reason);
        errors.push(result.reason);
      }
    });
    const imgs = [];
    [...docsById.values()]
      .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
      .forEach(doc => {
        const data = doc.data();
        if (data.imageURL || data.videoURL) {
          imgs.push({ id: doc.id, url: data.imageURL || data.videoURL, isVideo: !!data.videoURL, text: data.text });
        }
      });
    if (!imgs.length && !errors.length) {
      c.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-image"></i></div><p>Aucune image à afficher</p></div>';
      return;
    }
    imgs.forEach(item => {
      const div = document.createElement('div');
      div.className = 'gallery-item';
      if (item.isVideo) {
        div.innerHTML = `<video src="${item.url}" class="gallery-media" loading="lazy" preload="metadata"></video><div class="gallery-play"><i class="fas fa-play"></i></div>`;
        div.onclick = () => openLightbox(item.url, true);
      } else {
        div.innerHTML = `<img src="${item.url}" alt="Photo" class="gallery-media" loading="lazy" onclick="openLightbox('${item.url}', false)"/>`;
      }
      c.appendChild(div);
    });
    if (errors.length) {
      const warning = document.createElement('div');
      warning.className = 'empty-state';
      warning.setAttribute('role', 'alert');
      warning.textContent = imgs.length
        ? 'Certaines photos n’ont pas pu être chargées.'
        : 'Impossible de charger la galerie.';
      c.appendChild(warning);
    }
  }).catch(error => {
    console.error('Profile gallery rendering error:', error);
    c.innerHTML = '<div class="empty-state"><p>Impossible de charger la galerie.</p></div>';
  });
}
