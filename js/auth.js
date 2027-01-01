// ══════════════════ PERMISSIONS ══════════════════
let maintenanceUnsub = null;
const ZAP_WRAPPED_SEEN_KEY = 'zap_wrapped_popup_seen_v1';
let zapWrappedShownThisPage = false;

window.showZapWrappedPopupOnce = () => {
  const popup = document.getElementById('zap-wrapped-popup');
  if (!popup || document.getElementById('app-screen')?.style.display !== 'block' || zapWrappedShownThisPage) return;

  let alreadySeen = false;
  try {
    alreadySeen = localStorage.getItem(ZAP_WRAPPED_SEEN_KEY) === '1';
  } catch (error) {
    console.error('ZAP Wrapped display preference loading error:', error);
  }
  if (alreadySeen) return;

  const tutorial = document.getElementById('tutorial-modal');
  if (tutorial && !tutorial.classList.contains('is-hidden')) return;

  const updatePopup = document.getElementById('update-popup');
  const updateDismiss = updatePopup?.querySelector('.update-popup-dismiss');
  if (updatePopup?.classList.contains('open') && updateDismiss) {
    if (updateDismiss.dataset.wrappedQueued !== 'true') {
      updateDismiss.dataset.wrappedQueued = 'true';
      updateDismiss.addEventListener('click', window.showZapWrappedPopupOnce, { once: true });
    }
    return;
  }

  zapWrappedShownThisPage = true;
  try {
    localStorage.setItem(ZAP_WRAPPED_SEEN_KEY, '1');
  } catch (error) {
    console.error('ZAP Wrapped display preference save error:', error);
  }
  popup.classList.add('open');
  document.getElementById('zap-wrapped-close')?.focus();
};

window.closeZapWrappedPopup = () => {
  document.getElementById('zap-wrapped-popup')?.classList.remove('open');
};

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.getElementById('zap-wrapped-popup')?.classList.contains('open')) {
    window.closeZapWrappedPopup();
  }
});
window.addEventListener('zap:tutorial-closed', window.showZapWrappedPopupOnce);

function updateMaintenanceModeUI(message) {
  const composer = document.querySelector('.compose-box');
  const banner = document.getElementById('maintenance-readonly-banner');
  if (composer) composer.style.display = window.isMaintenanceMode === false ? '' : 'none';
  if (!banner) return;
  banner.hidden = window.isMaintenanceMode === false;
  banner.textContent = message || (window.isMaintenanceMode === true
    ? 'Mode consultation : les Zaps publiés restent visibles, mais la publication de nouveaux Zaps est suspendue.'
    : 'Vérification du mode maintenance ; la publication est temporairement désactivée.');
}

function watchMaintenanceMode() {
  if (maintenanceUnsub) maintenanceUnsub();
  window.isMaintenanceMode = null;
  updateMaintenanceModeUI();
  maintenanceUnsub = db.collection('site_content').doc('maintenance').onSnapshot(snapshot => {
    window.isMaintenanceMode = snapshot.exists && snapshot.data().enabled === true;
    updateMaintenanceModeUI();
  }, error => {
    console.error('Maintenance mode loading error:', error);
    window.isMaintenanceMode = true;
    updateMaintenanceModeUI('Impossible de vérifier le mode maintenance. La publication reste désactivée par précaution.');
  });
}

async function loadPermissions() {
  try {
    const uid = window.currentUser.uid;
    const [aSnap, mSnap, memberPermissionsSnap] = await Promise.all([
      db.collection('admins').doc(uid).get(),
      db.collection('modos').doc(uid).get(),
      db.collection('adminMemberPermissions').doc(uid).get()
    ]);
    _isAdmin = aSnap.exists;
    const activeGrade = effectiveGrade(window.currentUserData);
    const assignedRole = _isAdmin ? 'admin' : mSnap.exists ? 'modo'
      : Object.prototype.hasOwnProperty.call(GRADES, activeGrade) ? activeGrade : 'zappeur';
    const role = !_isAdmin && !mSnap.exists && ['admin', 'modo'].includes(assignedRole)
      ? 'zappeur'
      : assignedRole;
    const roleSnap = await db.collection('adminRoles').doc(role).get();
    const rolePermissions = {
      ...getDefaultAdminRolePermissions(role),
      ...(roleSnap.exists ? roleSnap.data().permissions || {} : {})
    };
    const overrides = memberPermissionsSnap.exists
      ? memberPermissionsSnap.data().permissions || {}
      : {};
    const permissions = { ...rolePermissions, ...overrides };
    window.adminPermissionState = { permissions };
    _isModo = _isAdmin || mSnap.exists
      || Object.entries(permissions).some(([key, value]) => key !== 'profileBoxColors' && value === true);
  } catch(e) {
    _isAdmin = false;
    _isModo  = _isAdmin;
    window.adminPermissionState = { permissions: {} };
    console.error('Admin permissions loading error:', e);
  }
if (typeof initThemeSelector === 'function') initThemeSelector();
}

