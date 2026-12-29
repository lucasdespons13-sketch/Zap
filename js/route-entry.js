(async () => {
  try {
    const response = await fetch('/index.html', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Chargement de ZAP impossible (${response.status}).`);
    const appDocument = await response.text();
    document.open();
    document.write(appDocument);
    document.close();
  } catch (error) {
    console.error('Page entry loading error:', error);
    document.body.innerHTML = '<main style="box-sizing:border-box;width:min(100% - 2rem,36rem);margin:10vh auto;padding:clamp(2rem,7vw,3rem);border:1px solid rgba(255,255,255,.1);border-radius:24px;background:linear-gradient(155deg,#1a1a1a,#111);box-shadow:0 28px 90px rgba(0,0,0,.42);font:16px/1.6 \'Space Grotesk\',\'Segoe UI\',sans-serif;color:#f0f0f0"><div style="margin-bottom:1.5rem;color:#ffe000;font:800 1.75rem \'Syne\',sans-serif">ZAP<span style="color:#fff">.</span></div><h1 style="font-family:\'Syne\',sans-serif">ZAP est momentanément indisponible</h1><p style="color:#a3a3a3">La page n’a pas pu être chargée. Réessaie dans un instant.</p><a href="/" style="display:inline-flex;min-height:44px;align-items:center;padding:.65rem 1.1rem;border-radius:12px;background:#ffe000;color:#0a0a0a;font-weight:700;text-decoration:none">Retour à l’accueil</a></main>';
  }
})();
