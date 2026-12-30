(function enforceSingleAppView() {
    const viewIds = ['feed-col', 'profile-view', 'edit-view', 'search-view', 'jeu-view', 'succes-view', 'boutique-view', 'redeem-view', 'clans-view', 'collaborations-view', 'ad-proposal-view', 'videos-view', 'creator-stats-view', 'messages-view', 'notifications-view', 'live-view', 'community-view'];
    const original = {};

    function hideGameView() {
      const gameView = document.getElementById('jeu-view');
      if (typeof window.cancelActiveGame === 'function') window.cancelActiveGame();
      if (gameView) gameView.style.display = 'none';
      document.body.classList.remove('games-active');
    }

    function markGameViewActive() {
      document.body.classList.add('games-active');
    }

    ['showFeed', 'showMyProfile', 'showSearch', 'showSucces', 'showBoutique', 'showRedeem', 'showClans', 'showCollaborations', 'showVideos', 'showCreatorStats', 'showMessages', 'showNotifications', 'showLive', 'showAfk', 'showIA', 'openAdminPanel'].forEach((name) => {
      if (typeof window[name] !== 'function') return;
      original[name] = window[name];
      window[name] = function () {
        hideGameView();
        return original[name].apply(this, arguments);
      };
    });

    if (typeof window.showJeu === 'function') {
      original.showJeu = window.showJeu;
      window.showJeu = function () {
        hideGameView();
        markGameViewActive();
        return original.showJeu.apply(this, arguments);
      };
    }
  })();