// ══════════════════ PARAMETRES ══════════════════
let settingsDraft = null;
let pendingTotpSecret = null;

window.openSettings = () => {
  settingsDraft = {
    themeStyle: window.getSelectedTheme(),
    reducedMotion: localStorage.getItem('zap_reduced_motion') === '1',
    largeText: localStorage.getItem('zap_large_text') === '1',
    compactMode: localStorage.getItem('zap_compact_mode') === '1',
    confirmLiveExit: localStorage.getItem('zap_confirm_live_exit') !== '0',
    privateProfile: window.currentUserData?.privateProfile === true,
    doNotDisturb: window.currentUserData?.doNotDisturb === true,
    notificationPreferences: { follow: true, like: true, comment: true, message: true, live: true, ...(window.currentUserData?.notificationPreferences || {}) }
  };
  renderThemeChoices(settingsDraft.themeStyle);
  document.getElementById('settings-reduced-motion').checked = settingsDraft.reducedMotion;
  document.getElementById('settings-large-text').checked = settingsDraft.largeText;
  document.getElementById('settings-compact-mode').checked = settingsDraft.compactMode;
  document.getElementById('settings-confirm-live-exit').checked = settingsDraft.confirmLiveExit;
  document.getElementById('settings-private-profile').checked = settingsDraft.privateProfile;
  document.getElementById('settings-do-not-disturb').checked = settingsDraft.doNotDisturb;
  Object.entries(settingsDraft.notificationPreferences).forEach(([type, enabled]) => {
    const input = document.getElementById(`settings-notify-${type}`);
    if (input) input.checked = enabled !== false;
  });
  renderSecurityStatus();
  renderDiscordLinkStatus();
  document.getElementById('settings-modal').classList.add('open');
};

function renderDiscordLinkStatus() {
  const section = [...document.querySelectorAll('.settings-section')]
    .find(item => item.querySelector('.settings-section-title')?.textContent.trim() === 'Sécurité et confiance');
  if (!section) return;
  let status = document.getElementById('settings-discord-status');
  let button = document.getElementById('settings-discord-link');
  if (!status || !button) {
    const container = document.createElement('div');
    container.className = 'settings-inline-form';
    status = document.createElement('div');
    status.id = 'settings-discord-status';
    status.className = 'settings-account-email';
    status.setAttribute('role', 'status');
    button = document.createElement('button');
    button.id = 'settings-discord-link';
    button.type = 'button';
    button.className = 'settings-action';
    button.onclick = window.linkDiscordAccount;
    container.append(status, button);
    const email = section.querySelector('#settings-current-email');
    if (email) email.insertAdjacentElement('afterend', container);
    else section.appendChild(container);
  }
  const currentUser = auth.currentUser || window.currentUser;
  const linked = currentUser?.providerData?.some(provider => provider.providerId === dp.providerId);
  status.textContent = linked
    ? 'Compte Discord lié à ZAP.'
    : 'Lier Discord pour pouvoir aussi l’utiliser à la connexion.';
  button.disabled = Boolean(linked);
  button.innerHTML = linked
    ? '<i class="fas fa-circle-check"></i> Compte Discord lié'
    : '<i class="fab fa-discord"></i> Lier mon compte Discord';
}

