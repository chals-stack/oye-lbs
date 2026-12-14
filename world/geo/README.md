# oye — données géographiques (OpenStreetMap) autour de Lomé Business School

Extraction faite le 14 décembre 2026 (≈ 09:00, heure de Lomé) via l'API Overpass (https://overpass-api.de), rayon **500 m** autour du point de la fiche Google Maps de LBS.
Données © les contributeurs d'OpenStreetMap, licence **ODbL** (attribution obligatoire dans le jeu : « © OpenStreetMap contributors »).

## Point de référence
| Élément | Valeur |
|---|---|
| Lien court Google Maps | https://maps.app.goo.gl/UumNmEVrTJ2zRUWY6?g_st=aw → redirige vers la fiche « Lomé Business School (LBS), 96 Jean-Paul 2, Lomé » (identifiant de fiche `0x1023e23cebfb31df:0xd7c66420bde1697a`, identique au place_id cité dans `docs/lbs-reference.md`) |
| Coordonnées du lien | **Non exposées** dans l'URL ni dans le HTML statique de Google (page rendue en JavaScript). Je n'ai donc PAS pu lire le point exact depuis le lien lui-même. |
| Point retenu (origine locale) | **6.1636914, 1.2347113** : coordonnées de la fiche Maps notées dans `docs/lbs-reference.md` du dépôt (plus code 567M+FV). Non re-vérifiées sur Google. |
| Nœud OSM « LBS » | node 11151927642, amenity=school, **6.1636248, 1.2346404** (≈ 10 m au sud-ouest du point Maps). C'est l'origine de `app/data/lome-map.json`. |
| Adresse | 96 boulevard Jean-Paul II, Nukafu, Lomé — « face agence Yas (ancien Togocom) » (site officiel lome-bs.com) |

