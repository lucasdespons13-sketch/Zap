// ══════════════════ FEED ══════════════════
const commentUnsubscribers = new Map();
function stopCommentListeners(container) {
  commentUnsubscribers.forEach((unsubscribe, list) => {
    if (container && !container.contains(list)) return;
    unsubscribe();
    commentUnsubscribers.delete(list);
  });
}

function startFeed() {
  if (feedUnsub) { feedUnsub(); feedUnsub = null; }
  stopCommentListeners();
  const c=document.getElementById('posts-container');
  window.loadComposeCircles?.();
  let publicDocs = [];
  let circleDocs = [];
  let adDocs = [];
  let publicReady = false;
  let circleReady = false;
  let adReady = false;
  const sameValue = (left, right) => {
    if (Object.is(left, right)) return true;
    if (left == null || right == null || typeof left !== 'object' || typeof right !== 'object') return false;
    if (typeof left.isEqual === 'function') return left.isEqual(right);
    if (Array.isArray(left) || Array.isArray(right)) {
      return Array.isArray(left) && Array.isArray(right) && left.length === right.length
        && left.every((value, index) => sameValue(value, right[index]));
    }
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key, index) => key === rightKeys[index] && sameValue(left[key], right[key]));
  };
  const samePostExceptCounters = (left, right) => {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const key of keys) {
      if (!['views', 'likes', 'commentCount', 'lastCommentId'].includes(key) && !sameValue(left[key], right[key])) return false;
    }
    return true;
  };
  const updateSnapshot = (snapshot, previousDocs, wasReady) => {
    const changes = snapshot.docChanges();
    if (!wasReady) return true;
    if (!changes.length) return false;
    const previousById = new Map(previousDocs.map(doc => [doc.id, doc]));
    const onlyCountersChanged = changes.every(change => {
      if (change.type !== 'modified') return false;
      const previous = previousById.get(change.doc.id);
      if (!previous) return false;
      return samePostExceptCounters(previous.data(), change.doc.data());
    });
    if (!onlyCountersChanged) return true;
    changes.forEach(change => {
      const data = change.doc.data();
      document.querySelectorAll('.post-card[data-post-id]').forEach(card => {
        if (card.dataset.postId !== change.doc.id) return;
        const viewCount = card.querySelector('.post-view-count');
        if (viewCount) viewCount.innerHTML = `<i class="fas fa-eye"></i> ${data.views || 0}`;
        const likes = Array.isArray(data.likes) ? data.likes : [];
        const likeButton = card.querySelector('.post-like-button');
        if (likeButton) {
          const liked = !!window.currentUser?.uid && likes.includes(window.currentUser.uid);
          likeButton.classList.toggle('liked', liked);
          const icon = likeButton.querySelector('.like-icon');
          if (icon) icon.innerHTML = liked ? '<i class="fas fa-heart"></i>' : '<i class="fa-regular fa-heart"></i>';
          const likeCount = likeButton.querySelector('.like-count');
          if (likeCount) likeCount.textContent = String(likes.length);
        }
        const commentCount = card.querySelector('.post-comment-count');
        if (commentCount) commentCount.textContent = String(data.commentCount || 0);
      });
    });
    return false;
  };
  const render = () => {
    if (!publicReady || !circleReady || !adReady) return;
    const vipActive = hasActiveVip(window.currentUserData || {});
    const posts = [...publicDocs, ...circleDocs]
      .filter(doc => !doc.data().isAdvertisement)
      .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
      .slice(0, 40);
    const ads = vipActive ? [] : adDocs;
    const docs = [];
    let adIndex = 0;
    posts.forEach((doc, index) => {
      docs.push(doc);
      if ((index + 1) % 5 === 0 && adIndex < ads.length) docs.push(ads[adIndex++]);
    });
    while (adIndex < ads.length) docs.push(ads[adIndex++]);
    stopCommentListeners(c);
    c.innerHTML = '';
    if (!docs.length) {
      const message = vipActive ? 'Aucune publication à afficher pour le moment.' : 'Soyez le premier à Zapper !';
      c.innerHTML=`<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-bolt"></i></div><p>${message}</p></div>`;
      return;
    }
    docs.forEach(doc => c.appendChild(buildCard(doc.id, doc.data())));
  };
  const unsubscribers = [
    db.collection('posts').where('status','==','approved').orderBy('createdAt','desc').limit(40).onSnapshot(snapshot => {
      const shouldRender = updateSnapshot(snapshot, publicDocs, publicReady);
      publicDocs = snapshot.docs;
      publicReady = true;
      if (shouldRender) render();
    }, error => {
      console.error('Public feed loading error:', error);
      c.innerHTML = '<div class="empty-state"><p>Impossible de charger le fil.</p></div>';
    }),
    db.collection('posts').where('status','==','approved').where('isAdvertisement','==',true)
      .orderBy('createdAt','desc').limit(8).onSnapshot(snapshot => {
        const shouldRender = updateSnapshot(snapshot, adDocs, adReady);
        adDocs = snapshot.docs;
        adReady = true;
        if (shouldRender) render();
      }, error => {
        console.error('Ad feed loading error:', error);
        adDocs = [];
        adReady = true;
        render();
      }),
    db.collection('posts').where('status','==','approved_circle')
      .where('allowedViewerIds','array-contains',window.currentUser.uid)
      .orderBy('createdAt','desc').limit(40).onSnapshot(snapshot => {
        const shouldRender = updateSnapshot(snapshot, circleDocs, circleReady);
        circleDocs = snapshot.docs;
        circleReady = true;
        if (shouldRender) render();
      }, error => {
        console.error('Circle feed loading error:', error);
        circleDocs = [];
        circleReady = true;
        render();
      })
  ];
  feedUnsub = () => unsubscribers.forEach(unsubscribe => unsubscribe());
}

