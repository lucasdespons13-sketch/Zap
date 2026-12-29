// ════════════════════ VIDÉOS VERTICALES ════════════════════
let verticalVideoSearch = '';
let verticalVideoDocs = [];
let verticalVideoSort = 'popular';
let verticalVideoStatus = 'all';
let verticalVideoViewSession = new Set();
let verticalVideoSeenUserId = null;
let verticalVideoSeenIds = new Set();

function verticalVideoHistoryKey() {
  return `zap-seen-shorts:${window.currentUser?.uid || 'guest'}`;
}

function getSeenVerticalVideoIds() {
  const userId = window.currentUser?.uid || 'guest';
  if (verticalVideoSeenUserId === userId) return verticalVideoSeenIds;
  verticalVideoSeenUserId = userId;
  try {
    const stored = JSON.parse(sessionStorage.getItem(verticalVideoHistoryKey()) || '[]');
    if (!Array.isArray(stored)) throw new Error('Invalid Shorts history format.');
    verticalVideoSeenIds = new Set(stored.filter(id => typeof id === 'string'));
  } catch (error) {
    console.warn('Shorts history load error:', error);
    verticalVideoSeenIds = new Set();
  }
  return verticalVideoSeenIds;
}

function markVerticalVideoSeen(videoId) {
  const seenIds = getSeenVerticalVideoIds();
  if (seenIds.has(videoId)) return;
  seenIds.add(videoId);
  try {
    sessionStorage.setItem(verticalVideoHistoryKey(), JSON.stringify([...seenIds]));
  } catch (error) {
    console.warn('Shorts history save error:', error);
  }
}

window.resetVerticalVideoHistory = () => {
  getSeenVerticalVideoIds().clear();
  try {
    sessionStorage.removeItem(verticalVideoHistoryKey());
  } catch (error) {
    console.error('Shorts history reset error:', error);
    showToast('Impossible de réinitialiser l’historique des vidéos.');
  }
  renderVerticalVideos();
};

window.showVideos = async () => {
  hideAllViews();
  const view = document.getElementById('videos-view');
  if (!view) return;
  const list = document.getElementById('vertical-videos-list');
  if (list) list.scrollTop = 0;
  view.style.display = 'block';
  setNavActive('nav-videos');
  await loadVerticalVideos();
};

window.showCreatorStats = async () => {
  hideAllViews();
  const view = document.getElementById('creator-stats-view');
  if (!view) return;
  view.style.display = 'block';
  setNavActive('nav-videos');
  await loadCreatorStats();
};

async function loadCreatorStats() {
  const panel = document.getElementById('creator-stats-content');
  if (!panel) return;
  const uid = window.currentUser?.uid;
  if (!uid) {
    panel.innerHTML = '<div class="empty-state"><p>Connecte-toi pour consulter tes statistiques.</p></div>';
    return;
  }
  panel.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Chargement de tes statistiques...</div>';
  try {
    const snap = await db.collection('verticalVideos').where('authorId', '==', uid).get();
    const videos = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(video => !video.videoType || video.videoType === 'short');
    const totals = videos.reduce((result, video) => {
      const status = video.status === 'pending' ? 'pending' : video.status === 'scheduled' ? 'scheduled' : video.status === 'rejected' ? 'rejected' : 'published';
      result[status]++;
      result.views += Number.isSafeInteger(video.views) && video.views > 0 ? video.views : 0;
      result.likes += Array.isArray(video.likes) ? video.likes.length : 0;
      result.comments += Number.isSafeInteger(video.commentCount) && video.commentCount > 0 ? video.commentCount : 0;
      return result;
    }, { published: 0, pending: 0, scheduled: 0, rejected: 0, views: 0, likes: 0, comments: 0 });
    const bestVideos = [...videos].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
    const metrics = [
      ['Shorts', videos.length, 'fa-film'],
      ['Publiés', totals.published, 'fa-circle-check'],
      ['En attente', totals.pending, 'fa-hourglass-half'],
      ['Programmés', totals.scheduled, 'fa-calendar-check'],
      ['Rejetés', totals.rejected, 'fa-circle-xmark'],
      ['Vues', totals.views, 'fa-eye'],
      ['Likes', totals.likes, 'fa-heart'],
      ['Commentaires', totals.comments, 'fa-comment']
    ];
    const metricCards = metrics.map(([label, value, icon]) =>
      `<div class="creator-short-stat"><i class="fas ${icon}" aria-hidden="true"></i><strong>${Number(value).toLocaleString('fr-FR')}</strong><span>${label}</span></div>`
    ).join('');
    const bestList = bestVideos.length
      ? `<ol class="creator-short-best-list">${bestVideos.map(video => `<li><span>${escH(video.title || 'Short sans titre')}</span><strong><i class="fas fa-eye" aria-hidden="true"></i> ${Number(video.views || 0).toLocaleString('fr-FR')}</strong></li>`).join('')}</ol>`
      : '<p class="creator-short-empty">Publie ton premier Short pour commencer à suivre ses performances.</p>';
    panel.innerHTML = `<div class="creator-short-stats-grid">${metricCards}</div><div class="creator-short-best"><h3><i class="fas fa-chart-line" aria-hidden="true"></i> Tes Shorts les plus vus</h3>${bestList}</div>`;
  } catch (error) {
    console.error('Creator short statistics loading error:', error);
    panel.innerHTML = '<div class="empty-state"><p>Impossible de charger tes statistiques pour le moment.</p></div>';
  }
}

