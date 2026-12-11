/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : modal.js
 * RÔLE : Fermeture animée des modales et fondu avant rechargement
 * ====================================================================
 *
 * Les animations d'entrée sont en CSS (style.css). La sortie passe par
 * la classe `tu-leaving`, puis le nœud est retiré une fois le fondu fini.
 */

const LEAVE_MS = 180;
const VEIL_MS = 240;

export function closeModal(modal) {
    modal.classList.add('tu-leaving');
    return new Promise((resolve) => {
        setTimeout(() => {
            modal.remove();
            resolve();
        }, LEAVE_MS);
    });
}

// Voile blanc qui monte en fondu : masque le rechargement de la page
// entre deux tâches pour que le passage reste doux.
export function fadeOutPage() {
    const veil = document.createElement('div');
    veil.className = 'tu-veil';
    document.body.appendChild(veil);
    return new Promise((resolve) => setTimeout(resolve, VEIL_MS));
}
