// Copie d'une image donnée par son lien : elle reste affichée même si la page d'origine la retire.
import { reduireImage } from './photo.js';

// La plupart des sites interdisent de lire leurs images : ce service public les redimensionne et l'autorise.
export const urlRelais = (lien) =>
  `https://wsrv.nl/?url=${encodeURIComponent(lien)}&w=320&h=320&fit=inside&we&output=jpg&bg=white`;

// L'image réduite, enregistrable avec la fiche, ou null si la copie est impossible.
export async function copierImage(lien, { recuperer = globalThis.fetch, reduire = reduireImage } = {}) {
  if (!/^https:\/\//i.test(lien)) return null;
  try {
    // « no-referrer » : le service n'apprend pas l'adresse de ce site.
    const reponse = await recuperer(urlRelais(lien), { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
    if (!reponse.ok) return null;
    const image = await reponse.blob();
    return image.type.startsWith('image/') ? await reduire(image) : null;
  } catch {
    return null;
  }
}