window.onVerticalVideoSearch = () => {
  verticalVideoSearch = (document.getElementById('vertical-video-search')?.value || '').trim().toLowerCase();
  renderVerticalVideos();
};

window.onVerticalVideoSort = () => {
  verticalVideoSort = document.getElementById('vertical-video-sort')?.value || 'popular';
  renderVerticalVideos();
};

window.onVerticalVideoStatus = () => {
  verticalVideoStatus = document.getElementById('vertical-video-status')?.value || 'all';
  renderVerticalVideos();
};

function updateVerticalVideoNavigation() {
  const list = document.getElementById('vertical-videos-list');
  const navigation = document.getElementById('vertical-video-navigation');
  if (!list || !navigation) return;
  const cards = [...list.querySelectorAll('.vertical-video-card')];
  navigation.hidden = cards.length < 2;
  if (!cards.length) return;
  const listCenter = list.getBoundingClientRect().top + list.clientHeight / 2;
  const activeIndex = cards.reduce((nearest, card, index) => {
    const distance = Math.abs(card.getBoundingClientRect().top + card.clientHeight / 2 - listCenter);
    return distance < nearest.distance ? { index, distance } : nearest;
  }, { index: 0, distance: Infinity }).index;
  document.getElementById('vertical-video-previous').disabled = activeIndex === 0;
  document.getElementById('vertical-video-next').disabled = activeIndex === cards.length - 1;
}

window.navigateVerticalVideo = direction => {
  const list = document.getElementById('vertical-videos-list');
  if (!list) return;
  const cards = [...list.querySelectorAll('.vertical-video-card')];
  if (cards.length < 2) return;
  const listCenter = list.getBoundingClientRect().top + list.clientHeight / 2;
  const activeIndex = cards.reduce((nearest, card, index) => {
    const distance = Math.abs(card.getBoundingClientRect().top + card.clientHeight / 2 - listCenter);
    return distance < nearest.distance ? { index, distance } : nearest;
  }, { index: 0, distance: Infinity }).index;
  const targetIndex = Math.max(0, Math.min(cards.length - 1, activeIndex + Math.sign(direction)));
  if (targetIndex === activeIndex) return;
  const top = cards[targetIndex].getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  list.scrollTo({ top, behavior: 'smooth' });
};

