// ══════════════════ CONFIG ══════════════════
const firebaseConfig = {
  apiKey: "AIzaSyD8IxVXawKiXT8u5o5qFBa3Z_MLEenBRcA",
  authDomain: "zap-res.firebaseapp.com",
  projectId: "zap-res",
  messagingSenderId: "95679234350",
  appId: "1:95679234350:web:6d704a8f4bac4c7a363abf"
};
const CLOUDINARY_CLOUD_NAME    = "dk8oyhnll";
const CLOUDINARY_UPLOAD_PRESET = "ZAP-reseau";

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();
const gp   = new firebase.auth.GoogleAuthProvider();
const ghp  = new firebase.auth.GithubAuthProvider();
const dp   = new firebase.auth.OAuthProvider('oidc.discord');
dp.addScope('identify');
dp.addScope('email');
const fv   = firebase.firestore.FieldValue;

// STATE
window.currentUser     = null;
window.currentUserData = null;
window.isMaintenanceMode = null;

function getBanExpiryDate(user) {
  const expiry = user?.bannedUntil;
  if (expiry == null) return null;
  const date = typeof expiry.toDate === 'function' ? expiry.toDate() : new Date(expiry);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isActiveBan(user) {
  if (!user?.banned) return false;
  if (user.bannedUntil == null) return true;
  const expiry = getBanExpiryDate(user);
  return !expiry || expiry.getTime() > Date.now();
}

let selectedImageFile  = null;
let selectedAudioFile  = null;
let selectedVideoFile  = null;
let feedUnsub          = null;
let viewingUserId      = null;
let viewingUserData    = null;
let modalAvatarFile    = null;
let modalBannerFile    = null;
let currentProfileTab  = 'zaps';
let allAdminUsers      = [];

// Permissions vérifiées depuis Firestore
let _isAdmin = false;
let _isModo  = false;
const ADMIN_PERMISSION_LABELS = {
  dashboard: 'Dashboard',
  analytics: 'Statistiques de visibilité',
  users: 'Gestion des membres',
  grades: 'Gestion des grades',
  posts: 'Gestion des Zaps',
  moderation: 'Modération des Zaps',
  ads: 'Publicités',
  videos: 'Vidéos',
  stories: 'Stories',
  reports: 'Signalements',
  audit: 'Journal d’audit',
  collaborations: 'Collaborations',
  updates: 'Notes de mise à jour',
  recoveryCodes: 'Codes de récompense',
  eclairs: 'Donner des éclairs',
  profileBoxColors: 'Personnaliser les couleurs de la box de profil'
};
const ADMIN_PERMISSION_KEYS = Object.keys(ADMIN_PERMISSION_LABELS);
const DEFAULT_ADMIN_ROLE_PERMISSIONS = {
  admin: Object.fromEntries(ADMIN_PERMISSION_KEYS.map(key => [key, true])),
  modo: Object.fromEntries(ADMIN_PERMISSION_KEYS.map(key => [key,
    ['moderation', 'videos', 'reports', 'audit'].includes(key)
  ]))
};
function getDefaultAdminRolePermissions(role) {
  const defaults = Object.prototype.hasOwnProperty.call(DEFAULT_ADMIN_ROLE_PERMISSIONS, role)
    ? DEFAULT_ADMIN_ROLE_PERMISSIONS[role]
    : {};
  return Object.fromEntries(ADMIN_PERMISSION_KEYS.map(key => [key, defaults[key] === true]));
}
window.adminPermissionState = { permissions: {} };
window.hasAdminPermission = key => window.adminPermissionState?.permissions?.[key] === true
  || (key === 'manageAccess' && _isAdmin);

// GRADES
const GRADES = {
  zappeur:{ label:'Zappeur', icon:'<img class="grade-badge-image" src="assets/badges/zappeur.png" alt="" draggable="false">', css:'grade-zappeur' },
  vip:    { label:'VIP',     icon:'<img class="grade-badge-image" src="assets/badges/vip.png" alt="" draggable="false">', css:'grade-vip' },
  modo:   { label:'Modo',    icon:'<i class="fas fa-shield-halved"></i>', css:'grade-modo' },
  admin:  { label:'Admin',   icon:'<i class="fas fa-fire"></i>', css:'grade-admin' },
  créateur:  { label:'Créateur',   icon:'<i class="fas fa-camera"></i>', css:'grade-createur' },
  dev: { label:'Développeur', icon:'<i class="fas fa-code"></i>', css:'grade-dev'},
  custom: { label:'P\'tit géranium', icon:'<i class="fas fa-tree"></i>', css:'grade-biston'},
  fonda:  { label:'Fondateur',icon:'<i class="fas fa-crown"></i>', css:'grade-fonda' },
  coeur: { label:'Coeur',icon:'<i class="fas fa-heart"></i>',css:'grade-coeur'}
};

function isTrustedGradeImageUrl(url) {
  return typeof url === 'string'
    && url.startsWith(`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/`);
}

function safeProfileImageUrl(value) {
  if (typeof value !== 'string' || value.length > 2000) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function customGradeIconHTML(grade) {
  if (isTrustedGradeImageUrl(grade.imageUrl)) {
    return `<img class="grade-badge-image" src="${escH(grade.imageUrl)}" alt="" draggable="false">`;
  }
  return `<i class="fas ${escH(grade.icon || 'fa-star')}"></i>`;
}

async function loadCustomGrades() {
  try {
    const snap = await db.collection('grades').get();
    snap.forEach(doc => {
      const grade = doc.data();
      if (grade.imageUrl && !isTrustedGradeImageUrl(grade.imageUrl)) {
        console.error(`Rejected untrusted custom grade image URL for ${doc.id}`);
      }
      GRADES[doc.id] = {
        label: grade.label || doc.id,
        icon: customGradeIconHTML(grade),
        css: `grade-custom-${doc.id}`,
        custom: true,
        imageUrl: isTrustedGradeImageUrl(grade.imageUrl) ? grade.imageUrl : '',
        textColor: grade.textColor || '#FFFFFF',
        backgroundColor: grade.backgroundColor || '#2B333B',
        borderColor: grade.borderColor || '#56616C',
        animation: 'none'
      };
    });
  } catch (error) {
    console.error('Custom grades loading error:', error);
  }
}

// SUCCÈS
const ACHIEVEMENTS = {
  bienvenue: { label:'Bienvenue !', desc:'Créer son compte sur ZAP', icon:'<i class="fas fa-face-smile"></i>', eclairs:5 },
  premier_zap: { label:'Premier Zap', desc:'Publier son premier Zap', icon:'<i class="fas fa-bolt"></i>', eclairs:10 },
  zap_x5: { label:'Zapeur Régulier', desc:'Publier 5 Zaps', icon:'<i class="fas fa-fire"></i>', eclairs:20 },
  zap_x20: { label:'Zapeur Actif', desc:'Publier 20 Zaps', icon:'<i class="fas fa-burst"></i>', eclairs:50 },
  zap_x50: { label:'Zapeur Pro', desc:'Publier 50 Zaps', icon:'<i class="fas fa-cloud-bolt"></i>', eclairs:150 },
  zap_x100: { label:'Machine à Zaps', desc:'Publier 100 Zaps', icon:'<i class="fas fa-bolt-lightning"></i>', eclairs:250 },
  zap_x250: { label:'Légende ZAP', desc:'Publier 250 Zaps', icon:'<i class="fas fa-crown"></i>', eclairs:500 },
  premier_like: { label:'Apprécié', desc:'Recevoir son 1er like', icon:'<i class="fas fa-heart"></i>', eclairs:5 },
  like_x10: { label:'Populaire', desc:'Recevoir 10 likes au total', icon:'<i class="fas fa-heart"></i>', eclairs:25 },
  like_x50: { label:'Viral', desc:'Recevoir 50 likes au total', icon:'<i class="fas fa-star"></i>', eclairs:80 },
  like_x100: { label:'En pleine lumière', desc:'Recevoir 100 likes au total', icon:'<i class="fas fa-fire"></i>', eclairs:150 },
  like_x500: { label:'Phénomène', desc:'Recevoir 500 likes au total', icon:'<i class="fas fa-wand-magic-sparkles"></i>', eclairs:300 },
  like_x1000: { label:'Icône ZAP', desc:'Recevoir 1 000 likes au total', icon:'<i class="fas fa-gem"></i>', eclairs:600 },
  premier_sub: { label:'Premier Abonné', desc:'Avoir son 1er abonné', icon:'<i class="fas fa-users"></i>', eclairs:10 },
  sub_x5: { label:'Communauté', desc:'Avoir 5 abonnés', icon:'<i class="fas fa-bullhorn"></i>', eclairs:35 },
  sub_x20: { label:'Influenceur', desc:'Avoir 20 abonnés', icon:'<i class="fas fa-star"></i>', eclairs:100 },
  sub_x50: { label:'Créateur suivi', desc:'Avoir 50 abonnés', icon:'<i class="fas fa-user-group"></i>', eclairs:200 },
  sub_x100: { label:'Star montante', desc:'Avoir 100 abonnés', icon:'<i class="fas fa-star"></i>', eclairs:350 },
  sub_x500: { label:'Rassembleur', desc:'Avoir 500 abonnés', icon:'<i class="fas fa-people-group"></i>', eclairs:700 },
  commentateur: { label:'Commentateur', desc:'Poster 10 commentaires', icon:'<i class="fas fa-comment"></i>', eclairs:20 },
  comment_x25: { label:'Toujours un mot', desc:'Poster 25 commentaires', icon:'<i class="fas fa-comments"></i>', eclairs:45 },
  comment_x50: { label:'Grande conversation', desc:'Poster 50 commentaires', icon:'<i class="fas fa-comments"></i>', eclairs:80 },
  comment_x100: { label:'Voix de la communauté', desc:'Poster 100 commentaires', icon:'<i class="fas fa-microphone"></i>', eclairs:160 },
  social: { label:'Sociable', desc:'Suivre 5 personnes', icon:'<i class="fas fa-handshake"></i>', eclairs:15 },
  following_10: { label:'Curieux', desc:'Suivre 10 personnes', icon:'<i class="fas fa-compass"></i>', eclairs:20 },
  following_25: { label:'Bien entouré', desc:'Suivre 25 personnes', icon:'<i class="fas fa-users"></i>', eclairs:45 },
  following_50: { label:'Grand réseau', desc:'Suivre 50 personnes', icon:'<i class="fas fa-network-wired"></i>', eclairs:90 },
  vip_achat: { label:'Goût du luxe', desc:'Acheter le grade VIP une fois', icon:'<i class="fas fa-sparkles"></i>', eclairs:15 },
  premier_jeu: { label:'Game On !', desc:'Jouer pour la première fois', icon:'<i class="fas fa-gamepad"></i>', eclairs:10, rewardDisabled:true },
  pro_jeu: { label:'ZAP Rush Pro', desc:'Scorer 20+ points en une partie', icon:'<i class="fas fa-trophy"></i>', eclairs:25, rewardDisabled:true },
  games_x10: { label:'Habitué du game', desc:'Jouer 10 parties', icon:'<i class="fas fa-dice"></i>', eclairs:30, rewardDisabled:true },
  games_x50: { label:'Accro au challenge', desc:'Jouer 50 parties', icon:'<i class="fas fa-gamepad"></i>', eclairs:100, rewardDisabled:true },
  score_x50: { label:'Réflexes éclair', desc:'Scorer 50 points en une partie', icon:'<i class="fas fa-bolt"></i>', eclairs:60, rewardDisabled:true },
  score_x100: { label:'Intouchable', desc:'Scorer 100 points en une partie', icon:'<i class="fas fa-medal"></i>', eclairs:150, rewardDisabled:true },
  profile_ready: { label:'Carte de visite', desc:'Ajouter une bio et une photo de profil', icon:'<i class="fas fa-id-card"></i>', eclairs:25 },
  referral_1: { label:'Passe le zap', desc:'Inviter une personne sur ZAP', icon:'<i class="fas fa-share-nodes"></i>', eclairs:30 },
  referral_5: { label:'Ambassadeur ZAP', desc:'Inviter 5 personnes sur ZAP', icon:'<i class="fas fa-bullhorn"></i>', eclairs:100 },
  story_first: { label:'Première story', desc:'Publier ta première story', icon:'<i class="fas fa-circle-play"></i>', eclairs:10 },
  story_x10: { label:'Au quotidien', desc:'Publier 10 stories', icon:'<i class="fas fa-camera-retro"></i>', eclairs:40 },
  video_first: { label:'Ça tourne !', desc:'Publier ta première vidéo', icon:'<i class="fas fa-film"></i>', eclairs:20 },
  video_x10: { label:'Réalisateur', desc:'Publier 10 vidéos', icon:'<i class="fas fa-clapperboard"></i>', eclairs:80 },
  theme_first: { label:'À ton image', desc:'Débloquer un thème dans la boutique', icon:'<i class="fas fa-palette"></i>', eclairs:20 }
};

// BOUTIQUE
const SHOP_ITEMS = [
  { id:'vip_1j',  label:'VIP 1 jour',    desc:'Profite du grade VIP pendant 24h',      icon:'<i class="fas fa-sparkles"></i>', price:50,  days:1,  type:'vip' },
  { id:'vip_7j',  label:'VIP 7 jours',   desc:'Profite du grade VIP pendant 7 jours',  icon:'<i class="fas fa-sparkles"></i>', price:200, days:7,  type:'vip' },
  { id:'vip_30j', label:'VIP 30 jours',  desc:'Profite du grade VIP pendant 30 jours', icon:'<i class="fas fa-sparkles"></i>', price:500, days:30, type:'vip' },
  { id:'theme_neon',  label:'Thème Neon',  desc:'Cyan & vert fluo — ambiant néon',   icon:'<i class="fas fa-palette"></i>', price:100, type:'theme', theme:'neon' },
  { id:'theme_retro', label:'Thème Retro', desc:'Orange & rouge — style rétro wave', icon:'<i class="fas fa-palette"></i>', price:100, type:'theme', theme:'retro' },
  { id:'theme_purple',label:'Thème Dark Purple', desc:'Violet profond — dark elegant',icon:'<i class="fas fa-palette"></i>', price:100, type:'theme', theme:'purple' },
];

// JEU
const GAME_DURATION  = 30;
const BOLT_ICONS     = ['<i class="fas fa-bolt"></i>','<i class="fas fa-bolt"></i>','<i class="fas fa-bolt"></i>','<i class="fas fa-bolt"></i>','<i class="fas fa-cloud-bolt"></i>','<i class="fas fa-burst"></i>'];

// HELPERS
function gradeBadge(grade, labelOverride = '') {
  const g = GRADES[grade] || GRADES.zappeur;
  const label = labelOverride || g.label;
  const customStyle = g.custom
    ? ` style="--grade-text:${escH(g.textColor)};--grade-bg:${escH(g.backgroundColor)};--grade-border:${escH(g.borderColor)}"`
    : '';
  return `<span class="grade grade-icon-only zap-tooltip ${g.css}" data-tooltip="${escH(label)}" aria-label="Grade : ${escH(label)}" role="img" tabindex="0"${customStyle}>${g.icon}</span>`;
}

function verifiedBadge() {
  return `<span class="verified-badge zap-tooltip" data-tooltip="Vérifié — Ce compte est vérifié." aria-label="Compte vérifié" role="img" tabindex="0"><img src="assets/badges/verifi%C3%A9.png" alt="" draggable="false"></span>`;
}

function teamMemberBadge() {
  return `<span class="team-member-badge zap-tooltip" data-tooltip="Équipe ZAP — Membre de l’équipe officielle de ZAP." aria-label="Membre de l’équipe ZAP" role="img" tabindex="0"><img class="team-member-badge-image" src="assets/badges/equipe-zap.png" alt="" draggable="false"></span>`;
}

function identityBadgesHTML(user, gradeLabelOverride = '') {
  const verified = user?.verified === true || user?.authorVerified === true ? verifiedBadge() : '';
  const isTeamMember = user?.teamMember === true || user?.authorTeamMember === true;
  const teamMember = isTeamMember ? teamMemberBadge() : '';
  if (isTeamMember) return `${verified}${teamMember}`;
  const grade = user?.authorGrade || (user?.grade ? effectiveGrade(user) : 'zappeur');
  const isCreatorGrade = ['créateur', 'createur'].includes(String(grade).toLowerCase());
  return `${verified}${teamMember}${gradeBadge(grade, isCreatorGrade ? gradeLabelOverride : '')}`;
}

function hasActiveVip(u) {
  if(!u) return false;
  if(!u.vipExpiry) return u.grade === 'vip';
  const exp = u.vipExpiry.toDate ? u.vipExpiry.toDate() : new Date(u.vipExpiry);
  return !Number.isNaN(exp.getTime()) && exp > new Date();
}

function effectiveGrade(u) {
  if(!u) return 'zappeur';
  const grade = u.grade || 'zappeur';
  if(grade === 'vip') return hasActiveVip(u) ? 'vip' : 'zappeur';
  if(grade !== 'zappeur') return grade;
  return hasActiveVip(u) ? 'vip' : 'zappeur';
}

function fmtTime(date) {
  const d=(Date.now()-date.getTime())/1000;
  if(d<60)return 'maintenant';if(d<3600)return Math.floor(d/60)+'min';
  if(d<86400)return Math.floor(d/3600)+'h';if(d<604800)return Math.floor(d/86400)+'j';
  return date.toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
}

function escH(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

function normalizeRecoveryCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.normalize('NFC').trim().toUpperCase();
  if (!code || code.length > 32 || /[\/\u0000-\u001F\u007F]/.test(code)
    || code === '.' || code === '..' || /^__.*__$/.test(code)) return null;
  return code;
}

function isNewUser(createdAt) {
  if (!createdAt) return false;
  const d = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
  return (Date.now() - d.getTime()) < 7 * 86400000;
}

function newUserBadge() {
  return '<span class="new-badge">Nouveau</span>';
}

function isOnline(lastActive, doNotDisturb = false) {
  if (doNotDisturb) return false;
  if (!lastActive) return false;
  const d = lastActive.toDate ? lastActive.toDate() : new Date(lastActive);
  return (Date.now() - d.getTime()) < 300000; // 5 min
}

// Toast stack
const _toastHistory = [];
window.showToast = (msg, dur=3000) => {
  const container = document.getElementById('toast-stack');
  if (!container) return;
  const t = document.createElement('div');
  t.className = 'toast-item';
  t.innerHTML = msg;
  container.appendChild(t);
  _toastHistory.unshift({ msg, time: Date.now() });
  if (_toastHistory.length > 50) _toastHistory.pop();
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, dur);
};

window.openLightbox = (url, isVideo) => {
  const img = document.getElementById('lightbox-img');
  const video = document.getElementById('lightbox-video');
  if (isVideo) {
    img.style.display = 'none';
    video.style.display = 'block';
    video.src = url;
  } else {
    img.style.display = '';
    video.style.display = 'none';
    video.src = '';
    img.src = url;
  }
  document.getElementById('lightbox').classList.add('open');
};

// Reset lightbox on close
document.addEventListener('click', e => {
  const lb = document.getElementById('lightbox');
  if (lb && lb.classList.contains('open') && e.target === lb) {
    lb.classList.remove('open');
    const video = document.getElementById('lightbox-video');
    if (video) video.src = '';
  }
});

window.showFeed = () => {
  hideAllViews();
  document.getElementById('feed-col').style.display = '';
  setNavActive('nav-feed');
  if (window.location.pathname !== '/') history.pushState(null, '', '/');
  if (!feedUnsub && window.currentUser && typeof startFeed === 'function') startFeed();
  resetMetaTags();
};

window.showMyProfile = () => {
  if (window.currentUser) showProfile(window.currentUser.uid);
};

function hideAllViews() {
  if (typeof window.closePlusMenu === 'function') window.closePlusMenu();
  if (typeof window.stopAfkScreen === 'function') window.stopAfkScreen();
  if (typeof closeLive === 'function') closeLive();
  document.querySelectorAll('.app-layout > [id$="-view"], .app-layout > #feed-col').forEach(view => {
    view.style.display = 'none';
  });
  const feed = document.getElementById('feed-col');
  if (feed) feed.style.display = 'none';
  const rc=document.querySelector('.right-col'); if(rc) rc.style.display='';
  if (typeof profilePostsUnsub === 'function') { profilePostsUnsub(); profilePostsUnsub = null; }
  if (typeof convUnsub === 'function') { convUnsub(); convUnsub = null; }
  if (typeof msgUnsub === 'function') { msgUnsub(); msgUnsub = null; }
  if (typeof window.closeClans === 'function') { window.closeClans(); }
  window.scrollTo(0, 0);
}

function updateMetaTags(title, desc, img) {
  document.title = title + ' | ZAP';
  const setMeta = (prop, name, val) => {
    let el = document.querySelector('meta['+prop+'="'+name+'"]');
    if (!el) { el = document.createElement('meta'); el.setAttribute(prop, name); document.head.appendChild(el); }
    el.setAttribute('content', val);
  };
  setMeta('name', 'description', desc);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', desc);
  if (img) setMeta('property', 'og:image', img);
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', desc);
  if (img) setMeta('name', 'twitter:image', img);
}

function resetMetaTags() {
  updateMetaTags('ZAP — Le réseau social qui électrise', 'Publie des Zaps, suis tes amis, joue à des mini-jeux et gagne des éclairs.', 'https://app-zap.fr/logo1.png');
}

function setNavActive(activeId) {
  const plusSections = ['nav-games','nav-succes','nav-boutique','nav-ads','nav-clans','nav-collaborations','nav-videos','nav-live','nav-community'];
  const selectedId = plusSections.includes(activeId) ? 'nav-plus' : activeId;
  ['nav-feed','nav-profile','nav-search','nav-admin','nav-messages','nav-notifications','nav-plus'].forEach(id=>{
    document.getElementById(id)?.classList.remove('active');
  });
  document.getElementById(selectedId)?.classList.add('active');
  const mobileNavIds = {
    'nav-feed': 'mobile-nav-home',
    'nav-profile': 'mobile-nav-profile',
    'nav-search': 'mob-search-btn',
    'nav-messages': 'mobile-nav-messages',
    'nav-plus': 'mobile-nav-plus'
  };
  document.querySelectorAll('#mobile-nav .mobile-nav-btn').forEach(button => button.classList.remove('active'));
  document.getElementById(mobileNavIds[selectedId] || 'mobile-nav-plus')?.classList.add('active');
}

function updateEclairsUI() {
  const u = window.currentUserData;
  const n = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
    .format(Number(u?.eclairs) || 0).replace(/\u202f/g, '\u00a0');
  ['sidebar-eclairs-count','succes-eclairs','boutique-eclairs'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.textContent=n;
  });
}

