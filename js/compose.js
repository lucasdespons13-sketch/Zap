// ══════════════════ COMPOSE ══════════════════
let pollActive = false;
let linkPreviewData = null;
let _linkPreviewTimeout = null;
let editPostId = null;
let clipMode = null;
let selectedVideoPreviewUrl = null;
let restoredImageURL = null;
let restoredAudioURL = null;
let restoredVideoURL = null;
let mentionSuggestionRequestId = 0;
let mentionSuggestionRange = null;
let mentionSuggestionItems = [];
let activeMentionSuggestion = 0;

window.updateComposeCount = () => {
  const ta=document.getElementById('compose-textarea');
  const r=500-ta.value.length;
  const el=document.getElementById('compose-char');
  el.textContent=r; el.classList.toggle('warn',r<20);
  document.getElementById('post-btn').disabled = ta.value.trim().length===0 && !selectedImageFile && !selectedAudioFile && !selectedVideoFile && !restoredImageURL && !restoredAudioURL && !restoredVideoURL;
  detectLinkPreview();
  updateMentionSuggestions();
};

function hideMentionSuggestions() {
  mentionSuggestionRequestId++;
  mentionSuggestionRange = null;
  mentionSuggestionItems = [];
  const panel = document.getElementById('mention-suggestions');
  if (panel) {
    panel.hidden = true;
    panel.innerHTML = '';
  }
}

function setActiveMentionSuggestion(index) {
  if (!mentionSuggestionItems.length) return;
  activeMentionSuggestion = (index + mentionSuggestionItems.length) % mentionSuggestionItems.length;
  document.querySelectorAll('#mention-suggestions .mention-option').forEach((option, optionIndex) => {
    option.classList.toggle('active', optionIndex === activeMentionSuggestion);
    option.setAttribute('aria-selected', optionIndex === activeMentionSuggestion ? 'true' : 'false');
  });
}

function insertMentionSuggestion(handle) {
  const textarea = document.getElementById('compose-textarea');
  if (!textarea || !mentionSuggestionRange) return;
  const { start, end } = mentionSuggestionRange;
  const replacement = `@${handle} `;
  textarea.value = textarea.value.slice(0, start) + replacement + textarea.value.slice(end);
  const caret = start + replacement.length;
  textarea.focus();
  textarea.setSelectionRange(caret, caret);
  hideMentionSuggestions();
  updateComposeCount();
}

window.handleMentionSuggestionKey = event => {
  const panel = document.getElementById('mention-suggestions');
  if (!panel || panel.hidden) return false;
  if (event.key === 'Escape') {
    event.preventDefault();
    hideMentionSuggestions();
    return true;
  }
  if (event.key === 'ArrowDown' && mentionSuggestionItems.length) {
    event.preventDefault();
    setActiveMentionSuggestion(activeMentionSuggestion + 1);
    return true;
  }
  if (event.key === 'ArrowUp' && mentionSuggestionItems.length) {
    event.preventDefault();
    setActiveMentionSuggestion(activeMentionSuggestion - 1);
    return true;
  }
  if ((event.key === 'Enter' || event.key === 'Tab') && mentionSuggestionItems.length) {
    event.preventDefault();
    insertMentionSuggestion(mentionSuggestionItems[activeMentionSuggestion].handle);
    return true;
  }
  return false;
};

