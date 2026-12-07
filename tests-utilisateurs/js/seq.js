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

export function askSeq() {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'tu-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'tu-seq-title');
        modal.innerHTML = `
            <div class="tu-modal-content">
                <h2 id="tu-seq-title">Dans l'ensemble, cette tâche était&hellip;</h2>
                <div class="tu-seq-scale">
                    ${[1, 2, 3, 4, 5, 6, 7]
                        .map((n) => `<button type="button" class="tu-seq-btn" data-seq="${n}" aria-label="Note ${n} sur 7">${n}</button>`)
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

        // Focus la première note pour permettre la navigation clavier
        const firstBtn = modal.querySelector('.tu-seq-btn');
        if (firstBtn) firstBtn.focus();
    });
}
