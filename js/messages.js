let convUnsub = null;
let convLoadGeneration = 0;
let convRenderGeneration = 0;
let conversationOpenGeneration = 0;
let activeConvId = null;
let msgUnsub = null;
let sendingMessage = false;
let groupInvitationUnsub = null;
let activeConversationData = null;
let groupManagerGeneration = 0;
let voiceRecorder = null;
let voiceStream = null;
let voiceChunks = [];
let voiceMessageFile = null;
let voicePreviewURL = null;
let messageImageFile = null;
let messageImagePreviewURL = null;
let messageImageIsGif = false;
let voiceRecordingGeneration = 0;
let activeReply = null;
let activeMessagePopover = null;

const MESSAGE_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '🥰', '🤔', '👏', '💯'];
const QUICK_MESSAGE_REACTIONS = MESSAGE_REACTIONS.slice(0, 6);

function closeMessageActionMenu() {
  activeMessagePopover?.remove();
  activeMessagePopover = null;
}

document.addEventListener('pointerdown', event => {
  if (activeMessagePopover && !activeMessagePopover.contains(event.target)) {
    closeMessageActionMenu();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMessageActionMenu();
});
document.addEventListener('scroll', closeMessageActionMenu, true);
window.addEventListener('resize', closeMessageActionMenu);

function createMessageMenuItem(label, iconClass, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'msg-action-item';
  button.setAttribute('role', 'menuitem');
  const icon = document.createElement('i');
  icon.className = iconClass;
  const text = document.createElement('span');
  text.textContent = label;
  button.append(icon, text);
  button.addEventListener('click', () => {
    closeMessageActionMenu();
    action();
  });
  return button;
}

function appendMessageReactionButtons(bar, messageId, reactions, uid, isExpanded = false) {
  bar.replaceChildren();
  bar.classList.toggle('is-expanded', isExpanded);
  if (isExpanded) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'msg-reaction-option msg-reaction-back';
    back.setAttribute('aria-label', 'Retour aux réactions rapides');
    back.innerHTML = '<i class="fas fa-arrow-left"></i>';
    back.addEventListener('click', () => appendMessageReactionButtons(
      bar, messageId, reactions, uid, false
    ));
    bar.appendChild(back);
  }
  (isExpanded ? MESSAGE_REACTIONS : QUICK_MESSAGE_REACTIONS).forEach(emoji => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'msg-reaction-option';
    button.textContent = emoji;
    button.title = `Réagir avec ${emoji}`;
    button.setAttribute('aria-label', `Réagir avec ${emoji}`);
    if (reactions?.[uid] === emoji) button.classList.add('is-selected');
    button.addEventListener('click', () => {
      closeMessageActionMenu();
      window.toggleMessageReaction(messageId, emoji);
    });
    bar.appendChild(button);
  });
  if (!isExpanded) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'msg-reaction-option msg-reaction-more';
    more.setAttribute('aria-label', 'Plus de réactions');
    more.innerHTML = '<i class="fas fa-plus"></i>';
    more.addEventListener('click', () => appendMessageReactionButtons(
      bar, messageId, reactions, uid, true
    ));
    bar.appendChild(more);
  }
}

function showMessageActionMenu(messageId, message, isGroup, x, y) {
  closeMessageActionMenu();
  const uid = window.currentUser?.uid;
  if (!uid) return;
  const popover = document.createElement('div');
  popover.className = 'msg-action-popover';
  popover.setAttribute('role', 'presentation');
  const reactions = message.reactions && typeof message.reactions === 'object'
    && !Array.isArray(message.reactions) ? message.reactions : {};
  const reactionBar = document.createElement('div');
  reactionBar.className = 'msg-reaction-bar';
  reactionBar.setAttribute('role', 'toolbar');
  reactionBar.setAttribute('aria-label', 'Réagir au message');
  appendMessageReactionButtons(reactionBar, messageId, reactions, uid);
  popover.appendChild(reactionBar);

  const menu = document.createElement('div');
  menu.className = 'msg-action-menu';
  menu.setAttribute('role', 'menu');
  menu.appendChild(createMessageMenuItem('Répondre', 'fas fa-reply', () => {
    window.replyToMessage(messageId, message, isGroup);
  }));
  if (typeof message.text === 'string' && message.text.trim()) {
    menu.appendChild(createMessageMenuItem('Copier le texte', 'far fa-copy', async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Presse-papiers indisponible.');
        await navigator.clipboard.writeText(message.text);
        showToast('Message copié.');
      } catch (error) {
        console.error('Message copy error:', error);
        showToast('Impossible de copier ce message.');
      }
    }));
  }
  const imageURL = getMessageImageURL(message);
  if (imageURL && isSafeMessageMediaURL(imageURL)) {
    menu.appendChild(createMessageMenuItem('Afficher l’image', 'far fa-image', () => {
      window.openLightbox(imageURL);
    }));
  }
  if (message.senderId === uid) {
    const divider = document.createElement('div');
    divider.className = 'msg-action-divider';
    divider.setAttribute('role', 'separator');
    menu.appendChild(divider);
    menu.appendChild(createMessageMenuItem('Supprimer le message', 'far fa-trash-can', () => {
      window.deleteMessage(messageId);
    }));
  }
  popover.appendChild(menu);
  document.body.appendChild(popover);
  activeMessagePopover = popover;

  const bounds = popover.getBoundingClientRect();
  const left = Math.max(8, Math.min(x - bounds.width / 2, window.innerWidth - bounds.width - 8));
  let top = y + 8;
  if (top + bounds.height > window.innerHeight - 8) top = y - bounds.height - 8;
  top = Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8));
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

window.toggleMessageReaction = async (messageId, emoji) => {
  const convId = activeConvId;
  const uid = window.currentUser?.uid;
  if (!convId || !uid || !MESSAGE_REACTIONS.includes(emoji)) return;
  const messageRef = db.collection('conversations').doc(convId).collection('messages').doc(messageId);
  try {
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(messageRef);
      if (!snapshot.exists) throw new Error('Ce message n’existe plus.');
      const current = snapshot.get('reactions');
      if (current !== undefined && (!current || typeof current !== 'object' || Array.isArray(current))) {
        throw new Error('Les réactions de ce message sont invalides.');
      }
      const reactions = { ...(current || {}) };
      Object.entries(reactions).forEach(([userId, value]) => {
        if (typeof value !== 'string' || !MESSAGE_REACTIONS.includes(value)) {
          throw new Error('Les réactions de ce message sont invalides.');
        }
      });
      if (reactions[uid] === emoji) delete reactions[uid];
      else reactions[uid] = emoji;
      transaction.update(messageRef, { reactions });
    });
  } catch (error) {
    console.error('Message reaction error:', error);
    showToast(error.code === 'permission-denied'
      ? 'Tu ne peux pas réagir à ce message.'
      : error.message || 'Impossible d’enregistrer la réaction.');
  }
};

function clearMessageReply() {
  activeReply = null;
  const preview = document.getElementById('msg-reply-preview');
  if (preview) preview.hidden = true;
}

window.cancelMessageReply = () => clearMessageReply();

function getMessageReplyText(message) {
  if (typeof message.text === 'string' && message.text.trim()) {
    return message.text.trim().slice(0, 160);
  }
  if (message.mediaType === 'gif') return 'GIF';
  if (message.imageURL) return 'Image';
  if (message.audioURL) return 'Message vocal';
  return 'Message';
}

function renderMessageReplyPreview() {
  const preview = document.getElementById('msg-reply-preview');
  const sender = document.getElementById('msg-reply-sender');
  const text = document.getElementById('msg-reply-text');
  if (!preview || !sender || !text) return;
  if (!activeReply) {
    preview.hidden = true;
    return;
  }
  sender.textContent = `Réponse à ${activeReply.senderName}`;
  text.textContent = activeReply.text;
  preview.hidden = false;
}

window.replyToMessage = (messageId, message, isGroup = false) => {
  if (!activeConvId || sendingMessage || !messageId || !message?.senderId) return;
  const senderName = message.senderId === window.currentUser?.uid
    ? 'Toi'
    : isGroup
      ? (message.senderName || 'Membre')
      : (document.querySelector('#thread-header .thread-header-name')?.textContent || 'Membre');
  activeReply = {
    messageId: String(messageId).slice(0, 100),
    senderId: String(message.senderId),
    senderName: String(senderName).slice(0, 80),
    text: getMessageReplyText(message)
  };
  renderMessageReplyPreview();
  document.getElementById('thread-input')?.focus();
};

