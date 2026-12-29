// ================= LIVE =================
let liveRoomsUnsub = null;
let liveRoomUnsub = null;
let liveChatUnsub = null;
let liveReactionUnsub = null;
let liveParticipantUnsub = null;
let liveOwnParticipantUnsub = null;
let liveRoomId = null;
let liveRoomData = null;
let liveIsHost = false;
let liveLocalStream = null;
let liveScreenStream = null;
let livePeers = {};
let liveProcessedOffers = {};
let liveCandidateUnsubs = {};
let liveCreationPending = false;
const LIVE_TEMPORARILY_DISABLED = true;

const liveUser = () => window.currentUserData || {};
const liveName = () => liveUser().displayName || window.currentUser?.displayName || 'Utilisateur';
const livePhoto = () => liveUser().photoURL || window.currentUser?.photoURL || null;

window.showLive = async () => {
  if (!window.currentUser) return;
  hideAllViews();
  const view = document.getElementById('live-view');
  if (!view) return;
  view.style.display = 'block';
  setNavActive('nav-live');
  document.querySelectorAll('.mobile-nav-btn').forEach(button => button.classList.toggle('active', button.textContent.trim() === 'Live'));
  const rightColumn = document.querySelector('.right-col');
  if (rightColumn) rightColumn.style.display = 'none';
  const room = document.getElementById('live-room');
  const hub = document.getElementById('live-hub');
  if (room) room.style.display = 'none';
  const notice = document.getElementById('live-dev-notice');
  if (LIVE_TEMPORARILY_DISABLED) {
    if (hub) hub.style.display = 'none';
    if (notice) notice.hidden = false;
    updateMetaTags('ZAP Live', 'Le système Live est en cours de développement.');
    return;
  }
  if (notice) notice.hidden = true;
  if (hub) hub.style.display = 'block';
  updateMetaTags('ZAP Live', 'Regarde et lance des diffusions en direct avec ta communauté.');
  await loadLiveRooms();
};

window.loadLiveRooms = async () => {
  if (LIVE_TEMPORARILY_DISABLED) {
    if (liveRoomsUnsub) liveRoomsUnsub();
    liveRoomsUnsub = null;
    return;
  }
  const grid = document.getElementById('live-rooms-grid');
  if (!grid) return;
  grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Recherche des directs...</div>';
  if (liveRoomsUnsub) liveRoomsUnsub();
  liveRoomsUnsub = db.collection('liveRooms').where('status', '==', 'live').onSnapshot(snap => {
    const rooms = [];
    snap.forEach(doc => rooms.push({ id: doc.id, ...doc.data() }));
    rooms.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    grid.innerHTML = rooms.length ? rooms.map(buildLiveCard).join('') : '<div class="live-empty"><i class="fas fa-tower-broadcast"></i><strong>Aucun live pour le moment</strong><span>Sois le premier à lancer une diffusion.</span></div>';
  }, error => {
    console.error('Live rooms error:', error);
    grid.innerHTML = '<div class="live-empty"><i class="fas fa-triangle-exclamation"></i><strong>Impossible de charger les lives</strong><span>Vérifie les règles Firestore.</span></div>';
  });
};

function buildLiveCard(room) {
  const avatar = room.hostPhoto ? `<img src="${escH(room.hostPhoto)}" alt=""/>` : escH((room.hostName || 'U').slice(0, 2).toUpperCase());
  return `<article class="live-room-card" id="live-room-${escH(room.id)}" onclick="joinLiveRoom('${escH(room.id)}')"><div class="live-card-preview"><div class="live-card-placeholder"><i class="fas fa-video"></i></div><span class="live-card-badge"><i class="fas fa-circle"></i> LIVE</span><span class="live-card-viewers"><i class="fas fa-eye"></i> ${room.viewerCount || 0}</span></div><div class="live-card-body"><div class="avatar live-card-avatar">${avatar}</div><div><h3>${escH(room.title || 'Live sans titre')}</h3><p>${escH(room.hostName || 'Utilisateur')}${identityBadgesHTML({authorGrade:room.hostGrade,authorVerified:room.hostVerified,authorTeamMember:room.hostTeamMember})} · ${escH(room.description || 'En direct sur ZAP')}</p></div></div></article>`;
}

