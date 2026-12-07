// Lecture d'un export Kinvent (PDF) — reconnaissance de caractères, dans le navigateur.
//
// Pourquoi reconnaître des images plutôt que lire du texte comme pour le Biody :
// Kinvent n'exporte pas un document, il exporte des captures d'écran de son application.
// Vérifié le 07.12 sur un export réel de 11 pages : zéro caractère extractible. Ce qu'on
// voit comme « 28.2 kg » est un dessin. Il faut donc redessiner chaque page, puis la relire.
//
// Deux règles qui tiennent ce fichier :
//   1. Le PDF ne sort pas du navigateur. Il n'est envoyé à aucun service. Seuls les
//      outils et le modèle de langue français sont téléchargés.
//   2. Ces outils sont chargés à la demande depuis un CDN, et JAMAIS empaquetés dans
//      l'app : ils pèsent plusieurs mégaoctets, alourdiraient tous les écrans pour une
//      fonction que seul le coach utilise, et le 29.11 a montré ce que coûte un fichier
//      lourd qui bloque le démarrage.
//
// L'analyse du texte vit à côté, dans kinvent-parse.ts, pour être vérifiable sans
// navigateur ni PDF.

import { analyserExport, type TestLu } from './kinvent-parse';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

export type { TestLu };

/** Charge un script externe une seule fois et rend la variable globale qu'il installe. */
function script(url: string, global: string): Promise<unknown> {
  const w = window as unknown as Record<string, unknown>;
  if (w[global]) return Promise.resolve(w[global]);
  return new Promise((ok, non) => {
    const el = document.createElement('script');
    el.src = url;
    el.onload = () => (w[global] ? ok(w[global]) : non(new Error(global + ' absent')));
    el.onerror = () => non(new Error('chargement impossible : ' + url));
    document.head.appendChild(el);
  });
}

type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
};
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };

/**
 * Redessine chaque page du PDF en image.
 *
 * L'échelle n'est pas fixe, et ça compte. Vérifié le 07.12 : à l'échelle 2, un export
 * Kinvent récent rendait 16 mesures sur 24, et lisait « 19.51 » là où il y avait 19.5.
 * Le paragraphe de synthèse, écrit petit, passait sous le seuil de lisibilité — or
 * c'est lui qui porte la moitié des mesures. On vise donc une largeur de rendu fixe,
 * quelle que soit la taille de page déclarée par le PDF, bornée pour ne pas fabriquer
 * une image que le navigateur refuserait.
 */
const LARGEUR_VISEE = 2400;
async function pagesEnImages(fichier: ArrayBuffer, onEtape?: (fait: number, total: number) => void): Promise<string[]> {
  const mod = (await import(/* webpackIgnore: true */ /* @vite-ignore */ PDFJS)) as unknown as {
    getDocument: (o: { data: ArrayBuffer }) => { promise: Promise<PdfDoc> };
    GlobalWorkerOptions: { workerSrc: string };
  };
  mod.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const pdf = await mod.getDocument({ data: fichier }).promise;
  const images: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const nature = page.getViewport({ scale: 1 });
    const echelle = Math.min(6, Math.max(2, LARGEUR_VISEE / (nature.width || 1200)));
    const vue = page.getViewport({ scale: echelle });
    const toile = document.createElement('canvas');
    toile.width = Math.ceil(vue.width);
    toile.height = Math.ceil(vue.height);
    const ctx = toile.getContext('2d');
    if (!ctx) throw new Error('canvas indisponible');
    await page.render({ canvasContext: ctx, viewport: vue }).promise;
    images.push(toile.toDataURL('image/png'));
    onEtape?.(n, pdf.numPages);
  }
  return images;
}

type Tesseract = {
  createWorker: (langue: string) => Promise<{
    recognize: (image: string) => Promise<{ data: { text: string } }>;
    terminate: () => Promise<void>;
  }>;
};

/** Reconnaît le texte de chaque image. Le modèle français est téléchargé une fois par navigateur. */
async function imagesEnTexte(images: string[], onEtape?: (fait: number, total: number) => void): Promise<string[]> {
  const T = (await script(TESSERACT, 'Tesseract')) as Tesseract;
  const ouvrier = await T.createWorker('fra');
  try {
    const textes: string[] = [];
    for (let i = 0; i < images.length; i++) {
      const r = await ouvrier.recognize(images[i]);
      textes.push(r.data.text);
      onEtape?.(i + 1, images.length);
    }
    return textes;
  } finally {
    await ouvrier.terminate();
  }
}

export type Avancement = { etape: 'pdf' | 'lecture'; fait: number; total: number };

/** Chaîne complète : PDF → images → texte → tests proposés. */
export async function lireExportKinvent(fichier: ArrayBuffer, onAvancement?: (a: Avancement) => void): Promise<TestLu[]> {
  const images = await pagesEnImages(fichier, (fait, total) => onAvancement?.({ etape: 'pdf', fait, total }));
  const textes = await imagesEnTexte(images, (fait, total) => onAvancement?.({ etape: 'lecture', fait, total }));
  return analyserExport(textes);
}