function buildCard(id, d, sharedInstance=false) {
  const card=document.createElement('div');
  const cardId=sharedInstance?`shared-${id}`:id;
  const isAd=!!d.isAdvertisement;
  const grade=d.authorGrade||'zappeur';
  const gradeCardClass=isAd?'':({'vip':'post-card-vip','modo':'post-card-modo','admin':'post-card-admin','fonda':'post-card-fonda','custom':'post-cart-biston'}[grade]||'');
  card.className='post-card '+(isAd?'post-card-ad':gradeCardClass); card.id='post-'+cardId; card.dataset.postId=id; card.setAttribute('role','article');
  const liked=d.likes?.includes(window.currentUser?.uid);
  const likeN=d.likes?.length||0;
  const ini=(d.authorName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  const av=isAd?'<img src="/logo1.png" alt="Logo de ZAP" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>':(d.authorPhoto?`<img src="${d.authorPhoto}" alt="Photo de ${escH(d.authorHandle)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`  :ini);
  const t=d.createdAt?fmtTime(d.createdAt.toDate()):'maintenant';
  const adImageURL=d.adImageURL||d.imageURL||'';
  const img=!isAd&&d.imageURL?`<img src="${d.imageURL}" alt="Image postée par ${escH(d.authorHandle)}" class="post-img" loading="lazy" onclick="openLightbox('${d.imageURL}')"/>`:'';
  const audio=d.audioURL?buildAudioPlayer(d.audioURL):'';
  const video=d.videoURL?`<video class="post-video" controls preload="metadata" playsinline><source src="${d.videoURL}" type="video/mp4"></video>`:'';
  const authorBadges=identityBadgesHTML(d);
  const isOwn=d.authorId===window.currentUser?.uid;
  const isAdmin=_isModo;
  const avRingClass=isAd?'':({'vip':'avatar-ring-vip','modo':'avatar-ring-modo','admin':'avatar-ring-admin','fonda':'avatar-ring-fonda','custom':'avatar-ring-biston'}[grade]||'');
  const adTitle=d.adTitle||'';
  const adDescription=d.adDescription||d.text||'';
  const adTopCta=isAd?`<a class="ad-feed-cta ad-feed-cta-top" href="${escH(d.adLink||'#')}" target="_blank" rel="noopener noreferrer"><i class="fas fa-arrow-up-right-from-square"></i> Découvrir</a>`:'';
  const adContent=isAd ? `${d.adBrand?`<div class="ad-feed-brand">${escH(d.adBrand)}</div>`:''}
    <div class="ad-feed-title">${escH(adTitle)}</div>
    ${adDescription !== adTitle ? `<div class="ad-feed-description">${escH(adDescription)}</div>` : ''}
    ${adImageURL?`<img src="${escH(adImageURL)}" alt="Visuel de ${escH(d.adBrand||'l’annonce')}" class="ad-feed-image" loading="lazy"/>`:''}
    ` : '';
  // Link preview
  const linkPrev=d.linkPreview?`<div class="link-preview" onclick="confirmExternalLink('${encodeURIComponent(d.linkPreview.url)}');event.stopPropagation()">
    ${d.linkPreview.image?`<div class="lp-img-wrap"><img src="${d.linkPreview.image}" class="lp-img"/></div>`:''}
    <div class="lp-body"><div class="lp-title">${escH(d.linkPreview.title||'')}</div>${d.linkPreview.description?`<div class="lp-desc">${escH(d.linkPreview.description)}</div>`:''}<div class="lp-url">${escH(d.linkPreview.url)}</div></div>
  </div>`:'';
  // Repost
  const repostHTML=d.repostOf?`<div class="repost-banner"><i class="fas fa-retweet"></i> ReZapé par ${escH(d.authorName)}</div>
    <div class="repost-quote" onclick="showProfile('${d.repostOf.authorId}')">
      <div class="repost-head"><div class="avatar" style="width:18px;height:18px;font-size:.5rem">${d.repostOf.authorPhoto?`<img src="${d.repostOf.authorPhoto}" alt="Photo de ${escH(d.repostOf.authorHandle)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`:(d.repostOf.authorName||'U')[0]}</div>
      <span style="font-size:.82rem;font-weight:600">${escH(d.repostOf.authorName)}${identityBadgesHTML(d.repostOf)}</span><span style="font-size:.75rem;color:var(--text3)"> @${escH(d.repostOf.authorHandle)}</span></div>
      ${d.repostOf.text?`<div class="repost-text">${renderText(d.repostOf.text)}</div>`:''}
      ${d.repostOf.imageURL?`<img src="${d.repostOf.imageURL}" alt="Image repostée" style="width:100%;border-radius:8px;max-height:160px;object-fit:cover;margin-top:.4rem;cursor:pointer" onclick="event.stopPropagation();openLightbox('${d.repostOf.imageURL}')"/>`:''}
      ${d.repostOf.videoURL?`<video controls preload="metadata" playsinline style="width:100%;border-radius:8px;max-height:160px;margin-top:.4rem;background:#000"><source src="${d.repostOf.videoURL}"></video>`:''}
      ${d.repostOf.audioURL?buildAudioPlayer(d.repostOf.audioURL):''}
    </div>`:'';
  const pinIcon=d.pinned?'<i class="fas fa-thumbtack pin-icon"></i> ':'';
  card.innerHTML=`
    <div class="post-head">
      <div class="avatar ${avRingClass}" ${isAd?'':'onclick="showProfile(\''+d.authorId+'\')"'} style="cursor:${isAd?'default':'pointer'}">${av}</div>
      <div class="post-user">
        <div class="post-name">${isAd?'ZAP PUB':`${pinIcon}${escH(d.authorName)}${authorBadges}${d.authorClanTag && d.authorClanId ? window.clanBadgeHTML(d.authorClanId, d.authorClanTag, d.authorClanColor) : ''}`}</div>
        <div class="post-handle">${isAd?'Annonce sponsorisée':`@${escH(d.authorHandle)} · <span class="post-time">${t}</span> ${d.editedAt?'<span class="post-edited">modifié</span>':''} ${isNewUser(d.authorCreatedAt)?newUserBadge():''} ${d.isClip?`<span class="clip-badge"><i class="fas fa-video"></i> Clip ${d.clipGame?escH(d.clipGame):''}</span>`:''}`}</div>
      </div>
      ${adTopCta}
    </div>
    ${isAd ? adContent : (d.text?`<div class="post-body">${renderText(d.text,{allowMentions:d.authorVerified === true})}</div>`:'')}
    ${repostHTML}
    ${d.poll?buildPollHTML(id,d.poll,d.authorId):''}
    ${isAd ? '' : img}
    ${isAd ? '' : video}
    ${isAd ? '' : audio}
    ${isAd ? '' : linkPrev}
    <div class="post-actions">
      <button class="post-action-btn post-like-button ${liked?'liked':''}" onclick="toggleLike('${id}',this)">
        <span class="like-icon">${liked?'<i class="fas fa-heart"></i>':'<i class="fa-regular fa-heart"></i>'}</span><span class="like-count">${likeN}</span>
      </button>
      <button class="post-action-btn" onclick="toggleComments('${id}',this)"><span><i class="fas fa-comment"></i></span><span class="post-comment-count">${d.commentCount||0}</span></button>
      <button class="post-action-btn" onclick="repostPost('${id}')" title="ReZaper"><span><i class="fas fa-retweet"></i></span></button>
      <button class="post-action-btn" onclick="sharePost('${id}')"><span><i class="fas fa-link"></i></span></button>
      <button class="post-action-btn post-view-count" style="color:var(--text3)" title="Vues"><i class="fas fa-eye"></i> ${d.views||0}</button>
      <button class="post-action-btn" onclick="toggleSave('${id}')" style="color:var(--text3)" title="${(window.currentUserData?.savedPosts||[]).includes(id)?'Retirer des favoris':'Ajouter aux favoris'}"><i class="fa${(window.currentUserData?.savedPosts||[]).includes(id)?'s':'-regular'} fa-bookmark"></i></button>
      ${!isOwn?`<button class="post-action-btn" onclick="reportPost('${id}')" style="color:var(--text3)" title="Signaler"><i class="fas fa-flag"></i></button>`:''}
      ${isOwn?`<button class="post-action-btn" onclick="togglePinPost('${id}')" style="margin-left:auto;color:var(--text3)" title="${d.pinned?'Désépingler':'Épingler'}"><i class="fas fa-thumbtack"></i></button>`:''}
      ${isOwn?`<button class="post-action-btn" onclick="editPost('${id}')" style="color:var(--text3)" title="Modifier"><i class="fas fa-pen"></i></button>`:''}
      ${isOwn||isAdmin?`<button class="post-action-btn" onclick="deletePost('${id}')" style="color:var(--text3)" title="Supprimer"><i class="fas fa-trash-can"></i></button>`:''}
    </div>
    <div class="comments-section" id="comments-${cardId}">
      <div class="comment-input-row">
        <div class="avatar" style="width:28px;height:28px;font-size:.65rem">${av}</div>
        <input class="comment-input" id="ci-${cardId}" placeholder="Répondre..." onkeydown="if(event.key==='Enter')sendComment('${id}',this)"/>
        <button class="comment-send-btn" onclick="sendComment('${id}',document.getElementById('ci-${cardId}'))"><i class="fas fa-chevron-right"></i></button>
      </div>
      <div class="comments-list" id="comments-list-${cardId}"></div>
    </div>`;
  // Track view once when card enters viewport
  const obs = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) { trackView(id); obs.disconnect(); }
  }, { rootMargin: '0px 0px 200px 0px' });
  setTimeout(() => obs.observe(card), 100);
  return card;
}

let _likeThrottle = {};
window.toggleLike = async (postId, btn) => {
  if (_likeThrottle[postId]) return;
  _likeThrottle[postId] = true;
  setTimeout(() => delete _likeThrottle[postId], 2000);
  const uid=window.currentUser.uid;
  const ref=db.collection('posts').doc(postId);
  const snap=await ref.get(); if(!snap.exists) return;
  const likes=snap.data().likes||[];
  const had=likes.includes(uid);
  await ref.update({likes:had?fv.arrayRemove(uid):fv.arrayUnion(uid)});
  if(!had){
    const post = snap.data();
    if(post.authorId !== uid) createNotification(post.authorId, 'like', { postId });
    const ic=btn.querySelector('.like-icon');
    if(ic){ic.style.animation='none';setTimeout(()=>ic.style.animation='heartbeat .5s ease',10);}
    setTimeout(()=>checkLikeAchievements(), 1500);
  }
};

function linkifyText(text) {
  return String(text||'').replace(/(https?:\/\/[^\s<>"'\]\)]+)/g, url => {
    url = url.replace(/[.,!?;:'"]+$/, '');
    return `<a href="javascript:void(0)" onclick="confirmExternalLink('${encodeURIComponent(url)}');return false;" class="post-link">${url}</a>`;
  });
}

window.confirmExternalLink = async (encodedUrl) => {
  const url = decodeURIComponent(encodedUrl);
  const ok = await showConfirm(`<div style="text-align:left;font-size:.9rem">
    <div style="text-align:center;font-size:2rem;margin-bottom:.5rem"><i class="fas fa-shield-halved" style="color:var(--zap)"></i></div>
    <strong>⚠️ Vous allez quitter ZAP</strong><br><br>
    Ce lien vous emmène vers un site externe :<br>
    <span style="color:var(--text2);word-break:break-all;font-size:.82rem">${escH(url)}</span><br><br>
    Si vous ne connaissez pas la personne ou que le lien vous paraît suspect, <strong style="color:var(--red)">ne cliquez pas</strong>.<br><br>
    <span style="color:var(--text3);font-size:.82rem">ZAP n'est pas responsable du contenu des sites externes.</span>
  </div>`, 'Quitter ZAP', 'Revenir');
  if (ok) window.open(url, '_blank', 'noopener,noreferrer');
};

window.toggleComments = (postId, button) => {
  const s=button.closest('.post-card')?.querySelector('.comments-section');
  const list=s?.querySelector('.comments-list');
  if (!s || !list) return;
  const open=s.style.display==='block';
  s.style.display=open?'none':'block';
  if(open) {
    commentUnsubscribers.get(list)?.();
    commentUnsubscribers.delete(list);
  } else {
    loadComments(postId, list);
  }
};

function loadComments(postId, list) {
  commentUnsubscribers.get(list)?.();
  const unsubscribe = db.collection('posts').doc(postId).collection('comments')
    .orderBy('createdAt','asc').limit(20).onSnapshot(snap => {
      list.innerHTML='';
      snap.forEach(d=>{
        const c=d.data();
        const ini=(c.authorName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
        const av=c.authorPhoto?`<img src="${c.authorPhoto}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`:ini;
        const div=document.createElement('div'); div.className='comment-item';
        div.innerHTML=`<div class="avatar" style="width:28px;height:28px;font-size:.65rem;flex-shrink:0">${av}</div>
          <div class="comment-bubble">
            <div class="comment-author">${escH(c.authorName)}${identityBadgesHTML(c)}</div>
            <div class="comment-text">${linkifyText(escH(c.text))}</div>
          </div>`;
        list.appendChild(div);
      });
    }, error => {
      console.error('Comments loading error:', error);
      list.innerHTML='<div class="comments-error">Impossible de charger les commentaires.</div>';
    });
  commentUnsubscribers.set(list, unsubscribe);
}

