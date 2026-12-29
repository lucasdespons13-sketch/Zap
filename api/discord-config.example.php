<?php

return array(
    'firebaseWebApiKey' => getenv('FIREBASE_WEB_API_KEY') ?: '',
    'discordWebhookUrl' => getenv('DISCORD_WEBHOOK_URL') ?: ''
);