window.openLiveCreator = () => {
  if (LIVE_TEMPORARILY_DISABLED) {
    showToast('Le système Live est temporairement désactivé et en cours de développement.');
    return;
  }
  const modal = document.getElementById('live-create-modal');
  if (!modal || liveCreationPending) return;
  document.getElementById('live-create-title').value = 'Mon live ZAP';
  document.getElementById('live-create-description').value = 'Bienvenue sur mon direct !';
  document.getElementById('live-create-error').hidden = true;
  modal.classList.add('open');
  document.getElementById('live-create-title').focus();
};

window.closeLiveCreator = () => {
  if (liveCreationPending) return;
  document.getElementById('live-create-modal')?.classList.remove('open');
};

window.submitLiveCreation = async event => {
  event.preventDefault();
  if (LIVE_TEMPORARILY_DISABLED) {
    showToast('Le système Live est temporairement désactivé et en cours de développement.');
    return;
  }
  if (liveCreationPending) return;
  const titleInput = document.getElementById('live-create-title');
  const descriptionInput = document.getElementById('live-create-description');
  const errorElement = document.getElementById('live-create-error');
  const submitButton = document.getElementById('live-create-submit');
  const title = titleInput.value.trim();
  if (!title) {
    errorElement.textContent = 'Indique un titre pour ton live.';
    errorElement.hidden = false;
    titleInput.focus();
    return;
  }
  const description = descriptionInput.value.trim();
  liveCreationPending = true;
  submitButton.disabled = true;
  submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Lancement…';
  errorElement.hidden = true;
  try {
    await startLiveMedia(true);
    const ref = db.collection('liveRooms').doc();
    const host = window.currentUserData || {};
    await ref.set({
      hostId: window.currentUser.uid, hostName: liveName(), hostPhoto: livePhoto(),
      hostGrade: effectiveGrade(host), hostVerified: host.verified === true,
      hostTeamMember: host.teamMember === true,
      title: title.trim().slice(0, 80), description: description.trim().slice(0, 240),
      status: 'live', viewerCount: 0, participantIds: [window.currentUser.uid],
      reactionCount: 0, rewardCount: 0, peakViewerCount: 0, hostRewarded: false,
      createdAt: fv.serverTimestamp(), lastActivity: fv.serverTimestamp()
    });
    const followers = Array.isArray(window.currentUserData?.followers) ? window.currentUserData.followers : [];
    const notificationResults = await Promise.allSettled(followers.map(uid => createNotification(uid, 'live', {
      contentType: 'live',
      postId: ref.id,
      excerpt: title.slice(0, 100)
    })));
    await joinLiveRoom(ref.id, true);
    document.getElementById('live-create-modal').classList.remove('open');
    const failedNotifications = notificationResults.filter(result => result.status === 'rejected');
    if (failedNotifications.length) {
      failedNotifications.forEach(result => console.error('Live notification error:', result.reason));
      showToast('Live lancé, mais certaines notifications n’ont pas pu être envoyées.');
    }
  } catch (error) {
    console.error('Live creation error:', error);
    stopLiveMedia();
    if (error.code === 'live-media-unavailable') {
      errorElement.textContent = 'La caméra et le micro ne sont pas accessibles dans cette application. Essaie depuis un navigateur compatible.';
    } else if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      errorElement.textContent = 'Autorise l’accès à la caméra et au micro dans les réglages de l’application ou du navigateur, puis réessaie.';
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      errorElement.textContent = 'Aucune caméra ou aucun micro compatible n’a été détecté.';
    } else if (error.code === 'permission-denied') {
      errorElement.textContent = 'La création du live a été refusée par Firestore. Vérifie les règles de la base.';
    } else {
      errorElement.textContent = 'Impossible de démarrer le live. Réessaie plus tard.';
    }
    errorElement.hidden = false;
  } finally {
    liveCreationPending = false;
    submitButton.disabled = false;
    submitButton.innerHTML = '<i class="fas fa-video"></i> Démarrer le live';
  }
};

