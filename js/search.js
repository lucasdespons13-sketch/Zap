// ══════════════════ RECHERCHE ══════════════════
let searchFilter   = 'all';
let searchDebounce = null;
let searchRequestId = 0;

window.showSearch = async () => {
  hideAllViews();
  document.getElementById('search-view').style.display = 'block';
  setNavActive('nav-search');
  document.getElementById('search-input').focus();
  const query = document.getElementById('search-input').value.trim();
  if (query) doSearch();
  else if (searchFilter === 'all') renderSuggestions();
  else doFilterSearch();
};

async function renderSuggestions() {
  const list = document.getElementById('search-suggestions-list');
  const requestId = ++searchRequestId;
  list.innerHTML = '<div class="loading-spinner" style="padding:1rem"><div class="spinner"></div></div>';
  try {
    const snapshots = await Promise.all(getSuggestionQueries().map(query => query.get()));
    if (requestId !== searchRequestId) return;
    const me = window.currentUser.uid;
    const myF = window.currentUserData?.following || [];
    const suggestions = [];
    const seen = new Set();
    snapshots.forEach(snap => snap.forEach(d => {
      if (d.id !== me && !myF.includes(d.id) && !seen.has(d.id)) {
        seen.add(d.id);
        suggestions.push({ id: d.id, ...d.data() });
      }
    }));
    list.innerHTML = '';
    if (!suggestions.length) {
      list.innerHTML = searchFilter === 'all'
        ? '<div style="font-size:.85rem;color:var(--text3)">Vous suivez déjà tout le monde !</div>'
        : '<div style="font-size:.85rem;color:var(--text3)">Aucun compte ne correspond à ce filtre.</div>';
      return;
    }
    const filtered = applyFilter(suggestions);
    if (!filtered.length) {
      list.innerHTML = '<div style="font-size:.85rem;color:var(--text3)">Aucun compte ne correspond à ce filtre.</div>';
      return;
    }
    filtered.slice(0, 6).forEach((u, i) => {
      list.appendChild(buildSearchCard(u, i * 0.04));
    });
  } catch(e) {
    if (requestId !== searchRequestId) return;
    console.error('Search suggestions loading error:', e);
    list.innerHTML = '<div style="font-size:.85rem;color:var(--text3)">Erreur de chargement.</div>';
  }
}

function getSuggestionQueries() {
  return [db.collection('users').limit(20)];
}

window.onSearchInput = () => {
  const val = document.getElementById('search-input').value;
  document.getElementById('search-clear').style.display = val ? 'block' : 'none';
  clearTimeout(searchDebounce);
  if (!val.trim() || !val.trim().replace(/^@/, '').trim()) {
    if (searchFilter === 'all') {
      searchRequestId++;
      document.getElementById('search-suggestions').style.display = 'block';
      document.getElementById('search-results-section').style.display = 'none';
      renderSuggestions();
    } else {
      doFilterSearch();
    }
    return;
  }
  searchDebounce = setTimeout(() => doSearch(), 300);
};

window.doSearch = async () => {
  const raw = document.getElementById('search-input').value.trim().replace(/^@/, '').toLowerCase();
  if (!raw) return;
  const requestId = ++searchRequestId;
  document.getElementById('search-suggestions').style.display = 'none';
  document.getElementById('search-results-section').style.display = 'block';
  document.getElementById('search-results-label').textContent = 'Recherche...';
  document.getElementById('search-results-list').innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  const resultsMap = {};
  try {
    const [nameSnap, handleSnap] = await Promise.all([
      db.collection('users').where('displayName','>=', raw).where('displayName','<=', raw + '\uf8ff').get(),
      db.collection('users').where('handle','>=', raw).where('handle','<=', raw + '\uf8ff').get()
    ]);
    nameSnap.forEach(d => { if (d.id !== window.currentUser.uid) resultsMap[d.id] = { id: d.id, ...d.data() }; });
    handleSnap.forEach(d => { if (d.id !== window.currentUser.uid) resultsMap[d.id] = { id: d.id, ...d.data() }; });
  } catch(e) {
    console.error('User search error:', e);
    if (requestId !== searchRequestId) return;
    document.getElementById('search-results-label').textContent = 'Recherche impossible';
    document.getElementById('search-results-list').innerHTML = '<div class="search-empty"><p>Impossible de charger les résultats. Réessaie dans un instant.</p></div>';
    return;
  }
  renderSearchResults(Object.values(resultsMap), requestId, `Aucun compte trouvé pour "${escH(raw)}"`);
};

