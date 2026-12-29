let notificationsUnsubscribe = null;
let notificationDocs = [];
let notificationIds = new Set();
let notificationsInitialized = false;

function notificationCollection(uid = window.currentUser?.uid) {
  return db.collection('users').doc(uid).collection('notifications');
}

function desktopNotificationBody(item) {
  const actor = item.actorName || 'Un membre';
  if (item.type === 'follow') return `${actor} a commencé à te suivre.`;
  if (item.type === 'mention') return `${actor} t’a mentionné dans un Zap.`;
  if (item.type === 'like') return `${actor} a aimé ton Zap.`;
  if (item.type === 'message') return `${actor} t’a envoyé un message.`;
  if (item.type === 'live') return `${actor} est en live.`;
  if (item.type === 'post_rejected') return 'Ton Zap a été rejeté.';
  return `${actor} a commenté ton Zap.`;
}

function showDesktopNotification(item) {
  if (!window.isSecureContext || !('Notification' in window)
      || Notification.permission !== 'granted'
      || window.currentUserData?.doNotDisturb
      || item.read) return;
  try {
    const desktopNotification = new Notification('ZAP', {
      body: desktopNotificationBody(item),
      icon: '/pwa-icon-192.png',
      tag: `zap-${item.id}`
    });
    desktopNotification.onclick = () => {
      window.focus();
      desktopNotification.close();
      window.openNotification(item.id).catch(error => {
        console.error('Desktop notification click handling failed:', error);
        showToast('Impossible d’ouvrir cette notification.');
      });
    };
  } catch (error) {
    console.error('Desktop notification display failed:', error);
  }
}

window.refreshDesktopNotificationButton = () => {
  const button = document.getElementById('desktop-notifications-button');
  if (!button) return;
  if (!window.isSecureContext || !('Notification' in window)) {
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-ban"></i> Notifications PC indisponibles';
    return;
  }
  if (Notification.permission === 'granted') {
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-check"></i> Notifications PC activées';
    return;
  }
  button.disabled = false;
  button.innerHTML = Notification.permission === 'denied'
    ? '<i class="fas fa-ban"></i> Notifications PC bloquées'
    : '<i class="fas fa-desktop"></i> Activer les notifications PC';
};

window.enableDesktopNotifications = async () => {
  if (!window.isSecureContext || !('Notification' in window)) {
    showToast('Les notifications PC ne sont pas disponibles dans ce navigateur.');
    return;
  }
  if (Notification.permission === 'denied') {
    showToast('Autorise les notifications ZAP dans les paramètres de ton navigateur.');
    return;
  }
  if (Notification.permission === 'granted') {
    window.refreshDesktopNotificationButton();
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    window.refreshDesktopNotificationButton();
    showToast(permission === 'granted'
      ? 'Notifications PC activées.'
      : 'Autorisation des notifications refusée.');
  } catch (error) {
    console.error('Desktop notification permission request failed:', error);
    showToast('Impossible d’activer les notifications PC.');
  }
};

window.startNotifications = () => {
  window.stopNotifications();
  window.refreshDesktopNotificationButton();
  if (!window.currentUser) return;
  notificationsUnsubscribe = notificationCollection().orderBy('createdAt', 'desc').limit(50).onSnapshot(snapshot => {
    const nextNotifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const newNotifications = notificationsInitialized
      ? nextNotifications.filter(item => !item.read && !notificationIds.has(item.id))
      : [];
    const newRejections = newNotifications.filter(item => item.type === 'post_rejected');
    notificationIds = new Set(nextNotifications.map(item => item.id));
    notificationsInitialized = true;
    notificationDocs = nextNotifications;
    refreshNotificationBadges();
    renderNotifications();
    newNotifications.forEach(showDesktopNotification);
    if (newRejections.length) window.openRejectedPostNotification(newRejections[0].id);
  }, error => {
    console.error('Notifications loading error:', error);
    const list = document.getElementById('notifications-list');
    if (list) list.innerHTML = '<div class="notifications-empty"><i class="fas fa-triangle-exclamation"></i><strong>Notifications indisponibles</strong><span>Vérifie les règles Firestore puis réessaie.</span></div>';
  });
};

window.refreshNotificationBadges = () => {
  const unread = window.currentUserData?.doNotDisturb
    ? 0
    : notificationDocs.filter(item => !item.read).length;
  ['notification-nav-count', 'notification-fab-count', 'notification-mobile-count'].forEach(id => {
    const badge = document.getElementById(id);
    if (!badge) return;
    badge.textContent = unread > 99 ? '99+' : unread;
    badge.hidden = unread === 0;
  });
  const hasUnreadMessages = !window.currentUserData?.doNotDisturb
    && notificationDocs.some(item => item.type === 'message' && !item.read);
  ['message-nav-count', 'message-mobile-nav-count'].forEach(id => {
    const badge = document.getElementById(id);
    if (!badge) return;
    badge.hidden = !hasUnreadMessages;
  });
};

