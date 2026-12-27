# Technical Insights — ASVS

Ouvrir `index.html` (aucune compilation ni serveur nécessaire ; Internet requis pour les bibliothèques).

**L'ordre des balises `<script>` dans index.html est important : ne pas le modifier.**
Les fichiers partagent les mêmes variables globales (pas de modules ES).

| Fichier | Contenu |
|---|---|
| css/base.css | Mise en page et composants |
| css/syntheses.css | Synthèses sous les graphiques, vue Tickets |
| css/carte-chargement.css | Carte et écran de chargement |
| css/theme-impression.css | Deltas KPI, thème sombre, impression |
| js/theme-init.js | Thème appliqué avant affichage |
| js/auth.js | Connexion, plein écran, rappel de sauvegarde |
| js/utils.js | Formats, dates, notes, messages |
| js/config.js | Pages, paramètres, état, champs |
| js/import.js | Lecture Excel et association des colonnes |
| js/donnees.js | Statuts, construction des tickets, filtres, KPI |
| js/graphiques.js | Graphiques et détails au clic |
| js/dashboard.js | Vue générale |
| js/pages.js | Autres pages d'analyse |
| js/sauvegarde.js | Sauvegarde, restauration, configuration |
| js/colonnes.js | Colonnes visibles |
| js/stockage.js | Listes de filtres et enregistrement local |
| js/tickets.js | Vue Tickets |
| js/navigation.js | Navigation, filtres, comparaison |
| js/exports.js | Exports Excel / CSV |
| js/rapports-pdf.js | Rapports PDF |
| js/import-intelligent.js | Mémorisation des fichiers Excel |
| js/main.js | Démarrage |
| js/ameliorations.js | Deltas KPI, thème et compléments |
| js/carte.js | Carte du Maroc |
| js/fond-carte.js | Fond de carte du rapport PDF |
| js/rapport-hebdo.js | Rapport Projet / SAV / Hospitalité |
