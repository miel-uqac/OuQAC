/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : seq.js
 * RÔLE : Modale du Single Ease Question (SEQ, 1 à 7)
 * ====================================================================
 *
 * Posée juste après chaque tâche (succès, timeout ou abandon). L'ordre
 * et la formulation suivent la recommandation du cours : une seule
 * question, de « Très difficile » à « Très facile ».
 */

import { closeModal } from './modal.js';

// kicker : phrase neutre au-dessus de la question (ex. « Tâche terminée »). Aucune note
// n'est présélectionnée : le focus initial va au titre, pas à un bouton.
export function askSeq({ kicker = '' } = {}) {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'tu-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'tu-seq-title');
        modal.innerHTML = `
            <div class="tu-modal-content">
                ${kicker ? `<div class="tu-next-kicker">${kicker}</div>` : ''}
                <h2 id="tu-seq-title" tabindex="-1">Dans l'ensemble, cette tâche était&hellip;</h2>
                <div class="tu-seq-scale" role="group" aria-labelledby="tu-seq-title">
                    ${[1, 2, 3, 4, 5, 6, 7]
                        .map((n) => {
                            const end = n === 1 ? ', très difficile' : n === 7 ? ', très facile' : '';
                            return `<button type="button" class="tu-seq-btn" data-seq="${n}" aria-label="${n} sur 7${end}">${n}</button>`;
                        })
                        .join('')}
                </div>
                <div class="tu-seq-ends" aria-hidden="true">
                    <span class="tu-seq-end tu-seq-end-left"><strong>1</strong> = Très difficile</span>
                    <span class="tu-seq-end tu-seq-end-right"><strong>7</strong> = Très facile</span>
                </div>
            </div>
        `;

        let answered = false;
        modal.addEventListener('click', async (e) => {
            const btn = e.target.closest('.tu-seq-btn');
            if (!btn || answered) return;
            answered = true;
            const value = Number(btn.dataset.seq);
            await closeModal(modal);
            resolve(value);
        });

        document.body.appendChild(modal);

        // Le focus va au titre (annoncé par les lecteurs d'écran) : la Tab mène ensuite aux notes,
        // et aucun bouton n'a l'air déjà choisi.
        modal.querySelector('#tu-seq-title').focus({ preventScroll: true });
    });
}
