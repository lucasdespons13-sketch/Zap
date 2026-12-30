(() => {
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

  const routes = [
    { path: '/', action: 'showFeed', nav: 'nav-feed' },
    { path: '/profile', action: 'showMyProfile', nav: 'nav-profile', syncBefore: false, title: 'Profil', description: 'Consulte et modifie ton profil ZAP.' },
    { path: '/search', action: 'showSearch', nav: 'nav-search', title: 'Recherche', description: 'Recherche des membres et des publications sur ZAP.' },
    { path: '/notifications', action: 'showNotifications', nav: 'nav-notifications', title: 'Notifications', description: 'Retrouve tes notifications ZAP.' },
    { path: '/messages', action: 'showMessages', nav: 'nav-messages', title: 'Messages', description: 'Échange avec tes contacts sur ZAP.' },
    { path: '/plus', action: 'showPlus', syncBefore: false, hideViews: false },
    { path: '/ia', action: 'showIA', nav: 'nav-plus', title: 'Assistant IA', description: 'Pose tes questions à l’assistant IA de ZAP.' },
    { path: '/community', action: 'showCommunityHub', nav: 'nav-community', title: 'Communauté', description: 'Découvre les créateurs ZAP et leurs contenus exclusifs.' },
    { path: '/games', action: 'showJeu', nav: 'nav-games', title: 'Jeux ZAP', description: 'Joue à ZAP Rush, Paires ZAP et Réflexe éclair.' },
    { path: '/afk', action: 'showAfk', nav: 'nav-plus', title: 'Écran AFK', description: 'Gagne un éclair par minute sur l’écran AFK ZAP.' },
    { path: '/video', action: 'showVideos', nav: 'nav-videos', title: 'Vidéos', description: 'Découvre les vidéos de la communauté ZAP.' },
    { path: '/video/stats', action: 'showCreatorStats', nav: 'nav-videos', title: 'Statistiques Zappeur', description: 'Consulte les performances de tes Shorts sur ZAP.' },
    { path: '/live', action: 'showLive', nav: 'nav-live', title: 'ZAP Live', description: 'Regarde et lance des diffusions en direct avec ta communauté.' },
    { path: '/clans', action: 'showClans', nav: 'nav-clans', title: 'Clans', description: 'Rejoins un clan et retrouve ta communauté sur ZAP.' },
    { path: '/collaborations', action: 'showCollaborations', nav: 'nav-collaborations', title: 'Collaborations', description: 'Découvre les partenaires et projets de ZAP.' },
    { path: '/shop', action: 'showBoutique', nav: 'nav-boutique', title: 'Boutique', description: 'Découvre la boutique ZAP et ses récompenses.' },
    { path: '/success', action: 'showSucces', nav: 'nav-succes', title: 'Succès', description: 'Retrouve tes succès et récompenses ZAP.' },
    { path: '/redeem', action: 'showRedeem', title: 'Codes cadeaux', description: 'Utilise ton code cadeau pour récupérer ta récompense sur ZAP.' },
    { path: '/ads', action: 'showAdProposal', nav: 'nav-ads', title: 'Proposer une publicité', description: 'Présente ton projet à la communauté ZAP.' },
    { path: '/edit', action: 'showEditView', title: 'Modifier le profil', description: 'Modifie les informations de ton profil ZAP.' },
    { path: '/admin', action: 'openAdminPanel', nav: 'nav-admin', hideViews: false, title: 'Administration', description: 'Panel d’administration de ZAP.' }
  ];
  const routeByPath = new Map(routes.map(route => [route.path, route]));
  routeByPath.set('/videos', routeByPath.get('/video'));
  let restoring = false;

  function getProfileHandle(path) {
    const match = path.match(/^\/@([^/]+)$/);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return null;
    }
  }

  routes.forEach(route => {
    const original = window[route.action];
    if (typeof original !== 'function') return;
    window[route.action] = function () {
      if (!restoring && route.syncBefore !== false && window.location.pathname !== route.path) {
        window.history.pushState({ zapRoute: true }, '', route.path);
      }
      if (!restoring && route.action === 'showFeed' && new URLSearchParams(window.location.search).has('post')) {
        window.history.replaceState(null, '', '/');
      }
      if (route.nav && typeof window.setNavActive === 'function') window.setNavActive(route.nav);
      if (route.title && typeof window.updateMetaTags === 'function') {
        window.updateMetaTags(route.title, route.description);
      }
      if (route.hideViews !== false && typeof window.hideAllViews === 'function') {
        window.hideAllViews();
      }
      return original.apply(this, arguments);
    };
  });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target && link.target !== '_self' || link.hasAttribute('download')) return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const route = routeByPath.get(path);
    const isProfile = getProfileHandle(path) !== null;
    if (!route && !isProfile) return;

    event.preventDefault();
    if (path === '/' && url.searchParams.has('post')) {
      window.history.pushState({ zapRoute: true }, '', `${path}${url.search}${url.hash}`);
      window.restoreCurrentRoute();
      return;
    }
    window.closeSharedPost?.(false);
    if (route) {
      window[route.action]?.();
      return;
    }

    window.history.pushState({ zapRoute: true }, '', `${path}${url.search}${url.hash}`);
    window.restoreCurrentRoute();
  });

  window.restoreCurrentRoute = async () => {
    if (!window.currentUser) return false;
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const postId = path === '/' ? new URLSearchParams(window.location.search).get('post') : null;
    const route = routeByPath.get(path);
    if (!postId) window.closeSharedPost?.(false);
    restoring = true;
    try {
      if (postId && typeof window.showSharedPost === 'function') {
        await window.showSharedPost(postId);
        return true;
      }
      if (route) {
        if (route.nav && typeof window.setNavActive === 'function') window.setNavActive(route.nav);
        await window[route.action]?.();
        return true;
      }
      const profileHandle = getProfileHandle(path);
      if (profileHandle !== null) {
        const snap = await db.collection('users').where('handle', '==', profileHandle).limit(1).get();
        if (!snap.empty) {
          await window.showProfile(snap.docs[0].id);
          return true;
        }
      }
      return false;
    } finally {
      restoring = false;
    }
  };

  window.addEventListener('popstate', () => {
    if (window.currentUser) window.restoreCurrentRoute();
  });
})();