async function loadVerticalVideos() {
  const list = document.getElementById('vertical-videos-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Chargement...</div>';
  try {
    const [publicSnap, ownSnap] = await Promise.all([
      db.collection('verticalVideos').where('status', '==', 'approved').get(),
      window.currentUser
        ? db.collection('verticalVideos').where('authorId', '==', window.currentUser.uid).limit(100).get()
        : Promise.resolve(null)
    ]);
    const publicVideos = publicSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      .slice(0, 100);
    const videosById = new Map();
    [...publicVideos, ...(ownSnap?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [])]
      .forEach(video => videosById.set(video.id, video));
    verticalVideoDocs = [...videosById.values()].filter(video =>
      video.status === 'approved' || video.status === 'scheduled'
      || video.status === 'pending' || video.status === 'rejected'
    );
    verticalVideoDocs.sort((a, b) => verticalVideoSort === 'recent'
      ? (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
      : (b.views || 0) - (a.views || 0));
    renderVerticalVideos();
  } catch (error) {
    console.error('Vertical videos loading error:', error);
    const message = error.code === 'failed-precondition'
      ? 'La requête Firestore a échoué. Vérifie la configuration du projet puis réessaie.'
      : error.code === 'permission-denied'
        ? 'Les règles Firestore bloquent la lecture de ces vidéos.'
        : 'Vérifie ta connexion puis réessaie.';
    list.innerHTML = `<div class="empty-state"><p>${escH(message)}</p></div>`;
  }
}

function renderVerticalVideos() {
  const list = document.getElementById('vertical-videos-list');
  if (!list) return;
  const matchingVideos = verticalVideoDocs.filter(video => {
    const haystack = `${video.title || ''} ${video.description || ''} ${video.authorName || ''}`
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const query = verticalVideoSearch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matchesSearch = !query || haystack.includes(query);
    const status = ['pending', 'scheduled', 'rejected'].includes(video.status) ? video.status : 'approved';
    return matchesSearch && (verticalVideoStatus === 'all' || status === verticalVideoStatus);
  });
  const seenIds = getSeenVerticalVideoIds();
  const filtered = matchingVideos.filter(video => !seenIds.has(video.id));
  filtered.sort((a, b) => {
    if (verticalVideoSort === 'recent') {
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    }
    const metric = verticalVideoSort === 'liked'
      ? video => Array.isArray(video.likes) ? video.likes.length : 0
      : verticalVideoSort === 'commented'
        ? video => video.commentCount || 0
        : video => video.views || 0;
    return metric(b) - metric(a);
  });
  list._playbackObserver?.disconnect();
  list._playbackObserver = null;
  list._visibleVerticalVideoRatios = new Map();
  list.querySelectorAll('.vertical-video-player').forEach(player => player.pause());
  if (list.dataset.navigationReady !== 'true') {
    list.addEventListener('scroll', updateVerticalVideoNavigation, { passive: true });
    list.dataset.navigationReady = 'true';
  }
  list.innerHTML = '';
  if (!filtered.length) {
    if (matchingVideos.length) {
      list.innerHTML = `<div class="videos-filter-empty"><p>Tu as déjà vu toutes les vidéos de cette sélection.</p><button class="btn-sm btn-sm-ghost" type="button" onclick="resetVerticalVideoHistory()">Revoir les vidéos</button></div>`;
      updateVerticalVideoNavigation();
      return;
    }
    if (verticalVideoSearch || verticalVideoStatus !== 'all') {
      list.innerHTML = `<div class="videos-filter-empty"><p>Aucune vidéo ne correspond à tes critères.</p><button class="btn-sm btn-sm-ghost" type="button" onclick="resetVerticalVideoFilters()">Effacer les filtres</button></div>`;
      updateVerticalVideoNavigation();
      return;
    }
    const hasOwnPending = verticalVideoDocs.some(video => video.authorId === window.currentUser?.uid && video.status === 'pending');
    const hasOwnRejected = verticalVideoDocs.some(video => video.authorId === window.currentUser?.uid && video.status === 'rejected');
    const message = verticalVideoSearch
      ? 'Aucun résultat pour cette recherche.'
      : hasOwnPending
        ? 'Ta vidéo attend encore la validation de la modération.'
        : hasOwnRejected
          ? 'Ta dernière vidéo a été rejetée par la modération.'
          : 'Aucune vidéo publiée pour le moment.';
      list.innerHTML = `<div class="videos-empty-state"><div class="videos-empty-visual"><div class="videos-empty-orbit videos-empty-orbit-one"></div><div class="videos-empty-orbit videos-empty-orbit-two"></div><div class="videos-empty-icon"><i class="fas fa-film"></i></div><span class="videos-empty-label">ZAP / VIDEO</span></div><div class="videos-empty-copy"><span class="videos-empty-kicker">Ton espace créatif</span><strong>${message}</strong><span>${verticalVideoSearch ? 'Essaie un autre mot-clé.' : 'Publie un Short vertical et partage-le avec la communauté.'}</span><button class="btn-sm btn-sm-zap" type="button" onclick="document.getElementById('vertical-video-upload-modal').classList.add('open')"><i class="fas fa-plus"></i> Publier un Short</button></div></div>`;
    updateVerticalVideoNavigation();
    return;
  }
  filtered.forEach(video => list.appendChild(buildVerticalVideoCard(video)));
  updateVerticalVideoNavigation();
}

window.resetVerticalVideoFilters = () => {
  const search = document.getElementById('vertical-video-search');
  const status = document.getElementById('vertical-video-status');
  const sort = document.getElementById('vertical-video-sort');
  if (search) search.value = '';
  if (status) status.value = 'all';
  if (sort) sort.value = 'popular';
  verticalVideoSearch = '';
  verticalVideoStatus = 'all';
  verticalVideoSort = 'popular';
  renderVerticalVideos();
};

function observeVerticalVideoPlayback(list, card) {
  if (!list._playbackObserver) {
    const visibleRatios = list._visibleVerticalVideoRatios || new Map();
    list._visibleVerticalVideoRatios = visibleRatios;
    list._playbackObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visibleRatios.set(entry.target, entry.intersectionRatio);
        else visibleRatios.delete(entry.target);
      });
      const listCenter = list.getBoundingClientRect().top + list.clientHeight / 2;
      const activeCard = [...visibleRatios.entries()]
        .filter(([candidate, ratio]) => candidate.isConnected && ratio >= 0.65)
        .sort((left, right) => {
          const ratioDifference = right[1] - left[1];
          if (ratioDifference) return ratioDifference;
          const leftCenter = left[0].getBoundingClientRect().top + left[0].clientHeight / 2;
          const rightCenter = right[0].getBoundingClientRect().top + right[0].clientHeight / 2;
          return Math.abs(leftCenter - listCenter) - Math.abs(rightCenter - listCenter);
        })[0]?.[0];
      list.querySelectorAll('.vertical-video-player').forEach(player => {
        const playerCard = player.closest('.vertical-video-card');
        if (playerCard === activeCard) {
          if (player.paused) player.play().catch(() => playerCard.classList.add('vertical-video-needs-tap'));
        } else {
          player.pause();
        }
      });
    }, { root: list, threshold: [0, 0.65, 1] });
  }
  list._playbackObserver.observe(card);
}

