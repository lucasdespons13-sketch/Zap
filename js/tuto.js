  const zapTutorialSteps = [
    { icon: 'fa-house', kicker: '1 · Accueil', title: 'Ton fil ZAP', description: 'Découvre les publications de la communauté et partage tes idées avec le bouton de création. Tu peux publier un texte, une photo, une vidéo, un audio ou un sondage.' },
    { icon: 'fa-circle-play', kicker: '2 · Stories et vidéos', title: 'Découvre les formats', description: 'Parcours les stories depuis l’accueil et retrouve les vidéos courtes dans la section Vidéos. Tu peux aussi publier tes propres contenus.' },
    { icon: 'fa-user', kicker: '3 · Profil', title: 'Personnalise ton espace', description: 'Ajoute une photo, une bannière et une bio, puis retrouve tes publications, tes favoris et ta galerie sur ton profil.' },
    { icon: 'fa-magnifying-glass', kicker: '4 · Recherche', title: 'Trouve ta communauté', description: 'Recherche des comptes et explore les profils pour trouver les personnes et les contenus qui t’intéressent.' },
    { icon: 'fa-envelope', kicker: '5 · Messages', title: 'Échange en privé', description: 'Retrouve tes conversations dans Messages et garde un œil sur les notifications pour suivre l’activité de ton compte.' },
    { icon: 'fa-gamepad', kicker: '6 · Jeux ZAP', title: 'Choisis ton mini-jeu', description: 'Lance ZAP Rush, retrouve les paires de Paires ZAP ou teste tes réflexes dans Réflexe éclair depuis le menu Plus.' },
    { icon: 'fa-trophy', kicker: '7 · Succès', title: 'Suis ta progression', description: 'Retrouve tes succès dans leur page dédiée et débloque des récompenses en réalisant différentes actions.' },
    { icon: 'fa-cart-shopping', kicker: '8 · Boutique', title: 'Profite de tes éclairs', description: 'Utilise tes éclairs dans la page Boutique pour acheter des avantages VIP et débloquer des thèmes.' },
    { icon: 'fa-ticket', kicker: '9 · Codes cadeaux', title: 'Récupère tes récompenses', description: 'Tu as reçu un code ? Ouvre la boutique et sélectionne Codes cadeaux, ou rends-toi directement sur /redeem. Chaque code est utilisable une fois sur ton compte.' },
    { icon: 'fa-users', kicker: '10 · Communauté', title: 'Participe à la vie de ZAP', description: 'Rejoins des clans, échange en direct et découvre les collaborations depuis le menu Plus.' },
  ];
  let zapTutorialStep = 0;
  const tutorialVersion = '4';

  function renderTutorialStep() {
    const step = zapTutorialSteps[zapTutorialStep];
    document.getElementById('tutorial-icon').innerHTML = '<i class="fas ' + step.icon + '"></i>';
    document.getElementById('tutorial-kicker').textContent = `${step.kicker} · ${zapTutorialStep + 1} / ${zapTutorialSteps.length}`;
    document.getElementById('tutorial-title').textContent = step.title;
    document.getElementById('tutorial-description').textContent = step.description;
    document.getElementById('tutorial-prev').style.visibility = zapTutorialStep === 0 ? 'hidden' : 'visible';
    document.getElementById('tutorial-next').textContent = zapTutorialStep === zapTutorialSteps.length - 1 ? 'Commencer' : 'Suivant';
    document.getElementById('tutorial-dots').innerHTML = zapTutorialSteps.map((_, index) => '<span class="tutorial-dot' + (index === zapTutorialStep ? ' active' : '') + '"></span>').join('');
  }

  function closeTutorial() {
    const modal = document.getElementById('tutorial-modal');
    if (modal) modal.classList.add('is-hidden');
    try { localStorage.setItem('zap-tutorial-version', tutorialVersion); } catch (error) { /* Storage can be disabled in private browsing. */ }
    window.dispatchEvent(new Event('zap:tutorial-closed'));
  }

  function nextTutorialStep() {
    if (zapTutorialStep >= zapTutorialSteps.length - 1) { closeTutorial(); return; }
    zapTutorialStep += 1;
    renderTutorialStep();
  }

  function previousTutorialStep() {
    if (zapTutorialStep === 0) return;
    zapTutorialStep -= 1;
    renderTutorialStep();
  }

  renderTutorialStep();
  try {
    if (localStorage.getItem('zap-tutorial-version') === tutorialVersion) closeTutorial();
  } catch (error) { /* Keep the tutorial visible when storage is unavailable. */ }
