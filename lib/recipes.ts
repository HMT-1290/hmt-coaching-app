// Recettes « j'ai ça dans mon frigo » — HMT, 10.12.
//
// Pourquoi une bibliothèque et pas une IA : décidé par Eric le 10.12. Une recherche dans
// une bibliothèque est gratuite, instantanée, marche hors ligne, et chaque recette est
// relue avant d'arriver chez un client. Une IA aurait coûté à chaque demande, aurait
// exigé une clé hébergée côté serveur, et aurait servi des recettes que personne n'a lues.
//
// Chaque recette pointe vers les identifiants de `lib/foods.ts`, donc les macros se
// calculent toutes seules et restent cohérentes avec le reste de l'app. Une recette qui
// cite un aliment inexistant est attrapée par `verifierRecettes()` plus bas, appelée par
// l'écran en développement : une faute de frappe dans un identifiant ne doit pas se
// traduire par une recette muette à l'écran.

import { foodById, FOODS, macrosFor } from './foods';
import { MEALS, type Targets } from './mealplan';
import type { IdeaGoal, IdeaSlot } from './ideas';

export type Recipe = {
  id: string;
  title: string;
  goals: IdeaGoal[];
  slot: IdeaSlot;
  minutes: number;
  items: [string, number][];
  steps: string[];
};

/**
 * Le fond de placard : on ne demande pas à quelqu'un s'il a de l'huile ou du sel.
 * Ces ingrédients comptent dans les macros mais jamais dans la correspondance, sinon
 * toutes les recettes paraîtraient incomplètes pour une cuillère d'huile.
 */
export const PLACARD = new Set(['olive', 'rapeoil', 'honey']);

const r = (
  id: string,
  title: string,
  goals: IdeaGoal[],
  slot: IdeaSlot,
  minutes: number,
  items: [string, number][],
  steps: string[],
): Recipe => ({ id, title, goals, slot, minutes, items, steps });

