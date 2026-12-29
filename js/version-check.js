(async () => {
  const siteVersion = document.querySelector('meta[name="zap-site-version"]')?.content;
  let requiredVersion = '';
  let verificationError = '';

  try {
    const response = await fetch('/version.json', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Le serveur a répondu avec le statut ${response.status}.`);
    }

    const release = await response.json();
    requiredVersion = release && typeof release.version === 'string' ? release.version : '';
    if (!/^\d+\.\d+\.\d+$/.test(requiredVersion)) {
      throw new Error('Le numéro de version publié est invalide.');
    }
    if (!/^\d+\.\d+\.\d+$/.test(siteVersion || '')) {
      throw new Error('Le numéro de version de cette page est invalide.');
    }
  } catch (error) {
    console.error('ZAP version check failed:', error);
    verificationError = 'La version du site n’a pas pu être vérifiée. Vérifie ta connexion puis réessaie.';
  }

  if (document.readyState === 'loading') {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  document.documentElement.classList.remove('zap-version-checking');
  if (!verificationError && siteVersion === requiredVersion) return;

  const card = document.createElement('main');
  card.className = 'zap-version-screen';
  card.setAttribute('role', 'alert');
  card.innerHTML = `
    <section class="zap-version-card">
      <h1>${verificationError ? 'Vérification de version impossible' : 'Mise à jour nécessaire'}</h1>
      <p>${verificationError || 'Cette version du site n’est plus à jour. Actualise la page pour utiliser la dernière version de ZAP.'}</p>
      <p>Version utilisée : <strong>${siteVersion || 'inconnue'}</strong></p>
      ${requiredVersion ? `<p>Version requise : <strong>${requiredVersion}</strong></p>` : ''}
      <button type="button">Actualiser le site</button>
    </section>`;
  card.querySelector('button').addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('_zap_refresh', Date.now().toString());
    window.location.replace(url.href);
  });
  document.body.replaceChildren(card);
})();
