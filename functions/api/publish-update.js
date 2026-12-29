const FIREBASE_PROJECT_ID = 'zap-res';
const MAX_BODY_BYTES = 16 * 1024;
const FIELD_LIMITS = {
  spoilerTitle: 100,
  spoilerText: 1000,
  spoilerImage: 1000,
  releaseNotes: 3000
};

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function readJsonBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return { error: 400 };

  const chunks = [];
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > MAX_BODY_BYTES) {
      await reader.cancel();
      return { error: 413 };
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { data: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { error: 400 };
  }
}

function validateWebhook(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['discord.com', 'discordapp.com'].includes(url.hostname.toLowerCase())
      && url.pathname.startsWith('/api/webhooks/')
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}

async function postJson(url, payload, headers = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
    redirect: 'manual'
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'Méthode non autorisée.' });
  }

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return jsonResponse(415, { error: 'Le contenu doit être au format JSON.' });
  }

  const origin = request.headers.get('Origin');
  if (origin && new URL(request.url).origin !== origin) {
    return jsonResponse(403, { error: 'Origine non autorisée.' });
  }

  const { data, error: bodyError } = await readJsonBody(request);
  if (bodyError) {
    return jsonResponse(bodyError, {
      error: bodyError === 413 ? 'Contenu trop volumineux.' : 'Contenu JSON invalide.'
    });
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return jsonResponse(400, { error: 'Contenu JSON invalide.' });
  }

  const idToken = data.idToken;
  if (
    typeof idToken !== 'string'
    || !/^[A-Za-z0-9._~-]{20,4096}$/.test(idToken)
  ) {
    return jsonResponse(401, { error: 'Authentification requise.' });
  }

  if (!env.FIREBASE_WEB_API_KEY || !validateWebhook(env.DISCORD_WEBHOOK_URL || '')) {
    console.error('Pages Function environment is missing a required integration setting.');
    return jsonResponse(503, { error: 'Le service de publication est mal configuré.' });
  }

  const announcement = {};
  for (const [field, maxLength] of Object.entries(FIELD_LIMITS)) {
    if (
      typeof data[field] !== 'string'
      || Array.from(data[field]).length > maxLength
    ) {
      return jsonResponse(400, { error: `Champ invalide : ${field}` });
    }
    announcement[field] = data[field].trim();
  }

  if (
    announcement.spoilerImage
    && !/^https?:\/\//i.test(announcement.spoilerImage)
  ) {
    return jsonResponse(400, { error: 'L’image doit utiliser une adresse HTTP ou HTTPS.' });
  }
  if (
    !announcement.releaseNotes
    && !announcement.spoilerTitle
    && !announcement.spoilerText
  ) {
    return jsonResponse(400, { error: 'Ajoutez un titre ou un contenu à la mise à jour.' });
  }

  let identityResponse;
  try {
    identityResponse = await postJson(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`,
      { idToken }
    );
  } catch (error) {
    console.error('Firebase account verification request failed:', error);
    return jsonResponse(503, { error: 'La vérification du compte est temporairement indisponible.' });
  }
  if (!identityResponse.ok) {
    if (identityResponse.status >= 500) {
      return jsonResponse(503, { error: 'La vérification du compte est temporairement indisponible.' });
    }
    return jsonResponse(401, { error: 'Session invalide ou expirée.' });
  }

  let identity;
  try {
    identity = await identityResponse.json();
  } catch (error) {
    console.error('Firebase account verification returned invalid JSON:', error);
    return jsonResponse(503, { error: 'La vérification du compte est temporairement indisponible.' });
  }
  const uid = identity?.users?.[0]?.localId;
  if (typeof uid !== 'string' || !uid) {
    return jsonResponse(401, { error: 'Session invalide ou expirée.' });
  }

  let adminResponse;
  try {
    adminResponse = await fetch(
      `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/admins/${encodeURIComponent(uid)}`,
      { headers: { Authorization: `Bearer ${idToken}` }, redirect: 'manual' }
    );
  } catch (error) {
    console.error('Firestore admin verification request failed:', error);
    return jsonResponse(503, { error: 'La vérification des droits est temporairement indisponible.' });
  }
  if (!adminResponse.ok) {
    if (adminResponse.status >= 500) {
      return jsonResponse(503, { error: 'La vérification des droits est temporairement indisponible.' });
    }
    return jsonResponse(403, { error: 'Accès réservé aux administrateurs.' });
  }

  const mentionUserId = '1520350596358602773';
  const embed = {
    title: announcement.spoilerTitle || 'Nouvelle mise à jour ZAP',
    color: 0xFFB800,
    description: announcement.releaseNotes
      || announcement.spoilerText
      || 'Une nouvelle mise à jour est disponible.',
    timestamp: new Date().toISOString(),
    footer: { text: 'ZAP — Mise à jour' }
  };
  if (announcement.spoilerText && announcement.releaseNotes) {
    embed.fields = [{
      name: 'À découvrir',
      value: announcement.spoilerText,
      inline: false
    }];
  }

  let discordResponse;
  try {
    discordResponse = await postJson(env.DISCORD_WEBHOOK_URL, {
      content: `<@${mentionUserId}> Nouvelle mise à jour sur ZAP !`,
      embeds: [embed],
      allowed_mentions: { parse: [], users: [mentionUserId] }
    });
  } catch (error) {
    console.error('Discord update webhook request failed:', error);
    return jsonResponse(502, {
      error: 'L’annonce est enregistrée, mais Discord n’a pas confirmé la notification.'
    });
  }

  if (discordResponse.status < 200 || discordResponse.status >= 300) {
    console.error('Discord update webhook returned HTTP', discordResponse.status);
    return jsonResponse(502, {
      error: 'L’annonce est enregistrée, mais Discord n’a pas confirmé la notification.'
    });
  }

  return jsonResponse(200, { published: true, discordNotified: true });
}
