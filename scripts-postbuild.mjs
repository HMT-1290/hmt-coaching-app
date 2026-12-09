// Ajoute au index.html les balises d'installation sur l'écran d'accueil (manifest, icône iPhone)
import { readFileSync, writeFileSync } from 'fs';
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
html,body,#root{background-color:#000000;}
body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}
::selection{background:rgba(255,102,0,0.32);color:#FFFFFF;}
:focus-visible{outline:2px solid #FF6600;outline-offset:2px;border-radius:4px;}
/* Le clavier seul montre l'anneau ; au doigt et à la souris il n'apporte rien. */
:focus:not(:focus-visible){outline:none;}
/* Pas de reflet bleu au tapotement sur iPhone : l'appui est déjà signalé par l'opacité. */
*{-webkit-tap-highlight-color:transparent;}
/* Barre de défilement discrète, aux couleurs de l'app plutôt qu'au gris du système. */
*{scrollbar-width:thin;scrollbar-color:#303032 transparent;}
::-webkit-scrollbar{width:10px;height:10px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:#303032;border-radius:999px;border:2px solid #000000;}
::-webkit-scrollbar-thumb:hover{background:#38383A;}
</style>`;
if (!h.includes('hmt-fond')) h = h.replace('</head>', fond + '\n</head>');
h = h.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
writeFileSync(p, h);
console.log('postbuild ok');