window.stopNotifications = () => {
  if (notificationsUnsubscribe) notificationsUnsubscribe();
  notificationsUnsubscribe = null;
  notificationDocs = [];
  notificationIds = new Set();
  notificationsInitialized = false;
  window.refreshNotificationBadges();
};

window.markMessageNotificationsRead = async () => {
  const unreadMessages = notificationDocs.filter(item => item.type === 'message' && !item.read);
  if (!unreadMessages.length) return;
  const batch = db.batch();
  unreadMessages.forEach(item => batch.update(notificationCollection().doc(item.id), { read: true }));
  try {
    await batch.commit();
  } catch (error) {
    console.error('Message notifications read update failed:', error);
    showToast('Impossible de mettre à jour les notifications de messages.');
  }
};

window.createNotification = async (recipientUid, type, details = {}) => {
  const actor = window.currentUserData || {};
  if (!window.currentUser || !recipientUid || recipientUid === window.currentUser.uid) return;
  try {
    const recipientSnap = await db.collection('users').doc(recipientUid).get();
    if (!recipientSnap.exists) return;
    const recipient = recipientSnap.data();
    if (recipient.notificationPreferences?.[type] === false) return;
    await notificationCollection(recipientUid).add({
      type,
      actorId: window.currentUser.uid,
      actorName: actor.displayName || window.currentUser.displayName || 'Un membre',
      actorPhoto: actor.photoURL || window.currentUser.photoURL || '',
      contentType: details.contentType || 'post',
      postId: details.postId || '',
      excerpt: details.excerpt || '',
      read: false,
      createdAt: fv.serverTimestamp()
    });
  } catch (error) {
    console.warn('Notification creation failed:', error);
  }
};

window.showNotifications = () => {
  hideAllViews();
  document.getElementById('notifications-view').style.display = 'block';
  setNavActive('nav-notifications');
  window.refreshDesktopNotificationButton();
  renderNotifications();
};

function notificationCopy(notification) {
  const actor = escH(notification.actorName || 'Un membre');
  if (notification.type === 'follow') return { icon: 'fa-user-plus', text: `<strong>${actor}</strong> a commencé à te suivre.`, action: 'Voir le profil' };
  if (notification.type === 'mention') return { icon: 'fa-at', text: `<strong>${actor}</strong> t’a mentionné dans un Zap.`, action: 'Voir le Zap' };
  if (notification.type === 'like') return { icon: 'fa-heart', text: `<strong>${actor}</strong> a aimé ton Zap.`, action: 'Voir le Zap' };
  if (notification.type === 'message') return { icon: 'fa-envelope', text: `<strong>${actor}</strong> t’a envoyé un message.`, action: 'Ouvrir les messages' };
  if (notification.type === 'live') return { icon: 'fa-tower-broadcast', text: `<strong>${actor}</strong> est en live.`, action: 'Voir les lives' };
  if (notification.type === 'post_rejected') return { icon: 'fa-circle-exclamation', text: 'Ton Zap a été rejeté.', action: 'Voir le motif' };
  return { icon: 'fa-comment', text: `<strong>${actor}</strong> a commenté ton Zap.`, action: 'Voir le Zap' };
}

function renderNotifications() {
  const list = document.getElementById('notifications-list');
  if (!list) return;
  if (!window.currentUser) {
    list.innerHTML = '<div class="notifications-empty"><i class="fas fa-bell-slash"></i><strong>Connecte-toi pour voir tes notifications</strong></div>';
    return;
  }
  if (!notificationDocs.length) {
    list.innerHTML = '<div class="notifications-empty"><i class="fas fa-bell"></i><strong>Tout est calme pour le moment</strong><span>Les nouveaux abonnés, likes et commentaires apparaîtront ici.</span></div>';
    return;
  }
  list.innerHTML = notificationDocs.map(item => {
    const copy = notificationCopy(item);
    const photo = item.actorPhoto ? `<img src="${escH(item.actorPhoto)}" alt="">` : `<i class="fas ${copy.icon}"></i>`;
    const date = item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'À l’instant';
    const excerptText = item.type === 'post_rejected' ? item.moderationReason : item.excerpt;
    const excerpt = excerptText ? `<span class="notification-excerpt">${escH(excerptText)}</span>` : '';
    return `<article class="notification-item ${item.read ? '' : 'unread'}" role="button" tabindex="0" onclick="openNotification('${item.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openNotification('${item.id}')}" data-notification-id="${item.id}">
      <span class="notification-avatar">${photo}</span>
      <span class="notification-copy"><span>${copy.text}</span>${excerpt}<time>${date}</time></span>
      <span class="notification-action">${copy.action}</span>
      ${item.read ? '' : '<span class="notification-unread-dot" aria-label="Non lu"></span>'}
    </article>`;
  }).join('');
}