async function startLiveMedia(publish) {
  if (!publish || liveLocalStream) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    const error = new Error('Capture audio/vidéo indisponible dans ce contexte.');
    error.code = 'live-media-unavailable';
    throw error;
  }
  liveLocalStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
}

window.joinLiveRoom = async (roomId, asHost = false) => {
  if (LIVE_TEMPORARILY_DISABLED) {
    showToast('Le système Live est temporairement désactivé et en cours de développement.');
    return;
  }
  if (!window.currentUser) return;
  const snap = await db.collection('liveRooms').doc(roomId).get();
  if (!snap.exists || snap.data().status !== 'live') {
    showToast('Ce live est terminé.');
    return;
  }
  liveRoomId = roomId;
  liveRoomData = { id: snap.id, ...snap.data() };
  liveIsHost = asHost || liveRoomData.hostId === window.currentUser.uid;
  if (liveIsHost) {
    const hostParticipant = db.collection('liveRooms').doc(roomId)
      .collection('participants').doc(window.currentUser.uid);
    await hostParticipant.set({
      uid: window.currentUser.uid,
      name: liveName(),
      photoURL: livePhoto(),
      role: 'host',
      guestRequested: false,
      joinedAt: fv.serverTimestamp(),
      active: true
    }, { merge: true });
    if (!liveLocalStream) await startLiveMedia(true);
  }
  if (!liveIsHost) await enterLiveAsViewer();
  const hub = document.getElementById('live-hub');
  const room = document.getElementById('live-room');
  if (hub) hub.style.display = 'none';
  if (room) room.style.display = 'block';
  renderLiveRoom();
  subscribeLiveRoom();
  subscribeLiveChat();
  subscribeLiveReactions();
  if (liveIsHost) subscribeLiveParticipants();
  else subscribeOwnLiveParticipant();
};

async function enterLiveAsViewer() {
  const ref = db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(window.currentUser.uid);
  const existing = await ref.get();
  const wasActive = existing.exists && existing.data().active === true;
  await ref.set({ uid: window.currentUser.uid, name: liveName(), photoURL: livePhoto(), role: 'viewer', guestRequested: false, joinedAt: fv.serverTimestamp(), active: true }, { merge: true });
  const roomUpdate = { participantIds: fv.arrayUnion(window.currentUser.uid), lastActivity: fv.serverTimestamp() };
  if (!wasActive) roomUpdate.viewerCount = fv.increment(1);
  await db.collection('liveRooms').doc(liveRoomId).update(roomUpdate);
  await createViewerPeer('viewer');
}

function renderLiveRoom() {
  document.getElementById('live-room-title').textContent = liveRoomData.title || 'Live';
  document.getElementById('live-room-description-title').textContent = liveRoomData.title || 'Live ZAP';
  document.getElementById('live-room-description').textContent = liveRoomData.description || 'En direct sur ZAP.';
  document.getElementById('live-end-btn').style.display = liveIsHost ? '' : 'none';
  document.getElementById('live-guest-btn').style.display = liveIsHost ? 'none' : '';
  document.getElementById('live-screen-btn').style.display = liveIsHost ? '' : 'none';
  ensureLiveFullscreenButton();
  document.getElementById('live-guest-requests').style.display = liveIsHost ? 'block' : 'none';
  const video = document.getElementById('live-video');
  if (liveLocalStream) { video.srcObject = liveLocalStream; video.muted = true; document.getElementById('live-video-empty').style.display = 'none'; }
}

function ensureLiveFullscreenButton() {
  const actions = document.querySelector('.live-stage-actions');
  if (!actions || document.getElementById('live-fullscreen-btn')) return;
  const button = document.createElement('button');
  button.className = 'live-control live-fullscreen-btn';
  button.id = 'live-fullscreen-btn';
  button.type = 'button';
  button.title = 'Mettre la diffusion en plein écran';
  button.setAttribute('aria-label', 'Mettre la diffusion en plein écran');
  button.innerHTML = '<i class="fas fa-expand"></i> Plein écran';
  button.addEventListener('click', toggleLiveFullscreen);
  actions.insertBefore(button, document.getElementById('live-react-main') || actions.firstChild);
}

