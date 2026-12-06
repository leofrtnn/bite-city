# BITE CITY — prototype jouable (Three.js / WebGL, mobile first)

Ouvre `index.html` via un serveur web (ex. `python3 -m http.server`) sur PC ou téléphone.

## Architecture (js/)
| Fichier | Rôle |
|---|---|
| core.js | namespace `BC`, utilitaires, config, audio synthétisé, matériaux toon |
| save.js | sauvegarde localStorage de la progression |
| progression.js | skins, capacités, compétences, succès, missions du jour |
| models.js | modèles 3D procéduraux (perso articulé, PNJ, voitures, décor) |
| city.js | génération des 6×6 pâtés de maisons, routes, collisions, destruction |
| npc.js | foule instanciée + IA (errance, fuite, chasse) |
| vehicles.js | voitures/motos garées conduisibles + trafic |
| pickups.js | potions, éclairs, boucliers, pièces, Zgegs d'Or secrets |
| player.js | joueur : mouvement, croc, croissance, capacités, conduite |
| boss.js | boss géants (charge, saut, K.O., dévoration) |
| quest.js | missions en partie + événements aléatoires |
| input.js | joystick virtuel, boutons, caméra tactile, clavier |
| ui.js | HUD, minicarte, menus |
| game.js | boucle, caméra 3e personne, états |

## Pour aller sur les stores
Emballer le dossier avec Capacitor (`npx cap add android / ios`) — aucune dépendance native.
Note : three.js r128 est chargé depuis cdnjs ; pour un build hors ligne, copier `three.min.js` en local.

## Jouer en ligne (GitHub Pages)
Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
Le jeu sera alors sur `https://<ton-pseudo>.github.io/bite-city/`.
