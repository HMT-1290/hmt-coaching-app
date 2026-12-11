#!/usr/bin/env node
// Vérifie la lecture des exports Kinvent sur des textes de contrôle.
//
//   node outils/kinvent/verifier.mjs
//
// Pourquoi ce dossier existe : la lecture d'un export a été réglée le 07.12 sur de vrais
// textes reconnus, qui n'ont jamais été versés dans le dépôt. Résultat, le 11.12, il a
// fallu tout reconstruire pour savoir si une modification cassait l'existant. Les cas
// ci-contre viennent d'un export réel du 09.12.2026 (7 pages) et des pages lues une à une.
//
// Ils ne remplacent pas un essai sur un vrai PDF : ils décrivent ce que la reconnaissance
// DEVRAIT rendre, pas ce qu'elle rend. Une page mal découpée en lignes passerait au
// travers. Ils attrapent les régressions d'analyse, pas les ratés de reconnaissance.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, readdirSync, renameSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '..', '..');
const tsc = join(racine, 'node_modules', '.bin', 'tsc');

const dir = mkdtempSync(join(tmpdir(), 'kinvent-'));
const sources = ['kinvent-parse.ts', 'kinvent-parse-base.ts', 'kinvent-prose.ts', 'kinvent-tests.ts'];
for (const f of sources) copyFileSync(join(racine, 'lib', f), join(dir, f));

execFileSync(tsc, [...sources, '--target', 'es2020', '--module', 'es2020',
  '--moduleResolution', 'node', '--ignoreDeprecations', '6.0', '--ignoreConfig'],
  { cwd: dir, stdio: 'inherit' });

// Node n'exécute un module ES qu'en .mjs hors paquet typé : on renomme, et on réécrit
// les imports relatifs en conséquence.
for (const f of readdirSync(dir)) {
  if (f.endsWith('.js')) renameSync(join(dir, f), join(dir, f.replace(/\.js$/, '.mjs')));
}
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.mjs')) continue;
  const p = join(dir, f);
  writeFileSync(p, readFileSync(p, 'utf8').replace(/from '\.\/(kinvent-[a-z-]+)'/g, "from './$1.mjs'"));
}

const { analyserPage } = await import(pathToFileURL(join(dir, 'kinvent-parse.mjs')).href);

let fautes = 0;
for (const f of ['cas-cartes.mjs', 'cas-ecran.mjs', 'cas-synthese.mjs']) {
  const mod = await import(pathToFileURL(join(ici, f)).href);
  if (typeof mod.verifier !== 'function') continue;
  fautes += mod.verifier(analyserPage);
}

console.log(fautes === 0 ? '\n✓ aucune régression' : `\n✗ ${fautes} anomalie(s)`);
process.exit(fautes === 0 ? 0 : 1);
