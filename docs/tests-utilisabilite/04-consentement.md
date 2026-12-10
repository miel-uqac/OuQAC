# 04 Consentement

Le test ne collecte **aucune donnée personnelle** (pas de nom, pas de
courriel, pas d'identifiant universitaire). Chaque session est repérée par
un identifiant anonyme généré par le navigateur (type `ab12-cd34`).

Le texte suivant est affiché sur la première page du runner, avant la
première tâche. Il est également lu à voix haute lors d'un test en présence.

## Texte affiché

> **Participer au test d'utilisabilité d'OùQAC**
>
> Bonjour, merci d'accepter de nous aider. OùQAC est un site web
> cartographique pour se repérer sur le campus de l'UQAC, développé par
> une équipe d'étudiants du cours 8WEB101. Ce test fait partie de
> l'évaluation du cours.
>
> **Ce que nous testons.** Nous testons le site web, **pas vous**. Si vous
> bloquez, c'est le site qui a un problème, pas vous. Il n'y a pas de
> mauvaise réponse.
>
> **Ce qui se passe.** Cinq tâches courtes, environ huit minutes au
> total. Après chaque tâche, une petite question (facile ou difficile).
> À la fin, un court questionnaire de 10 questions.
>
> **Ce qui est enregistré.** Le temps que vous mettez, le nombre de clics
> ou de touchers, le résultat de chaque tâche, vos réponses au
> questionnaire, et le type d'appareil et de navigateur. Rien d'autre. Pas votre nom, pas votre adresse courriel,
> pas de vidéo, pas de son.
>
> **Ce qui en est fait.** Les données servent au rapport du cours, interne
> à l'équipe et à l'enseignant. Elles ne sont pas publiées sur Internet.
>
> **Où sont les données.** Sur un serveur de l'équipe situé en France
> (hébergeur OVH, Strasbourg), sans service tiers, dans le respect du
> RGPD : seulement les données utiles au test, aucune donnée directement
> identifiante. Elles sont supprimées à la fin du cours. Pour qu'on efface
> les vôtres avant, donnez-nous l'identifiant de session affiché sur la
> page d'accueil.
>
> **Vous pouvez arrêter à tout moment**, sans avoir à vous justifier.
> Fermez simplement l'onglet.
>
> **J'ai compris et j'accepte de participer.**
>
> [ Commencer ]

## Modéré (en présence)

Dans un test modéré, la personne modératrice ajoute oralement :

> « Je vais juste observer et prendre des notes, sans vous aider. Si vous
> bloquez, c'est une information précieuse pour nous. Dites tout ce qui
> vous passe par la tête, même les critiques, cela nous aide. »

Si on enregistre l'écran (via OBS ou QuickTime), on demande explicitement :

> « Je vais enregistrer l'écran pour pouvoir revoir les parcours plus tard.
> Pas la webcam, pas le son. D'accord ? »

Le participant peut refuser, on continue sans enregistrement.

## Trace de consentement

Un consentement cliqué est enregistré dans l'objet de session sous la
forme :

```json
{
  "consent": {
    "acceptedAt": "2026-12-12T14:03:00.000Z",
    "mode": "non-modere"   // ou "modere-avec-ecran", "modere-sans-ecran"
  }
}
```

Aucune trace écrite papier n'est demandée en non modéré. En modéré, on
peut utiliser une simple feuille avec case cochée et initiales.