function buildVerticalVideoCard(video) {
  const card = document.createElement('article');
  card.className = 'vertical-video-card';
  card.id = `video-${video.id}`;
  const liked = (video.likes || []).includes(window.currentUser.uid);
  const statusLabel = video.status === 'pending'
    ? 'En attente de modération'
    : video.status === 'scheduled'
      ? `Programmée pour ${video.scheduledAt?.toDate ? video.scheduledAt.toDate().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'bientôt'}`
      : video.status === 'rejected' ? 'Vidéo rejetée' : '';
  const isPublished = !video.status || video.status === 'approved';
  card.innerHTML = `
    <div class="vertical-short-stage">
      <video class="vertical-video-player" src="${escH(video.videoUrl)}" playsinline preload="none" loop tabindex="0" aria-label="${escH(video.title || 'Short')}"></video>
      <div class="short-video-shade" aria-hidden="true"></div>
      <button class="short-play-toggle" type="button" aria-label="Lire la vidéo"><i class="fas fa-play"></i></button>
      ${video.authorId === window.currentUser?.uid && statusLabel ? `<div class="vertical-video-status ${video.status}"><i class="fas ${video.status === 'scheduled' ? 'fa-calendar-check' : 'fa-hourglass-half'}"></i> ${escH(statusLabel)}</div>` : ''}
      ${isPublished ? `<div class="vertical-video-actions">
        <button class="vertical-video-like ${liked ? 'liked' : ''}" aria-label="Aimer cette vidéo" onclick="toggleVerticalVideoLike('${video.id}', this)"><i class="fa${liked ? 's' : 'r'} fa-heart"></i><span>${(video.likes || []).length}</span></button>
        <button aria-label="Commenter" title="Commenter" onclick="toggleVerticalVideoComments('${video.id}')"><i class="fas fa-comments"></i></button>
        <button aria-label="Partager" title="Partager" onclick="shareVerticalVideo('${video.id}')"><i class="fas fa-share-nodes"></i></button>
        <button aria-label="Signaler" title="Signaler" onclick="reportVerticalVideo('${video.id}')"><i class="fas fa-flag"></i></button>
      </div>
      <div class="vertical-video-comments" id="vertical-comments-${video.id}" hidden><div class="vertical-comments-list"></div><div class="vertical-comment-form"><input maxlength="300" placeholder="Écrire un commentaire..."><button onclick="addVerticalVideoComment('${video.id}', this)" aria-label="Envoyer le commentaire"><i class="fas fa-paper-plane"></i></button></div></div>` : ''}
      <div class="vertical-video-info">
        <div class="vertical-video-author"><i class="fas fa-user"></i> ${escH(video.authorName || 'Anonyme')}${identityBadgesHTML(video)}</div>
        <h2>${escH(video.title || 'Vidéo')}</h2>
        <p>${escH(video.description || '')}</p>
        <div class="vertical-video-stats"><span class="vertical-video-view-count"><i class="fas fa-eye"></i> ${video.views || 0}</span><span class="vertical-video-comments-count"><i class="fas fa-comment"></i> ${video.commentCount || 0}</span></div>
      </div>
      <div class="short-video-controls">
        <button class="short-inline-play-toggle" type="button" aria-label="Lire la vidéo" title="Lecture / pause"><i class="fas fa-play"></i></button>
        <span class="short-video-current-time">0:00</span>
        <button class="short-mute-toggle" type="button" aria-label="Activer le son"><i class="fas fa-volume-xmark"></i></button>
        <input class="short-video-progress" type="range" min="0" max="100" value="0" aria-label="Progression de la vidéo">
        <span class="short-video-duration">0:00</span>
        <button class="short-fullscreen-toggle" type="button" aria-label="Plein écran"><i class="fas fa-expand"></i></button>
      </div>
    </div>`;
  const player = card.querySelector('video');
  const playButton = card.querySelector('.short-play-toggle');
  const inlinePlayButton = card.querySelector('.short-inline-play-toggle');
  const muteButton = card.querySelector('.short-mute-toggle');
  const progress = card.querySelector('.short-video-progress');
  const currentTimeLabel = card.querySelector('.short-video-current-time');
  const durationLabel = card.querySelector('.short-video-duration');
  const formatVideoTime = seconds => {
    const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    return `${Math.floor(safeSeconds / 60)}:${String(Math.floor(safeSeconds % 60)).padStart(2, '0')}`;
  };
  const updatePlaybackControls = () => {
    const playing = !player.paused && !player.ended;
    [playButton, inlinePlayButton].forEach(button => {
      button.innerHTML = `<i class="fas fa-${playing ? 'pause' : 'play'}"></i>`;
      button.setAttribute('aria-label', playing ? 'Mettre en pause' : 'Lire la vidéo');
    });
    card.classList.toggle('is-playing', playing);
    playButton.tabIndex = playing ? -1 : 0;
    if (playing) card.classList.remove('vertical-video-needs-tap');
  };
  const togglePlayback = () => {
    if (player.paused) player.play().catch(() => card.classList.add('vertical-video-needs-tap'));
    else player.pause();
  };
  const updateTimeline = () => {
    currentTimeLabel.textContent = formatVideoTime(player.currentTime);
    durationLabel.textContent = formatVideoTime(player.duration);
    if (Number.isFinite(player.duration) && player.duration > 0) {
      if (document.activeElement !== progress) progress.value = String(player.currentTime / player.duration * 100);
      progress.setAttribute('aria-valuetext', `${formatVideoTime(player.currentTime)} sur ${formatVideoTime(player.duration)}`);
    } else {
      progress.value = '0';
      progress.setAttribute('aria-valuetext', 'Durée inconnue');
    }
  };
  player.muted = true;
  player.setAttribute('controlslist', 'nodownload noplaybackrate noremoteplayback');
  player.disablePictureInPicture = true;
  player.disableRemotePlayback = true;
  player.addEventListener('contextmenu', event => event.preventDefault());
  playButton.addEventListener('click', togglePlayback);
  inlinePlayButton.addEventListener('click', togglePlayback);
  player.addEventListener('click', togglePlayback);
  player.addEventListener('keydown', event => {
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      togglePlayback();
    }
  });
  muteButton.addEventListener('click', () => {
    player.muted = !player.muted;
    muteButton.innerHTML = `<i class="fas fa-${player.muted ? 'volume-xmark' : 'volume-high'}"></i>`;
    muteButton.setAttribute('aria-label', player.muted ? 'Activer le son' : 'Couper le son');
  });
  card.querySelector('.short-fullscreen-toggle').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === card.querySelector('.vertical-short-stage')) await document.exitFullscreen();
      else await card.querySelector('.vertical-short-stage').requestFullscreen();
    } catch (error) {
      console.error('Short fullscreen error:', error);
      showToast('Le plein écran n’est pas disponible dans cette application.');
    }
  });
  progress.addEventListener('input', () => {
    if (Number.isFinite(player.duration) && player.duration > 0) {
      player.currentTime = player.duration * Number(progress.value) / 100;
      currentTimeLabel.textContent = formatVideoTime(player.currentTime);
    }
  });
  ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked'].forEach(eventName => player.addEventListener(eventName, updateTimeline));
  updateTimeline();
  player.addEventListener('play', () => {
    updatePlaybackControls();
    if (isPublished && card.closest('.vertical-videos-list')) markVerticalVideoSeen(video.id);
    const viewKey = `${window.currentUser?.uid}:${video.id}`;
    if (!window.currentUser?.uid || verticalVideoViewSession.has(viewKey)) return;
    verticalVideoViewSession.add(viewKey);
    db.collection('verticalVideos').doc(video.id).update({ views: fv.increment(1) }).then(() => {
      video.views = (video.views || 0) + 1;
      const count = card.querySelector('.vertical-video-view-count');
      if (count) count.innerHTML = `<i class="fas fa-eye"></i> ${video.views}`;
    }).catch(error => {
      verticalVideoViewSession.delete(viewKey);
      console.error('Short view tracking error:', error);
    });
  });
  player.addEventListener('pause', updatePlaybackControls);
  player.addEventListener('ended', updatePlaybackControls);
  const list = card.closest('.vertical-videos-list, .profile-video-likes-list');
  if ('IntersectionObserver' in window && list) {
    observeVerticalVideoPlayback(list, card);
  }
  return card;
}

