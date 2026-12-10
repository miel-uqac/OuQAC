/**
 * ====================================================================
 * APPLICATION : OùQAC - Collecte des réponses du test d'utilisabilité
 * FICHIER : tableau.mjs
 * RÔLE : Calcule les chiffres du tableau de bord en direct (pur) et fournit sa page
 * ====================================================================
 * `buildDashboard` ne lit aucun fichier : serveur.mjs lui donne les réponses reçues,
 * les sessions démarrées et les signaux de présence. Les statistiques par tâche et le
 * SUS viennent de scripts/lib/analyse-resultats.mjs (les mêmes que `npm run analyse`).
 **/
import { cleanSubmissions, taskIds, perTask, perCategory, susOf, mean, median } from '../scripts/lib/analyse-resultats.mjs';

// Une personne est « en cours » si son dernier signal date de moins de 60 secondes
export const ACTIVE_MS = 60_000;

/**
 * rows      : réponses reçues (lignes de reponses.jsonl)
 * started   : { sessionId: { firstSeen, pilote } } sessions vues au moins une fois
 * presence  : { sessionId: { lastSeen, pilote, task } } derniers signaux
 */
export function buildDashboard({ rows, started, presence, now = Date.now(), categoryOf = () => 'autre' }) {
    const { kept, pilotes } = cleanSubmissions(rows);
    const doneIds = new Set(rows.map((r) => String(r.sessionId)));

    const active = Object.entries(presence)
        .filter(([id, p]) => now - p.lastSeen < ACTIVE_MS && !doneIds.has(id))
        .map(([, p]) => p);
    const real = active.filter((p) => !p.pilote);
    const byTask = {};
    for (const p of real) byTask[p.task || 'accueil'] = (byTask[p.task || 'accueil'] || 0) + 1;

    const realStarted = Object.values(started).filter((s) => !s.pilote).length;
    const sus = kept.map(susOf).filter((x) => x !== null);
    const ids = taskIds(kept);
    const tasks = ids.map((id) => ({ ...perTask(kept, id), category: categoryOf(id) }));

    return {
        generatedAt: new Date(now).toISOString(),
        enCours: { total: real.length, pilotes: active.length - real.length, parTache: byTask },
        demarres: realStarted,
        termines: kept.length,
        pilotesTermines: pilotes,
        // Démarrés, ni terminés ni en cours : ont quitté en route
        quittes: Math.max(0, realStarted - kept.length - real.length),
        sus: {
            n: sus.length,
            moyenne: mean(sus),
            mediane: median(sus),
            scores: sus,
        },
        taches: tasks,
        categories: perCategory(tasks, categoryOf),
        derniers: kept.slice(-8).reverse().map((r) => ({
            recu: r.receivedAt,
            sus: susOf(r),
            appareil: r.ctx_device || '',
            taches: String(r.tasksOrder || ''),
        })),
        ouvertes: kept.flatMap((r) => ['q_deroute', 'q_plu', 'q_boutons', 'q_magique']
            .filter((k) => String(r[k] || '').trim())
            .map((k) => ({ champ: k, texte: String(r[k]).trim() }))).slice(-60),
    };
}

// Page du tableau de bord : tout le texte venu des données est inséré avec textContent
export const PAGE = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Suivi du test OùQAC</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f5f6f4;color:#1f2937}
main{max-width:980px;margin:0 auto;padding:1rem}
h1{font-size:1.3rem}h2{font-size:1.05rem;margin-top:1.6rem}
.cartes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.7rem}
.carte{background:#fff;border-radius:10px;padding:.8rem 1rem;box-shadow:0 1px 3px rgba(0,0,0,.1)}
.carte b{display:block;font-size:1.9rem}.carte span{color:#6b7280;font-size:.85rem}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;font-size:.9rem}
th,td{padding:.45rem .6rem;text-align:left;border-bottom:1px solid #eee}th{background:#eef1e6}
.maj{color:#6b7280;font-size:.8rem}ul{padding-left:1.1rem}li{margin:.25rem 0}
.live{display:inline-block;width:.6rem;height:.6rem;border-radius:50%;background:#6b8915;margin-right:.4rem}
</style></head><body><main>
<h1><span class="live" id="live"></span>Suivi du test d'utilisabilité d'OùQAC</h1>
<p class="maj" id="maj">Chargement…</p>
<div class="cartes" id="cartes"></div>
<h2>En cours en ce moment</h2><p id="encours"></p>
<h2>Par tâche</h2>
<table><thead><tr><th>Tâche</th><th>Catégorie</th><th>Réussies</th><th>Temps écoulé</th><th>Passées</th><th>Temps médian (s)</th><th>SEQ médian</th></tr></thead><tbody id="taches"></tbody></table>
<h2>Par catégorie</h2>
<table><thead><tr><th>Catégorie</th><th>Tâches</th><th>Réussies</th></tr></thead><tbody id="categories"></tbody></table>
<h2>Derniers questionnaires terminés</h2>
<table><thead><tr><th>Reçu</th><th>SUS</th><th>Appareil</th><th>Tâches tirées</th></tr></thead><tbody id="derniers"></tbody></table>
<h2>Réponses ouvertes</h2><ul id="ouvertes"></ul>
</main><script>
const $=id=>document.getElementById(id);
const fmt=(v,d=0)=>v===null||v===undefined?'-':String(Number(v.toFixed(d))).replace('.',',');
function rows(tbody,list){tbody.replaceChildren(...list.map(cells=>{const tr=document.createElement('tr');cells.forEach(c=>{const td=document.createElement('td');td.textContent=c;tr.append(td)});return tr}))}
async function maj(){
  try{
    const r=await fetch('/api/tableau/donnees',{cache:'no-store'});if(!r.ok)throw new Error(r.status);const d=await r.json();
    $('maj').textContent='Mis à jour à '+new Date(d.generatedAt).toLocaleTimeString('fr-CA')+' (toutes les 10 s). Les pilotes sont exclus des chiffres.';
    $('cartes').replaceChildren(...[['En cours',d.enCours.total],['Démarrés',d.demarres],['Terminés',d.termines],['Quittés en route',d.quittes],['SUS moyen',fmt(d.sus.moyenne,1)],['SUS médian',fmt(d.sus.mediane,1)]].map(([l,v])=>{const c=document.createElement('div');c.className='carte';const b=document.createElement('b');b.textContent=v;const s=document.createElement('span');s.textContent=l;c.append(b,s);return c}));
    const t=Object.entries(d.enCours.parTache);
    $('encours').textContent=(t.length?t.map(([k,v])=>v+' sur '+k).join(', '):'Personne')+(d.enCours.pilotes?' (+ '+d.enCours.pilotes+' pilote)':'');
    rows($('taches'),d.taches.map(x=>[x.id,x.category,x.success+' sur '+x.n,x.timeout,x.abandon,fmt(x.medianTimeS),fmt(x.medianSeq,1)]));
    rows($('categories'),d.categories.map(c=>[c.category,c.tasks.join(', '),c.success+' sur '+c.n]));
    rows($('derniers'),d.derniers.map(x=>[new Date(x.recu).toLocaleString('fr-CA'),fmt(x.sus,1),x.appareil,x.taches]));
    $('ouvertes').replaceChildren(...d.ouvertes.map(o=>{const li=document.createElement('li');li.textContent='['+o.champ.replace('q_','')+'] '+o.texte;return li}));
    $('live').style.background='#6b8915';
  }catch(e){$('live').style.background='#b91c1c';$('maj').textContent='Connexion perdue, nouvel essai dans 10 s…'}
}
maj();setInterval(maj,10000);
</script></body></html>`;
