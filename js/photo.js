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

export async function reduirePhoto(fichier) {
  let image;
  try {
    image = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(ILLISIBLE);
  }
  const { sx, sy, cote, taille } = cadrageCarre(image.width, image.height);
  const toile = document.createElement('canvas');
  toile.width = taille;
  toile.height = taille;
  const dessin = toile.getContext('2d');
  // Le JPEG n'a pas de transparence : sans fond blanc, un PNG transparent devient noir.
  dessin.fillStyle = '#fff';
  dessin.fillRect(0, 0, taille, taille);
  dessin.imageSmoothingQuality = 'high';
  dessin.drawImage(image, sx, sy, cote, cote, 0, 0, taille, taille);
  image.close();
  return toile.toDataURL('image/jpeg', 0.85);
}
