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

// Fond bleu nuit sur le document lui-même. Sans ça, tout ce que l'app ne couvre pas
// reste blanc : le temps de chargement avant que React monte, et le rebond du
// défilement sur iPhone. Sur un thème sombre, ces éclairs blancs se voient.
const fond = `
<style id="hmt-fond">html,body,#root{background-color:#0A0E1A;}</style>`;
if (!h.includes('hmt-fond')) h = h.replace('</head>', fond + '\n</head>');
h = h.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
writeFileSync(p, h);
console.log('postbuild ok');
