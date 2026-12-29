# Proposition d’avantages pour ZAP+

**Tarif envisagé : 1,99 € par mois**  
**Statut : réflexion produit uniquement — ce document n’active aucun avantage.**

## Objectif

Faire de ZAP+ un abonnement de soutien accessible, avec une valeur visible au quotidien, sans réserver les fonctions essentielles du réseau social aux abonnés et sans donner d’avantage dans les jeux ou dans la visibilité des publications.

À 1,99 €, la promesse doit rester simple : **plus de personnalisation, une expérience plus confortable et un signe de soutien à ZAP**.

## Ce qui existe déjà pour le VIP

La boutique propose actuellement un VIP temporaire achetable avec des éclairs. Pendant sa durée, il donne :

- un badge VIP et une mise en valeur dorée du profil et des Zaps ;
- un fil sans publications publicitaires ;
- jusqu’à 3 Zaps épinglés sur le profil, au lieu d’un ;
- un plafond de gains des mini-jeux doublé, de 30 à 60 éclairs par jour.

Références : [js/config.js](./js/config.js), [js/shop.js](./js/shop.js), [js/game.js](./js/game.js), [js/feed.js](./js/feed.js) et [js/profile.js](./js/profile.js).

## Pack ZAP+ recommandé

### Avantages de lancement

1. **Badge ZAP+ distinct**  
   Badge reconnaissable sur le profil, les Zaps et les commentaires. Il doit représenter un abonnement de soutien, pas un rôle d’équipe.

2. **Fil sans publicités intégrées**  
   Confort immédiat, facile à comprendre. Garder une distinction claire avec les contenus sponsorisés publiés comme des Zaps ordinaires.

3. **Jusqu’à 3 Zaps épinglés**  
   Permet de mieux présenter ses contenus favoris ou importants.

4. **Personnalisation réservée à ZAP+**  
   Par exemple, un thème de profil exclusif, un contour d’avatar ou une couleur d’accent. Privilégier des éléments visuels qui n’affectent ni la portée ni le classement des contenus.

5. **Nouveaux éléments cosmétiques ponctuels**  
   De petites nouveautés de profil ou de badge peuvent entretenir l’intérêt de l’abonnement, sans promettre une grosse fonctionnalité chaque mois.

### À ne pas inclure au lancement

- bonus d’éclairs, multiplicateur de gains ou récompenses de jeu réservées aux abonnés ;
- mise en avant algorithmique, portée garantie ou priorité dans le fil ;
- pouvoirs de modération, grade de modo, statut de créateur ou autre privilège d’équipe ;
- stockage ou nombre de publications « illimité » sans limites techniques explicites.

Ces limites évitent le pay-to-win, les promesses difficiles à tenir et la confusion entre abonnement, statut communautaire et grade de confiance.

## Nouvelles fonctionnalités possibles pour ZAP+

Ces idées complètent les avantages VIP déjà présents ; elles ne sont pas encore disponibles.

| Fonctionnalité | Ce que l’abonné y gagne | Priorité / effort |
| --- | --- | --- |
| **Statistiques créateur** | Un bilan simple sur 7 ou 30 jours : vues, likes et commentaires de ses propres Zaps. Les chiffres restent agrégés : pas de liste des personnes ayant consulté un contenu. | Forte / moyen |
| **Stories à la une** | Choisir des stories et les conserver dans quelques collections visibles sur son profil après leur durée normale. L’abonné garde le contrôle pour les retirer ; prévoir des limites de stockage. | Forte / moyen |
| **Collections de favoris** | Ranger les Zaps sauvegardés dans des listes privées, par exemple « À revoir » ou « Inspirations ». Les favoris simples restent accessibles à tous. | Moyenne / moyen |
| **Brouillons organisés** | Ajouter des dossiers ou libellés et une sauvegarde automatique du texte. Garder une capacité de brouillons de base pour les comptes gratuits ; éviter de recopier les fichiers média sans limite. | Moyenne / faible à moyen |
| **Planification de publication** | Préparer un Zap et choisir son heure de publication. Intéressant pour les créateurs, mais à envisager plus tard : cela nécessite une exécution côté serveur fiable, même si l’auteur est déconnecté. | Plus tard / élevé |

### Les deux nouveautés les plus intéressantes

1. **Statistiques créateur** : apport utile et récurrent, sans promettre une meilleure portée. Commencer avec les métriques déjà disponibles et n’afficher que les données de son propre contenu.
2. **Stories à la une** : donne une durée de vie supplémentaire aux meilleurs moments et rend le profil plus personnel. Exiger une action explicite pour conserver une story et fournir une suppression simple.

Les collections de favoris et les brouillons organisés peuvent venir ensuite. La planification mérite d’attendre que la publication programmée soit fiable et que les règles de modération soient définies.

## Point à trancher : ZAP+ et VIP actuel

Plusieurs avantages recommandés recoupent déjà le VIP acheté avec des éclairs. Deux options sont possibles :

- **Un seul pack d’avantages** : ZAP+ active les avantages fonctionnels du VIP et ajoute le badge ZAP+ ainsi que des cosmétiques exclusifs. Le VIP acheté avec des éclairs reste un accès temporaire au même pack.
- **Deux offres distinctes** : le VIP à durée limitée garde ses avantages actuels ; ZAP+ apporte surtout le badge de soutien et les cosmétiques. Dans ce cas, il faut éviter de vendre deux fois la suppression des publicités ou les mêmes emplacements épinglés.

**Recommandation :** choisir une seule règle pour les avantages partagés et l’expliquer clairement dans la boutique. Ne pas faire dépendre la durée d’un abonnement du champ `vipExpiry` sans distinguer les deux droits : l’expiration d’un pack acheté avec des éclairs ne doit pas interrompre un abonnement ZAP+ actif, et inversement.

## Principes de présentation et de gestion

- Afficher le prix, la fréquence mensuelle, les avantages actifs et la date de renouvellement ou d’expiration avant la souscription.
- Expliquer simplement comment annuler et ce qui se passe à la fin de la période payée.
- Conserver les fonctions essentielles — publier, commenter, suivre et accéder au contenu — pour les comptes gratuits.
- Ne jamais présenter le badge ZAP+ comme une vérification d’identité ou une garantie de qualité.
- Prévoir une manière de masquer le badge si l’abonné ne souhaite pas l’afficher.
- Vérifier les frais de paiement, les règles applicables aux abonnements et la viabilité des avantages avant de fixer définitivement le tarif.

## Priorités de mise en place

1. Décider si ZAP+ partage les avantages du VIP actuel ou constitue une offre distincte.
2. Valider les quatre avantages de lancement : badge, fil sans publicités, trois épingles et personnalisation visuelle.
3. Définir précisément le renouvellement, l’annulation, les remboursements et l’expiration.
4. Tester l’intérêt avec une présentation claire dans la boutique.
5. Si les moyens le permettent, lancer d’abord les statistiques créateur et les stories à la une, avec des limites de conservation explicites.
6. Ajouter les collections et les options de brouillons après avoir mesuré leur usage ; garder la planification pour une phase ultérieure.
