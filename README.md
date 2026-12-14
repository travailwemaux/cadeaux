# Cadeaux

Application web, pensée pour ordinateur, pour préparer les cadeaux des enfants par événement : qui offre quoi à qui,
qui a payé (un parent ou le compte commun) et qui doit rembourser qui.
Les deux parents se connectent chacun avec leur compte et voient tout.

## Utilisation

1. **Membres** : ajoutez les enfants et les adultes (les deux parents compris).
2. **Événement** : un nom, les enfants concernés et les participants.
3. **Tableau** : créez des cadeaux, puis glissez-les dans la case d'un enfant et d'un participant.
   La ligne « Commun » sert aux cadeaux offerts à plusieurs enfants.
   Glisser une carte vers une autre colonne permet de la déplacer ou de la partager.
   Un clic ouvre la fiche : prix, payeur, parts, image.
4. **Récapitulatif** : qui doit combien, remboursements (partiels possibles), dépenses et totaux.

Le prix n'est obligatoire qu'une fois le cadeau acheté (« Payé par »).
Quand le compte commun paie, les parts des parents sont considérées comme payées.

## Passer à la version « ordinateur »

Une seule fois, si l'application était déjà en ligne. Les données de l'ancienne version ne sont pas reprises.

1. **Firestore → Règles** : remplacez tout par le contenu de [`firestore.rules`](firestore.rules), puis **Publier**.
2. Mettez en ligne la nouvelle version, puis attendez une dizaine de minutes (cache de GitHub Pages).
3. **Firestore → Données** : supprimez les collections `membres`, `evenements`, `cadeaux` et `reglements`.
   **Ne supprimez pas `roles`.** D'anciens remboursements laissés en place fausseraient les dettes.
4. Dans l'application, recréez les membres, avec pour les parents les mêmes prénoms que leur `membreId` dans `roles`.

## Mise en route

Comptez une quinzaine de minutes. Tout tient dans les offres gratuites de Firebase et de GitHub.

### 1. Projet Firebase

1. Sur <https://console.firebase.google.com>, créez un projet (offre **Spark**). Google Analytics est inutile.
2. **Firestore Database** → *Créer une base de données* → région **européenne** → **mode production**.
3. **Authentication** → *Commencer* → activez **Adresse e-mail/Mot de passe**.
4. **Authentication → Users** → *Ajouter un utilisateur*, deux fois : un compte pour chaque parent.
5. **Authentication → Settings → User actions** : décochez **Enable create (sign-up)**.

### 2. Rôles

Dans **Firestore**, créez la collection `roles`. Pour chaque compte, ajoutez un document dont l'**identifiant est l'UID** du compte (colonne *User UID* dans Authentication), avec deux champs de type chaîne :

| Champ | Valeur (pour chacun des deux comptes) |
|---|---|
| `role` | `admin` |
| `membreId` | le prénom de la personne, en minuscules, sans accents |

Exemple : pour « Éloïse », `membreId` vaut `eloise`. Les espaces deviennent des tirets.

> Si un `membreId` ne correspond à aucun membre, l'application refuse d'enregistrer des cadeaux : les comptes entre parents seraient faux.

### 3. Règles d'accès

**Firestore → Règles** : remplacez tout par le contenu du fichier [`firestore.rules`](firestore.rules), puis **Publier**.

### 4. Configuration

**Paramètres du projet → Vos applications → Web (`</>`)** : enregistrez une application et copiez l'objet `firebaseConfig` dans `js/config.js`.
Ces valeurs ne sont pas secrètes : la protection vient des règles.

### 5. GitHub Pages

1. Créez un dépôt **public** vide, ajoutez-le (`git remote add origin <adresse>`), puis envoyez le projet sur sa branche `main` : `git push -u origin HEAD:main`.
2. **Settings → Pages** → *Deploy from a branch* → `main`, dossier `/ (root)`.
3. Dans Firebase, **Authentication → Settings → Authorized domains**, ajoutez `<votre-compte>.github.io`.

### 6. Première utilisation

Ouvrez l'adresse de la page sur l'ordinateur et connectez-vous.
Ajoutez d'abord les **membres** (les parents avec les mêmes prénoms que dans les rôles), puis un événement et les cadeaux.

## Développement

Il faut Node, Python et Java 21 (pour les émulateurs Firebase). Sur `localhost`, l'application utilise toujours les émulateurs.

```
npm install
npm test                # calculs, tableau et dettes
npm run test:firebase   # droits d'accès et base de données
npm run emulateurs      # puis, dans deux autres terminaux :
npm run seed            # données d'essai
npm run serve           # http://localhost:5500
```