window.openNotification = async id => {
  const notification = notificationDocs.find(item => item.id === id);
  if (!notification) return;
  if (notification.type === 'post_rejected') {
    await window.openRejectedPostNotification(id);
    return;
  }
  if (!notification.read) await notificationCollection().doc(id).update({ read: true }).catch(console.error);
  if (notification.type === 'mention') {
    await window.showSharedPost(notification.postId);
    return;
  }
  if (notification.type === 'follow') {
    showProfile(notification.actorId);
    return;
  }
  if (notification.type === 'message') {
    await showMessages();
    const conversation = await db.collection('conversations').doc(notification.postId).get();
    const partnerId = conversation.data()?.participants?.find(uid => uid !== window.currentUser.uid);
    if (partnerId) window.openConversation?.(notification.postId, partnerId);
    return;
  }
  if (notification.type === 'live') {
    await showLive();
    document.getElementById(`live-room-${notification.postId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (notification.contentType === 'video') {
    await showVideos();
    let video = document.getElementById(`video-${notification.postId}`);
    if (!video) {
      const snapshot = await db.collection('verticalVideos').doc(notification.postId).get().catch(() => null);
      const list = document.getElementById('vertical-videos-list');
      if (snapshot?.exists && list) {
        video = buildVerticalVideoCard(snapshot.id, { id: snapshot.id, ...snapshot.data() });
        list.prepend(video);
      }
    }
    video?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  showFeed();
  let post = document.getElementById(`post-${notification.postId}`);
  if (!post) {
    const snapshot = await db.collection('posts').doc(notification.postId).get().catch(() => null);
    const list = document.getElementById('posts-container');
    if (snapshot?.exists && list) {
      post = buildCard(snapshot.id, snapshot.data());
      list.prepend(post);
    }
  }
  post?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.openRejectedPostNotification = async id => {
  const notification = notificationDocs.find(item => item.id === id);
  if (!notification) return;
  if (!notification.read) {
    await notificationCollection().doc(id).update({ read: true }).catch(error => {
      console.error('Rejected post notification read update failed:', error);
    });
  }

  let post = null;
  try {
    const snapshot = await db.collection('posts').doc(notification.postId).get();
    if (snapshot.exists) post = snapshot.data();
  } catch (error) {
    console.error('Rejected post preview loading failed:', error);
    showToast('<i class="fas fa-triangle-exclamation"></i> Le contenu du Zap n’a pas pu être chargé.');
  }

  const preview = document.getElementById('rejected-post-preview');
  const parts = [];
  if (post?.text) parts.push(`<p>${escH(post.text)}</p>`);
  if (post?.adTitle) parts.push(`<strong>${escH(post.adTitle)}</strong>`);
  if (post?.adDescription) parts.push(`<p>${escH(post.adDescription)}</p>`);
  if (post?.imageURL && /^https:\/\//i.test(post.imageURL)) {
    parts.push(`<img src="${escH(post.imageURL)}" alt="Image du Zap rejeté">`);
  }
  if (post?.videoURL && /^https:\/\//i.test(post.videoURL)) {
    parts.push(`<video controls playsinline preload="metadata"><source src="${escH(post.videoURL)}"></video>`);
  }
  if (!parts.length) {
    parts.push(`<p>${escH(notification.excerpt || 'Le contenu de ce Zap n’est plus disponible.')}</p>`);
  }
  preview.innerHTML = parts.join('');
  document.getElementById('rejected-post-reason').textContent =
    notification.moderationReason || post?.moderationReason || 'Aucun motif indiqué.';
  document.getElementById('rejected-post-popup').classList.add('open');
};

window.closeRejectedPostPopup = () => {
  document.getElementById('rejected-post-popup').classList.remove('open');
};

window.markAllNotificationsRead = async () => {
  const unread = notificationDocs.filter(item => !item.read);
  if (!unread.length) return;
  const batch = db.batch();
  unread.forEach(item => batch.update(notificationCollection().doc(item.id), { read: true }));
  await batch.commit();
};