let _lastCommentAt = 0;
window.sendComment = async (postId, input) => {
  const now = Date.now();
  if (now - _lastCommentAt < 5000) { showToast('Attendez 5 secondes entre chaque commentaire.'); return; }
  const text=input.value.trim(); if(!text) return;
  const u=window.currentUserData||{};
  _lastCommentAt = now;
  const postRef = db.collection('posts').doc(postId);
  const userRef = db.collection('users').doc(window.currentUser.uid);
  const commentRef = postRef.collection('comments').doc();
  const comment = {
    text,
    authorId:window.currentUser.uid,
    authorName:u.displayName||window.currentUser.displayName||'Anonyme',
    authorHandle:u.handle||'user',
    authorPhoto:u.photoURL||window.currentUser.photoURL||null,
    authorGrade:effectiveGrade(u),
    authorVerified:u.verified||false,
    authorTeamMember:u.teamMember===true,
    createdAt:fv.serverTimestamp()
  };
  let postAuthorId;
  await db.runTransaction(async transaction => {
    const [postSnap, userSnap] = await Promise.all([
      transaction.get(postRef),
      transaction.get(userRef)
    ]);
    if (!postSnap.exists || !userSnap.exists) throw new Error('Publication ou profil introuvable.');
    const post = postSnap.data();
    const user = userSnap.data();
    if (!['approved', 'approved_circle'].includes(post.status)
      || (post.status === 'approved_circle'
        && !(post.allowedViewerIds || []).includes(window.currentUser.uid))) {
      throw new Error('Cette publication ne peut plus recevoir de commentaires.');
    }
    if (user.lastCommentAt?.toDate
      && Date.now() - user.lastCommentAt.toDate().getTime() < 5000) {
      throw new Error('Attendez 5 secondes entre chaque commentaire.');
    }
    postAuthorId = post.authorId;
    transaction.set(commentRef, comment);
    transaction.update(postRef, {
      commentCount: (post.commentCount || 0) + 1,
      lastCommentId: commentRef.id
    });
    transaction.update(userRef, {
      commentCount: (user.commentCount || 0) + 1,
      lastCommentAt: fv.serverTimestamp(),
      lastCommentPostId: postId,
      lastCommentId: commentRef.id
    });
  });
  if(postAuthorId !== window.currentUser.uid) createNotification(postAuthorId, 'comment', { postId, excerpt: text.slice(0, 100) });
  await loadMyData();
  input.value='';
  setTimeout(()=>checkCommentAchievements(), 500);
};