window.linkDiscordAccount = async () => {
  const user = auth.currentUser || window.currentUser;
  if (!user) {
    showToast('Connecte-toi à ZAP avant de lier Discord.');
    return;
  }
  if (user.providerData?.some(provider => provider.providerId === dp.providerId)) {
    renderDiscordLinkStatus();
    return;
  }
  const button = document.getElementById('settings-discord-link');
  if (button) button.disabled = true;
  try {
    if (shouldRedirectSocialLogin()) {
      sessionStorage.setItem('zap_discord_link_redirect', '1');
      try {
        await user.linkWithRedirect(dp);
      } catch (error) {
        sessionStorage.removeItem('zap_discord_link_redirect');
        throw error;
      }
      return;
    }
    let result;
    try {
      result = await user.linkWithPopup(dp);
    } catch (error) {
      if (!['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error.code)) throw error;
      sessionStorage.setItem('zap_discord_link_redirect', '1');
      try {
        await user.linkWithRedirect(dp);
      } catch (redirectError) {
        sessionStorage.removeItem('zap_discord_link_redirect');
        throw redirectError;
      }
      return;
    }
    await syncDiscordProfile(result.user, discordProfileFromResult(result));
    renderDiscordLinkStatus();
    showToast('Compte Discord lié à ZAP.');
  } catch (error) {
    console.error('Discord account linking error:', error);
    const message = error.code === 'auth/credential-already-in-use'
      ? 'Ce compte Discord est déjà lié à un autre compte ZAP.'
      : error.code === 'auth/popup-closed-by-user'
        ? 'Liaison Discord annulée.'
        : 'Impossible de lier le compte Discord.';
    showToast(message);
  } finally {
    renderDiscordLinkStatus();
  }
};

window.previewSettings = () => {
  const selected = document.querySelector('input[name="settings-theme"]:checked');
  if (selected && typeof selectTheme === 'function') selectTheme(selected.value);
  applyComfortSettings(
    document.getElementById('settings-large-text').checked,
    document.getElementById('settings-compact-mode').checked,
    document.getElementById('settings-confirm-live-exit').checked
  );
  document.documentElement.dataset.privateProfile = document.getElementById('settings-private-profile').checked ? '1' : '0';
};

window.saveSettings = async () => {
  const selected = document.querySelector('input[name="settings-theme"]:checked');
  const themeStyle = selected?.value || 'default';
  const reducedMotion = document.getElementById('settings-reduced-motion').checked;
  const largeText = document.getElementById('settings-large-text').checked;
  const compactMode = document.getElementById('settings-compact-mode').checked;
  const confirmLiveExit = document.getElementById('settings-confirm-live-exit').checked;
  const privateProfile = document.getElementById('settings-private-profile').checked;
  const doNotDisturb = document.getElementById('settings-do-not-disturb').checked;
  const notificationPreferences = Object.fromEntries(['follow', 'like', 'comment', 'message', 'live'].map(type => [
    type,
    document.getElementById(`settings-notify-${type}`).checked
  ]));
  selectTheme(themeStyle);
  localStorage.setItem('zap_reduced_motion', reducedMotion ? '1' : '0');
  localStorage.setItem('zap_large_text', largeText ? '1' : '0');
  localStorage.setItem('zap_compact_mode', compactMode ? '1' : '0');
  localStorage.setItem('zap_confirm_live_exit', confirmLiveExit ? '1' : '0');
  document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  if (typeof updateThemeIcons === 'function') updateThemeIcons();
  applyComfortSettings(largeText, compactMode, confirmLiveExit);
  await db.collection('users').doc(window.currentUser.uid).update({
    privateProfile,
    doNotDisturb,
    notificationPreferences,
    lastActive: doNotDisturb ? fv.delete() : fv.serverTimestamp()
  });
  window.currentUserData = {
    ...(window.currentUserData || {}),
    privateProfile,
    doNotDisturb,
    notificationPreferences,
    lastActive: doNotDisturb ? null : new Date()
  };
  settingsDraft = { themeStyle, reducedMotion, largeText, compactMode, confirmLiveExit, privateProfile, doNotDisturb, notificationPreferences };
  if (typeof refreshNotificationBadges === 'function') refreshNotificationBadges();
  closeSettings();
  showToast('<i class="fas fa-check"></i> Paramètres enregistrés.');
};

window.closeSettings = () => {
  const modal = document.getElementById('settings-modal');
  if (!modal) return;
  window.cancelTwoFactorSetup();
  if (settingsDraft) {
    selectTheme(settingsDraft.themeStyle);
    document.documentElement.classList.toggle('reduced-motion', settingsDraft.reducedMotion);
    applyComfortSettings(settingsDraft.largeText, settingsDraft.compactMode, settingsDraft.confirmLiveExit);
    document.getElementById('settings-private-profile').checked = settingsDraft.privateProfile;
    document.getElementById('settings-do-not-disturb').checked = settingsDraft.doNotDisturb;
    Object.entries(settingsDraft.notificationPreferences).forEach(([type, enabled]) => {
      const input = document.getElementById(`settings-notify-${type}`);
      if (input) input.checked = enabled !== false;
    });
  }
  modal.classList.remove('open');
  settingsDraft = null;
};

function renderThemeChoices(current) {
  const list = document.getElementById('theme-choice-list');
  if (!list || typeof THEMES === 'undefined') return;
  const owned = window.currentUserData?.ownedThemes || [];
  list.innerHTML = Object.entries(THEMES).map(([id, theme]) => {
    const available = window.canUseTheme(id, owned);
    const unavailableLabel = 'À acheter dans la boutique';
    return `<label class="theme-choice ${current === id ? 'active' : ''} ${available ? '' : 'locked'}"><input type="radio" name="settings-theme" value="${id}" ${current === id ? 'checked' : ''} ${available ? '' : 'disabled'} onchange="previewSettings()"><span class="theme-choice-swatch theme-swatch-${id}"></span><span><strong>${theme.label}</strong><small>${available ? 'Disponible' : unavailableLabel}</small></span></label>`;
  }).join('');
}

function applyComfortSettings(largeText, compactMode, confirmLiveExit) {
  document.documentElement.classList.toggle('large-text', Boolean(largeText));
  document.documentElement.classList.toggle('compact-mode', Boolean(compactMode));
  document.documentElement.dataset.confirmLiveExit = confirmLiveExit ? '1' : '0';
}

function renderSecurityStatus() {
  const status = document.getElementById('security-status');
  const user = window.currentUser;
  if (!status || !user) return;
  const email = user.emailVerified ? '<span class="security-ok"><i class="fas fa-circle-check"></i> E-mail vérifié</span>' : '<span class="security-warning"><i class="fas fa-circle-exclamation"></i> E-mail non vérifié</span>';
  const factors = user.multiFactor?.enrolledFactors?.length || 0;
  const providerLabels = {
    password: 'E-mail et mot de passe',
    'google.com': 'Google',
    'github.com': 'GitHub',
    'oidc.discord': 'Discord',
    phone: 'Téléphone',
    'facebook.com': 'Facebook',
    'apple.com': 'Apple',
    'twitter.com': 'X',
    'microsoft.com': 'Microsoft'
  };
  const methods = [...new Set((user.providerData || [])
    .map(provider => providerLabels[provider.providerId] || 'Autre'))];
  const connectionMethods = `<span><i class="fas fa-key"></i> Méthode${methods.length > 1 ? 's' : ''} de connexion : ${methods.length ? methods.map(escH).join(', ') : 'Inconnue'}</span>`;
  const twoFactorStatus = factors
    ? '<span class="security-ok"><i class="fas fa-shield-halved"></i> Double authentification active</span>'
    : '';
  status.innerHTML = `${email}${connectionMethods}${twoFactorStatus}`;
  const currentEmail = document.getElementById('settings-current-email');
  if (currentEmail) currentEmail.textContent = user.email || 'Compte lié à un fournisseur externe';
  const twoFactorButton = document.getElementById('two-factor-button');
  if (twoFactorButton) {
    const totpAvailable = Boolean(firebase.auth.TotpMultiFactorGenerator);
    twoFactorButton.hidden = false;
    twoFactorButton.disabled = !factors && !totpAvailable;
    twoFactorButton.innerHTML = factors
      ? '<i class="fas fa-shield-halved"></i> Désactiver la double authentification'
      : '<i class="fas fa-shield-halved"></i> Activer la double authentification';
    twoFactorButton.title = !user.emailVerified && !factors
      ? 'Vérifie ton adresse e-mail avant d’activer la double authentification.'
      : '';
  }
}

async function redirectForSensitiveReauthentication(user, provider) {
  const marker = 'zap_sensitive_reauth_redirect';
  sessionStorage.setItem(marker, '1');
  try {
    await user.reauthenticateWithRedirect(provider);
  } catch (error) {
    sessionStorage.removeItem(marker);
    throw error;
  }
  return false;
}

async function reauthenticateForSensitiveAction() {
  const user = window.currentUser;
  if (!user) return false;
  const provider = user.providerData?.find(item => item.providerId === 'password');
  try {
    if (provider && user.email) {
      const password = prompt('Confirme ton mot de passe actuel :');
      if (!password) return false;
      await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, password));
      return true;
    }
    const providerInfo = user.providerData?.find(item => ['google.com', 'github.com'].includes(item.providerId));
    if (providerInfo) {
      const authProvider = providerInfo.providerId === 'google.com' ? new firebase.auth.GoogleAuthProvider() : new firebase.auth.GithubAuthProvider();
      if (typeof shouldRedirectSocialLogin === 'function' && shouldRedirectSocialLogin()) {
        return await redirectForSensitiveReauthentication(user, authProvider);
      }
      try {
        await user.reauthenticateWithPopup(authProvider);
      } catch (error) {
        if (!['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error.code)) throw error;
        return await redirectForSensitiveReauthentication(user, authProvider);
      }
      return true;
    }
    showToast('Reconnecte-toi avec ton fournisseur de connexion avant cette action.');
    return false;
  } catch (error) {
    showToast(error.code === 'auth/popup-closed-by-user' ? 'Réauthentification annulée.' : error.code === 'auth/requires-recent-login' ? 'Réauthentification requise. Réessaie.' : 'Réauthentification impossible.');
    return false;
  }
}

window.changePassword = async () => {
  const user = window.currentUser;
  const password = document.getElementById('settings-new-password')?.value || '';
  const confirmation = document.getElementById('settings-confirm-password')?.value || '';
  if (!user || password.length < 6) { showToast('Le nouveau mot de passe doit contenir au moins 6 caractères.'); return; }
  if (password !== confirmation) { showToast('Les deux mots de passe ne correspondent pas.'); return; }
  if (!await reauthenticateForSensitiveAction()) return;
  try {
    await user.updatePassword(password);
    document.getElementById('settings-new-password').value = '';
    document.getElementById('settings-confirm-password').value = '';
    showToast('<i class="fas fa-lock"></i> Mot de passe modifié.');
  } catch (error) { showToast(error.code === 'auth/weak-password' ? 'Mot de passe trop court.' : 'Modification du mot de passe impossible.'); }
};

window.changeEmail = async () => {
  const user = window.currentUser;
  const email = document.getElementById('settings-new-email')?.value.trim().toLowerCase() || '';
  if (!user || !email) { showToast('Saisis une nouvelle adresse e-mail.'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Adresse e-mail invalide.'); return; }
  if (email === user.email?.toLowerCase()) { showToast('Cette adresse est déjà utilisée.'); return; }
  if (!await reauthenticateForSensitiveAction()) return;
  const verificationActions = [
    document.getElementById('email-verification-resend'),
    document.getElementById('email-verification-check')
  ];
  let emailUpdated = false;
  try {
    await user.updateEmail(email);
    emailUpdated = true;
    window.currentUser = auth.currentUser || user;
    document.getElementById('settings-new-email').value = '';
    closeSettings();
    window.requireEmailVerification(window.currentUser, 'Confirme ta nouvelle adresse e-mail pour continuer.');
    verificationActions.forEach(button => { button.disabled = true; });
    await user.getIdToken(true);
    await user.reload();
    window.currentUser = auth.currentUser || user;
    if (!window.currentUser.email || !window.currentUser.emailVerified) {
      await window.currentUser.sendEmailVerification(window.emailVerificationActionSettings());
      return;
    }
    await window.checkSignupEmailVerification();
  } catch (error) {
    const message = error.code === 'auth/email-already-in-use' ? 'Cette adresse e-mail est déjà utilisée.' : error.code === 'auth/invalid-email' ? 'Adresse e-mail invalide.' : 'Modification de l’adresse e-mail impossible.';
    if (emailUpdated) {
      window.requireEmailVerification(auth.currentUser || user, `${message} Le compte reste bloqué jusqu’à la vérification.`);
      return;
    }
    showToast(message);
  } finally {
    if (emailUpdated) verificationActions.forEach(button => { button.disabled = false; });
  }
};

window.sendVerificationEmail = async () => {
  const user = auth.currentUser || window.currentUser;
  if (!user) return;
  try {
    await user.reload();
    window.currentUser = auth.currentUser;
    if (user.emailVerified) { renderSecurityStatus(); showToast('Cette adresse e-mail est déjà vérifiée.'); return; }
    if (!user.email) { showToast('Aucune adresse e-mail vérifiable n’est associée à ce compte.'); return; }
    await user.sendEmailVerification(window.emailVerificationActionSettings());
    showToast(`<i class="fas fa-envelope-circle-check"></i> E-mail envoyé à ${user.email}. Vérifie aussi les spams.`);
  } catch (error) {
    const message = error.code === 'auth/too-many-requests' ? 'Trop de demandes. Attends quelques minutes avant de réessayer.' : error.code === 'auth/network-request-failed' ? 'Connexion réseau impossible. Vérifie ta connexion puis réessaie.' : error.code === 'auth/unauthorized-continue-uri' ? 'Le domaine de redirection n’est pas autorisé dans Firebase Authentication.' : error.code === 'auth/user-token-expired' ? 'Ta session a expiré. Déconnecte-toi puis reconnecte-toi.' : `Envoi impossible (${error.code || error.message || 'erreur inconnue'}).`;
    showToast(message);
    console.error('Verification email error:', error);
  }
};

function twoFactorErrorMessage(error) {
  const messages = {
    'auth/operation-not-allowed': 'Active la double authentification TOTP dans Firebase Authentication with Identity Platform.',
    'auth/unsupported-first-factor': 'Cette méthode de connexion ne permet pas la double authentification.',
    'auth/second-factor-already-in-use': 'Cette application d’authentification est déjà associée au compte.',
    'auth/maximum-second-factor-count-exceeded': 'Le nombre maximum de méthodes de double authentification est atteint.',
    'auth/invalid-verification-code': 'Code incorrect ou expiré. Vérifie l’heure de ton appareil et réessaie.',
    'auth/requires-recent-login': 'Reconnecte-toi puis réessaie.'
  };
  return messages[error?.code] || `Impossible de configurer la double authentification${error?.code ? ` (${error.code})` : ''}.`;
}

window.cancelTwoFactorSetup = () => {
  pendingTotpSecret = null;
  const setup = document.getElementById('two-factor-setup');
  const secretInput = document.getElementById('two-factor-secret');
  const codeInput = document.getElementById('two-factor-enroll-code');
  const error = document.getElementById('two-factor-error');
  if (setup) setup.hidden = true;
  if (secretInput) secretInput.value = '';
  if (codeInput) codeInput.value = '';
  if (error) error.textContent = '';
};

window.copyTwoFactorSecret = async () => {
  const secretInput = document.getElementById('two-factor-secret');
  if (!pendingTotpSecret || !secretInput) return;
  if (!navigator.clipboard?.writeText) {
    secretInput.select();
    showToast('Sélectionne puis copie la clé manuellement.');
    return;
  }
  try {
    await navigator.clipboard.writeText(pendingTotpSecret.secretKey);
    showToast('Clé secrète copiée.');
  } catch (error) {
    console.error('TOTP secret copy error:', error);
    showToast('Copie impossible. Sélectionne la clé pour la copier manuellement.');
  }
};

window.setupTwoFactor = async () => {
  const user = window.currentUser;
  if (!user?.multiFactor) {
    showToast('Double authentification indisponible pour ce compte.');
    return;
  }
  if (user.multiFactor.enrolledFactors?.length) {
    if (!confirm('Désactiver la double authentification sur ce compte ?')) return;
    try {
      await user.multiFactor.unenroll(user.multiFactor.enrolledFactors[0]);
      await user.reload();
      window.currentUser = auth.currentUser;
      renderSecurityStatus();
      showToast('Double authentification désactivée.');
    } catch (error) {
      console.error('TOTP unenrollment error:', error);
      showToast(twoFactorErrorMessage(error));
    }
    return;
  }
  if (!user.emailVerified) {
    showToast('Vérifie d’abord ton adresse e-mail pour activer la double authentification.');
    return;
  }
  const totp = firebase.auth.TotpMultiFactorGenerator;
  if (!totp) {
    showToast('La configuration TOTP n’est pas disponible dans cette version de Firebase.');
    return;
  }
  if (!await reauthenticateForSensitiveAction()) return;
  const button = document.getElementById('two-factor-button');
  const setup = document.getElementById('two-factor-setup');
  const error = document.getElementById('two-factor-error');
  if (button) button.disabled = true;
  try {
    const session = await user.multiFactor.getSession();
    pendingTotpSecret = await totp.generateSecret(session);
    document.getElementById('two-factor-secret').value = pendingTotpSecret.secretKey;
    error.textContent = '';
    setup.hidden = false;
    document.getElementById('two-factor-enroll-code').focus();
  } catch (error) {
    console.error('TOTP setup error:', error);
    showToast(twoFactorErrorMessage(error));
  } finally {
    if (button) button.disabled = false;
  }
};

window.confirmTwoFactorEnrollment = async event => {
  event.preventDefault();
  const user = window.currentUser;
  const codeInput = document.getElementById('two-factor-enroll-code');
  const error = document.getElementById('two-factor-error');
  const submit = document.getElementById('two-factor-confirm');
  const code = codeInput?.value.trim() || '';
  if (!user?.multiFactor || !pendingTotpSecret || !error || !submit) {
    showToast('La configuration a expiré. Recommence l’activation.');
    window.cancelTwoFactorSetup();
    return;
  }
  if (!/^\d{6}$/.test(code)) {
    error.textContent = 'Saisis le code à 6 chiffres de ton application.';
    codeInput?.focus();
    return;
  }
  submit.disabled = true;
  error.textContent = '';
  try {
    const assertion = firebase.auth.TotpMultiFactorGenerator.assertionForEnrollment(pendingTotpSecret, code);
    await user.multiFactor.enroll(assertion, 'ZAP - Application d’authentification');
    await user.reload();
    window.currentUser = auth.currentUser;
    window.cancelTwoFactorSetup();
    renderSecurityStatus();
    showToast('<i class="fas fa-shield-halved"></i> Double authentification activée.');
  } catch (enrollmentError) {
    console.error('TOTP enrollment error:', enrollmentError);
    error.textContent = twoFactorErrorMessage(enrollmentError);
  } finally {
    submit.disabled = false;
  }
};

window.exportMyData = async () => {
  const user = window.currentUser;
  if (!user) return;
  try {
    const profile = window.currentUserData || {};
    const [posts, creator] = await Promise.all([
      db.collection('posts').where('authorId', '==', user.uid).get(),
      db.collection('creatorProfiles').doc(user.uid).get()
    ]);
    const data = { exportedAt: new Date().toISOString(), profile, posts: posts.docs.map(doc => ({ id: doc.id, ...doc.data() })), creatorProfile: creator.exists ? creator.data() : null };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'zap-mes-donnees.json';
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('<i class="fas fa-download"></i> Export de tes données téléchargé.');
  } catch (error) { showToast('Export impossible pour le moment.'); }
};

window.resetLocalSettings = () => {
  ['zap_theme', 'zap_theme_style', 'zap_reduced_motion', 'zap_large_text', 'zap_compact_mode', 'zap_confirm_live_exit'].forEach(key => localStorage.removeItem(key));
  selectTheme('default');
  document.documentElement.classList.remove('reduced-motion');
  applyComfortSettings(false, false, true);
  renderThemeChoices('default');
  document.getElementById('settings-reduced-motion').checked = false;
  document.getElementById('settings-large-text').checked = false;
  document.getElementById('settings-compact-mode').checked = false;
  document.getElementById('settings-confirm-live-exit').checked = true;
  document.getElementById('settings-private-profile').checked = false;
  if (window.currentUser) {
    db.collection('users').doc(window.currentUser.uid).update({ privateProfile: false });
    window.currentUserData = { ...(window.currentUserData || {}), privateProfile: false };
  }
  renderSecurityStatus();
  showToast('<i class="fas fa-rotate-left"></i> Préférences réinitialisées.');
};
window.deleteAccount = async () => {
  const confirmation = prompt('Cette action est définitive. Écris SUPPRIMER pour confirmer la suppression de ton compte.');
  if (confirmation !== 'SUPPRIMER') {
    if (confirmation !== null) showToast('Confirmation incorrecte.');
    return;
  }
  const user = window.currentUser;
  if (!user) return;
  try {
    const userRef = db.collection('users').doc(user.uid);
    const creatorRef = db.collection('creatorProfiles').doc(user.uid);
    await userRef.delete();
    await creatorRef.delete().catch(() => {});
    await user.delete();
    localStorage.removeItem('zap_theme');
    localStorage.removeItem('zap_theme_style');
    localStorage.removeItem('zap_reduced_motion');
    showToast('Compte supprimé.');
  } catch (error) {
    if (error.code === 'auth/requires-recent-login') {
      showToast('Pour supprimer ton compte, reconnecte-toi puis réessaie.');
    } else {
      console.error('Account deletion error:', error);
      showToast('Impossible de supprimer le compte.');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.toggle('reduced-motion', localStorage.getItem('zap_reduced_motion') === '1');
  applyComfortSettings(localStorage.getItem('zap_large_text') === '1', localStorage.getItem('zap_compact_mode') === '1', localStorage.getItem('zap_confirm_live_exit') !== '0');
});
