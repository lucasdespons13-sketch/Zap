<?php

const FIREBASE_PROJECT_ID = 'zap-res';
$serviceConfigPath = __DIR__ . '/discord-config.php';
$serviceConfig = is_file($serviceConfigPath) ? require $serviceConfigPath : array();
if (!is_array($serviceConfig)) {
    $serviceConfig = array();
}

function respond($status, $payload)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function requestJson($url, $headers, $body = null)
{
    $curl = curl_init($url);
    curl_setopt_array($curl, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2
    ));
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POST, true);
        curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
    }

    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $error = curl_error($curl);
    curl_close($curl);

    if ($response === false) {
        error_log('Update announcement HTTP request failed: ' . $error);
        return array('status' => 0, 'body' => '');
    }
    return array('status' => $status, 'body' => $response);
}

function stringLength($value)
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }
    preg_match_all('/./us', $value, $characters);
    return count($characters[0]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, array('error' => 'Méthode non autorisée.'));
}

$rawBody = file_get_contents('php://input');
if ($rawBody === false || strlen($rawBody) > 16384) {
    respond(413, array('error' => 'Contenu trop volumineux.'));
}
$data = json_decode($rawBody, true);
if (!is_array($data)) {
    respond(400, array('error' => 'Contenu JSON invalide.'));
}
if (
    !isset($data['idToken']) ||
    !is_string($data['idToken']) ||
    !preg_match('/^[A-Za-z0-9._~-]{20,4096}$/', $data['idToken'])
) {
    respond(401, array('error' => 'Authentification requise.'));
}
$idToken = $data['idToken'];

$apiKey = isset($serviceConfig['firebaseWebApiKey']) ? $serviceConfig['firebaseWebApiKey'] : '';
if (!is_string($apiKey) || $apiKey === '') {
    error_log('Firebase Web API key is not configured.');
    respond(503, array('error' => 'Le service de publication est mal configuré.'));
}
$identityResponse = requestJson(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($apiKey),
    array('Content-Type: application/json'),
    json_encode(array('idToken' => $idToken))
);
if ($identityResponse['status'] === 0 || $identityResponse['status'] >= 500) {
    respond(503, array('error' => 'La vérification du compte est temporairement indisponible.'));
}
$identity = json_decode($identityResponse['body'], true);
$uid = isset($identity['users'][0]['localId']) ? $identity['users'][0]['localId'] : '';
if ($identityResponse['status'] !== 200 || !$uid) {
    respond(401, array('error' => 'Session invalide ou expirée.'));
}

$adminResponse = requestJson(
    'https://firestore.googleapis.com/v1/projects/' . FIREBASE_PROJECT_ID .
        '/databases/(default)/documents/admins/' . rawurlencode($uid),
    array('Authorization: Bearer ' . $idToken)
);
if ($adminResponse['status'] === 0 || $adminResponse['status'] >= 500) {
    respond(503, array('error' => 'La vérification des droits est temporairement indisponible.'));
}
if ($adminResponse['status'] !== 200) {
    respond(403, array('error' => 'Accès réservé aux administrateurs.'));
}

$webhookUrl = isset($serviceConfig['discordWebhookUrl']) ? $serviceConfig['discordWebhookUrl'] : '';
$webhook = $webhookUrl ? parse_url($webhookUrl) : false;
if (
    !$webhook ||
    !isset($webhook['scheme'], $webhook['host'], $webhook['path']) ||
    strtolower($webhook['scheme']) !== 'https' ||
    !in_array(strtolower($webhook['host']), array('discord.com', 'discordapp.com'), true) ||
    strpos($webhook['path'], '/api/webhooks/') !== 0
) {
    error_log('Discord update webhook URL is missing or invalid.');
    respond(503, array('error' => 'Le webhook Discord n’est pas configuré sur le serveur.'));
}

$limits = array(
    'spoilerTitle' => 100,
    'spoilerText' => 1000,
    'spoilerImage' => 1000,
    'releaseNotes' => 3000
);
$announcement = array();
foreach ($limits as $field => $maxLength) {
    if (!isset($data[$field]) || !is_string($data[$field]) || stringLength($data[$field]) > $maxLength) {
        respond(400, array('error' => 'Champ invalide : ' . $field));
    }
    $announcement[$field] = trim($data[$field]);
}
if (
    $announcement['spoilerImage'] !== '' &&
    !preg_match('/^https?:\/\//i', $announcement['spoilerImage'])
) {
    respond(400, array('error' => 'L’image doit utiliser une adresse HTTP ou HTTPS.'));
}
if (
    $announcement['releaseNotes'] === '' &&
    $announcement['spoilerTitle'] === '' &&
    $announcement['spoilerText'] === ''
) {
    respond(400, array('error' => 'Ajoutez un titre ou un contenu à la mise à jour.'));
}

$mentionUserId = '1520350596358602773';
$embed = array(
    'title' => $announcement['spoilerTitle'] !== '' ? $announcement['spoilerTitle'] : 'Nouvelle mise à jour ZAP',
    'color' => 0xFFB800,
    'description' => $announcement['releaseNotes'] !== ''
        ? $announcement['releaseNotes']
        : ($announcement['spoilerText'] !== '' ? $announcement['spoilerText'] : 'Une nouvelle mise à jour est disponible.'),
    'timestamp' => gmdate('c'),
    'footer' => array('text' => 'ZAP — Mise à jour')
);
if ($announcement['spoilerText'] !== '' && $announcement['releaseNotes'] !== '') {
    $embed['fields'] = array(array(
        'name' => 'À découvrir',
        'value' => $announcement['spoilerText'],
        'inline' => false
    ));
}

$discordResponse = requestJson(
    $webhookUrl,
    array('Content-Type: application/json'),
    json_encode(array(
        'content' => '<@' . $mentionUserId . '> Nouvelle mise à jour sur ZAP !',
        'embeds' => array($embed),
        'allowed_mentions' => array('parse' => array(), 'users' => array($mentionUserId))
    ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
);
if ($discordResponse['status'] < 200 || $discordResponse['status'] >= 300) {
    error_log('Discord update webhook returned HTTP ' . $discordResponse['status'] . '.');
    respond(502, array('error' => 'L’annonce est enregistrée, mais Discord n’a pas confirmé la notification.'));
}

respond(200, array('published' => true, 'discordNotified' => true));