window.showConfirm = (msg, okLabel = 'Confirmer', cancelLabel = 'Annuler') => new Promise(resolve => {
  const modal  = document.getElementById('confirm-modal');
  const msgEl  = document.getElementById('confirm-msg');
  const okBtn  = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');
  msgEl.innerHTML = msg;
  okBtn.innerHTML = '<i class="fas fa-circle-check"></i> ' + okLabel;
  cancelBtn.textContent = cancelLabel;
  modal.classList.add('open');
  const cleanup = result => {
    modal.classList.remove('open');
    okBtn.removeEventListener('click', onOk);
    cancelBtn.removeEventListener('click', onCancel);
    resolve(result);
  };
  const onOk = () => cleanup(true);
  const onCancel = () => cleanup(false);
  okBtn.addEventListener('click', onOk);
  cancelBtn.addEventListener('click', onCancel);
});

// Discord webhook (envoi direct depuis le client, pas de Cloud Functions)
const DISCORD_WEBHOOK_URL = '';
let discordPendingWarningShown = false;

// THÈMES
const THEMES = {
  default: { label:'Défaut (ZAP)', icon:'<i class="fas fa-bolt"></i>', css:'', vars:{} },
  neon:    { label:'Neon',         icon:'<i class="fas fa-palette"></i>', css:'theme-neon',
    vars:{'--zap':'#00FFCC','--zap-dim':'#00CC99','--zap-glow':'rgba(0,255,204,0.15)','--blue':'#00D4FF','--green':'#00FF66'} },
  retro:   { label:'Retro',        icon:'<i class="fas fa-palette"></i>', css:'theme-retro',
    vars:{'--zap':'#FF6B35','--zap-dim':'#CC4400','--zap-glow':'rgba(255,107,53,0.15)','--red':'#FF2244','--blue':'#FF8C42'} },
  purple:  { label:'Dark Purple',  icon:'<i class="fas fa-palette"></i>', css:'theme-purple',
    vars:{'--zap':'#C084FC','--zap-dim':'#9933FF','--zap-glow':'rgba(192,132,252,0.15)','--purple':'#DD88FF','--blue':'#9966FF'} },
};