async function doFilterSearch() {
  const requestId = ++searchRequestId;
  document.getElementById('search-suggestions').style.display = 'none';
  document.getElementById('search-results-section').style.display = 'block';
  document.getElementById('search-results-label').textContent = 'Chargement...';
  document.getElementById('search-results-list').innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
  try {
    const snapshots = await Promise.all(getFilterQueries().map(query => query.get()));
    if (requestId !== searchRequestId) return;
    const usersById = new Map();
    snapshots.forEach(snap => snap.forEach(doc => {
      if (doc.id !== window.currentUser.uid) {
        usersById.set(doc.id, { id: doc.id, ...doc.data() });
      }
    }));
    renderSearchResults(Array.from(usersById.values()), requestId, 'Aucun compte ne correspond à ce filtre.');
  } catch (error) {
    console.error('Filtered user search error:', error);
    if (requestId !== searchRequestId) return;
    document.getElementById('search-results-label').textContent = 'Recherche impossible';
    document.getElementById('search-results-list').innerHTML = '<div class="search-empty"><p>Impossible de charger les résultats. Réessaie dans un instant.</p></div>';
  }
}

function getFilterQueries() {
  const users = db.collection('users');
  const gradeByFilter = { modo: 'modo', admin: 'admin', founder: 'fonda' };
  if (searchFilter === 'vip') {
    const now = new Date();
    return [
      users.where('grade', '==', 'vip'),
      users.where('vipExpiry', '>=', now)
    ];
  }
  if (gradeByFilter[searchFilter]) {
    return [users.where('grade', '==', gradeByFilter[searchFilter])];
  }
  if (searchFilter === 'creator') {
    const youtubeurGrades = getYoutubeurGradeIds();
    if (!youtubeurGrades.length) throw new Error('Le grade Youtubeurs est introuvable.');
    return youtubeurGrades.map(grade => users.where('grade', '==', grade));
  }
  if (searchFilter === 'verified') return [users.where('verified', '==', true)];
  if (searchFilter === 'online') {
    return [users
      .where('lastActive', '>=', new Date(Date.now() - 300000))
      .orderBy('lastActive', 'desc')];
  }
  if (searchFilter === 'bio') return [users.where('bio', '>', '')];
  return [users];
}

function getYoutubeurGradeIds() {
  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return [...new Set(Object.entries(GRADES)
    .filter(([id, grade]) => [id, grade.label].some(value => normalize(value).startsWith('youtubeur')))
    .map(([id]) => id))];
}

function renderSearchResults(users, requestId, emptyMessage) {
  if (requestId !== searchRequestId) return;
  const results = applyFilter(users);
  results.sort((a, b) =>
    (b.followers || []).length - (a.followers || []).length
    || (a.displayName || '').localeCompare(b.displayName || '', 'fr')
  );
  const label = document.getElementById('search-results-label');
  label.textContent = results.length + ' résultat' + (results.length > 1 ? 's' : '');
  const list = document.getElementById('search-results-list');
  list.innerHTML = '';
  if (!results.length) {
    list.innerHTML = `<div class="search-empty"><div class="icon"><i class="fas fa-magnifying-glass"></i></div><p>${emptyMessage}</p></div>`;
    return;
  }
  results.forEach((user, index) => list.appendChild(buildSearchCard(user, index * 0.03)));
}