Repère local utilisé dans tous les fichiers `local_*.json` : mètres, **x = est, y = nord**, origine = point Maps. Formule : `est=(lon-1.2347113)*111320*cos(6.1636914°)`, `nord=(lat-6.1636914)*110574` (voir `frame.json`).
Dans le jeu on recommande **x = est, z = −nord** (repère direct de three.js, évite l'effet miroir), 1 unité = 1 m.

## Fichiers
- `raw_highways.json`, `raw_buildings.json`, `raw_amenities.json` : réponses Overpass brutes (reproductibles).
- `roads.geojson` (84 voies), `footways.geojson` (**0** : aucun trottoir/chemin piéton cartographié), `buildings.geojson` (2 681 emprises), `pois.geojson` (216), `areas_landuse_amenity.geojson` (31), `barriers.geojson` (14 murs, tous à > 100 m de LBS) : WGS84.
- `local_*.json` : mêmes objets en mètres locaux (est, nord) pour l'import jeu.
- `build_geojson.mjs` (brut → GeoJSON), `analyze.mjs`, `near_roads.mjs`, `nearby_buildings.mjs`, `repro_traffic_bug.mjs` + `repro_traffic_bug.out` : scripts d'analyse (Node ≥ 20, sans dépendance).

## Plan de circulation réel autour de LBS (d'après OSM)
Distances en mètres depuis le point Maps ; E = est, N = nord.
1. **Boulevard Jean-Paul II = RN34** (`highway=secondary`, `ref=N34`, asphalte, `smoothness=good`), **chaussées séparées à sens unique** :
   - way **578614282** (≈ 21 m à l'ouest du point, x≈−20 à N=0) : sens **sud → nord** (ordre des nœuds), c'est la chaussée **côté LBS** ;
   - way **447590199** (≈ 27 m à l'ouest, x≈−27 à N≈+9) : sens **nord → sud**, `lanes=2`, `maxspeed=70` ;
   - axe global ≈ nord-sud, légèrement incliné (≈ 10° : cap ≈ 190°/10°). Roulage à droite (cohérent avec Togo).
   - Le jeu actuel (`app/data/lome-map.json`) ne conserve ni `oneway`, ni `lanes`, ni `maxspeed`.
2. **Rue transversale nord** (way 227967953, `residential`, sans nom, surface non renseignée) : part de la chaussée nord du boulevard vers (−19, +12), longe le **côté nord** du bloc LBS vers l'est ((+40,+14) puis (+101,+17)). Seule rue qui touche l'îlot au nord.
3. **Rue transversale sud** (way 227967957, `residential`, sans nom) : N≈−58/−60, de (−32,−60) à (+90,−53).
4. **Ruelle est** (way 227967952, `residential`, `surface=sand`) : nord-sud, x≈+28 → +54, de N=−58 à N=+101.
5. Autres rues proches : way 227967956 (nord, (−9,+90)→(+54,+101)), way 229238821/229238727 (ouest du boulevard, vers x≈−76 à −99), Rue Agbessia (sable, ≈ 184 m), Rue Konfess (terre, ≈ 212 m), Avenue des Kondona (tertiary), Rue Edzenunye, Rue des Joncs.
6. Bilan 500 m : 84 voies = 70 residential, 6 tertiary, 4 secondary (les 2 chaussées du boulevard + 2 tronçons de raccord), 3 service, 1 unclassified. Surface : 49 non renseignées, 25 `sand`, 5 `asphalt`, 3 `paved`, 1 `dirt`, 1 `ground`. **Seul le boulevard est goudronné ; les rues latérales sont en sable (confirmé par Charbel le 14/12/2026).**
7. **Îlot LBS** : bordé à l'ouest par la chaussée nord du boulevard, au nord par la rue 227967953 (N≈+12…+17), au sud par la rue 227967957 (N≈−58), à l'est par la ruelle sable 227967952 (x≈+28…+40).

### Bâtiments LBS dans OSM (ids 13336738xx)
- **Bloc principal** (way 1333673863) : polygone en L, ≈ 21 m (N-S) × 10,5 m ; x −3 → +9, y −18 → +2 ; grand axe ≈ 81° (≈ 9° d'écart par rapport au nord, **parallèle au boulevard**).
- **Second volume** (way 1333673857) : ≈ 10 × 9 m ; x −13 → −2, y −9 → +1 ; **le plus proche du boulevard** (≈ 9–10 m de l'axe de la chaussée nord ; le bloc principal en est à ≈ 19 m).
- Annexes/guérites : 1333673858, 51, 56, 50, 55, 53, 54 (2–40 m²) ; autres volumes 1333673860, 62, 59, 61, 52.
- La façade longue de la photo Maps (crème/terracotta, enseigne LBS) fait donc face **à l'ouest, vers le boulevard**, avec une bande de ≈ 9–10 m (trottoir/cour/accotement, largeur réelle non mesurée) entre le second volume et l'axe de la chaussée nord. **Ce n'est pas l'orientation du jeu** (façade est-ouest face au sud).
- Niveaux : seulement 37 bâtiments sur 2 681 ont `building:levels`. Noms : 5.

### Où les voitures peuvent / ne peuvent pas aller (règle à encoder)
- **Peuvent** : uniquement les couloirs des 2 chaussées du boulevard (sens unique chacune), les 3 rues transversales/ruelles listées et leurs carrefours ; aucune voiture dans l'îlot LBS (emprise bâtiments + cour + bande trottoir).
- **Ne peuvent pas** : à l'intérieur du polygone du campus (à créer, voir ROADMAP P1), sur les bandes piétonnes (à générer : 1,5–2,5 m de chaque côté), dans les emprises de bâtiments.
- **Entrées** (confirmé par Charbel) : l'**entrée piétonne principale est sur la devanture, la façade face à la route** (boulevard Jean-Paul II), donc côté **ouest**. Il n'y a **ni entrée ni portail pour les voitures** : aucun véhicule n'entre sur le campus.
- **Parking** (confirmé par Charbel) : l'école est à l'angle d'une rue ; le parking est **directement à l'entrée de la rue latérale rattachée à l'école**. Les voitures quittent le boulevard en tournant dans cette rue et se garent là.
  - **Rue retenue : way 227967953 (rue au nord de LBS)**, embouchure à (−19, +12), à ≈ 10 m du bord nord des bâtiments LBS (y ≈ +1/+2).
  - Rue sud way 227967957 (N ≈ −58/−60) : ≈ 32 m au sud du bâtiment le plus au sud de l'îlot (227983681, jusqu'à y ≈ −46).
  - **À confirmer par Charbel** (nord ou sud).

## Écarts vs Google Maps (ce qui manque dans OSM)
Je n'ai pas pu afficher Google Maps (pas de navigateur) : liste établie par absence dans les données OSM.
- **Trottoirs / passages piétons / feux** : 0 `footway`, 0 `crossing`, 0 `traffic_signals` dans 500 m.
- **Clôture / limite du campus, portail, entrée, parking** : absents d'OSM (pas de `landuse=education`, pas de `barrier` à moins de 100 m). Depuis, **Charbel a confirmé** l'entrée piétonne (façade face au boulevard), l'absence d'accès voiture et le parking à l'embouchure de la rue latérale. **Reste ouvert : le tracé de la clôture/parcelle.**
- **Terre-plein central, largeur réelle des chaussées, marquages** : absents.
- Rues de l'îlot : tracé présent mais sans nom ni revêtement fiable dans OSM ; **confirmé par Charbel : en sable**.
- Bâtiments : emprises présentes (2 681) mais hauteurs quasi absentes (1,4 % taguées).
- Point d'intérêt cité dans le jeu comme « Yas » : dans les données c'est « Agence Togocel Nukafu » (telecommunication) à ≈ 93 m au nord, côté **ouest** du boulevard (en face de LBS, de l'autre côté de la RN34).

## Photos de référence (liens uniquement, aucune image copiée dans le dépôt)
- Photos fournies par Charbel : 34 HEIC IMG_9277–IMG_9310 (dossier local `reference-photos/`, ignoré par git — voir `docs/lbs-reference.md`).
- Site officiel : https://lome-bs.com/ (images dans `/wp-content/uploads/2025/03` et `/2025/04`, ex. `IMG_2044-1-2.jpg`, `2-scaled.jpg`, `DSC_1798`, `DSC_3196` — **non ouvertes/vérifiées**, je n'ai pas pu confirmer lesquelles montrent le bâtiment).
- Facebook : https://www.facebook.com/LomeBusinessSchool · Instagram : https://www.instagram.com/lome_business_school_officiel/
- TikTok « Nukafu en face de LBS » : https://www.tiktok.com/@resto_les_2a/video/7567463822970146060
- Google Maps (photos de la fiche, dont celle du compte LBS d'août 2023) : lien court ci-dessus.
- ⚠️ Le fichier Wikimedia « LBS campus.jpg » est **London** Business School (Regent's Park) : à ne pas utiliser.
- Street-level libre à tester : Mapillary (clé API requise), Wikimedia Commons autour de Nukafu (marché de Nukafu ≈ 490 m, CC).
