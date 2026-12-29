# ZAP

ZAP is a web social app built with HTML, CSS, JavaScript, Firebase and Cloudflare Pages.
The original project code is licensed under GNU AGPL-3.0-only; see [LICENSE](LICENSE). Third-party assets and content keep their own licenses and rights.

## Local setup

1. Install Node.js and the project dependencies with `npm install`.
2. Configure Firebase for the web client in `js/config.js`. Firebase web configuration values identify the project; they are not service-account credentials. Restrict the API key in Google Cloud and configure Firebase authorized domains and Firestore rules.
3. For the Cloudflare Pages announcement endpoint, configure `FIREBASE_WEB_API_KEY` and `DISCORD_WEBHOOK_URL` as server-side environment variables. Never put the Discord webhook in browser code.
4. For Apache/PHP hosting, configure those same server environment variables and copy `api/discord-config.example.php` to the ignored `api/discord-config.php` only if the host requires that PHP config file. The Apache rule denies direct access to it.
5. For `export.js`, use Application Default Credentials or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file stored outside this project directory. Never commit or deploy that file.

## Uploads and third-party services

Firebase web API keys and Cloudinary unsigned upload preset identifiers are visible to every browser client. They are not private secrets. Restrict Firebase API keys to the required APIs and domains, keep Firestore rules least-privilege, and configure Cloudinary unsigned presets with strict file type, size, and folder limits. Never add a Cloudinary API secret to frontend code.

Local exports, service-account files, logs, environment files, and release archives are excluded by `.gitignore`. Cloudflare Pages middleware and Apache rules also block sensitive export and credential paths from web requests.

## Before making a public release

- Review the complete commit and release archive contents; `.gitignore` cannot remove files already tracked or bundled elsewhere.
- Revoke and replace any Firebase service-account key that has ever been committed, uploaded, or served publicly.
- Rotate any Discord webhook or other private token that was exposed, then store its replacement only in server-side environment variables.
- Do not publish production database exports, user data, audit logs, or debug logs.
- Keep Firestore rules deployed and tested; hiding client configuration is not a substitute for access control.