async function loadMyData() {
  const snap = await db.collection('users').doc(window.currentUser.uid).get();
  if (snap.exists) {
    window.currentUserData = snap.data();
    updateEclairsUI();
  }
  if (typeof initThemeSelector === 'function') initThemeSelector();
}

async function ensureUserProfile(user) {
  const userRef = db.collection('users').doc(user.uid);
  const snap = await userRef.get();
  if (snap.exists) return;

  const tokenResult = await user.getIdTokenResult();
  const signupProvider = tokenResult.claims.firebase?.sign_in_provider;
  if (typeof signupProvider !== 'string' || !signupProvider) {
    throw new Error('Firebase sign-in provider claim is unavailable during profile creation.');
  }

  const pendingRef = db.collection('pendingSignups').doc(user.uid);
  const pendingSnap = await pendingRef.get();
  const pending = pendingSnap.exists ? pendingSnap.data() : {};
  const displayName = pending.displayName || user.displayName || 'Utilisateur';
  const baseHandle = (pending.handle || (user.email || displayName || 'user').split('@')[0])
    .toLowerCase().replace(/[^a-z0-9_]/g, '') || `user_${user.uid.slice(0, 8)}`;
  const handleSnap = await db.collection('handles').doc(baseHandle).get();
  let handle = baseHandle;
  if (handleSnap.exists && handleSnap.data().uid !== user.uid) {
    handle = `${baseHandle}_${user.uid.slice(0, 8)}`;
    const fallbackHandleSnap = await db.collection('handles').doc(handle).get();
    if (fallbackHandleSnap.exists && fallbackHandleSnap.data().uid !== user.uid) {
      throw new Error('Cet identifiant est déjà pris. Contacte l’assistance pour terminer ton inscription.');
    }
  }
  const profile = {
    uid: user.uid, displayName, handle,
    photoURL: user.photoURL || null, bannerURL: null,
    bio: '', followers: [], following: [], grade: 'zappeur', verified: false, teamMember: false,
    banned: false, eclairs: ACHIEVEMENTS.bienvenue.eclairs,
    achievements: { bienvenue: true }, createdAt: fv.serverTimestamp(),
    signupProvider
  };
  if (pending.ageConsent === true) {
    profile.ageConsent = true;
    profile.ageConsentAt = pending.ageConsentAt || fv.serverTimestamp();
  }
  const batch = db.batch();
  batch.set(userRef, profile);
  batch.set(db.collection('handles').doc(handle), { uid: user.uid });
  if (pendingSnap.exists) batch.delete(pendingRef);
  await batch.commit();
  if (pendingSnap.exists) showAchievementToast('bienvenue', ACHIEVEMENTS.bienvenue.eclairs);
}

function isDiscordAuthResult(result) {
  return result?.credential?.providerId === dp.providerId
    || result?.additionalUserInfo?.providerId === dp.providerId;
}

function discordProfileFromResult(result) {
  if (!isDiscordAuthResult(result)) return null;
  const rawProfile = result.additionalUserInfo?.profile;
  const profile = rawProfile && typeof rawProfile === 'object' ? rawProfile : {};
  const providerUser = result.user?.providerData?.find(item => item.providerId === dp.providerId);
  const displayName = [profile.global_name, profile.name, profile.preferred_username, profile.username, providerUser?.displayName]
    .find(value => typeof value === 'string' && value.trim());
  let photoURL = [profile.picture, profile.photoURL, profile.avatar_url, providerUser?.photoURL].find(value => {
    if (typeof value !== 'string') return false;
    try {
      const url = new URL(value);
      return url.protocol === 'https:'
        && ['cdn.discordapp.com', 'media.discordapp.net'].includes(url.hostname);
    } catch (error) {
      return false;
    }
  });
  const discordId = String(profile.sub || profile.id || '');
  if (!photoURL && typeof profile.avatar === 'string' && /^[0-9]{16,22}$/.test(discordId)) {
    const extension = profile.avatar.startsWith('a_') ? 'gif' : 'png';
    photoURL = `https://cdn.discordapp.com/avatars/${discordId}/${profile.avatar}.${extension}?size=256`;
  }
  return {
    displayName: displayName?.trim().slice(0, 80) || '',
    photoURL: photoURL || ''
  };
}

