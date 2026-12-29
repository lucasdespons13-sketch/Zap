(() => {
  const consentKey = 'zap_site_analytics_consent';
  let analyticsAuth = null;
  let analyticsDb = null;
  let authReady = null;
  let visitPromise = null;

  function initializeAnalyticsAuth() {
    if (analyticsAuth) return;
    const app = firebase.apps.find(firebaseApp => firebaseApp.name === 'zap-analytics')
      || firebase.initializeApp(firebaseConfig, 'zap-analytics');
    analyticsAuth = app.auth();
    analyticsDb = app.firestore();
    authReady = new Promise(resolve => {
      let unsubscribe = () => {};
      unsubscribe = analyticsAuth.onAuthStateChanged(user => {
        unsubscribe();
        resolve(user);
      });
    });
  }

  function showConsentBanner() {
    const banner = document.getElementById('site-analytics-consent');
    if (banner) banner.hidden = false;
  }

  function hideConsentBanner() {
    const banner = document.getElementById('site-analytics-consent');
    if (banner) banner.hidden = true;
  }

  function getEstimatedRegion() {
    const timeZoneArea = Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/')[0];
    return ({
      Africa: 'Africa',
      America: 'Americas',
      Asia: 'Asia',
      Europe: 'Europe',
      Australia: 'Oceania',
      Pacific: 'Oceania',
      Indian: 'Asia'
    })[timeZoneArea] || 'Unknown';
  }

  async function recordVisit() {
    if (visitPromise) return visitPromise;
    visitPromise = (async () => {
      initializeAnalyticsAuth();
      await analyticsAuth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      await authReady;
      const user = analyticsAuth.currentUser || (await analyticsAuth.signInAnonymously()).user;
      const dayKey = new Date().toISOString().slice(0, 10);
      const visitRef = analyticsDb.collection('siteAnalyticsVisits').doc(`${user.uid}_${dayKey}`);
      const expiresAt = new Date(Date.now() + 120 * 24 * 60 * 60 * 1000);
      await analyticsDb.runTransaction(async transaction => {
        const existing = await transaction.get(visitRef);
        if (existing.exists) return;
        transaction.set(visitRef, {
          ownerId: user.uid,
          region: getEstimatedRegion(),
          dayKey,
          visitedAt: firebase.firestore.FieldValue.serverTimestamp(),
          expiresAt: firebase.firestore.Timestamp.fromDate(expiresAt)
        });
      });
    })();

    try {
      await visitPromise;
    } finally {
      visitPromise = null;
    }
  }

  async function eraseCurrentSessionVisits() {
    if (!analyticsAuth) return;
    const user = analyticsAuth.currentUser;
    if (!user) return;
    const snapshot = await analyticsDb.collection('siteAnalyticsVisits')
      .where('ownerId', '==', user.uid)
      .get();
    for (let offset = 0; offset < snapshot.docs.length; offset += 400) {
      const batch = analyticsDb.batch();
      snapshot.docs.slice(offset, offset + 400).forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }
    await user.delete();
  }

  window.chooseSiteAnalyticsConsent = async accepted => {
    const wasAccepted = localStorage.getItem(consentKey) === 'accepted';
    localStorage.setItem(consentKey, accepted ? 'accepted' : 'refused');
    hideConsentBanner();
    if (accepted) {
      try {
        await recordVisit();
      } catch (error) {
        console.error('Site analytics visit recording error:', error);
      }
      return;
    }

    if (!wasAccepted) return;
    try {
      if (visitPromise) {
        try {
          await visitPromise;
        } catch (error) {
          console.error('Pending site analytics request before consent withdrawal failed:', error);
        }
      }
      await eraseCurrentSessionVisits();
    } catch (error) {
      console.error('Site analytics consent withdrawal cleanup error:', error);
      window.showToast?.('Le suivi est désactivé, mais la suppression des données existantes n’a pas pu être confirmée.');
    } finally {
      if (analyticsAuth) {
        try {
          await analyticsAuth.signOut();
        } catch (error) {
          console.error('Anonymous analytics sign-out error:', error);
        }
      }
    }
  };

  window.manageSiteAnalyticsConsent = () => {
    window.closeSettings?.();
    showConsentBanner();
  };

  const manageRequested = new URLSearchParams(location.search).has('privacy-settings');
  if (manageRequested) {
    const url = new URL(location.href);
    url.searchParams.delete('privacy-settings');
    history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }
  const storedConsent = localStorage.getItem(consentKey);
  if (manageRequested || !storedConsent) {
    showConsentBanner();
  } else if (storedConsent === 'accepted') {
    recordVisit().catch(error => {
      console.error('Site analytics visit recording error:', error);
    });
  }
})();
