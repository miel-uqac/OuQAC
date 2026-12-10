/**
 * ====================================================================
 * APPLICATION : OùQAC - Outils
 * FICHIER : analyser-resultats.mjs
 * RÔLE : Transforme l'export Formspree du test d'utilisabilité en rapport Markdown
 * ====================================================================
 * Usage : npm run analyse -- chemin/export.csv [sortie.md]
 *   - export CSV ou JSON téléchargé depuis le tableau de bord Formspree ;
 *   - sans second argument, le rapport s'affiche dans le terminal ;
 *   - à ranger dans docs/tests-utilisabilite/resultats/ (non versionné).
 * Écarte les pilotes (?pilote=1) et les doublons. Aucun paquet npm ajouté.
 **/
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseExport, buildReport } from './lib/analyse-resultats.mjs';
import { tasks } from '../tests-utilisateurs/js/tasks.js';

const [input, output] = process.argv.slice(2);
if (!input) {
    console.error('Usage : npm run analyse -- export-formspree.csv [rapport.md]');
    process.exit(1);
}
const categories = new Map(tasks.map((t) => [t.id, t.category]));
const rows = parseExport(readFileSync(input, 'utf8'), input);
const report = buildReport(rows, { categoryOf: (id) => categories.get(id), source: basename(input) });
if (output) { writeFileSync(output, report); console.error(`Rapport écrit : ${output}`); } else console.log(report);
