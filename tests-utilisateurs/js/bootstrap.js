/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : bootstrap.js
 * RÔLE : Point d'entrée chargé par communaute/index.html
 * ====================================================================
 *
 * Importé en module par un `<script>` ajouté à la fin du body de
 * `communaute/index.html`. Si l'URL ne contient pas `?testSession=`,
 * ce script ne fait rien : impact nul sur le reste de l'application.
 *
 * S'il y est, on charge la feuille de style du runner et on démarre
 * `runner.startRunner()`.
 */

const sp = new URLSearchParams(location.search);

if (sp.has('testSession')) {
    // Feuille de style spécifique au runner (chargée seulement en mode test)
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '../tests-utilisateurs/style.css';
    document.head.appendChild(link);

    import('./runner.js')
        .then((m) => m.startRunner())
        .catch((err) => console.error('[tests-utilisateurs] erreur de chargement du runner', err));
}