function updateVoiceMessageStatus(text, isRecording = false) {
  const status = document.getElementById('msg-audio-status');
  const statusText = document.getElementById('msg-audio-status-text');
  const preview = document.getElementById('msg-audio-preview');
  const button = document.getElementById('msg-audio-btn');
  if (status) status.style.display = text ? 'flex' : 'none';
  if (statusText) statusText.textContent = text;
  if (preview) {
    preview.hidden = !voicePreviewURL;
    if (voicePreviewURL && preview.src !== voicePreviewURL) preview.src = voicePreviewURL;
    if (!voicePreviewURL) {
      preview.pause();
      preview.removeAttribute('src');
      preview.load();
    }
  }
  if (button) {
    const icon = button.querySelector('i');
    if (icon) icon.className = `fas ${isRecording ? 'fa-stop' : 'fa-microphone'}`;
    button.title = isRecording ? 'Arrêter l’enregistrement' : 'Enregistrer un message vocal';
    button.setAttribute('aria-label', button.title);
    button.classList.toggle('is-recording', isRecording);
  }
}

window.discardVoiceMessage = () => {
  voiceRecordingGeneration++;
  const recorder = voiceRecorder;
  voiceRecorder = null;
  voiceChunks = [];
  voiceMessageFile = null;
  if (voicePreviewURL) URL.revokeObjectURL(voicePreviewURL);
  voicePreviewURL = null;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  voiceStream?.getTracks().forEach(track => track.stop());
  voiceStream = null;
  updateVoiceMessageStatus('');
};

window.toggleVoiceRecording = async () => {
  if (sendingMessage) return;
  if (voiceRecorder?.state === 'recording') {
    voiceRecorder.stop();
    return;
  }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('L’enregistrement vocal nécessite un navigateur compatible et une connexion sécurisée.');
    return;
  }

  window.discardVoiceMessage();
  const recordingGeneration = voiceRecordingGeneration;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (recordingGeneration !== voiceRecordingGeneration) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    voiceStream = stream;
    const mimeType = typeof MediaRecorder.isTypeSupported === 'function'
      ? ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
        .find(type => MediaRecorder.isTypeSupported(type))
      : undefined;
    const recorder = new MediaRecorder(voiceStream, mimeType ? { mimeType } : undefined);
    voiceRecorder = recorder;
    voiceChunks = [];
    recorder.ondataavailable = event => {
      if (event.data.size) voiceChunks.push(event.data);
    };
    recorder.onerror = event => {
      console.error('Voice recording error:', event.error);
      showToast('L’enregistrement vocal a échoué.');
    };
    recorder.onstop = () => {
      if (voiceRecorder !== recorder) return;
      const blob = new Blob(voiceChunks, { type: recorder.mimeType || 'audio/webm' });
      voiceStream?.getTracks().forEach(track => track.stop());
      voiceStream = null;
      voiceRecorder = null;
      voiceChunks = [];
      if (!blob.size) {
        updateVoiceMessageStatus('');
        showToast('Aucun son n’a été enregistré.');
        return;
      }
      const type = blob.type.split(';')[0];
      const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      voiceMessageFile = new File([blob], `message-vocal.${extension}`, { type });
      voicePreviewURL = URL.createObjectURL(voiceMessageFile);
      updateVoiceMessageStatus('Message vocal prêt à être envoyé.');
    };
    recorder.start();
    updateVoiceMessageStatus('Enregistrement en cours… Appuie sur stop pour terminer.', true);
  } catch (error) {
    if (recordingGeneration !== voiceRecordingGeneration) return;
    console.error('Voice recording start error:', error);
    window.discardVoiceMessage();
    showToast(error.name === 'NotAllowedError'
      ? 'Autorise l’accès au microphone pour enregistrer un message vocal.'
      : 'Impossible de démarrer l’enregistrement vocal.');
  }
};

window.discardMessageImage = () => {
  messageImageFile = null;
  messageImageIsGif = false;
  if (messageImagePreviewURL) URL.revokeObjectURL(messageImagePreviewURL);
  messageImagePreviewURL = null;
  const preview = document.getElementById('msg-image-preview');
  const image = document.getElementById('msg-image-preview-image');
  if (preview) preview.hidden = true;
  if (image) image.removeAttribute('src');
  ['msg-img-input', 'msg-gif-input'].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.value = '';
  });
};

window.handleMessageImageSelect = event => {
  if (sendingMessage) return;
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
  if (!file.type.startsWith('image/') && !isGif) {
    event.currentTarget.value = '';
    showToast('Choisis un fichier image valide.');
    return;
  }
  if (file.size > 100 * 1024 * 1024) {
    event.currentTarget.value = '';
    showToast('Le fichier image ne doit pas dépasser 100 Mo.');
    return;
  }
  window.discardMessageImage();
  messageImageFile = file;
  messageImageIsGif = isGif;
  messageImagePreviewURL = URL.createObjectURL(file);
  const preview = document.getElementById('msg-image-preview');
  const image = document.getElementById('msg-image-preview-image');
  const name = document.getElementById('msg-image-preview-name');
  const details = document.getElementById('msg-image-preview-details');
  if (image) image.src = messageImagePreviewURL;
  if (name) name.textContent = file.name;
  if (details) {
    const size = (file.size / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
    details.textContent = `${isGif ? 'GIF animé' : 'Image'} · ${size} Mo`;
  }
  if (preview) preview.hidden = false;
};

const MESSAGE_EMOJIS = [
  '😀', '😄', '😁', '😂', '🤣', '🥹', '😊', '😍', '🥰', '😘', '😎', '🤔',
  '😅', '😭', '😡', '🤯', '🥳', '🤩', '😴', '🙏', '👏', '🙌', '👍', '👎',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🔥', '⚡', '🎉', '✨', '💯', '👀'
];

function initializeMessageEmojiPicker() {
  const picker = document.getElementById('message-emoji-picker');
  if (!picker || picker.dataset.initialized) return;
  MESSAGE_EMOJIS.forEach(emoji => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'message-emoji-option';
    button.textContent = emoji;
    button.setAttribute('aria-label', `Insérer ${emoji}`);
    button.addEventListener('click', () => window.insertMessageEmoji(emoji));
    picker.appendChild(button);
  });
  picker.dataset.initialized = 'true';
  document.addEventListener('pointerdown', event => {
    const toggle = document.getElementById('msg-emoji-btn');
    if (!picker.contains(event.target) && !toggle?.contains(event.target)) {
      window.closeMessageEmojiPicker();
    }
  });
}

window.toggleMessageEmojiPicker = () => {
  initializeMessageEmojiPicker();
  const picker = document.getElementById('message-emoji-picker');
  const button = document.getElementById('msg-emoji-btn');
  if (!picker || !button) return;
  picker.hidden = !picker.hidden;
  button.setAttribute('aria-expanded', String(!picker.hidden));
  if (!picker.hidden) picker.querySelector('button')?.focus();
};

window.closeMessageEmojiPicker = () => {
  const picker = document.getElementById('message-emoji-picker');
  const button = document.getElementById('msg-emoji-btn');
  if (picker) picker.hidden = true;
  if (button) button.setAttribute('aria-expanded', 'false');
};

window.insertMessageEmoji = emoji => {
  const input = document.getElementById('thread-input');
  if (!input) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const nextValue = input.value.slice(0, start) + emoji + input.value.slice(end);
  if (nextValue.length > input.maxLength) {
    showToast('Le message ne peut pas dépasser 500 caractères.');
    return;
  }
  input.value = nextValue;
  input.focus();
  input.setSelectionRange(start + emoji.length, start + emoji.length);
  window.closeMessageEmojiPicker();
};

window.handleMessageInputKeydown = event => {
  if (event.key === 'Escape') {
    window.closeMessageEmojiPicker();
    return;
  }
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    window.sendMessage();
  }
};

function isMutual(myData, otherId, otherData, myId = window.currentUser?.uid) {
  return Boolean(myId)
    && (myData.following || []).includes(otherId)
    && (otherData.following || []).includes(myId);
}

function convPartner(conv) {
  if (conv.type === 'group') return null;
  const uid = window.currentUser.uid;
  return conv.participants?.find(id => id !== uid);
}

