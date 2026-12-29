# Connexion Discord

La connexion Discord utilise le fournisseur OIDC de Firebase. Aucun secret Discord ni clé de service n'est nécessaire dans le code ou dans Cloudflare.

## Configuration Firebase

Dans Firebase Console, projet `zap-res` :

1. Ouvre **Authentication > Sign-in method**, ajoute **OpenID Connect** et active le fournisseur.
2. Configure son ID comme `oidc.discord`, son issuer comme `https://discord.com`, et sélectionne le flux **Code**.
3. Renseigne le Client ID Discord et le Client Secret directement dans Firebase Console. Ne les ajoute pas au dépôt.
4. Les scopes `identify` et `email` sont demandés par ZAP.
5. Vérifie que `app-zap.fr` figure dans les domaines autorisés de Firebase Authentication.

## Configuration Discord

Dans Discord Developer Portal, ouvre l'application ZAP puis **OAuth2**. Ajoute cette URI de redirection :

`https://zap-res.firebaseapp.com/__/auth/handler`

Cette URI doit correspondre au `authDomain` actuel du site. N'utilise pas un callback Cloudflare.

## Comptes déjà existants

Si l'adresse Discord correspond à un compte ZAP utilisant déjà une autre méthode, Firebase bloque la création d'un doublon. La personne doit d'abord se connecter avec cette méthode, puis ouvrir **Paramètres > Sécurité et confiance > Lier mon compte Discord**. Les connexions suivantes utiliseront le même compte ZAP.

Le nom d'affichage et l'avatar Discord sont synchronisés lors de la connexion ou de la liaison. Discord ne fournit pas la bio dans les informations de profil demandées ici ; la bio ZAP existante est conservée.
