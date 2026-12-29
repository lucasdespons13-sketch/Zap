const PRIVATE_PATH = /(?:^|\/)(?:\.env(?:\.[^/]*)?|\.htaccess|serviceAccount[^/]*\.json|discord-config\.php|firebase-debug\.log|firestore-debug\.log|[^/]*_export\.json|[^/]*\.(?:pem|key|p12|pfx|sql|sqlite3?|db|dump|bak|zip))$/i;
const PRIVATE_DIRECTORY = /(?:^|\/)\.git(?:\/|$)/i;

export async function onRequest({ request, next }) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return new Response('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  if (PRIVATE_PATH.test(pathname) || PRIVATE_DIRECTORY.test(pathname)) {
    return new Response('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  return next();
}