export const RECIPES: Recipe[] = [
  // ---------------------------------------------------------------- PETITS-DÉJEUNERS
  r('pdj-skyr-myrtilles', 'Skyr, myrtilles et graines de courge', ['loss', 'maintain'], 'breakfast', 5,
    [['skyr', 250], ['blueberry', 100], ['pumpkinseed', 15]],
    ['Verse le skyr dans un bol.', 'Ajoute les myrtilles et les graines de courge.', 'Un filet de miel si tu veux, pas plus d’une cuillère à café.']),
  r('pdj-omelette-champignons', 'Omelette aux champignons et épinards', ['loss', 'sarco', 'maintain'], 'breakfast', 12,
    [['eggs', 150], ['mushroom', 100], ['spinach', 60], ['olive', 5]],
    ['Fais suer les champignons 5 min à l’huile, ajoute les épinards.', 'Verse les œufs battus, cuis à feu doux 4 min.', 'Plie l’omelette, sel, poivre.']),
  r('pdj-porridge-banane', 'Porridge avoine, banane et beurre de cacahuète', ['gain', 'maintain'], 'breakfast', 10,
    [['oats', 70], ['milk', 250], ['banana', 120], ['pb', 20]],
    ['Chauffe l’avoine et le lait 5 min en remuant.', 'Écrase la banane dedans en fin de cuisson.', 'Termine par le beurre de cacahuète.']),
  r('pdj-fromageblanc-granola', 'Fromage blanc, granola et poire', ['gain', 'sarco'], 'breakfast', 4,
    [['fromageblanc', 250], ['granola', 50], ['pear', 160]],
    ['Coupe la poire en dés.', 'Mélange au fromage blanc, couvre de granola.']),
  r('pdj-oeufs-pain-seigle', 'Œufs brouillés sur pain de seigle', ['sarco', 'maintain'], 'breakfast', 10,
    [['eggs', 150], ['ryebread', 80], ['tomato', 100], ['olive', 5]],
    ['Bats les œufs, cuis-les à feu très doux en remuant sans arrêt.', 'Grille le pain, pose les œufs dessus.', 'Sers avec les tomates en tranches.']),
  r('pdj-smoothie-whey', 'Smoothie whey, fruits rouges et avoine', ['gain', 'loss'], 'breakfast', 4,
    [['whey', 30], ['berries', 120], ['oats', 40], ['milk', 250]],
    ['Mets tout dans le blender.', 'Mixe 30 secondes.', 'Bois dans l’heure qui suit, sinon l’avoine épaissit.']),
  r('pdj-cottage-peche', 'Cottage cheese, pêche et graines de lin', ['loss', 'sarco'], 'breakfast', 4,
    [['cottage', 220], ['peach', 140], ['flaxseed', 10]],
    ['Coupe la pêche en quartiers.', 'Dépose sur le cottage cheese, saupoudre de lin moulu.']),
  r('pdj-pancakes-avoine', 'Pancakes avoine et œuf', ['gain', 'maintain'], 'breakfast', 15,
    [['oats', 60], ['eggs', 120], ['banana', 120], ['rapeoil', 5]],
    ['Mixe l’avoine, les œufs et la banane.', 'Cuis 4 petits pancakes 2 min par face.', 'Sers nature ou avec un peu de miel.']),
  r('pdj-tartine-avocat-oeuf', 'Tartine avocat et œuf poché', ['maintain', 'sarco'], 'breakfast', 12,
    [['bread', 80], ['avocado', 80], ['eggs', 120], ['lemon', 10]],
    ['Poche les œufs 3 min dans l’eau frémissante vinaigrée.', 'Écrase l’avocat avec le citron sur le pain grillé.', 'Pose les œufs dessus, sel, poivre.']),
  r('pdj-muesli-kefir', 'Muesli au kéfir et raisin', ['maintain'], 'breakfast', 4,
    [['muesli', 60], ['kefir', 250], ['grapes', 100]],
    ['Verse le kéfir sur le muesli.', 'Ajoute le raisin coupé en deux.']),
  r('pdj-ricotta-fraises', 'Ricotta, fraises et noix', ['sarco', 'maintain'], 'breakfast', 5,
    [['ricotta', 180], ['strawberry', 150], ['walnut', 20]],
    ['Fouette la ricotta à la fourchette pour l’alléger.', 'Ajoute les fraises coupées et les noix concassées.']),
  r('pdj-shakshuka', 'Shakshuka express', ['loss', 'maintain'], 'breakfast', 18,
    [['eggs', 120], ['tomato', 250], ['pepper', 100], ['onion', 60], ['olive', 8]],
    ['Fais revenir oignon et poivron 8 min.', 'Ajoute les tomates concassées, laisse réduire 5 min.', 'Casse les œufs dessus, couvre, 4 min.']),

  // ------------------------------------------------------------ COLLATIONS DU MATIN
  r('col-oeufs-crudites', 'Œufs durs et bâtonnets de légumes', ['loss', 'sarco'], 'snack', 12,
    [['eggs', 120], ['carrot', 100], ['cucumber', 100]],
    ['Cuis les œufs 9 min à l’eau bouillante.', 'Taille carotte et concombre en bâtonnets.']),
  r('col-skyr-amandes', 'Skyr et amandes', ['loss'], 'snack', 2,
    [['skyr', 170], ['almonds', 15]],
    ['Mélange, c’est tout.']),
  r('col-pomme-pb', 'Pomme et beurre de cacahuète', ['gain', 'maintain'], 'snack', 3,
    [['apple', 150], ['pb', 20]],
    ['Coupe la pomme en quartiers.', 'Trempe dans le beurre de cacahuète.']),
  r('col-houmous-legumes', 'Houmous et légumes croquants', ['loss', 'maintain'], 'snack', 5,
    [['hummus', 80], ['carrot', 100], ['pepper', 80], ['celery', 60]],
    ['Taille les légumes en bâtonnets.', 'Sers avec le houmous.']),
  r('col-cottage-ananas', 'Cottage cheese et ananas', ['loss', 'sarco'], 'snack', 3,
    [['cottage', 200], ['pineapple', 120]],
    ['Coupe l’ananas en morceaux et mélange.']),
  r('col-saumon-fume-seigle', 'Pain de seigle au saumon fumé', ['sarco', 'maintain'], 'snack', 5,
    [['ryebread', 60], ['smokedsalmon', 60], ['lemon', 10]],
    ['Pose le saumon sur le pain.', 'Un trait de citron, du poivre.']),
  r('col-shake-vegetal', 'Shake protéine végétale et mangue', ['loss', 'gain'], 'snack', 3,
    [['vegprot', 30], ['mango', 150], ['soymilk', 250]],
    ['Mixe le tout 30 secondes.']),
  r('col-dattes-noix', 'Dattes et cerneaux de noix', ['gain'], 'snack', 2,
    [['dates', 40], ['walnut', 20]],
    ['Ouvre les dattes, glisse un cerneau dans chacune.']),
  r('col-jambon-tomates', 'Jambon et tomates cerises', ['loss'], 'snack', 3,
    [['ham', 70], ['tomato', 130]],
    ['Roule les tranches de jambon.', 'Sers avec les tomates.']),
  r('col-yaourt-grec-miel', 'Yaourt grec, miel et graines de tournesol', ['maintain', 'gain'], 'snack', 3,
    [['greek', 200], ['honey', 10], ['sunflowerseed', 15]],
    ['Mélange le miel au yaourt.', 'Parsème de graines.']),
  r('col-edamame', 'Edamame tièdes au sel', ['loss', 'sarco'], 'snack', 6,
    [['edamame', 150]],
    ['Plonge les edamame 4 min dans l’eau bouillante salée.', 'Égoutte, sale légèrement.']),
  r('col-galettes-fromageblanc', 'Galettes de riz au fromage blanc et radis', ['loss'], 'snack', 4,
    [['ricecake', 20], ['fromageblanc', 150], ['cucumber', 80]],
    ['Tartine les galettes de fromage blanc.', 'Pose les rondelles de concombre, poivre.']),
  // -------------------------------------------------------------------- DÉJEUNERS
  r('dej-poulet-quinoa-legumes', 'Poulet, quinoa et légumes rôtis', ['loss', 'maintain'], 'lunch', 30,
    [['chicken', 160], ['quinoa', 150], ['zucchini', 120], ['pepper', 100], ['olive', 8]],
    ['Taille les légumes, enfourne 20 min à 200 °C avec l’huile.', 'Poêle le poulet 6 min par face, laisse reposer 3 min.', 'Dresse sur le quinoa, sel, poivre, citron.']),
  r('dej-cabillaud-patate-haricots', 'Cabillaud, pommes de terre et haricots verts', ['loss', 'sarco'], 'lunch', 28,
    [['cod', 180], ['potato', 200], ['greenbeans', 200], ['olive', 8]],
    ['Cuis les pommes de terre 20 min à l’eau, les haricots 8 min à la vapeur.', 'Poêle le cabillaud 3 min par face à feu moyen.', 'Un filet d’huile et de citron à l’assiette.']),
  r('dej-bowl-tofu-riz', 'Bowl tofu, riz et brocoli', ['loss', 'maintain'], 'lunch', 25,
    [['tofu', 200], ['rice', 150], ['broccoli', 200], ['tahini', 15]],
    ['Fais dorer le tofu en dés 8 min sur toutes les faces.', 'Cuis le brocoli 6 min à la vapeur, il doit rester ferme.', 'Assemble sur le riz, nappe de tahini détendu à l’eau.']),
  r('dej-salade-thon-pois-chiches', 'Salade de thon, pois chiches et crudités', ['loss'], 'lunch', 12,
    [['tuna', 140], ['chickpeas', 120], ['salad', 150], ['tomato', 100], ['olive', 8]],
    ['Égoutte le thon et les pois chiches.', 'Mélange avec la salade et les tomates.', 'Vinaigrette huile-citron, sel, poivre.']),
  r('dej-boeuf-patate-douce', 'Bœuf haché, patate douce et épinards', ['gain', 'sarco'], 'lunch', 30,
    [['beef5', 180], ['sweetpotato', 250], ['spinach', 150], ['olive', 8]],
    ['Rôtis la patate douce en cubes 25 min à 200 °C.', 'Fais revenir le bœuf 6 min, ajoute les épinards en fin.', 'Assemble, sel, poivre.']),
  r('dej-saumon-lentilles', 'Saumon et lentilles à la carotte', ['sarco', 'maintain'], 'lunch', 30,
    [['salmon', 160], ['lentils', 220], ['carrot', 120], ['onion', 60], ['olive', 8]],
    ['Fais suer oignon et carotte en dés 8 min.', 'Ajoute les lentilles cuites, réchauffe 5 min.', 'Poêle le saumon 4 min côté peau, 2 min de l’autre.']),
  r('dej-wrap-poulet-avocat', 'Wrap poulet, avocat et crudités', ['maintain', 'gain'], 'lunch', 12,
    [['wrap', 60], ['chicken', 130], ['avocado', 70], ['salad', 60], ['tomato', 60]],
    ['Écrase l’avocat sur le wrap.', 'Garnis de poulet émincé et de crudités.', 'Roule serré, coupe en deux.']),
  r('dej-poke-saumon', 'Poke bowl saumon, riz et edamame', ['gain', 'maintain'], 'lunch', 20,
    [['salmon', 150], ['rice', 180], ['edamame', 100], ['cucumber', 80], ['avocado', 60]],
    ['Cuis le riz, laisse tiédir.', 'Coupe le saumon en cubes (saumon à cru : extra-frais, du jour).', 'Dispose tout en secteurs sur le riz.']),
  r('dej-chili-haricots', 'Chili haricots rouges et dinde', ['loss', 'maintain'], 'lunch', 35,
    [['turkey', 150], ['redbeans', 200], ['tomato', 200], ['pepper', 100], ['onion', 70], ['olive', 8]],
    ['Fais revenir oignon et poivron 8 min.', 'Ajoute la dinde hachée, puis tomates et haricots.', 'Laisse mijoter 20 min, épices au goût.']),
  r('dej-buddha-pois-chiches', 'Buddha bowl pois chiches rôtis et boulgour', ['loss', 'maintain'], 'lunch', 30,
    [['chickpeas', 200], ['bulgur', 150], ['squash', 180], ['spinach', 80], ['tahini', 15]],
    ['Rôtis pois chiches et courge 25 min à 200 °C.', 'Cuis le boulgour 10 min.', 'Assemble sur les épinards, sauce tahini-citron.']),
  r('dej-omelette-courgette-feta', 'Omelette courgette et feta', ['loss', 'sarco'], 'lunch', 18,
    [['eggs', 180], ['zucchini', 180], ['feta', 50], ['olive', 8]],
    ['Poêle la courgette en rondelles 8 min.', 'Verse les œufs battus, émiette la feta dessus.', 'Couvre 5 min à feu doux.']),
  r('dej-pates-thon-tomate', 'Pâtes complètes au thon et aux tomates', ['gain', 'maintain'], 'lunch', 20,
    [['pasta', 200], ['tuna', 130], ['tomato', 200], ['garlic', 8], ['olive', 10]],
    ['Fais blondir l’ail, ajoute les tomates, 10 min.', 'Ajoute le thon égoutté hors du feu.', 'Mélange aux pâtes égouttées.']),
  r('dej-soupe-lentilles-corail', 'Soupe épaisse lentilles et courge', ['loss'], 'lunch', 30,
    [['lentils', 200], ['squash', 250], ['carrot', 120], ['onion', 70], ['olive', 8]],
    ['Fais suer oignon et carotte 8 min.', 'Ajoute courge et lentilles, couvre d’eau, 20 min.', 'Mixe à moitié pour garder de la texture.']),
  r('dej-poulet-couscous-legumes', 'Poulet et couscous aux légumes', ['gain', 'maintain'], 'lunch', 28,
    [['chicken', 170], ['couscous', 200], ['zucchini', 120], ['carrot', 100], ['chickpeas', 100]],
    ['Cuis les légumes 15 min dans un peu de bouillon.', 'Verse l’eau bouillante sur le couscous, couvre 5 min.', 'Poêle le poulet, assemble.']),
  r('dej-salade-poulet-cesar', 'Salade de poulet, parmesan et croûtons', ['loss', 'sarco'], 'lunch', 18,
    [['chicken', 160], ['salad', 180], ['parmesan', 25], ['bread', 40], ['olive', 10]],
    ['Dore les dés de pain à l’huile 5 min.', 'Poêle le poulet, émince-le.', 'Mélange à la salade, copeaux de parmesan.']),
  r('dej-tortillas-haricots', 'Tortillas aux haricots noirs et maïs', ['maintain'], 'lunch', 20,
    [['tortilla', 70], ['redbeans', 180], ['corn', 100], ['tomato', 100], ['avocado', 60]],
    ['Réchauffe les haricots écrasés avec les épices.', 'Garnis les tortillas tièdes, ajoute maïs, tomates, avocat.']),
  r('dej-truite-polenta', 'Truite, polenta crémeuse et épinards', ['sarco', 'gain'], 'lunch', 25,
    [['trout', 170], ['polenta', 220], ['spinach', 150], ['parmesan', 20]],
    ['Cuis la polenta en remuant, finis au parmesan.', 'Fais tomber les épinards 3 min.', 'Poêle la truite 3 min par face.']),
  r('dej-salade-quinoa-feta', 'Salade quinoa, concombre et feta', ['loss', 'maintain'], 'lunch', 15,
    [['quinoa', 180], ['cucumber', 150], ['tomato', 120], ['feta', 50], ['olives', 30]],
    ['Laisse refroidir le quinoa.', 'Ajoute les légumes en dés, la feta et les olives.', 'Huile d’olive, citron, menthe si tu en as.']),
  r('dej-curry-pois-chiches', 'Curry de pois chiches au lait de coco', ['maintain', 'gain'], 'lunch', 25,
    [['chickpeas', 220], ['coconutmilk', 120], ['tomato', 150], ['spinach', 100], ['rice', 150]],
    ['Fais revenir les épices 1 min.', 'Ajoute tomates, pois chiches et lait de coco, 15 min.', 'Épinards en fin de cuisson, sers avec le riz.']),
  r('dej-steak-haricots-blancs', 'Steak et haricots blancs à la tomate', ['gain', 'sarco'], 'lunch', 25,
    [['beefsteak', 170], ['whitebeans', 220], ['tomato', 150], ['garlic', 8], ['olive', 10]],
    ['Mijote haricots, tomates et ail 15 min.', 'Saisis le steak 2 min par face, laisse reposer 3 min.']),
  // ------------------------------------------------------ COLLATIONS DE L'APRÈS-MIDI
  r('col2-skyr-fruits-rouges', 'Skyr et fruits rouges', ['loss', 'sarco'], 'snack_pm', 3,
    [['skyr', 170], ['berries', 120]],
    ['Mélange et mange.']),
  r('col2-tartine-ricotta-miel', 'Tartine ricotta et miel', ['gain', 'maintain'], 'snack_pm', 5,
    [['bread', 60], ['ricotta', 100], ['honey', 10], ['walnut', 15]],
    ['Grille le pain, tartine la ricotta.', 'Miel et noix concassées par-dessus.']),
  r('col2-banane-choco', 'Banane et chocolat noir', ['gain'], 'snack_pm', 2,
    [['banana', 120], ['choco', 20]],
    ['Deux carrés de chocolat, une banane. Rien à cuire.']),
  r('col2-shake-post-seance', 'Shake de fin de séance', ['gain', 'sarco'], 'snack_pm', 3,
    [['whey', 30], ['banana', 120], ['milk', 300]],
    ['Mixe le tout.', 'À boire dans l’heure qui suit la séance.']),
  r('col2-cottage-concombre', 'Cottage cheese au concombre et aneth', ['loss'], 'snack_pm', 4,
    [['cottage', 200], ['cucumber', 120]],
    ['Coupe le concombre en petits dés.', 'Mélange au cottage, poivre, aneth si tu en as.']),
  r('col2-pain-complet-houmous', 'Pain complet et houmous', ['maintain'], 'snack_pm', 4,
    [['bread', 60], ['hummus', 70], ['carrot', 80]],
    ['Tartine, ajoute la carotte râpée.']),
  r('col2-yaourt-soja-raisins', 'Yaourt au soja, raisins secs et graines', ['loss', 'maintain'], 'snack_pm', 3,
    [['soyyog', 200], ['raisins', 25], ['sunflowerseed', 12]],
    ['Mélange tout dans un bol.']),
  r('col2-oeuf-dur-tomate', 'Œufs durs et tomates au sel', ['loss', 'sarco'], 'snack_pm', 11,
    [['eggs', 120], ['tomato', 150]],
    ['Œufs 9 min à l’eau bouillante, refroidis-les aussitôt.', 'Sers avec les tomates, sel, poivre.']),
  r('col2-cajou-pomme', 'Noix de cajou et pomme', ['gain', 'maintain'], 'snack_pm', 2,
    [['cashew', 30], ['apple', 150]],
    ['Rien à préparer.']),
  r('col2-fromageblanc-cacao', 'Fromage blanc, cacao et dattes', ['sarco', 'gain'], 'snack_pm', 4,
    [['fromageblanc', 250], ['dates', 30], ['choco', 10]],
    ['Coupe les dattes en morceaux.', 'Mélange au fromage blanc, râpe le chocolat dessus.']),
  r('col2-galettes-pb-banane', 'Galettes de riz, beurre de cacahuète et banane', ['gain'], 'snack_pm', 4,
    [['ricecake', 27], ['pb', 20], ['banana', 100]],
    ['Tartine les galettes.', 'Pose les rondelles de banane.']),
  r('col2-kefir-myrtilles', 'Kéfir aux myrtilles et graines de lin', ['loss', 'maintain'], 'snack_pm', 3,
    [['kefir', 250], ['blueberry', 100], ['flaxseed', 10]],
    ['Verse le kéfir sur les myrtilles.', 'Saupoudre de lin moulu.']),

  // ----------------------------------------------------------------------- DÎNERS
  r('din-cabillaud-vapeur-legumes', 'Cabillaud vapeur et légumes de saison', ['loss'], 'dinner', 22,
    [['cod', 180], ['zucchini', 150], ['carrot', 120], ['fennel', 100], ['olive', 8]],
    ['Taille les légumes, cuis-les 12 min à la vapeur.', 'Ajoute le cabillaud 7 min par-dessus.', 'Huile d’olive et citron à l’assiette.']),
  r('din-omelette-legumes', 'Omelette aux légumes du frigo', ['loss', 'sarco'], 'dinner', 15,
    [['eggs', 180], ['pepper', 100], ['onion', 60], ['mushroom', 100], ['olive', 8]],
    ['Fais revenir les légumes 8 min.', 'Verse les œufs, cuis à feu doux 5 min à couvert.']),
  r('din-soupe-legumes-poulet', 'Soupe de légumes et poulet effiloché', ['loss'], 'dinner', 30,
    [['chicken', 140], ['leek', 120], ['carrot', 120], ['celery', 80], ['potato', 150]],
    ['Fais mijoter les légumes 20 min dans l’eau salée.', 'Pose le poulet 10 min dedans, puis effiloche-le.', 'Mixe la moitié des légumes si tu la veux onctueuse.']),
  r('din-gratin-courgettes-ricotta', 'Gratin de courgettes à la ricotta', ['loss', 'maintain'], 'dinner', 40,
    [['zucchini', 350], ['ricotta', 150], ['eggs', 60], ['parmesan', 25]],
    ['Poêle les courgettes 10 min pour les dégorger.', 'Mélange ricotta et œuf, ajoute les courgettes.', 'Parmesan dessus, 25 min à 190 °C.']),
  r('din-saumon-asperges', 'Saumon rôti et asperges', ['sarco', 'maintain'], 'dinner', 22,
    [['salmon', 170], ['asparagus', 200], ['potato', 180], ['olive', 10]],
    ['Enfourne pommes de terre et asperges 18 min à 200 °C.', 'Ajoute le saumon les 10 dernières minutes.']),
  r('din-dinde-chou-fleur', 'Dinde poêlée et chou-fleur rôti', ['loss', 'sarco'], 'dinner', 30,
    [['turkey', 170], ['cauliflower', 300], ['olive', 10], ['garlic', 8]],
    ['Rôtis le chou-fleur en fleurettes 25 min à 200 °C avec l’ail.', 'Poêle la dinde 5 min par face.']),
  r('din-tofu-sauté-nouilles', 'Tofu sauté et nouilles de riz', ['maintain'], 'dinner', 20,
    [['tofu', 200], ['ricenoodles', 180], ['pepper', 100], ['cabbage', 120], ['rapeoil', 10]],
    ['Fais dorer le tofu, réserve.', 'Saute les légumes 6 min à feu vif.', 'Ajoute nouilles et tofu, mélange 2 min.']),
  r('din-sardines-salade-pdt', 'Sardines, pommes de terre et salade', ['sarco', 'loss'], 'dinner', 25,
    [['sardines', 120], ['potato', 220], ['salad', 120], ['olive', 8]],
    ['Cuis les pommes de terre 20 min, écrase-les grossièrement.', 'Pose les sardines dessus, sers la salade à côté.']),
  r('din-risotto-champignons', 'Risotto d’orge aux champignons', ['gain', 'maintain'], 'dinner', 35,
    [['rice', 200], ['mushroom', 200], ['onion', 60], ['parmesan', 30], ['olive', 10]],
    ['Fais suer l’oignon, nacre le riz 2 min.', 'Mouille au bouillon louche par louche, 18 min.', 'Champignons poêlés et parmesan en fin.']),
  r('din-poulet-ratatouille', 'Poulet et ratatouille', ['loss', 'maintain'], 'dinner', 40,
    [['chicken', 170], ['eggplant', 180], ['zucchini', 150], ['pepper', 120], ['tomato', 180], ['olive', 12]],
    ['Fais revenir chaque légume séparément, puis réunis-les 20 min.', 'Poêle le poulet à part, tranche-le sur la ratatouille.']),
  r('din-oeufs-cocotte-epinards', 'Œufs cocotte aux épinards', ['loss', 'sarco'], 'dinner', 20,
    [['eggs', 120], ['spinach', 200], ['ricotta', 100], ['parmesan', 15]],
    ['Fais tomber les épinards, répartis dans deux ramequins.', 'Ajoute la ricotta, casse un œuf dans chacun.', '12 min à 180 °C, le blanc pris, le jaune coulant.']),
  r('din-maquereau-betterave', 'Maquereau, betterave et sarrasin', ['sarco', 'maintain'], 'dinner', 25,
    [['mackerel', 150], ['beetroot', 150], ['buckwheat', 180], ['walnut', 15]],
    ['Cuis le sarrasin 12 min.', 'Coupe la betterave en dés, mélange au sarrasin et aux noix.', 'Poêle le maquereau 3 min par face.']),
  r('din-soupe-courge-lentilles', 'Velouté de courge aux lentilles', ['loss'], 'dinner', 30,
    [['squash', 350], ['lentils', 150], ['onion', 70], ['coconutmilk', 60]],
    ['Fais suer l’oignon, ajoute courge et lentilles, couvre d’eau.', '20 min, puis mixe avec le lait de coco.']),
  r('din-porc-pommes-chou', 'Filet de porc, chou et pommes', ['gain', 'sarco'], 'dinner', 30,
    [['porkfilet', 180], ['cabbage', 250], ['apple', 120], ['olive', 10]],
    ['Fais braiser le chou émincé 20 min à couvert.', 'Ajoute la pomme en quartiers 5 min avant la fin.', 'Saisis le porc, tranche-le épais.']),
  r('din-seitan-poelee', 'Poêlée de seitan et petits pois', ['maintain', 'sarco'], 'dinner', 20,
    [['seitan', 180], ['peas', 200], ['carrot', 120], ['onion', 60], ['olive', 10]],
    ['Dore le seitan en tranches 6 min.', 'Ajoute carotte et oignon 8 min, puis les petits pois 4 min.']),
  r('din-pates-courgette-parmesan', 'Pâtes à la courgette et au parmesan', ['maintain', 'gain'], 'dinner', 20,
    [['pasta', 200], ['zucchini', 250], ['parmesan', 30], ['garlic', 8], ['olive', 12]],
    ['Poêle la courgette râpée avec l’ail 8 min.', 'Mélange aux pâtes avec un peu d’eau de cuisson.', 'Parmesan hors du feu.']),
  r('din-crevettes-brocoli-riz', 'Crevettes sautées, brocoli et riz', ['loss', 'sarco'], 'dinner', 20,
    [['shrimp', 180], ['broccoli', 200], ['rice', 150], ['garlic', 8], ['rapeoil', 8]],
    ['Blanchis le brocoli 5 min.', 'Saute l’ail puis les crevettes 3 min à feu vif.', 'Ajoute le brocoli, sers sur le riz.']),
  r('din-tartiflette-legere', 'Gratin de pommes de terre au jambon', ['gain'], 'dinner', 45,
    [['potato', 300], ['ham', 100], ['gruyere', 50], ['milk', 150], ['onion', 60]],
    ['Émince les pommes de terre, précuis-les 10 min au lait.', 'Alterne couches de pommes de terre, oignon et jambon.', 'Gruyère dessus, 25 min à 190 °C.']),
  r('din-salade-tiede-lentilles', 'Salade tiède de lentilles à l’œuf mollet', ['loss', 'maintain'], 'dinner', 20,
    [['lentils', 220], ['eggs', 120], ['carrot', 100], ['onion', 50], ['olive', 10]],
    ['Réchauffe les lentilles avec carotte et oignon.', 'Œufs 6 min à l’eau bouillante, écale-les délicatement.', 'Pose les œufs ouverts sur les lentilles tièdes.']),
  r('din-poulet-curry-coco', 'Poulet au curry et lait de coco', ['gain', 'maintain'], 'dinner', 30,
    [['chickenthigh', 180], ['coconutmilk', 130], ['pepper', 120], ['onion', 70], ['rice', 160]],
    ['Dore le poulet, réserve.', 'Fais revenir oignon, poivron et curry 8 min.', 'Remets le poulet, lait de coco, 15 min à feu doux.']),
  // ------------------------------------------------------------- COMPLÉMENTS (10.12)
  // Deuxième passe, pour qu'aucun objectif ni aucun moment ne reste pauvre, et pour
  // couvrir les légumes et féculents ajoutés au catalogue.
  r('pdj-bowl-sarrasin-pomme', 'Bowl tiède de sarrasin, pomme et cannelle', ['maintain', 'gain'], 'breakfast', 15,
    [['buckwheat', 150], ['apple', 150], ['milk', 150], ['almonds', 20]],
    ['Réchauffe le sarrasin cuit dans le lait.', 'Ajoute la pomme en dés et la cannelle.', 'Amandes concassées par-dessus.']),
  r('pdj-tartine-tahini-banane', 'Tartine tahini et banane', ['gain'], 'breakfast', 5,
    [['ryebread', 80], ['tahini', 20], ['banana', 120], ['honey', 7]],
    ['Tartine le tahini sur le pain grillé.', 'Rondelles de banane, filet de miel.']),
  r('pdj-oeufs-poivrons', 'Œufs poêlés aux poivrons', ['loss', 'sarco'], 'breakfast', 15,
    [['eggs', 150], ['pepper', 150], ['onion', 50], ['olive', 8]],
    ['Fais fondre poivrons et oignon 10 min.', 'Casse les œufs dessus, couvre 4 min.']),
  r('pdj-smoothie-vert', 'Smoothie vert épinards, mangue et skyr', ['loss'], 'breakfast', 4,
    [['spinach', 60], ['mango', 150], ['skyr', 150], ['soymilk', 150]],
    ['Mixe les épinards avec la boisson soja d’abord.', 'Ajoute mangue et skyr, remixe.']),
  r('pdj-polenta-sucree', 'Polenta crémeuse aux fruits rouges', ['gain', 'maintain'], 'breakfast', 15,
    [['polenta', 200], ['milk', 200], ['berries', 120], ['honey', 10]],
    ['Cuis la polenta dans le lait en remuant.', 'Verse dans un bol, fruits rouges et miel dessus.']),
  r('pdj-oeufs-avocat-tortilla', 'Tortilla à l’œuf et avocat', ['maintain', 'sarco'], 'breakfast', 12,
    [['tortilla', 70], ['eggs', 120], ['avocado', 70], ['tomato', 80]],
    ['Brouille les œufs à feu doux.', 'Garnis les tortillas tièdes, avocat écrasé et tomates.']),

  r('col-tomates-mozza', 'Tomates, mozzarella et basilic', ['loss', 'maintain'], 'snack', 5,
    [['tomato', 180], ['mozza', 90], ['olive', 8]],
    ['Alterne tranches de tomate et de mozzarella.', 'Huile d’olive, sel, basilic.']),
  r('col-poire-parmesan', 'Poire et copeaux de parmesan', ['sarco'], 'snack', 3,
    [['pear', 160], ['parmesan', 30]],
    ['Coupe la poire en lamelles.', 'Dépose les copeaux de parmesan dessus.']),
  r('col-graines-fruits-secs', 'Poignée de graines et raisins secs', ['gain'], 'snack', 1,
    [['pumpkinseed', 20], ['sunflowerseed', 15], ['raisins', 25]],
    ['Mélange dans un petit sachet, ça se transporte.']),
  r('col-smoothie-kefir-fraises', 'Smoothie kéfir et fraises', ['loss', 'maintain'], 'snack', 3,
    [['kefir', 250], ['strawberry', 150], ['flaxseed', 10]],
    ['Mixe le tout 20 secondes.']),
  r('col-celeri-pb', 'Céleri au beurre de cacahuète', ['loss'], 'snack', 4,
    [['celery', 120], ['pb', 20]],
    ['Garnis les branches de céleri.', 'Coupe en tronçons.']),
  r('col-wrap-ricotta-saumon', 'Petit wrap ricotta et saumon fumé', ['sarco', 'gain'], 'snack', 5,
    [['wrap', 60], ['ricotta', 70], ['smokedsalmon', 60], ['cucumber', 50]],
    ['Tartine la ricotta, pose saumon et concombre.', 'Roule serré, coupe en rondelles.']),

  r('dej-salade-cesar-pois-chiches', 'Salade de pois chiches rôtis et feta', ['loss', 'maintain'], 'lunch', 28,
    [['chickpeas', 200], ['salad', 150], ['feta', 50], ['cucumber', 100], ['olive', 10]],
    ['Rôtis les pois chiches 22 min à 200 °C jusqu’à ce qu’ils croquent.', 'Mélange à la salade et au concombre.', 'Feta émiettée, vinaigrette citron.']),
  r('dej-riz-saute-oeuf', 'Riz sauté à l’œuf et aux petits pois', ['maintain', 'gain'], 'lunch', 18,
    [['rice', 200], ['eggs', 120], ['peas', 150], ['carrot', 100], ['rapeoil', 10]],
    ['Saute carotte et petits pois 6 min.', 'Pousse sur le côté, brouille les œufs.', 'Ajoute le riz froid, mélange 3 min à feu vif.']),
  r('dej-salade-boulgour-menthe', 'Taboulé de boulgour au poulet', ['loss', 'sarco'], 'lunch', 20,
    [['bulgur', 180], ['chicken', 150], ['tomato', 150], ['cucumber', 120], ['lemon', 20]],
    ['Laisse refroidir le boulgour.', 'Ajoute le poulet émincé et les légumes en dés.', 'Citron, huile, menthe généreuse.']),
  r('dej-galette-sarrasin-jambon', 'Galette de sarrasin jambon-œuf', ['maintain'], 'lunch', 15,
    [['buckwheat', 150], ['ham', 80], ['eggs', 60], ['gruyere', 30]],
    ['Chauffe la galette, casse l’œuf au centre.', 'Ajoute jambon et gruyère, replie les bords.']),
  r('dej-soupe-poireaux-pdt', 'Soupe poireaux-pommes de terre et œuf poché', ['loss'], 'lunch', 30,
    [['leek', 200], ['potato', 220], ['eggs', 60], ['olive', 8]],
    ['Fais fondre les poireaux 10 min, ajoute les pommes de terre et l’eau.', '20 min, puis mixe.', 'Pose un œuf poché dans l’assiette.']),
  r('dej-bowl-edamame-quinoa', 'Bowl edamame, quinoa et betterave', ['loss', 'maintain'], 'lunch', 20,
    [['edamame', 150], ['quinoa', 180], ['beetroot', 150], ['tahini', 15], ['pumpkinseed', 15]],
    ['Mélange quinoa tiède, edamame et betterave en dés.', 'Sauce tahini-citron, graines de courge dessus.']),
  r('dej-poulet-aubergine', 'Poulet et aubergines fondantes', ['loss', 'sarco'], 'lunch', 35,
    [['chicken', 170], ['eggplant', 250], ['tomato', 150], ['garlic', 8], ['olive', 12]],
    ['Rôtis l’aubergine en cubes 25 min à 200 °C.', 'Mijote les tomates avec l’ail 10 min.', 'Poêle le poulet, assemble.']),
  r('dej-pates-brocoli-sardines', 'Pâtes au brocoli et aux sardines', ['sarco', 'maintain'], 'lunch', 20,
    [['pasta', 180], ['broccoli', 200], ['sardines', 100], ['garlic', 8], ['olive', 12]],
    ['Cuis le brocoli avec les pâtes les 5 dernières minutes.', 'Fais blondir l’ail, ajoute les sardines écrasées.', 'Mélange le tout avec un peu d’eau de cuisson.']),
  r('dej-salade-haricots-thon', 'Salade de haricots blancs au thon', ['loss', 'sarco'], 'lunch', 10,
    [['whitebeans', 220], ['tuna', 130], ['onion', 50], ['tomato', 120], ['olive', 10]],
    ['Égoutte et rince les haricots.', 'Mélange avec le thon, l’oignon finement émincé et les tomates.', 'Huile, vinaigre, persil.']),
  r('dej-couscous-legumes-vegetarien', 'Couscous de légumes aux pois chiches', ['maintain'], 'lunch', 30,
    [['couscous', 200], ['chickpeas', 180], ['carrot', 120], ['zucchini', 120], ['squash', 120]],
    ['Fais mijoter les légumes 20 min dans un bouillon épicé.', 'Ajoute les pois chiches 5 min avant la fin.', 'Verse sur le couscous gonflé.']),
  r('dej-tartare-saumon-avocat', 'Tartare de saumon et avocat', ['sarco', 'gain'], 'lunch', 15,
    [['salmon', 160], ['avocado', 80], ['lemon', 20], ['ryebread', 60]],
    ['Coupe le saumon au couteau (extra-frais, du jour).', 'Mélange avec l’avocat en dés et le citron.', 'Sers avec le pain grillé.']),

  r('col2-poire-fromageblanc', 'Poire et fromage blanc à la cannelle', ['loss'], 'snack_pm', 3,
    [['pear', 160], ['fromageblanc', 200]],
    ['Poire en dés, cannelle, mélange.']),
  r('col2-smoothie-cacao-avoine', 'Smoothie cacao, avoine et lait', ['gain'], 'snack_pm', 4,
    [['oats', 40], ['milk', 300], ['choco', 15], ['banana', 100]],
    ['Mixe le tout jusqu’à ce que ce soit lisse.']),
  r('col2-mozza-tomates-cerises', 'Billes de mozzarella et tomates', ['loss', 'sarco'], 'snack_pm', 3,
    [['mozza', 90], ['tomato', 150], ['olive', 6]],
    ['Mélange, huile d’olive, origan.']),
  r('col2-pain-seigle-houmous-oeuf', 'Pain de seigle, houmous et œuf dur', ['sarco', 'maintain'], 'snack_pm', 11,
    [['ryebread', 60], ['hummus', 60], ['eggs', 60]],
    ['Tartine le houmous.', 'Pose les rondelles d’œuf dur, paprika.']),
  r('col2-ananas-cottage', 'Ananas et cottage cheese au citron vert', ['loss'], 'snack_pm', 4,
    [['pineapple', 150], ['cottage', 180], ['lemon', 15]],
    ['Ananas en morceaux, zeste de citron.', 'Mélange au cottage cheese.']),
  r('col2-barre-dattes-cajou', 'Boulettes dattes et cajou', ['gain'], 'snack_pm', 10,
    [['dates', 80], ['cashew', 40], ['oats', 30]],
    ['Mixe le tout en pâte collante.', 'Roule en boulettes, 30 min au frais.']),

  r('din-cabillaud-poireaux', 'Cabillaud au fondu de poireaux', ['loss', 'sarco'], 'dinner', 25,
    [['cod', 180], ['leek', 250], ['potato', 180], ['olive', 10]],
    ['Fais fondre les poireaux 15 min à couvert.', 'Pose le cabillaud dessus, couvre, 8 min.', 'Sers avec les pommes de terre vapeur.']),
  r('din-oeufs-piperade', 'Œufs à la piperade', ['loss', 'maintain'], 'dinner', 25,
    [['eggs', 150], ['pepper', 180], ['tomato', 180], ['onion', 70], ['olive', 10]],
    ['Fais compoter poivrons, oignon et tomates 15 min.', 'Casse les œufs dessus, couvre 5 min.']),
  r('din-boulgour-champignons', 'Boulgour aux champignons et noix', ['maintain'], 'dinner', 25,
    [['bulgur', 200], ['mushroom', 250], ['onion', 60], ['walnut', 20], ['olive', 10]],
    ['Poêle les champignons à feu vif pour qu’ils dorent.', 'Ajoute l’oignon, puis le boulgour cuit.', 'Noix concassées hors du feu.']),
  r('din-truite-courgettes', 'Truite aux courgettes et amandes', ['sarco', 'loss'], 'dinner', 22,
    [['trout', 170], ['zucchini', 250], ['almonds', 20], ['olive', 10]],
    ['Poêle les courgettes en rondelles 10 min.', 'Cuis la truite 3 min par face.', 'Amandes effilées dorées à sec par-dessus.']),
  r('din-chou-fleur-roti-pois-chiches', 'Chou-fleur rôti aux pois chiches', ['loss', 'maintain'], 'dinner', 35,
    [['cauliflower', 300], ['chickpeas', 200], ['tahini', 20], ['lemon', 20], ['olive', 12]],
    ['Rôtis chou-fleur et pois chiches 28 min à 200 °C.', 'Sauce tahini-citron allongée à l’eau.', 'Verse la sauce au moment de servir.']),
  r('din-poulet-haricots-verts', 'Poulet aux haricots verts et amandes', ['loss', 'sarco'], 'dinner', 25,
    [['chicken', 180], ['greenbeans', 250], ['almonds', 20], ['garlic', 8], ['olive', 10]],
    ['Cuis les haricots 8 min à la vapeur.', 'Saute-les ensuite à l’ail 3 min.', 'Poêle le poulet, amandes dorées dessus.']),
  r('din-gratin-chou-fleur-jambon', 'Gratin de chou-fleur au jambon', ['sarco', 'gain'], 'dinner', 40,
    [['cauliflower', 350], ['ham', 100], ['milk', 200], ['gruyere', 50]],
    ['Cuis le chou-fleur 12 min à l’eau salée.', 'Dispose avec le jambon, nappe de lait, gruyère dessus.', '20 min à 190 °C.']),
  r('din-nouilles-crevettes-chou', 'Nouilles sautées crevettes et chou', ['loss', 'maintain'], 'dinner', 20,
    [['ricenoodles', 180], ['shrimp', 180], ['cabbage', 180], ['carrot', 100], ['rapeoil', 10]],
    ['Saute chou et carotte en julienne 6 min à feu vif.', 'Ajoute les crevettes 3 min.', 'Nouilles cuites, mélange, sauce soja.']),
  r('din-steak-brocoli-polenta', 'Steak, brocoli et polenta', ['gain', 'sarco'], 'dinner', 25,
    [['beefsteak', 180], ['broccoli', 220], ['polenta', 200], ['parmesan', 20]],
    ['Cuis la polenta, finis au parmesan.', 'Brocoli 6 min vapeur.', 'Saisis le steak 2 min par face, repos 3 min.']),
  r('din-curry-tofu-epinards', 'Curry de tofu aux épinards', ['maintain', 'loss'], 'dinner', 25,
    [['tofu', 200], ['spinach', 200], ['coconutmilk', 100], ['tomato', 150], ['rice', 150]],
    ['Dore le tofu en dés, réserve.', 'Tomates, épices et lait de coco 10 min.', 'Remets le tofu, épinards en fin, sers sur le riz.']),
  r('din-soupe-pois-chiches-chou', 'Soupe de pois chiches au chou', ['loss'], 'dinner', 30,
    [['chickpeas', 200], ['cabbage', 200], ['carrot', 120], ['onion', 70], ['olive', 10]],
    ['Fais suer oignon et carotte 8 min.', 'Ajoute chou et pois chiches, couvre d’eau, 20 min.']),
  r('din-frittata-pdt-oignon', 'Frittata pommes de terre et oignon', ['maintain', 'gain'], 'dinner', 30,
    [['eggs', 180], ['potato', 250], ['onion', 80], ['parmesan', 25], ['olive', 12]],
    ['Poêle pommes de terre et oignon 15 min à couvert.', 'Verse les œufs battus au parmesan.', 'Feu doux 8 min, puis 3 min sous le gril.']),
  r('din-porc-pommes-terre-romarin', 'Filet de porc rôti et légumes racines', ['gain', 'sarco'], 'dinner', 40,
    [['porkfilet', 180], ['potato', 220], ['carrot', 150], ['onion', 70], ['olive', 12]],
    ['Enfourne les légumes 30 min à 200 °C.', 'Ajoute le porc les 15 dernières minutes.', 'Laisse reposer 5 min avant de trancher.']),
  r('din-salade-poulet-asperges', 'Salade tiède poulet et asperges', ['loss', 'sarco'], 'dinner', 22,
    [['chicken', 170], ['asparagus', 200], ['salad', 100], ['parmesan', 20], ['olive', 10]],
    ['Poêle les asperges 8 min.', 'Poêle le poulet, tranche-le.', 'Dresse sur la salade, copeaux de parmesan.']),
  r('din-choux-bruxelles-lard', 'Choux de Bruxelles rôtis et œuf', ['loss', 'maintain'], 'dinner', 30,
    [['brusselsprout', 300], ['eggs', 120], ['olive', 12], ['walnut', 20]],
    ['Coupe les choux en deux, rôtis-les 25 min à 200 °C, face coupée en bas.', 'Poêle deux œufs au plat.', 'Noix concassées par-dessus.']),
  r('din-tempeh-legumes-sautes', 'Tempeh et légumes sautés au sésame', ['maintain', 'sarco'], 'dinner', 22,
    [['tempeh', 180], ['broccoli', 180], ['pepper', 120], ['tahini', 15], ['rapeoil', 10]],
    ['Dore le tempeh en tranches 8 min.', 'Saute les légumes 6 min à feu vif.', 'Sauce tahini-soja allongée à l’eau.']),
  r('din-soupe-tomate-haricots', 'Soupe de tomates aux haricots blancs', ['loss', 'maintain'], 'dinner', 25,
    [['tomato', 350], ['whitebeans', 200], ['onion', 70], ['garlic', 8], ['olive', 10]],
    ['Fais revenir oignon et ail, ajoute les tomates, 12 min.', 'Ajoute les haricots, 8 min.', 'Mixe à moitié, basilic.']),
  r('din-saumon-fenouil', 'Saumon rôti au fenouil et citron', ['sarco', 'maintain'], 'dinner', 30,
    [['salmon', 170], ['fennel', 250], ['potato', 180], ['lemon', 25], ['olive', 12]],
    ['Enfourne fenouil et pommes de terre 25 min à 200 °C.', 'Pose le saumon et les rondelles de citron 12 min.']),
];

