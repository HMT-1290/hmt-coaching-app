// Reconnaître des aliments écrits à la volée : « poulet, courgettes et du riz ».
//
// Pourquoi une table de synonymes et pas seulement une recherche floue : les noms du
// catalogue sont des noms de table nutritionnelle (« Blanc de poulet (cuit) »), pas des
// mots qu'on dicte devant un frigo. Personne ne dit « escalope de dinde (cuite) », on dit
// « dinde ». Sans la table, la moitié des mots d'une liste dictée tomberaient à côté.
//
// La dictée passe par le micro du clavier (iPhone, Android) et arrive ici comme du texte
// ordinaire : rien de spécial à prévoir, sinon tolérer la ponctuation et les liaisons que
// la dictée produit (« du riz », « des œufs », « et puis »).

import { FOODS } from './foods';

const pliage = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .toLowerCase()
    .trim();

/** Mots vides : articles, liaisons et scories de dictée. */
const VIDES = new Set([
  'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'et', 'puis', 'aussi', 'avec', 'd', 'l',
  'j', 'ai', "j'ai", 'il', 'me', 'reste', 'du', 'au', 'aux', 'en', 'dans', 'mon', 'ma', 'mes',
  'frigo', 'placard', 'congelateur', 'quelques', 'peu', 'beaucoup', 'encore', 'plus', 'cuit',
  'cuite', 'cuits', 'cuites', 'cru', 'crue', 'nature', 'frais', 'fraiche',
]);

/**
 * Les mots qu'on emploie vraiment, rangés par identifiant du catalogue.
 * Les clés sont pliées (sans accent, minuscules) au chargement.
 * L'ordre n'importe pas : la recherche se fait du plus long au plus court, pour que
 * « patate douce » gagne contre « patate », et « lait de coco » contre « lait ».
 */
const SYNONYMES: Record<string, string[]> = {
  chicken: ['poulet', 'blanc de poulet', 'filet de poulet', 'escalope de poulet'],
  chickenthigh: ['cuisse de poulet', 'cuisses de poulet', 'haut de cuisse'],
  turkey: ['dinde', 'escalope de dinde'],
  beef5: ['boeuf hache', 'viande hachee', 'hache de boeuf'],
  beefsteak: ['steak', 'entrecote', 'faux filet', 'boeuf'],
  porkfilet: ['porc', 'filet de porc', 'filet mignon'],
  ham: ['jambon'],
  salmon: ['saumon', 'pave de saumon'],
  smokedsalmon: ['saumon fume'],
  cod: ['cabillaud', 'morue', 'dos de cabillaud'],
  tuna: ['thon', 'boite de thon'],
  sardines: ['sardines', 'sardine'],
  mackerel: ['maquereau', 'maquereaux'],
  trout: ['truite', 'truites'],
  shrimp: ['crevettes', 'crevette', 'gambas'],
  eggs: ['oeufs', 'oeuf', 'des oeufs'],
  tofu: ['tofu'],
  tempeh: ['tempeh'],
  seitan: ['seitan'],
  lentils: ['lentilles', 'lentille'],
  chickpeas: ['pois chiches', 'pois chiche'],
  redbeans: ['haricots rouges', 'haricot rouge'],
  whitebeans: ['haricots blancs', 'haricot blanc', 'cocos'],
  edamame: ['edamame', 'edamames', 'feves de soja'],
  whey: ['whey', 'proteine en poudre', 'proteine whey'],
  vegprot: ['proteine vegetale'],

  skyr: ['skyr'],
  cottage: ['cottage', 'cottage cheese'],
  greek: ['yaourt grec', 'yogourt grec'],
  fromageblanc: ['fromage blanc', 'seré', 'sere'],
  ricotta: ['ricotta'],
  soyyog: ['yaourt au soja', 'yaourt soja'],
  kefir: ['kefir'],
  milk: ['lait'],
  soymilk: ['boisson soja', 'lait de soja'],
  feta: ['feta'],
  mozza: ['mozzarella', 'mozza'],
  gruyere: ['gruyere', 'fromage rape', 'emmental'],
  parmesan: ['parmesan', 'parmigiano'],

  oats: ['flocons davoine', 'avoine', 'flocons d avoine', 'porridge'],
  muesli: ['muesli'],
  granola: ['granola'],
  rice: ['riz', 'basmati'],
  ricenoodles: ['nouilles de riz', 'nouilles'],
  quinoa: ['quinoa'],
  buckwheat: ['sarrasin', 'ble noir'],
  bulgur: ['boulgour', 'bulgur'],
  couscous: ['couscous', 'semoule'],
  polenta: ['polenta'],
  pasta: ['pates', 'spaghetti', 'penne', 'coquillettes', 'macaroni', 'tagliatelles'],
  potato: ['pommes de terre', 'pomme de terre', 'patates', 'patate'],
  sweetpotato: ['patate douce', 'patates douces'],
  bread: ['pain', 'pain complet', 'tartines'],
  ryebread: ['pain de seigle', 'seigle'],
  wrap: ['wrap', 'wraps', 'galette de ble'],
  tortilla: ['tortilla', 'tortillas'],
  ricecake: ['galettes de riz', 'galette de riz'],
  corn: ['mais'],
  peas: ['petits pois', 'petit pois'],

  spinach: ['epinards', 'epinard'],
  tomato: ['tomates', 'tomate', 'tomates cerises'],
  broccoli: ['brocoli', 'brocolis'],
  greenbeans: ['haricots verts', 'haricot vert'],
  salad: ['salade', 'crudites', 'laitue', 'mache', 'roquette'],
  roastveg: ['legumes rotis'],
  soup: ['soupe', 'potage'],
  zucchini: ['courgette', 'courgettes'],
  pepper: ['poivron', 'poivrons'],
  carrot: ['carottes', 'carotte'],
  onion: ['oignon', 'oignons', 'echalote'],
  garlic: ['ail', 'gousse dail'],
  mushroom: ['champignons', 'champignon', 'champignons de paris'],
  eggplant: ['aubergine', 'aubergines'],
  cauliflower: ['chou fleur', 'chou-fleur'],
  cabbage: ['chou', 'chou blanc', 'chou rouge'],
  cucumber: ['concombre', 'concombres'],
  leek: ['poireau', 'poireaux'],
  squash: ['courge', 'butternut', 'potiron'],
  beetroot: ['betterave', 'betteraves'],
  fennel: ['fenouil'],
  celery: ['celeri', 'celeri branche'],
  asparagus: ['asperges', 'asperge'],
  brusselsprout: ['choux de bruxelles', 'chou de bruxelles'],

  banana: ['banane', 'bananes'],
  apple: ['pomme', 'pommes'],
  pear: ['poire', 'poires'],
  berries: ['fruits rouges', 'framboises', 'framboise'],
  strawberry: ['fraises', 'fraise'],
  blueberry: ['myrtilles', 'myrtille'],
  mango: ['mangue', 'mangues'],
  pineapple: ['ananas'],
  grapes: ['raisin', 'raisins'],
  lemon: ['citron', 'citrons', 'citron vert'],
  peach: ['peche', 'peches', 'nectarine'],
  kiwi: ['kiwi', 'kiwis'],
  orange: ['orange', 'oranges'],
  dates: ['dattes', 'datte'],
  raisins: ['raisins secs'],

  olive: ['huile dolive', 'huile d olive', 'huile'],
  rapeoil: ['huile de colza', 'colza'],
  olives: ['olives'],
  almonds: ['amandes', 'amande'],
  walnut: ['noix', 'cerneaux de noix'],
  cashew: ['noix de cajou', 'cajou'],
  nuts: ['fruits secs', 'noix melangees'],
  pumpkinseed: ['graines de courge'],
  sunflowerseed: ['graines de tournesol', 'tournesol'],
  flaxseed: ['graines de lin', 'lin'],
  chia: ['chia', 'graines de chia'],
  tahini: ['tahini', 'puree de sesame'],
  pb: ['beurre de cacahuete', 'cacahuete', 'cacahuetes'],
  avocado: ['avocat', 'avocats'],
  hummus: ['houmous', 'hummus'],
  coconutmilk: ['lait de coco'],
  honey: ['miel'],
  choco: ['chocolat', 'chocolat noir'],
};