window.setFilter = (f) => {
  const allowedFilters = ['all', 'vip', 'modo', 'admin', 'verified', 'creator', 'founder', 'bio', 'online'];
  if (!allowedFilters.includes(f)) return;
  searchFilter = f;
  document.querySelectorAll('.search-filter').forEach(button => {
    const active = button.id === 'filter-' + f;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.getElementById('filter-'+f)?.classList.add('active');
  const val = document.getElementById('search-input').value.trim();
  if (val) doSearch();
  else doFilterSearch();
};

function applyFilter(users) {
  if (searchFilter === 'all') return users;
  if (searchFilter === 'verified') return users.filter(u => u.verified);
  if (searchFilter === 'bio') return users.filter(u => typeof u.bio === 'string' && u.bio.trim().length > 0);
  if (searchFilter === 'online') return users.filter(u => isOnline(u.lastActive, u.doNotDisturb));
  if (searchFilter === 'creator') {
    const youtubeurGrades = getYoutubeurGradeIds();
    return users.filter(u => youtubeurGrades.includes(effectiveGrade(u)));
  }
  const grade = searchFilter === 'founder' ? 'fonda' : searchFilter;
  return users.filter(u => effectiveGrade(u) === grade);
}

window.clearSearch = () => {
  searchRequestId++;
  document.getElementById('search-input').value = '';
  document.getElementById('search-clear').style.display = 'none';
  if (searchFilter === 'all') {
    document.getElementById('search-suggestions').style.display = 'block';
    document.getElementById('search-results-section').style.display = 'none';
    renderSuggestions();
  } else {
    doFilterSearch();
  }
  document.getElementById('search-input').focus();
};

function buildSearchCard(u, delay=0) {
  const card   = document.createElement('div');
  card.className = 'search-user-card';
  card.style.animationDelay = delay + 's';
  const ini    = (u.displayName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  const av     = u.photoURL
    ? `<img src="${u.photoURL}" alt="Photo de ${escH(u.handle||'user')}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`
    : ini;
  const grade  = effectiveGrade(u);
  const gradeMap = { vip:'avatar-ring-vip', modo:'avatar-ring-modo', admin:'avatar-ring-admin', fonda:'avatar-ring-fonda' };
  const ring   = gradeMap[grade] || '';
  const myF    = window.currentUserData?.following || [];
  const isF    = myF.includes(u.id);
  const follN  = (u.followers||[]).length;
  const followN= (u.following||[]).length;
  card.innerHTML = `
    <div class="avatar ${ring}" style="width:48px;height:48px;font-size:1rem;flex-shrink:0"
      onclick="showProfile('${u.id}')">${av}</div>
    <div class="search-user-info" onclick="showProfile('${u.id}')">
      <div class="search-user-name">
        ${escH(u.displayName||'Anonyme')}
        ${searchIdentityBadgesHTML(u)}
        ${u.clanId && u.clanTag ? window.clanBadgeHTML(u.clanId, u.clanTag, u.clanColor) : ''}
      </div>
      <div class="search-user-handle">@${escH(u.handle||'user')}</div>
      ${u.bio ? `<div class="search-user-bio">${escH(u.bio)}</div>` : ''}
      <div class="search-user-stats">
        <span><b>${follN}</b> abonné${follN>1?'s':''}</span>
        <span><b>${followN}</b> abonnement${followN>1?'s':''}</span>
      </div>
    </div>
    <button class="btn-follow ${isF?'following':''}" id="search-follow-${u.id}"
      onclick="searchQuickFollow('${u.id}',this)">
      ${isF ? 'Suivi' : 'Suivre'}
    </button>`;
  return card;
}

function searchIdentityBadgesHTML(user) {
  const grade = String(user?.authorGrade || (user?.grade ? effectiveGrade(user) : 'zappeur')).toLowerCase();
  return identityBadgesHTML(user, ['créateur', 'createur'].includes(grade) ? 'Youtubeur' : '');
}

window.searchQuickFollow = async (uid, btn) => {
  const myUid = window.currentUser.uid;
  const tRef  = db.collection('users').doc(uid);
  const mRef  = db.collection('users').doc(myUid);
  const snap  = await tRef.get();
  const isF   = (snap.data()?.followers||[]).includes(myUid);
  try {
    await tRef.update({ followers: isF ? fv.arrayRemove(myUid) : fv.arrayUnion(myUid) });
    await mRef.update({ following: isF ? fv.arrayRemove(uid)   : fv.arrayUnion(uid) });
    if (!isF) createNotification(uid, 'follow');
    await loadMyData();
    btn.textContent = isF ? 'Suivre' : 'Suivi';
    btn.classList.toggle('following', !isF);
    showToast(isF ? 'Désabonné.' : '<i class="fas fa-bolt"></i> Abonnement !');
    if (!isF) setTimeout(() => checkFollowerAchievements(), 800);
  } catch(err) { showToast('Erreur : ' + err.message); }
};

// ══════════════════ SUGGESTIONS ══════════════════
async function loadSuggestions() {
  const c=document.getElementById('suggestions-container');
  const snap=await db.collection('users').limit(20).get();
  c.innerHTML=''; let n=0;
  const me=window.currentUser.uid;
  const myF=window.currentUserData?.following||[];
  const users=[];
  snap.forEach(d=>{
    if(d.id!==me) users.push({id:d.id,...d.data()});
  });
  // Sort by mutual followers count (people I follow who also follow this user)
  users.sort((a,b)=>{
    const aMut=(a.followers||[]).filter(f=>myF.includes(f)).length;
    const bMut=(b.followers||[]).filter(f=>myF.includes(f)).length;
    return bMut - aMut;
  });
  users.forEach(u=>{
    if(myF.includes(u.id)||n>=3) return; n++;
    const ini=(u.displayName||'U').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();
    const av=u.photoURL?`<img src="${u.photoURL}" alt="Photo de ${escH(u.handle||'user')}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`:ini;
    const mutCount=(u.followers||[]).filter(f=>myF.includes(f)).length;
    const div=document.createElement('div'); div.className='suggest-user';
    div.innerHTML=`<div class="avatar" style="cursor:pointer" onclick="showProfile('${u.id}')">${av}</div>
      <div class="suggest-user-info" style="cursor:pointer" onclick="showProfile('${u.id}')">
        <div class="suggest-name">${escH(u.displayName||'Anonyme')}${searchIdentityBadgesHTML(u)}${u.clanId && u.clanTag ? window.clanBadgeHTML(u.clanId, u.clanTag, u.clanColor) : ''}</div>
        <div class="suggest-handle">@${escH(u.handle||'user')}${mutCount?` <span style="color:var(--text3);font-size:.7rem">· ${mutCount} mutuel${mutCount>1?'s':''}</span>`:''}</div>
      </div>
      <button class="btn-follow" onclick="quickFollow('${u.id}',this)">Suivre</button>`;
    c.appendChild(div);
  });
  if(!n) c.innerHTML='<div style="font-size:.82rem;color:var(--text3)">Aucune suggestion.</div>';
}

window.quickFollow = async (uid, btn) => {
  const myUid = window.currentUser.uid;
  const tRef  = db.collection('users').doc(uid);
  const mRef  = db.collection('users').doc(myUid);
  const snap  = await tRef.get();
  const isF   = (snap.data()?.followers||[]).includes(myUid);
  try {
    await tRef.update({followers:isF?fv.arrayRemove(myUid):fv.arrayUnion(myUid)});
    await mRef.update({following:isF?fv.arrayRemove(uid):fv.arrayUnion(uid)});
    if (!isF) createNotification(uid, 'follow');
    await loadMyData();
    btn.textContent=isF?'Suivre':'Suivi'; btn.classList.toggle('following',!isF);
    showToast(isF?'Désabonné.':'<i class="fas fa-bolt"></i> Abonnement !');
  if(!isF) setTimeout(()=>checkFollowerAchievements(), 800);
  } catch(err) {
    showToast('Erreur follow : '+(err.message||'Refusé'));
  }
};