window.showMessages = async () => {
  window.discardVoiceMessage();
  window.discardMessageImage();
  window.closeMessageEmojiPicker();
  clearMessageReply();
  hideAllViews();
  const messagesView = document.getElementById('messages-view');
  if (!messagesView) return;
  messagesView.style.display = 'flex';
  const rc=document.querySelector('.right-col'); if(rc) rc.style.display='none';
  setNavActive('nav-messages');
  await window.markMessageNotificationsRead();
  document.getElementById('messages-thread').style.display = 'none';
  document.getElementById('messages-empty').style.display = 'block';
  conversationOpenGeneration++;
  activeConvId = null;
  activeConversationData = null;
  if (msgUnsub) { msgUnsub(); msgUnsub = null; }
  const sb = document.querySelector('.messages-sidebar');
  const mn = document.querySelector('.messages-main');
  if (sb) sb.classList.remove('hidden');
  if (mn) mn.classList.remove('active');
  await loadConversations();
  watchGroupInvitations();
};

async function loadConversations() {
  const list = document.getElementById('conversations-list');
  if (!list || !window.currentUser) return;
  const loadGeneration = ++convLoadGeneration;
  convRenderGeneration++;
  list.innerHTML = '<div class="loading-spinner" style="padding:2rem"><div class="spinner"></div></div>';
  if (convUnsub) convUnsub();
  convUnsub = db.collection('conversations')
    .where('participants', 'array-contains', window.currentUser.uid)
    .onSnapshot(snap => {
      if (loadGeneration !== convLoadGeneration) return;
      const renderGeneration = ++convRenderGeneration;
      list.innerHTML = '';
      if (snap.empty) {
        list.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text3);font-size:.85rem">Aucune conversation.<br>Abonne-toi mutuellement à quelqu\'un pour discuter.</div>';
        return;
      }
      const convs = [];
      snap.forEach(d => {
        const conv = { id: d.id, ...d.data() };
        if (conv.type === 'group' && conv.deleting === true
            && conv.createdBy !== window.currentUser.uid) return;
        convs.push(conv);
      });
      if (activeConversationData?.type === 'group'
          && !convs.some(conv => conv.id === activeConvId)) {
        window.discardVoiceMessage();
        window.discardMessageImage();
        window.closeMessageEmojiPicker();
        clearMessageReply();
        conversationOpenGeneration++;
        if (msgUnsub) { msgUnsub(); msgUnsub = null; }
        activeConvId = null;
        activeConversationData = null;
        document.getElementById('messages-thread').style.display = 'none';
        document.getElementById('messages-empty').style.display = 'block';
        document.getElementById('thread-messages').innerHTML = '';
        const sidebar = document.querySelector('.messages-sidebar');
        const main = document.querySelector('.messages-main');
        if (sidebar) sidebar.classList.remove('hidden');
        if (main) main.classList.remove('active');
      }
      if (!convs.length) {
        list.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text3);font-size:.85rem">Aucune conversation.</div>';
        return;
      }
      convs.sort((a, b) => {
        const aTime = a.lastActivity?.toMillis ? a.lastActivity.toMillis() : 0;
        const bTime = b.lastActivity?.toMillis ? b.lastActivity.toMillis() : 0;
        return bTime - aTime;
      });
      const partnerIds = [...new Set(convs.map(convPartner).filter(Boolean))];
      Promise.all(partnerIds.map(id => db.collection('users').doc(id).get())).then(userDocs => {
        if (loadGeneration !== convLoadGeneration || renderGeneration !== convRenderGeneration) return;
        const partners = {};
        userDocs.forEach(s => { if (s.exists) partners[s.id] = s.data(); });
        convs.forEach(conv => {
          const pid = convPartner(conv);
          list.appendChild(buildConvCard(conv, partners[pid]));
        });
      }).catch(error => {
        console.error('Conversation participants loading error:', error);
        if (loadGeneration !== convLoadGeneration || renderGeneration !== convRenderGeneration) return;
        list.innerHTML = '<div class="messages-error"><i class="fas fa-triangle-exclamation"></i><p>Impossible de charger les profils des conversations.</p></div>';
      });
    }, error => {
      if (loadGeneration !== convLoadGeneration) return;
      convRenderGeneration++;
      console.error('Conversations loading error:', error);
      list.innerHTML = '<div class="messages-error"><i class="fas fa-triangle-exclamation"></i><p>Impossible de charger les conversations.</p><small>Vérifie les règles et l’index Firestore.</small></div>';
    });
}

function buildConvCard(conv, partnerData) {
  const isGroup = conv.type === 'group';
  const card = document.createElement('div');
  card.className = 'conv-card' + (conv.id === activeConvId ? ' active' : '');
  card.id = 'conv-' + conv.id;
  const u = partnerData || {};
  const displayName = isGroup ? conv.name || 'Groupe' : u.displayName || 'Anonyme';
  const photoURL = isGroup ? conv.photoURL : u.photoURL;
  const ini = displayName.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  const av = photoURL
    ? `<img src="${escH(photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`
    : isGroup ? '<i class="fas fa-users"></i>' : ini;
  const lastText = conv.lastMessage?.text || '';
  const last = isGroup && conv.lastMessage?.senderName
    ? `${conv.lastMessage.senderName}: ${lastText}`
    : lastText;
  const time = conv.lastMessage?.createdAt?.toDate ? fmtTime(conv.lastMessage.createdAt.toDate()) : '';
  card.innerHTML = `
    <div class="avatar" style="width:40px;height:40px;font-size:.8rem;flex-shrink:0">${av}</div>
    <div class="conv-card-info">
      <div class="conv-card-name">${escH(displayName)}${isGroup ? ` <small>${(conv.participants || []).length}</small>` : ''}</div>
      <div class="conv-card-last">${escH(last.slice(0,60))}</div>
    </div>
    <div class="conv-card-time">${time}</div>`;
  card.onclick = () => openConversation(conv.id);
  return card;
}