async function syncDiscordProfile(user, profile) {
  if (!profile) return;
  const authUpdates = {};
  if (profile.displayName && profile.displayName !== user.displayName) authUpdates.displayName = profile.displayName;
  if (profile.photoURL && profile.photoURL !== user.photoURL) authUpdates.photoURL = profile.photoURL;
  if (Object.keys(authUpdates).length) await user.updateProfile(authUpdates);

  const userRef = db.collection('users').doc(user.uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) return;
  const currentProfile = userSnap.data();
  const profileUpdates = {};
  if (profile.displayName && profile.displayName !== currentProfile.displayName) {
    profileUpdates.displayName = profile.displayName;
  }
  if (profile.photoURL && profile.photoURL !== currentProfile.photoURL) {
    profileUpdates.photoURL = profile.photoURL;
  }
  if (Object.keys(profileUpdates).length) {
    await userRef.update(profileUpdates);
    if (window.currentUserData?.uid === user.uid) {
      window.currentUserData = { ...window.currentUserData, ...profileUpdates };
      updateSidebar();
    }
  }
}

function updateSidebar() {
  const u = window.currentUserData || {};
  const name   = u.displayName || window.currentUser.displayName || 'Utilisateur';
  const handle = u.handle || window.currentUser.email?.split('@')[0] || 'user';
  document.getElementById('sidebar-name').textContent   = name;
  document.getElementById('sidebar-handle').textContent = '@'+handle;
  const photo = safeProfileImageUrl(u.photoURL) || safeProfileImageUrl(window.currentUser.photoURL);
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  ['sidebar-avatar', 'compose-avatar'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.replaceChildren();
    if (photo) {
      const img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      el.appendChild(img);
    } else {
      el.textContent = initials;
    }
  });
}

// ══════════════════ AUTH ══════════════════
const SOCIAL_REDIRECT_PROVIDER_KEY = 'zap_social_redirect_provider';
const DISCORD_LINK_REDIRECT_KEY = 'zap_discord_link_redirect';

async function handleRedirectResult() {
  let pendingProvider = sessionStorage.getItem(SOCIAL_REDIRECT_PROVIDER_KEY);
  let pendingDiscordLink = sessionStorage.getItem(DISCORD_LINK_REDIRECT_KEY) === '1';
  try {
    const r = await auth.getRedirectResult();
    sessionStorage.removeItem(SOCIAL_REDIRECT_PROVIDER_KEY);
    sessionStorage.removeItem(DISCORD_LINK_REDIRECT_KEY);
    if (r.user) {
      if (r.user.emailVerified && isDiscordAuthResult(r)) {
        try {
          await syncDiscordProfile(r.user, discordProfileFromResult(r));
        } catch (error) {
          console.error('Discord profile sync error:', error);
          showToast('Connecté, mais le profil Discord n’a pas pu être synchronisé.');
        }
      }
      if (r.user.email && r.user.emailVerified) await ensureUserProfile(r.user);
      if (pendingDiscordLink) showToast('Compte Discord lié à ZAP.');
      if (sessionStorage.getItem('zap_sensitive_reauth_redirect') === '1') {
        sessionStorage.removeItem('zap_sensitive_reauth_redirect');
        window.sensitiveReauthRedirectCompleted = true;
      }
    }
  } catch(e) {
    pendingProvider = sessionStorage.getItem(SOCIAL_REDIRECT_PROVIDER_KEY) || pendingProvider;
    pendingDiscordLink = sessionStorage.getItem(DISCORD_LINK_REDIRECT_KEY) === '1' || pendingDiscordLink;
    sessionStorage.removeItem(SOCIAL_REDIRECT_PROVIDER_KEY);
    sessionStorage.removeItem(DISCORD_LINK_REDIRECT_KEY);
    const errEl = document.getElementById('auth-error');
    if (errEl) {
      if (e.code === 'auth/multi-factor-auth-required') {
        try {
          await completeMfaSignIn(e);
          return;
        } catch (mfaError) {
          e = mfaError;
        }
      }
      errEl.textContent = e.code === 'auth/account-exists-with-different-credential'
        && pendingProvider === dp.providerId
        ? 'Un compte ZAP utilise déjà cette adresse. Connecte-toi avec ta méthode actuelle, puis lie Discord dans Paramètres > Sécurité et confiance.'
        : authErrorMessage(e);
      errEl.style.display = 'block';
    }
    if (pendingDiscordLink && e.code === 'auth/credential-already-in-use') {
      showToast('Ce compte Discord est déjà lié à un autre compte ZAP.');
    }
    console.error('Redirect result error:', e);
  }
}