window.toggleLiveFullscreen = async () => {
  const target = document.querySelector('.live-video-wrap');
  if (!target) return;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (target.requestFullscreen) {
      await target.requestFullscreen();
    } else if (target.webkitRequestFullscreen) {
      target.webkitRequestFullscreen();
    } else {
      showToast('Le plein écran n’est pas disponible dans ce navigateur.');
    }
  } catch (error) {
    console.error('Fullscreen error:', error);
    showToast('Impossible d’activer le plein écran.');
  }
};

document.addEventListener('fullscreenchange', () => {
  const button = document.getElementById('live-fullscreen-btn');
  if (!button) return;
  const active = Boolean(document.fullscreenElement);
  button.innerHTML = active ? '<i class="fas fa-compress"></i> Réduire' : '<i class="fas fa-expand"></i> Plein écran';
  button.setAttribute('aria-label', active ? 'Quitter le plein écran' : 'Mettre la diffusion en plein écran');
});

function subscribeLiveRoom() {
  if (liveRoomUnsub) liveRoomUnsub();
  liveRoomUnsub = db.collection('liveRooms').doc(liveRoomId).onSnapshot(snap => {
    if (!snap.exists || snap.data().status !== 'live') { showToast('Le live est terminé.'); leaveLiveRoom(); return; }
    liveRoomData = { id: snap.id, ...snap.data() };
    const count = document.getElementById('live-viewer-count');
    if (count) count.textContent = Math.max(0, (liveRoomData.viewerCount || 0) + (liveIsHost ? 0 : 0));
    if (liveIsHost && (liveRoomData.viewerCount || 0) > (liveRoomData.peakViewerCount || 0)) {
      db.collection('liveRooms').doc(liveRoomId).update({ peakViewerCount: liveRoomData.viewerCount, lastActivity: fv.serverTimestamp() }).catch(() => {});
    }
  });
}

function subscribeLiveChat() {
  if (liveChatUnsub) liveChatUnsub();
  liveChatUnsub = db.collection('liveRooms').doc(liveRoomId).collection('chat').orderBy('createdAt', 'asc').limitToLast(100).onSnapshot(snap => {
    const box = document.getElementById('live-chat-messages');
    if (!box) return;
    const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 48;
    box.innerHTML = '';
    snap.forEach(doc => {
      const m = doc.data();
      const row = document.createElement('div'); row.className = 'live-chat-message';
      row.innerHTML = `<strong>${escH(m.authorName || 'Utilisateur')}${identityBadgesHTML(m)}</strong><span>${escH(m.text || '')}</span>`;
      box.appendChild(row);
    });
    if (wasNearBottom) box.scrollTop = box.scrollHeight;
  });
}

window.sendLiveMessage = async event => {
  event.preventDefault();
  const input = document.getElementById('live-chat-input');
  const text = input.value.trim();
  if (!text || !liveRoomId) return;
  input.value = '';
  const user = window.currentUserData || {};
  await db.collection('liveRooms').doc(liveRoomId).collection('chat').add({
    authorId: window.currentUser.uid, authorName: liveName(),
    authorGrade: effectiveGrade(user), authorVerified: user.verified === true,
    authorTeamMember: user.teamMember === true,
    text: text.slice(0, 300), createdAt: fv.serverTimestamp()
  });
};

function subscribeLiveReactions() {
  if (liveReactionUnsub) liveReactionUnsub();
  liveReactionUnsub = db.collection('liveRooms').doc(liveRoomId).collection('reactions').orderBy('createdAt', 'desc').limit(30).onSnapshot(snap => {
    const row = document.getElementById('live-reaction-row'); if (!row) return;
    row.innerHTML = '';
    snap.forEach(doc => { const r = doc.data(); const el = document.createElement('span'); el.className = 'live-reaction-float'; el.textContent = r.emoji || '⚡'; row.appendChild(el); });
  });
}