async function openConversation(convId) {
  closeMessageActionMenu();
  window.discardVoiceMessage();
  window.discardMessageImage();
  window.closeMessageEmojiPicker();
  clearMessageReply();
  const openGeneration = ++conversationOpenGeneration;
  activeConvId = convId;
  activeConversationData = null;
  document.querySelectorAll('.conv-card').forEach(c => c.classList.remove('active'));
  const card = document.getElementById('conv-' + convId);
  if (card) card.classList.add('active');
  document.getElementById('messages-empty').style.display = 'none';
  document.getElementById('messages-thread').style.display = 'flex';
  const sb = document.querySelector('.messages-sidebar');
  const mn = document.querySelector('.messages-main');
  if (sb) sb.classList.add('hidden');
  if (mn) mn.classList.add('active');
  if (msgUnsub) { msgUnsub(); msgUnsub = null; }

  let conversationSnap;
  try {
    conversationSnap = await db.collection('conversations').doc(convId).get();
  } catch (error) {
    console.error('Conversation loading error:', error);
    showToast('Impossible de charger cette conversation.');
    return;
  }
  if (openGeneration !== conversationOpenGeneration || activeConvId !== convId) return;
  if (!conversationSnap.exists) return;
  const conv = { id: convId, ...conversationSnap.data() };
  activeConversationData = conv;
  const header = document.getElementById('thread-header');
  if (conv.type === 'group') {
    const displayName = conv.name || 'Groupe';
    const av = conv.photoURL
      ? `<img src="${escH(conv.photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`
      : '<i class="fas fa-users"></i>';
    header.innerHTML = `
      <button class="conv-back-btn" onclick="backToConversations()" aria-label="Retour"><i class="fas fa-chevron-left"></i></button>
      <div class="avatar" style="width:36px;height:36px;font-size:.75rem;flex-shrink:0">${av}</div>
      <div class="thread-header-info">
        <div class="thread-header-name">${escH(displayName)}</div>
        <div class="thread-header-handle">${(conv.participants || []).length} membre${(conv.participants || []).length === 1 ? '' : 's'}</div>
      </div>
      ${conv.admins?.includes(window.currentUser.uid) ? '<button class="messages-create-group" type="button" onclick="openGroupManageModal()" aria-label="Gérer le groupe"><i class="fas fa-gear"></i></button>' : ''}
      ${conv.createdBy !== window.currentUser.uid ? '<button class="messages-create-group" type="button" onclick="leaveCurrentGroup()" aria-label="Quitter le groupe"><i class="fas fa-right-from-bracket"></i></button>' : ''}`;
  } else {
    const partnerId = convPartner(conv);
    if (!partnerId) return;
    let snap;
    try {
      snap = await db.collection('users').doc(partnerId).get();
    } catch (error) {
      console.error('Conversation participant loading error:', error);
      showToast('Impossible de charger le profil de cette conversation.');
      return;
    }
    if (openGeneration !== conversationOpenGeneration || activeConvId !== convId || !snap.exists) return;
    const u = snap.data();
    const ini = (u.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const av = u.photoURL ? `<img src="${escH(u.photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>` : ini;
    header.innerHTML = `
      <button class="conv-back-btn" onclick="backToConversations()"><i class="fas fa-chevron-left"></i></button>
      <div class="avatar" style="width:36px;height:36px;font-size:.75rem;flex-shrink:0" onclick="showProfile('${partnerId}')">${av}</div>
      <div class="thread-header-info" onclick="showProfile('${partnerId}')">
        <div class="thread-header-name">${escH(u.displayName||'Anonyme')}</div>
        <div class="thread-header-handle">@${escH(u.handle||'user')}</div>
      </div>`;
  }
  // Listen for messages
  const threadMessages = document.getElementById('thread-messages');
  delete threadMessages.dataset.initialized;
  threadMessages.innerHTML = '<div class="loading-spinner" style="padding:2rem"><div class="spinner"></div></div>';
  // Listen for new messages
  msgUnsub = db.collection('conversations').doc(convId).collection('messages')
    .orderBy('createdAt', 'asc')
    .onSnapshot(msgSnap => {
      if (openGeneration !== conversationOpenGeneration || activeConvId !== convId) return;
      const container = document.getElementById('thread-messages');
      const wasInitialized = container.dataset.initialized === 'true';
      const wasNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 80;
      container.innerHTML = '';
      const myUid = window.currentUser.uid;
      msgSnap.forEach(d => {
        const m = d.data();
        const isOwn = m.senderId === myUid;
        // Mark incoming messages as read immediately
        if (conv.type !== 'group' && !isOwn && !m.read) d.ref.update({ read: true });
        const div = document.createElement('div');
        div.className = 'msg-bubble' + (isOwn ? ' msg-own' : '');
        div.dataset.messageId = d.id;
        if (conv.type === 'group' && !isOwn) {
          const sender = document.createElement('div');
          sender.className = 'msg-sender';
          sender.textContent = m.senderName || 'Membre';
          div.appendChild(sender);
        }
        if (m.replyTo && typeof m.replyTo === 'object') {
          const quote = document.createElement('button');
          quote.type = 'button';
          quote.className = 'msg-reply-quote';
          const quotedSender = document.createElement('strong');
          quotedSender.textContent = typeof m.replyTo.senderName === 'string'
            ? m.replyTo.senderName
            : 'Membre';
          const quotedText = document.createElement('span');
          quotedText.textContent = typeof m.replyTo.text === 'string' ? m.replyTo.text : 'Message';
          quote.append(quotedSender, quotedText);
          quote.addEventListener('click', () => {
            const original = Array.from(container.querySelectorAll('.msg-bubble'))
              .find(item => item.dataset.messageId === m.replyTo.messageId);
            original?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            original?.classList.add('msg-reply-target');
            if (original) setTimeout(() => original.classList.remove('msg-reply-target'), 1200);
          });
          div.appendChild(quote);
        }
        if (m.text) {
          const text = document.createElement('div');
          text.className = 'msg-text';
          text.textContent = m.text;
          div.appendChild(text);
        }
        const imageURL = getMessageImageURL(m);
        if (imageURL) {
          if (isSafeMessageMediaURL(imageURL)) {
            const media = document.createElement('div');
            media.className = 'msg-media-wrap';
            const image = document.createElement('img');
            image.className = 'msg-img';
            image.src = imageURL;
            image.alt = m.mediaType === 'gif' ? 'GIF envoyé dans la conversation' : 'Image dans la conversation';
            image.loading = 'lazy';
            image.addEventListener('click', () => window.openLightbox(imageURL));
            image.onerror = () => {
              image.remove();
              const fallback = document.createElement('div');
              fallback.className = 'msg-media-fallback';
              fallback.textContent = m.mediaType === 'gif' ? 'GIF indisponible' : 'Image indisponible';
              media.appendChild(fallback);
            };
            media.appendChild(image);
            if (m.mediaType === 'gif') {
              const badge = document.createElement('span');
              badge.className = 'msg-media-type';
              badge.textContent = 'GIF';
              media.appendChild(badge);
            }
            div.appendChild(media);
          } else {
            const fallback = document.createElement('div');
            fallback.className = 'msg-media-fallback';
            fallback.textContent = m.mediaType === 'gif' ? 'GIF indisponible' : 'Image indisponible';
            div.appendChild(fallback);
          }
        }
        if (m.audioURL) {
          if (isSafeMessageMediaURL(m.audioURL)) {
            const audio = document.createElement('div');
            audio.innerHTML = buildAudioPlayer(m.audioURL);
            div.appendChild(audio.firstElementChild);
          } else {
            const fallback = document.createElement('div');
            fallback.className = 'msg-media-fallback';
            fallback.textContent = 'Message vocal indisponible';
            div.appendChild(fallback);
          }
        }
        const time = m.createdAt?.toDate ? fmtTime(m.createdAt.toDate()) : '';
        const meta = document.createElement('div');
        meta.className = 'msg-time';
        const actions = document.createElement('button');
        actions.type = 'button';
        actions.className = 'msg-action-trigger';
        actions.title = 'Actions du message';
        actions.setAttribute('aria-label', 'Actions du message');
        const actionsIcon = document.createElement('i');
        actionsIcon.className = 'fas fa-ellipsis';
        actions.appendChild(actionsIcon);
        actions.addEventListener('click', event => {
          event.stopPropagation();
          const bounds = actions.getBoundingClientRect();
          showMessageActionMenu(
            d.id, m, conv.type === 'group', bounds.left + bounds.width / 2, bounds.bottom
          );
        });
        meta.append(actions, document.createTextNode(time));
        if (isOwn && conv.type !== 'group') {
          const readMark = document.createElement('span');
          readMark.className = `msg-read${m.read ? ' msg-read-confirmed' : ''}`;
          readMark.title = m.read ? 'Lu' : 'Envoyé';
          readMark.setAttribute('aria-label', readMark.title);
          const icon = document.createElement('i');
          icon.className = `fas ${m.read ? 'fa-check-double' : 'fa-check'}`;
          readMark.appendChild(icon);
          meta.appendChild(readMark);
        }
        div.appendChild(meta);
        const reactionCounts = new Map();
        if (m.reactions && typeof m.reactions === 'object' && !Array.isArray(m.reactions)) {
          Object.entries(m.reactions).forEach(([userId, emoji]) => {
            if (!MESSAGE_REACTIONS.includes(emoji)) return;
            const entry = reactionCounts.get(emoji) || { count: 0, mine: false };
            entry.count++;
            entry.mine ||= userId === myUid;
            reactionCounts.set(emoji, entry);
          });
        }
        if (reactionCounts.size) {
          const reactionRow = document.createElement('div');
          reactionRow.className = 'msg-reactions';
          reactionCounts.forEach((reaction, emoji) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = `msg-reaction-chip${reaction.mine ? ' is-mine' : ''}`;
            chip.setAttribute('aria-label', `${reaction.count} réaction${reaction.count > 1 ? 's' : ''} ${emoji}`);
            const symbol = document.createElement('span');
            symbol.textContent = emoji;
            const count = document.createElement('span');
            count.textContent = reaction.count;
            chip.append(symbol, count);
            chip.addEventListener('click', () => window.toggleMessageReaction(d.id, emoji));
            reactionRow.appendChild(chip);
          });
          div.appendChild(reactionRow);
        }
        let longPressTimer = null;
        div.addEventListener('pointerdown', event => {
          if (event.pointerType !== 'touch' || event.target.closest('button')) return;
          const x = event.clientX;
          const y = event.clientY;
          longPressTimer = setTimeout(() => {
            longPressTimer = null;
            showMessageActionMenu(d.id, m, conv.type === 'group', x, y);
          }, 550);
        });
        ['pointerup', 'pointercancel', 'pointermove', 'pointerleave'].forEach(eventName => {
          div.addEventListener(eventName, () => {
            if (longPressTimer) clearTimeout(longPressTimer);
            longPressTimer = null;
          });
        });
        div.addEventListener('contextmenu', event => {
          event.preventDefault();
          showMessageActionMenu(d.id, m, conv.type === 'group', event.clientX, event.clientY);
        });
        container.appendChild(div);
      });
      container.dataset.initialized = 'true';
      if (!wasInitialized || wasNearBottom) container.scrollTop = container.scrollHeight;
    });
}