const redirectResultPromise = handleRedirectResult();
let authStateGeneration = 0;
let onlineStatusInterval = null;
let banStatusUnsub = null;

function stopWatchingBanStatus() {
  if (!banStatusUnsub) return;
  banStatusUnsub();
  banStatusUnsub = null;
}

function showBannedAccountMessage(userData) {
  const expiry = getBanExpiryDate(userData);
  const errEl = document.getElementById('auth-error');
  errEl.textContent = expiry
    ? `Votre compte est suspendu jusqu’au ${expiry.toLocaleString('fr-FR')}.`
    : 'Votre compte a été banni définitivement.';
  errEl.style.display = 'block';
}

function setEmailVerificationStatus(message, isError = false) {
  const status = document.getElementById('email-verification-status');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
}

window.emailVerificationActionSettings = () => ({
  url: window.location.origin,
  handleCodeInApp: false
});

function showEmailVerificationRequired(user, message = '', retry = false) {
  const hasEmail = Boolean(user.email);
  authStateGeneration++;
  stopWatchingBanStatus();
  window.currentUser = user;
  document.getElementById('auth-screen').style.display = 'block';
  document.getElementById('app-screen').style.display = 'none';
  document.getElementById('auth-form-content').hidden = true;
  document.getElementById('email-verification-prompt').hidden = false;
  document.getElementById('email-verification-title').textContent = retry
    ? 'Impossible de charger le compte'
    : hasEmail ? 'Confirme ton adresse e-mail' : 'Adresse e-mail requise';
  document.getElementById('email-verification-instructions').textContent = retry
    ? 'Ton adresse est vérifiée, mais le compte n’a pas pu être chargé. Réessaie.'
    : hasEmail
      ? 'Un lien de vérification a été envoyé par e-mail. Vérifie aussi tes courriers indésirables.'
      : 'Ce compte ne fournit aucune adresse e-mail à vérifier. Connecte-toi avec un compte disposant d’une adresse vérifiable.';
  document.getElementById('email-verification-resend').hidden = retry || !hasEmail;
  document.getElementById('email-verification-check').hidden = !hasEmail;
  document.getElementById('email-verification-check').textContent = retry ? 'Réessayer' : 'J’ai vérifié mon adresse';
  document.getElementById('email-verification-address').textContent = user.email || 'aucune adresse disponible';
  setEmailVerificationStatus(message || (hasEmail
    ? 'Confirme cette adresse pour accéder à ton compte.'
    : 'Ce compte ne peut pas accéder à ZAP sans adresse e-mail vérifiable.'), !hasEmail);
  window.stopAfkScreen?.();
  if (onlineStatusInterval) {
    clearInterval(onlineStatusInterval);
    onlineStatusInterval = null;
  }
  if (maintenanceUnsub) {
    maintenanceUnsub();
    maintenanceUnsub = null;
  }
  if (feedUnsub) feedUnsub();
  stopNotifications();
}

function watchCurrentUserBan(user) {
  stopWatchingBanStatus();
  banStatusUnsub = db.collection('users').doc(user.uid).onSnapshot(snapshot => {
    if (!snapshot.exists || auth.currentUser?.uid !== user.uid) return;
    const userData = snapshot.data();
    window.currentUserData = userData;
    if (!isActiveBan(userData)) return;

    showBannedAccountMessage(userData);
    stopWatchingBanStatus();
    auth.signOut().catch(error => console.error('Banned account sign-out failed:', error));
  }, error => console.error('Account ban status loading error:', error));
}

window.requireEmailVerification = showEmailVerificationRequired;

