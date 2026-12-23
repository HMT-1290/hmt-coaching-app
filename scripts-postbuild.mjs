// Ajoute au index.html les balises d'installation sur l'écran d'accueil (manifest, icône iPhone)
import { readFileSync, writeFileSync, existsSync, renameSync, readdirSync, statSync } from 'fs';
const p = 'dist/index.html';
let h = readFileSync(p, 'utf8');
const tags = `
<link rel="manifest" href="/manifest.json">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="HMT">
<meta name="application-name" content="HMT Coaching">`;
if (!h.includes('rel="manifest"')) h = h.replace('</head>', tags + '\n</head>');

// Les surfaces que l'app ne dessine pas : anneau de focus, sélection de texte, barre
// de défilement, reflet bleu au tapotement. Elles arrivent avec les valeurs par défaut
// du navigateur, qui n'appartiennent à aucun thème — un anneau de focus bleu Chrome sur
// fond nuit, une sélection bleu Windows. Elles se thémeront ici, une fois pour toute
// l'app, parce que React Native ne les expose pas.
//
// Le fond du document reste dans ce même bloc : sans lui, tout ce que l'app ne couvre
// pas reste blanc — le temps de chargement avant que React monte, et le rebond du
// défilement sur iPhone. Sur un thème sombre, ces éclairs blancs se voient.
const fond = `
<style id="hmt-fond">
html,body,#root{background-color:#F0F3F8;}
body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}
::selection{background:rgba(240,68,80,0.22);color:#202124;}
:focus-visible{outline:2px solid #C23741;outline-offset:2px;border-radius:4px;}
/* Le clavier seul montre l'anneau ; au doigt et à la souris il n'apporte rien. */
:focus:not(:focus-visible){outline:none;}
/* Pas de reflet bleu au tapotement sur iPhone : l'appui est déjà signalé par l'opacité. */
*{-webkit-tap-highlight-color:transparent;}
/* Barre de défilement discrète, aux couleurs de l'app plutôt qu'au gris du système. */
*{scrollbar-width:thin;scrollbar-color:#CFCFCF transparent;}
::-webkit-scrollbar{width:10px;height:10px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:#CFCFCF;border-radius:999px;border:2px solid #F0F3F8;}
::-webkit-scrollbar-thumb:hover{background:#B3B3B3;}
</style>`;
if (!h.includes('hmt-fond')) h = h.replace('</head>', fond + '\n</head>');
h = h.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
writeFileSync(p, h);
// ---------------------------------------------------------------------------
// Sortir les assets d'un chemin qui contient `node_modules`.
//
// `expo export` place les polices Inter et les images d'expo-router sous
// `dist/assets/node_modules/...`. Or `wrangler pages deploy` EXCLUT tout chemin
// contenant `node_modules` : sur 59 fichiers, 20 n'etaient jamais televerses, dont
// les deux graisses d'Inter. Cote serveur ces fichiers n'existaient pas, la regle
// SPA renvoyait `index.html` a leur place, `FontFace` recevait du HTML, echouait,
// et TOUTE l'app retombait sur Times. Mesure faite sur l'apercu du 12.12 :
// `Inter_400Regular.ttf` rendait 2805 octets de `text/html`.
//
// La production, elle, servait bien la police : elle avait ete posee depuis le
// dashboard Cloudflare, qui n'applique pas cette exclusion. C'est exactement le
// piege du 29.11 avec Figtree, et la note du 03.12 qui disait que les chemins
// `assets/node_modules/...` passaient normalement etait fausse — elle avait ete
// verifiee sur un deploiement dashboard, pas sur un deploiement wrangler.
//
// On renomme donc le dossier et on reecrit les references partout.
const racine = 'dist/assets/node_modules';
if (existsSync(racine)) {
  renameSync(racine, 'dist/assets/vendor');
  const fichiers = [];
  const parcourir = (d) => {
    for (const n of readdirSync(d)) {
      const f = `${d}/${n}`;
      if (statSync(f).isDirectory()) parcourir(f);
      else if (/\.(html|js|json|map|txt)$/.test(n)) fichiers.push(f);
    }
  };
  parcourir('dist');
  let touches = 0;
  for (const f of fichiers) {
    const avant = readFileSync(f, 'utf8');
    if (!avant.includes('assets/node_modules/')) continue;
    writeFileSync(f, avant.split('assets/node_modules/').join('assets/vendor/'));
    touches++;
  }
  console.log(`polices et images sorties de node_modules (${touches} fichier(s) reecrit(s))`);
}

// Garde-fou des polices.
//
// Depuis le 23.12, l'app n'embarque PLUS AUCUNE police : le theme est passe a la pile
// systeme de SSC. Zero police dans dist/ est donc l'etat NORMAL, et non plus le
// symptome d'un build casse. La garde d'origine, qui jetait dans ce cas, refusait
// desormais tous les builds.
//
// Ce qu'elle verifie maintenant, et qui reste vital : SI une police revient un jour,
// elle ne doit pas rester sous un chemin `node_modules`. `wrangler pages deploy` exclut
// ces chemins en silence ; cote serveur le fichier n'existe pas, la regle SPA renvoie
// `index.html` a sa place, `FontFace` recoit du HTML, et toute l'app tombe en Times.
// Le symptome est invisible en local. C'est ce qui est arrive le 12.12.
const polices = [];
const chercher = (d) => {
  for (const n of readdirSync(d)) {
    const f = `${d}/${n}`;
    if (statSync(f).isDirectory()) chercher(f);
    else if (/\.(ttf|otf|woff2?)$/.test(n)) polices.push(f);
  }
};
chercher('dist');
if (polices.some((f) => f.includes('node_modules'))) throw new Error('postbuild : une police est restee sous node_modules, wrangler ne la televersera pas');
console.log(polices.length ? `polices verifiees : ${polices.length}` : 'aucune police embarquee (pile systeme) : rien a verifier');

console.log('postbuild ok');