function isSafeMessageMediaURL(value) {
  if (typeof value !== 'string' || value.length > 2000) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function getMessageImageURL(message) {
  if (message.mediaType !== 'gif' || typeof message.imageURL !== 'string') return message.imageURL;
  return message.imageURL.replace('/upload/q_auto,f_auto,w_800/', '/upload/');
}

window.deleteMessage = async messageId => {
  const convId = activeConvId;
  const uid = window.currentUser?.uid;
  if (!convId || !uid || !messageId) return;
  if (!await showConfirm('Supprimer définitivement ce message pour tout le monde ?')) return;
  if (activeConvId !== convId) return;
  try {
    const conversationRef = db.collection('conversations').doc(convId);
    const messageRef = conversationRef.collection('messages').doc(messageId);
    const initialConversationSnapshot = await conversationRef.get();
    const lastMessageId = initialConversationSnapshot.data()?.lastMessage?.messageId;
    let legacyLatestMessageId = null;
    if (initialConversationSnapshot.exists && !lastMessageId) {
      const latestSnapshot = await conversationRef.collection('messages')
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get();
      legacyLatestMessageId = latestSnapshot.docs[0]?.id || null;
    }
    await db.runTransaction(async transaction => {
      const messageSnapshot = await transaction.get(messageRef);
      const conversationSnapshot = await transaction.get(conversationRef);
      if (!messageSnapshot.exists) throw new Error('Ce message a déjà été supprimé.');
      if (!conversationSnapshot.exists) throw new Error('Cette conversation est introuvable.');
      const message = messageSnapshot.data();
      const conversation = conversationSnapshot.data();
      if (message.senderId !== uid) throw new Error('Tu peux uniquement supprimer tes propres messages.');
      if (!(conversation.participants || []).includes(uid) || conversation.deleting === true) {
        throw new Error('Cette conversation ne permet plus de supprimer le message.');
      }
      const isLatestMessage = conversation.lastMessage?.messageId === messageId
        || (!conversation.lastMessage?.messageId && legacyLatestMessageId === messageId);
      if (isLatestMessage) {
        const lastMessage = {
          text: 'Message supprimé',
          senderId: uid,
          createdAt: fv.serverTimestamp()
        };
        if (conversation.type === 'group') {
          lastMessage.senderName = window.currentUserData?.displayName
            || window.currentUser.displayName
            || 'Membre';
          lastMessage.senderName = lastMessage.senderName.slice(0, 80);
        }
        transaction.update(conversationRef, {
          lastMessage,
          lastActivity: fv.serverTimestamp()
        });
      }
      transaction.delete(messageRef);
    });
    showToast('Message supprimé.');
  } catch (error) {
    console.error('Message deletion error:', error);
    showToast(error.message || 'Impossible de supprimer ce message.');
  }
};

window.backToConversations = () => {
  closeMessageActionMenu();
  window.discardVoiceMessage();
  window.discardMessageImage();
  window.closeMessageEmojiPicker();
  clearMessageReply();
  conversationOpenGeneration++;
  if (msgUnsub) { msgUnsub(); msgUnsub = null; }
  const sb = document.querySelector('.messages-sidebar');
  const mn = document.querySelector('.messages-main');
  if (sb) sb.classList.remove('hidden');
  if (mn) mn.classList.remove('active');
};

function closeMessages() {
  closeMessageActionMenu();
  window.discardVoiceMessage();
  window.discardMessageImage();
  window.closeMessageEmojiPicker();
  clearMessageReply();
  convLoadGeneration++;
  convRenderGeneration++;
  conversationOpenGeneration++;
  if (msgUnsub) { msgUnsub(); msgUnsub = null; }
  if (convUnsub) { convUnsub(); convUnsub = null; }
  if (groupInvitationUnsub) { groupInvitationUnsub(); groupInvitationUnsub = null; }
  activeConvId = null;
  activeConversationData = null;
}

function parseGroupHandles(value) {
  return [...new Set(value.split(',').map(handle => handle.trim().replace(/^@/, '').toLowerCase()).filter(Boolean))];
}

function isValidGroupPhotoURL(value) {
  if (!value) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function setGroupError(id, message) {
  const element = document.getElementById(id);
  if (element) element.textContent = message || '';
}

async function findMutualUsers(handles, inviterId, inviterData) {
  if (!handles.length) throw new Error('Ajoute au moins une personne.');
  if (handles.length > 5) throw new Error('Tu peux inviter jusqu’à 5 personnes à la fois.');
  return Promise.all(handles.map(async handle => {
    const snapshot = await db.collection('users').where('handle', '==', handle).limit(1).get();
    if (snapshot.empty) throw new Error(`Le compte @${handle} est introuvable.`);
    const user = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
    if (user.id === inviterId) throw new Error('Tu ne peux pas t’ajouter au groupe.');
    if (!isMutual(inviterData, user.id, user, inviterId)) {
      throw new Error(`Vous devez être abonnés mutuellement avec @${handle}.`);
    }
    return user;
  }));
}

function setGroupCreateLoading(isLoading) {
  const button = document.getElementById('group-create-submit');
  if (!button) return;
  button.disabled = isLoading;
  button.innerHTML = isLoading
    ? '<i class="fas fa-spinner fa-spin"></i> Création...'
    : '<i class="fas fa-plus"></i> Créer le groupe';
}

window.openGroupCreateModal = () => {
  const modal = document.getElementById('group-create-modal');
  if (!modal) return;
  setGroupError('group-create-error', '');
  modal.classList.add('open');
  document.getElementById('group-create-name')?.focus();
};

window.closeGroupCreateModal = () => {
  document.getElementById('group-create-modal')?.classList.remove('open');
};

window.submitGroupCreate = async event => {
  event.preventDefault();
  if (!window.currentUser) {
    showToast('Connecte-toi pour créer un groupe.');
    return;
  }
  const name = document.getElementById('group-create-name').value.trim();
  const photoURL = document.getElementById('group-create-photo').value.trim();
  const handles = parseGroupHandles(document.getElementById('group-create-handles').value);
  if (!name || name.length > 60) {
    setGroupError('group-create-error', 'Le nom du groupe doit contenir entre 1 et 60 caractères.');
    return;
  }
  if (!isValidGroupPhotoURL(photoURL)) {
    setGroupError('group-create-error', 'La photo doit utiliser une adresse HTTPS valide.');
    return;
  }
  setGroupError('group-create-error', '');
  setGroupCreateLoading(true);
  try {
    const uid = window.currentUser.uid;
    const mySnapshot = await db.collection('users').doc(uid).get();
    if (!mySnapshot.exists) throw new Error('Ton profil est introuvable.');
    const invitees = await findMutualUsers(handles, uid, mySnapshot.data());
    const groupRef = db.collection('conversations').doc();
    const batch = db.batch();
    batch.set(groupRef, {
      type: 'group',
      name,
      photoURL,
      createdBy: uid,
      createdAt: fv.serverTimestamp(),
      lastActivity: fv.serverTimestamp(),
      participants: [uid],
      admins: [uid],
      pendingMemberIds: invitees.map(user => user.id)
    });
    invitees.forEach(user => {
      batch.set(db.collection('users').doc(user.id).collection('groupInvitations').doc(groupRef.id), {
        conversationId: groupRef.id,
        groupName: name,
        groupPhotoURL: photoURL,
        inviterId: uid,
        inviterName: window.currentUserData?.displayName || window.currentUser.displayName || 'Un membre',
        inviteeId: user.id,
        status: 'pending',
        createdAt: fv.serverTimestamp()
      });
    });
    await batch.commit();
    document.getElementById('group-create-name').value = '';
    document.getElementById('group-create-photo').value = '';
    document.getElementById('group-create-handles').value = '';
    window.closeGroupCreateModal();
    await window.showMessages();
    await openConversation(groupRef.id);
  } catch (error) {
    console.error('Group creation error:', error);
    setGroupError('group-create-error', error.message || 'Impossible de créer le groupe.');
  } finally {
    setGroupCreateLoading(false);
  }
};

function watchGroupInvitations() {
  const list = document.getElementById('group-invitations-list');
  if (!list || !window.currentUser) return;
  if (groupInvitationUnsub) groupInvitationUnsub();
  groupInvitationUnsub = db.collection('users').doc(window.currentUser.uid)
    .collection('groupInvitations').where('status', '==', 'pending')
    .onSnapshot(snapshot => {
      list.innerHTML = '';
      snapshot.forEach(doc => {
        const invitation = { id: doc.id, ...doc.data() };
        const card = document.createElement('div');
        card.className = 'group-invitation-card';
        const title = document.createElement('div');
        title.className = 'group-invitation-title';
        title.textContent = `Invitation : ${invitation.groupName || 'Groupe'}`;
        const meta = document.createElement('div');
        meta.className = 'group-invitation-meta';
        meta.textContent = `${invitation.inviterName || 'Un membre'} t’invite à rejoindre ce groupe.`;
        const actions = document.createElement('div');
        actions.className = 'group-invitation-actions';
        const accept = document.createElement('button');
        accept.type = 'button';
        accept.textContent = 'Accepter';
        const decline = document.createElement('button');
        decline.type = 'button';
        decline.textContent = 'Refuser';
        accept.onclick = () => respondToGroupInvitation(invitation.id, true, accept, decline);
        decline.onclick = () => respondToGroupInvitation(invitation.id, false, accept, decline);
        actions.append(accept, decline);
        card.append(title, meta, actions);
        list.appendChild(card);
      });
    }, error => {
      console.error('Group invitations loading error:', error);
      list.innerHTML = '<div class="messages-error"><p>Impossible de charger les invitations de groupe.</p></div>';
    });
}

async function respondToGroupInvitation(conversationId, accepted, acceptButton, declineButton) {
  acceptButton.disabled = true;
  declineButton.disabled = true;
  const uid = window.currentUser.uid;
  const conversationRef = db.collection('conversations').doc(conversationId);
  const invitationRef = db.collection('users').doc(uid).collection('groupInvitations').doc(conversationId);
  const batch = db.batch();
  batch.update(invitationRef, {
    status: accepted ? 'accepted' : 'declined',
    respondedAt: fv.serverTimestamp()
  });
  batch.update(conversationRef, {
    ...(accepted ? { participants: fv.arrayUnion(uid) } : {}),
    pendingMemberIds: fv.arrayRemove(uid),
    lastActivity: fv.serverTimestamp()
  });
  try {
    await batch.commit();
    if (accepted) await openConversation(conversationId);
  } catch (error) {
    console.error('Group invitation response error:', error);
    showToast(error.code === 'permission-denied'
      ? 'Impossible de répondre. Vérifie les règles Firestore.'
      : 'Impossible de répondre à cette invitation.');
    acceptButton.disabled = false;
    declineButton.disabled = false;
  }
}

window.closeGroupManageModal = () => {
  groupManagerGeneration++;
  document.getElementById('group-manage-modal')?.classList.remove('open');
};

window.openGroupManageModal = async () => {
  if (!activeConversationData || activeConversationData.type !== 'group'
      || !activeConversationData.admins?.includes(window.currentUser.uid)) return;
  const modal = document.getElementById('group-manage-modal');
  if (!modal) return;
  setGroupError('group-manage-error', '');
  setGroupError('group-delete-error', '');
  document.getElementById('group-delete-confirm-name').value = '';
  document.getElementById('group-delete-confirmation').style.display = 'none';
  modal.classList.add('open');
  document.getElementById('group-manage-name').value = activeConversationData.name || '';
  document.getElementById('group-manage-photo').value = activeConversationData.photoURL || '';
  window.updateGroupPreview();
  await refreshGroupManager();
};

async function getActiveGroup(requireAdmin = true) {
  if (!activeConvId || activeConversationData?.type !== 'group') throw new Error('Aucun groupe sélectionné.');
  const snapshot = await db.collection('conversations').doc(activeConvId).get();
  if (!snapshot.exists || snapshot.data().type !== 'group') throw new Error('Ce groupe est introuvable.');
  const group = { id: snapshot.id, ...snapshot.data() };
  if (requireAdmin && !group.admins?.includes(window.currentUser.uid)) {
    throw new Error('Seuls les administrateurs peuvent effectuer cette action.');
  }
  activeConversationData = group;
  return group;
}

function appendGroupNote(container, text) {
  const note = document.createElement('div');
  note.className = 'group-empty-note';
  note.textContent = text;
  container.appendChild(note);
}

function setGroupAvatarFallback(avatar) {
  const icon = document.createElement('i');
  icon.className = 'fas fa-users';
  avatar.replaceChildren(icon);
}

function renderGroupPreview(name, photoURL) {
  const nameElement = document.getElementById('group-manage-summary-name');
  const avatar = document.getElementById('group-manage-avatar');
  if (nameElement) nameElement.textContent = name || 'Groupe';
  if (!avatar) return;
  avatar.replaceChildren();
  if (!photoURL || !isValidGroupPhotoURL(photoURL)) {
    setGroupAvatarFallback(avatar);
    return;
  }
  const image = document.createElement('img');
  image.alt = '';
  image.src = photoURL;
  image.onerror = () => {
    if (avatar.contains(image)) setGroupAvatarFallback(avatar);
  };
  avatar.appendChild(image);
}

window.updateGroupPreview = () => {
  renderGroupPreview(
    document.getElementById('group-manage-name')?.value.trim(),
    document.getElementById('group-manage-photo')?.value.trim()
  );
};

async function refreshGroupManager() {
  const generation = ++groupManagerGeneration;
  const membersList = document.getElementById('group-members-list');
  const pendingList = document.getElementById('group-pending-list');
  membersList.innerHTML = '<div class="group-empty-note">Chargement...</div>';
  pendingList.innerHTML = '<div class="group-empty-note">Chargement...</div>';
  try {
    const group = await getActiveGroup();
    const canDelete = group.createdBy === window.currentUser.uid;
    const deleteSection = document.getElementById('group-delete-section');
    const deleteControls = document.getElementById('group-admin-controls');
    if (deleteSection) deleteSection.style.display = canDelete ? 'grid' : 'none';
    if (deleteControls) deleteControls.style.display = group.deleting ? 'none' : '';
    const deleteStartButton = document.getElementById('group-delete-start');
    if (deleteStartButton) {
      deleteStartButton.textContent = group.deleting ? 'Reprendre la suppression' : 'Supprimer le groupe';
    }
    const deleteStatus = document.getElementById('group-delete-status');
    if (deleteStatus) {
      deleteStatus.textContent = group.deleting
        ? 'La suppression a commencé mais n’est pas terminée. Confirme à nouveau pour la reprendre.'
        : '';
    }
    const deleteGroupName = document.getElementById('group-delete-group-name');
    if (deleteGroupName) deleteGroupName.textContent = group.name || 'Groupe';
    const memberIds = group.participants || [];
    const pendingIds = group.pendingMemberIds || [];
    const userIds = [...new Set([...memberIds, ...pendingIds])];
    const userSnaps = await Promise.all(userIds.map(uid => db.collection('users').doc(uid).get()));
    if (generation !== groupManagerGeneration || activeConvId !== group.id) return;
    const memberCount = memberIds.length;
    const pendingCount = pendingIds.length;
    document.getElementById('group-members-count').textContent = String(memberCount);
    document.getElementById('group-pending-count').textContent = String(pendingCount);
    document.getElementById('group-capacity-count').textContent =
      `${memberCount + pendingCount}/50 places utilisées`;
    document.getElementById('group-manage-summary-count').textContent =
      `${memberCount} membre${memberCount === 1 ? '' : 's'} · ${pendingCount} invitation${pendingCount === 1 ? '' : 's'} en attente`;
    document.getElementById('group-manage-name').value = group.name || '';
    document.getElementById('group-manage-photo').value = group.photoURL || '';
    renderGroupPreview(group.name || '', group.photoURL || '');
    const users = {};
    userSnaps.forEach(snapshot => {
      if (snapshot.exists) users[snapshot.id] = snapshot.data();
    });

    membersList.innerHTML = '';
    memberIds.forEach(uid => {
      const user = users[uid] || {};
      const row = document.createElement('div');
      row.className = 'group-member-row';
      const displayName = user.displayName || user.handle || 'Membre';
      const avatar = document.createElement('span');
      avatar.className = 'group-member-avatar';
      avatar.textContent = displayName.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || 'M';
      const details = document.createElement('div');
      details.className = 'group-member-details';
      const name = document.createElement('div');
      name.className = 'group-member-name';
      name.textContent = displayName;
      details.appendChild(name);
      if (user.handle) {
        const handle = document.createElement('span');
        handle.className = 'group-member-handle';
        handle.textContent = `@${user.handle}`;
        details.appendChild(handle);
      }
      const role = document.createElement('span');
      role.className = 'group-member-role';
      const isOwner = uid === group.createdBy;
      role.classList.toggle('is-owner', isOwner);
      role.textContent = isOwner
        ? 'Créateur'
        : (group.admins?.includes(uid) ? 'Admin' : 'Membre');
      row.append(avatar, details, role);
      if (uid !== group.createdBy) {
        const actions = document.createElement('div');
        actions.className = 'group-member-actions';
        const adminButton = document.createElement('button');
        adminButton.type = 'button';
        const isAdmin = group.admins?.includes(uid);
        adminButton.textContent = isAdmin ? 'Rétrograder' : 'Promouvoir';
        adminButton.setAttribute('aria-label', isAdmin
          ? `Rétrograder ${displayName}`
          : `Nommer ${displayName} administrateur`);
        adminButton.onclick = () => updateGroupMember(uid, isAdmin ? 'demote' : 'promote');
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.textContent = 'Retirer';
        removeButton.setAttribute('aria-label', `Retirer ${displayName} du groupe`);
        removeButton.onclick = () => updateGroupMember(uid, 'remove');
        actions.append(adminButton, removeButton);
        row.appendChild(actions);
      }
      membersList.appendChild(row);
    });
    if (!memberIds.length) appendGroupNote(membersList, 'Aucun membre.');

    pendingList.innerHTML = '';
    pendingIds.forEach(uid => {
      const user = users[uid] || {};
      const row = document.createElement('div');
      row.className = 'group-pending-row';
      const avatar = document.createElement('span');
      avatar.className = 'group-member-avatar';
      const displayName = user.displayName || user.handle || 'Membre invité';
      avatar.textContent = displayName.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || 'M';
      const details = document.createElement('div');
      details.className = 'group-member-details';
      const name = document.createElement('div');
      name.className = 'group-pending-name';
      name.textContent = displayName;
      details.appendChild(name);
      if (user.handle) {
        const handle = document.createElement('span');
        handle.className = 'group-member-handle';
        handle.textContent = `@${user.handle}`;
        details.appendChild(handle);
      }
      const actions = document.createElement('div');
      actions.className = 'group-pending-actions';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Annuler';
      cancel.setAttribute('aria-label', `Annuler l’invitation de ${displayName}`);
      cancel.onclick = () => cancelGroupInvitation(uid);
      actions.appendChild(cancel);
      row.append(avatar, details, actions);
      pendingList.appendChild(row);
    });
    if (!pendingIds.length) appendGroupNote(pendingList, 'Aucune invitation en attente.');
  } catch (error) {
    console.error('Group management loading error:', error);
    setGroupError('group-manage-error', error.message || 'Impossible de charger la gestion du groupe.');
  }
}

window.showGroupDeleteConfirmation = () => {
  if (activeConversationData?.createdBy !== window.currentUser?.uid) return;
  setGroupError('group-delete-error', '');
  document.getElementById('group-delete-confirmation').style.display = 'grid';
  document.getElementById('group-delete-confirm-name').focus();
};

window.cancelGroupDeleteConfirmation = () => {
  document.getElementById('group-delete-confirmation').style.display = 'none';
  document.getElementById('group-delete-confirm-name').value = '';
  setGroupError('group-delete-error', '');
};

async function deleteQueryInBatches(query, onProgress) {
  let deleted = 0;
  while (true) {
    const snapshot = await query.limit(10).get();
    if (snapshot.empty) return deleted;
    const batch = db.batch();
    snapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    deleted += snapshot.size;
    if (onProgress) onProgress(deleted);
  }
}

window.deleteCurrentGroup = async () => {
  const confirmButton = document.getElementById('group-delete-confirm-button');
  if (confirmButton.disabled) return;
  confirmButton.disabled = true;
  setGroupError('group-delete-error', '');
  try {
    const group = await getActiveGroup(false);
    if (group.createdBy !== window.currentUser.uid) {
      throw new Error('Seul le créateur du groupe peut le supprimer.');
    }
    if (document.getElementById('group-delete-confirm-name').value.trim() !== group.name) {
      throw new Error('Le nom saisi ne correspond pas au nom du groupe.');
    }

    const groupRef = db.collection('conversations').doc(group.id);
    if (group.deleting !== true) {
      await groupRef.update({
        deleting: true,
        deletedAt: fv.serverTimestamp()
      });
      activeConversationData = { ...group, deleting: true };
    }
    const status = document.getElementById('group-delete-status');
    document.getElementById('group-admin-controls').style.display = 'none';
    status.textContent = 'Suppression des messages...';
    const messageCount = await deleteQueryInBatches(
      groupRef.collection('messages'),
      count => { status.textContent = `${count} message(s) supprimé(s)...`; }
    );
    status.textContent = `${messageCount} message(s) supprimé(s). Suppression des invitations...`;
    const invitationCount = await deleteQueryInBatches(
      db.collectionGroup('groupInvitations').where('conversationId', '==', group.id),
      count => { status.textContent = `${messageCount} message(s) et ${count} invitation(s) supprimé(s)...`; }
    );
    await groupRef.delete();
    if (msgUnsub) { msgUnsub(); msgUnsub = null; }
    activeConvId = null;
    activeConversationData = null;
    window.closeGroupManageModal();
    await window.showMessages();
    showToast(`Groupe supprimé (${messageCount} message(s), ${invitationCount} invitation(s)).`);
  } catch (error) {
    console.error('Group deletion error:', error);
    setGroupError(
      'group-delete-error',
      error.code === 'permission-denied'
        ? 'Suppression refusée. Vérifie que les règles Firestore sont publiées.'
        : error.message || 'Impossible de supprimer complètement le groupe.'
    );
    const status = document.getElementById('group-delete-status');
    if (status) status.textContent = 'La suppression peut être reprise après avoir corrigé le problème.';
  } finally {
    confirmButton.disabled = false;
  }
};

window.saveGroupSettings = async event => {
  event.preventDefault();
  const name = document.getElementById('group-manage-name').value.trim();
  const photoURL = document.getElementById('group-manage-photo').value.trim();
  if (!name || name.length > 60) {
    setGroupError('group-manage-error', 'Le nom du groupe doit contenir entre 1 et 60 caractères.');
    return;
  }
  if (!isValidGroupPhotoURL(photoURL)) {
    setGroupError('group-manage-error', 'La photo doit utiliser une adresse HTTPS valide.');
    return;
  }
  try {
    const group = await getActiveGroup();
    await db.collection('conversations').doc(group.id).update({
      name,
      photoURL,
      lastActivity: fv.serverTimestamp()
    });
    activeConversationData = { ...group, name, photoURL };
    const headerName = document.querySelector('#thread-header .thread-header-name');
    if (headerName) headerName.textContent = name;
    const headerAvatar = document.querySelector('#thread-header .avatar');
    if (headerAvatar) {
      headerAvatar.innerHTML = photoURL
        ? `<img src="${escH(photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`
        : '<i class="fas fa-users"></i>';
    }
    setGroupError('group-manage-error', '');
    showToast('Informations du groupe enregistrées.');
    await refreshGroupManager();
  } catch (error) {
    console.error('Group settings update error:', error);
    setGroupError('group-manage-error', error.message || 'Impossible d’enregistrer le groupe.');
  }
};

window.inviteGroupMembers = async event => {
  event.preventDefault();
  const handles = parseGroupHandles(document.getElementById('group-manage-handles').value);
  if (!handles.length) {
    setGroupError('group-manage-error', 'Ajoute au moins un pseudo.');
    return;
  }
  try {
    const group = await getActiveGroup();
    const inviterId = window.currentUser.uid;
    const mySnapshot = await db.collection('users').doc(inviterId).get();
    if (!mySnapshot.exists) throw new Error('Ton profil est introuvable.');
    const invitees = await findMutualUsers(handles, inviterId, mySnapshot.data());
    const existing = new Set([...(group.participants || []), ...(group.pendingMemberIds || [])]);
    const newInvitees = invitees.filter(user => !existing.has(user.id));
    if (newInvitees.length !== invitees.length) throw new Error('Une personne est déjà membre ou invitée.');
    if ((group.participants || []).length + (group.pendingMemberIds || []).length + newInvitees.length > 50) {
      throw new Error('Un groupe peut contenir au maximum 50 membres, invitations comprises.');
    }
    const batch = db.batch();
    batch.update(db.collection('conversations').doc(group.id), {
      pendingMemberIds: fv.arrayUnion(...newInvitees.map(user => user.id)),
      lastActivity: fv.serverTimestamp()
    });
    newInvitees.forEach(user => {
      batch.set(db.collection('users').doc(user.id).collection('groupInvitations').doc(group.id), {
        conversationId: group.id,
        groupName: group.name || 'Groupe',
        groupPhotoURL: group.photoURL || '',
        inviterId,
        inviterName: window.currentUserData?.displayName || window.currentUser.displayName || 'Un membre',
        inviteeId: user.id,
        status: 'pending',
        createdAt: fv.serverTimestamp()
      });
    });
    await batch.commit();
    document.getElementById('group-manage-handles').value = '';
    setGroupError('group-manage-error', '');
    showToast('Invitation(s) envoyée(s).');
    await refreshGroupManager();
  } catch (error) {
    console.error('Group invitation creation error:', error);
    setGroupError('group-manage-error', error.message || 'Impossible d’envoyer les invitations.');
  }
};

async function updateGroupMember(memberId, action) {
  try {
    const group = await getActiveGroup();
    if (memberId === group.createdBy || !(group.participants || []).includes(memberId)) {
      throw new Error('Cette action n’est pas autorisée pour ce membre.');
    }
    const ref = db.collection('conversations').doc(group.id);
    const changes = { lastActivity: fv.serverTimestamp() };
    if (action === 'promote') changes.admins = fv.arrayUnion(memberId);
    else if (action === 'demote') changes.admins = fv.arrayRemove(memberId);
    else if (action === 'remove') {
      changes.participants = fv.arrayRemove(memberId);
      changes.admins = fv.arrayRemove(memberId);
    } else {
      throw new Error('Action inconnue.');
    }
    await ref.update(changes);
    await refreshGroupManager();
    showToast(action === 'remove' ? 'Membre retiré du groupe.' : 'Rôle du membre mis à jour.');
  } catch (error) {
    console.error('Group member update error:', error);
    setGroupError('group-manage-error', error.message || 'Impossible de modifier ce membre.');
  }
}

async function cancelGroupInvitation(inviteeId) {
  try {
    const group = await getActiveGroup();
    const batch = db.batch();
    batch.update(db.collection('conversations').doc(group.id), {
      pendingMemberIds: fv.arrayRemove(inviteeId),
      lastActivity: fv.serverTimestamp()
    });
    batch.update(
      db.collection('users').doc(inviteeId).collection('groupInvitations').doc(group.id),
      { status: 'cancelled', respondedAt: fv.serverTimestamp() }
    );
    await batch.commit();
    await refreshGroupManager();
  } catch (error) {
    console.error('Group invitation cancellation error:', error);
    setGroupError('group-manage-error', error.message || 'Impossible d’annuler cette invitation.');
  }
}

window.leaveCurrentGroup = async () => {
  try {
    const group = await getActiveGroup(false);
    const uid = window.currentUser.uid;
    if (uid === group.createdBy) {
      showToast('Le créateur ne peut pas quitter son groupe.');
      return;
    }
    if (!window.confirm('Quitter ce groupe ? Tu ne verras plus ses messages.')) return;
    const changes = {
      participants: fv.arrayRemove(uid),
      admins: fv.arrayRemove(uid),
      lastActivity: fv.serverTimestamp()
    };
    await db.collection('conversations').doc(group.id).update(changes);
    activeConvId = null;
    activeConversationData = null;
    window.closeGroupManageModal();
    window.backToConversations();
    await loadConversations();
  } catch (error) {
    console.error('Group leave error:', error);
    showToast(error.message || 'Impossible de quitter le groupe.');
  }
};

window.sendMessage = async () => {
  if (sendingMessage || !activeConvId) return;
  const input = document.getElementById('thread-input');
  const text = input.value.trim();
  const imageInput = document.getElementById('msg-img-input');
  const gifInput = document.getElementById('msg-gif-input');
  const file = messageImageFile;
  const isGif = messageImageIsGif;
  const audioFile = voiceMessageFile;
  if (!text && !file && !audioFile) return;
  sendingMessage = true;
  const sendButton = document.getElementById('msg-send-btn');
  const audioButton = document.getElementById('msg-audio-btn');
  const actionButtons = document.querySelectorAll('.thread-input-row .thread-img-btn');
  const imageRemoveButton = document.getElementById('msg-image-remove-btn');
  const discardButton = document.getElementById('msg-audio-discard-btn');
  if (sendButton) sendButton.disabled = true;
  if (input) input.disabled = true;
  actionButtons.forEach(button => { button.disabled = true; });
  if (imageInput) imageInput.disabled = true;
  if (gifInput) gifInput.disabled = true;
  if (audioButton) audioButton.disabled = true;
  if (imageRemoveButton) imageRemoveButton.disabled = true;
  if (discardButton) discardButton.disabled = true;
  const convId = activeConvId;
  const isGroup = activeConversationData?.type === 'group';
  const senderName = window.currentUserData?.displayName || window.currentUser.displayName || 'Membre';
  const replyTo = activeReply;
  try {
    let imageURL = null;
    let audioURL = null;
    if (file) imageURL = await uploadCloud(file, 'zap/messages');
    if (audioFile) audioURL = await uploadCloud(audioFile, 'zap/messages', 'video');
    const conversationRef = db.collection('conversations').doc(convId);
    const messageRef = conversationRef.collection('messages').doc();
    const batch = db.batch();
    const message = { text, senderId: window.currentUser.uid, createdAt: fv.serverTimestamp(), read: false };
    if (isGroup) message.senderName = senderName;
    if (replyTo) message.replyTo = { ...replyTo };
    if (imageURL) message.imageURL = imageURL;
    if (imageURL && isGif) message.mediaType = 'gif';
    if (audioURL) message.audioURL = audioURL;
    batch.set(messageRef, message);
    const attachmentPreview = [
      imageURL && (isGif ? '[GIF]' : '[Image]'),
      audioURL && '[Message vocal]'
    ].filter(Boolean).join(' ');
    batch.update(conversationRef, {
      lastMessage: {
        text: text || attachmentPreview,
        senderId: window.currentUser.uid,
        ...(isGroup ? { senderName } : {}),
        createdAt: fv.serverTimestamp(),
        messageId: messageRef.id
      },
      lastActivity: fv.serverTimestamp()
    });
    await batch.commit();
    input.value = '';
    if (activeConvId === convId && activeReply === replyTo) clearMessageReply();
    window.discardMessageImage();
    window.closeMessageEmojiPicker();
    if (voiceMessageFile === audioFile) window.discardVoiceMessage();

    try {
      const conversationSnap = await conversationRef.get();
      const conversationData = conversationSnap.data();
      const recipientUids = (conversationData?.participants || [])
        .filter(uid => uid !== window.currentUser.uid);
      await Promise.all(recipientUids.map(uid =>
        createNotification(uid, 'message', {
          contentType: 'message',
          postId: convId,
          excerpt: `${isGroup ? `${senderName}: ` : ''}${text || attachmentPreview}`.slice(0, 100)
        })
      ));
    } catch (error) {
      console.error('Message notification error:', error);
      showToast('Message envoyé, mais la notification n’a pas pu être créée.');
    }
  } catch (error) {
    console.error('Message sending error:', error);
    showToast('Le message n’a pas pu être envoyé. Réessaie.');
  } finally {
    sendingMessage = false;
    if (sendButton) sendButton.disabled = false;
    if (input) input.disabled = false;
    actionButtons.forEach(button => { button.disabled = false; });
    if (imageInput) imageInput.disabled = false;
    if (gifInput) gifInput.disabled = false;
    if (audioButton) audioButton.disabled = false;
    if (imageRemoveButton) imageRemoveButton.disabled = false;
    if (discardButton) discardButton.disabled = false;
  }
};

async function getOrCreateConversation(otherUid) {
  const myUid = window.currentUser.uid;
  const ids = [myUid, otherUid].sort();
  const convId = ids.join('_');
  const ref = db.collection('conversations').doc(convId);
  await ref.set({
    participants: [myUid, otherUid],
    createdAt: fv.serverTimestamp(),
    lastActivity: fv.serverTimestamp()
  }, { merge: true });
  return convId;
}

window.startConversation = async (otherUid) => {
  if (otherUid === window.currentUser.uid) return;
  try {
    const [mySnap, otherSnap] = await Promise.all([
      db.collection('users').doc(window.currentUser.uid).get(),
      db.collection('users').doc(otherUid).get()
    ]);
    if (!mySnap.exists || !otherSnap.exists) return;
    const myData = mySnap.data();
    const otherData = otherSnap.data();
    const mutual = (myData.following || []).includes(otherUid)
      && (otherData.following || []).includes(window.currentUser.uid);
    if (!mutual) {
      showToast('Vous devez être abonnés mutuellement pour discuter.');
      return;
    }
    const convId = await getOrCreateConversation(otherUid);
    await showMessages();
    await openConversation(convId);
  } catch (error) {
    console.error('Conversation creation error:', error);
    showToast(error.code === 'permission-denied' ? 'Permissions Firestore à redéployer.' : 'Impossible de démarrer la discussion.');
  }
};

window.closeMessages = closeMessages;