/**
 * Même nettoyage des deux côtés, et c'est tout l'enjeu : si on retire « de » de ce que
 * la personne écrit mais pas du lexique, « lait de coco » devient « lait coco » d'un
 * côté et reste « lait de coco » de l'autre, les deux ne se rencontrent jamais, et le
 * lait de coco finit reconnu comme du lait. C'est exactement ce qui arrivait le 10.12.
 */
const nettoyer = (s: string) =>
  pliage(s)
    .split(/[\s']+/)
    .filter((m) => m && !VIDES.has(m))
    .join(' ');

/** Tous les libellés reconnus, du plus long au plus court. Construit une seule fois. */
const LEXIQUE: { terme: string; id: string }[] = (() => {
  const out: { terme: string; id: string }[] = [];
  for (const [id, mots] of Object.entries(SYNONYMES)) for (const m of mots) out.push({ terme: nettoyer(m), id });
  // Le nom officiel du catalogue reste reconnu : quelqu'un peut recopier « Skyr nature ».
  for (const f of FOODS) out.push({ terme: nettoyer(f.name.replace(/\s*\([^)]*\)/g, '')), id: f.id });
  return out.filter((e) => e.terme).sort((a, b) => b.terme.length - a.terme.length);
})();

export type Lecture = { ids: string[]; inconnus: string[] };

/**
 * Lit une liste écrite ou dictée et en sort des identifiants d'aliments.
 *
 * Les termes non reconnus sont RENDUS, jamais avalés en silence : quelqu'un qui écrit
 * « coquilles Saint-Jacques » doit savoir que l'app ne les connaît pas, sinon il croit
 * que ses propositions en tiennent compte.
 */
export function lireAliments(texte: string): Lecture {
  const ids = new Set<string>();
  const inconnus: string[] = [];
  // On coupe sur la ponctuation et sur les liaisons parlées, pas sur l'espace : beaucoup
  // d'aliments s'écrivent en deux mots (« patate douce », « pois chiches »).
  const morceaux = texte
    .split(/[,;\n/+]|\bet\b|\bpuis\b|\bavec\b/i)
    .map((m) => pliage(m))
    .filter(Boolean);

  for (const brut of morceaux) {
    // On retire les quantités et unités : « 200 g de poulet » doit rendre le poulet.
    const sansQuantite = brut.replace(/\b\d+([.,]\d+)?\s*(g|gr|kg|ml|cl|l)?\b/g, ' ').trim();
    const nettoye = nettoyer(sansQuantite);
    if (!nettoye) continue;

    const trouve = LEXIQUE.find((e) => e.terme === nettoye)
      ?? LEXIQUE.find((e) => nettoye.includes(e.terme) || e.terme.includes(nettoye));
    if (trouve) ids.add(trouve.id);
    else inconnus.push(sansQuantite.trim());
  }
  return { ids: [...ids], inconnus };
}
