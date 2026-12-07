/**
 * ====================================================================
 * APPLICATION : OùQAC - Shared
 * FICHIER : config.js
 * RÔLE : Configuration globale partagée
 * ====================================================================
 * * DESCRIPTION :
 * Ce fichier contient les données de configuration strictement communes 
 * entre le panel d'administration et l'application communautaire.
 * * PARAMÈTRES INCLUS :
 * - Coordonnées de base et Limites géographiques.
 * - Palettes de couleurs (Nœuds et Chemins).
 * - Registre universel des plans de l'université.
 * - Catégories des lieux courants (PLACE_CATEGORIES).
 * ====================================================================
 */

export const SHARED_CONFIG = {
    UQAC_COORDS: [48.4204, -71.0526],
    MAP_BOUNDS: [
        [48.416396, -71.060311], // Sud-Ouest
        [48.421910, -71.046623]  // Nord-Est
    ],
    
    // Couleurs
    TYPE_COLORS: {
        "salle": "#e74c3c",      // Rouge
        "couloir": "#3498db",    // Bleu
        "escalier": "#f1c40f",   // Jaune
        "ascenseur": "#9b59b6",  // Violet
        "wc": "#2ecc71"          // Vert
    },
    PATH_COLORS: {
        "indoor": "#3498db",  // Bleu
        "outdoor": "#2ecc71"  // Vert
    },

    // Catégories des lieux courants (champ "category" des nœuds, voir docs/lieux-courants.md)
    PLACE_CATEGORIES: [
        { id: "restauration", label: "Restauration" },
        { id: "etudes", label: "Études" },
        { id: "services", label: "Services" },
        { id: "vie-etudiante", label: "Vie étudiante" },
        { id: "sport", label: "Sport" },
        { id: "securite", label: "Sécurité" },
        { id: "autre", label: "Autre" }
    ],

    // Pavillons : le sélecteur de niveau ne propose que les niveaux dont le plan existe (champ "building" des PLANS)
    BUILDINGS: [
        { id: "pp", name: "Pavillon Principal" },
        { id: "ph", name: "Pavillon Alphonse-Desjardins" },
        { id: "pss", name: "Pavillon Sciences Santé" }
    ],

    // Plans des bâtiments par étages
    PLANS: [
        {
            id: "pp_nv0",
            building: "pp",
            name: "Pavillon Principal (Nv 0)",
            floor: "0",
            url: "../plans/pp/pp_nv0.svg",
            coords: {
                topLeft: [48.419997, -71.051156],
                topRight: [48.419180, -71.051982],
                bottomLeft: [48.420787, -71.052983]
            }
        },
        {
            id: "ph_nv0",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 0)",
            floor: "0",
            url: "../plans/ph/ph_nv0.svg",
            coords: {
                topLeft: [48.419674, -71.051518],
                topRight: [48.420256, -71.050923],
                bottomLeft: [48.419450, -71.051006]
            }
        },
        {
            id: "pp_nv1",
            building: "pp",
            name: "Pavillon Principal (Nv 1)",
            floor: "1",
            url: "../plans/pp/pp_nv1.svg",
            coords: {
                topLeft: [48.420000, -71.051121],
                topRight: [48.419171, -71.051926],
                bottomLeft: [48.420823, -71.053004]
            }
        },
        {
            id: "ph_nv1",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 1)",
            floor: "1",
            url: "../plans/ph/ph_nv1.svg",
            coords: {
                topLeft: [48.419702, -71.051524],
                topRight: [48.420286, -71.050926],
                bottomLeft: [48.419481, -71.050995]
            }
        },
        {
            id: "pss_nv1",
            building: "pss",
            name: "Pavillon Sciences Santé (Nv 1)",
            floor: "1",
            url: "../plans/pss/pss_nv1.svg",
            coords: {
                topLeft: [48.421362, -71.053267],
                topRight: [48.421818, -71.052795],
                bottomLeft: [48.421162, -71.052825]
            }
        },
        {
            id: "pp_nv2",
            building: "pp",
            name: "Pavillon Principal (Nv 2)",
            floor: "2",
            url: "../plans/pp/pp_nv2.svg",
            coords: {
                topLeft: [48.420000, -71.051121],
                topRight: [48.419171, -71.051926],
                bottomLeft: [48.420823, -71.053004]
            }
        },
        {
            id: "ph_nv2",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 2)",
            floor: "2",
            url: "../plans/ph/ph_nv2.svg",
            coords: {
                topLeft: [48.419716, -71.051481],
                topRight: [48.420250, -71.050935],
                bottomLeft: [48.419519, -71.051001]
            }
        },
        {
            id: "pss_nv2",
            building: "pss",
            name: "Pavillon Sciences Santé (Nv 2)",
            floor: "2",
            url: "../plans/pss/pss_nv2.svg",
            coords: {
                topLeft: [48.421362, -71.053267],
                topRight: [48.421824, -71.052812],
                bottomLeft: [48.421173, -71.052849]
            }
        },
        {
            id: "ph_nv3",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 3)",
            floor: "3",
            url: "../plans/ph/ph_nv3.svg",
            // Plan issu de plans_prof/PH (PDF niveau 3), recalé sur ph_nv2 par corrélation d'image (docs/plans-ph.md)
            coords: {
                topLeft: [48.419713, -71.051484],
                topRight: [48.420251, -71.050934],
                bottomLeft: [48.419515, -71.051001]
            }
        },
        {
            id: "ph_nv4",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 4)",
            floor: "4",
            url: "../plans/ph/ph_nv4.svg",
            // Plan issu de plans_prof/PH (PDF niveau 4), recalé sur ph_nv2 par corrélation d'image (docs/plans-ph.md)
            coords: {
                topLeft: [48.419712, -71.051468],
                topRight: [48.420246, -71.050922],
                bottomLeft: [48.419515, -71.050988]
            }
        },
        {
            id: "ph_nv5",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 5)",
            floor: "5",
            url: "../plans/ph/ph_nv5.svg",
            // Plan issu de plans_prof/PH (PDF niveau 5), recalé sur ph_nv2 par corrélation d'image (docs/plans-ph.md)
            coords: {
                topLeft: [48.419714, -71.051473],
                topRight: [48.420249, -71.050926],
                bottomLeft: [48.419516, -71.050992]
            }
        },
        {
            id: "ph_nv6",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 6)",
            floor: "6",
            url: "../plans/ph/ph_nv6.svg",
            // Plan issu de plans_prof/PH (PDF niveau 6), recalé sur ph_nv2 par corrélation d'image (docs/plans-ph.md)
            coords: {
                topLeft: [48.419714, -71.051485],
                topRight: [48.420253, -71.050933],
                bottomLeft: [48.419515, -71.051000]
            }
        },
        {
            id: "ph_nv7",
            building: "ph",
            name: "Pavillon Alphonse-Desjardins (Nv 7)",
            floor: "7",
            url: "../plans/ph/ph_nv7.svg",
            // Plan issu de plans_prof/PH (PDF niveau 7), recalé sur ph_nv2 par corrélation d'image (docs/plans-ph.md)
            coords: {
                topLeft: [48.419717, -71.051465],
                topRight: [48.420251, -71.050919],
                bottomLeft: [48.419520, -71.050985]
            }
        },
        {
            id: "pp_nv3",
            building: "pp",
            name: "Pavillon Principal (Nv 3)",
            floor: "3",
            url: "../plans/pp/pp_nv3-cropped.svg",
            // Empreinte identique à pp_nv1/nv2 (même bâtiment) — calibrage fin à valider sur le terrain
            coords: {
                topLeft: [48.420159, -71.051623],
                topRight: [48.419420, -71.052355],
                bottomLeft: [48.420616, -71.052670]
            }
        },
        {
            id: "pp_nv4",
            building: "pp",
            name: "Pavillon Principal (Nv 4)",
            floor: "4",
            url: "../plans/pp/pp_nv4-cropped.svg",
            // Empreinte identique à pp_nv1/nv2 (même bâtiment) — calibrage fin à valider sur le terrain
            coords: {
                topLeft: [48.420175, -71.051652],
                topRight: [48.419438, -71.052382],
                bottomLeft: [48.420619, -71.052672]
            }
        }
    ]
};