window.toggleVerticalVideoLike = async (id, button) => {
  const ref = db.collection('verticalVideos').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return;
  const likes = snap.data().likes || [];
  const liked = likes.includes(window.currentUser.uid);
  await ref.update({ likes: liked ? fv.arrayRemove(window.currentUser.uid) : fv.arrayUnion(window.currentUser.uid) });
  if (!liked && snap.data().authorId !== window.currentUser.uid) createNotification(snap.data().authorId, 'like', { postId: id, contentType: 'video' });
  button.classList.toggle('liked', !liked);
  button.querySelector('i').className = `fa${liked ? 'r' : 's'} fa-heart`;
  button.querySelector('span').textContent = likes.length + (liked ? -1 : 1);
};

window.shareVerticalVideo = async id => {
  const url = `${window.location.origin}/?video=${encodeURIComponent(id)}`;
  try {
    if (navigator.share) await navigator.share({ title: 'ZAP', text: 'Découvre cette vidéo sur ZAP !', url });
    else { await navigator.clipboard.writeText(url); showToast('<i class="fas fa-link"></i> Lien de la vidéo copié !'); }
  } catch (error) { if (error.name !== 'AbortError') showToast('Impossible de partager cette vidéo.'); }
};

window.reportVerticalVideo = async id => {
  const snap = await db.collection('verticalVideos').doc(id).get();
  if (!snap.exists) return;
  const video = snap.data();
  const reason = prompt('Pourquoi signalez-vous cette vidéo ?\n(Ex: contenu inapproprié, harcèlement, spam)');
  if (!reason?.trim()) return;
  try {
    await db.collection('reports').add({
      videoId: id, authorName: video.authorName || 'Anonyme', reportedBy: window.currentUser.uid,
      reporterName: window.currentUserData?.displayName || 'Anonyme', reason: reason.trim(), status: 'pending', createdAt: fv.serverTimestamp()
    });
    showToast('<i class="fas fa-flag"></i> Signalement vidéo envoyé.');
  } catch (error) { showToast('Erreur lors du signalement.'); }
};

