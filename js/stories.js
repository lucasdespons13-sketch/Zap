// ══════════════════ STORIES ══════════════════
let storyDocs = [];
let storyPreviewUrl = '';
let storyGradeTooltip = null;
let activeStoryGradeBadge = null;

function hideStoryGradeTooltip() {
  if (storyGradeTooltip) storyGradeTooltip.hidden = true;
  activeStoryGradeBadge = null;
}

function showStoryGradeTooltip(badge) {
  if (!storyGradeTooltip) {
    storyGradeTooltip = document.createElement('div');
    storyGradeTooltip.className = 'story-grade-tooltip';
    storyGradeTooltip.setAttribute('role', 'tooltip');
    storyGradeTooltip.hidden = true;
    document.body.appendChild(storyGradeTooltip);
  }
  if (activeStoryGradeBadge === badge) return;
  activeStoryGradeBadge = badge;
  storyGradeTooltip.textContent = badge.dataset.tooltip;
  storyGradeTooltip.hidden = false;
  storyGradeTooltip.style.visibility = 'hidden';
  const anchor = badge.getBoundingClientRect();
  const tooltip = storyGradeTooltip.getBoundingClientRect();
  const gap = 8;
  const left = Math.max(8, Math.min(
    anchor.left + anchor.width / 2 - tooltip.width / 2,
    window.innerWidth - tooltip.width - 8
  ));
  const above = anchor.bottom + tooltip.height + gap > window.innerHeight - 8;
  const top = above
    ? Math.max(8, anchor.top - tooltip.height - gap)
    : Math.min(window.innerHeight - tooltip.height - 8, anchor.bottom + gap);
  const arrowLeft = Math.max(12, Math.min(
    tooltip.width - 12,
    anchor.left + anchor.width / 2 - left
  ));
  storyGradeTooltip.classList.toggle('is-above', above);
  storyGradeTooltip.style.left = `${left}px`;
  storyGradeTooltip.style.top = `${top}px`;
  storyGradeTooltip.style.setProperty('--arrow-left', `${arrowLeft}px`);
  storyGradeTooltip.style.visibility = '';
}

function bindStoryGradeTooltips(container) {
  if (container.dataset.gradeTooltipsBound) return;
  const findBadge = target => target instanceof Element
    ? target.closest('.zap-tooltip[data-tooltip]')
    : null;
  container.addEventListener('pointerover', event => {
    const badge = findBadge(event.target);
    if (badge && container.contains(badge)) showStoryGradeTooltip(badge);
  });
  container.addEventListener('pointerout', event => {
    const badge = findBadge(event.target);
    if (badge && !badge.contains(event.relatedTarget)) hideStoryGradeTooltip();
  });
  container.addEventListener('focusin', event => {
    const badge = findBadge(event.target);
    if (badge && container.contains(badge)) showStoryGradeTooltip(badge);
  });
  container.addEventListener('focusout', event => {
    if (findBadge(event.target)) hideStoryGradeTooltip();
  });
  container.dataset.gradeTooltipsBound = 'true';
}

async function loadStories() {
  const list = document.getElementById('stories-list');
  if (!list || !window.currentUser) return;
  try {
    const snap = await db.collection('stories').limit(100).get();
    const now = Date.now();
    storyDocs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(story => {
      const expires = story.expiresAt?.toDate ? story.expiresAt.toDate().getTime() : 0;
      return expires > now;
    });
    storyDocs.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderStories();
  } catch (error) {
    console.error('Stories loading error:', error);
    list.innerHTML = '<div class="stories-loading">Stories indisponibles.</div>';
  }
}

function renderStories() {
  const list = document.getElementById('stories-list');
  if (!list) return;
  bindStoryGradeTooltips(list);
  list.innerHTML = '';
  const authors = new Map();
  storyDocs.forEach(story => {
    if (!authors.has(story.authorId)) authors.set(story.authorId, story);
  });
  authors.forEach(story => {
    const button = document.createElement('button');
    button.className = 'story-item';
    button.type = 'button';
    const name = story.authorId === window.currentUser?.uid ? 'Votre story' : (story.authorName || 'Anonyme');
    button.innerHTML = `<span class="story-avatar"><img src="${escH(story.authorPhoto || '')}" alt="" onerror="this.style.display='none'"></span><span>${escH(name)}${identityBadgesHTML(story)}</span>`;
    button.onclick = () => openStoryViewer(story.authorId);
    list.appendChild(button);
  });
}

function openStoryComposer() {
  document.getElementById('story-composer-modal')?.classList.add('open');
}
window.openStoryComposer = openStoryComposer;
window.closeStoryComposer = () => {
  document.getElementById('story-composer-modal')?.classList.remove('open');
  const preview = document.getElementById('story-preview');
  if (preview) preview.innerHTML = '';
  const fileInput = document.getElementById('story-file');
  if (fileInput) fileInput.value = '';
  const textInput = document.getElementById('story-text');
  if (textInput) textInput.value = '';
  const label = document.getElementById('story-file-label');
  if (label) label.textContent = 'Choisir une image ou une vidéo (facultatif)';
  const error = document.getElementById('story-error');
  if (error) error.style.display = 'none';
  if (storyPreviewUrl) URL.revokeObjectURL(storyPreviewUrl);
  storyPreviewUrl = '';
};

window.previewStoryFile = event => {
  const file = event.target.files[0];
  const label = document.getElementById('story-file-label');
  if (storyPreviewUrl) URL.revokeObjectURL(storyPreviewUrl);
  storyPreviewUrl = file ? URL.createObjectURL(file) : '';
  if (label) label.textContent = file ? file.name : 'Choisir une image ou une vidéo (facultatif)';
  updateStoryPreview();
};

