# Cadeaux

Petite application web mobile pour suivre les cadeaux par événement : qui les a achetés et qui rembourse qui.
Deux comptes (les parents) saisissent tous les deux ; aucun ne voit les cadeaux qui lui sont destinés.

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

> Si un `membreId` ne correspond à aucun membre, l'application refuse d'enregistrer des cadeaux : c'est ce qui protège la surprise.
> Après l'ajout ou la correction d'un rôle, chacun doit ouvrir l'application une fois : elle met alors à jour les cadeaux déjà saisis.

### 3. Règles d'accès

**Firestore → Règles** : remplacez tout par le contenu du fichier [`firestore.rules`](firestore.rules), puis **Publier**.

### 4. Configuration

**Paramètres du projet → Vos applications → Web (`</>`)** : enregistrez une application et copiez l'objet `firebaseConfig` dans `js/config.js`.
Ces valeurs ne sont pas secrètes : la protection vient des règles.

### 5. GitHub Pages

1. Créez un dépôt **public** vide, ajoutez-le (`git remote add origin <adresse>`), puis envoyez le projet sur sa branche `main` : `git push -u origin HEAD:main`.
2. **Settings → Pages** → *Deploy from a branch* → `main`, dossier `/ (root)`.
3. Dans Firebase, **Authentication → Settings → Authorized domains**, ajoutez `<votre-compte>.github.io`.

### 6. Sur le téléphone

Ouvrez l'adresse de la page, connectez-vous, puis *Ajouter à l'écran d'accueil* depuis le menu du navigateur.
Ajoutez d'abord les **membres** (avec les mêmes prénoms que dans les rôles), puis un événement et les cadeaux.

## Développement

Il faut Node, Python et Java 21 (pour les émulateurs Firebase). Sur `localhost`, l'application utilise toujours les émulateurs.

```
npm install
npm test                # calculs et règles de saisie
npm run test:firebase   # droits d'accès et base de données
npm run emulateurs      # puis, dans deux autres terminaux :
npm run seed            # données d'essai
npm run serve           # http://localhost:5500
```