window.sendLiveReaction = async emoji => {
  if (!liveRoomId) return;
  const uid = window.currentUser.uid;
  const roomRef = db.collection('liveRooms').doc(liveRoomId);
  const participantRef = roomRef.collection('participants').doc(uid);
  const reactionRef = roomRef.collection('reactions').doc();
  await db.runTransaction(async transaction => {
    const [roomSnap, participantSnap] = await Promise.all([
      transaction.get(roomRef),
      transaction.get(participantRef)
    ]);
    if (!roomSnap.exists || roomSnap.data().status !== 'live'
      || !participantSnap.exists || participantSnap.data().active !== true
      || !(roomSnap.data().participantIds || []).includes(uid)) {
      throw new Error('Tu ne peux pas réagir à ce live.');
    }
    const previousReaction = participantSnap.data().lastReactionAt;
    if (previousReaction?.toDate
      && Date.now() - previousReaction.toDate().getTime() < 2000) {
      throw new Error('Attends un instant avant ta prochaine réaction.');
    }
    transaction.update(participantRef, { lastReactionAt: fv.serverTimestamp() });
    transaction.set(reactionRef, { uid, emoji, createdAt: fv.serverTimestamp() });
    transaction.update(roomRef, {
      reactionCount: (roomSnap.data().reactionCount || 0) + 1,
      lastReactionId: reactionRef.id,
      lastActivity: fv.serverTimestamp()
    });
  });
};

window.rewardLiveHost = async () => {
  if (!liveRoomId || liveIsHost) { showToast('Le créateur ne peut pas se récompenser lui-même.'); return; }
  const roomRef = db.collection('liveRooms').doc(liveRoomId);
  const userRef = db.collection('users').doc(window.currentUser.uid);
  const rewardRef = roomRef.collection('rewards').doc(window.currentUser.uid);
  try {
    await db.runTransaction(async transaction => {
      const roomSnap = await transaction.get(roomRef);
      const rewardSnap = await transaction.get(rewardRef);
      if (rewardSnap.exists) throw new Error('Tu as déjà soutenu ce live.');
      const snap = await transaction.get(userRef);
      if (!roomSnap.exists || roomSnap.data().status !== 'live'
        || roomSnap.data().hostId === window.currentUser.uid) {
        throw new Error('Ce live ne peut plus recevoir de soutien.');
      }
      const current = snap.data()?.eclairs || 0;
      if (!Number.isSafeInteger(current) || current < 0
        || current >= Number.MAX_SAFE_INTEGER) throw new Error('Solde d’éclairs invalide.');
      transaction.update(userRef, {
        eclairs: current + 1,
        lastLiveSupportRoom: liveRoomId
      });
      transaction.set(rewardRef, { uid: window.currentUser.uid, type: 'viewer_support', amount: 1, createdAt: fv.serverTimestamp() });
      transaction.update(roomRef, {
        rewardCount: (roomSnap.data().rewardCount || 0) + 1,
        lastActivity: fv.serverTimestamp()
      });
    });
    updateEclairsUI();
    showToast('<i class="fas fa-gift"></i> +1 éclair gagné pour ton soutien !');
  } catch (error) { console.error(error); showToast(error.message || 'Impossible d’envoyer la récompense.'); }
};

window.requestLiveGuest = async () => {
  if (liveIsHost || !liveRoomId) return;
  await db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(window.currentUser.uid).update({ guestRequested: true });
  showToast('Demande envoyée au créateur du live.');
};

function subscribeLiveParticipants() {
  if (liveParticipantUnsub) liveParticipantUnsub();
  liveParticipantUnsub = db.collection('liveRooms').doc(liveRoomId).collection('participants').where('active', '==', true).onSnapshot(snap => {
    const requests = [];
    snap.forEach(doc => {
      const data = doc.data();
      if (data.uid !== window.currentUser.uid && data.guestRequested && data.role === 'viewer') requests.push({ id: doc.id, ...data });
      if (data.uid !== window.currentUser.uid && data.offer) processHostOffer(doc.id, data);
    });
    const list = document.getElementById('live-guest-request-list');
    if (list) list.innerHTML = requests.length ? requests.map(r => `<div class="live-guest-request"><span>${escH(r.name || 'Spectateur')}</span><button class="btn-sm btn-sm-zap" onclick="acceptLiveGuest('${r.id}')"><i class="fas fa-user-plus"></i> Inviter</button></div>`).join('') : '<span class="live-no-requests">Aucune demande pour le moment.</span>';
  });
}