/** Ingrédients qui comptent pour la correspondance (tout sauf le fond de placard). */
export const cles = (rec: Recipe) => rec.items.map(([id]) => id).filter((id) => !PLACARD.has(id));

export function macrosRecette(rec: Recipe) {
  return rec.items.reduce(
    (acc, [id, g]) => {
      const m = macrosFor(foodById(id), g);
      return { kcal: acc.kcal + m.kcal, p: acc.p + m.p, c: acc.c + m.c, f: acc.f + m.f };
    },
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
}


// ---------------------------------------------------------------- CALAGE SUR LES MACROS

/**
 * Budget d'un repas : sa part normale de la journée, plafonnée par ce qu'il reste.
 *
 * Décidé par Eric le 10.12. Viser le reste complet de la journée produirait des plats
 * énormes à midi et minuscules le soir ; viser la part sans regarder le reste proposerait
 * un déjeuner que le budget ne permet plus. On prend la part, et on la rabote d'un seul
 * facteur si le reste est plus petit — un seul facteur, pour que les proportions entre
 * protéines, glucides et lipides ne soient pas déformées au passage.
 */
export function budgetRepas(cibles: Targets, mange: Targets, slot: IdeaSlot): Targets {
  const share = MEALS.find((m) => m.key === slot)?.share ?? 0.25;
  const part = { kcal: cibles.kcal * share, p: cibles.p * share, c: cibles.c * share, f: cibles.f * share };
  const resteKcal = Math.max(0, cibles.kcal - mange.kcal);
  const facteur = part.kcal > 0 ? Math.min(1, resteKcal / part.kcal) : 0;
  return { kcal: part.kcal * facteur, p: part.p * facteur, c: part.c * facteur, f: part.f * facteur };
}

const PAS = 5;
/** Bornes de déformation : au-delà, ce n'est plus la recette, c'est une autre. */
const MIN_FACTEUR = 0.6;
const MAX_FACTEUR = 1.8;

const arrondi = (g: number, max?: number) =>
  Math.max(PAS, Math.min(max ?? 10000, Math.round(g / PAS) * PAS));

/**
 * Adapte les grammages d'une recette au budget, sans la dénaturer.
 *
 * Deux passes. La première met les calories en face du budget. La seconde rattrape les
 * protéines si elles manquent encore de plus de 15 %, en augmentant les seuls aliments
 * protéinés, et jamais au-delà de la portion maximale raisonnable déjà fixée pour chaque
 * aliment dans `foods.ts` — c'est ce garde-fou qui évite de proposer 400 g de poulet.
 */
export function ajuster(rec: Recipe, budget: Targets | null): { items: [string, number][]; facteur: number } {
  if (!budget || budget.kcal <= 0) return { items: rec.items, facteur: 1 };
  const base = macrosRecette(rec);
  if (base.kcal <= 0) return { items: rec.items, facteur: 1 };

  // Tout le calcul se fait en grammes non arrondis, et on n'arrondit qu'à la toute fin.
  // Arrondir entre deux passes annulait le plafond calorique : chaque arrondi au pas de
  // 5 g remontait le total, et un dîner calé sur 550 kcal ressortait à 647.
  const plafond = (id: string) => foodById(id).max ?? 10000;
  const facteur = Math.min(MAX_FACTEUR, Math.max(MIN_FACTEUR, budget.kcal / base.kcal));
  let g: number[] = rec.items.map(([id, gr]) => Math.min(gr * facteur, plafond(id)));

  const kcalDe = (gs: number[]) => gs.reduce((a, x, i) => a + macrosFor(foodById(rec.items[i][0]), x).kcal, 0);
  const protDe = (gs: number[]) => gs.reduce((a, x, i) => a + macrosFor(foodById(rec.items[i][0]), x).p, 0);

  // Rattrapage des protéines, seulement si elles manquent nettement.
  if (protDe(g) < budget.p * 0.85) {
    const besoin = budget.p - protDe(g);
    const porte = rec.items.map(([id]) => {
      const f = foodById(id);
      return (f.role === 'protein' || f.role === 'dairy') && f.p > 5;
    });
    const totalP = rec.items.reduce((a, [id], i) => a + (porte[i] ? foodById(id).p : 0), 0);
    if (totalP > 0) g = g.map((x, i) => (porte[i] ? Math.min(x + (besoin * 100) / totalP, plafond(rec.items[i][0])) : x));
  }

  // Le budget calorique reste la limite : on tolère 5 % de dépassement, pas davantage.
  const k = kcalDe(g);
  if (k > budget.kcal * 1.05) {
    const r = (budget.kcal * 1.05) / k;
    g = g.map((x) => x * r);
  }

  const items: [string, number][] = rec.items.map(([id], i) => [
    id,
    Math.max(PAS, Math.min(plafond(id), Math.round(g[i] / PAS) * PAS)),
  ]);
  return { items, facteur };
}

export const macrosItems = (items: [string, number][]) =>
  items.reduce(
    (acc, [id, g]) => {
      const m = macrosFor(foodById(id), g);
      return { kcal: acc.kcal + m.kcal, p: acc.p + m.p, c: acc.c + m.c, f: acc.f + m.f };
    },
    { kcal: 0, p: 0, c: 0, f: 0 },
  );

/** Écart au budget : plus c'est bas, mieux la recette tombe. */
function ecart(rec: Recipe, budget: Targets): number {
  const base = macrosRecette(rec);
  if (base.kcal <= 0 || budget.kcal <= 0) return 99;
  const voulu = budget.kcal / base.kcal;
  const possible = Math.min(MAX_FACTEUR, Math.max(MIN_FACTEUR, voulu));
  // Ce qu'on n'a PAS pu corriger en ajustant les portions.
  const resteK = Math.abs(voulu - possible) / voulu;
  const m = macrosItems(ajuster(rec, budget).items);
  const resteP = budget.p > 0 ? Math.max(0, budget.p - m.p) / budget.p : 0;
  // Un plat trop copieux est un défaut au même titre qu'un plat trop maigre.
  const trop = Math.max(0, m.kcal - budget.kcal) / budget.kcal;
  return resteK + resteP + trop;
}

export type Proposition = {
  recipe: Recipe;
  possede: string[];
  manque: string[];
  score: number;
  /** Écart au budget macros, absent quand aucune cible n'est connue. */
  ecart?: number;
};

/**
 * Classe les recettes par ce que la personne a déjà.
 *
 * Le tri ne se fait PAS sur la proportion seule : une recette à deux ingrédients
 * sortirait toujours devant une recette à cinq, alors qu'elle utilise moins le frigo.
 * On classe d'abord sur le nombre d'ingrédients manquants, puis sur le nombre
 * d'ingrédients utilisés — ce qui met en tête les recettes complètes et copieuses.
 */
export function proposer(
  possede: Set<string>,
  opts: { goal?: IdeaGoal; slot?: IdeaSlot; manqueMax?: number; limite?: number; budget?: Targets | null } = {},
): Proposition[] {
  const { goal, slot, manqueMax = 2, limite = 12, budget = null } = opts;
  return RECIPES.filter((rec) => (!goal || rec.goals.includes(goal)) && (!slot || rec.slot === slot))
    .map((rec) => {
      const k = cles(rec);
      const ai = k.filter((id) => possede.has(id));
      const non = k.filter((id) => !possede.has(id));
      return {
        recipe: rec,
        possede: ai,
        manque: non,
        score: k.length ? ai.length / k.length : 0,
        ecart: budget && budget.kcal > 0 ? ecart(rec, budget) : undefined,
      };
    })
    .filter((p) => p.manque.length <= manqueMax && p.possede.length > 0)
    .sort(
      (a, b) =>
        // Le frigo passe avant les macros : on a demandé « avec ce que j'ai », et une
        // recette parfaite sur le papier mais dont il manque trois ingrédients ne répond
        // pas à la question posée.
        a.manque.length - b.manque.length ||
        (a.ecart != null && b.ecart != null ? a.ecart - b.ecart : 0) ||
        b.possede.length - a.possede.length ||
        b.score - a.score,
    )
    .slice(0, limite);
}

/** Garde-fou : signale un identifiant d'aliment inconnu ou un doublon d'identifiant. */
export function verifierRecettes(): string[] {
  const connus = new Set(FOODS.map((f) => f.id));
  const vus = new Set<string>();
  const soucis: string[] = [];
  for (const rec of RECIPES) {
    if (vus.has(rec.id)) soucis.push(`doublon : ${rec.id}`);
    vus.add(rec.id);
    for (const [id] of rec.items) if (!connus.has(id)) soucis.push(`${rec.id} → aliment inconnu « ${id} »`);
  }
  return soucis;
}