window.getSelectedTheme = () => {
  const selected = localStorage.getItem('zap_theme_style');
  return selected && THEMES[selected] ? selected : 'default';
};

window.selectTheme = (tid) => {
  const t = THEMES[tid];
  if (!t) return;
  // Remove any theme class
  Object.values(THEMES).forEach(th => { if (th.css) document.documentElement.classList.remove(th.css); });
  Object.values(THEMES).forEach(th => Object.keys(th.vars).forEach(key => document.documentElement.style.removeProperty(key)));
  if (t.css) document.documentElement.classList.add(t.css);
  // Apply CSS vars
  for (const [key, val] of Object.entries(t.vars)) {
    document.documentElement.style.setProperty(key, val);
  }
  localStorage.setItem('zap_theme_style', tid);
  if (typeof renderThemeChoices === 'function') renderThemeChoices(window.getSelectedTheme());
  updateThemeIcons();
};

window.canUseTheme = (id, owned = window.currentUserData?.ownedThemes || []) => {
  return id === 'default' || owned.includes(id);
};

function updateThemeIcons() {
  const tid = window.getSelectedTheme();
  const t = THEMES[tid];
  const palette = tid !== 'default' ? ' <span style="font-size:.7rem;opacity:.6">'+t.label+'</span>' : '';
  ['theme-toggle','mob-theme-icon'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = `<i class="fas fa-palette"></i>${palette}`;
  });
}

