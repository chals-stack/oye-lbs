# oye — Le campus de Noël LBS

L’expérience démarre dans la simulation 3D de **Lomé Business School** : façade, bibliothèque, préau et grande salle au R+1. Le portail de mini-jeux reste accessible à tout moment depuis le campus. Les proportions sont adaptées au jeu et ne constituent pas un relevé architectural. Voir `docs/lbs-reference.md`.

Le **Plan du campus** indique le lieu actuel et le prochain objectif. Il permet d’ouvrir l’une des quatre zones ou d’en afficher une vue d’ensemble. **Me guider vers l’objectif** affiche des points dorés et fait avancer le personnage jusqu’à l’étape active.

Prototype solo 3D : déplacement au clavier (ZQSD, WASD, flèches), à la souris ou au tactile, collisions avec le bâtiment et le mobilier, et mission de préparation de la veillée en 11 étapes.

Le joueur doit consulter le briefing, sélectionner des ouvrages dans la bibliothèque, préparer les tables du préau puis mettre en service la grande salle. Les actions se déclenchent volontairement avec `E`, `Entrée` ou le bouton contextuel tactile. Elles ont un effet visible sur le décor : livres déplacés, centres de table installés, guirlande allumée, alimentation, projection et son activés. Le préau est traité comme une pièce ouverte : caméra abaissée, arrivée dégagée et toiture translucide pour préserver la visibilité.

## Mini-jeux

Le portail propose quatre activités accessibles depuis le bouton **Mini-jeux** ou directement sur `/jeux`. Cette adresse fonctionne aussi lorsque la 3D est indisponible.

- **Éclats de Noël** : puzzle match-3 en 20 déplacements, avec cascades, combos et objectif de score.
- **Lomé Ride** : course moto de 35 secondes en trois voies dans plusieurs quartiers de Lomé, avec circulation, nids-de-poule et pièces CFA. Atteins l’arrivée avant de perdre tes trois vies.
- **Mémoire des fêtes** : jeu de mémoire de 16 cartes avec notation selon le nombre de coups.
- **Pluie de cadeaux** : jeu d’adresse de 30 secondes avec panier, cadeaux, étoiles et charbon.

Les quatre jeux fonctionnent au clavier, à la souris et au tactile. Les victoires rapportent des tickets Oye et les meilleurs scores sont conservés sur l’appareil. Un jeu peut s’ouvrir directement depuis `/jeux?jeu=match`, `ride`, `memory` ou `drop` en valeur du paramètre `jeu`. Lomé Ride a été conçu après étude du genre et du projet public Zem Rush, avec une implémentation et une direction artistique propres à Oye.

## Oye Arena

Sur `/esport`, tous les pilotes courent sur le même circuit. Le chrono classe les résultats et les collisions départagent les égalités. Pour un défi à distance, un pilote envoie le lien de son chrono et l’autre ouvre ce lien pour affronter son fantôme. Les résultats et la progression sont conservés dans le navigateur. Pour une compétition sur place, utilisez le même navigateur pour les différents pilotes.

Pour animer un tournoi sur place :

1. Ouvrez `/esport` sur le poste de jeu, sélectionnez **Tournoi local** et créez un tournoi nommé.
2. Saisissez un pseudo distinct par participant. Chaque pilote dispose de deux départs, et le tableau retient son meilleur résultat.
3. Confirmez **Clore le tournoi** pour figer les résultats et exporter le CSV. Ce classement est distinct des chronos d’entraînement.

Les appareils ont chacun leur tableau. Les liens de défi transportent le fantôme et le résultat d’une course pour une confrontation en différé.

## Personnage et commandes

Avatar d’hiver articulé : bonnet, écharpe, sac à dos, marche et course animées. Les directions suivent la caméra ; Maj permet de courir. Accélération, freinage et rotation sont progressifs.

Ouvrir **Paramètres** pour choisir **Directions** (clavier / boutons tactiles) ou **Curseur guidé**. Dans ce dernier mode, cliquer ou toucher le sol pour rejoindre une destination ; maintenir le clic pour guider en continu. Le personnage contourne les bâtiments. Échap annule le trajet. Un repère gris indique une destination inaccessible.

Les paramètres permettent aussi de choisir la couleur du manteau, la coiffure, un accessoire, de courir par défaut, de régler la caméra, de couper le son et de réduire les animations. Les tickets gagnés dans les mini-jeux débloquent des tenues et des accessoires dans la boutique des paramètres. Le personnage peut saluer ou danser. Les préférences, la musique et les effets sont mémorisés localement, sans compte. Le jeu se met en pause pendant les réglages et s’arrête en cas de perte de focus.