async function updateMentionSuggestions() {
  const textarea = document.getElementById('compose-textarea');
  const panel = document.getElementById('mention-suggestions');
  if (!textarea || !panel) return;
  const caret = textarea.selectionStart;
  const match = textarea.value.slice(0, caret).match(/(^|[^\w@])@([a-z0-9_]*)$/i);
  if (!match) {
    hideMentionSuggestions();
    return;
  }
  mentionSuggestionRange = { start: caret - match[2].length - 1, end: caret };
  if (window.currentUserData?.verified !== true) {
    mentionSuggestionItems = [];
    panel.innerHTML = '<div class="mention-suggestion-message">Les mentions sont réservées aux comptes vérifiés.</div>';
    panel.hidden = false;
    return;
  }

  const requestId = ++mentionSuggestionRequestId;
  const handlePrefix = match[2].toLowerCase();
  panel.innerHTML = '<div class="mention-suggestion-message">Recherche de comptes…</div>';
  panel.hidden = false;
  try {
    let query = db.collection('users').orderBy('handle');
    if (handlePrefix) query = query.startAt(handlePrefix).endAt(`${handlePrefix}\uf8ff`);
    const snapshot = await query.limit(12).get();
    if (requestId !== mentionSuggestionRequestId) return;
    mentionSuggestionItems = snapshot.docs
      .filter(doc => doc.id !== window.currentUser?.uid)
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(user => typeof user.handle === 'string' && user.handle.toLowerCase().startsWith(handlePrefix))
      .slice(0, 6);
    panel.innerHTML = '';
    if (!mentionSuggestionItems.length) {
      panel.innerHTML = '<div class="mention-suggestion-message">Aucun compte trouvé.</div>';
      return;
    }
    mentionSuggestionItems.forEach((user, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = `mention-option${index === 0 ? ' active' : ''}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
      option.textContent = `@${user.handle} · ${user.displayName || 'Membre ZAP'}`;
      option.addEventListener('mousedown', event => {
        event.preventDefault();
        insertMentionSuggestion(user.handle);
      });
      panel.appendChild(option);
    });
    activeMentionSuggestion = 0;
  } catch (error) {
    if (requestId !== mentionSuggestionRequestId) return;
    console.error('Mention suggestions loading error:', error);
    mentionSuggestionItems = [];
    panel.innerHTML = '<div class="mention-suggestion-message">Impossible de charger les suggestions.</div>';
  }
}

async function resolveZapMentions(text) {
  const handles = window.extractZapMentionHandles(text);
  if (!handles.length) return [];
  if (window.currentUserData?.verified !== true) {
    throw new Error('Les mentions sont réservées aux comptes vérifiés.');
  }
  if (handles.length > 10) throw new Error('Tu peux mentionner jusqu’à 10 comptes par Zap.');
  const snapshots = await Promise.all(handles.map(handle =>
    db.collection('users').where('handle', '==', handle).limit(1).get()
  ));
  const mentionedUserIds = snapshots.map(snapshot => snapshot.docs[0]?.id || null);
  const missingIndex = mentionedUserIds.findIndex(userId => !userId);
  if (missingIndex !== -1) throw new Error(`Le compte @${handles[missingIndex]} est introuvable.`);
  return [...new Set(mentionedUserIds)];
}
window.resolveZapMentions = resolveZapMentions;

function detectLinkPreview() {
  if (_linkPreviewTimeout) clearTimeout(_linkPreviewTimeout);
  _linkPreviewTimeout = setTimeout(() => {
    const ta = document.getElementById('compose-textarea');
    const urlMatch = ta.value.match(/https?:\/\/[^\s]{5,}/);
    if (urlMatch && !linkPreviewData) {
      fetchLinkPreview(urlMatch[0]);
    } else if (!urlMatch) {
      linkPreviewData = null;
      document.getElementById('link-preview-wrap').style.display = 'none';
    }
  }, 800);
}

async function fetchLinkPreview(url) {
  try {
    const res = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(url) + '&timeout=5000');
    const data = await res.json();
    if (data.status === 'success' && data.data) {
      linkPreviewData = { url, title: data.data.title || '', description: data.data.description || '', image: data.data.image?.url || '' };
      const wrap = document.getElementById('link-preview-wrap');
      wrap.innerHTML = `<div class="lp-card"><button class="lp-remove" onclick="removeLinkPreview()"><i class="fas fa-xmark"></i></button>
        ${linkPreviewData.image?`<img src="${linkPreviewData.image}" class="lp-card-img"/>`:''}
        <div class="lp-card-body"><div class="lp-card-title">${escH(linkPreviewData.title)}</div>
        ${linkPreviewData.description?`<div class="lp-card-desc">${escH(linkPreviewData.description)}</div>`:''}
        <div class="lp-card-url">${escH(url)}</div></div></div>`;
      wrap.style.display = '';
    }
  } catch(e) {}
}

window.removeLinkPreview = () => {
  linkPreviewData = null;
  document.getElementById('link-preview-wrap').style.display = 'none';
};

window.handleImageSelect = e => {
  const file=e.target.files[0]; if(!file) return;
  selectedImageFile=file;
  selectedAudioFile=null; removeAudio();
  selectedVideoFile=null; removeVideo();
  const rd=new FileReader();
  rd.onload=ev=>{
    document.getElementById('image-preview').src=ev.target.result;
    document.getElementById('image-preview-wrap').style.display='block';
  };
  rd.readAsDataURL(file);
  document.getElementById('post-btn').disabled=false;
};

window.removeImage = () => {
  selectedImageFile=null;
  restoredImageURL=null;
  document.getElementById('image-preview-wrap').style.display='none';
  document.getElementById('image-preview').src='';
  document.getElementById('img-input').value='';
};

window.handleVideoSelect = e => {
  const file=e.target.files[0]; if(!file) return;
  if(file.size > 300 * 1024 * 1024) { e.target.value=''; showToast('La vidéo ne doit pas dépasser 300 Mo.'); return; }
  if(selectedVideoPreviewUrl) URL.revokeObjectURL(selectedVideoPreviewUrl);
  selectedVideoPreviewUrl=URL.createObjectURL(file);
  selectedVideoFile=file;
  selectedImageFile=null; removeImage();
  selectedAudioFile=null; removeAudio();
  document.getElementById('video-preview').src=selectedVideoPreviewUrl;
  document.getElementById('video-preview-wrap').style.display='block';
  document.getElementById('post-btn').disabled=false;
};

window.removeVideo = () => {
  selectedVideoFile=null;
  restoredVideoURL=null;
  if(selectedVideoPreviewUrl) { URL.revokeObjectURL(selectedVideoPreviewUrl); selectedVideoPreviewUrl=null; }
  document.getElementById('video-preview-wrap').style.display='none';
  document.getElementById('video-preview').src='';
  document.getElementById('video-input').value='';
};

window.handleAudioSelect = e => {
  const file=e.target.files[0]; if(!file) return;
  selectedAudioFile=file;
  selectedImageFile=null; removeImage();
  selectedVideoFile=null; removeVideo();
  document.getElementById('audio-preview-name').textContent=file.name;
  document.getElementById('audio-preview-wrap').style.display='flex';
  document.getElementById('post-btn').disabled=false;
};

window.removeAudio = () => {
  selectedAudioFile=null;
  restoredAudioURL=null;
  document.getElementById('audio-preview-wrap').style.display='none';
  document.getElementById('audio-preview-name').textContent='';
  document.getElementById('audio-input').value='';
};

window.toggleClipMode = () => {
  if (clipMode) {
    clipMode = null;
    document.getElementById('clip-toggle-btn').classList.remove('active');
    return;
  }
  const game = prompt('Pour quel jeu est ce clip ? (ex: Valorant, Fortnite, Elden Ring…)');
  if (!game || !game.trim()) return;
  clipMode = game.trim();
  document.getElementById('clip-toggle-btn').classList.add('active');
  showToast('<i class="fas fa-video"></i> Clip : ' + clipMode);
};

window.submitPost = async () => {
  if (window.isMaintenanceMode !== false && !editPostId) {
    showToast(window.isMaintenanceMode === true
      ? 'La publication de nouveaux Zaps est suspendue pendant la maintenance.'
      : 'Le mode maintenance est en cours de vérification. Réessaie dans un instant.');
    return;
  }
  const ta=document.getElementById('compose-textarea');
  const text=ta.value.trim();
  if(!text&&!selectedImageFile&&!selectedAudioFile&&!selectedVideoFile&&!restoredImageURL&&!restoredAudioURL&&!restoredVideoURL) return;
  let mentionedUserIds;
  try {
    mentionedUserIds = await resolveZapMentions(text);
  } catch (error) {
    if (error.code) console.error('Zap mention validation failed:', error);
    showToast(error.message || 'Impossible de vérifier les comptes mentionnés.');
    return;
  }
  let audience;
  try {
    if (editPostId && document.getElementById('compose-audience').disabled) {
      const selected = document.getElementById('compose-audience').value;
      audience = selected === 'public' ? { audience: 'public' } : window.getComposeAudienceData();
    } else {
      audience = window.getComposeAudienceData();
    }
  } catch (error) {
    showToast(error.message || 'Le cercle sélectionné est introuvable.');
    await window.loadComposeCircles();
    return;
  }
  const btn=document.getElementById('post-btn');
  btn.disabled=true; btn.textContent='...';
  let imageURL=restoredImageURL, audioURL=restoredAudioURL, videoURL=restoredVideoURL;
  if(selectedImageFile) imageURL=await uploadCloud(selectedImageFile,'zap/posts','image');
  if(selectedVideoFile) videoURL=await uploadCloud(selectedVideoFile,'zap/posts','video');
  if(selectedAudioFile) audioURL=await uploadCloud(selectedAudioFile,'zap/posts','video');
  const u=window.currentUserData||{};
  let pollData = null;
  if (pollActive) {
    pollData = getPollData();
    if (pollData === false) { btn.disabled=false; btn.textContent='Zapper'; return; }
  }
  const postObj = {
    text,imageURL,audioURL,videoURL,
    mentionedUserIds,
    authorId:window.currentUser.uid,
    authorName:u.displayName||window.currentUser.displayName||'Anonyme',
    authorHandle:u.handle||'user',
    authorPhoto:u.photoURL||window.currentUser.photoURL||null,
    authorGrade:effectiveGrade(u),
    authorVerified:u.verified||false,
    authorTeamMember:u.teamMember===true,
    authorCreatedAt:u.createdAt||null,
    authorClanId: u.clanId || null,
    authorClanTag: u.clanTag || null,
    authorClanColor: u.clanColor || null,
    likes:[],commentCount:0,status:'pending',createdAt:fv.serverTimestamp(),
    ...audience
  };
  if (pollData) postObj.poll = pollData;
  if (linkPreviewData) postObj.linkPreview = linkPreviewData;
  if (clipMode) { postObj.isClip = true; postObj.clipGame = clipMode; clipMode = null; document.getElementById('clip-toggle-btn')?.classList.remove('active'); }
  if (editPostId) {
    const editData = {
      text, imageURL, audioURL, videoURL,
      mentionedUserIds,
      authorVerified: u.verified === true,
      authorTeamMember: u.teamMember === true,
      editedAt: fv.serverTimestamp(),
      ...audience
    };
    editData.poll = pollData || fv.delete();
    editData.linkPreview = linkPreviewData || fv.delete();
    editData.isClip = clipMode ? true : fv.delete();
    if (clipMode) editData.clipGame = clipMode;
    await db.collection('posts').doc(editPostId).update(editData);
    editPostId = null;
    ta.value=''; removeImage(); removeVideo(); removeAudio(); updateComposeCount();
    if (linkPreviewData) { linkPreviewData = null; document.getElementById('link-preview-wrap').style.display = 'none'; }
    if (pollActive) { pollActive=false; document.getElementById('poll-builder-wrap').innerHTML=''; document.getElementById('poll-toggle-btn').classList.remove('active'); }
    document.getElementById('compose-audience').disabled = false;
    btn.disabled=false; btn.textContent='Zapper';
    showToast('<i class="fas fa-pen"></i> Post modifié !');
    return;
  }
  if (linkPreviewData) postObj.linkPreview = linkPreviewData;
  const batch = db.batch();
  const postRef = db.collection('posts').doc();
  batch.set(postRef, postObj);
  batch.update(db.collection('users').doc(window.currentUser.uid), { lastPostAt: fv.serverTimestamp() });
  await batch.commit();
  notifyDiscordPending(text, postRef.id);
  ta.value=''; removeImage(); removeVideo(); removeAudio(); updateComposeCount();
  if (linkPreviewData) { linkPreviewData = null; document.getElementById('link-preview-wrap').style.display = 'none'; }
  if (pollActive) { pollActive=false; document.getElementById('poll-builder-wrap').innerHTML=''; document.getElementById('poll-toggle-btn').classList.remove('active'); }
  document.getElementById('compose-audience').value='public';
  window.onComposeAudienceChange();
  btn.disabled=false; btn.textContent='Zapper';
  showToast('<i class="fas fa-bolt"></i> Zap envoyé ! En attente de validation.');
  setTimeout(()=>checkPostAchievements(), 1000);
};

window.savePostDraft = async () => {
  if (!window.currentUser) { showToast('Connecte-toi pour enregistrer un brouillon.'); return; }
  const text = document.getElementById('compose-textarea').value.trim();
  if (!text && !selectedImageFile && !selectedAudioFile && !selectedVideoFile && !pollActive) {
    showToast('Ajoute du contenu avant d’enregistrer un brouillon.');
    return;
  }
  const button = document.querySelector('.compose-footer .btn-sm-ghost');
  if (button) button.disabled = true;
  try {
    let imageURL = restoredImageURL, audioURL = restoredAudioURL, videoURL = restoredVideoURL;
    if (selectedImageFile) imageURL = await uploadCloud(selectedImageFile, 'zap/posts', 'image');
    if (selectedVideoFile) videoURL = await uploadCloud(selectedVideoFile, 'zap/posts', 'video');
    if (selectedAudioFile) audioURL = await uploadCloud(selectedAudioFile, 'zap/posts', 'video');
    const pollOptions = pollActive
      ? [...document.querySelectorAll('#poll-opts .poll-option-input')].map(input => input.value.trim()).filter(Boolean)
      : [];
    const pollDuration = pollActive ? Number(document.getElementById('poll-duration')?.value || 86400) : 0;
    if (pollActive && pollOptions.length < 2) throw new Error('Un sondage doit contenir au moins deux options.');
    const draft = {
      text, imageURL, audioURL, videoURL,
      pollOptions, pollDuration,
      linkPreview: linkPreviewData || null,
      clipGame: clipMode || '',
      audience: document.getElementById('compose-audience').value || 'public',
      updatedAt: fv.serverTimestamp(),
      createdAt: fv.serverTimestamp()
    };
    await db.collection('users').doc(window.currentUser.uid).collection('drafts').add(draft);
    showToast('Brouillon enregistré dans ton compte.');
    await loadPostDrafts();
  } catch (error) {
    console.error('Draft save error:', error);
    showToast(error.code === 'permission-denied' ? 'Publie les nouvelles règles Firestore pour enregistrer des brouillons.' : error.message || 'Impossible d’enregistrer ce brouillon.');
  } finally {
    if (button) button.disabled = false;
  }
};

window.loadPostDrafts = async () => {
  const panel = document.getElementById('post-drafts-panel');
  if (!panel || !window.currentUser) return;
  panel.hidden = false;
  panel.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Chargement des brouillons…</div>';
  try {
    const snapshot = await db.collection('users').doc(window.currentUser.uid).collection('drafts')
      .orderBy('updatedAt', 'desc').limit(20).get();
    if (snapshot.empty) {
      panel.innerHTML = '<p>Aucun brouillon enregistré.</p>';
      return;
    }
    panel.innerHTML = snapshot.docs.map(doc => {
      const draft = doc.data();
      const label = draft.text || (draft.imageURL ? 'Image' : draft.videoURL ? 'Vidéo' : draft.audioURL ? 'Audio' : 'Sondage');
      return `<div class="post-draft-row"><span>${escH(label.slice(0, 100))}</span><div><button type="button" onclick="restorePostDraft('${doc.id}')">Ouvrir</button><button type="button" onclick="deletePostDraft('${doc.id}')">Supprimer</button></div></div>`;
    }).join('');
  } catch (error) {
    console.error('Draft list loading error:', error);
    panel.innerHTML = '<p>Impossible de charger les brouillons. Vérifie les règles Firestore.</p>';
  }
};

window.restorePostDraft = async id => {
  try {
    const ref = db.collection('users').doc(window.currentUser.uid).collection('drafts').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return;
    const draft = snap.data();
    document.getElementById('compose-textarea').value = draft.text || '';
    removeImage(); removeVideo(); removeAudio();
    if (draft.imageURL) {
      restoredImageURL = draft.imageURL;
      document.getElementById('image-preview').src = draft.imageURL;
      document.getElementById('image-preview-wrap').style.display = 'block';
    }
    if (draft.videoURL) {
      restoredVideoURL = draft.videoURL;
      document.getElementById('video-preview').src = draft.videoURL;
      document.getElementById('video-preview-wrap').style.display = 'block';
    }
    if (draft.audioURL) {
      restoredAudioURL = draft.audioURL;
      document.getElementById('audio-preview-name').textContent = 'Fichier audio enregistré';
      document.getElementById('audio-preview-wrap').style.display = 'flex';
    }
    linkPreviewData = draft.linkPreview || null;
    clipMode = draft.clipGame || null;
    if (clipMode) document.getElementById('clip-toggle-btn').classList.add('active');
    if (draft.pollOptions?.length >= 2) {
      if (!pollActive) togglePollBuilder();
      const options = document.getElementById('poll-opts');
      options.innerHTML = draft.pollOptions.map((option, index) =>
        `<div class="poll-option-row"><input class="poll-option-input" placeholder="Option ${index + 1}" maxlength="60" value="${escH(option)}"/><button class="poll-remove-btn" onclick="removePollOption(this)"><i class="fas fa-xmark"></i></button></div>`
      ).join('');
      document.querySelectorAll('.poll-remove-btn').forEach(button => button.style.visibility = draft.pollOptions.length <= 2 ? 'hidden' : 'visible');
      document.getElementById('poll-add-btn').style.display = draft.pollOptions.length >= 4 ? 'none' : '';
      document.getElementById('poll-duration').value = String(draft.pollDuration || 86400);
    }
    await loadComposeCircles();
    const audience = document.getElementById('compose-audience');
    const savedAudience = draft.audience || 'public';
    if (![...audience.options].some(option => option.value === savedAudience)) {
      const unavailable = document.createElement('option');
      unavailable.value = savedAudience;
      unavailable.textContent = 'Cercle indisponible (privé)';
      audience.appendChild(unavailable);
    }
    audience.value = savedAudience;
    audience.disabled = false;
    onComposeAudienceChange();
    document.getElementById('post-drafts-panel').hidden = true;
    updateComposeCount();
    showToast('Brouillon chargé.');
  } catch (error) {
    console.error('Draft loading error:', error);
    showToast('Impossible de charger ce brouillon.');
  }
};

window.deletePostDraft = async id => {
  try {
    await db.collection('users').doc(window.currentUser.uid).collection('drafts').doc(id).delete();
    await loadPostDrafts();
  } catch (error) {
    console.error('Draft deletion error:', error);
    showToast('Impossible de supprimer ce brouillon.');
  }
};