function applyTheme() {
  localStorage.removeItem('zap_theme');
  const savedStyle = localStorage.getItem('zap_theme_style');
  window.selectTheme(savedStyle && THEMES[savedStyle] ? savedStyle : 'default');
}

document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  initThemeSelector();
});

function initThemeSelector() {
  const dd = document.getElementById('theme-selector-dropdown');
  if (!dd) return;
  const owned = window.currentUserData?.ownedThemes || [];
  const current = window.getSelectedTheme();
  dd.innerHTML = Object.entries(THEMES).map(([id, t]) => {
    const isOwned = window.canUseTheme(id, owned);
    const isActive = current === id;
    const unavailableLabel = '(à acheter)';
    return `<button class="theme-selector-opt ${isActive?'active':''}" onclick="selectTheme('${id}');document.getElementById('theme-selector-wrap').classList.remove('open')" ${isOwned?'':'disabled'}>
      ${t.icon} ${t.label} ${isOwned?'':unavailableLabel} ${isActive?'✓':''}
    </button>`;
  }).join('');
}

window.toggleToastHistory = () => {
  const panel = document.getElementById('toast-history-panel');
  panel.classList.toggle('open');
  const list = document.getElementById('toast-history-list');
  if (panel.classList.contains('open')) {
    list.innerHTML = _toastHistory.length
      ? _toastHistory.map(t => `<div class="toast-history-item">${t.msg} <span class="toast-history-time">${new Date(t.time).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</span></div>`).join('')
      : '<div class="toast-history-empty">Aucune notification</div>';
  }
};