L’interface est disponible en français et en anglais. La langue suit le navigateur, puis le choix du joueur (boutons FR / EN), conservé sur l’appareil. Les adresses `?lang=fr` et `?lang=en` fixent la langue partagée, y compris pour l’aperçu des liens.

## Vérifications

Après `npm run build`, lancer `npx playwright test`. La configuration utilise Chromium (logiciel SwiftShader) et un serveur de test sur le port 3012. Installer le navigateur avec `npx playwright install chromium`. Les tests couvrent les trajets, le clavier, la souris, le tactile, les deux langues et la persistance des paramètres. `npm run lint` et `npm run typecheck` complètent la vérification. Le workflow GitHub Actions enchaîne typecheck, lint, build et Playwright.

## Démarrage

Node.js 20.9 ou plus récent. Vercel exécute Node.js 26.x ; Node.js 22 LTS convient en local.

```sh
npm install
npm run dev
```

Ouvrir http://localhost:3000. Depuis un téléphone connecté au même réseau, utiliser l’adresse IP locale de l’ordinateur, port 3000.

## Production

```sh
npm run typecheck
npm run build
npm start
```

Déployer sur Vercel en important le dépôt (preset Next.js), ou sur un hébergement Node.js avec les commandes ci-dessus. Le campus solo ne demande aucune variable. Le jeu en ligne est optionnel : voir `.env.example`.

## Jeu en ligne

Deux joueurs peuvent partager un salon : avatars, pseudos, chat, emotes et scores validés par le serveur de salon. Sans `REALTIME_URL`, le bouton **En ligne** explique que le solo continue. Sans `DATABASE_URL`, les profils restent dans le navigateur.

Le serveur de salon de développement (aucun compte Cloudflare) :

```sh
node --experimental-strip-types realtime/dev-server.ts
```

Les tests Playwright lancent ce serveur et s’y connectent en `ws://127.0.0.1:8787`.

En production, les fonctions Vercel ne gardent pas de WebSocket. Le salon est un Worker Cloudflare **PartyServer** (`oye-realtime`, objets durables SQLite, plan gratuit). Le premier déploiement a besoin d’un jeton **Workers Admin** (périmètre produit). Les suivants se contentent de **Workers Editor** sur `oye-realtime`. Sur l’ancien écran de jetons : **Account → Workers Scripts → Edit**. Les objets durables suivent la permission du Worker ; aucun droit de zone n’est nécessaire pour `*.workers.dev`.

```sh
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npm run deploy:realtime
```

Puis, dans Vercel, `REALTIME_URL=wss://oye-realtime.<sous-domaine>.workers.dev`. Le navigateur ouvre `/parties/main/<code>`. Sans cette variable, le campus reste solo. Neon Postgres conserve les profils et les scores (`db/migrations/001_init.sql`) quand `DATABASE_URL` est défini. Le développement local du Worker, si vous avez un compte, est `npx wrangler dev`.

Le site publie un favicon, une icône Apple, un manifeste installable, `robots.txt`, `sitemap.xml` et une image Open Graph 1200×630 par langue (`/og/fr`, `/og/en`) pour les aperçus WhatsApp. L’adresse canonique est https://oye-lbs.vercel.app.

## Carte

Le quartier autour de LBS (96 boulevard Jean-Paul II, Nukafu, Lomé) est tracé d’après OpenStreetMap, sous licence ODbL. © OpenStreetMap contributors. Le fichier de jeu `world/lbs-world.json` (1 m = 1 unité, x = est, z = −nord) se régénère avec `npm run world:build`. `npm run world:render` dessine une vue de contrôle, pas la caméra du jeu.

La vue de jeu est la troisième personne. Le plan du campus est une vue optionnelle. Un salon accueille 8 joueurs au maximum. L’heure du jeu est celle de Lomé (UTC+0). Entre 17:00 et 18:00, ou avec `?lome=17:30`, les véhicules ralentissent et se rapprochent sur la chaussée. Ils ne quittent pas la voie et n’entrent pas sur le parvis : l’école n’a pas d’accès voitures. Le parking retenu est à l’embouchure de la rue sud (way OpenStreetMap 227967957).

## Musique

La musique de Noël est une pièce originale synthétisée dans le navigateur (`app/music.ts`) : nappe, basse douce et cloches. Aucun enregistrement et aucune œuvre tierce. Elle ne démarre qu’après le premier clic, suit le bouton muet, se baisse pendant un mini-jeu, et le volume se règle dans les paramètres. Le code est assez court pour rester dans le chargement différé du module audio.

## Périmètre

Next.js App Router, React, TypeScript, Tailwind CSS 4 et Three.js. Géométrie procédurale sans ressources externes. Les sauvegardes sont locales. Les défis de l’Arena se jouent en différé via un lien.