window.acceptLiveGuest = async uid => {
  if (!liveIsHost) return;
  await db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(uid).update({ role: 'guest', guestRequested: false });
  showToast('Invité accepté dans le live.');
};

function subscribeOwnLiveParticipant() {
  if (liveOwnParticipantUnsub) liveOwnParticipantUnsub();
  liveOwnParticipantUnsub = db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(window.currentUser.uid).onSnapshot(async snap => {
    if (snap.exists && snap.data().role === 'guest' && !liveLocalStream) {
      try { await startLiveMedia(true); document.getElementById('live-video').srcObject = liveLocalStream; await createViewerPeer('guest'); } catch (error) { showToast('Caméra ou micro indisponible.'); }
    }
    if (snap.exists && snap.data().answer && livePeers.viewer && !livePeers.viewer.remoteDescription) await livePeers.viewer.setRemoteDescription(snap.data().answer);
  });
}

async function createViewerPeer(role) {
  const participantRef = db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(window.currentUser.uid);
  const peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  livePeers.viewer = peer;
  if (role === 'guest' && liveLocalStream) liveLocalStream.getTracks().forEach(track => peer.addTrack(track, liveLocalStream));
  else { peer.addTransceiver('video', { direction: 'recvonly' }); peer.addTransceiver('audio', { direction: 'recvonly' }); }
  peer.ontrack = event => { const video = document.getElementById('live-video'); if (!liveLocalStream) { video.srcObject = event.streams[0]; document.getElementById('live-video-empty').style.display = 'none'; } };
  peer.onicecandidate = event => { if (event.candidate) participantRef.collection('viewerCandidates').add(event.candidate.toJSON()); };
  const candidateUnsub = participantRef.collection('hostCandidates').onSnapshot(snap => snap.docChanges().forEach(change => { if (change.type === 'added') peer.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(() => {}); }));
  liveCandidateUnsubs.viewer = candidateUnsub;
  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  await participantRef.update({ role, offer: { type: offer.type, sdp: offer.sdp }, offerId: Date.now() });
}

async function processHostOffer(uid, data) {
  if (liveProcessedOffers[uid] === data.offerId) return;
  liveProcessedOffers[uid] = data.offerId;
  const participantRef = db.collection('liveRooms').doc(liveRoomId).collection('participants').doc(uid);
  const peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  livePeers[uid] = peer;
  if (liveLocalStream) {
    const videoTrack = liveScreenStream?.getVideoTracks()[0] || liveLocalStream.getVideoTracks()[0];
    if (videoTrack) peer.addTrack(videoTrack, liveScreenStream || liveLocalStream);
    liveLocalStream.getAudioTracks().forEach(track => peer.addTrack(track, liveLocalStream));
  }
  peer.onicecandidate = event => { if (event.candidate) participantRef.collection('hostCandidates').add(event.candidate.toJSON()); };
  peer.ontrack = event => {
    let video = document.querySelector(`[data-live-guest="${uid}"]`);
    if (!video) { video = document.createElement('video'); video.dataset.liveGuest = uid; video.autoplay = true; video.playsInline = true; video.className = 'live-guest-video'; document.querySelector('.live-video-wrap')?.appendChild(video); }
    video.srcObject = event.streams[0];
  };
  const candidateUnsub = participantRef.collection('viewerCandidates').onSnapshot(snap => snap.docChanges().forEach(change => { if (change.type === 'added') peer.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(() => {}); }));
  liveCandidateUnsubs[uid] = candidateUnsub;
  await peer.setRemoteDescription(data.offer);
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  await participantRef.update({ answer: { type: answer.type, sdp: answer.sdp }, answerId: Date.now() });
}