window.deletePost = async postId => {
  if(!await showConfirm('Supprimer ce Zap ?')) return;
  await db.collection('posts').doc(postId).delete();
  showToast('Zap supprimé.');
};

window.sharePost = postId => {
  window._sharePostId = postId;
  document.getElementById('share-modal').classList.add('open');
  const nativeBtn = document.getElementById('share-native-btn');
  if (navigator.share) nativeBtn.style.display = '';
  else nativeBtn.style.display = 'none';
};

window.closeShareModal = () => {
  document.getElementById('share-modal').classList.remove('open');
};

window.shareTo = platform => {
  const postId = window._sharePostId;
  if (!postId) return;
  const postUrl = new URL('/', window.location.origin);
  postUrl.searchParams.set('post', postId);
  const url = encodeURIComponent(postUrl.href);
  const text = encodeURIComponent('Découvre ce Zap sur ZAP ! ⚡');
  let target = '';
  switch (platform) {
    case 'twitter': target = 'https://twitter.com/intent/tweet?text=' + text + '&url=' + url; break;
    case 'facebook': target = 'https://www.facebook.com/sharer/sharer.php?u=' + url; break;
    case 'whatsapp': target = 'https://wa.me/?text=' + text + '%20' + url; break;
    case 'telegram': target = 'https://t.me/share/url?url=' + url + '&text=' + text; break;
    case 'copy':
      navigator.clipboard?.writeText(postUrl.href);
      showToast('<i class="fas fa-link"></i> Lien copié !');
      closeShareModal();
      return;
    case 'native':
      navigator.share({ title: 'ZAP', text: 'Découvre ce Zap sur ZAP ! ⚡', url: postUrl.href }).catch(()=>{});
      closeShareModal();
      return;
  }
  if (target) window.open(target, '_blank', 'noopener,noreferrer');
  closeShareModal();
};