// Audit log
window.logAudit = async (action, details) => {
  try {
    await db.collection('audit_logs').add({
      action,
      details: details || '',
      adminId: window.currentUser?.uid || 'unknown',
      adminName: window.currentUserData?.displayName || window.currentUser?.displayName || 'Inconnu',
      createdAt: fv.serverTimestamp()
    });
  } catch(e) { console.warn('Audit log failed:', e); }
};

window.notifyDiscordPending = async (text, postId) => {
  if (!DISCORD_WEBHOOK_URL) {
    if (!discordPendingWarningShown) {
      console.warn('Discord moderation notifications are disabled until a server-side endpoint is configured.');
      discordPendingWarningShown = true;
    }
    return;
  }
  const u = window.currentUserData || {};
  const embed = {
    embeds: [{
      title: 'Nouveau Zap en attente',
      description: (text || '*Aucun texte*').substring(0, 500),
      color: 0xF59E0B,
      fields: [
        { name: 'Auteur', value: u.displayName || window.currentUser?.displayName || 'Inconnu', inline: true },
        { name: 'Statut', value: 'En attente', inline: true }
      ]
    }],
    content: '@everyone'
  };
  await fetch(DISCORD_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(embed)
  });
};

// Update popup
let activeUpdateVersion = '';
async function checkUpdatePopup() {
  const popup = document.getElementById('update-popup');
  const uid = window.currentUser?.uid;
  if (!popup || !uid) return;
  try {
    const snap = await db.collection('site_content').doc('updates').get();
    if (!snap.exists) return;
    const update = snap.data();
    if (!update.enabled) return;
    const version = update.updatedAt?.toMillis?.().toString()
      || `${update.spoilerTitle || ''}|${update.spoilerText || ''}|${update.releaseNotes || ''}`;
    if (!version || localStorage.getItem(`zap_update_dismissed_${uid}`) === version) return;

    document.getElementById('update-popup-title').textContent = update.spoilerTitle || 'Nouveautés ZAP';
    document.getElementById('update-popup-spoiler-text').textContent = update.spoilerText || '';
    document.getElementById('update-popup-spoiler-text').hidden = !update.spoilerText;
    const media = document.getElementById('update-spoiler-media');
    const image = document.getElementById('update-spoiler-image');
    if (/^https?:\/\//i.test(update.spoilerImage || '')) {
      image.src = update.spoilerImage;
      media.hidden = false;
      image.onerror = () => { media.hidden = true; };
    } else {
      image.removeAttribute('src');
      media.hidden = true;
    }
    const notes = document.getElementById('update-popup-notes');
    const notesWrap = document.getElementById('update-popup-notes-wrap');
    notes.textContent = update.releaseNotes || '';
    notesWrap.hidden = !update.releaseNotes;
    activeUpdateVersion = version;
    popup.classList.add('open');
  } catch (error) {
    console.error('Update announcement loading error:', error);
  }
}

window.dismissUpdatePopup = () => {
  const uid = window.currentUser?.uid;
  if (uid && activeUpdateVersion) localStorage.setItem(`zap_update_dismissed_${uid}`, activeUpdateVersion);
  document.getElementById('update-popup')?.classList.remove('open');
};

// ═══════ 8-BIT SOUND ═══════
const _8bitCtx = new (window.AudioContext || window.webkitAudioContext)();
function play8bit() {
  try {
    const o = _8bitCtx.createOscillator();
    const g = _8bitCtx.createGain();
    o.connect(g); g.connect(_8bitCtx.destination);
    o.type = 'square';
    o.frequency.setValueAtTime(880, _8bitCtx.currentTime);
    o.frequency.setValueAtTime(1320, _8bitCtx.currentTime + 0.05);
    o.frequency.setValueAtTime(1760, _8bitCtx.currentTime + 0.1);
    g.gain.setValueAtTime(0.12, _8bitCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, _8bitCtx.currentTime + 0.25);
    o.start(); o.stop(_8bitCtx.currentTime + 0.25);
  } catch(e) {}
}

// ═══════ PLATFORM TOGGLE ═══════
window.togglePlat = (plat, btn) => {
  btn.classList.toggle('active');
};