window.toggleLiveMic = () => { const track = liveLocalStream?.getAudioTracks()[0]; if (!track) return; track.enabled = !track.enabled; document.getElementById('live-mic-btn').classList.toggle('is-off', !track.enabled); };
window.toggleLiveCamera = () => { const track = liveLocalStream?.getVideoTracks()[0]; if (!track) return; track.enabled = !track.enabled; document.getElementById('live-cam-btn').classList.toggle('is-off', !track.enabled); };
window.toggleLiveScreenShare = async () => {
  if (!liveIsHost || !liveLocalStream) return;
  if (liveScreenStream) { stopLiveScreenShare(); return; }
  if (!navigator.mediaDevices?.getDisplayMedia) {
    showToast('Le partage d’écran n’est pas disponible dans ce navigateur.');
    return;
  }
  try {
    liveScreenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = liveScreenStream.getVideoTracks()[0];
    if (!screenTrack) throw new Error('Aucune piste écran');
    screenTrack.onended = () => stopLiveScreenShare();
    await replaceLiveVideoTrack(screenTrack);
    const video = document.getElementById('live-video');
    video.srcObject = liveScreenStream;
    video.muted = true;
    document.getElementById('live-screen-btn').classList.add('is-active');
    document.getElementById('live-screen-btn').innerHTML = '<i class="fas fa-stop"></i> Arrêter le partage';
    showToast('<i class="fas fa-display"></i> Partage d’écran activé.');
  } catch (error) {
    console.error('Screen share error:', error);
    if (liveScreenStream) stopLiveScreenShare();
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      showToast('Le partage d’écran a été annulé ou bloqué par l’application. Autorise-le puis réessaie.');
    } else if (error.name === 'NotFoundError') {
      showToast('Aucun écran à partager n’a été détecté.');
    } else {
      showToast('Impossible de partager cet écran dans cette application.');
    }
  }
};

async function replaceLiveVideoTrack(track) {
  const replacements = Object.values(livePeers).map(async peer => {
    const sender = peer.getSenders().find(item => item.track?.kind === 'video');
    if (sender) await sender.replaceTrack(track);
  });
  await Promise.all(replacements);
}

function stopLiveScreenShare() {
  if (!liveScreenStream) return;
  const stream = liveScreenStream;
  liveScreenStream = null;
  stream.getTracks().forEach(track => track.stop());
  const cameraTrack = liveLocalStream?.getVideoTracks()[0];
  if (cameraTrack) replaceLiveVideoTrack(cameraTrack).catch(error => console.warn('Camera track restore failed:', error));
  const video = document.getElementById('live-video');
  if (video && liveLocalStream) { video.srcObject = liveLocalStream; video.muted = true; }
  const button = document.getElementById('live-screen-btn');
  if (button) { button.classList.remove('is-active'); button.innerHTML = '<i class="fas fa-display"></i> Partager l’écran'; }
}
window.toggleLiveChat = () => document.querySelector('.live-chat-panel')?.classList.toggle('collapsed');

window.endLiveRoom = async () => {
  if (!liveIsHost || !liveRoomId || !await showConfirm('Terminer définitivement ce live ?')) return;
  try {
    const reward = await rewardLiveHostAtEnd();
    await leaveLiveRoom(true);
    showToast(reward.amount > 0
      ? `<i class="fas fa-bolt"></i> Live terminé : +${reward.amount} éclairs gagnés. <small>Durée ${reward.duration} min · ${reward.peakViewers} spectateurs max · ${reward.reactions} réactions</small>`
      : 'Live terminé : aucun éclair attribué, car aucun spectateur n’a rejoint la diffusion.');
  } catch (error) {
    console.error('Live finalization error:', error);
    showToast('Impossible de terminer le live correctement.');
  }
};

