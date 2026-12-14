// Photo d'un membre : carré au centre, réduit, enregistré en texte avec le membre.
const COTE_MAX = 256;
const ILLISIBLE = 'Ce fichier n’est pas une image lisible. Essayez un JPEG ou un PNG.';

export function cadrageCarre(largeur, hauteur) {
  const cote = Math.min(largeur, hauteur);
  return {
    sx: Math.floor((largeur - cote) / 2),
    sy: Math.floor((hauteur - cote) / 2),
    cote,
    taille: Math.min(cote, COTE_MAX),
  };
}

const GRAND_COTE_MAX = 320;

export function cadrageEntier(largeur, hauteur) {
  const echelle = Math.min(1, GRAND_COTE_MAX / Math.max(largeur, hauteur));
  return { largeur: Math.round(largeur * echelle), hauteur: Math.round(hauteur * echelle) };
}

async function ouvrir(fichier) {
  try {
    return await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(ILLISIBLE);
  }
}

// Dessine la partie « source » de l'image dans un JPEG de la taille voulue.
function enJpeg(image, [sx, sy, sl, sh], largeur, hauteur) {
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const dessin = toile.getContext('2d');
  // Le JPEG n'a pas de transparence : sans fond blanc, un PNG transparent devient noir.
  dessin.fillStyle = '#fff';
  dessin.fillRect(0, 0, largeur, hauteur);
  dessin.imageSmoothingQuality = 'high';
  dessin.drawImage(image, sx, sy, sl, sh, 0, 0, largeur, hauteur);
  image.close();
  return toile.toDataURL('image/jpeg', 0.85);
}

// Photo d'un membre : recadrée en carré.
export async function reduirePhoto(fichier) {
  const image = await ouvrir(fichier);
  const { sx, sy, cote, taille } = cadrageCarre(image.width, image.height);
  return enJpeg(image, [sx, sy, cote, cote], taille, taille);
}

// Image d'un cadeau : entière.
export async function reduireImage(fichier) {
  const image = await ouvrir(fichier);
  const { largeur, hauteur } = cadrageEntier(image.width, image.height);
  return enJpeg(image, [0, 0, image.width, image.height], largeur, hauteur);
}
