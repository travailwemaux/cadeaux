# Cadeaux

Application web pour préparer les cadeaux de la famille, sur ordinateur comme sur téléphone.
Les deux parents se connectent chacun avec leur compte et voient tout.

## Utilisation

Le menu à gauche donne accès aux pages. Sur un écran étroit, il s'ouvre avec ☰.

- **Membres** : « + Ajouter un membre », un prénom et, si vous voulez, une photo choisie sur l'appareil.
  Elle est recadrée en carré et réduite automatiquement.
  Ajoutez les deux parents avec les mêmes prénoms que leur `membreId` dans `roles` (voir plus bas).
- **Idées cadeaux** : notez à tout moment une idée pour un membre, avec son prix et une image si vous voulez.
  Si le cadeau est déjà acheté, indiquez l'« Acheteur » (le prix devient obligatoire) : « Payé par » sera prérempli.
  Une image ajoutée par un lien est copiée en petit (320 px) et enregistrée avec la fiche, pour rester visible
  si le site la retire. La copie passe par le service `wsrv.nl`, qui voit donc l'adresse de l'image.
  Pour une image ajoutée avant cela, ouvrez la fiche puis « Enregistrer ».
  Laissez « Pour » vide pour un cadeau déjà acheté sans destinataire : il est rangé dans « À offrir »
  et proposé à tous au moment d'ajouter un cadeau.
  Une idée placée dans un événement affiche le nom de cet événement.
- **Événements** : « + Nouvel événement », puis choisissez qui reçoit et qui offre.
  Sur la page de l'événement, « + Ajouter un cadeau » propose les idées en réserve ou un nouveau cadeau.
  La fiche règle le prix, le payeur, les bénéficiaires, les donateurs et leurs parts.
- **Répartition** (onglet d'un événement) : un tableau qui montre qui offre quel cadeau à qui. Touchez un cadeau
  pour ouvrir sa fiche.
- **Dépenses et remboursements** (onglet d'un événement) : total acheté, reste à acheter, qui a payé et qui doit
  quoi, avec les cadeaux concernés. « Remboursé » enregistre la somme affichée (elle n'est pas modifiable) ; « Annuler » revient en arrière. Quand le compte commun
  paie, les parts des parents sont considérées comme réglées.
- **Tableau de bord** (page d'accueil) : choisissez un événement pour voir le budget, qui offre à qui et ce qui
  reste à faire (à acheter, personnes sans cadeau, remboursements).

Le prix n'est obligatoire qu'une fois le cadeau acheté (« Payé par »). On ne s'offre pas un cadeau à soi-même.

## Mettre à jour une application déjà en ligne

1. **Firestore → Règles** : remplacez tout par le contenu de [`firestore.rules`](firestore.rules), puis **Publier**
   (la réserve d'idées a ses propres droits).
2. Mettez en ligne la nouvelle version, puis attendez une dizaine de minutes (cache de GitHub Pages).
3. **Firestore → Données** : si les collections `evenements`, `cadeaux` ou `reglements` contiennent des données
   de l'ancienne version, supprimez-les. **Ne supprimez pas `roles`.**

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

> Si un `membreId` ne correspond à aucun membre, la page **Membres** le signale.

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

Ouvrez l'adresse de la page et connectez-vous.
Ajoutez d'abord les deux parents, avec les mêmes prénoms que dans les rôles, puis les autres membres.

## Développement

Il faut Node, Python et Java 21 (pour les émulateurs Firebase). Sur `localhost`, l'application utilise toujours les émulateurs.

```
npm install
npm test                # calculs
npm run test:firebase   # droits d'accès et base de données
npm run emulateurs      # puis, dans deux autres terminaux :
npm run seed            # données d'essai
npm run serve           # http://localhost:5500
```