async function rewardLiveHostAtEnd() {
  const roomRef = db.collection('liveRooms').doc(liveRoomId);
  const userRef = db.collection('users').doc(window.currentUser.uid);
  let reward = null;
  await db.runTransaction(async transaction => {
    const roomSnap = await transaction.get(roomRef);
    const userSnap = await transaction.get(userRef);
    if (!roomSnap.exists) throw new Error('Salle introuvable');
    const room = roomSnap.data();
    if (room.hostId !== window.currentUser.uid) throw new Error('Diffuseur non autorisé');
    if (room.hostRewarded) {
      reward = room.finalStats || { amount: 0, duration: 0, peakViewers: 0, reactions: 0 };
      return;
    }
    const startedAt = room.createdAt?.toDate?.()?.getTime?.() || Date.now();
    const duration = Math.max(1, Math.floor((Date.now() - startedAt) / 60000));
    const peakViewers = Math.max(room.peakViewerCount || 0, room.viewerCount || 0);
    const reactions = room.reactionCount || 0;
    const rewards = room.rewardCount || 0;
    const durationBonus = Math.min(120, duration);
    const viewerBonus = Math.min(150, peakViewers * 5);
    const reactionBonus = Math.min(100, reactions);
    const supportBonus = Math.min(50, rewards * 2);
    const amount = peakViewers > 0
      ? 1 + durationBonus + viewerBonus + reactionBonus + supportBonus
      : 0;
    reward = { amount, duration, peakViewers, reactions };
    if (amount > 0) {
      transaction.update(userRef, {
        eclairs: (userSnap.data()?.eclairs || 0) + amount,
        lastLiveHostRoom: liveRoomId
      });
    }
    transaction.update(roomRef, { status: 'ended', endedAt: fv.serverTimestamp(), lastActivity: fv.serverTimestamp(), hostRewarded: true, hostRewardEclairs: amount, finalStats: reward });
  });
  updateEclairsUI();
  return reward;
}

window.leaveLiveRoom = async (alreadyEnded = false) => {
  if (!liveRoomId) return;
  const oldRoomId = liveRoomId;
  if (liveIsHost) {
    if (!alreadyEnded) await db.collection('liveRooms').doc(oldRoomId).update({ status: 'ended', endedAt: fv.serverTimestamp(), lastActivity: fv.serverTimestamp() }).catch(() => {});
  } else {
    await db.collection('liveRooms').doc(oldRoomId).collection('participants').doc(window.currentUser.uid).set({ active: false, leftAt: fv.serverTimestamp() }, { merge: true }).catch(() => {});
    await db.collection('liveRooms').doc(oldRoomId).update({ participantIds: fv.arrayRemove(window.currentUser.uid), viewerCount: fv.increment(-1) }).catch(() => {});
  }
  cleanupLiveConnections();
  liveRoomId = null; liveRoomData = null; liveIsHost = false;
  document.getElementById('live-room').style.display = 'none';
  document.getElementById('live-hub').style.display = 'block';
  loadLiveRooms();
};

function cleanupLiveConnections() {
  [liveRoomUnsub, liveChatUnsub, liveReactionUnsub, liveParticipantUnsub, liveOwnParticipantUnsub].forEach(unsub => { if (unsub) unsub(); });
  Object.values(liveCandidateUnsubs).forEach(unsub => unsub && unsub());
  Object.values(livePeers).forEach(peer => peer.close());
  liveRoomUnsub = liveChatUnsub = liveReactionUnsub = liveParticipantUnsub = liveOwnParticipantUnsub = null;
  liveCandidateUnsubs = {}; livePeers = {}; liveProcessedOffers = {};
  stopLiveScreenShare();
  stopLiveMedia();
  document.querySelectorAll('.live-guest-video').forEach(video => video.remove());
}

function stopLiveMedia() { if (liveLocalStream) liveLocalStream.getTracks().forEach(track => track.stop()); liveLocalStream = null; }
window.closeLive = () => {
  if (liveRoomId && liveIsHost) {
    const closingRoomId = liveRoomId;
    rewardLiveHostAtEnd().catch(error => console.error('Live auto-reward error:', error)).finally(() => {
      if (liveRoomId === closingRoomId) {
        liveRoomId = null;
        liveRoomData = null;
        liveIsHost = false;
      }
    });
  }
  cleanupLiveConnections();
};

window.addEventListener('beforeunload', event => {
  if (!liveRoomId || !liveIsHost || document.documentElement.dataset.confirmLiveExit === '0') return;
  event.preventDefault();
  event.returnValue = '';
});
