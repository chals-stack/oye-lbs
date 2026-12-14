# Feuille de route — décisions (14 décembre 2026)

Les questions ouvertes du brief sont closes ici dès que Charbel a tranché. Le détail des jalons reste celui du brief : M0 corrige le trafic, M1 pose le repère et les données.

## Décisions confirmées

- **Entrée piétonne.** Sur la devanture, la façade qui fait face au boulevard Jean-Paul II (ouest). Pas d’autre entrée piétonne tant que Charbel n’en signale pas.
- **Aucun accès voiture au campus.** Ni entrée ni portail. Les véhicules ne traversent pas le terrain de l’école.
- **Parking.** Rue **sud**, way OpenStreetMap **227967957**, directement adjacente à l’entrée de l’école. Les voitures quittent le boulevard (chaussée côté LBS, way 578614282, sud → nord) et tournent dans cette rue. `verified: true` dans `world/overrides/parking.geojson`. La rue nord 227967953 n’est pas retenue.
- **Revêtement.** Le boulevard est en asphalte. Les rues latérales sont en sable.
- **Vue.** La vue principale est immersive : la caméra à la troisième personne reste la vue de jeu. La vue « ville » (plongée, façon plan) est secondaire — minicarte ou vue optionnelle du plan du campus — et n’est pas le défaut. Le script `scripts/render-topdown.mjs` est un dessin de contrôle pour comparer le monde généré à une carte, pas la caméra du jeu. Sur téléphone, le HUD permanent se limite au logo, à l’heure, au menu, à l’objectif, à l’élan, au plan et à la caméra. Mission, zones, bouchon, mini-jeux, emotes et réglages sont dans le menu.
- **Salon.** 8 joueurs maximum pour l’instant. C’est déjà le plafond de `MAX_PLAYERS` dans `realtime/protocol.ts`. Aucun changement de code pour M0 ni M1.

## Encore ouvert

- Le tracé de la clôture et de la parcelle LBS. L’enveloppe dans `world/overrides/school-grounds.geojson` est provisoire (`verified: false`), à dessiner sur l’imagerie.
- La date limite de mise en ligne.

## Jalons de cette livraison

- **M0** — les véhicules restent sur les voies, hors du parvis, sens unique respecté.
- **M1** — `world/geo`, `scripts/build-world.mjs`, `world/lbs-world.json` (x = est, z = −nord, 1 unité = 1 m), rendu top-down, attribution OSM.
