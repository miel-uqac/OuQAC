/**
 * ====================================================================
 * APPLICATION : OùQAC - Outils
 * FICHIER : analyser-resultats.mjs
 * RÔLE : Transforme l'fichier de réponses du test d'utilisabilité en rapport Markdown
 * ====================================================================
 * Usage : npm run analyse -- chemin/reponses.jsonl [sortie.md]
 *   - fichier JSONL copié depuis le VPS (voir docs/tests-utilisabilite/10-formulaire-sus.md), ou CSV / JSON ;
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
    console.error('Usage : npm run analyse -- reponses.jsonl [rapport.md]');
    process.exit(1);
}
const categories = new Map(tasks.map((t) => [t.id, t.category]));
const rows = parseExport(readFileSync(input, 'utf8'), input);
const report = buildReport(rows, { categoryOf: (id) => categories.get(id), source: basename(input) });
if (output) { writeFileSync(output, report); console.error(`Rapport écrit : ${output}`); } else console.log(report);