window.toggleVerticalVideoComments = async id => {
  const box = document.getElementById('vertical-comments-' + id);
  if (!box) return;
  box.hidden = !box.hidden;
  if (!box.hidden) await loadVerticalVideoComments(id, box);
};

async function loadVerticalVideoComments(id, box) {
  const list = box.querySelector('.vertical-comments-list');
  const snap = await db.collection('verticalVideos').doc(id).collection('comments').orderBy('createdAt', 'asc').limit(50).get();
  list.innerHTML = snap.empty ? '<div class="vertical-comments-empty">Aucun commentaire.</div>' : '';
  snap.forEach(doc => {
    const comment = doc.data();
    const row = document.createElement('div');
    row.className = 'vertical-comment';
    row.innerHTML = `<strong>${escH(comment.authorName || 'Anonyme')}${identityBadgesHTML(comment)}</strong><span>${escH(comment.text || '')}</span>`;
    list.appendChild(row);
  });
}

window.addVerticalVideoComment = async (id, button) => {
  const input = button.parentElement.querySelector('input');
  const text = input.value.trim();
  if (!text) return;
  const user = window.currentUserData || {};
  const videoSnap = await db.collection('verticalVideos').doc(id).get();
  await db.collection('verticalVideos').doc(id).collection('comments').add({
    authorId: window.currentUser.uid,
    authorName: user.displayName || window.currentUser.displayName || 'Anonyme',
    authorGrade: effectiveGrade(user), authorVerified: user.verified === true,
    authorTeamMember: user.teamMember === true, text, createdAt: fv.serverTimestamp()
  });
  if (videoSnap.exists && videoSnap.data().authorId !== window.currentUser.uid) createNotification(videoSnap.data().authorId, 'comment', { postId: id, contentType: 'video', excerpt: text.slice(0, 100) });
  await db.collection('verticalVideos').doc(id).update({ commentCount: fv.increment(1) });
  input.value = '';
  await loadVerticalVideoComments(id, button.closest('.vertical-video-comments'));
};