let sharedPostRequest = 0;
window.closeSharedPost = (updateUrl = true) => {
  sharedPostRequest++;
  const modal = document.getElementById('shared-post-modal');
  const container = document.getElementById('shared-post-container');
  modal?.classList.remove('open');
  modal?.removeAttribute('aria-busy');
  if (container) {
    stopCommentListeners(container);
    container.innerHTML = '';
  }
  if (updateUrl) {
    const url = new URL(window.location.href);
    if (url.searchParams.has('post')) {
      url.searchParams.delete('post');
      history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }
};

window.showSharedPost = async postId => {
  const container = document.getElementById('shared-post-container');
  const modal = document.getElementById('shared-post-modal');
  if (!container || !modal || !postId) return false;
  const requestId = ++sharedPostRequest;
  window.showFeed();
  stopCommentListeners(container);
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div>Chargement du Zap...</div>';
  modal.classList.add('open');
  modal.setAttribute('aria-busy', 'true');
  try {
    const snapshot = await db.collection('posts').doc(postId).get();
    if (requestId !== sharedPostRequest) return false;
    modal.removeAttribute('aria-busy');
    if (!snapshot.exists) {
      container.innerHTML = '<div class="empty-state"><p>Ce Zap est introuvable ou n’est plus disponible.</p></div>';
      return false;
    }
    const post = snapshot.data();
    const canView = post.status === 'approved'
      || (post.status === 'approved_circle' && (post.allowedViewerIds || []).includes(window.currentUser?.uid));
    if (!canView) {
      container.innerHTML = '<div class="empty-state"><p>Ce Zap est introuvable ou n’est plus disponible.</p></div>';
      return false;
    }
    container.innerHTML = '';
    container.appendChild(buildCard(snapshot.id, post, true));
    return true;
  } catch (error) {
    console.error('Shared post loading error:', error);
    if (requestId !== sharedPostRequest) return false;
    modal.removeAttribute('aria-busy');
    container.innerHTML = '<div class="empty-state"><p>Impossible de charger ce Zap.</p></div>';
    return false;
  }
};

window.reportPost = async (postId) => {
  let authorName = 'ce post';
  try {
    const snap = await db.collection('posts').doc(postId).get();
    if (snap.exists) authorName = snap.data().authorName || 'ce post';
  } catch(e) {}
  const reason = prompt('Pourquoi signalez-vous le post de ' + authorName + ' ?\n(Ex: contenu inapproprié, harcèlement, spam)');
  if (!reason || !reason.trim()) return;
  try {
    await db.collection('reports').add({
      postId, authorName,
      reportedBy: window.currentUser?.uid || 'unknown',
      reporterName: window.currentUserData?.displayName || 'Anonyme',
      reason: reason.trim(),
      status: 'pending',
      createdAt: fv.serverTimestamp()
    });
    showToast('<i class="fas fa-flag"></i> Signalement envoyé !');
  } catch(e) { showToast('Erreur lors du signalement.'); }
};

// ───── REZAP ─────
window.repostPost = async (postId) => {
  const snap = await db.collection('posts').doc(postId).get();
  if (!snap.exists) return;
  const orig = snap.data();
  if (orig.authorId === window.currentUser?.uid) { showToast('Vous ne pouvez pas reZaper votre propre post.'); return; }
  let comment = prompt('Ajouter un commentaire à votre ReZap (optionnel) :');
  if (comment !== null && comment.trim() === '') comment = '';
  if (comment === null) return;
  let mentionedUserIds;
  try {
    mentionedUserIds = await window.resolveZapMentions(comment);
  } catch (error) {
    showToast(error.message || 'Impossible de vérifier les comptes mentionnés.');
    return;
  }
  const u = window.currentUserData || {};
  const postObj = {
    text: comment ? comment.trim() : '',
    mentionedUserIds,
    authorId: window.currentUser.uid,
    authorName: u.displayName || window.currentUser.displayName || 'Anonyme',
    authorHandle: u.handle || 'user',
    authorPhoto: u.photoURL || window.currentUser.photoURL || null,
    authorGrade: effectiveGrade(u),
    authorVerified: u.verified || false,
    authorTeamMember: u.teamMember === true,
    repostOf: {
      postId,
      authorId: orig.authorId,
      authorName: orig.authorName,
      authorHandle: orig.authorHandle,
      authorPhoto: orig.authorPhoto || '',
      authorGrade: orig.authorGrade || 'zappeur',
      authorVerified: orig.authorVerified === true,
      authorTeamMember: orig.authorTeamMember === true,
      text: (orig.text || '').slice(0, 200),
      imageURL: orig.imageURL || '',
      videoURL: orig.videoURL || '',
      audioURL: orig.audioURL || ''
    },
    likes: [], commentCount: 0, status: 'pending', createdAt: fv.serverTimestamp()
  };
  const ref = db.collection('posts').doc();
  await ref.set(postObj);
  notifyDiscordPending(comment || '[ReZap]', ref.id);
  showToast('<i class="fas fa-retweet"></i> ReZap envoyé !');
};

// ───── ÉPINGLE ─────
window.togglePinPost = async (postId) => {
  const snap = await db.collection('posts').doc(postId).get();
  if (!snap.exists) return;
  const d = snap.data();
  if (d.authorId !== window.currentUser?.uid && !_isAdmin) { showToast('Action non autorisée.'); return; }
  if (!d.pinned) {
    const pinnedSnap = await db.collection('posts')
      .where('authorId', '==', d.authorId)
      .where('pinned', '==', true).get();
    const pinnedPosts = pinnedSnap.docs.filter(doc => doc.id !== postId);
    const isVipOwner = d.authorId === window.currentUser?.uid && hasActiveVip(window.currentUserData || {});
    if (isVipOwner && pinnedPosts.length >= 3) {
      showToast('Avec le VIP, tu peux épingler jusqu’à 3 Zaps sur ton profil.');
      return;
    }
    if (!isVipOwner) await Promise.all(pinnedPosts.map(doc => doc.ref.update({ pinned: false })));
  }
  await db.collection('posts').doc(postId).update({ pinned: !d.pinned });
  showToast(!d.pinned ? '<i class="fas fa-thumbtack"></i> Post épinglé !' : 'Post désépinglé.');
};

// ───── FAVORIS ─────
window.copyInviteLink = () => {
  const input = document.getElementById('invite-link-input');
  if (!input) return;
  input.select();
  navigator.clipboard?.writeText(input.value);
  showToast('<i class="fas fa-link"></i> Lien d\'invitation copié !');
};

window.toggleSave = async (postId) => {
  const uid = window.currentUser.uid;
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  const saved = snap.data().savedPosts || [];
  const has = saved.includes(postId);
  await ref.update({ savedPosts: has ? fv.arrayRemove(postId) : fv.arrayUnion(postId) });
  await loadMyData();
  showToast(has ? 'Retiré des favoris' : '<i class="fas fa-bookmark"></i> Ajouté aux favoris');
};

// ───── MODIFIER ─────
window.editPost = async (postId) => {
  const snap = await db.collection('posts').doc(postId).get();
  if (!snap.exists) return;
  const d = snap.data();
  if (d.authorId !== window.currentUser.uid && !_isAdmin) { showToast('Action non autorisée.'); return; }
  removeImage(); removeVideo(); removeAudio();
  document.getElementById('compose-textarea').value = d.text || '';
  if (d.imageURL) {
    restoredImageURL = d.imageURL;
    document.getElementById('image-preview').src = d.imageURL;
    document.getElementById('image-preview-wrap').style.display = 'block';
  }
  if (d.videoURL) {
    restoredVideoURL = d.videoURL;
    document.getElementById('video-preview').src = d.videoURL;
    document.getElementById('video-preview-wrap').style.display = 'block';
  }
  if (d.audioURL) {
    restoredAudioURL = d.audioURL;
    document.getElementById('audio-preview-name').textContent = 'Fichier audio enregistré';
    document.getElementById('audio-preview-wrap').style.display = 'flex';
  }
  await loadComposeCircles();
  const audience = document.getElementById('compose-audience');
  const audienceValue = d.audience === 'circle' ? `circle:${d.circleId}` : 'public';
  if (![...audience.options].some(option => option.value === audienceValue)) {
    const unavailable = document.createElement('option');
    unavailable.value = audienceValue;
    unavailable.textContent = 'Cercle indisponible (privé)';
    audience.appendChild(unavailable);
  }
  audience.value = audienceValue;
  audience.disabled = true;
  onComposeAudienceChange();
  editPostId = postId;
  document.getElementById('post-btn').textContent = 'Modifier';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.getElementById('compose-textarea').focus();
  updateComposeCount();
};

// ───── VUES ─────
let _viewedPosts = new Set();
function trackView(postId) {
  const uid = window.currentUser?.uid;
  if (!uid) return;
  const viewKey = `${uid}:${postId}`;
  if (_viewedPosts.has(viewKey)) return;
  _viewedPosts.add(viewKey);
  const postRef = db.collection('posts').doc(postId);
  const viewRef = postRef.collection('views').doc(uid);
  return db.runTransaction(async transaction => {
    const viewSnapshot = await transaction.get(viewRef);
    if (viewSnapshot.exists) return false;
    transaction.update(postRef, { views: fv.increment(1) });
    transaction.set(viewRef, { uid, createdAt: fv.serverTimestamp() });
    return true;
  }).catch(error => {
    _viewedPosts.delete(viewKey);
    console.error('Post view tracking failed:', error);
  });
}