window.resendSignupVerification = async () => {
  const user = auth.currentUser || window.currentUser;
  if (!user?.email) {
    setEmailVerificationStatus('Aucune adresse e-mail vérifiable n’est associée à ce compte.', true);
    return;
  }
  const button = document.getElementById('email-verification-resend');
  button.disabled = true;
  try {
    await user.reload();
    window.currentUser = auth.currentUser || user;
    if (window.currentUser.emailVerified) {
      setEmailVerificationStatus('Cette adresse est déjà vérifiée. Actualise la vérification pour continuer.');
      return;
    }
    await window.currentUser.sendEmailVerification(window.emailVerificationActionSettings());
    setEmailVerificationStatus(`Un nouveau lien a été envoyé à ${window.currentUser.email}. Vérifie aussi les spams.`);
  } catch (error) {
    console.error('Signup verification resend error:', error);
    setEmailVerificationStatus(authErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
};

window.checkSignupEmailVerification = async () => {
  const user = auth.currentUser || window.currentUser;
  if (!user) {
    setEmailVerificationStatus('Ta session a expiré. Reconnecte-toi puis réessaie.', true);
    return;
  }
  const button = document.getElementById('email-verification-check');
  button.disabled = true;
  setEmailVerificationStatus('Vérification en cours…');
  try {
    await user.reload();
    const refreshedUser = auth.currentUser || user;
    window.currentUser = refreshedUser;
    if (!refreshedUser.email || !refreshedUser.emailVerified) {
      setEmailVerificationStatus(refreshedUser.email
        ? 'L’adresse n’est pas encore vérifiée. Ouvre le lien reçu par e-mail puis réessaie.'
        : 'Aucune adresse e-mail n’est associée à ce compte. Connecte-toi avec un compte disposant d’une adresse vérifiable.', true);
      return;
    }
    await initializeAuthenticatedSession(refreshedUser);
  } catch (error) {
    console.error('Signup verification check error:', error);
    setEmailVerificationStatus(authErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
};

async function syncLastLoginInfo(user) {
  const tokenResult = await user.getIdTokenResult();
  const provider = tokenResult.claims.firebase?.sign_in_provider;
  if (typeof provider !== 'string' || !provider) {
    throw new Error('Firebase sign-in provider claim is unavailable.');
  }
  const authTime = tokenResult.claims.auth_time;
  if (!Number.isInteger(authTime) || authTime <= 0) {
    throw new Error('Firebase authentication time claim is unavailable.');
  }

  const userRef = db.collection('users').doc(user.uid);
  const userSnapshot = await userRef.get();
  if (!userSnapshot.exists) {
    throw new Error('User profile is missing while syncing the sign-in provider.');
  }
  const userData = userSnapshot.data();
  if (Number.isInteger(userData.lastLoginAt) && userData.lastLoginAt > authTime) return;
  if (userData.lastLoginProvider !== provider || userData.lastLoginAt !== authTime) {
    await userRef.update({ lastLoginProvider: provider, lastLoginAt: authTime });
  }
}

async function initializeAuthenticatedSession(user) {
  const generation = ++authStateGeneration;
  window.currentUser = user;
  await redirectResultPromise;
  if (generation !== authStateGeneration || auth.currentUser?.uid !== user.uid) return;
  try {
    await user.reload();
  } catch (error) {
    console.error('Email verification status loading error:', error);
    showEmailVerificationRequired(user, 'Impossible de vérifier l’adresse pour le moment. Réessaie quand la connexion sera rétablie.');
    return;
  }
  const activeUser = auth.currentUser || user;
  window.currentUser = activeUser;
  if (!activeUser.email || !activeUser.emailVerified) {
    showEmailVerificationRequired(activeUser);
    return;
  }
  try {
    await activeUser.getIdToken(true);
  } catch (error) {
    console.error('Verified account token refresh error:', error);
    showEmailVerificationRequired(activeUser, 'Impossible de confirmer la vérification. Vérifie ta connexion puis réessaie.', true);
    return;
  }
  if (generation !== authStateGeneration || auth.currentUser?.uid !== activeUser.uid) return;

  try {
    await ensureUserProfile(activeUser);
    try {
      await syncLastLoginInfo(activeUser);
    } catch (error) {
      console.error('Last login info sync error:', error);
      showToast('Les informations de dernière connexion n’ont pas pu être actualisées dans le panneau admin.');
    }
    await loadMyData();
  } catch (error) {
    console.error('Verified account initialization error:', error);
    showEmailVerificationRequired(activeUser, 'Adresse vérifiée, mais le compte n’a pas pu être chargé. Réessaie dans un instant.', true);
    return;
  }
  if (isActiveBan(window.currentUserData)) {
    const bannedUserData = window.currentUserData;
    await auth.signOut();
    showBannedAccountMessage(bannedUserData);
    return;
  }
  try {
    await loadCustomGrades();
    await loadPermissions();
  } catch (error) {
    console.error('Verified account permissions loading error:', error);
    showEmailVerificationRequired(activeUser, 'Le compte est chargé, mais ses permissions n’ont pas pu être vérifiées. Réessaie.', true);
    return;
  }
  watchMaintenanceMode();
  watchCurrentUserBan(activeUser);
  document.getElementById('email-verification-prompt').hidden = true;
  document.getElementById('auth-form-content').hidden = false;
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  if (window.sensitiveReauthRedirectCompleted) {
    window.sensitiveReauthRedirectCompleted = false;
    showToast('Connexion confirmée. Relance l’action de sécurité.');
  }
  checkUpdatePopup();
  updateSidebar();
  startNotifications();
  startFeed();
  loadStories();
  loadSuggestions();
  const adminNav = document.getElementById('nav-admin');
  const plusAdminLink = document.getElementById('plus-admin-link');
  if (adminNav) adminNav.style.display = _isModo ? 'flex' : 'none';
  if (plusAdminLink) plusAdminLink.style.display = _isModo ? 'flex' : 'none';
  const updateOnline = () => {
    if (window.currentUserData?.doNotDisturb) return;
    return db.collection('users').doc(activeUser.uid).update({ lastActive: fv.serverTimestamp() });
  };
  updateOnline();
  if (onlineStatusInterval) clearInterval(onlineStatusInterval);
  onlineStatusInterval = setInterval(updateOnline, 120000);
  window.showZapWrappedPopupOnce();
  if (typeof window.restoreCurrentRoute === 'function' && await window.restoreCurrentRoute()) return;
}

auth.onAuthStateChanged(async user => {
  if (user) {
    await initializeAuthenticatedSession(user);
  } else {
    authStateGeneration++;
    stopWatchingBanStatus();
    window.stopAfkScreen?.();
    window.currentUser = null;
    _isAdmin = false;
    _isModo  = false;
    window.adminPermissionState = { permissions: {} };
    window.isMaintenanceMode = null;
    if (maintenanceUnsub) {
      maintenanceUnsub();
      maintenanceUnsub = null;
    }
    document.getElementById('auth-screen').style.display = 'flex';
    document.getElementById('app-screen').style.display  = 'none';
document.getElementById('auth-form-content').hidden = false;
document.getElementById('email-verification-prompt').hidden = true;
if (onlineStatusInterval) {
  clearInterval(onlineStatusInterval);
  onlineStatusInterval = null;
}
if (feedUnsub) feedUnsub();
stopNotifications();
  }
});

window.switchTab = t => {
  document.querySelectorAll('.auth-tab').forEach((el,i) => el.classList.toggle('active', t==='login'?i===0:i===1));
  document.getElementById('login-form').style.display    = t==='login'?'block':'none';
  document.getElementById('register-form').style.display = t==='register'?'block':'none';
  document.querySelector('.auth-title').textContent = t === 'login' ? 'Bienvenue sur ZAP' : 'Créer ton compte';
  document.querySelector('.auth-description').textContent = t === 'login'
    ? 'Connecte-toi pour retrouver ta communauté.'
    : 'Rejoins la communauté ZAP et partage tes idées.';
  document.getElementById('auth-error').style.display    = 'none';
};

window.doLogin = async () => {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-password').value;
  const errEl = document.getElementById('auth-error');
  errEl.style.display = 'none';
  try { await auth.signInWithEmailAndPassword(email, pass); }
  catch(e) {
    if (e.code === 'auth/multi-factor-auth-required') {
      try { await completeMfaSignIn(e); }
      catch (mfaError) { errEl.textContent = authErrorMessage(mfaError); errEl.style.display = 'block'; }
      return;
    }
    errEl.textContent = authErr(e.code); errEl.style.display='block';
  }
};

async function completeMfaSignIn(error) {
  const resolver = error.resolver;
  if (!resolver) throw new Error('Résolveur de double authentification indisponible. Recharge la page puis réessaie.');
  const totpFactorId = firebase.auth.TotpMultiFactorGenerator?.FACTOR_ID;
  const hint = resolver.hints?.find(item => item.factorId === totpFactorId);
  if (!hint) throw new Error('La vérification par SMS n’est plus disponible. Contacte l’administrateur du site.');
  await showMfaPage('Saisis le code affiché dans ton application d’authentification.', async code => {
    const assertion = firebase.auth.TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code);
    await resolver.resolveSignIn(assertion);
  });
}

function showMfaPage(description, submitCode) {
  const screen = document.getElementById('mfa-screen');
  const form = document.getElementById('mfa-form');
  const input = document.getElementById('mfa-code');
  const descriptionEl = document.getElementById('mfa-description');
  const errorEl = document.getElementById('mfa-error');
  const cancel = document.getElementById('mfa-cancel');
  if (!screen || !form || !input || !descriptionEl || !errorEl || !cancel) throw new Error('Écran de double authentification indisponible.');
  descriptionEl.textContent = description;
  errorEl.textContent = '';
  errorEl.style.display = 'none';
  input.value = '';
  screen.classList.add('open');
  screen.setAttribute('aria-hidden', 'false');
  input.focus();

  return new Promise((resolve, reject) => {
    let busy = false;
    const close = () => {
      screen.classList.remove('open');
      screen.setAttribute('aria-hidden', 'true');
      form.onsubmit = null;
      cancel.onclick = null;
      input.value = '';
    };
    cancel.onclick = () => { close(); reject(new Error('Connexion 2FA annulée.')); };
    form.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      const code = input.value.trim();
      if (!/^\d{6}$/.test(code)) {
        errorEl.textContent = 'Saisis un code à 6 chiffres.';
        errorEl.style.display = 'block';
        input.focus();
        return;
      }
      busy = true;
      errorEl.style.display = 'none';
      try {
        await submitCode(code);
        close();
        resolve();
      } catch (submitError) {
        busy = false;
        errorEl.textContent = authErrorMessage(submitError);
        errorEl.style.display = 'block';
        input.select();
      }
    };
  });
}

window.sendPasswordReset = async () => {
  const email = document.getElementById('login-email').value.trim();
  if (!email) { showAuthError('Saisis ton adresse e-mail pour recevoir un lien de réinitialisation.'); return; }
  try { await auth.sendPasswordResetEmail(email); showAuthError('Un lien de réinitialisation a été envoyé si cette adresse possède un compte.', false); }
  catch (error) { showAuthError(authErr(error.code)); }
};

function showAuthError(message, isError = true) {
  const errorElement = document.getElementById('auth-error');
  if (!errorElement) return;
  errorElement.textContent = message;
  errorElement.style.display = 'block';
  errorElement.classList.toggle('auth-success', !isError);
}

function authErrorMessage(error) {
  return error?.code ? authErr(error.code) : (error?.message || 'La validation du code 2FA a échoué.');
}

function shouldRedirectSocialLogin() {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches;
  const launchedFromAndroidApp = document.referrer.startsWith('android-app://');
  const nativeContainer = window.Capacitor?.isNativePlatform?.() === true;
  return standalone || launchedFromAndroidApp || nativeContainer;
}

let socialSignInInProgress = false;

window.doSocialLogin = async (provider, providerName) => {
  const errEl = document.getElementById('auth-error');
  if (socialSignInInProgress) return;
  socialSignInInProgress = true;
  errEl.style.display = 'none';
  const buttons = [...document.querySelectorAll('#auth-screen .btn-google, #auth-screen .btn-social')];
  buttons.forEach(button => {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  });
  try {
    if (shouldRedirectSocialLogin()) {
      sessionStorage.setItem(SOCIAL_REDIRECT_PROVIDER_KEY, provider.providerId);
      await auth.signInWithRedirect(provider);
      return;
    }
    const result = await auth.signInWithPopup(provider);
    if (provider.providerId === dp.providerId && result.user.emailVerified) {
      try {
        await syncDiscordProfile(result.user, discordProfileFromResult(result));
      } catch (error) {
        console.error('Discord profile sync error:', error);
        showToast('Connecté, mais le profil Discord n’a pas pu être synchronisé.');
      }
    }
  } catch (e) {
    if (e.code === 'auth/multi-factor-auth-required') {
      try { await completeMfaSignIn(e); }
      catch (mfaError) { errEl.textContent = authErrorMessage(mfaError); errEl.style.display = 'block'; }
      return;
    }
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      try {
        sessionStorage.setItem(SOCIAL_REDIRECT_PROVIDER_KEY, provider.providerId);
        await auth.signInWithRedirect(provider);
        return;
      } catch (redirectError) {
        e = redirectError;
      }
    }
    errEl.textContent = e.code === 'auth/account-exists-with-different-credential'
      && provider.providerId === dp.providerId
      ? 'Un compte ZAP utilise déjà cette adresse. Connecte-toi avec ta méthode actuelle, puis lie Discord dans Paramètres > Sécurité et confiance.'
      : authErr(e.code);
    sessionStorage.removeItem(SOCIAL_REDIRECT_PROVIDER_KEY);
    errEl.style.display = 'block';
    console.error(`${providerName} sign-in error:`, e);
  } finally {
    socialSignInInProgress = false;
    buttons.forEach(button => {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    });
  }
};

window.doGoogleLogin = () => doSocialLogin(gp, 'Google');
window.doGithubLogin = () => doSocialLogin(ghp, 'GitHub');
window.doDiscordLogin = () => doSocialLogin(dp, 'Discord');

window.doRegister = async event => {
  event?.preventDefault();
  const name=document.getElementById('reg-name').value.trim();
  const handle=document.getElementById('reg-handle').value.trim().toLowerCase();
  const email=document.getElementById('reg-email').value.trim();
  const pass=document.getElementById('reg-password').value;
  const hasAcceptedTerms=document.getElementById('reg-auto').checked;
  const hasAgeConsent=document.getElementById('reg-age').checked;
  const errEl=document.getElementById('auth-error');
  errEl.style.display='none';
  if(!name||!handle||!email||!pass){errEl.textContent='Tous les champs sont requis.';errEl.style.display='block';return;}
  if(!hasAcceptedTerms||!hasAgeConsent){errEl.textContent='Tu dois accepter les CGU et confirmer la condition d’âge pour créer un compte.';errEl.style.display='block';return;}
  if(handle.length<3){errEl.textContent="Identifiant trop court (min 3 chars).";errEl.style.display='block';return;}
  if(handle.length>30||name.length>80){errEl.textContent='Le nom doit contenir au plus 80 caractères et l’identifiant au plus 30.';errEl.style.display='block';return;}
  try {
    const handleSnap=await db.collection('handles').doc(handle).get();
    if(handleSnap.exists){
      errEl.textContent="Cet identifiant est déjà pris.";
      errEl.style.display='block';
      return;
    }
    const cred=await auth.createUserWithEmailAndPassword(email,pass);
    await cred.user.updateProfile({displayName:name});
    await db.collection('pendingSignups').doc(cred.user.uid).set({
      displayName: name,
      handle,
      ageConsent: true,
      ageConsentAt: fv.serverTimestamp(),
      createdAt: fv.serverTimestamp()
    });
    await cred.user.sendEmailVerification(window.emailVerificationActionSettings());
    showEmailVerificationRequired(cred.user, `Un lien de vérification a été envoyé à ${email}. Vérifie aussi les spams.`);
  } catch(e) {
    if (auth.currentUser && auth.currentUser.email && !auth.currentUser.emailVerified) {
      showEmailVerificationRequired(auth.currentUser, `${authErrorMessage(e)} Tu peux réessayer avec « Renvoyer le lien ».`);
      return;
    }
    errEl.textContent=authErr(e.code);
    errEl.style.display='block';
  }
};

window.doLogout = async () => { _isAdmin=false; _isModo=false; window.stopAfkScreen?.(); if(feedUnsub)feedUnsub(); await auth.signOut(); };

function authErr(code) {
  return({'auth/invalid-email':'Email invalide.','auth/user-not-found':'Aucun compte trouvé.',
    'auth/wrong-password':'Mot de passe incorrect.','auth/email-already-in-use':'Email déjà utilisé.',
    'auth/weak-password':'Mot de passe trop court.','auth/popup-closed-by-user':'Connexion annulée.',
    'auth/invalid-credential':'Identifiants incorrects.',
    'auth/unauthorized-domain':`Le domaine ${window.location.hostname} n’est pas autorisé. Ajoute-le dans Firebase Console > Authentication > Paramètres > Domaines autorisés.`,
    'auth/operation-not-supported-in-this-environment':'Ouvre ZAP depuis son adresse HTTPS ou un serveur local, pas en ouvrant index.html directement.',
    'auth/popup-blocked':'La fenêtre de connexion a été bloquée. Autorise les fenêtres pop-up puis réessaie.',
    'auth/cancelled-popup-request':'Une autre connexion est déjà en cours.',
    'auth/network-request-failed':'Connexion réseau impossible. Vérifie ta connexion puis réessaie.',
    'auth/unauthorized-continue-uri':'Le domaine de vérification n’est pas autorisé dans Firebase Authentication.',
    'auth/operation-not-allowed':'Cette méthode de connexion est désactivée dans Firebase Authentication.',
    'auth/web-storage-unsupported':'Le navigateur bloque le stockage nécessaire à la connexion. Ouvre ZAP dans Safari ou Chrome plutôt que dans une fenêtre intégrée.',
    'auth/redirect-operation-pending':'Une redirection de connexion est déjà en cours. Attends son retour avant de réessayer.',
    'auth/auth-domain-config-required':'Le domaine de connexion Firebase est mal configuré. Vérifie le domaine authDomain et les domaines autorisés dans Firebase Console.',
    'auth/invalid-api-key':'La configuration Firebase de ZAP est invalide.',
    'auth/admin-restricted-operation':'Inscription par email désactivée dans la console Firebase.',
    'auth/account-exists-with-different-credential':'Un compte existe déjà avec une autre méthode de connexion.',
    'auth/credential-already-in-use':'Cette méthode de connexion est déjà utilisée par un autre compte.',
    'auth/invalid-verification-code':'Code de vérification incorrect.',
    'auth/code-expired':'Le code de vérification a expiré.',
    'auth/missing-phone-number':'Numéro de téléphone manquant.',
    'auth/quota-exceeded':'Trop de SMS demandés. Réessaie plus tard.',
    'auth/multi-factor-auth-required':'Un code de double authentification est requis.',
    'auth/too-many-requests':'Trop de tentatives. Réessaie plus tard.'}[code]||'Erreur : '+code);
}