window.uploadVerticalVideo = async event => {
  event.preventDefault();
  const form = event.target;
  const file = document.getElementById('vertical-video-file').files[0];
  const title = document.getElementById('vertical-video-title').value.trim();
  const description = document.getElementById('vertical-video-description').value.trim();
  const error = document.getElementById('vertical-video-upload-error');
  const submit = form.querySelector('button[type="submit"]');
  error.textContent = '';
  if (!file || !title) { error.textContent = 'Une vidéo et un titre sont requis.'; return; }
  if (!file.type.startsWith('video/')) { error.textContent = 'Le fichier doit être une vidéo.'; return; }
  if (file.size > 100 * 1024 * 1024) { error.textContent = 'La vidéo ne doit pas dépasser 100 Mo avec le stockage actuel.'; return; }
  submit.disabled = true;
  let uploadStep = 'lecture de la vidéo';
  try {
    const dimensions = await getVideoDimensions(file);
    if (!dimensions.width || !dimensions.height) throw new Error('metadata');
    if (dimensions.width >= dimensions.height) throw new Error('vertical');
    uploadStep = 'envoi vers le stockage vidéo';
    const videoUrl = await uploadCloud(file, 'zap/vertical-videos', 'video');
    uploadStep = 'enregistrement de la vidéo';
    const user = window.currentUserData || {};
    const videoData = {
      title, description, videoUrl, authorId: window.currentUser.uid,
      authorName: user.displayName || window.currentUser.displayName || 'Anonyme',
      authorGrade: effectiveGrade(user), authorVerified: user.verified === true,
      authorTeamMember: user.teamMember === true,
      likes: [], views: 0, commentCount: 0, status: 'pending', createdAt: fv.serverTimestamp()
    };
    await db.collection('verticalVideos').add(videoData);
    checkContentAchievements().catch(console.error);
    form.reset();
    document.getElementById('vertical-video-upload-modal').classList.remove('open');
    await Promise.all([loadVerticalVideos(), loadMyShortDashboard()]);
    showToast('Short envoyé à la modération.');
  } catch (errorValue) {
    console.error(errorValue);
    if (errorValue.message === 'vertical') error.textContent = 'La vidéo doit être au format vertical.';
    else if (errorValue.message === 'metadata') error.textContent = 'Le navigateur ne peut pas lire les dimensions de cette vidéo. Essaie un fichier MP4.';
    else if (errorValue.code === 'permission-denied') error.textContent = 'Firebase refuse l’enregistrement. Publie les nouvelles règles Firestore puis réessaie.';
    else if (uploadStep === 'envoi vers le stockage vidéo') {
      const detail = String(errorValue.message || '').replace(/^Upload échoué\s*:\s*/i, '').slice(0, 220);
      error.textContent = `Échec Cloudinary : ${detail || 'aucune réponse. Vérifie le preset vidéo et la connexion.'}`;
    }
    else error.textContent = `Erreur pendant ${uploadStep}.`;
  } finally { submit.disabled = false; }
};

function getVideoDimensions(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    video.preload = 'metadata';
    video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve({ width: video.videoWidth, height: video.videoHeight }); };
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error('metadata')); };
    video.src = url;
  });
}