window.updateStoryPreview = () => {
  const preview = document.getElementById('story-preview');
  const file = document.getElementById('story-file')?.files[0];
  const text = document.getElementById('story-text')?.value.trim() || '';
  const error = document.getElementById('story-error');
  if (!preview) return;
  if (error) error.style.display = 'none';
  if (!file && !text) {
    preview.innerHTML = '';
    return;
  }
  const media = file && storyPreviewUrl
    ? file.type.startsWith('video/')
      ? `<video src="${storyPreviewUrl}" controls playsinline></video>`
      : `<img src="${storyPreviewUrl}" alt="Aperçu de la story">`
    : '';
  const textContent = text ? `<div class="story-text-content">${escH(text)}</div>` : '';
  const textMarkup = text
    ? `<div class="${file ? 'story-text-overlay' : 'story-preview-text-only'}">${textContent}</div>`
    : '';
  preview.innerHTML = `<div class="story-preview-card${file ? ' has-media' : ' story-text-only'}">${media}${textMarkup}</div>`;
};

window.publishStory = async event => {
  event.preventDefault();
  const file = document.getElementById('story-file').files[0];
  const error = document.getElementById('story-error');
  const text = document.getElementById('story-text').value.trim();
  if (!file && !text) { error.textContent = 'Ajoute un texte ou choisis une image ou une vidéo.'; error.style.display = 'block'; return; }
  if (file && !file.type.startsWith('image/') && !file.type.startsWith('video/')) { error.textContent = 'Choisis une image ou une vidéo.'; error.style.display = 'block'; return; }
  const maxSize = file?.type.startsWith('video/') ? 300 * 1024 * 1024 : 50 * 1024 * 1024;
  if (file && file.size > maxSize) { error.textContent = file.type.startsWith('video/') ? 'La vidéo ne doit pas dépasser 300 Mo.' : 'L’image ne doit pas dépasser 50 Mo.'; error.style.display = 'block'; return; }
  const submit = event.target.querySelector('button[type="submit"]');
  submit.disabled = true;
  error.style.display = 'none';
  try {
    const type = file ? file.type.startsWith('video/') ? 'video' : 'image' : 'text';
    const mediaUrl = file ? await uploadCloud(file, 'zap/stories', type) : '';
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const user = window.currentUserData || {};
    await db.collection('stories').add({
      mediaUrl, mediaType: type, text, authorId: window.currentUser.uid,
      authorName: user.displayName || window.currentUser.displayName || 'Anonyme',
      authorPhoto: user.photoURL || window.currentUser.photoURL || null,
      authorGrade: effectiveGrade(user), authorVerified: user.verified === true,
      authorTeamMember: user.teamMember === true,
      viewers: [], createdAt: fv.serverTimestamp(), expiresAt
    });
    checkContentAchievements().catch(console.error);
    closeStoryComposer();
    await loadStories();
    showToast('<i class="fas fa-circle-check"></i> Story publiée pour 24 h.');
  } catch (publishError) {
    console.error('Story publishing error:', publishError);
    error.textContent = 'Impossible de publier la story.';
    error.style.display = 'block';
  } finally { submit.disabled = false; }
};

async function openStoryViewer(authorId) {
  const stories = storyDocs.filter(story => story.authorId === authorId);
  if (!stories.length) return;
  const modal = document.getElementById('story-viewer-modal');
  const content = document.getElementById('story-viewer-content');
  bindStoryGradeTooltips(content);
  let index = 0;
  const render = async () => {
    const story = stories[index];
    const media = story.mediaType === 'video'
      ? `<video src="${escH(story.mediaUrl)}" autoplay controls playsinline></video>`
      : story.mediaType === 'text'
        ? ''
        : `<img src="${escH(story.mediaUrl)}" alt="Story de ${escH(story.authorName)}">`;
    const text = story.text ? `<div class="story-text-content">${escH(story.text)}</div>` : '';
    const storyContent = story.mediaType === 'text'
      ? `<div class="story-viewer-text">${text}</div>`
      : `<div class="story-viewer-media">${media}${text ? `<div class="story-text-overlay">${text}</div>` : ''}</div>`;
    content.innerHTML = `<div class="story-viewer-head"><strong>${escH(story.authorName || 'Anonyme')}${identityBadgesHTML(story)}</strong><span>${index + 1} / ${stories.length}</span></div>${storyContent}<div class="story-viewer-actions">${index ? '<button onclick="storyPrevious()"><i class="fas fa-arrow-left"></i></button>' : ''}${index < stories.length - 1 ? '<button onclick="storyNext()"><i class="fas fa-arrow-right"></i></button>' : ''}${story.authorId === window.currentUser?.uid ? `<button class="story-delete" onclick="deleteStory('${story.id}')"><i class="fas fa-trash"></i></button>` : ''}</div>`;
    window.storyPrevious = () => { index = Math.max(0, index - 1); render(); };
    window.storyNext = () => { index = Math.min(stories.length - 1, index + 1); render(); };
    if (!story.viewers?.includes(window.currentUser.uid)) await db.collection('stories').doc(story.id).update({ viewers: fv.arrayUnion(window.currentUser.uid) }).catch(() => {});
  };
  modal.classList.add('open');
  await render();
}
window.openStoryViewer = openStoryViewer;
window.closeStoryViewer = () => {
  hideStoryGradeTooltip();
  document.getElementById('story-viewer-modal')?.classList.remove('open');
};
window.deleteStory = async id => {
  if (!await showConfirm('Supprimer cette story ?')) return;
  await db.collection('stories').doc(id).delete();
  closeStoryViewer();
  await loadStories();
  showToast('Story supprimée.');
};
